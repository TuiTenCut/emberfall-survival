// Gathering: find the nearest resource node in reach and work it. Holding E (or clicking)
// starts the work; the bar fills over GATHER.time seconds, then the node's yield lands in
// the inventory and the node loses one amount. A spent node stays as a stump or rubble.

import { GATHER, NODE } from './config.js';
import { ACTION_GATHER } from './input.js';

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function nearestNode(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    const d = distance(state.player, node);
    if (d < bestDistance) {
      bestDistance = d;
      best = node;
    }
  }
  return best && bestDistance <= GATHER.range + 20 ? best : null;
}

/** The nearest node with anything left, however far away: for walking toward it. */
export function nearestNodeAny(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    const d = distance(state.player, node);
    if (d < bestDistance) {
      bestDistance = d;
      best = node;
    }
  }
  return best;
}

export const GATHER_VERB = { tree: 'Chopping', rock: 'Mining', bush: 'Picking', grass: 'Cutting' };

/**
 * Advance gathering for one step. Returns true when a yield lands this step. When the
 * player is not working, the progress bar drains back to zero.
 */
export function gatherNearest(state, dt, actions, harmless) {
  const player = state.player;
  const working = (actions & ACTION_GATHER) !== 0 || player.gatherTarget !== null;
  const node = nearestNode(state);
  if (!working || node === null) {
    player.gatherTarget = null;
    player.gatherProgress = Math.max(0, player.gatherProgress - dt * 2);
    return false;
  }
  player.gatherTarget = node;
  player.gatherProgress += dt / GATHER.time;
  if (player.gatherProgress < 1) return false;
  player.gatherProgress = 0;
  player.gatherTarget = null;
  if (harmless) return false;
  node.amount -= 1;
  const yieldMap = NODE[node.kind].yield;
  for (const key of Object.keys(yieldMap)) state.inv[key] += yieldMap[key];
  return true;
}
