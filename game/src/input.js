// Keyboard + mouse input, read once a frame. Keys are tracked by code so WASD and
// the arrow keys both work; mouse clicks aim a pass at a teammate or a patch of
// grass. Edge-triggered actions (pass, shoot, pause...) are queued and handed out
// once by takeActions(), so a press is never read twice or lost between frames.

export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_PAUSE = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;
export const ACTION_CONFIRM = 32;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  // Where the last mouse click landed, in logical (1280x720) coordinates; null until clicked.
  let clickPoint = null;
  let clickFresh = false;

  function press(action) {
    queued |= action;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'KeyX') press(ACTION_PASS);
    else if (event.code === 'KeyC' || event.code === 'Space') press(ACTION_SHOOT);
    else if (event.code === 'KeyP' || event.code === 'Escape') press(ACTION_PAUSE);
    else if (event.code === 'KeyN') press(ACTION_MUTE);
    else if (event.code === 'KeyR') press(ACTION_RESTART);
    else if (event.code === 'Enter') press(ACTION_CONFIRM);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    clickPoint = { x, y };
    clickFresh = true;
    press(ACTION_PASS);
    press(ACTION_CONFIRM);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  /** Movement vector from held keys, normalised (0,0) when nothing is held. */
  function move() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      const dir = MOVE_KEYS[code];
      if (dir) {
        x += dir[0];
        y += dir[1];
      }
    }
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  function sprinting() {
    return held.has('ShiftLeft') || held.has('ShiftRight');
  }

  /** Actions queued since the last call; the queue is cleared. */
  function takeActions() {
    const actions = queued;
    queued = 0;
    return actions;
  }

  /** The last click point, if it arrived since the last call. */
  function takeClick() {
    if (!clickFresh) return null;
    clickFresh = false;
    return clickPoint;
  }

  return { move, sprinting, takeActions, takeClick };
}
