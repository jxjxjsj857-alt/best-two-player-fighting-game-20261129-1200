// Everything the eye sees: the dusk arena, the two fighters drawn as articulated vector
// figures, the health bars, the meter, the banners and the particles. The renderer only
// reads the world state and the world's own clock, so a staged scene paints the same frame
// every time.
import { FIELD, FONT, PALETTE } from './config.js';
import { bodyRect, STATE } from './fighters.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // Health shown on the bars eases toward the real value, so a hit reads as a white chip.
  const shownHp = [100, 110];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(canvas.clientWidth * ratio);
    canvas.height = Math.floor(canvas.clientHeight * ratio);
  }
  resize();
  window.addEventListener('resize', resize);

  function limb(x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawStage(state) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Low sun, half down behind the arena roofline.
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(640, 470, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 179, 71, 0.25)';
    ctx.beginPath();
    ctx.arc(640, 470, 110, 0, Math.PI * 2);
    ctx.fill();
    // Distant rooftops and pillars.
    ctx.fillStyle = PALETTE.pillar;
    const roofs = [0, 150, 320, 520, 760, 940, 1120];
    for (let i = 0; i < roofs.length; i += 1) {
      const x = roofs[i];
      const height = 120 + ((i * 53) % 90);
      ctx.fillRect(x, FIELD.groundY - height, 150, height);
      ctx.beginPath();
      ctx.moveTo(x - 8, FIELD.groundY - height);
      ctx.lineTo(x + 75, FIELD.groundY - height - 34);
      ctx.lineTo(x + 158, FIELD.groundY - height);
      ctx.closePath();
      ctx.fill();
    }
    for (const x of [120, 1160]) {
      ctx.fillStyle = PALETTE.pillar;
      ctx.fillRect(x, 300, 54, FIELD.groundY - 300);
      ctx.fillStyle = PALETTE.pillarEdge;
      ctx.fillRect(x, 300, 54, 10);
      ctx.fillRect(x, 392, 54, 6);
      // Torch flame, flickering on the world's own clock.
      const flicker = Math.sin(state.time * 9 + x) * 3 + Math.sin(state.time * 23 + x * 2) * 2;
      ctx.fillStyle = PALETTE.torch;
      ctx.beginPath();
      ctx.moveTo(x + 27, 288 + flicker * 0.4);
      ctx.quadraticCurveTo(x + 14, 268 + flicker, x + 27, 250 + flicker);
      ctx.quadraticCurveTo(x + 40, 268 + flicker, x + 27, 288 + flicker * 0.4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 154, 60, 0.18)';
      ctx.beginPath();
      ctx.arc(x + 27, 272, 34 + flicker, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stone floor with perspective seams.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundLine;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 8; i += 1) {
      const x = (FIELD.width / 8) * i;
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY);
      ctx.lineTo(640 + (x - 640) * 1.6, FIELD.height);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, 668);
    ctx.lineTo(FIELD.width, 668);
    ctx.stroke();
  }

  /** How far an attack's limb is extended, 0 at rest and 1 at full reach. */
  function attackExtension(fighter) {
    if (fighter.state !== STATE.ATTACK || fighter.attack === null) return 0;
    const move = fighter.attack.id === 'special' ? null : fighter.attack;
    void move;
    const frame = fighter.attack.frame;
    const startup = fighter.attack.id === 'jab' ? 4 : fighter.attack.id === 'kick' ? 8 : fighter.attack.id === 'upper' ? 12 : 10;
    const active = fighter.attack.id === 'jab' ? 3 : fighter.attack.id === 'kick' ? 4 : fighter.attack.id === 'upper' ? 6 : 4;
    if (frame < startup) return (frame / startup) * 0.6;
    if (frame < startup + active) return 1;
    return Math.max(0, 1 - (frame - startup - active) / 10);
  }

  function drawFighter(fighter, time) {
    const def = fighter.def;
    const body = bodyRect(fighter);
    const height = body.height;
    const width = body.right - body.left;
    const facing = fighter.facing;
    const cx = fighter.x;
    const feet = fighter.y;
    const scale = height / 148;
    const extension = attackExtension(fighter);
    const lean = fighter.state === STATE.HIT ? -0.22 * facing
      : fighter.state === STATE.BLOCK || fighter.state === STATE.BLOCKSTUN ? -0.06 * facing
      : fighter.state === STATE.WALK ? 0.06 * facing
      : 0;
    const bob = fighter.state === STATE.IDLE ? Math.sin(time * 2.4 + fighter.side * 1.7) * 3
      : fighter.state === STATE.WIN ? -Math.abs(Math.sin(time * 5)) * 10
      : 0;

    ctx.save();
    // Ground shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, FIELD.groundY + 8, width * 0.62, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    if (fighter.state === STATE.KO) {
      // Lying flat, knocked out: the whole body turns onto its back.
      ctx.translate(cx, FIELD.groundY + 6);
      ctx.rotate(-facing * Math.PI / 2 * 0.94);
      ctx.translate(0, -height * 0.32);
      drawBody(fighter, def, 0, 0, height, width, facing, 0, 0, scale, time);
      ctx.restore();
      return;
    }

    ctx.translate(cx, feet + bob);
    ctx.rotate(lean);
    ctx.scale(facing, 1);
    drawBody(fighter, def, 0, 0, height, width, facing, extension, bob, scale, time);
    ctx.restore();
  }

  function drawBody(fighter, def, x, y, height, width, facing, extension, bob, scale, time) {
    const hipY = -height * 0.42;
    const shoulderY = -height * 0.82;
    const headY = -height * 0.92;
    const crouch = fighter.state === STATE.CROUCH || fighter.state === STATE.BLOCK || fighter.state === STATE.BLOCKSTUN;
    const legSpread = fighter.state === STATE.WALK ? Math.sin(fighter.walkPhase) * 16 * scale : 10 * scale;
    const legBend = crouch ? 14 : 0;

    // Back leg and back arm first, then torso, then front limbs.
    limb(-8 * scale, hipY, -14 * scale - legSpread, 0, 13 * scale, def.dark);
    if (fighter.attack !== null && fighter.attack.id === 'kick' && fighter.state === STATE.ATTACK) {
      const reach = 96 * scale * extension;
      limb(6 * scale, hipY, 6 * scale + reach, -height * 0.42, 15 * scale, def.main);
      ctx.fillStyle = def.dark;
      ctx.beginPath();
      ctx.arc(6 * scale + reach, -height * 0.42, 9 * scale, 0, Math.PI * 2);
      ctx.fill();
    } else {
      limb(8 * scale, hipY, 14 * scale + legSpread, -legBend, 13 * scale, def.main);
    }
    // Torso: a broad trapezoid in the fighter's colours, belt at the waist.
    ctx.fillStyle = def.main;
    ctx.beginPath();
    ctx.moveTo(-width * 0.34, hipY);
    ctx.lineTo(-width * 0.3, shoulderY);
    ctx.lineTo(width * 0.3, shoulderY);
    ctx.lineTo(width * 0.34, hipY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.fillRect(-width * 0.34, hipY - 8 * scale, width * 0.68, 8 * scale);
    ctx.fillStyle = def.accent;
    ctx.fillRect(-4 * scale, hipY - 8 * scale, 8 * scale, 8 * scale);

    if (def.id === 'boulder') {
      // Rocky shoulder plates.
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(-width * 0.3, shoulderY + 4 * scale, 13 * scale, 0, Math.PI * 2);
      ctx.arc(width * 0.3, shoulderY + 4 * scale, 13 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Arms: back arm guards the chest, front arm strikes or guards.
    const guardY = shoulderY + 22 * scale;
    limb(-width * 0.2, shoulderY + 8 * scale, -width * 0.42, guardY, 11 * scale, def.dark);
    if (fighter.state === STATE.ATTACK && fighter.attack !== null && (fighter.attack.id === 'jab' || fighter.attack.id === 'upper')) {
      if (fighter.attack.id === 'jab') {
        const reach = 86 * scale * extension;
        limb(width * 0.2, shoulderY + 8 * scale, width * 0.2 + reach, guardY - 6 * scale, 12 * scale, def.main);
        ctx.fillStyle = def.skin;
        ctx.beginPath();
        ctx.arc(width * 0.2 + reach, guardY - 6 * scale, 9 * scale, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const lift = 66 * scale * extension;
        limb(width * 0.2, shoulderY + 8 * scale, width * 0.34, guardY - lift, 12 * scale, def.main);
        ctx.fillStyle = def.skin;
        ctx.beginPath();
        ctx.arc(width * 0.34, guardY - lift, 9 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (fighter.state === STATE.WIN) {
      limb(width * 0.2, shoulderY + 8 * scale, width * 0.34, shoulderY - 52 * scale, 11 * scale, def.main);
      limb(-width * 0.2, shoulderY + 8 * scale, -width * 0.36, shoulderY - 46 * scale, 11 * scale, def.dark);
    } else if (fighter.state === STATE.BLOCK || fighter.state === STATE.BLOCKSTUN) {
      limb(width * 0.2, shoulderY + 8 * scale, width * 0.42, guardY + 6 * scale, 11 * scale, def.main);
      limb(-width * 0.2, shoulderY + 8 * scale, width * 0.3, guardY + 12 * scale, 11 * scale, def.dark);
    } else {
      limb(width * 0.2, shoulderY + 8 * scale, width * 0.42, guardY, 11 * scale, def.main);
      ctx.fillStyle = def.skin;
      ctx.beginPath();
      ctx.arc(width * 0.42, guardY, 8 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head with the fighter's mark: Kestrel's crest and scarf, Boulder's stone brow.
    ctx.fillStyle = def.skin;
    ctx.beginPath();
    ctx.arc(2 * scale, headY, 17 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.arc(6 * scale, headY - 4 * scale, 15 * scale, Math.PI * 0.9, Math.PI * 1.9);
    ctx.fill();
    if (def.id === 'kestrel') {
      ctx.fillStyle = def.light;
      ctx.beginPath();
      ctx.moveTo(-6 * scale, headY - 12 * scale);
      ctx.lineTo(-22 * scale, headY - 30 * scale);
      ctx.lineTo(-2 * scale, headY - 18 * scale);
      ctx.closePath();
      ctx.fill();
      // Trailing scarf.
      const wave = Math.sin(time * 6 + fighter.side) * 6;
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 7 * scale;
      ctx.beginPath();
      ctx.moveTo(-8 * scale, headY + 8 * scale);
      ctx.quadraticCurveTo(-34 * scale, headY + 10 * scale + wave, -52 * scale, headY + 2 * scale + wave);
      ctx.stroke();
    } else {
      ctx.fillStyle = def.accent;
      ctx.fillRect(-12 * scale, headY - 14 * scale, 26 * scale, 6 * scale);
      ctx.fillRect(-12 * scale, headY - 4 * scale, 26 * scale, 4 * scale);
    }
    // Eyes, looking toward the foe.
    ctx.fillStyle = '#14101d';
    ctx.beginPath();
    ctx.arc(10 * scale, headY - 2 * scale, 2.4 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Attack whoosh: a fading arc where the limb travels.
    if (fighter.state === STATE.ATTACK && fighter.attack !== null && extension > 0.4) {
      ctx.strokeStyle = `rgba(255, 224, 102, ${0.5 * extension})`;
      ctx.lineWidth = 5 * scale;
      ctx.beginPath();
      ctx.arc(width * 0.3, guardY - 10 * scale, 64 * scale * extension, -0.7, 0.7);
      ctx.stroke();
    }
    void x;
    void y;
    void bob;
  }

  function drawProjectile(projectile, state) {
    const owner = state.fighters[projectile.owner];
    const flicker = 1 + Math.sin(state.time * 30) * 0.15;
    ctx.fillStyle = owner.def.accent;
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, projectile.radius * 1.7 * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = owner.def.light;
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, projectile.radius * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(projectile.x, projectile.y, projectile.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      const alpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      if (particle.kind === 'spark') {
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = particle.size * 0.5;
        ctx.beginPath();
        ctx.moveTo(particle.x - particle.size, particle.y);
        ctx.lineTo(particle.x + particle.size, particle.y);
        ctx.moveTo(particle.x, particle.y - particle.size);
        ctx.lineTo(particle.x, particle.y + particle.size);
        ctx.stroke();
      } else {
        ctx.fillStyle = particle.color;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    for (const floater of state.floaters) {
      const alpha = clamp(floater.life / floater.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = floater.color;
      ctx.font = `900 ${26}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(floater.text, floater.x, floater.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHealthBar(fighter, index, state) {
    const width = 480;
    const height = 26;
    const y = 26;
    const x = index === 0 ? 36 : FIELD.width - 36 - width;
    const target = (fighter.hp / fighter.maxHp) * width;
    shownHp[index] = lerp(shownHp[index], target, 0.25);
    // Frame.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x - 4, y - 4, width + 8, height + 8);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 4, y - 4, width + 8, height + 8);
    // Chip (recent damage) then current health.
    ctx.fillStyle = PALETTE.healthChip;
    ctx.fillRect(x, y, shownHp[index], height);
    ctx.fillStyle = index === 0 ? PALETTE.healthP1 : PALETTE.healthP2;
    if (index === 0) ctx.fillRect(x, y, target, height);
    else ctx.fillRect(x + width - target, y, target, height);
    // Name and round pips.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 22px ${FONT}`;
    ctx.textAlign = index === 0 ? 'left' : 'right';
    const nameX = index === 0 ? x : x + width;
    ctx.fillText(`${fighter.def.name} — ${fighter.def.title}`, nameX, y + height + 28);
    for (let i = 0; i < 2; i += 1) {
      const pipX = index === 0 ? x + i * 26 : x + width - 20 - i * 26;
      ctx.fillStyle = i < fighter.roundsWon ? PALETTE.healthChip : PALETTE.healthBack;
      ctx.beginPath();
      ctx.arc(pipX + 10, y + height + 52, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Meter under the health bar.
    const meterY = y + height + 66;
    ctx.fillStyle = PALETTE.healthBack;
    ctx.fillRect(x, meterY, width, 10);
    ctx.fillStyle = index === 0 ? PALETTE.meterP1 : PALETTE.meterP2;
    const meterWidth = (fighter.meter / 100) * width;
    if (index === 0) ctx.fillRect(x, meterY, meterWidth, 10);
    else ctx.fillRect(x + width - meterWidth, meterY, meterWidth, 10);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(fighter.meter >= 25 ? 'EMBER BOLT READY' : 'METER', nameX, meterY + 26);
    void state;
  }

  function drawTimer(state) {
    const seconds = Math.max(0, Math.ceil(state.timerFrames / 60));
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.arc(640, 52, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = PALETTE.timer;
    ctx.font = `900 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(seconds), 640, 64);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(`ROUND ${state.round}`, 640, 108);
  }

  function drawBanner(state) {
    if (state.time >= state.bannerUntil || state.bannerText === '') return;
    const age = state.bannerUntil - state.time;
    const total = 2.2;
    const progress = clamp(1 - age / total, 0, 1);
    const scaleIn = progress < 0.15 ? 0.6 + (progress / 0.15) * 0.4 : 1;
    const alpha = age < 0.4 ? age / 0.4 : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(640, 300);
    ctx.scale(scaleIn, scaleIn);
    ctx.font = `900 92px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20, 10, 20, 0.85)';
    ctx.strokeText(state.bannerText, 0, 0);
    ctx.fillStyle = state.bannerText.includes('WINS') ? PALETTE.healthChip : PALETTE.text;
    ctx.fillText(state.bannerText, 0, 0);
    if (state.bannerSub !== '') {
      ctx.font = `700 26px ${FONT}`;
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(state.bannerSub, 0, 48);
    }
    ctx.restore();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(16, 10, 24, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `900 110px ${FONT}`;
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(20, 10, 20, 0.9)';
    ctx.strokeText('EMBER CLASH', 640, 190);
    const titleGradient = ctx.createLinearGradient(0, 100, 0, 200);
    titleGradient.addColorStop(0, '#ffd166');
    titleGradient.addColorStop(0.55, '#ff5a3c');
    titleGradient.addColorStop(1, '#e2483d');
    ctx.fillStyle = titleGradient;
    ctx.fillText('EMBER CLASH', 640, 190);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText('A two-player fighting game — one keyboard, one arena', 640, 238);
    const blink = Math.sin(state.time * 3) > -0.2;
    if (blink) {
      ctx.fillStyle = PALETTE.healthChip;
      ctx.font = `900 34px ${FONT}`;
      ctx.fillText('Press ENTER or click to start', 640, 690);
    }
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Player 1 — A/D move · W jump · S block · F jab · G kick · H uppercut · J ember bolt', 640, 600);
    ctx.fillText('Player 2 — Arrows move · ↑ jump · ↓ block · K jab · L kick · ; uppercut · \' ember bolt', 640, 628);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `700 18px ${FONT}`;
      ctx.fillText(`Matches won on this machine: ${best}`, 640, 96);
    }
    void state;
  }

  function drawOver(state) {
    const winner = state.matchWinner >= 0 ? state.fighters[state.matchWinner] : null;
    ctx.fillStyle = 'rgba(16, 10, 24, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    if (winner !== null) {
      ctx.font = `900 84px ${FONT}`;
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(20, 10, 20, 0.9)';
      ctx.strokeText(`${winner.def.name} WINS`, 640, 250);
      ctx.fillStyle = winner.def.light;
      ctx.fillText(`${winner.def.name} WINS`, 640, 250);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 28px ${FONT}`;
      ctx.fillText(`${winner.def.name} takes the match ${winner.roundsWon} — ${state.fighters[1 - state.matchWinner].roundsWon}`, 640, 300);
    }
    ctx.fillStyle = PALETTE.healthChip;
    ctx.font = `900 30px ${FONT}`;
    const blink = Math.sin(state.time * 3) > -0.2;
    if (blink) ctx.fillText('Press ENTER for a rematch', 640, 690);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(16, 10, 24, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 330);
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText('Press P or Escape to keep fighting', 640, 380);
  }

  return {
    draw(state, screen, best) {
      const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
      const offsetX = (canvas.width - FIELD.width * scale) / 2;
      const offsetY = (canvas.height - FIELD.height * scale) / 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const shakeX = state.shake > 0 ? Math.sin(state.time * 61) * state.shake * 0.6 : 0;
      const shakeY = state.shake > 0 ? Math.cos(state.time * 53) * state.shake * 0.4 : 0;
      ctx.setTransform(scale, 0, 0, scale, offsetX + shakeX * scale, offsetY + shakeY * scale);
      drawStage(state);
      if (screen === SCREEN_TITLE) {
        for (const fighter of state.fighters) drawFighter(fighter, state.time);
      } else {
        for (const fighter of state.fighters) drawFighter(fighter, state.time);
        for (const projectile of state.projectiles) drawProjectile(projectile, state);
        drawParticles(state);
        drawHealthBar(state.fighters[0], 0, state);
        drawHealthBar(state.fighters[1], 1, state);
        drawTimer(state);
        drawBanner(state);
      }
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_OVER) drawOver(state);
      else if (screen === SCREEN_PAUSED) drawPaused();
    },
  };
}
