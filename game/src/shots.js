// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world, steered by the same autopilot a
// beginner would use (chase the ball, dribble at goal, shoot in range, pass
// when crowded), so the frame is what a short game really looks like and the
// same seed always gives the same frame.

import { STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The title scene: kickoff formation, countdown about to start. */
function stageStart(world) {
  world.reset();
  return { screen: SCREEN_TITLE };
}

/** Mid-match action: play forward with the autopilot until the ball is live and moving. */
function stagePlay(world) {
  world.reset();
  const limit = 60 / STEP;
  for (let index = 0; index < limit; index += 1) {
    const events = world.step(STEP, world.autoControl());
    if (world.state.phase === 'play' && world.state.elapsed > 14) break;
    if (events & EVENT_GOAL) break;
  }
  return { screen: SCREEN_PLAY };
}

/** A goal celebration: play until someone scores, or stage one by hand. */
function stageGoal(world) {
  world.reset();
  const limit = 150 / STEP;
  for (let index = 0; index < limit; index += 1) {
    const events = world.step(STEP, world.autoControl());
    if (events & EVENT_GOAL) return { screen: SCREEN_PLAY };
    if (events & EVENT_FULLTIME) break;
  }
  // No goal came in two and a half minutes of autopilot play: put one in the
  // net through the world's own goal path so the banner is still real.
  world.debugGoal('home');
  return { screen: SCREEN_PLAY };
}

/** Full time: play a whole match out with the autopilot. */
function stageEnd(world) {
  world.reset();
  const limit = 400 / STEP;
  for (let index = 0; index < limit; index += 1) {
    const events = world.step(STEP, world.autoControl());
    if (events & EVENT_FULLTIME) break;
  }
  if (world.state.phase !== 'fulltime') {
    // A long celebration at the death: run it out.
    for (let index = 0; index < 10 / STEP; index += 1) {
      const events = world.step(STEP, world.autoControl());
      if (events & EVENT_FULLTIME) break;
    }
  }
  return { screen: SCREEN_OVER };
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'goal') return stageGoal(world);
  if (name === 'end') return stageEnd(world);
  return stageStart(world);
}
