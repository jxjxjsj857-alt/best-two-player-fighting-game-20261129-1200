// The match: two fighters, their physics, the hits between them, the timer, the rounds and
// the particles. Everything advances in fixed 1/60 s steps from a seeded generator, so the
// same inputs always give the same match.
import {
  FIELD, FIGHTER, FIGHTERS, GRAVITY, INTRO_SECONDS, MOVES, OUTRO_SECONDS, PROJECTILE,
  ROUNDS_TO_WIN, ROUND_SECONDS, START_GAP, STEP,
} from './config.js';
import {
  attackHitbox, attackLength, bodyRect, createFighter, isBlocking, startAttack,
  startSpecial, STATE,
} from './fighters.js';
import { randomInt } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;
export const EVENT_MATCH = 16;
export const EVENT_TIMEOUT = 32;

const HITSTOP = { jab: 3, kick: 4, upper: 6, special: 5 };

function overlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function createWorld(random) {
  const state = {
    random,
    time: 0,
    phase: 'intro',
    phaseTime: 0,
    round: 1,
    timerFrames: ROUND_SECONDS * 60,
    fighters: [],
    projectiles: [],
    particles: [],
    floaters: [],
    hitstop: 0,
    shake: 0,
    bannerText: '',
    bannerSub: '',
    bannerUntil: 0,
    roundWinner: -1,
    matchWinner: -1,
    /** Sound names queued this step; the loop plays and clears them. */
    sfx: [],
  };

  function setBanner(text, sub, seconds) {
    state.bannerText = text;
    state.bannerSub = sub;
    state.bannerUntil = state.time + seconds;
  }

  function spawnSparks(x, y, count, big, color) {
    for (let i = 0; i < count; i += 1) {
      const angle = state.random() * Math.PI * 2;
      const speed = big ? 260 + state.random() * 420 : 120 + state.random() * 220;
      state.particles.push({
        kind: 'spark',
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: 0.22 + state.random() * 0.2,
        maxLife: 0.42,
        size: big ? 5 + state.random() * 5 : 3 + state.random() * 3,
        color: color ?? (state.random() < 0.5 ? '#ffe066' : '#ff7a3c'),
      });
    }
  }

  function spawnDust(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        kind: 'dust',
        x: x + (state.random() - 0.5) * 40,
        y: y - state.random() * 6,
        vx: (state.random() - 0.5) * 120,
        vy: -20 - state.random() * 50,
        life: 0.3 + state.random() * 0.25,
        maxLife: 0.55,
        size: 4 + state.random() * 5,
        color: '#8a7a8a',
      });
    }
  }

  function addFloater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 0.7, maxLife: 0.7 });
  }

  function placeFighters() {
    const centre = FIELD.width / 2;
    state.fighters[0].x = centre - START_GAP / 2;
    state.fighters[1].x = centre + START_GAP / 2;
    for (const fighter of state.fighters) {
      fighter.y = FIELD.groundY;
      fighter.vx = 0;
      fighter.vy = 0;
      fighter.onGround = true;
      fighter.state = STATE.IDLE;
      fighter.stateFrame = 0;
      fighter.attack = null;
      fighter.hasHit = false;
      fighter.fired = false;
      fighter.guard = 0;
    }
    state.fighters[0].facing = 1;
    state.fighters[1].facing = -1;
  }

  function startRound() {
    state.phase = 'intro';
    state.phaseTime = 0;
    state.timerFrames = ROUND_SECONDS * 60;
    state.projectiles = [];
    state.roundWinner = -1;
    placeFighters();
    setBanner(`ROUND ${state.round}`, 'First to two rounds takes the match', INTRO_SECONDS);
    state.sfx.push('round');
  }

  function endRound(winner, how) {
    state.roundWinner = winner;
    state.phase = 'roundEnd';
    state.phaseTime = 0;
    const loser = winner === -1 ? -1 : 1 - winner;
    if (winner >= 0) {
      state.fighters[winner].roundsWon += 1;
      state.fighters[winner].state = STATE.WIN;
      state.fighters[winner].stateFrame = 0;
      state.fighters[winner].vx = 0;
    }
    if (loser >= 0 && how === 'ko') {
      state.fighters[loser].state = STATE.KO;
      state.fighters[loser].stateFrame = 0;
      state.fighters[loser].vx = 0;
    }
    if (how === 'ko') {
      setBanner('K.O.!', winner >= 0 ? `${state.fighters[winner].def.name} takes the round` : 'Double K.O. — no one takes it', OUTRO_SECONDS);
      state.sfx.push('ko');
    } else if (how === 'time') {
      setBanner('TIME UP', winner >= 0 ? `${state.fighters[winner].def.name} takes the round` : 'Dead even — the round is a draw', OUTRO_SECONDS);
    } else {
      setBanner('DRAW', 'The round is replayed', OUTRO_SECONDS);
    }
    if (winner >= 0 && state.fighters[winner].roundsWon >= ROUNDS_TO_WIN) {
      state.matchWinner = winner;
    }
  }

  function resolveHit(attacker, victim, move, isProjectile, hitX, hitY) {
    const blocked = isBlocking(victim, attacker.x);
    const damage = Math.max(1, Math.round(move.damage * attacker.def.damageScale));
    if (blocked) {
      victim.hp = Math.max(0, victim.hp - FIGHTER.chipDamage);
      victim.state = STATE.BLOCKSTUN;
      victim.stateFrame = 0;
      victim.stunFrames = move.blockstun;
      victim.vx = attacker.facing * move.knockback * 0.5;
      victim.meter = Math.min(100, victim.meter + FIGHTER.meterOnBlock);
      spawnSparks(hitX, hitY, 5, false, '#9fd8ff');
      state.sfx.push('block');
      return EVENT_BLOCK;
    }
    victim.hp = Math.max(0, victim.hp - damage);
    victim.state = STATE.HIT;
    victim.stateFrame = 0;
    victim.stunFrames = move.hitstun;
    victim.vx = attacker.facing * move.knockback;
    if (move.launch > 0 && victim.onGround) {
      victim.vy = -move.launch;
      victim.onGround = false;
    }
    victim.meter = Math.min(100, victim.meter + FIGHTER.meterOnHitTaken);
    attacker.meter = Math.min(100, attacker.meter + move.meter);
    state.hitstop = HITSTOP[isProjectile ? 'special' : move.kind === 'punch' ? 'jab' : move.kind === 'kick' ? 'kick' : 'upper'] ?? 4;
    state.shake = move.damage >= 12 ? 9 : 5;
    spawnSparks(hitX, hitY, move.damage >= 12 ? 16 : 10, move.damage >= 8, undefined);
    addFloater(victim.x, bodyRect(victim).top - 8, String(damage), '#ffe066');
    state.sfx.push(move.kind === 'punch' ? 'jab' : move.kind === 'kick' ? 'kick' : 'upper');
    return EVENT_HIT;
  }

  function checkAttackHit(attacker, victim) {
    if (attacker.hasHit || attacker.attack === null) return EVENT_NONE;
    const box = attackHitbox(attacker);
    if (box === null) return EVENT_NONE;
    if (victim.state === STATE.KO || victim.state === STATE.WIN) return EVENT_NONE;
    if (!overlap(box, bodyRect(victim))) return EVENT_NONE;
    attacker.hasHit = true;
    const hitX = attacker.facing === 1 ? box.right : box.left;
    const hitY = (box.top + box.bottom) / 2;
    return resolveHit(attacker, victim, box.move, false, hitX, hitY);
  }

  function stepFighter(fighter, foe, input) {
    if (fighter.state === STATE.KO || fighter.state === STATE.WIN) {
      fighter.stateFrame += 1;
      return;
    }
    if (fighter.state === STATE.HIT || fighter.state === STATE.BLOCKSTUN) {
      fighter.stateFrame += 1;
      if (fighter.stateFrame >= (fighter.stunFrames ?? 10)) {
        fighter.state = STATE.IDLE;
        fighter.stateFrame = 0;
        fighter.vx = 0;
      }
    } else if (fighter.state === STATE.ATTACK) {
      fighter.attack.frame += 1;
      fighter.stateFrame += 1;
      if (fighter.attack.id === 'special' && !fighter.fired && fighter.attack.frame >= 10) {
        fighter.fired = true;
        const body = bodyRect(fighter);
        const originX = fighter.x + fighter.facing * (FIGHTER.width * fighter.def.widthScale) / 2;
        state.projectiles.push({
          x: originX,
          y: fighter.y - body.height * 0.62,
          vx: fighter.facing * PROJECTILE.speed,
          owner: fighter.side,
          radius: PROJECTILE.radius,
          life: 2.2,
        });
        state.sfx.push('special');
        spawnSparks(originX, fighter.y - body.height * 0.62, 6, false, fighter.def.accent);
      }
      if (fighter.attack.frame >= attackLength(fighter)) {
        fighter.state = STATE.IDLE;
        fighter.stateFrame = 0;
        fighter.attack = null;
      }
    } else {
      // On the ground and free to act.
      fighter.facing = foe.x >= fighter.x ? 1 : -1;
      const away = input.move === -fighter.facing;
      if (input.block || away) {
        if (fighter.state !== STATE.BLOCK) {
          fighter.state = STATE.BLOCK;
          fighter.stateFrame = 0;
        }
        fighter.vx = 0;
      } else if (input.jump && fighter.onGround) {
        fighter.vy = -fighter.def.jumpSpeed;
        fighter.onGround = false;
        fighter.state = STATE.JUMP;
        fighter.stateFrame = 0;
        fighter.vx = input.move * fighter.def.walkSpeed * 0.8;
        state.sfx.push('jump');
        spawnDust(fighter.x, fighter.y, 4);
      } else if (input.move !== 0) {
        fighter.state = STATE.WALK;
        fighter.vx = input.move * fighter.def.walkSpeed;
        fighter.walkPhase += 0.35;
      } else {
        fighter.state = fighter.onGround ? STATE.IDLE : STATE.JUMP;
        fighter.vx = 0;
      }
      if (fighter.onGround) {
        if (input.jab) startAttack(fighter, 'jab');
        else if (input.kick) startAttack(fighter, 'kick');
        else if (input.upper) startAttack(fighter, 'upper');
        else if (input.special) startSpecial(fighter);
      } else if (input.jab && fighter.state !== STATE.ATTACK) {
        startAttack(fighter, 'jab');
      }
    }

    // Gravity and the floor.
    if (!fighter.onGround) {
      fighter.vy += GRAVITY * STEP;
      fighter.y += fighter.vy * STEP;
      if (fighter.y >= FIELD.groundY) {
        fighter.y = FIELD.groundY;
        fighter.vy = 0;
        fighter.onGround = true;
        if (fighter.state === STATE.JUMP) {
          fighter.state = STATE.IDLE;
          fighter.stateFrame = 0;
        }
        spawnDust(fighter.x, fighter.y, 5);
      }
    }
    fighter.x += fighter.vx * STEP;
    if (fighter.state === STATE.HIT || fighter.state === STATE.BLOCKSTUN) {
      fighter.vx *= 0.86;
    }
    fighter.x = Math.min(FIELD.rightWall, Math.max(FIELD.leftWall, fighter.x));
  }

  function separateFighters() {
    const [a, b] = state.fighters;
    const aBody = bodyRect(a);
    const bBody = bodyRect(b);
    const minGap = (aBody.right - aBody.left) / 2 + (bBody.right - bBody.left) / 2 + 26;
    const gap = b.x - a.x;
    if (Math.abs(gap) < minGap && a.state !== STATE.KO && b.state !== STATE.KO) {
      const push = (minGap - Math.abs(gap)) / 2;
      const direction = gap >= 0 ? 1 : -1;
      a.x = Math.min(FIELD.rightWall, Math.max(FIELD.leftWall, a.x - direction * push));
      b.x = Math.min(FIELD.rightWall, Math.max(FIELD.leftWall, b.x + direction * push));
    }
  }

  function stepProjectiles() {
    for (const projectile of state.projectiles) {
      projectile.x += projectile.vx * STEP;
      projectile.life -= STEP;
      if (Math.abs(projectile.vx) > 0) {
        state.particles.push({
          kind: 'spark',
          x: projectile.x - Math.sign(projectile.vx) * projectile.radius,
          y: projectile.y + (state.random() - 0.5) * 10,
          vx: -projectile.vx * 0.15,
          vy: (state.random() - 0.5) * 40,
          life: 0.18,
          maxLife: 0.18,
          size: 3 + state.random() * 3,
          color: state.fighters[projectile.owner].def.accent,
        });
      }
    }
    state.projectiles = state.projectiles.filter((p) => p.life > 0 && p.x > 0 && p.x < FIELD.width);
    // Two bolts meeting cancel each other out.
    for (let i = 0; i < state.projectiles.length; i += 1) {
      for (let j = i + 1; j < state.projectiles.length; j += 1) {
        const a = state.projectiles[i];
        const b = state.projectiles[j];
        if (a.owner !== b.owner && Math.abs(a.x - b.x) < a.radius + b.radius && Math.abs(a.y - b.y) < 24) {
          spawnSparks((a.x + b.x) / 2, (a.y + b.y) / 2, 10, true, '#ffffff');
          a.life = 0;
          b.life = 0;
        }
      }
    }
    state.projectiles = state.projectiles.filter((p) => p.life > 0);
  }

  function updateParticles() {
    for (const particle of state.particles) {
      particle.x += particle.vx * STEP;
      particle.y += particle.vy * STEP;
      particle.vy += particle.kind === 'dust' ? -40 * STEP : 500 * STEP;
      particle.life -= STEP;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
    for (const floater of state.floaters) {
      floater.y -= 46 * STEP;
      floater.life -= STEP;
    }
    state.floaters = state.floaters.filter((f) => f.life > 0);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 0.9);
  }

  const world = {
    state,
    reset() {
      state.time = 0;
      state.phase = 'intro';
      state.phaseTime = 0;
      state.round = 1;
      state.timerFrames = ROUND_SECONDS * 60;
      state.fighters = [
        createFighter(FIGHTERS[0], 0, 0, FIELD.groundY),
        createFighter(FIGHTERS[1], 1, 0, FIELD.groundY),
      ];
      // FIGHTERS lives in config.js; the fighters above are built from it.
      state.projectiles = [];
      state.particles = [];
      state.floaters = [];
      state.hitstop = 0;
      state.shake = 0;
      state.roundWinner = -1;
      state.matchWinner = -1;
      state.sfx = [];
      startRound();
    },
    step(input1, input2) {
      state.sfx = [];
      let events = EVENT_NONE;
      state.time += STEP;
      updateParticles();
      if (state.hitstop > 0) {
        state.hitstop -= 1;
        return events;
      }
      if (state.phase === 'intro') {
        state.phaseTime += STEP;
        for (const fighter of state.fighters) fighter.stateFrame += 1;
        if (state.phaseTime >= INTRO_SECONDS) {
          state.phase = 'fight';
          state.phaseTime = 0;
          setBanner('FIGHT!', '', 0.7);
          state.sfx.push('fight');
          events |= EVENT_ROUND;
        }
        return events;
      }
      if (state.phase === 'roundEnd') {
        state.phaseTime += STEP;
        for (const fighter of state.fighters) fighter.stateFrame += 1;
        if (state.phaseTime >= OUTRO_SECONDS) {
          if (state.matchWinner >= 0) {
            state.phase = 'matchEnd';
            state.phaseTime = 0;
            // The match-end screen is drawn by the renderer; clear the round banner.
            state.bannerText = '';
            state.bannerSub = '';
            events |= EVENT_MATCH;
          } else {
            state.round += 1;
            startRound();
          }
        }
        return events;
      }
      if (state.phase === 'matchEnd') {
        state.phaseTime += STEP;
        for (const fighter of state.fighters) fighter.stateFrame += 1;
        return events;
      }
      // Fighting.
      state.timerFrames -= 1;
      const [f0, f1] = state.fighters;
      stepFighter(f0, f1, input1);
      stepFighter(f1, f0, input2);
      separateFighters();
      events |= checkAttackHit(f0, f1);
      events |= checkAttackHit(f1, f0);
      stepProjectiles();
      for (const projectile of [...state.projectiles]) {
        const victim = state.fighters[1 - projectile.owner];
        if (victim.state === STATE.KO || victim.state === STATE.WIN) continue;
        const body = bodyRect(victim);
        const box = {
          left: projectile.x - projectile.radius,
          right: projectile.x + projectile.radius,
          top: projectile.y - projectile.radius,
          bottom: projectile.y + projectile.radius,
        };
        if (overlap(box, body)) {
          projectile.life = 0;
          events |= resolveHit(
            state.fighters[projectile.owner],
            victim,
            { ...PROJECTILE, kind: 'special' },
            true,
            projectile.x,
            projectile.y,
          );
        }
      }
      state.projectiles = state.projectiles.filter((p) => p.life > 0);
      // A round ends on a knockout or on the timer.
      const dead0 = f0.hp <= 0;
      const dead1 = f1.hp <= 0;
      if (dead0 || dead1) {
        const winner = dead0 && dead1 ? -1 : dead0 ? 1 : 0;
        endRound(winner, 'ko');
        events |= EVENT_KO;
      } else if (state.timerFrames <= 0) {
        const winner = f0.hp === f1.hp ? -1 : f0.hp > f1.hp ? 0 : 1;
        endRound(winner, 'time');
        events |= EVENT_TIMEOUT;
      }
      return events;
    },
  };

  // FIGHTERS lives in config.js; createWorld's reset above builds the fighters from it.
  return world;
}
