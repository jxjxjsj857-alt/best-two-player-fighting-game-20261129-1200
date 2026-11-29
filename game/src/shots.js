// The screenshot scenes behind ?shot=start|play|clash|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a small autopilot, so
// the frame is what a short game really looks like and the same seed always gives the same
// frame. Nothing here draws: the renderer paints the staged world exactly as it paints play.
import { FIELD, STEP } from './config.js';
import { blankInput } from './input.js';
import { createRandom } from './random.js';
import { EVENT_HIT } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** A pilot that plays one fighter: walks into range, then mixes jabs, kicks, uppercuts and bolts. */
function makePilot(random, aggression) {
  let decideIn = 0;
  let held = blankInput();
  return function pilot(fighter, foe) {
    decideIn -= SAMPLE;
    if (decideIn > 0) {
      // Keep holding the last decision; clear one-shot presses after the first step.
      const kept = { ...held, jab: false, kick: false, upper: false, special: false, jump: false };
      held = kept;
      return { ...kept };
    }
    decideIn = 0.3 + random() * 0.35;
    const input = blankInput();
    const gap = Math.abs(foe.x - fighter.x);
    const toward = foe.x > fighter.x ? 1 : -1;
    const roll = random();
    if (gap > 190) {
      input.move = toward;
      if (roll < 0.12 * aggression) input.jump = true;
    } else if (gap > 120) {
      input.move = toward;
      if (roll < 0.25 * aggression) input.kick = true;
      else if (roll < 0.32 * aggression) input.jump = true;
    } else if (roll < 0.14) {
      input.block = true;
    } else if (roll < 0.2) {
      input.move = -toward;
    } else if (roll < 0.55) {
      input.jab = true;
    } else if (roll < 0.8) {
      input.kick = true;
    } else if (roll < 0.9) {
      input.upper = true;
    } else if (fighter.meter >= 25) {
      input.special = true;
    } else {
      input.jab = true;
    }
    held = input;
    return { ...input };
  };
}

/** Step the world through its intro until the fighters may move. */
function skipIntro(world) {
  const blank = blankInput();
  for (let i = 0; i < 600; i += 1) {
    if (world.state.phase === 'fight') return true;
    world.step(blank, blank);
  }
  return world.state.phase === 'fight';
}

/**
 * Set `world` to the named scene (start, play, clash or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const seed = 20261129;
  if (name !== 'play' && name !== 'clash' && name !== 'end') {
    // Title: let the fighters idle on the stage for a few seconds.
    for (let i = 0; i < 180; i += 1) world.step(blankInput(), blankInput());
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'clash') {
    skipIntro(world);
    const random = createRandom(seed + 7);
    const pilot1 = makePilot(random, 1);
    const pilot2 = makePilot(random, 1);
    // Walk both fighters to mid-range, then fire both bolts on the same step.
    const blank = blankInput();
    for (let i = 0; i < 600; i += 1) {
      const [f0, f1] = world.state.fighters;
      if (Math.abs(f0.x - f1.x) < 420) break;
      world.step({ ...blank, move: f0.x < f1.x ? 1 : -1 }, { ...blank, move: f1.x < f0.x ? -1 : 1 });
    }
    // Fill the meters, then throw both bolts together and catch them just before they meet.
    world.state.fighters[0].meter = 100;
    world.state.fighters[1].meter = 100;
    world.step({ ...blank, special: true }, { ...blank, special: true });
    for (let i = 0; i < 10; i += 1) world.step(blank, blank);
    // The bolts leave the fighters' hands on the tenth step; give them nine more so they
    // are closing on each other across the middle of the stage when the frame is taken.
    for (let i = 0; i < 9; i += 1) world.step(blank, blank);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    skipIntro(world);
    const random = createRandom(seed + 3);
    const pilot1 = makePilot(random, 1.4);
    const passive = () => blankInput();
    for (let i = 0; i < 60 * 120; i += 1) {
      const [f0, f1] = world.state.fighters;
      if (world.state.phase === 'matchEnd') break;
      if (world.state.phase === 'fight') world.step(pilot1(f0, f1), passive());
      else world.step(blankInput(), blankInput());
    }
    return { screen: world.state.phase === 'matchEnd' ? SCREEN_OVER : SCREEN_PLAY, best: 1 };
  }
  // play: a real exchange, captured just after a hit lands.
  skipIntro(world);
  const random = createRandom(seed);
  const pilot1 = makePilot(random, 1);
  const pilot2 = makePilot(random, 1);
  let events = 0;
  const blank = blankInput();
  for (let i = 0; i < 60 * 14; i += 1) {
    const [f0, f1] = world.state.fighters;
    if (world.state.phase !== 'fight') break;
    events = world.step(pilot1(f0, f1), pilot2(f1, f0));
    if (world.state.time > 6 && events & EVENT_HIT) {
      for (let j = 0; j < 5; j += 1) world.step(blank, blank);
      break;
    }
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
