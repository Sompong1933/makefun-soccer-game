// Everything the eye sees: the night pitch under floodlights, the two teams,
// the ball with its shadow and spin, the scoreboard, and the title, pause,
// goal and full-time screens. Drawing only — it never changes the world.
// Confetti and screen shake live here too: they are pure spectacle, driven by
// frame time, so they never touch the seeded match.

import { FIELD, FONT, GOAL, PALETTE, PITCH, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const GOAL_CY = PITCH.y + PITCH.height / 2;
const GOAL_TOP = GOAL_CY - GOAL.halfHeight;
const GOAL_BOTTOM = GOAL_CY + GOAL.halfHeight;

/** A lantern: a glowing paper lamp strung above the street pitch. */
function drawLantern(ctx, x, y, radius, glow) {
  const gradient = ctx.createRadialGradient(x, y, 4, x, y, radius);
  gradient.addColorStop(0, 'rgba(255, 214, 130, 0.9)');
  gradient.addColorStop(0.35, 'rgba(245, 166, 35, 0.35)');
  gradient.addColorStop(1, 'rgba(245, 166, 35, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.ellipse(x, y, 9, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b45309';
  ctx.fillRect(x - 9, y - 15, 18, 4);
  ctx.fillRect(x - 9, y + 11, 18, 4);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  let shakeUntil = 0;
  let now = 0;

  /** Burst of confetti from the scoring goal; call it when a goal lands. */
  function celebrate(team) {
    const gx = team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
    const colours = team === 'home' ? ['#f5a623', '#ffd682', '#fff7e0'] : ['#14b8a6', '#5eead4', '#ccfbf1'];
    for (let i = 0; i < 160; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 420;
      particles.push({
        x: gx,
        y: GOAL_CY + (Math.random() - 0.5) * 130,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 160,
        life: 1.4 + Math.random() * 0.8,
        age: 0,
        size: 3 + Math.random() * 5,
        colour: colours[i % colours.length],
        spin: Math.random() * Math.PI,
      });
    }
    shakeUntil = now + 0.45;
  }

  function drawNight() {
    const sky = ctx.createLinearGradient(0, 0, 0, 220);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, 220);
    // Rooftops and windows of the street around the pitch.
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 150, FIELD.width, 70);
    for (let x = 30; x < FIELD.width; x += 74) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(245,166,35,0.5)' : 'rgba(148,163,184,0.25)';
      ctx.fillRect(x, 168, 26, 30);
    }
    // Strings of lanterns over the pitch.
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.quadraticCurveTo(FIELD.width / 2, 78, FIELD.width, 44);
    ctx.stroke();
    for (let i = 0; i < 9; i += 1) {
      const x = 90 + i * 140;
      const y = 44 + Math.sin((i / 8) * Math.PI) * 26;
      drawLantern(ctx, x, y, 60, 0);
    }
    // Floodlight cones.
    for (const x of [180, 1100]) {
      const cone = ctx.createLinearGradient(x, 60, x, PITCH.y + PITCH.height);
      cone.addColorStop(0, 'rgba(255, 244, 200, 0.16)');
      cone.addColorStop(1, 'rgba(255, 244, 200, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(x - 14, 60);
      ctx.lineTo(x + 14, 60);
      ctx.lineTo(x + 260, PITCH.y + PITCH.height);
      ctx.lineTo(x - 260, PITCH.y + PITCH.height);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawPitch() {
    // Mown stripes.
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / 10, PITCH.y, PITCH.width / 10, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.pitchEdge;
    ctx.lineWidth = 4;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);

    ctx.strokeStyle = PALETTE.pitchLine;
    ctx.lineWidth = 3;
    // Boundary.
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, GOAL_CY, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.pitchLine;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, GOAL_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Boxes, six-yard boxes, penalty spots and arcs, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const gx = left ? PITCH.x : PITCH.x + PITCH.width;
      const dir = left ? 1 : -1;
      ctx.strokeRect(left ? gx : gx - 150, GOAL_CY - 130, 150, 260);
      ctx.strokeRect(left ? gx : gx - 62, GOAL_CY - 80, 62, 160);
      ctx.beginPath();
      ctx.arc(gx + dir * 104, GOAL_CY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(gx + dir * 104, GOAL_CY, 62, left ? -Math.PI / 3 : Math.PI - Math.PI / 3, left ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
      // Corner arcs.
      for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
        ctx.beginPath();
        ctx.arc(gx, cy, 16, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawGoal(side) {
    const left = side === 'left';
    const gx = left ? PITCH.x : PITCH.x + PITCH.width;
    const dir = left ? -1 : 1;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(left ? gx - GOAL.depth : gx, GOAL_TOP, GOAL.depth, GOAL_BOTTOM - GOAL_TOP);
    ctx.strokeStyle = PALETTE.goalNet;
    ctx.lineWidth = 1;
    for (let y = GOAL_TOP; y <= GOAL_BOTTOM; y += 12) {
      ctx.beginPath();
      ctx.moveTo(left ? gx - GOAL.depth : gx, y);
      ctx.lineTo(left ? gx : gx + GOAL.depth, y);
      ctx.stroke();
    }
    for (let x = 0; x <= GOAL.depth; x += 12) {
      ctx.beginPath();
      ctx.moveTo(left ? gx - x : gx + x, GOAL_TOP);
      ctx.lineTo(left ? gx - x : gx + x, GOAL_BOTTOM);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = PALETTE.goalPost;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, GOAL_TOP);
    ctx.lineTo(gx + dir * GOAL.depth, GOAL_TOP);
    ctx.lineTo(gx + dir * GOAL.depth, GOAL_BOTTOM);
    ctx.lineTo(gx, GOAL_BOTTOM);
    ctx.stroke();
  }

  function drawPlayer(player, isControlled) {
    const team = player.team === 'home' ? TEAMS.home : TEAMS.away;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 13, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled ring.
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - 30);
      ctx.lineTo(player.x - 6, player.y - 20);
      ctx.lineTo(player.x + 6, player.y - 20);
      ctx.closePath();
      ctx.fill();
    }
    // Body: shirt circle, head, number.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.shirtDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = player.skin;
    ctx.beginPath();
    ctx.arc(player.x + Math.cos(player.facing) * 4, player.y + Math.sin(player.facing) * 4 - 3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 1);
    if (player.role === 'GK') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = 'bold 9px ' + FONT;
      ctx.fillText('GK', player.x, player.y - 22);
    }
  }

  function drawBall(ball) {
    const lift = ball.z;
    // Shadow shrinks and fades as the ball rises.
    const shadowScale = Math.max(0.4, 1 - lift / 120);
    ctx.fillStyle = `rgba(0,0,0,${0.4 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 10, 10 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const bx = ball.x;
    const by = ball.y - lift;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(bx, by, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, 9, 0, Math.PI * 2);
    ctx.stroke();
    // Spinning panels, so the ball reads at speed.
    ctx.fillStyle = PALETTE.ballPanel;
    for (let i = 0; i < 3; i += 1) {
      const angle = ball.spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(angle) * 5, by + Math.sin(angle) * 5, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawScoreboard(state) {
    const cx = FIELD.width / 2;
    const minutes = Math.floor(state.clock / 60);
    const seconds = Math.floor(state.clock % 60);
    const clock = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    ctx.font = 'bold 26px ' + FONT;
    const scoreText = `${TEAMS.home.short} ${state.score.home} — ${state.score.away} ${TEAMS.away.short}`;
    const scoreWidth = ctx.measureText(scoreText).width;
    const clockWidth = ctx.measureText(clock).width;
    const width = Math.max(scoreWidth, clockWidth) + 56;
    ctx.fillStyle = PALETTE.panel;
    roundRect(cx - width / 2, 12, width, 64, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(cx - width / 2, 12, width, 64, 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scoreText, cx, 34);
    ctx.fillStyle = PALETTE.amber;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText(clock, cx, 60);
    // Team colour chips.
    ctx.fillStyle = TEAMS.home.shirt;
    ctx.beginPath();
    ctx.arc(cx - width / 2 + 16, 34, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = TEAMS.away.shirt;
    ctx.beginPath();
    ctx.arc(cx + width / 2 - 16, 34, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStamina(state) {
    const controlled = state.home.find((p) => p.id === state.controlledId);
    if (!controlled) return;
    const x = 24;
    const y = FIELD.height - 46;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, 220, 30, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 12px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`STAMINA  ${controlled.name} (${controlled.role})`, x + 10, y + 15);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(x + 150, y + 10, 58, 10, 5);
    ctx.fill();
    ctx.fillStyle = controlled.stamina > 30 ? '#4ade80' : '#f87171';
    const w = (controlled.stamina / 100) * 58;
    if (w > 0) {
      roundRect(x + 150, y + 10, w, 10, 5);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · X pass · C shoot · Shift sprint · P pause · N mute', FIELD.width - 24, FIELD.height - 30);
  }

  function panel(width, height) {
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(x, y, width, height, 16);
    ctx.stroke();
    return { x, y };
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(6, 8, 20, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const { y } = panel(680, 430);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.amber;
    ctx.font = 'bold 76px ' + FONT;
    ctx.fillText('LANTERN CUP', FIELD.width / 2, y + 82);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '22px ' + FONT;
    ctx.fillText('5-a-side street soccer under the lanterns', FIELD.width / 2, y + 140);
    ctx.fillStyle = TEAMS.home.shirt;
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText('Lantern FC', FIELD.width / 2 - 150, y + 196);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('vs', FIELD.width / 2, y + 196);
    ctx.fillStyle = TEAMS.away.shirt;
    ctx.fillText('Harbour United', FIELD.width / 2 + 150, y + 196);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '17px ' + FONT;
    const lines = [
      'Move  WASD / arrows      Pass  X or click a teammate',
      'Shoot  C or Space      Sprint  Shift (drains stamina)',
      'Pause  P      Mute  N      Restart  R',
      'First to the final whistle after 3 minutes wins.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, y + 248 + i * 28));
    const pulse = 0.6 + 0.4 * Math.sin(now * 4);
    ctx.fillStyle = `rgba(245,166,35,${pulse})`;
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillText('Press Enter or click to kick off', FIELD.width / 2, y + 388);
  }

  function drawCountdown(state) {
    const remaining = Math.ceil(state.phaseTimer);
    const label = remaining > 0 ? String(remaining) : 'GO!';
    ctx.fillStyle = 'rgba(6, 8, 20, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 110px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, FIELD.width / 2, FIELD.height / 2 - 40);
    ctx.font = '24px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`${TEAMS.home.name} kick off`, FIELD.width / 2, FIELD.height / 2 + 60);
  }

  function drawGoalBanner(state) {
    const team = state.goalTeam === 'home' ? TEAMS.home : TEAMS.away;
    const scorer = state.goalScorer ? state.goalScorer.name : '';
    ctx.fillStyle = 'rgba(6, 8, 20, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = team.shirt;
    ctx.font = 'bold 120px ' + FONT;
    ctx.fillText('GOAL!', FIELD.width / 2, FIELD.height / 2 - 50);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 30px ' + FONT;
    ctx.fillText(`${team.name}  ${state.score.home} — ${state.score.away}`, FIELD.width / 2, FIELD.height / 2 + 40);
    if (scorer) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '22px ' + FONT;
      ctx.fillText(`Scored by ${scorer}`, FIELD.width / 2, FIELD.height / 2 + 82);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6, 8, 20, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const { y } = panel(420, 200);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 44px ' + FONT;
    ctx.fillText('Paused', FIELD.width / 2, y + 70);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px ' + FONT;
    ctx.fillText('P or Enter to resume · R to restart', FIELD.width / 2, y + 130);
  }

  function drawFullTime(state) {
    ctx.fillStyle = 'rgba(6, 8, 20, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const { y } = panel(640, 460);
    const homeWon = state.score.home > state.score.away;
    const draw = state.score.home === state.score.away;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.amber;
    ctx.font = 'bold 58px ' + FONT;
    ctx.fillText('FULL TIME', FIELD.width / 2, y + 66);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 34px ' + FONT;
    ctx.fillText(`${TEAMS.home.name} ${state.score.home} — ${state.score.away} ${TEAMS.away.name}`, FIELD.width / 2, y + 132);
    ctx.fillStyle = draw ? PALETTE.muted : (homeWon ? TEAMS.home.shirt : TEAMS.away.shirt);
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText(
      draw ? 'Honours shared under the lanterns.' : `${homeWon ? TEAMS.home.name : TEAMS.away.name} take the Lantern Cup!`,
      FIELD.width / 2, y + 178,
    );
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 18px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('Scorers', FIELD.width / 2 - 260, y + 226);
    ctx.font = '17px ' + FONT;
    if (state.scorers.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('No goals — a goalless night.', FIELD.width / 2 - 260, y + 258);
    }
    state.scorers.slice(0, 8).forEach((goal, i) => {
      const team = goal.team === 'home' ? TEAMS.home : TEAMS.away;
      ctx.fillStyle = team.shirt;
      ctx.fillText('●', FIELD.width / 2 - 260, y + 258 + i * 26);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(`${goal.name} (${team.short})`, FIELD.width / 2 - 238, y + 258 + i * 26);
      ctx.fillStyle = PALETTE.muted;
      ctx.textAlign = 'right';
      ctx.fillText(goal.minute, FIELD.width / 2 + 260, y + 258 + i * 26);
      ctx.textAlign = 'left';
    });
    const pulse = 0.6 + 0.4 * Math.sin(now * 4);
    ctx.fillStyle = `rgba(245,166,35,${pulse})`;
    ctx.font = 'bold 20px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('Press R or Enter to play again', FIELD.width / 2, y + 420);
  }

  function roundRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
  }

  /** Paint one frame. `screen` is one of the SCREEN_* constants. */
  function draw(state, screen, time) {
    now = time;
    ctx.save();
    if (now < shakeUntil) {
      ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
    }
    ctx.clearRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
    drawNight();
    drawPitch();
    drawGoal('left');
    drawGoal('right');
    // Players sorted by y so nearer ones draw over further ones.
    const players = [...state.home, ...state.away].sort((a, b) => a.y - b.y);
    for (const player of players) drawPlayer(player, screen === SCREEN_PLAY && player.id === state.controlledId);
    drawBall(state.ball);
    // Confetti.
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.age += 1 / 60;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx / 60;
      p.y += p.vy / 60;
      p.vy += 320 / 60;
      p.spin += 0.1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.fillStyle = p.colour;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    }
    ctx.restore();

    drawScoreboard(state);
    if (screen === SCREEN_PLAY) drawStamina(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (state.phase === 'countdown' && screen === SCREEN_PLAY) drawCountdown(state);
    else if (state.phase === 'goal') drawGoalBanner(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawFullTime(state);
    if (state.phase === 'resume' && screen === SCREEN_PLAY) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 22px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Kick-in', FIELD.width / 2, PITCH.y - 34);
    }
  }

  return { draw, celebrate };
}
