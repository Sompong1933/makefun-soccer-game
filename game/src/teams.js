// The two teams: five players each, built from TEAMS in config.js, with their
// formation anchors, kickoff spots and home/away identity. No drawing here —
// just the squads and where they stand.

import { FORMATION, PITCH, TEAMS } from './config.js';

/** Anchor (pitch fractions) for a player, mirrored for the away team. */
function anchorFor(teamKey, index) {
  const base = FORMATION[index];
  if (teamKey === 'home') return { x: base.x, y: base.y };
  return { x: 1 - base.x, y: base.y };
}

/** A fresh player object: position, velocity, facing, stamina, role. */
export function makePlayer(team, index, skin) {
  const def = team.players[index];
  const anchor = anchorFor(team.key, index);
  const x = PITCH.x + anchor.x * PITCH.width;
  const y = PITCH.y + anchor.y * PITCH.height;
  return {
    id: `${team.key}-${index}`,
    team: team.key,
    index,
    name: def.name,
    role: def.role,
    number: index + 1,
    skin,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: team.attacksRight ? 0 : Math.PI,
    anchorX: x,
    anchorY: y,
    stamina: 100,
    tackleClock: 0,
    passCooldown: 0,
    trapImmune: 0,
    hasBall: false,
  };
}

/** Both squads, fresh. `home` attacks right, `away` attacks left. */
export function createTeams() {
  const home = TEAMS.home.players.map((_, i) => makePlayer(TEAMS.home, i, TEAMS.home.skin[i]));
  const away = TEAMS.away.players.map((_, i) => makePlayer(TEAMS.away, i, TEAMS.away.skin[i]));
  return { home, away };
}

/** Every player on the field, home first. */
export function allPlayers(teams) {
  return [...teams.home, ...teams.away];
}

/** The goal a team attacks: the x of its target goal line. */
export function attackGoalX(teamKey) {
  return teamKey === 'home' ? PITCH.x + PITCH.width : PITCH.x;
}

/** The goal a team defends: the x of its own goal line. */
export function defendGoalX(teamKey) {
  return teamKey === 'home' ? PITCH.x : PITCH.x + PITCH.width;
}

/** Where a team lines up for kickoff: the conceding team takes the centre. */
export function kickoffSpots(teamKey, kicksOff) {
  const centreX = PITCH.x + PITCH.width / 2;
  const centreY = PITCH.y + PITCH.height / 2;
  const spots = [];
  for (let index = 0; index < 5; index += 1) {
    const anchor = anchorFor(teamKey, index);
    let x = PITCH.x + anchor.x * PITCH.width;
    let y = PITCH.y + anchor.y * PITCH.height;
    if (kicksOff && index === 4) {
      // The forward stands on the centre spot with the ball.
      x = centreX - (teamKey === 'home' ? 26 : -26);
      y = centreY;
    }
    if (!kicksOff && index === 4) {
      // The other forward waits just outside the centre circle.
      x = centreX + (teamKey === 'home' ? 130 : -130);
      y = centreY;
    }
    // Nobody else may stand inside the centre circle: the midfield anchor sits
    // on the spot, so push anyone too close out to his own half.
    const distCentre = Math.hypot(x - centreX, y - centreY);
    if (distCentre < 110 && !(kicksOff && index === 4)) {
      x = centreX + (teamKey === 'home' ? -130 : 130);
      y = centreY;
    }
    spots.push({ x, y });
  }
  return spots;
}
