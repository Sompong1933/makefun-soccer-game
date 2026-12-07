// Ball and player movement: pure functions over plain objects, no drawing, no
// browser. The ball rolls with friction, rises and falls on shots (z is height),
// and a carrier dribbles it at his feet. Players steer toward a heading with
// acceleration, so movement has weight instead of teleporting.

import { BALL, GOAL, PITCH, PLAYER } from './config.js';

/** Keep a value inside [min, max]. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Unit vector from (ax, ay) toward (bx, by); (0,0) when the points coincide. */
export function directionTo(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.hypot(dx, dy);
  if (length < 0.0001) return { x: 0, y: 0 };
  return { x: dx / length, y: dy / length };
}

/**
 * Advance a free ball one step: friction on the ground, gravity pulling a raised
 * ball back down, and a stop when it is barely moving.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const keep = ball.z > 0.5 ? BALL.airKeep : BALL.groundKeep;
  const damp = Math.pow(keep, dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 260 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 6 && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.spin += speed * dt * 0.02;
}

/**
 * Steer a player toward `heading` (a unit vector) at up to `speed`, with
 * acceleration so he speeds up and slows down instead of snapping. His facing
 * follows his movement. He stays on the pitch, plus a small margin outside it
 * so goalkeepers can step into the goal mouth.
 */
export function stepPlayer(player, heading, speed, dt) {
  const targetVx = heading.x * speed;
  const targetVy = heading.y * speed;
  const blend = Math.min(1, PLAYER.accel * dt);
  player.vx += (targetVx - player.vx) * blend;
  player.vy += (targetVy - player.vy) * blend;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH.x - GOAL.depth - 4, PITCH.x + PITCH.width + GOAL.depth + 4);
  player.y = clamp(player.y, PITCH.y - 16, PITCH.y + PITCH.height + 16);
  if (Math.hypot(player.vx, player.vy) > 12) {
    player.facing = Math.atan2(player.vy, player.vx);
  }
}

/** Put the ball at a carrier's feet, just ahead of where he faces. */
export function carryBall(ball, carrier) {
  const fx = Math.cos(carrier.facing);
  const fy = Math.sin(carrier.facing);
  ball.x = carrier.x + fx * BALL.dribbleOffset;
  ball.y = carrier.y + fy * BALL.dribbleOffset;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}

/** Is the ball over the goal line, inside the mouth? Returns 'home', 'away' or null. */
export function goalScored(ball) {
  const inMouth = Math.abs(ball.y - (PITCH.y + PITCH.height / 2)) < GOAL.halfHeight;
  if (!inMouth) return null;
  if (ball.x < PITCH.x - 2) return 'away';
  if (ball.x > PITCH.x + PITCH.width + 2) return 'home';
  return null;
}

/** Is the ball out of play (past a line, outside the mouth)? */
export function ballOut(ball) {
  if (ball.x < PITCH.x - GOAL.depth || ball.x > PITCH.x + PITCH.width + GOAL.depth) return true;
  if (ball.y < PITCH.y || ball.y > PITCH.y + PITCH.height) return true;
  return false;
}
