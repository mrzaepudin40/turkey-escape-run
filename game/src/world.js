// The game's rules and state, with no drawing and no browser in it: the turkey's run,
// jump and duck, the scrolling farmyard, the spawn patterns (fences, hay bales, the hot
// oven, swinging and flying carving knives), corn and golden feathers, the farmer closing
// in from behind, score, distance, lives and the escape at 1500 m. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react (sounds,
// announcements) without the world knowing about screens or sound. Pools are allocated
// once, at boot; nothing here allocates after createWorld returns.
import {
  CORN,
  FARMER,
  FEATHER,
  FIELD,
  GOAL_DISTANCE_M,
  HAZARD,
  LIVES,
  PLAYER,
  POOL_ITEMS,
  POOL_OBSTACLES,
  POOL_PARTICLES,
  PX_PER_M,
  SPAWN,
  SPEED,
} from './config.js';

export const KIND_FENCE = 0;
export const KIND_HAY = 1;
export const KIND_OVEN = 2;
export const KIND_KNIFE_SWING = 3;
export const KIND_KNIFE_FLY = 4;
export const KIND_CORN = 5;
export const KIND_FEATHER = 6;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_FEATHER = 4;
export const EVENT_OVER = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_JUMP = 32;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    x: PLAYER.x,
    y: FIELD.groundY - PLAYER.height,
    vy: 0,
    width: PLAYER.width,
    height: PLAYER.height,
    onGround: true,
    ducking: false,
    flaps: 0,
    invulnerable: 0,
    shield: false,
    runPhase: 0,
    squash: 0,
  };
  const obstacles = [];
  for (let i = 0; i < POOL_OBSTACLES; i += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, phase: 0, speed: 0, passed: false });
  }
  const items = [];
  for (let i = 0; i < POOL_ITEMS; i += 1) {
    items.push({ active: false, kind: KIND_CORN, x: 0, y: 0, width: 0, height: 0, bob: 0 });
  }
  const particles = [];
  for (let i = 0; i < POOL_PARTICLES; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff', gravity: 0 });
  }
  const state = {
    player,
    obstacles,
    items,
    particles,
    score: 0,
    corn: 0,
    lives: LIVES,
    distanceM: 0,
    speed: SPEED.base,
    farmer: 0,
    farmerGrace: 0,
    elapsed: 0,
    spawnTimer: 1.2,
    scroll: 0,
    shake: 0,
    over: false,
    escaped: false,
    caughtReason: '',
    duckDustTimer: 0,
  };

  function reset() {
    player.y = FIELD.groundY - PLAYER.height;
    player.vy = 0;
    player.height = PLAYER.height;
    player.onGround = true;
    player.ducking = false;
    player.flaps = 0;
    player.invulnerable = 0;
    player.shield = false;
    player.runPhase = 0;
    player.squash = 0;
    for (const obstacle of obstacles) obstacle.active = false;
    for (const item of items) item.active = false;
    for (const particle of particles) particle.active = false;
    state.score = 0;
    state.corn = 0;
    state.lives = LIVES;
    state.distanceM = 0;
    state.speed = SPEED.base;
    state.farmer = 0;
    state.farmerGrace = 0;
    state.elapsed = 0;
    state.spawnTimer = 1.2;
    state.scroll = 0;
    state.shake = 0;
    state.over = false;
    state.escaped = false;
    state.caughtReason = '';
    state.duckDustTimer = 0;
  }

  function freeObstacle() {
    for (const obstacle of obstacles) if (!obstacle.active) return obstacle;
    return null;
  }

  function freeItem() {
    for (const item of items) if (!item.active) return item;
    return null;
  }

  function freeParticle() {
    for (const particle of particles) if (!particle.active) return particle;
    return null;
  }

  function burst(x, y, count, color, speed, gravity, size) {
    for (let i = 0; i < count; i += 1) {
      const particle = freeParticle();
      if (particle === null) return;
      const angle = random() * Math.PI * 2;
      const power = speed * (0.4 + random() * 0.8);
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(angle) * power;
      particle.vy = Math.sin(angle) * power - speed * 0.3;
      particle.maxLife = 0.4 + random() * 0.5;
      particle.life = particle.maxLife;
      particle.size = size * (0.6 + random() * 0.8);
      particle.color = color;
      particle.gravity = gravity;
    }
  }

  function spawnCornArc(x, baseY) {
    // A little arc of corn over a jump, so the brave are fed.
    const heights = [0, -46, -72, -46, 0];
    for (let i = 0; i < heights.length; i += 1) {
      const item = freeItem();
      if (item === null) return;
      item.active = true;
      item.kind = KIND_CORN;
      item.width = CORN.size;
      item.height = CORN.size;
      item.x = x + i * 44;
      item.y = baseY + heights[i];
      item.bob = random() * Math.PI * 2;
    }
  }

  function spawnCornLine(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      const item = freeItem();
      if (item === null) return;
      item.active = true;
      item.kind = KIND_CORN;
      item.width = CORN.size;
      item.height = CORN.size;
      item.x = x + i * 48;
      item.y = y;
      item.bob = random() * Math.PI * 2;
    }
  }

  function spawnFeather(x, y) {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_FEATHER;
    item.width = FEATHER.size;
    item.height = FEATHER.size;
    item.x = x;
    item.y = y;
    item.bob = 0;
  }

  function spawnObstacle(kind, x) {
    const obstacle = freeObstacle();
    if (obstacle === null) return null;
    obstacle.active = true;
    obstacle.kind = kind;
    obstacle.x = x;
    obstacle.passed = false;
    obstacle.phase = random() * Math.PI * 2;
    if (kind === KIND_FENCE) {
      obstacle.width = HAZARD.fence.width;
      obstacle.height = HAZARD.fence.height;
      obstacle.y = FIELD.groundY - obstacle.height;
    } else if (kind === KIND_HAY) {
      obstacle.width = HAZARD.hay.width;
      obstacle.height = HAZARD.hay.height;
      obstacle.y = FIELD.groundY - obstacle.height;
    } else if (kind === KIND_OVEN) {
      obstacle.width = HAZARD.oven.width;
      obstacle.height = HAZARD.oven.height;
      obstacle.y = FIELD.groundY - obstacle.height;
    } else if (kind === KIND_KNIFE_SWING) {
      obstacle.width = HAZARD.knifeSwing.width;
      obstacle.height = HAZARD.knifeSwing.height;
      obstacle.y = 0;
      obstacle.speed = 1.6 + random() * 0.9;
    } else {
      obstacle.width = HAZARD.knifeFly.width;
      obstacle.height = HAZARD.knifeFly.height;
      // A flying knife comes in high (jump under it is wrong: duck) or low (jump it).
      obstacle.y = random() < 0.5 ? FIELD.groundY - 150 : FIELD.groundY - 34;
      obstacle.speed = 190 + random() * 120;
    }
    return obstacle;
  }

  function gapSeconds() {
    return Math.max(SPAWN.minGap, SPAWN.baseGap - (state.distanceM / 100) * SPAWN.gapPer100m);
  }

  /** Pick one fair pattern and lay it down just off the right edge. */
  function spawnPattern() {
    const x = FIELD.width + 40;
    const roll = random();
    const far = state.distanceM > 350;
    if (roll < 0.2) {
      spawnObstacle(KIND_FENCE, x);
      spawnCornArc(x - 30, FIELD.groundY - 40);
    } else if (roll < 0.36) {
      spawnObstacle(KIND_HAY, x);
      spawnObstacle(KIND_FENCE, x + 190);
      spawnCornLine(x + 90, FIELD.groundY - 190, 3);
    } else if (roll < 0.5) {
      spawnObstacle(KIND_OVEN, x);
      spawnCornArc(x - 30, FIELD.groundY - 40);
    } else if (roll < 0.64 && far) {
      spawnObstacle(KIND_KNIFE_SWING, x + 60);
      spawnCornLine(x + 180, FIELD.groundY - 60, 3);
    } else if (roll < 0.78 && far) {
      spawnObstacle(KIND_KNIFE_FLY, x);
      spawnCornLine(x + 40, FIELD.groundY - 190, 3);
    } else if (roll < 0.88) {
      spawnCornLine(x, FIELD.groundY - 90, 4);
      if (random() < 0.3) spawnFeather(x + 260, FIELD.groundY - 150);
    } else {
      spawnObstacle(KIND_FENCE, x);
      spawnObstacle(KIND_OVEN, x + 260);
      spawnCornArc(x + 210, FIELD.groundY - 40);
    }
  }

  function hitPlayer(events) {
    if (player.invulnerable > 0) return events;
    if (player.shield) {
      player.shield = false;
      player.invulnerable = PLAYER.invulnerable;
      burst(player.x + player.width / 2, player.y + 20, 18, '#ffd23c', 260, 500, 5);
      state.shake = 10;
      return events | EVENT_FEATHER;
    }
    state.lives -= 1;
    player.invulnerable = PLAYER.invulnerable;
    state.farmer = Math.min(1, state.farmer + FARMER.hitLunge);
    state.farmerGrace = FARMER.graceSeconds;
    state.shake = 16;
    burst(player.x + player.width / 2, player.y + 30, 22, '#e8a33c', 320, 600, 6);
    burst(player.x + player.width / 2, player.y + 30, 10, '#ffffff', 200, 400, 4);
    events |= EVENT_HIT;
    if (state.lives <= 0 || state.farmer >= 1) {
      state.over = true;
      state.caughtReason = state.farmer >= 1 ? 'farmer' : 'lives';
      events |= EVENT_OVER;
    }
    return events;
  }

  /**
   * One fixed step. `jump` is the edge-triggered jump press, `duck` is held, `nudge`
   * is -1/0/1 from the left/right keys. With `harmless` set (the title screen's
   * backdrop) the turkey runs, things scroll, but nothing can hurt it or score.
   */
  function step(dt, jump, duck, nudge, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;

    // The run gets faster with distance, and the keys nudge the pace a little.
    state.speed = Math.min(SPEED.max, SPEED.base + (state.distanceM / 100) * SPEED.per100m + nudge * SPEED.nudge);
    const scrollDelta = state.speed * dt;
    state.scroll += scrollDelta;
    state.distanceM = state.scroll / PX_PER_M;
    state.score = Math.floor(state.distanceM) + state.corn * CORN.points;

    // The turkey's vertical motion: jump, double-flap, duck, gravity, landing.
    if (jump && !harmless) {
      if (player.onGround) {
        player.vy = PLAYER.jumpVelocity;
        player.onGround = false;
        player.flaps = 1;
        player.squash = -0.18;
        events |= EVENT_JUMP;
        burst(player.x + 20, FIELD.groundY, 6, '#c9b8a3', 120, 300, 4);
      } else if (player.flaps < 2) {
        player.vy = PLAYER.doubleJumpVelocity;
        player.flaps = 2;
        events |= EVENT_JUMP;
        burst(player.x + 10, player.y + player.height, 8, '#ffffff', 160, 200, 4);
      }
    }
    player.vy += PLAYER.gravity * dt;
    player.y += player.vy * dt;
    player.ducking = duck && player.onGround;
    player.height = player.ducking ? PLAYER.duckHeight : PLAYER.height;
    if (player.y >= FIELD.groundY - player.height) {
      if (!player.onGround && player.vy > 500) {
        player.squash = 0.16;
        burst(player.x + 30, FIELD.groundY, 5, '#c9b8a3', 100, 260, 4);
      }
      player.y = FIELD.groundY - player.height;
      player.vy = 0;
      player.onGround = true;
      player.flaps = 0;
    }
    if (player.squash !== 0) player.squash += (0 - player.squash) * Math.min(1, dt * 10);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.onGround) player.runPhase += dt * state.speed * 0.045;

    // Running kicks up dust; ducking slides through it.
    state.duckDustTimer -= dt;
    if (player.onGround && state.duckDustTimer <= 0) {
      state.duckDustTimer = player.ducking ? 0.06 : 0.16;
      const particle = freeParticle();
      if (particle !== null) {
        particle.active = true;
        particle.x = player.x + 8;
        particle.y = FIELD.groundY - 4;
        particle.vx = -60 - random() * 60;
        particle.vy = -30 - random() * 40;
        particle.maxLife = 0.35 + random() * 0.25;
        particle.life = particle.maxLife;
        particle.size = 3 + random() * 3;
        particle.color = '#c9b8a3';
        particle.gravity = -40;
      }
    }

    // The farmer: he gains when you stumble, and slowly loses ground on a clean run.
    if (state.farmerGrace > 0) state.farmerGrace -= dt;
    else if (state.farmer > 0) state.farmer = Math.max(0, state.farmer - FARMER.decayPerSecond * dt);

    // Spawn patterns on a timer that tightens as the run speeds up.
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnPattern();
      state.spawnTimer = gapSeconds() + random() * 0.35;
    }

    // Move obstacles left; swinging knives pendulum; flying knives rush at the turkey.
    for (const obstacle of obstacles) {
      if (!obstacle.active) continue;
      obstacle.x -= scrollDelta;
      if (obstacle.kind === KIND_KNIFE_FLY) obstacle.x -= obstacle.speed * dt;
      if (obstacle.kind === KIND_KNIFE_SWING) obstacle.phase += obstacle.speed * dt;
      if (obstacle.x + obstacle.width < -80) {
        obstacle.active = false;
        continue;
      }
      if (harmless) continue;
      // Collision boxes: the oven's hot top is forgiving at the edges; the swinging
      // knife's blade is where the pendulum points, not its whole box.
      let box = obstacle;
      if (obstacle.kind === KIND_KNIFE_SWING) {
        const swing = Math.sin(obstacle.phase) * HAZARD.knifeSwing.reach;
        box = { x: obstacle.x + swing - 12, y: 96, width: 24, height: 130 };
      } else if (obstacle.kind === KIND_OVEN) {
        box = { x: obstacle.x + 8, y: obstacle.y + 6, width: obstacle.width - 16, height: obstacle.height - 6 };
      } else if (obstacle.kind === KIND_KNIFE_FLY) {
        box = { x: obstacle.x + 10, y: obstacle.y + 4, width: obstacle.width - 20, height: obstacle.height - 8 };
      }
      const playerBox = { x: player.x + 10, y: player.y + 6, width: player.width - 20, height: player.height - 6 };
      if (overlaps(box, playerBox)) {
        obstacle.active = false;
        events = hitPlayer(events);
        if (state.over) break;
      }
    }

    // Pickups drift left and bob; corn feeds the score, feathers grant a shield.
    for (const item of items) {
      if (!item.active) continue;
      item.x -= scrollDelta;
      item.bob += dt * 4;
      if (item.x + item.width < -40) {
        item.active = false;
        continue;
      }
      if (harmless) continue;
      const box = { x: item.x - 4, y: item.y - 4, width: item.width + 8, height: item.height + 8 };
      const playerBox = { x: player.x, y: player.y, width: player.width, height: player.height };
      if (overlaps(box, playerBox)) {
        item.active = false;
        if (item.kind === KIND_CORN) {
          state.corn += 1;
          events |= EVENT_CORN;
          burst(item.x + 15, item.y + 15, 8, '#f2c94c', 160, 300, 4);
        } else {
          player.shield = true;
          events |= EVENT_FEATHER;
          burst(item.x + 15, item.y + 15, 14, '#ffd23c', 220, 300, 5);
        }
      }
    }

    // Particles age and fall; the shake decays.
    for (const particle of particles) {
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.vy += particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);

    // Freedom: reach the forest and the run is won.
    if (!harmless && state.distanceM >= GOAL_DISTANCE_M) {
      state.over = true;
      state.escaped = true;
      events |= EVENT_ESCAPED;
    }
    return events;
  }

  reset();
  return { state, reset, step, burst };
}
