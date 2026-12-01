// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot, so the frame
// is what a short game really looks like and the same seed always gives the same frame.
//
// The play autopilot gathers by day (nearest node first, chopping wood, then stone, then
// berries), builds a campfire as soon as it can afford one, eats when hungry, and at night
// stands by the fire while the wolves pace outside its light. The end autopilot gathers
// nothing, builds nothing and wanders in the dark, so the wolves catch it — a game over
// frame, as a careless night ends.

import { CRAFT, DAY, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { nearestNode, nearestNodeAny } from './gather.js';
import { ACTION_COOK, ACTION_EAT, ACTION_FIRE, ACTION_GATHER } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 8;
const PLAY_SECONDS = 78;
const END_LIMIT_SECONDS = 300;

function autopilotPlay(state) {
  const player = state.player;
  // Hungry and holding food: eat.
  if (player.hunger < 45 && (state.inv.berries > 0 || state.inv.cooked > 0)) return { move: { x: 0, y: 0 }, actions: ACTION_EAT };
  // Cooked food first, beside the fire.
  if (state.inv.berries > 0 && state.structures.some((s) => s.type === 'campfire')) {
    return { move: { x: 0, y: 0 }, actions: ACTION_COOK };
  }
  // At night, stand by the fire — close enough for its light, far enough to be seen.
  if (state.night) {
    const fire = state.structures.find((s) => s.type === 'campfire');
    if (fire) {
      const standX = fire.x + 78;
      const standY = fire.y - 42;
      const dx = standX - player.x;
      const dy = standY - player.y;
      const d = Math.hypot(dx, dy);
      if (d > 24) return { move: { x: dx / d, y: dy / d }, actions: 0 };
      return { move: { x: 0, y: 0 }, actions: 0 };
    }
  }
  // Can afford a campfire and have none: build it where we stand.
  if (!state.structures.some((s) => s.type === 'campfire') && state.inv.wood >= CRAFT.campfire.cost.wood && state.inv.stone >= CRAFT.campfire.cost.stone) {
    return { move: { x: 0, y: 0 }, actions: ACTION_FIRE };
  }
  // Otherwise gather the nearest node, preferring wood, then stone, then berries.
  // Once the pack is full, stop stripping the world: wait near the middle so the
  // scene keeps its trees, and let the night come to us.
  if (state.inv.wood >= 10 && state.inv.stone >= 6 && state.inv.berries + state.inv.cooked >= 6) {
    const dx = 640 - player.x;
    const dy = 360 - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 30) return { move: { x: dx / d, y: dy / d }, actions: 0 };
    return { move: { x: 0, y: 0 }, actions: 0 };
  }
  const node = nearestNodeAny(state);
  if (!node) return { move: { x: 0, y: 0 }, actions: 0 };
  const dx = node.x - player.x;
  const dy = node.y - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 46) return { move: { x: 0, y: 0 }, actions: ACTION_GATHER };
  return { move: { x: dx / d, y: dy / d }, actions: 0 };
}

function autopilotEnd(state) {
  // Wander toward the top of the world, away from any fire, and never gather.
  return { move: { x: 0.3, y: -1 }, actions: 0 };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, 0, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const pilot = name === 'end' ? autopilotEnd : autopilotPlay;
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const { move, actions } = pilot(world.state);
    if (world.step(STEP, move, actions, false) & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
