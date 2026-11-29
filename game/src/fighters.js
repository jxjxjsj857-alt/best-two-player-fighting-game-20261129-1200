// One fighter: body, health, meter, and the state machine for its moves. The world owns
// the match; this file owns what a single fighter is and how an attack of its plays out.
import { FIGHTER, MOVES, PROJECTILE } from './config.js';

/** The states a fighter can be in; 'attack' covers every move, named by fighter.attack.id. */
export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  ATTACK: 'attack',
  HIT: 'hit',
  BLOCKSTUN: 'blockstun',
  KO: 'ko',
  WIN: 'win',
};

export function createFighter(def, side, x, y) {
  return {
    def,
    side,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: side === 0 ? 1 : -1,
    hp: def.hp,
    maxHp: def.hp,
    meter: 0,
    state: STATE.IDLE,
    stateFrame: 0,
    attack: null,
    hasHit: false,
    roundsWon: 0,
    onGround: true,
    walkPhase: 0,
    /** Frames of invulnerability after a round opens, so the intro cannot be skipped into a hit. */
    guard: 0,
  };
}

/** The fighter's body rectangle, for hit tests: centre x, feet y, height by stance. */
export function bodyRect(fighter) {
  const half = (FIGHTER.width * fighter.def.widthScale) / 2;
  const height = fighter.state === STATE.CROUCH || fighter.state === STATE.BLOCK
    ? FIGHTER.crouchHeight
    : FIGHTER.height * fighter.def.heightScale;
  return { left: fighter.x - half, right: fighter.x + half, top: fighter.y - height, bottom: fighter.y, height };
}

/** Start a move: returns false when the fighter cannot act right now. */
export function startAttack(fighter, moveId) {
  if (fighter.state === STATE.KO || fighter.state === STATE.WIN) return false;
  if (fighter.state === STATE.HIT || fighter.state === STATE.BLOCKSTUN) return false;
  if (fighter.state === STATE.ATTACK) return false;
  fighter.state = STATE.ATTACK;
  fighter.stateFrame = 0;
  fighter.attack = { id: moveId, frame: 0 };
  fighter.hasHit = false;
  fighter.vx = 0;
  return true;
}

/** Start the special: a projectile, paid from meter. Returns false when it cannot fire. */
export function startSpecial(fighter) {
  if (fighter.meter < FIGHTER.specialCost) return false;
  if (!startAttack(fighter, 'special')) return false;
  fighter.meter -= FIGHTER.specialCost;
  return true;
}

/** The attack's hitbox while its active frames run, or null when it cannot hit now. */
export function attackHitbox(fighter) {
  if (fighter.state !== STATE.ATTACK || fighter.attack === null) return null;
  const move = MOVES[fighter.attack.id];
  if (move === undefined) return null;
  const frame = fighter.attack.frame;
  if (frame < move.startup || frame >= move.startup + move.active) return null;
  const body = bodyRect(fighter);
  const front = fighter.facing === 1 ? body.right : body.left;
  const reach = move.reach;
  const top = fighter.y - body.height * (fighter.attack.id === 'kick' ? 0.55 : 0.85);
  const bottom = fighter.y - body.height * (fighter.attack.id === 'kick' ? 0.15 : 0.35);
  return {
    left: Math.min(front, front + fighter.facing * reach),
    right: Math.max(front, front + fighter.facing * reach),
    top,
    bottom,
    move,
  };
}

/** Frames an attack lasts in all, special included. */
export function attackLength(fighter) {
  if (fighter.attack === null) return 0;
  if (fighter.attack.id === 'special') return PROJECTILE.recovery + 8;
  const move = MOVES[fighter.attack.id];
  return move.startup + move.active + move.recovery;
}

/** Whether this fighter is standing guard: blocking only counts when facing the attacker. */
export function isBlocking(fighter, attackerX) {
  if (fighter.state !== STATE.BLOCK) return false;
  return (attackerX - fighter.x) * fighter.facing > 0;
}
