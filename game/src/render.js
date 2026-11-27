// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is flat canvas shapes: a dusk farmyard in parallax (sunset sky, sun,
// clouds, hills, barn, fences), the turkey with a fanning tail and running legs, the
// farmer closing in from the left, the oven's fire, swinging and flying knives, corn and
// golden feathers — plus the HUD and the title, pause and end panels. Text that holds a
// number is rebuilt only when the number changes, so a frame allocates nothing.
import { FIELD, FONT, GOAL_DISTANCE_M, LIVES, PALETTE } from './config.js';
import { KIND_CORN, KIND_FENCE, KIND_FEATHER, KIND_HAY, KIND_KNIFE_FLY, KIND_KNIFE_SWING, KIND_OVEN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 108, line: 36, bottom: 64 };
const LIFE_SIZE = 22;
const LIFE_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distanceLabel = cachedLabel('');
  const cornLabel = cachedLabel('CORN ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');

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
  function text(value, x, y, size, color, align = 'left', weight = '') {
    if (!fonts.has(size + weight)) fonts.set(size + weight, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(size + weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function ellipse(x, y, rx, ry) {
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    context.fill();
  }

  // --- The farmyard backdrop, in parallax layers driven by the scroll. ---
  function drawSky(scroll) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // The low sun, with a soft glow.
    const sunX = 1020 - (scroll * 0.02) % 240;
    const sunY = 190;
    context.fillStyle = PALETTE.sunGlow;
    ellipse(sunX, sunY, 110, 110);
    context.fillStyle = PALETTE.sun;
    ellipse(sunX, sunY, 58, 58);
    // Drifting clouds.
    context.fillStyle = 'rgba(253, 246, 227, 0.16)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 360 - scroll * 0.05) % 1500 + 1500) % 1500 - 120;
      const cy = 70 + i * 42;
      ellipse(cx, cy, 70, 18);
      ellipse(cx + 44, cy + 6, 52, 15);
      ellipse(cx - 48, cy + 8, 46, 13);
    }
    // Distant hills, then nearer ones.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, FIELD.groundY - 90 - Math.sin((x + scroll * 0.1) * 0.006) * 46);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, FIELD.groundY - 34 - Math.sin((x + scroll * 0.22) * 0.008 + 2) * 26);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
  }

  function drawBarn(scroll) {
    // The farmhouse barn slides past slowly, far behind the fence line.
    const bx = 980 - (scroll * 0.3) % 1600;
    const by = FIELD.groundY - 190;
    context.fillStyle = PALETTE.barn;
    context.fillRect(bx, by + 40, 190, 150);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(bx - 14, by + 44);
    context.lineTo(bx + 95, by - 18);
    context.lineTo(bx + 204, by + 44);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.ovenDoor;
    context.fillRect(bx + 74, by + 116, 42, 74);
    context.strokeStyle = PALETTE.barnRoof;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(bx + 74, by + 116);
    context.lineTo(bx + 116, by + 190);
    context.moveTo(bx + 116, by + 116);
    context.lineTo(bx + 74, by + 190);
    context.stroke();
    context.fillStyle = 'rgba(255, 210, 60, 0.85)';
    context.fillRect(bx + 22, by + 66, 26, 26);
    context.fillRect(bx + 142, by + 66, 26, 26);
  }

  function drawGround(scroll) {
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    // Grass tufts and pebbles rushing past.
    context.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 26; i += 1) {
      const gx = ((i * 173 - scroll) % 1400 + 1400) % 1400 - 60;
      const gy = FIELD.groundY + 22 + ((i * 37) % 76);
      context.beginPath();
      context.moveTo(gx, gy);
      context.lineTo(gx + 4, gy - 12);
      context.lineTo(gx + 8, gy);
      context.closePath();
      context.fill();
    }
    // The fence line: posts and rails at the back of the field.
    context.fillStyle = PALETTE.fenceDark;
    for (let x = -((scroll * 0.85) % 92); x < FIELD.width + 92; x += 92) {
      context.fillRect(x, FIELD.groundY - 58, 10, 58);
    }
    context.fillStyle = PALETTE.fence;
    context.fillRect(0, FIELD.groundY - 52, FIELD.width, 8);
    context.fillRect(0, FIELD.groundY - 30, FIELD.width, 8);
  }

  function drawLeaves(scroll, elapsed) {
    // Autumn leaves tumbling through the air, purely for atmosphere.
    context.fillStyle = 'rgba(232, 163, 60, 0.75)';
    for (let i = 0; i < 8; i += 1) {
      const lx = ((i * 211 - scroll * 0.7 + elapsed * 30) % 1400 + 1400) % 1400 - 60;
      const ly = 90 + ((i * 67 + elapsed * 22) % 420);
      context.save();
      context.translate(lx, ly);
      context.rotate(Math.sin(elapsed * 2 + i) * 0.8);
      ellipse(0, 0, 7, 4);
      context.restore();
    }
  }

  // --- The turkey: a fanning tail, a bobbing head, legs that run and wings that flap. ---
  function drawTurkey(player, elapsed) {
    const cx = player.x + player.width / 2;
    const ground = FIELD.groundY;
    const squash = 1 + (player.squash || 0);
    const stretch = 1 - (player.squash || 0) * 0.7;
    const blink = player.invulnerable > 0 && Math.floor(elapsed * 14) % 2 === 0;
    context.save();
    context.translate(cx, ground);
    context.scale(stretch, squash);
    if (blink) context.globalAlpha = 0.35;
    const bodyY = -player.height + 22;
    const runSwing = player.onGround ? Math.sin(player.runPhase) * 9 : 0;
    // Tail fan: five feathers spread behind.
    for (let i = 0; i < 5; i += 1) {
      const angle = -0.9 + i * 0.45;
      context.save();
      context.translate(-26, bodyY - 6);
      context.rotate(angle - 0.5);
      context.fillStyle = PALETTE.turkeyTail[i];
      ellipse(-16, 0, 22, 9);
      context.restore();
    }
    // Legs: two little running legs, tucked when airborne.
    context.strokeStyle = PALETTE.turkeyBeak;
    context.lineWidth = 5;
    context.lineCap = 'round';
    if (player.onGround && !player.ducking) {
      context.beginPath();
      context.moveTo(-6, -8);
      context.lineTo(-6 + runSwing, 0);
      context.moveTo(8, -8);
      context.lineTo(8 - runSwing, 0);
      context.stroke();
    } else if (!player.onGround) {
      context.beginPath();
      context.moveTo(-6, -8);
      context.lineTo(-12, 2);
      context.moveTo(8, -8);
      context.lineTo(14, 2);
      context.stroke();
    }
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    ellipse(0, bodyY, 34, 26);
    context.fillStyle = PALETTE.turkeyDark;
    ellipse(-6, bodyY + 10, 26, 14);
    // Wing: tucked while running, raised while flapping.
    const wingLift = player.onGround ? 0 : -14 - Math.sin(elapsed * 18) * 8;
    context.fillStyle = PALETTE.turkeyDark;
    context.save();
    context.translate(-2, bodyY - 2);
    context.rotate(wingLift * 0.03);
    ellipse(0, wingLift * 0.4, 22, 12);
    context.restore();
    // Head, beak, wattle and snood, bobbing with the run.
    const headBob = player.onGround ? Math.sin(player.runPhase * 2) * 2 : -4;
    const headX = 24;
    const headY = bodyY - 30 + headBob;
    context.fillStyle = PALETTE.turkeyHead;
    ellipse(headX, headY, 13, 14);
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(headX + 10, headY - 2);
    context.lineTo(headX + 24, headY + 3);
    context.lineTo(headX + 10, headY + 7);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    ellipse(headX + 8, headY + 12, 5, 8);
    context.fillStyle = PALETTE.snood;
    ellipse(headX + 13, headY - 10, 3, 7);
    context.fillStyle = '#1a1026';
    ellipse(headX + 5, headY - 4, 2.6, 3.4);
    // The shield feather's golden glow.
    if (player.shield) {
      context.globalAlpha = 0.5 + Math.sin(elapsed * 6) * 0.2;
      context.strokeStyle = PALETTE.featherGold;
      context.lineWidth = 4;
      context.beginPath();
      context.ellipse(0, bodyY - 4, 52, 40, 0, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = blink ? 0.35 : 1;
    }
    context.restore();
  }

  function drawFarmer(state, elapsed) {
    // The farmer looms in from the left as his proximity grows: hat, beard, overalls,
    // and the pitchfork he shakes. At 0 he is a grumble on the horizon; near 1 he fills
    // the left edge and the turkey had better run.
    const p = state.farmer;
    if (p <= 0.02) return;
    const x = -30 + p * 150 + Math.sin(elapsed * 9) * 3 * p;
    const y = FIELD.groundY;
    const scale = 0.7 + p * 0.55;
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.globalAlpha = 0.55 + p * 0.45;
    // Pitchfork, shaken.
    context.strokeStyle = '#8a6a3f';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(58, -20);
    context.lineTo(78, -150);
    context.stroke();
    context.strokeStyle = '#d7dde6';
    context.lineWidth = 4;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(78 + i * 10, -150);
      context.lineTo(78 + i * 10, -172);
      context.stroke();
    }
    // Legs, mid-stride.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 13;
    context.lineCap = 'round';
    const stride = Math.sin(elapsed * 10) * 12;
    context.beginPath();
    context.moveTo(0, -52);
    context.lineTo(-10 + stride, 0);
    context.moveTo(8, -52);
    context.lineTo(18 - stride, 0);
    context.stroke();
    // Overalls and shirt.
    context.fillStyle = PALETTE.farmerOveralls;
    roundRect(-22, -118, 52, 70, 8);
    context.fillStyle = PALETTE.farmerShirt;
    roundRect(-24, -118, 56, 30, 8);
    // Arms reaching forward.
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 11;
    context.beginPath();
    context.moveTo(24, -108);
    context.lineTo(52, -86);
    context.moveTo(-20, -108);
    context.lineTo(-38, -88);
    context.stroke();
    // Head with beard and wide-brimmed hat.
    context.fillStyle = PALETTE.farmerSkin;
    ellipse(4, -138, 17, 19);
    context.fillStyle = '#e8e4da';
    ellipse(4, -124, 14, 10);
    context.fillStyle = PALETTE.farmerHat;
    ellipse(4, -154, 26, 7);
    roundRect(-12, -172, 32, 20, 6);
    context.fillStyle = '#1a1026';
    ellipse(-2, -140, 2.4, 3);
    ellipse(10, -140, 2.4, 3);
    context.restore();
  }

  function drawOven(obstacle, elapsed) {
    const flicker = 0.7 + Math.sin(elapsed * 11 + obstacle.x * 0.05) * 0.3;
    context.fillStyle = PALETTE.ovenBody;
    roundRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height, 8);
    context.fillStyle = PALETTE.ovenDoor;
    roundRect(obstacle.x + 14, obstacle.y + 34, obstacle.width - 28, 56, 6);
    // The fire glowing through the oven door.
    context.fillStyle = PALETTE.ovenFire;
    context.globalAlpha = flicker;
    context.beginPath();
    context.moveTo(obstacle.x + 24, obstacle.y + 82);
    context.quadraticCurveTo(obstacle.x + 34, obstacle.y + 46, obstacle.x + 48, obstacle.y + 58);
    context.quadraticCurveTo(obstacle.x + 62, obstacle.y + 46, obstacle.x + 72, obstacle.y + 82);
    context.closePath();
    context.fill();
    context.globalAlpha = 1;
    context.fillStyle = PALETTE.ovenFireHot;
    ellipse(obstacle.x + 48, obstacle.y + 76, 10, 7);
    // Chimney with a wisp of smoke.
    context.fillStyle = PALETTE.ovenBody;
    context.fillRect(obstacle.x + 62, obstacle.y - 26, 22, 28);
    context.fillStyle = 'rgba(253, 246, 227, 0.35)';
    ellipse(obstacle.x + 73, obstacle.y - 40 - Math.sin(elapsed * 3) * 4, 9, 6);
    // Danger stripes on the oven's lip.
    context.fillStyle = PALETTE.danger;
    context.fillRect(obstacle.x, obstacle.y, obstacle.width, 8);
    context.fillStyle = PALETTE.text;
    text('HOT!', obstacle.x + obstacle.width / 2, obstacle.y + 26, 15, PALETTE.text, 'center', '700 ');
  }

  function drawKnifeSwing(obstacle) {
    // The carving knife hangs from a branch and swings across the path.
    const swing = Math.sin(obstacle.phase) * 150;
    const pivotX = obstacle.x + 15;
    const pivotY = 0;
    const bladeX = pivotX + swing;
    const bladeY = 96;
    context.strokeStyle = '#5d3d22';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(pivotX, pivotY);
    context.lineTo(pivotX, 18);
    context.stroke();
    context.fillStyle = PALETTE.fenceDark;
    ellipse(pivotX, 14, 16, 6);
    context.save();
    context.translate(bladeX, bladeY + 60);
    context.rotate(Math.sin(obstacle.phase) * 0.5);
    context.fillStyle = PALETTE.knifeHandle;
    roundRect(-7, -62, 14, 34, 5);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-9, -28);
    context.lineTo(9, -28);
    context.lineTo(0, 62);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeEdge;
    context.beginPath();
    context.moveTo(-9, -28);
    context.lineTo(0, 62);
    context.lineTo(-2, -28);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawKnifeFly(obstacle) {
    context.save();
    context.translate(obstacle.x + obstacle.width / 2, obstacle.y + obstacle.height / 2);
    context.rotate(-0.12);
    context.fillStyle = PALETTE.knifeHandle;
    roundRect(-43, -9, 26, 18, 5);
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(-17, -11);
    context.lineTo(43, 0);
    context.lineTo(-17, 11);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeEdge;
    context.beginPath();
    context.moveTo(-17, -11);
    context.lineTo(43, 0);
    context.lineTo(-17, 2);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawFence(obstacle) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
    context.fillStyle = PALETTE.fenceDark;
    context.fillRect(obstacle.x + 6, obstacle.y + 8, obstacle.width - 12, 5);
    context.fillRect(obstacle.x + 6, obstacle.y + 30, obstacle.width - 12, 5);
    context.fillStyle = PALETTE.fenceDark;
    context.beginPath();
    context.moveTo(obstacle.x, obstacle.y);
    context.lineTo(obstacle.x + obstacle.width / 2, obstacle.y - 12);
    context.lineTo(obstacle.x + obstacle.width, obstacle.y);
    context.closePath();
    context.fill();
  }

  function drawHay(obstacle) {
    context.fillStyle = PALETTE.hay;
    ellipse(obstacle.x + obstacle.width / 2, obstacle.y + obstacle.height / 2, obstacle.width / 2, obstacle.height / 2);
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      context.beginPath();
      context.ellipse(obstacle.x + obstacle.width / 2, obstacle.y + obstacle.height / 2, obstacle.width / 2 - 8 - i * 9, obstacle.height / 2 - 6 - i * 7, 0, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawCorn(item, elapsed) {
    const bob = Math.sin(item.bob) * 4;
    const x = item.x + item.width / 2;
    const y = item.y + item.height / 2 + bob;
    context.fillStyle = PALETTE.cornDark;
    ellipse(x, y, 15, 17);
    context.fillStyle = PALETTE.corn;
    ellipse(x, y - 1, 13, 15);
    context.fillStyle = PALETTE.cornDark;
    for (let row = -1; row <= 1; row += 1) {
      for (let col = -1; col <= 1; col += 1) {
        ellipse(x + col * 7, y + row * 8 - 1, 2.2, 2.8);
      }
    }
    context.fillStyle = PALETTE.grass;
    context.beginPath();
    context.moveTo(x - 4, y + 14);
    context.lineTo(x - 12, y + 24);
    context.lineTo(x + 2, y + 18);
    context.closePath();
    context.fill();
  }

  function drawFeather(item, elapsed) {
    const bob = Math.sin(item.bob) * 5;
    const x = item.x + item.width / 2;
    const y = item.y + item.height / 2 + bob;
    context.save();
    context.translate(x, y);
    context.rotate(Math.sin(elapsed * 2) * 0.25);
    context.fillStyle = PALETTE.featherGold;
    context.beginPath();
    context.ellipse(0, 0, 8, 16, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b8892a';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, -16);
    context.lineTo(0, 18);
    context.stroke();
    context.restore();
    context.fillStyle = PALETTE.featherGold;
    context.globalAlpha = 0.4 + Math.sin(elapsed * 5) * 0.2;
    ellipse(x, y, 22, 22);
    context.globalAlpha = 1;
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      if (!particle.active) continue;
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      ellipse(particle.x, particle.y, particle.size, particle.size);
    }
    context.globalAlpha = 1;
  }

  // --- HUD: score, distance to the forest, corn, lives, and the farmer's meter. ---
  function drawHud(state, muted) {
    context.fillStyle = 'rgba(26, 16, 38, 0.55)';
    roundRect(16, 14, 560, 58, 12);
    text(scoreLabel(state.score), 32, 40, 24, PALETTE.text, 'left', '700 ');
    text(cornLabel(state.corn), 32, 64, 17, PALETTE.corn, 'left', '700 ');
    const remaining = Math.max(0, GOAL_DISTANCE_M - Math.floor(state.distanceM));
    text(distanceLabel(remaining) + ' m to the forest', 250, 40, 24, PALETTE.text, 'left', '700 ');
    text('FOREST ' + Math.floor(state.distanceM) + ' m', 250, 64, 17, PALETTE.muted, 'left', '700 ');
    // Lives as little hearts.
    for (let i = 0; i < LIVES; i += 1) {
      const x = 600 + i * (LIFE_SIZE + LIFE_GAP);
      const y = 36;
      context.fillStyle = i < state.lives ? PALETTE.heart : 'rgba(253, 246, 227, 0.25)';
      context.beginPath();
      context.moveTo(x, y + 7);
      context.bezierCurveTo(x - 11, y - 4, x - 5, y - 13, x, y - 5);
      context.bezierCurveTo(x + 5, y - 13, x + 11, y - 4, x, y + 7);
      context.fill();
    }
    if (state.player.shield) {
      context.fillStyle = PALETTE.featherGold;
      text('SHIELD', 600, 64, 15, PALETTE.featherGold, 'left', '700 ');
    }
    // The farmer meter: how close he is, top right.
    const meterX = 900;
    const meterY = 22;
    const meterW = 300;
    context.fillStyle = 'rgba(26, 16, 38, 0.55)';
    roundRect(meterX - 14, meterY - 8, meterW + 28, 50, 12);
    text('FARMER', meterX, meterY + 14, 14, PALETTE.danger, 'left', '700 ');
    context.fillStyle = 'rgba(253, 246, 227, 0.25)';
    roundRect(meterX + 78, meterY + 4, meterW - 78, 12, 6);
    const fillW = (meterW - 78) * state.farmer;
    context.fillStyle = state.farmer > 0.66 ? PALETTE.danger : state.farmer > 0.33 ? PALETTE.ovenFire : PALETTE.safe;
    if (fillW > 0) roundRect(meterX + 78, meterY + 4, fillW, 12, 6);
    text(state.farmer > 0.66 ? 'HE IS RIGHT BEHIND YOU!' : state.farmer > 0.33 ? 'He is gaining…' : 'Far behind', meterX + 78, meterY + 34, 13, PALETTE.muted, 'left', '700 ');
    text(muted ? 'MUTED (M)' : 'M: mute', 1216, 700, 13, PALETTE.muted, 'right');
  }

  function drawPanel(lines, prompt, promptColor) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom + 10;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 18);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 18);
    context.stroke();
    lines.forEach((line, index) => {
      text(line.text, FIELD.width / 2, y + PANEL.top + index * PANEL.line - 40, line.size, line.color, 'center', line.weight || '');
    });
    if (prompt) text(prompt, FIELD.width / 2, y + height - 26, 19, promptColor || PALETTE.text, 'center', '700 ');
    return { x, y, width: PANEL.width, height };
  }

  function drawTitle(state, best) {
    drawPanel(
      [
        { text: '🦃  GOBBLE RUN', size: 52, color: PALETTE.sun, weight: '800 ' },
        { text: 'The Great Turkey Escape', size: 26, color: PALETTE.text, weight: '700 ' },
        { text: 'Thanksgiving is coming. The farmer is coming faster.', size: 19, color: PALETTE.muted },
        { text: 'Run 1500 m to the forest — jump the fences, dodge the oven', size: 19, color: PALETTE.text },
        { text: 'and the carving knives, grab the corn. Do not get caught.', size: 19, color: PALETTE.text },
        { text: '↑ / W / SPACE — jump & double-flap    ↓ / S — duck', size: 18, color: PALETTE.corn },
        { text: '← → — pace    P — pause    M — mute    Click — jump', size: 18, color: PALETTE.corn },
        { text: 'Best score: ' + best, size: 18, color: PALETTE.muted },
      ],
      'Press SPACE or CLICK to run for your life!',
      PALETTE.sun,
    );
  }

  function drawPaused() {
    drawPanel(
      [
        { text: 'PAUSED', size: 44, color: PALETTE.text, weight: '800 ' },
        { text: 'The turkey is catching its breath.', size: 19, color: PALETTE.muted },
        { text: 'The farmer is not. He never rests.', size: 19, color: PALETTE.muted },
      ],
      'Press P or SPACE to keep running',
      PALETTE.sun,
    );
  }

  function drawOver(state, best) {
    if (state.escaped) {
      drawPanel(
        [
          { text: '🎉  ESCAPED!', size: 48, color: PALETTE.safe, weight: '800 ' },
          { text: 'The turkey made it to the forest!', size: 24, color: PALETTE.text, weight: '700 ' },
          { text: 'No Thanksgiving dinner this year. The farmer', size: 19, color: PALETTE.muted },
          { text: 'is still looking under the hay bales.', size: 19, color: PALETTE.muted },
          { text: finalLabel(state.score) + '   •   ' + state.corn + ' corn   •   ' + Math.floor(state.distanceM) + ' m', size: 21, color: PALETTE.corn, weight: '700 ' },
          { text: bestLabel(best), size: 18, color: PALETTE.muted },
        ],
        'Press SPACE or CLICK to run again',
        PALETTE.safe,
      );
    } else {
      drawPanel(
        [
          { text: '😱  CAUGHT!', size: 48, color: PALETTE.danger, weight: '800 ' },
          { text: state.caughtReason === 'farmer' ? 'The farmer got you!' : 'Out of lives — the farmer got you!', size: 24, color: PALETTE.text, weight: '700 ' },
          { text: 'The oven was already warm. The knife was already sharp.', size: 19, color: PALETTE.muted },
          { text: 'But turkeys are stubborn. Run again, faster this time.', size: 19, color: PALETTE.muted },
          { text: finalLabel(state.score) + '   •   ' + state.corn + ' corn   •   ' + Math.floor(state.distanceM) + ' m', size: 21, color: PALETTE.corn, weight: '700 ' },
          { text: bestLabel(best), size: 18, color: PALETTE.muted },
        ],
        'Press SPACE or CLICK to run again',
        PALETTE.danger,
      );
    }
  }

  function draw(state, screen, best, muted, elapsed) {
    resize();
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    // A hard hit shakes the whole frame.
    if (state.shake > 0) {
      context.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    context.beginPath();
    context.rect(0, 0, FIELD.width, FIELD.height);
    context.clip();
    drawSky(state.scroll);
    drawBarn(state.scroll);
    drawGround(state.scroll);
    drawLeaves(state.scroll, elapsed);
    for (const obstacle of state.obstacles) {
      if (!obstacle.active) continue;
      if (obstacle.kind === KIND_FENCE) drawFence(obstacle);
      else if (obstacle.kind === KIND_HAY) drawHay(obstacle);
      else if (obstacle.kind === KIND_OVEN) drawOven(obstacle, elapsed);
      else if (obstacle.kind === KIND_KNIFE_SWING) drawKnifeSwing(obstacle);
      else if (obstacle.kind === KIND_KNIFE_FLY) drawKnifeFly(obstacle);
    }
    for (const item of state.items) {
      if (!item.active) continue;
      if (item.kind === KIND_CORN) drawCorn(item, elapsed);
      else if (item.kind === KIND_FEATHER) drawFeather(item, elapsed);
    }
    drawParticles(state);
    drawFarmer(state, elapsed);
    drawTurkey(state.player, elapsed);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, muted);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    context.restore();
  }

  return { draw };
}
