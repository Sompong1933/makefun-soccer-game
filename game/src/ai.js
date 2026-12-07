// The brains: how every player who is not under the user's control moves, and
// when the AI passes or shoots. Teammates hold their shape and make runs;
// opponents press the carrier and tackle; goalkeepers hold the line and dive.
// Everything here reads the world state and returns a steering wish — the world
// applies it — so the same code drives the screenshot autopilot and the tests.

import { GOAL, KEEPER, PASS, PITCH, PLAYER, SHOOT } from './config.js';
import { attackGoalX, defendGoalX } from './teams.js';
import { clamp, directionTo, distance } from './physics.js';

const GOAL_CY = PITCH.y + PITCH.height / 2;

/** The team (key) that currently has the ball, or null for a loose ball. */
export function teamWithBall(state) {
  return state.carrier ? state.carrier.team : null;
}

/** Distance from a player to the goal he attacks. */
export function distanceToGoal(player) {
  const gx = attackGoalX(player.team);
  return distance(player.x, player.y, gx, GOAL_CY);
}

/** Nearest opponent to a point, and how far away he is. */
function nearestOpponent(state, teamKey, x, y) {
  const foes = teamKey === 'home' ? state.away : state.home;
  let best = null;
  let bestDist = Infinity;
  for (const foe of foes) {
    const d = distance(x, y, foe.x, foe.y);
    if (d < bestDist) {
      bestDist = d;
      best = foe;
    }
  }
  return { player: best, dist: bestDist };
}

/** Nearest teammate to a point (excluding `self`). */
function nearestTeammate(state, self, x, y) {
  const mates = self.team === 'home' ? state.home : state.away;
  let best = null;
  let bestDist = Infinity;
  for (const mate of mates) {
    if (mate === self) continue;
    const d = distance(x, y, mate.x, mate.y);
    if (d < bestDist) {
      bestDist = d;
      best = mate;
    }
  }
  return { player: best, dist: bestDist };
}

/**
 * Pick the best pass target for the carrier: the teammate furthest upfield who
 * is also the most open. `excludeRoles` keeps a pass out of a role (the keeper
 * builds from the back, never punting straight to the forward). Returns the
 * teammate, or null when nobody is worth it.
 */
export function choosePassTarget(state, carrier, excludeRoles = []) {
  const mates = carrier.team === 'home' ? state.home : state.away;
  const gx = attackGoalX(carrier.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    if (mate === carrier) continue;
    if (excludeRoles.includes(mate.role)) continue;
    const forward = carrier.team === 'home' ? mate.x - carrier.x : carrier.x - mate.x;
    const openness = nearestOpponent(state, carrier.team, mate.x, mate.y).dist;
    const dist = distance(carrier.x, carrier.y, mate.x, mate.y);
    if (dist < 40) continue;
    const score = forward * 0.9 + openness * 1.6 - dist * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Where a shot should go: the far corner from the keeper, just inside the post. */
export function aimShot(state, shooter) {
  const gx = attackGoalX(shooter.team);
  const keeper = (shooter.team === 'home' ? state.away : state.home)[0];
  const topCorner = GOAL_CY - GOAL.halfHeight + 14;
  const bottomCorner = GOAL_CY + GOAL.halfHeight - 14;
  const aimY = Math.abs(keeper.y - topCorner) > Math.abs(keeper.y - bottomCorner) ? topCorner : bottomCorner;
  return { x: gx, y: aimY };
}

/** How fast a shot from here should be. */
export function shotSpeed(shooter) {
  return distanceToGoal(shooter) < SHOOT.closeRange ? SHOOT.closeSpeed : SHOOT.farSpeed;
}

/** Where a goalkeeper should stand: on the line between ball and goal centre. */
function keeperSpot(state, keeper) {
  const gx = defendGoalX(keeper.team);
  const inward = keeper.team === 'home' ? 1 : -1;
  const t = clamp((keeper.x - state.ball.x) / 900, -1, 1);
  const lineX = gx + inward * KEEPER.standOff;
  const lineY = clamp(GOAL_CY + (state.ball.y - GOAL_CY) * 0.42, GOAL_CY - 52, GOAL_CY + 52);
  return { x: lineX, y: lineY };
}

/**
 * One AI decision for `player`. Returns { heading, sprint, pass, shoot,
 * passTarget } — heading is a unit vector, pass/shoot are booleans the world
 * acts on, passTarget is a player or a point.
 */
export function decidePlayer(player, state, random) {
  const ball = state.ball;
  const myTeamHasIt = teamWithBall(state) === player.team;
  const iHaveIt = state.carrier === player;
  const gx = attackGoalX(player.team);
  const want = { heading: { x: 0, y: 0 }, sprint: false, pass: false, shoot: false, passTarget: null };

  // --- Goalkeeper -----------------------------------------------------------
  if (player.role === 'GK') {
    // A keeper who has just caught the ball throws it straight out: he never
    // stands on it waiting to be tackled in front of his own goal.
    if (state.carrier === player) {
      const target = choosePassTarget(state, player, ['FW']);
      if (target) {
        want.pass = true;
        want.passTarget = target;
      }
      return want;
    }
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const ballComing = (player.team === 'home' ? ball.vx < 0 : ball.vx > 0) && ballSpeed > KEEPER.diveBallSpeed;
    const nearGoal = Math.abs(ball.x - defendGoalX(player.team)) < 300;
    if (ballComing && nearGoal && ball.z < 30) {
      // Dive at where the ball will be when it reaches the keeper, not where it is now.
      // The read is not perfect: a well-placed shot beats him.
      const secondsToKeeper = ball.vx !== 0 ? clamp((player.x - ball.x) / ball.vx, 0, 0.5) : 0;
      const spot = {
        x: ball.x + ball.vx * secondsToKeeper,
        y: ball.y + ball.vy * secondsToKeeper + (random() - 0.5) * 80,
      };
      want.heading = directionTo(player.x, player.y, spot.x, spot.y);
      want.sprint = true;
      return want;
    }
    const spot = keeperSpot(state, player);
    const d = distance(player.x, player.y, spot.x, spot.y);
    if (d > 8) {
      want.heading = directionTo(player.x, player.y, spot.x, spot.y);
      want.sprint = d > 90;
    }
    return want;
  }

  // --- The intended receiver of a pass runs onto the ball -------------------
  if (state.passReceiver === player) {
    want.heading = directionTo(player.x, player.y, ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15);
    want.sprint = true;
    return want;
  }

  // --- Ball carrier (AI) ----------------------------------------------------
  if (iHaveIt) {
    const goalDist = distanceToGoal(player);
    const pressure = nearestOpponent(state, player.team, player.x, player.y);
    if (goalDist < SHOOT.closeRange && Math.abs(player.y - GOAL_CY) < 150) {
      want.shoot = true;
      return want;
    }
    if (pressure.dist < 46 && player.passCooldown <= 0) {
      const target = choosePassTarget(state, player);
      // Only pass if the receiver is actually more open than the carrier:
      // otherwise the ball just ping-pongs between two pressed men.
      if (target && random() < 0.8) {
        const targetRoom = nearestOpponent(state, player.team, target.x, target.y).dist;
        if (targetRoom > pressure.dist + 15) {
          want.pass = true;
          want.passTarget = target;
          return want;
        }
      }
    }
    // Dribble at the goal, steering around the nearest opponent.
    let dir = directionTo(player.x, player.y, gx, GOAL_CY);
    if (pressure.dist < 90 && pressure.player) {
      const away = directionTo(pressure.player.x, pressure.player.y, player.x, player.y);
      dir = { x: dir.x + away.x * 0.7, y: dir.y + away.y * 0.7 };
      const len = Math.hypot(dir.x, dir.y) || 1;
      dir = { x: dir.x / len, y: dir.y / len };
    }
    want.heading = dir;
    want.sprint = pressure.dist < 80 && player.stamina > 20;
    return want;
  }

  // --- Loose ball: the nearest outfield player chases it --------------------
  if (!state.carrier) {
    const mates = player.team === 'home' ? state.home : state.away;
    let nearest = null;
    let nearestDist = Infinity;
    for (const mate of mates) {
      if (mate.role === 'GK') continue;
      const d = distance(mate.x, mate.y, ball.x, ball.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = mate;
      }
    }
    if (nearest === player) {
      want.heading = directionTo(player.x, player.y, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12);
      want.sprint = nearestDist > 120 && player.stamina > 25;
      return want;
    }
    // Not the chaser: hold shape near the anchor, shading toward the ball.
    const holdX = clamp(player.anchorX + (ball.x - (PITCH.x + PITCH.width / 2)) * 0.18, PITCH.x + 20, PITCH.x + PITCH.width - 20);
    const holdY = clamp(player.anchorY + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.25, PITCH.y + 20, PITCH.y + PITCH.height - 20);
    const holdD = distance(player.x, player.y, holdX, holdY);
    if (holdD > 10) want.heading = directionTo(player.x, player.y, holdX, holdY);
    return want;
  }

  // --- My team has the ball: hold shape, push up, make runs -----------------
  if (myTeamHasIt) {
    const shift = clamp((ball.x - (PITCH.x + PITCH.width / 2)) / (PITCH.width / 2), -1, 1);
    const push = player.team === 'home' ? shift * 130 : -shift * 130;
    let tx = player.anchorX + push;
    let ty = player.anchorY + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.22;
    if (player.role === 'FW') {
      // The forward makes a run in behind when his team has it.
      tx = player.anchorX + push + (player.team === 'home' ? 90 : -90);
      ty = clamp(ty + (random() - 0.5) * 8, PITCH.y + 30, PITCH.y + PITCH.height - 30);
    }
    tx = clamp(tx, PITCH.x + 20, PITCH.x + PITCH.width - 20);
    ty = clamp(ty, PITCH.y + 20, PITCH.y + PITCH.height - 20);
    const d = distance(player.x, player.y, tx, ty);
    if (d > 10) want.heading = directionTo(player.x, player.y, tx, ty);
    return want;
  }

  // --- Opponent has the ball: press, mark, fall back -------------------------
  const carrier = state.carrier;
  const mates = player.team === 'home' ? state.home : state.away;
  let nearest = null;
  let nearestDist = Infinity;
  for (const mate of mates) {
    if (mate.role === 'GK') continue;
    const d = distance(mate.x, mate.y, carrier.x, carrier.y);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = mate;
    }
  }
  if (nearest === player) {
    // Press the carrier, aiming a step ahead of him.
    want.heading = directionTo(player.x, player.y, carrier.x + carrier.vx * 0.15, carrier.y + carrier.vy * 0.15);
    want.sprint = nearestDist > 60 && player.stamina > 20;
    return want;
  }
  // Everyone else: drop toward their anchor, shifted goal-side of the ball.
  const goalSide = player.team === 'home' ? -1 : 1;
  const tx = clamp(player.anchorX + goalSide * 40, PITCH.x + 20, PITCH.x + PITCH.width - 20);
  const ty = clamp(player.anchorY + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.3, PITCH.y + 20, PITCH.y + PITCH.height - 20);
  const d = distance(player.x, player.y, tx, ty);
  if (d > 10) want.heading = directionTo(player.x, player.y, tx, ty);
  return want;
}

/**
 * The autopilot that plays the user's team for screenshots and tests: it steers
 * the controlled player like a keen beginner — chase the ball, dribble at goal,
 * shoot in range, pass when crowded.
 */
export function autopilotControl(state, random) {
  const controlled = state.home.find((p) => p.id === state.controlledId) ?? state.home[4];
  const ball = state.ball;
  const out = { move: { x: 0, y: 0 }, sprint: false, pass: false, shoot: false, passTarget: null };
  if (state.carrier === controlled) {
    const goalDist = distanceToGoal(controlled);
    const pressure = nearestOpponent(state, 'home', controlled.x, controlled.y);
    if (goalDist < SHOOT.closeRange && Math.abs(controlled.y - GOAL_CY) < 200) {
      out.shoot = true;
      return out;
    }
    if (pressure.dist < 50 && controlled.passCooldown <= 0) {
      const target = choosePassTarget(state, controlled);
      if (target && nearestOpponent(state, 'home', target.x, target.y).dist > pressure.dist + 15) {
        out.pass = true;
        out.passTarget = target;
        return out;
      }
    }
    out.move = directionTo(controlled.x, controlled.y, attackGoalX('home'), GOAL_CY);
    out.sprint = pressure.dist < 90 && controlled.stamina > 20;
    return out;
  }
  if (!state.carrier) {
    out.move = directionTo(controlled.x, controlled.y, ball.x, ball.y);
    out.sprint = distance(controlled.x, controlled.y, ball.x, ball.y) > 140;
    return out;
  }
  // Opponent has it: chase the carrier.
  out.move = directionTo(controlled.x, controlled.y, state.carrier.x, state.carrier.y);
  out.sprint = distance(controlled.x, controlled.y, state.carrier.x, state.carrier.y) > 100;
  return out;
}
