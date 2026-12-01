// Crafting and eating: spend what was gathered to answer the night. A campfire (1) costs
// wood and stone and lights a circle wolves will not enter; a wooden wall (2) blocks them.
// Berries (3) are eaten raw, or cooked (4) beside a fire for a much fuller meal.

import { CRAFT } from './config.js';
import { ACTION_COOK, ACTION_EAT, ACTION_FIRE, ACTION_WALL } from './input.js';

function canAfford(inv, cost) {
  for (const key of Object.keys(cost)) if ((inv[key] ?? 0) < cost[key]) return false;
  return true;
}

function pay(inv, cost) {
  for (const key of Object.keys(cost)) inv[key] -= cost[key];
}

function costText(cost) {
  return Object.keys(cost)
    .map((key) => `${cost[key]} ${key}`)
    .join(' + ');
}

/** Build from the action flags. Returns true when a structure went up. */
export function tryBuild(state, actions, say) {
  const player = state.player;
  if (actions & ACTION_FIRE) {
    if (!canAfford(state.inv, CRAFT.campfire.cost)) {
      say(`Campfire needs ${costText(CRAFT.campfire.cost)}`);
      return false;
    }
    pay(state.inv, CRAFT.campfire.cost);
    state.structures.push({ type: 'campfire', x: player.x, y: player.y + 34, lit: true, flicker: 0 });
    say('Campfire built — its light keeps the wolves back.');
    return true;
  }
  if (actions & ACTION_WALL) {
    if (!canAfford(state.inv, CRAFT.wall.cost)) {
      say(`A wall needs ${costText(CRAFT.wall.cost)}`);
      return false;
    }
    pay(state.inv, CRAFT.wall.cost);
    state.structures.push({ type: 'wall', x: player.x + player.facing * 44, y: player.y, hp: 40 });
    say('Wooden wall raised.');
    return true;
  }
  return false;
}

/** Eat a raw berry (3). Returns true when one was eaten. */
export function tryEat(state, actions, say) {
  if (!(actions & ACTION_EAT)) return false;
  if (state.inv.cooked > 0) {
    state.inv.cooked -= 1;
    state.player.hunger = Math.min(100, state.player.hunger + CRAFT.cookedBerry);
    say('Ate a roasted berry. Warm and full.');
    return true;
  }
  if (state.inv.berries > 0) {
    state.inv.berries -= 1;
    state.player.hunger = Math.min(100, state.player.hunger + CRAFT.rawBerry);
    say('Ate a berry. Better than nothing.');
    return true;
  }
  say('Nothing to eat — pick berries from the purple bushes.');
  return false;
}

/** Cook berries (4) into roasted ones, only beside a lit campfire. */
export function tryCook(state, actions, say) {
  if (!(actions & ACTION_COOK)) return;
  const fire = state.structures.find((s) => s.type === 'campfire');
  if (!fire) {
    say('Cooking needs a campfire first (press 1).');
    return;
  }
  if (state.inv.berries <= 0) {
    say('No berries to cook — pick some first.');
    return;
  }
  state.inv.berries -= 1;
  state.inv.cooked += 1;
  say('Roasted a berry over the fire.');
}
