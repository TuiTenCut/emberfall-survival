// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 world
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Canvas
// shapes and text only — no images, no network. Day and night are painted as light: a dark
// overlay grows with the night, and the campfire and the player's lantern cut warm holes in it.

import { DAY, FIELD, FONT, PALETTE, PLAYER } from './config.js';
import { GATHER_VERB } from './gather.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 72 };
const HUD_TOP = 56;

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function barColor(value) {
  return value > 50 ? '#7ec850' : value > 25 ? '#f2a93b' : '#e5534b';
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const dayLabel = cachedLabel('Day ');
  const nightLabel = cachedLabel('Night ');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function drawGround(state) {
    // Grass tiles, two shades plus the odd flower.
    for (const tile of state.tiles) {
      context.fillStyle = tile.shade === 1 ? PALETTE.grassDark : tile.shade === 2 ? PALETTE.grassLight : PALETTE.grass;
      context.fillRect(tile.col * 40, tile.row * 40, 40, 40);
      if (tile.flower) {
        circle(tile.col * 40 + 20, tile.row * 40 + 20, 3, '#e8a0c8');
        circle(tile.col * 40 + 14, tile.row * 40 + 26, 2, '#f2ead8');
      }
    }
    // The pond, ringed with darker water.
    const pond = state.pond;
    if (pond) {
      circle(pond.x, pond.y, pond.r, PALETTE.pondEdge);
      circle(pond.x, pond.y, pond.r - 6, PALETTE.pond);
      context.fillStyle = 'rgba(255,255,255,0.18)';
      context.beginPath();
      context.ellipse(pond.x - pond.r * 0.3, pond.y - pond.r * 0.35, pond.r * 0.35, pond.r * 0.14, -0.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawNode(node) {
    const x = node.x;
    const y = node.y;
    if (node.kind === 'tree') {
      context.fillStyle = '#5d4126';
      context.fillRect(x - 5, y - 6, 10, 26);
      circle(x, y - 18, 26, PALETTE.tree);
      circle(x - 14, y - 8, 16, PALETTE.treeTop);
      circle(x + 14, y - 8, 16, PALETTE.treeTop);
      if (node.amount === 0) {
        context.fillStyle = '#5d4126';
        context.fillRect(x - 6, y - 6, 12, 12);
      }
    } else if (node.kind === 'rock') {
      context.fillStyle = PALETTE.rockDark;
      context.beginPath();
      context.moveTo(x - 24, y + 12);
      context.lineTo(x - 14, y - 16);
      context.lineTo(x + 12, y - 18);
      context.lineTo(x + 24, y + 12);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(x - 18, y + 10);
      context.lineTo(x - 10, y - 10);
      context.lineTo(x + 10, y - 12);
      context.lineTo(x + 18, y + 10);
      context.closePath();
      context.fill();
    } else if (node.kind === 'bush') {
      circle(x - 12, y, 13, PALETTE.berry);
      circle(x + 12, y, 13, PALETTE.berry);
      circle(x, y - 10, 14, '#a05fb8');
      for (let index = 0; index < node.amount; index += 1) {
        circle(x - 14 + index * 13, y - 4, 4, '#e5538a');
      }
    } else {
      // Fiber grass: tall golden tufts.
      context.strokeStyle = PALETTE.fiber;
      context.lineWidth = 3;
      for (let index = -2; index <= 2; index += 1) {
        context.beginPath();
        context.moveTo(x + index * 7, y + 12);
        context.quadraticCurveTo(x + index * 9, y - 6, x + index * 11, y - 16);
        context.stroke();
      }
    }
    // Work pips: what is left to gather from this node.
    if (node.amount > 0) {
      for (let index = 0; index < node.amount; index += 1) {
        context.fillStyle = 'rgba(242,234,216,0.75)';
        context.fillRect(x - 12 + index * 9, y + 20, 6, 6);
      }
    }
  }

  function drawStructures(state, time) {
    for (const structure of state.structures) {
      if (structure.type === 'wall') {
        context.fillStyle = PALETTE.wall;
        context.fillRect(structure.x - 22, structure.y - 14, 44, 28);
        context.fillStyle = '#6e5232';
        context.fillRect(structure.x - 22, structure.y - 14, 44, 6);
        context.fillRect(structure.x - 2, structure.y - 14, 4, 28);
      } else {
        // Campfire: stone ring, logs, and a flickering flame.
        const flicker = Math.sin(time * 9 + structure.x) * 3;
        circle(structure.x, structure.y, 24, '#6e737a');
        circle(structure.x, structure.y, 18, '#4a4e55');
        context.fillStyle = '#5d4126';
        context.fillRect(structure.x - 12, structure.y - 4, 24, 7);
        context.fillStyle = '#7a5c3e';
        context.fillRect(structure.x - 12, structure.y + 2, 24, 6);
        context.fillStyle = PALETTE.fire;
        context.beginPath();
        context.moveTo(structure.x - 10, structure.y + 2);
        context.quadraticCurveTo(structure.x - 12, structure.y - 18 - flicker, structure.x, structure.y - 26 - flicker);
        context.quadraticCurveTo(structure.x + 12, structure.y - 18 - flicker, structure.x + 10, structure.y + 2);
        context.closePath();
        context.fill();
        circle(structure.x, structure.y - 4, 6, PALETTE.fireCore);
      }
    }
  }

  function drawWolves(state, time) {
    for (const wolf of state.wolves) {
      const bob = Math.sin(time * 8 + wolf.x) * 2;
      context.fillStyle = PALETTE.wolf;
      context.beginPath();
      context.ellipse(wolf.x, wolf.y + bob, 20, 12, 0, 0, Math.PI * 2);
      context.fill();
      const dir = wolf.x < state.player.x ? 1 : -1;
      circle(wolf.x + dir * 18, wolf.y - 8 + bob, 9, PALETTE.wolfDark);
      context.fillStyle = PALETTE.wolf;
      context.beginPath();
      context.moveTo(wolf.x + dir * 14 - 5, wolf.y - 14 + bob);
      context.lineTo(wolf.x + dir * 14 - 1, wolf.y - 24 + bob);
      context.lineTo(wolf.x + dir * 14 + 4, wolf.y - 14 + bob);
      context.closePath();
      context.fill();
      circle(wolf.x + dir * 21, wolf.y - 9 + bob, 2, PALETTE.wolfEye);
      context.strokeStyle = PALETTE.wolfDark;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(wolf.x - dir * 18, wolf.y + bob);
      context.quadraticCurveTo(wolf.x - dir * 28, wolf.y - 8 + bob, wolf.x - dir * 24, wolf.y - 16 + bob);
      context.stroke();
    }
  }

  function drawPlayer(state, time) {
    const player = state.player;
    // Lantern glow is painted with the night overlay; the body is drawn here.
    const bob = player.walking ? Math.sin(time * 10) * 2 : 0;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(player.x, player.y + 14, 16, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Cloak and hood.
    context.fillStyle = PALETTE.cloak;
    context.beginPath();
    context.moveTo(player.x - 13, player.y + 14);
    context.quadraticCurveTo(player.x - 15, player.y - 8, player.x, player.y - 16);
    context.quadraticCurveTo(player.x + 15, player.y - 8, player.x + 13, player.y + 14);
    context.closePath();
    context.fill();
    circle(player.x, player.y - 12 + bob, 10, PALETTE.cloak);
    circle(player.x + player.facing * 4, player.y - 12 + bob, 7, '#e8c39a');
    // Lantern in hand.
    circle(player.x + player.facing * 16, player.y + 2, 5, PALETTE.fireCore);
    context.strokeStyle = '#8a6a42';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(player.x + player.facing * 16, player.y + 2, 7, 0, Math.PI * 2);
    context.stroke();
    // Blink while invulnerable after a bite.
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) {
      context.fillStyle = 'rgba(242,234,216,0.5)';
      circle(player.x, player.y - 4, 18, 'rgba(242,234,216,0.35)');
    }
    // Gather progress ring above the head.
    if (player.gatherTarget) {
      const verb = GATHER_VERB[player.gatherTarget.kind] || 'Working';
      context.fillStyle = 'rgba(13,17,23,0.8)';
      context.fillRect(player.x - 34, player.y - 52, 68, 22);
      context.fillStyle = PALETTE.fireCore;
      context.fillRect(player.x - 30, player.y - 36, 60 * player.gatherProgress, 5);
      text(verb, player.x, player.y - 56, 13, PALETTE.text, 'center');
    }
  }

  function drawNight(state) {
    // How dark it is: 0 at noon, 1 deep in the night.
    let dark = 0;
    if (state.time >= DAY.dayEnd && state.time < DAY.nightStart) dark = (state.time - DAY.dayEnd) / (DAY.nightStart - DAY.dayEnd) * 0.75;
    else if (state.time >= DAY.nightStart) dark = 0.75;
    if (dark <= 0) return;
    context.fillStyle = `rgba(8,12,34,${dark * 0.82})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Warm light cuts the dark: the campfires, then the player's lantern.
    context.globalCompositeOperation = 'lighter';
    for (const structure of state.structures) {
      if (structure.type !== 'campfire') continue;
      const glow = context.createRadialGradient(structure.x, structure.y, 10, structure.x, structure.y, 190);
      glow.addColorStop(0, 'rgba(255,160,50,0.55)');
      glow.addColorStop(1, 'rgba(255,160,50,0)');
      context.fillStyle = glow;
      context.fillRect(structure.x - 190, structure.y - 190, 380, 380);
    }
    const player = state.player;
    const lamp = context.createRadialGradient(player.x, player.y, 6, player.x, player.y, 110);
    lamp.addColorStop(0, 'rgba(255,210,62,0.4)');
    lamp.addColorStop(1, 'rgba(255,210,62,0)');
    context.fillStyle = lamp;
    context.fillRect(player.x - 110, player.y - 110, 220, 220);
    context.globalCompositeOperation = 'source-over';
  }

  function drawBar(x, y, width, height, value, max, label) {
    context.fillStyle = PALETTE.barBack;
    context.fillRect(x, y, width, height);
    context.fillStyle = barColor(value);
    context.fillRect(x + 2, y + 2, (width - 4) * Math.max(0, value / max), height - 4);
    context.strokeStyle = 'rgba(242,234,216,0.5)';
    context.lineWidth = 1;
    context.strokeRect(x, y, width, height);
    text(label, x + 8, y + height - 6, 13, PALETTE.text, 'left');
    text(`${Math.ceil(value)}`, x + width - 8, y + height - 6, 13, PALETTE.text, 'right');
  }

  function drawHud(state) {
    const player = state.player;
    // Top bar.
    context.fillStyle = 'rgba(13,17,23,0.72)';
    context.fillRect(0, 0, FIELD.width, HUD_TOP);
    drawBar(16, 14, 220, 26, player.health, PLAYER.maxHealth, 'HEALTH');
    drawBar(252, 14, 220, 26, player.hunger, PLAYER.maxHunger, 'HUNGER');
    // Day / night dial: a sun that sets and a moon that rises.
    const cycle = state.time / DAY.length;
    const dialX = 640;
    context.strokeStyle = PALETTE.muted;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(dialX, 30, 18, Math.PI, 0);
    context.stroke();
    const sunAngle = Math.PI + cycle * Math.PI;
    circle(dialX + Math.cos(sunAngle) * 18, 30 - Math.sin(sunAngle) * 18, 7, cycle < 0.65 ? '#ffd23e' : '#dfe6f2');
    text(state.night ? nightLabel(state.day) : dayLabel(state.day), 700, 38, 24, PALETTE.text, 'left');
    text(state.night ? 'NIGHT — wolves hunt' : state.dusk ? 'DUSK — light a fire' : 'DAY — gather', 806, 38, 18, state.night ? '#ff8a7a' : PALETTE.muted, 'left');
    text(scoreLabel(state.score), 1264, 38, 24, PALETTE.text, 'right');
    // Inventory strip along the bottom.
    const inv = state.inv;
    const items = [
      ['WOOD', inv.wood, '#a9743f'],
      ['STONE', inv.stone, '#9aa0a8'],
      ['BERRIES', inv.berries, '#c05a8a'],
      ['FIBER', inv.fiber, '#c9b458'],
      ['ROASTED', inv.cooked, '#ff9a2a'],
    ];
    let x = 16;
    context.fillStyle = 'rgba(13,17,23,0.72)';
    context.fillRect(0, FIELD.height - 46, FIELD.width, 46);
    for (const [name, count, color] of items) {
      circle(x + 10, FIELD.height - 23, 7, color);
      text(`${name} ${count}`, x + 22, FIELD.height - 16, 17, PALETTE.text, 'left');
      x += 118;
    }
    text('E gather · 1 campfire · 2 wall · 3 eat · 4 cook · P pause', FIELD.width - 16, FIELD.height - 16, 15, PALETTE.muted, 'right');
    // Toast message.
    if (state.messageTimer > 0 && state.message) {
      context.fillStyle = 'rgba(13,17,23,0.8)';
      const width = context.measureText(state.message).width + 32;
      context.fillRect((FIELD.width - width) / 2, HUD_TOP + 12, width, 34);
      text(state.message, FIELD.width / 2, HUD_TOP + 36, 17, PALETTE.text, 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(13,17,23,0.88)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.fire;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.fireCore, 'center');
  }

  const TITLE_LINES = [
    'Gather wood, stone and berries by day.',
    'Build a campfire before dark — its light keeps the wolves back.',
    'WASD or arrows to move · E to gather · 1 fire · 2 wall · 3 eat · 4 cook',
    'Survive the nights. Every dawn is +100.',
    '',
  ];
  const PAUSED_LINES = ['The wolves will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the world, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGround(state);
    for (const node of state.nodes) drawNode(node);
    drawStructures(state, state.time);
    drawWolves(state, state.time);
    drawPlayer(state, state.time);
    drawNight(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('EMBERFALL', TITLE_LINES, 'Press Space or click to begin');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = `Nights survived ${state.day - 1} · Gathered ${state.gathered} · Built ${state.built}`;
      OVER_LINES[2] = bestLabel(best);
      drawPanel('The long night wins', OVER_LINES, 'Press Space or click to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
