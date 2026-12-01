// The night's threat: wolves. A pack spawns at the world's edge when night falls, hunts the
// player, and will not step inside a campfire's light — a wolf that hits the light turns and
// keeps its distance. At dawn the pack is gone. Walls slow them: a wolf that reaches a wall
// chews through it instead of the player.

import { CRAFT, FIELD, WOLF } from './config.js';

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function spawnNightPack(state, random) {
  const count = WOLF.basePack + (state.day - 1);
  for (let index = 0; index < count; index += 1) {
    const edge = Math.floor(random() * 4);
    const wolf = { x: 0, y: 0, hp: WOLF.health, speed: WOLF.speed, cooldown: 0, scared: false };
    if (edge === 0) {
      wolf.x = random() * FIELD.width;
      wolf.y = 80;
    } else if (edge === 1) {
      wolf.x = random() * FIELD.width;
      wolf.y = FIELD.height - 40;
    } else if (edge === 2) {
      wolf.x = 40;
      wolf.y = 100 + random() * (FIELD.height - 180);
    } else {
      wolf.x = FIELD.width - 40;
      wolf.y = 100 + random() * (FIELD.height - 180);
    }
    state.wolves.push(wolf);
  }
}

/**
 * Move every wolf one step. Returns { events, scared, hit }: scared counts wolves driven
 * back by firelight this step, hit is true when one landed a bite.
 */
export function updateWolves(state, dt, random) {
  let scared = 0;
  let hit = false;
  const player = state.player;
  for (const wolf of state.wolves) {
    if (wolf.cooldown > 0) wolf.cooldown -= dt;
    const d = distance(wolf, player);
    // Firelight: a wolf inside the glow backs away and counts as scared off.
    let repelled = false;
    for (const structure of state.structures) {
      if (structure.type !== 'campfire') continue;
      const fd = distance(wolf, structure);
      if (fd < CRAFT.campfire.lightRadius) {
        const away = Math.atan2(wolf.y - structure.y, wolf.x - structure.x);
        wolf.x += Math.cos(away) * WOLF.speed * dt;
        wolf.y += Math.sin(away) * WOLF.speed * dt;
        repelled = true;
        if (!wolf.scared) {
          wolf.scared = true;
          // Counted once per wolf per night: a wolf pacing the fire's edge
          // must not farm the score by stepping in and out.
          if (!wolf.counted) {
            wolf.counted = true;
            scared += 1;
          }
        }
        break;
      }
    }
    if (repelled) continue;
    wolf.scared = false;
    // Walls: chew through one in the way instead of walking past it.
    let blocked = false;
    for (const structure of state.structures) {
      if (structure.type !== 'wall') continue;
      if (distance(wolf, structure) < 34) {
        structure.hp -= 18 * dt;
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    // Hunt: run at the player, faster in the dark.
    const speed = state.night ? WOLF.speedNight : WOLF.speed;
    const angle = Math.atan2(player.y - wolf.y, player.x - wolf.x);
    wolf.x += Math.cos(angle) * speed * dt;
    wolf.y += Math.sin(angle) * speed * dt;
    if (d < WOLF.radius + player.radius + 4 && wolf.cooldown <= 0 && player.invulnerable === 0) {
      wolf.cooldown = WOLF.attackCooldown;
      hit = true;
    }
    // Keep wolves in the world.
    wolf.x = Math.min(FIELD.width - 10, Math.max(10, wolf.x));
    wolf.y = Math.min(FIELD.height - 10, Math.max(70, wolf.y));
  }
  // Walls chewed through collapse.
  state.structures = state.structures.filter((s) => s.type !== 'wall' || s.hp > 0);
  return { events: 0, scared, hit };
}
