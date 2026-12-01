// Emberfall: every tuning number and colour in one place. The world is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 48 s of daylight, 10 s of dusk, 32 s of night. */
export const DAY = { length: 90, dayEnd: 48, nightStart: 58 };

export const PLAYER = {
  radius: 16,
  speed: 250,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger points lost per second; faster at night, when the body burns to stay warm. */
  hungerDrain: 0.55,
  hungerDrainNight: 0.9,
  /** Health lost per second while starving. */
  starveDamage: 3,
  /** Health regained per second while standing in a campfire's warmth, fed. */
  warmHeal: 2.5,
  invulnerable: 0.8,
};

export const GATHER = {
  /** How close the player must be to work a resource node. */
  range: 64,
  /** Seconds of work to finish one gather. */
  time: 0.9,
};

export const NODE = {
  tree: { yield: { wood: 2 }, amount: 3, color: '#2f6b3a' },
  rock: { yield: { stone: 2 }, amount: 3, color: '#8d9299' },
  bush: { yield: { berries: 3 }, amount: 3, color: '#7a4a8f' },
  grass: { yield: { fiber: 2 }, amount: 2, color: '#b8a13a' },
};

export const CRAFT = {
  campfire: { cost: { wood: 3, stone: 2 }, lightRadius: 190, name: 'Campfire' },
  wall: { cost: { wood: 2 }, name: 'Wooden wall' },
  /** A cooked berry restores this much hunger; a raw berry restores less. */
  cookedBerry: 34,
  rawBerry: 14,
};

export const WOLF = {
  radius: 15,
  speed: 175,
  speedNight: 205,
  health: 30,
  damage: 12,
  attackCooldown: 1.1,
  /** Wolves will not step inside a campfire's light. */
  fireRepel: 175,
  /** How many wolves arrive each night, plus one per night survived. */
  basePack: 2,
};

export const SCORE = {
  perGather: 5,
  perBuild: 25,
  perNight: 100,
  perWolfScared: 10,
};

export const PALETTE = {
  backdrop: '#0d1117',
  grass: '#4a7c3f',
  grassDark: '#3d6a35',
  grassLight: '#5b8f4c',
  dirt: '#7a5c3e',
  pond: '#3f7fa8',
  pondEdge: '#2e5f80',
  tree: '#245c2e',
  treeTop: '#2f7a3c',
  rock: '#8d9299',
  rockDark: '#6e737a',
  berry: '#8e4fa8',
  fiber: '#c9b458',
  player: '#e8b34b',
  cloak: '#5b3a8c',
  wolf: '#5a5f6b',
  wolfDark: '#3c4048',
  wolfEye: '#ff5a4e',
  fire: '#ff9a2a',
  fireCore: '#ffd23e',
  wall: '#8a6a42',
  text: '#f2ead8',
  muted: '#c9bd9f',
  panel: '#1d2417',
  barBack: '#20261c',
  health: '#e5534b',
  hunger: '#f2a93b',
  night: '#0a1026',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
