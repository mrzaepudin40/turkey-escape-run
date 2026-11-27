// The screenshot scenes behind ?shot=start|play|chase|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (jump when a ground hazard is close, duck under a high flying knife, chase corn), so
// the frame is what a real game looks like and the same seed always gives the same frame.
// The chase scene stages the farmer right behind the turkey; the end scene lets a
// careless autopilot get caught, as a hurried player is.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_KNIFE_FLY, KIND_OVEN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const CHASE_SECONDS = 19;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** The next ground hazard ahead of the turkey, if one is close enough to matter. */
function nextHazard(state, ahead) {
  const player = state.player;
  let nearest = null;
  for (const obstacle of state.obstacles) {
    if (!obstacle.active) continue;
    const distance = obstacle.x - (player.x + player.width);
    if (distance < -40 || distance > ahead) continue;
    if (nearest === null || obstacle.x < nearest.x) nearest = obstacle;
  }
  return nearest;
}

/** Jump for fences, hay and ovens; duck for a high flying knife; otherwise run. */
function autopilot(state, skill) {
  const player = state.player;
  const speed = state.speed;
  const jumpDistance = speed * 0.42 * skill;
  const hazard = nextHazard(state, jumpDistance + 120);
  if (hazard !== null) {
    const distance = hazard.x - (player.x + player.width);
    if (hazard.kind === KIND_KNIFE_FLY) {
      const high = hazard.y < FIELD.groundY - 100;
      if (high) return { jump: false, duck: true };
      if (distance < jumpDistance && player.onGround) return { jump: true, duck: false };
      return { jump: false, duck: false };
    }
    if (distance < jumpDistance) {
      if (player.onGround) return { jump: true, duck: false };
      if (player.flaps < 2 && distance < jumpDistance * 0.45) return { jump: true, duck: false };
    }
    if (hazard.kind === KIND_OVEN && distance < jumpDistance * 1.15 && player.onGround) {
      return { jump: true, duck: false };
    }
  }
  return { jump: false, duck: false };
}

/**
 * Set `world` to the named scene (start, play, chase or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'chase' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, false, false, 0, true);
    return { screen: SCREEN_TITLE, best: 1240 };
  }
  if (name === 'chase') {
    for (let index = 0; index < CHASE_SECONDS / STEP; index += 1) {
      const move = autopilot(world.state, 1);
      world.step(STEP, move.jump, move.duck, 0, false);
      if (world.state.over) break;
    }
    // Stage the drama: the farmer is one stumble away, one life left, a knife swinging in.
    world.state.farmer = 0.86;
    world.state.lives = 1;
    world.state.farmerGrace = 3;
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const skill = name === 'end' ? 0.55 : 1;
  for (let index = 0; index < limit / STEP; index += 1) {
    const move = autopilot(world.state, skill);
    if (world.step(STEP, move.jump, move.duck, 0, false) & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
