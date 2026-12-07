// The match itself: state, rules and one fixed step, with no drawing and no
// browser in it. Phases: countdown -> play -> (goal -> kickoff -> play ...) ->
// fulltime, with a short resume pause when the ball goes out. step() returns
// bit flags for what happened, so the caller can play sounds and banners
// without the world knowing about screens or sound. The world is seeded, so
// the same seed and the same inputs replay the same match.

import {
  BALL, CELEBRATION_SECONDS, COUNTDOWN_SECONDS, GOAL, MATCH_SECONDS,
  PASS, PITCH, PLAYER, RESUME, SHOOT, STEP,
} from './config.js';
import { allPlayers, attackGoalX, createTeams, kickoffSpots } from './teams.js';
import { ballOut, carryBall, clamp, directionTo, distance, goalScored, stepBall, stepPlayer } from './physics.js';
import { aimShot, autopilotControl, choosePassTarget, decidePlayer, shotSpeed, teamWithBall } from './ai.js';

export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_OUT = 4;
export const EVENT_PASS = 8;
export const EVENT_SHOT = 16;
export const EVENT_TACKLE = 32;

const GOAL_CY = PITCH.y + PITCH.height / 2;

/** A fresh ball, dead still on the centre spot. */
function freshBall() {
  return { x: PITCH.x + PITCH.width / 2, y: GOAL_CY, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };
}

export function createWorld(random) {
  const teams = createTeams();
  const state = {
    home: teams.home,
    away: teams.away,
    ball: freshBall(),
    carrier: null,
    lastTouch: null,
    phase: 'countdown',
    phaseTimer: COUNTDOWN_SECONDS,
    clock: MATCH_SECONDS,
    elapsed: 0,
    score: { home: 0, away: 0 },
    scorers: [],
    goalTeam: null,
    goalScorer: null,
    controlledId: 'home-4',
    passReceiver: null,
    resumeTeam: null,
    switchTimer: 0,
  };

  /** Line the teams up for kickoff; `kickingOff` is the team with the ball. */
  function lineUp(kickingOff) {
    for (const teamKey of ['home', 'away']) {
      const spots = kickoffSpots(teamKey, teamKey === kickingOff);
      const squad = teamKey === 'home' ? state.home : state.away;
      squad.forEach((player, index) => {
        player.x = spots[index].x;
        player.y = spots[index].y;
        player.vx = 0;
        player.vy = 0;
        player.facing = teamKey === 'home' ? 0 : Math.PI;
        player.tackleClock = 0;
        player.hasBall = false;
      });
    }
    state.ball = freshBall();
    const kicker = (kickingOff === 'home' ? state.home : state.away)[4];
    state.carrier = kicker;
    kicker.hasBall = true;
    state.lastTouch = kickingOff;
    state.passReceiver = null;
    pickControlled();
  }

  function reset() {
    state.score = { home: 0, away: 0 };
    state.scorers = [];
    state.goalTeam = null;
    state.goalScorer = null;
    state.clock = MATCH_SECONDS;
    state.elapsed = 0;
    state.phase = 'countdown';
    state.phaseTimer = COUNTDOWN_SECONDS;
    for (const player of allPlayers(state)) player.stamina = PLAYER.staminaMax;
    lineUp('home');
  }

  /** The controlled player: the carrier when his team has it, else the nearest outfield man to the ball. */
  function pickControlled() {
    if (state.carrier && state.carrier.team === 'home') {
      state.controlledId = state.carrier.id;
      return;
    }
    let best = null;
    let bestDist = Infinity;
    for (const player of state.home) {
      if (player.role === 'GK') continue;
      const d = distance(player.x, player.y, state.ball.x, state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (best) state.controlledId = best.id;
  }

  function controlledPlayer() {
    return state.home.find((p) => p.id === state.controlledId) ?? state.home[4];
  }

  /** Kick the ball toward a target: a player (led) or a bare point. */
  function doPass(from, target) {
    const point = target && target.x !== undefined && target.y !== undefined
      ? { x: target.x + (target.vx ?? 0) * 0.22, y: target.y + (target.vy ?? 0) * 0.22 }
      : { x: from.x, y: from.y };
    const dir = directionTo(state.ball.x, state.ball.y, point.x, point.y);
    const dist = distance(state.ball.x, state.ball.y, point.x, point.y);
    const speed = clamp(PASS.baseSpeed + dist * PASS.perPixel, 0, PASS.maxSpeed);
    state.ball.vx = dir.x * speed;
    state.ball.vy = dir.y * speed;
    state.ball.vz = 0;
    state.passReceiver = target && target.id ? target : null;
    from.hasBall = false;
    from.passCooldown = 1.0;
    // He has just kicked it: he cannot trap his own pass back at his feet.
    from.trapImmune = 0.5;
    state.carrier = null;
    state.lastTouch = from.team;
    return EVENT_PASS;
  }

  /** Strike at the far corner: fast, rising, and hard for the keeper to reach. */
  function doShoot(from) {
    const aim = aimShot(state, from);
    // Shots are not perfect: a little error, and now and then one sails wide.
    aim.y += (random() - 0.5) * 52;
    if (random() < 0.12) aim.y += (random() < 0.5 ? -1 : 1) * (GOAL.halfHeight + 34);
    const dir = directionTo(state.ball.x, state.ball.y, aim.x, aim.y);
    const speed = shotSpeed(from);
    state.ball.vx = dir.x * speed;
    state.ball.vy = dir.y * speed;
    state.ball.vz = SHOOT.peakHeight * 2.4;
    from.hasBall = false;
    from.trapImmune = 0.5;
    state.carrier = null;
    state.lastTouch = from.team;
    state.passReceiver = null;
    return EVENT_SHOT;
  }

  /** A player traps a loose ball and takes possession. */
  function takePossession(player) {
    if (state.carrier) state.carrier.hasBall = false;
    state.carrier = player;
    player.hasBall = true;
    player.tackleClock = 0;
    // A fresh receiver holds the ball a beat before passing on.
    player.passCooldown = Math.max(player.passCooldown, 0.6);
    state.passReceiver = null;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.ball.z = 0;
    state.lastTouch = player.team;
    pickControlled();
  }

  /** The ball went out: hand it to the team that did not touch it last, at the nearest spot inside. */
  function resumeAfterOut() {
    const team = state.lastTouch === 'home' ? 'away' : 'home';
    const ball = state.ball;
    let x = clamp(ball.x, PITCH.x + RESUME.inset, PITCH.x + PITCH.width - RESUME.inset);
    let y = clamp(ball.y, PITCH.y + RESUME.inset, PITCH.y + PITCH.height - RESUME.inset);
    // If it crossed a goal line outside the mouth, restart from the nearest corner of that box.
    if (ball.x < PITCH.x) x = PITCH.x + RESUME.inset;
    if (ball.x > PITCH.x + PITCH.width) x = PITCH.x + PITCH.width - RESUME.inset;
    const squad = team === 'home' ? state.home : state.away;
    let receiver = null;
    let bestDist = Infinity;
    for (const player of squad) {
      if (player.role === 'GK') continue;
      const d = distance(player.x, player.y, x, y);
      if (d < bestDist) {
        bestDist = d;
        receiver = player;
      }
    }
    receiver.x = clamp(x + (team === 'home' ? -34 : 34), PITCH.x + 16, PITCH.x + PITCH.width - 16);
    receiver.y = y;
    receiver.vx = 0;
    receiver.vy = 0;
    state.ball.x = x;
    state.ball.y = y;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    state.resumeTeam = team;
    state.phase = 'resume';
    state.phaseTimer = RESUME.pause;
    takePossession(receiver);
    return EVENT_OUT;
  }

  function onGoal(scoringTeam) {
    state.score[scoringTeam] += 1;
    state.goalTeam = scoringTeam;
    // The scorer is the last player of that team to shoot or pass.
    const shooter = state._lastShooter && state._lastShooter.team === scoringTeam ? state._lastShooter : null;
    state.goalScorer = shooter;
    state.scorers.push({
      team: scoringTeam,
      name: shooter ? shooter.name : '—',
      minute: formatClock(state.elapsed),
    });
    state.phase = 'goal';
    state.phaseTimer = CELEBRATION_SECONDS;
    state.passReceiver = null;
    return EVENT_GOAL;
  }

  function formatClock(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  /** Stamina: sprinting drains it, everything else lets it come back. */
  function updateStamina(player, sprinting, dt) {
    if (sprinting && player.stamina > 0) {
      player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    } else {
      player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    }
  }

  /** Move one player: heading, sprint flag, and whether he is the controlled man. */
  function movePlayer(player, heading, sprinting, dt) {
    const wantSprint = sprinting && player.stamina > 1;
    // Dribbling slows a man down a touch, so a chasing defender can close in.
    const dribble = player.hasBall ? 0.92 : 1;
    const speed = PLAYER.speed * (wantSprint ? PLAYER.sprintMultiplier : 1) * dribble;
    stepPlayer(player, heading, speed, dt);
    updateStamina(player, wantSprint, dt);
  }

  /**
   * One fixed step. `control` is the user's input for the controlled player:
   * { move, sprint, pass, shoot, passTarget }. Returns event bit flags.
   */
  function step(dt, control) {
    let events = 0;
    if (state.phase === 'fulltime') return events;

    // Timed phases tick down and hand over; nothing else moves in them.
    if (state.phase === 'countdown' || state.phase === 'kickoff' || state.phase === 'resume') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        state.phaseTimer = 0;
      }
      return events;
    }
    if (state.phase === 'goal') {
      state.phaseTimer -= dt;
      stepBall(state.ball, dt);
      // The net stops the ball: it does not fly off into the street.
      const netEdge = state.goalTeam === 'home' ? PITCH.x + PITCH.width + GOAL.depth - 8 : PITCH.x - GOAL.depth + 8;
      if (state.goalTeam === 'home' && state.ball.x > netEdge) {
        state.ball.x = netEdge;
        state.ball.vx = 0;
      }
      if (state.goalTeam === 'away' && state.ball.x < netEdge) {
        state.ball.x = netEdge;
        state.ball.vx = 0;
      }
      if (state.phaseTimer <= 0) {
        if (state.clock <= 0) {
          state.phase = 'fulltime';
          return EVENT_FULLTIME;
        }
        lineUp(state.goalTeam === 'home' ? 'away' : 'home');
        state.phase = 'kickoff';
        state.phaseTimer = 1.0;
      }
      return events;
    }

    // --- play ---------------------------------------------------------------
    state.clock -= dt;
    state.elapsed += dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'fulltime';
      return EVENT_FULLTIME;
    }

    const controlled = controlledPlayer();
    state.switchTimer -= dt;
    if (state.switchTimer <= 0) {
      pickControlled();
      state.switchTimer = 0.4;
    }
    for (const player of allPlayers(state)) {
      if (player.passCooldown > 0) player.passCooldown = Math.max(0, player.passCooldown - dt);
      if (player.trapImmune > 0) player.trapImmune = Math.max(0, player.trapImmune - dt);
    }

    // The controlled player follows the user's input.
    const user = control ?? { move: { x: 0, y: 0 }, sprint: false, pass: false, shoot: false, passTarget: null };
    if (state.carrier === controlled) {
      if (user.shoot) {
        state._lastShooter = controlled;
        events |= doShoot(controlled);
      } else if (user.pass) {
        let target = user.passTarget;
        if (target && !target.id) {
          // A click on grass: pass to the teammate nearest that spot.
          let best = null;
          let bestDist = Infinity;
          for (const mate of state.home) {
            if (mate === controlled) continue;
            const d = distance(mate.x, mate.y, target.x, target.y);
            if (d < bestDist) {
              bestDist = d;
              best = mate;
            }
          }
          target = best;
        }
        if (!target) target = choosePassTarget(state, controlled, ['GK']);
        if (target) {
          state._lastShooter = controlled;
          events |= doPass(controlled, target);
        }
      }
    }
    movePlayer(controlled, user.move, user.sprint, dt);

    // Everyone else thinks for himself.
    for (const player of allPlayers(state)) {
      if (player === controlled) continue;
      const wish = decidePlayer(player, state, random);
      if (state.carrier === player) {
        if (wish.shoot) {
          state._lastShooter = player;
          events |= doShoot(player);
          continue;
        }
        if (wish.pass && wish.passTarget) {
          state._lastShooter = player;
          events |= doPass(player, wish.passTarget);
          continue;
        }
      }
      movePlayer(player, wish.heading, wish.sprint, dt);
    }

    // The ball: carried at the carrier's feet, or rolling free.
    if (state.carrier) {
      carryBall(state.ball, state.carrier);
      // Tackles: an opponent glued to the carrier steals it after a beat —
      // but not every time, so the carrier can ride a challenge.
      for (const foe of allPlayers(state)) {
        if (foe.team === state.carrier.team) continue;
        const d = distance(foe.x, foe.y, state.carrier.x, state.carrier.y);
        if (d < PLAYER.radius + BALL.radius + 12) {
          foe.tackleClock += dt;
          if (foe.tackleClock >= PLAYER.tackleTime) {
            if (random() < 0.6) {
              foe.tackleClock = 0;
              takePossession(foe);
              events |= EVENT_TACKLE;
              break;
            }
            // Beaten: the carrier rides it and the tackler needs a beat to recover.
            foe.tackleClock = -0.6;
          }
        } else {
          foe.tackleClock = Math.max(0, foe.tackleClock - dt * 2);
        }
      }
    } else {
      stepBall(state.ball, dt);
      // A goal?
      const scored = goalScored(state.ball);
      if (scored) {
        if (state.carrier) state.carrier.hasBall = false;
        state.carrier = null;
        return events | onGoal(scored);
      }
      // Out of bounds?
      if (ballOut(state.ball)) return events | resumeAfterOut();
      // Someone traps the loose ball: anyone close when it is slow enough, or
      // a keeper throwing himself at a fast shot on his goal.
      const speed = Math.hypot(state.ball.vx, state.ball.vy);
      let best = null;
      let bestDist = Infinity;
      for (const player of allPlayers(state)) {
        if (player.trapImmune > 0) continue;
        const d = distance(player.x, player.y, state.ball.x, state.ball.y);
        const towardHisGoal = player.team === 'home' ? state.ball.vx < 0 : state.ball.vx > 0;
        // A keeper smothers slow balls easily; a driven shot he must be right
        // on top of to catch.
        const reach = player.role === 'GK'
          ? (speed >= 760 ? PLAYER.trapRadius : PLAYER.trapRadius + 4)
          : PLAYER.trapRadius + 8;
        const canTrap = player.role === 'GK'
          ? (speed < 760 || (towardHisGoal && speed < 1000))
          : speed < 560;
        if (state.ball.z < 26 && canTrap && d < reach && d < bestDist) {
          bestDist = d;
          best = player;
        }
      }
      if (best) takePossession(best);
    }
    return events;
  }

  /** Stage a goal for a screenshot: ball in the net, celebration running. */
  function debugGoal(team) {
    const gx = team === 'home' ? PITCH.x + PITCH.width - 6 : PITCH.x + 6;
    state.ball.x = gx;
    state.ball.y = GOAL_CY + (team === 'home' ? -18 : 18);
    state.ball.vx = team === 'home' ? 60 : -60;
    state.ball.vy = 0;
    state.ball.z = 0;
    state._lastShooter = (team === 'home' ? state.home : state.away)[4];
    state.lastTouch = team;
    state.carrier = null;
    onGoal(team);
  }

  /** For tests and the playtest: jump the match clock. */
  function setClock(seconds) {
    state.clock = seconds;
  }

  /** The autopilot's control for the controlled player this step. */
  function autoControl() {
    return autopilotControl(state, random);
  }

  reset();
  return { state, reset, step, lineUp, debugGoal, setClock, autoControl, formatClock };
}
