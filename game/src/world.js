// The game's rules and state, with no drawing and no browser in it: the tile world, the
// player, the resource nodes, the structures, the wolves, the day/night cycle, hunger and
// health. step() advances one fixed step and returns what happened as bit flags, so the caller
// can react without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns, except the short-lived lists step() hands back through events.

import { CRAFT, DAY, FIELD, GATHER, NODE, PLAYER, SCORE, WOLF } from './config.js';
import { gatherNearest } from './gather.js';
import { tryBuild, tryCook, tryEat } from './craft.js';
import { spawnNightPack, updateWolves } from './enemies.js';

export const EVENT_GATHERED = 1;
export const EVENT_BUILT = 2;
export const EVENT_HIT = 4;
export const EVENT_EATEN = 8;
export const EVENT_NIGHT = 16;
export const EVENT_DAWN = 32;
export const EVENT_OVER = 64;

const TILE = 40;
const COLS = FIELD.width / TILE;
const ROWS = FIELD.height / TILE;

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2,
    y: FIELD.height / 2 + 60,
    radius: PLAYER.radius,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    invulnerable: 0,
    facing: 1,
    walking: false,
    gatherTarget: null,
    gatherProgress: 0,
  };
  const inv = { wood: 0, stone: 0, berries: 0, fiber: 0, cooked: 0 };
  const state = {
    player,
    inv,
    nodes: [],
    structures: [],
    wolves: [],
    tiles: [],
    pond: null,
    time: 0,
    day: 1,
    night: false,
    dusk: false,
    score: 0,
    gathered: 0,
    built: 0,
    wolvesScared: 0,
    over: false,
    message: '',
    messageTimer: 0,
  };

  function scatterNodes() {
    const kinds = ['tree', 'tree', 'tree', 'tree', 'tree', 'tree', 'rock', 'rock', 'rock', 'bush', 'bush', 'bush', 'grass', 'grass', 'grass'];
    for (let index = 0; index < 26; index += 1) {
      const kind = kinds[index % kinds.length];
      const node = {
        kind,
        x: 70 + random() * (FIELD.width - 140),
        y: 90 + random() * (FIELD.height - 170),
        amount: NODE[kind].amount,
        max: NODE[kind].amount,
      };
      // Keep the spawn clearing and the pond free of nodes.
      if (distance(node, player) < 110) continue;
      if (state.pond && Math.hypot(node.x - state.pond.x, node.y - state.pond.y) < state.pond.r + 50) continue;
      state.nodes.push(node);
    }
  }

  function buildTiles() {
    state.tiles = [];
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const shade = random();
        state.tiles.push({ col, row, shade: shade < 0.25 ? 1 : shade < 0.5 ? 2 : 0, flower: random() < 0.06 });
      }
    }
    state.pond = { x: 180 + random() * 120, y: 130 + random() * 80, r: 64 + random() * 26 };
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2 + 60;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.invulnerable = 0;
    player.gatherTarget = null;
    player.gatherProgress = 0;
    inv.wood = 0;
    inv.stone = 0;
    inv.berries = 0;
    inv.fiber = 0;
    inv.cooked = 0;
    state.nodes = [];
    state.structures = [];
    state.wolves = [];
    state.time = 0;
    state.day = 1;
    state.night = false;
    state.dusk = false;
    state.score = 0;
    state.gathered = 0;
    state.built = 0;
    state.wolvesScared = 0;
    state.over = false;
    state.message = '';
    state.messageTimer = 0;
    buildTiles();
    scatterNodes();
  }

  function isNight() {
    return state.time >= DAY.nightStart;
  }

  function isDusk() {
    return state.time >= DAY.dayEnd && state.time < DAY.nightStart;
  }

  function nearFire() {
    for (const structure of state.structures) {
      if (structure.type === 'campfire' && distance(player, structure) < CRAFT.campfire.lightRadius) return structure;
    }
    return null;
  }

  function say(text) {
    state.message = text;
    state.messageTimer = 3;
  }

  /**
   * One fixed step. `move` is a normalised vector, `actions` the ACTION_* flags pressed since
   * the last step. With `harmless` set (the title screen's backdrop) the world idles: time
   * passes but nothing hurts the player and nothing scores.
   */
  function step(dt, move, actions, harmless) {
    let events = 0;
    if (state.over) return events;
    state.time += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;

    // Day rolls over: dawn ends the night, the pack flees, the score grows.
    if (state.time >= DAY.length) {
      state.time -= DAY.length;
      state.day += 1;
      state.night = false;
      state.dusk = false;
      state.wolves = [];
      if (!harmless) {
        state.score += SCORE.perNight;
        events |= EVENT_DAWN;
        say(`Dawn of day ${state.day} — you survived the night! +${SCORE.perNight}`);
      }
    }
    const nightNow = isNight();
    if (nightNow && !state.night && !harmless) {
      state.night = true;
      spawnNightPack(state, random);
      events |= EVENT_NIGHT;
      say('Night falls — wolves are coming. Stay by the fire!');
    }
    state.dusk = isDusk();

    // Movement, kept inside the world and out of the pond.
    const speed = PLAYER.speed * (player.gatherTarget ? 0.55 : 1);
    player.x = Math.min(FIELD.width - player.radius, Math.max(player.radius, player.x + move.x * speed * dt));
    player.y = Math.min(FIELD.height - player.radius, Math.max(player.radius + 56, player.y + move.y * speed * dt));
    if (state.pond) {
      const d = distance(player, state.pond);
      if (d < state.pond.r + player.radius - 6) {
        const push = (state.pond.r + player.radius - 6 - d) || 1;
        player.x += ((player.x - state.pond.x) / (d || 1)) * push;
        player.y += ((player.y - state.pond.y) / (d || 1)) * push;
      }
    }
    player.walking = move.x !== 0 || move.y !== 0;
    if (move.x !== 0) player.facing = move.x > 0 ? 1 : -1;
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    if (!harmless) {
      // Hunger drains; starving hurts. A warm, fed player heals by the fire.
      const drain = state.night ? PLAYER.hungerDrainNight : PLAYER.hungerDrain;
      player.hunger = Math.max(0, player.hunger - drain * dt);
      if (player.hunger === 0) {
        player.health -= PLAYER.starveDamage * dt;
      } else if (nearFire()) {
        player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.warmHeal * dt);
      }
    }

    // Gathering: hold E or click near a node; the work bar fills, then the yield lands.
    const gathered = gatherNearest(state, dt, actions, harmless);
    if (gathered) {
      events |= EVENT_GATHERED;
      state.gathered += 1;
      state.score += SCORE.perGather;
    }

    // Building, eating and cooking from the action flags.
    if (actions) {
      const built = tryBuild(state, actions, say);
      if (built) {
        events |= EVENT_BUILT;
        state.built += 1;
        state.score += SCORE.perBuild;
      }
      if (tryEat(state, actions, say)) events |= EVENT_EATEN;
      tryCook(state, actions, say);
    }

    // Wolves hunt at night and are pushed back by firelight.
    if (!harmless) {
      const wolfEvents = updateWolves(state, dt, random);
      events |= wolfEvents.events;
      state.wolvesScared += wolfEvents.scared;
      state.score += wolfEvents.scared * SCORE.perWolfScared;
      if (wolfEvents.hit) {
        player.health -= WOLF.damage;
        player.invulnerable = PLAYER.invulnerable;
        events |= EVENT_HIT;
      }
    }

    if (player.health <= 0) {
      player.health = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, isNight, isDusk, nearFire, say };
}
