// Gobble Run — The Great Turkey Escape: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. The turkey runs left-to-right through a
// farmyard at dusk while the farmer chases from behind; reach the forest 1500 m away
// and the turkey is free. Every hazard, pickup and speed below is tuned so a fair run
// is always possible: gaps scale with speed, and no two tall hazards land on one jump.

export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The turkey: a fixed screen x, a vertical body that jumps, flaps and ducks. */
export const PLAYER = {
  x: 296,
  width: 74,
  height: 66,
  duckHeight: 40,
  gravity: 2600,
  jumpVelocity: -980,
  doubleJumpVelocity: -840,
  invulnerable: 1.6,
};

/** How far, in metres, the forest — and freedom — lies from the farmhouse door. */
export const GOAL_DISTANCE_M = 1500;

/** Pixels of scroll per metre of distance. */
export const PX_PER_M = 40;

export const LIVES = 3;

export const SPEED = {
  base: 330,
  max: 640,
  /** Extra px/s gained per 100 m travelled, up to the max. */
  per100m: 22,
  /** Left/right keys nudge the pace a little; the run never stops. */
  nudge: 46,
};

/** The farmer behind you: 0 is far away, 1 is caught. A hit lunges him closer. */
export const FARMER = {
  hitLunge: 0.34,
  decayPerSecond: 0.022,
  graceSeconds: 2.5,
};

export const HAZARD = {
  fence: { width: 46, height: 64 },
  hay: { width: 84, height: 58 },
  oven: { width: 96, height: 118 },
  knifeSwing: { width: 30, height: 120, reach: 150 },
  knifeFly: { width: 86, height: 26 },
};

export const CORN = { size: 30, points: 10 };
export const FEATHER = { size: 34 };

/** Seconds between spawn decisions, shrinking as the run gets faster. */
export const SPAWN = { baseGap: 1.15, minGap: 0.62, gapPer100m: 0.03 };

/** How many obstacles, pickups and particles can exist at once; pools are allocated once. */
export const POOL_OBSTACLES = 24;
export const POOL_ITEMS = 32;
export const POOL_PARTICLES = 160;

export const PALETTE = {
  backdrop: '#1a1026',
  skyTop: '#2b1b4d',
  skyMid: '#b34a5e',
  skyLow: '#ff9a52',
  sun: '#ffd97a',
  sunGlow: 'rgba(255, 190, 90, 0.35)',
  hillFar: '#5c2f52',
  hillNear: '#3c2140',
  barn: '#57282e',
  barnRoof: '#3a1a20',
  ground: '#6b4a2f',
  groundTop: '#8a6a3f',
  grass: '#7d9b4a',
  grassDark: '#5d7a35',
  fence: '#7a5230',
  fenceDark: '#5d3d22',
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d22',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c95f3c', '#8f4a8a'],
  turkeyHead: '#e8e4da',
  turkeyBeak: '#e8a33c',
  wattle: '#e5534b',
  snood: '#d94f43',
  farmerShirt: '#4a6b8a',
  farmerOveralls: '#3a4a6b',
  farmerHat: '#c9a86a',
  farmerSkin: '#e8b98a',
  ovenBody: '#4a4a52',
  ovenDoor: '#2e2e36',
  ovenFire: '#ff7a2a',
  ovenFireHot: '#ffd23c',
  knifeBlade: '#d7dde6',
  knifeEdge: '#f4f7fa',
  knifeHandle: '#7a4a26',
  hay: '#d9a83c',
  hayDark: '#b8892a',
  corn: '#f2c94c',
  cornDark: '#d9a83c',
  featherGold: '#ffd23c',
  panel: 'rgba(26, 16, 38, 0.88)',
  panelEdge: '#e8a33c',
  text: '#fdf6e3',
  muted: '#c9b8a3',
  danger: '#ff5a4a',
  safe: '#7ddb6a',
  heart: '#ff6b81',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-run.best';
