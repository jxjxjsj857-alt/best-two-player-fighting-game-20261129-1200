// Keyboard and pointer input for two players on one keyboard. Held keys give movement and
// block; attacks and jumps are one-shot presses, queued as flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. The world steps on a
// plain per-player input object, so a scripted autopilot can drive the same shape.
//
// Player 1: A/D move, W jump, S block, F jab, G kick, H uppercut, J ember bolt.
// Player 2: arrows move/jump/block, K jab, L kick, ; uppercut, ' ember bolt.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  block: 'KeyS',
  jab: 'KeyF',
  kick: 'KeyG',
  upper: 'KeyH',
  special: 'KeyJ',
};

const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  block: 'ArrowDown',
  jab: 'KeyK',
  kick: 'KeyL',
  upper: 'Semicolon',
  special: 'Quote',
};

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

/** A blank per-player step input: no movement, no presses. */
export function blankInput() {
  return { move: 0, jump: false, block: false, jab: false, kick: false, upper: false, special: false };
}

function createPlayerKeys(mapping) {
  const held = { left: false, right: false, jump: false, block: false };
  const pressed = { jump: false, jab: false, kick: false, upper: false, special: false };
  const codes = new Map();
  for (const [name, code] of Object.entries(mapping)) codes.set(code, name);
  return {
    codes,
    down(code, repeat) {
      const name = codes.get(code);
      if (name === undefined) return false;
      if (name in held) held[name] = true;
      if (name in pressed && !repeat) pressed[name] = true;
      return true;
    },
    up(code) {
      const name = codes.get(code);
      if (name === undefined) return false;
      if (name in held) held[name] = false;
      return true;
    },
    releaseAll() {
      for (const key of Object.keys(held)) held[key] = false;
    },
    /** The step input for this player since the last call; edge presses are consumed. */
    take() {
      const input = {
        move: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        jump: pressed.jump,
        block: held.block,
        jab: pressed.jab,
        kick: pressed.kick,
        upper: pressed.upper,
        special: pressed.special,
      };
      pressed.jump = false;
      pressed.jab = false;
      pressed.kick = false;
      pressed.upper = false;
      pressed.special = false;
      return input;
    },
  };
}

export function createInput(target) {
  const p1 = createPlayerKeys(P1_KEYS);
  const p2 = createPlayerKeys(P2_KEYS);
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (p1.down(event.code, event.repeat) || p2.down(event.code, event.repeat)) {
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    p1.up(event.code);
    p2.up(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    p1.releaseAll();
    p2.releaseAll();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The two step inputs, each consumed on read. */
    takeBoth() {
      return [p1.take(), p2.take()];
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
