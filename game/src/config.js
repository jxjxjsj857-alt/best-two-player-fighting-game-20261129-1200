// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 600, leftWall: 56, rightWall: 1224 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the higher health wins when it runs out. */
export const ROUND_SECONDS = 60;
/** Rounds a fighter must win to take the match. */
export const ROUNDS_TO_WIN = 2;
/** Seconds the ROUND / FIGHT banners show before the fighters may move. */
export const INTRO_SECONDS = 1.6;
/** Seconds the K.O. / TIME banner shows before the next round or the match screen. */
export const OUTRO_SECONDS = 2.2;

export const GRAVITY = 2400;
export const WALK_PUSH = 26;
/** How far apart the fighters stand when a round opens. */
export const START_GAP = 340;

export const FIGHTER = {
  width: 64,
  height: 148,
  crouchHeight: 104,
  /** Pixels a blocked hit still chips through, and the meter a hit builds. */
  chipDamage: 1,
  meterOnHitDealt: 7,
  meterOnHitTaken: 4,
  meterOnBlock: 3,
  specialCost: 25,
};

/**
 * One move: frames at 60 fps (startup / active / recovery), reach in pixels from the
 * attacker's front edge, damage, hitstun and blockstun in frames, and how far the victim
 * is knocked back. A move also has a kind so the renderer knows which limb to extend.
 */
export const MOVES = {
  jab: { kind: 'punch', startup: 4, active: 3, recovery: 8, reach: 78, damage: 4, hitstun: 12, blockstun: 7, knockback: 60, launch: 0, meter: 7 },
  kick: { kind: 'kick', startup: 8, active: 4, recovery: 14, reach: 112, damage: 8, hitstun: 18, blockstun: 11, knockback: 150, launch: 0, meter: 7 },
  upper: { kind: 'upper', startup: 12, active: 6, recovery: 20, reach: 92, damage: 12, hitstun: 24, blockstun: 14, knockback: 220, launch: 620, meter: 7 },
};

export const PROJECTILE = {
  speed: 620,
  radius: 16,
  damage: 7,
  hitstun: 16,
  blockstun: 10,
  knockback: 120,
  /** Frames of recovery after throwing one. */
  recovery: 24,
  /** Meter the thrower gains when the bolt lands. */
  meter: 7,
};

/** The two original fighters. Same move list, different bodies: one quick and light, one slow and heavy. */
export const FIGHTERS = [
  {
    id: 'kestrel',
    name: 'KESTREL',
    title: 'the Swift Gale',
    walkSpeed: 330,
    jumpSpeed: 780,
    hp: 100,
    damageScale: 1.0,
    heightScale: 0.94,
    widthScale: 0.92,
    // Crimson and ember orange, with a feathered crest and a trailing scarf.
    main: '#e2483d',
    dark: '#8f1f1a',
    light: '#ffb347',
    accent: '#ffd166',
    skin: '#f2c9a0',
  },
  {
    id: 'boulder',
    name: 'BOULDER',
    title: 'the Living Rock',
    walkSpeed: 250,
    jumpSpeed: 700,
    hp: 110,
    damageScale: 1.15,
    heightScale: 1.08,
    widthScale: 1.18,
    // Slate teal and stone grey, with rocky shoulder plates.
    main: '#2e8f86',
    dark: '#17463f',
    light: '#7fd1c0',
    accent: '#c9d6d2',
    skin: '#d8cfc0',
  },
];

export const PALETTE = {
  backdrop: '#14101d',
  skyTop: '#2b1d4e',
  skyMid: '#57294a',
  skyLow: '#8a3b2e',
  ground: '#241a20',
  groundLine: '#3a2a33',
  pillar: '#1d1424',
  pillarEdge: '#33244a',
  torch: '#ff9a3c',
  panel: '#1d1626',
  panelEdge: '#4a3560',
  text: '#f5efe4',
  muted: '#b9a8c9',
  healthBack: '#2a1f2e',
  healthP1: '#ff5a3c',
  healthP2: '#37c8ab',
  healthChip: '#ffd166',
  meterP1: '#ffb347',
  meterP2: '#7fd1c0',
  timer: '#f5efe4',
  spark: '#ffe066',
  sparkHot: '#ff7a3c',
  dust: '#8a7a8a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match wins are kept between visits (this browser only). */
export const BEST_KEY = 'ember-clash.wins';
