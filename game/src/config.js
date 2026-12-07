// LANTERN CUP — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The pitch the ball and players live on (chalk lines drawn inside this rect). */
export const PITCH = { x: 70, y: 100, width: 1140, height: 520 };
export const PITCH_CX = PITCH.x + PITCH.width / 2;
export const PITCH_CY = PITCH.y + PITCH.height / 2;

/** Goal mouth: centred on the pitch's middle line, on each goal line. */
export const GOAL = { halfHeight: 62, depth: 26 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A 3-minute match: 180 seconds of play, then full time. */
export const MATCH_SECONDS = 180;

export const BALL = {
  radius: 9,
  /** Rolling friction: velocity kept per second while the ball is on the ground. */
  groundKeep: 0.42,
  /** Air drag while a shot is rising/falling. */
  airKeep: 0.86,
  maxSpeed: 1150,
  dribbleOffset: 20,
};

export const PLAYER = {
  radius: 13,
  /** Base running speed, pixels per second. */
  speed: 235,
  /** Sprint multiplies speed while stamina lasts. */
  sprintMultiplier: 1.38,
  /** How fast a player turns toward a new heading (radians per second is not used; this is a lerp). */
  accel: 14,
  /** Stamina: 0..100. Sprint drains, everything else regenerates. */
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 17,
  /** A tackle steals the ball after this much contact with the carrier. */
  tackleTime: 0.85,
  /** How close a player must be to trap a loose ball. */
  trapRadius: 20,
};

export const PASS = {
  /** A pass is a flat ball at this speed, plus a little for distance. */
  baseSpeed: 380,
  perPixel: 0.5,
  maxSpeed: 700,
  /** The receiver runs to meet the ball; the pass is "arrived" inside this radius. */
  arriveRadius: 26,
};

export const SHOOT = {
  /** Shot speed from inside the box vs from distance. */
  closeSpeed: 900,
  farSpeed: 1000,
  /** Inside this distance of the goal a shot is "close". */
  closeRange: 260,
  /** A shot rises: its height peaks at this many pixels. */
  peakHeight: 46,
};

/** Goalkeeper: how far off the line he stands, and how fast he dives. */
export const KEEPER = {
  standOff: 46,
  diveSpeed: 300,
  /** He commits to a dive when the ball is this fast toward his goal. */
  diveBallSpeed: 420,
};

/** Kick-in after the ball goes out: ball placed here inside the line, play resumes after this pause. */
export const RESUME = { pause: 0.8, inset: 26 };
/** After a goal: celebration lasts this long before the next kickoff. */
export const CELEBRATION_SECONDS = 2.6;
/** The opening countdown before kickoff. */
export const COUNTDOWN_SECONDS = 2.4;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Lantern FC',
    short: 'LAN',
    shirt: '#f5a623',
    shirtDark: '#c47f0e',
    shorts: '#2b2118',
    socks: '#f5a623',
    skin: ['#e8b98a', '#c98d5f', '#8a5a3b', '#f0c8a0', '#6e4426'],
    attacksRight: true,
    players: [
      { name: 'Mara', role: 'GK' },
      { name: 'Juno', role: 'DF' },
      { name: 'Kip', role: 'DF' },
      { name: 'Sable', role: 'MF' },
      { name: 'Wren', role: 'FW' },
    ],
  },
  away: {
    key: 'away',
    name: 'Harbour United',
    short: 'HAR',
    shirt: '#14b8a6',
    shirtDark: '#0d9488',
    shorts: '#123332',
    socks: '#14b8a6',
    skin: ['#e8b98a', '#c98d5f', '#8a5a3b', '#f0c8a0', '#6e4426'],
    attacksRight: false,
    players: [
      { name: 'Tide', role: 'GK' },
      { name: 'Coral', role: 'DF' },
      { name: 'Reef', role: 'DF' },
      { name: 'Dune', role: 'MF' },
      { name: 'Pebble', role: 'FW' },
    ],
  },
};

/**
 * Formation anchors, as fractions of the pitch (0..1 across, 0..1 down), for the
 * team attacking right. The away team mirrors them. Order matches TEAMS players:
 * GK, DF, DF, MF, FW.
 */
export const FORMATION = [
  { x: 0.06, y: 0.5 },
  { x: 0.28, y: 0.26 },
  { x: 0.28, y: 0.74 },
  { x: 0.5, y: 0.5 },
  { x: 0.68, y: 0.5 },
];

export const PALETTE = {
  night: '#0a0e1e',
  skyTop: '#0b1030',
  skyBottom: '#131a3a',
  stand: '#10142a',
  pitchA: '#2e7d32',
  pitchB: '#2a732e',
  pitchLine: 'rgba(255,255,255,0.85)',
  pitchEdge: '#1d5c22',
  goalNet: 'rgba(255,255,255,0.75)',
  goalPost: '#f8fafc',
  ball: '#f8fafc',
  ballPanel: '#1e293b',
  text: '#f1f5f9',
  muted: '#94a3b8',
  panel: 'rgba(10,14,30,0.82)',
  panelEdge: 'rgba(255,255,255,0.16)',
  amber: '#f5a623',
  teal: '#14b8a6',
  lanternGlow: 'rgba(245,166,35,0.20)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
