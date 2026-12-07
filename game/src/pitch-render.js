(function () {
  'use strict';

  const VP = window.VP;
  const PITCH = VP.PITCH;
  const clamp = VP.math.clamp;

  const COLORS = {
    dusk: '#17263b',
    duskDeep: '#101d30',
    stand: '#24344d',
    pitchLight: '#17604a',
    pitchDark: '#0f513f',
    line: 'rgba(246, 236, 215, 0.92)',
    gold: '#d8b56a',
    goldDeep: '#b98f3e',
    ivory: '#f6ecd7',
    burgundy: '#6d2137',
    ink: '#1d2738',
  };

  function roundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function circle(ctx, x, y, radius, fill) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function hashNumber(value) {
    const x = Math.sin(value * 127.1) * 43758.5453;
    return x - Math.floor(x);
  }

  function drawCrowdBand(ctx, state, x, y, width, height, rows) {
    ctx.fillStyle = COLORS.stand;
    ctx.fillRect(x, y, width, height);
    const palette = ['#e8dcc3', '#c9a24d', '#8fa3b8', '#7d3550', '#d9c7a5', '#5f7f8c'];
    const cols = Math.floor(width / 13);
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const seed = row * 911 + col * 37 + Math.floor(x + y);
        const bounce = Math.sin(state.time * (3 + state.crowdExcitement * 7) + seed) * state.crowdExcitement * 2.4;
        const px = x + 7 + col * 13 + (row % 2) * 5;
        const py = y + 8 + row * ((height - 12) / Math.max(1, rows - 1)) + bounce;
        ctx.globalAlpha = 0.52 + hashNumber(seed) * 0.42;
        circle(ctx, px, py, 2.15, palette[Math.floor(hashNumber(seed + 9) * palette.length)]);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawAdBoards(ctx) {
    const words = ['Aurelia Cup', 'Velvet Pitch', 'Lumen Tea', 'Atelier Sport', 'North Gate', 'Velvet Pitch'];
    const boardWidth = 182;
    for (let side = 0; side < 2; side += 1) {
      const y = side === 0 ? 94 : 652;
      for (let i = 0; i < 6; i += 1) {
        const x = 92 + i * boardWidth;
        ctx.fillStyle = i % 3 === 0 ? '#274b5c' : i % 3 === 1 ? '#5c2438' : '#e8dcc3';
        ctx.fillRect(x, y, boardWidth - 3, 20);
        ctx.fillStyle = i % 3 === 2 ? '#274b5c' : '#f6ecd7';
        ctx.font = '600 14px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(words[i], x + boardWidth / 2 - 2, y + 11);
      }
    }
  }

  function drawStadium(ctx, state) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 720);
    gradient.addColorStop(0, '#1d304d');
    gradient.addColorStop(0.48, COLORS.dusk);
    gradient.addColorStop(1, COLORS.duskDeep);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1280, 720);

    drawCrowdBand(ctx, state, 0, 0, 1280, 92, 6);
    drawCrowdBand(ctx, state, 0, 676, 1280, 44, 3);
    drawCrowdBand(ctx, state, 0, 92, 54, 584, 34);
    drawCrowdBand(ctx, state, 1226, 92, 54, 584, 34);

    for (const [x, y] of [[92, 86], [1188, 86], [92, 664], [1188, 664]]) {
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 250);
      glow.addColorStop(0, 'rgba(255, 238, 190, 0.34)');
      glow.addColorStop(1, 'rgba(255, 238, 190, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 250, y - 250, 500, 500);
      circle(ctx, x, y, 7, '#fff3cf');
      circle(ctx, x, y, 13, 'rgba(216, 181, 106, 0.28)');
    }
    drawAdBoards(ctx);
  }

  function drawPitchSurface(ctx) {
    const width = PITCH.right - PITCH.left;
    const height = PITCH.bottom - PITCH.top;
    const stripeWidth = width / 14;
    for (let i = 0; i < 14; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? COLORS.pitchLight : COLORS.pitchDark;
      ctx.fillRect(PITCH.left + i * stripeWidth, PITCH.top, stripeWidth + 1, height);
    }
    const sheen = ctx.createRadialGradient(640, 350, 80, 640, 383, 760);
    sheen.addColorStop(0, 'rgba(255, 244, 205, 0.13)');
    sheen.addColorStop(0.62, 'rgba(255, 244, 205, 0.02)');
    sheen.addColorStop(1, 'rgba(5, 24, 20, 0.24)');
    ctx.fillStyle = sheen;
    ctx.fillRect(PITCH.left, PITCH.top, width, height);

    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left - 3, PITCH.top - 3, width + 6, height + 6);
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(PITCH.left, PITCH.top, width, height);
  }

  function drawPitchMarkings(ctx) {
    ctx.strokeStyle = COLORS.line;
    ctx.fillStyle = COLORS.line;
    ctx.lineWidth = 2.4;

    ctx.beginPath();
    ctx.moveTo(PITCH.centerX, PITCH.top);
    ctx.lineTo(PITCH.centerX, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 58, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(216, 181, 106, 0.5)';
    ctx.stroke();
    ctx.fillStyle = 'rgba(216, 181, 106, 0.34)';
    ctx.font = 'italic 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', PITCH.centerX, PITCH.centerY + 2);
    circle(ctx, PITCH.centerX, PITCH.centerY, 4, COLORS.line);

    for (const side of [-1, 1]) {
      const goalX = side < 0 ? PITCH.left : PITCH.right;
      const boxX = side < 0 ? goalX : goalX - 154;
      const smallX = side < 0 ? goalX : goalX - 64;
      ctx.strokeStyle = COLORS.line;
      ctx.strokeRect(boxX, PITCH.centerY - 154, 154, 308);
      ctx.strokeRect(smallX, PITCH.centerY - 86, 64, 172);
      const spotX = goalX - side * 108;
      circle(ctx, spotX, PITCH.centerY, 4, COLORS.line);
      ctx.beginPath();
      if (side < 0) ctx.arc(spotX, PITCH.centerY, 62, -0.93, 0.93);
      else ctx.arc(spotX, PITCH.centerY, 62, Math.PI - 0.93, Math.PI + 0.93);
      ctx.stroke();
    }

    for (const [x, y, start, end] of [
      [PITCH.left, PITCH.top, 0, Math.PI / 2],
      [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
      [PITCH.right, PITCH.bottom, Math.PI, Math.PI * 1.5],
      [PITCH.left, PITCH.bottom, Math.PI * 1.5, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(x, y, 18, start, end);
      ctx.stroke();
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (x === PITCH.left ? 13 : -13), y + (y === PITCH.top ? 5 : -5));
      ctx.lineTo(x, y + (y === PITCH.top ? 13 : -13));
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawGoal(ctx, side) {
    const goalX = side < 0 ? PITCH.left : PITCH.right;
    const backX = goalX + side * PITCH.goalDepth;
    const x = Math.min(goalX, backX);
    ctx.fillStyle = 'rgba(246, 236, 215, 0.13)';
    ctx.fillRect(x, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.strokeStyle = 'rgba(246, 236, 215, 0.42)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i += 1) {
      const nx = x + (PITCH.goalDepth / 4) * i;
      ctx.beginPath();
      ctx.moveTo(nx, PITCH.goalTop);
      ctx.lineTo(nx, PITCH.goalBottom);
      ctx.stroke();
    }
    for (let i = 0; i <= 8; i += 1) {
      const ny = PITCH.goalTop + ((PITCH.goalBottom - PITCH.goalTop) / 8) * i;
      ctx.beginPath();
      ctx.moveTo(x, ny);
      ctx.lineTo(x + PITCH.goalDepth, ny);
      ctx.stroke();
    }
    ctx.strokeStyle = COLORS.ivory;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(goalX, PITCH.goalTop);
    ctx.lineTo(goalX, PITCH.goalBottom);
    ctx.stroke();
    circle(ctx, goalX, PITCH.goalTop, 6, COLORS.ivory);
    circle(ctx, goalX, PITCH.goalBottom, 6, COLORS.ivory);
    ctx.strokeStyle = 'rgba(216, 181, 106, 0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
  }

  function drawAimGuide(ctx, state, input) {
    const owner = VP.state.findPlayer(state, state.ball.ownerId);
    if (!owner || owner.team !== 'aurelia' || state.mode !== 'play') return;
    const dx = input.mouse.x - state.ball.x;
    const dy = input.mouse.y - state.ball.y;
    const dist = Math.hypot(dx, dy) || 1;
    const length = clamp(dist, 54, 190);
    ctx.save();
    ctx.strokeStyle = state.charging ? 'rgba(216, 181, 106, 0.95)' : 'rgba(246, 236, 215, 0.55)';
    ctx.lineWidth = state.charging ? 3 : 2;
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    ctx.moveTo(state.ball.x, state.ball.y);
    ctx.lineTo(state.ball.x + (dx / dist) * length, state.ball.y + (dy / dist) * length);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(state.ball.x + (dx / dist) * length, state.ball.y + (dy / dist) * length, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer(ctx, state, player) {
    const team = VP.TEAMS[player.team];
    const isActive = player.id === state.activeId;
    const isReceiver = player.id === state.ball.receiverId;
    const bob = Math.hypot(player.vx, player.vy) > 24 ? Math.sin(state.time * 13 + player.number) * 1.4 : 0;
    const x = player.x;
    const y = player.y + bob;

    ctx.fillStyle = 'rgba(4, 20, 17, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 15, 17, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isActive) {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y + 14, 22, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath();
      ctx.moveTo(x + player.faceX * 25, y + player.faceY * 25);
      ctx.lineTo(x - player.faceY * 7 + player.faceX * 16, y + player.faceX * 7 + player.faceY * 16);
      ctx.lineTo(x + player.faceY * 7 + player.faceX * 16, y - player.faceX * 7 + player.faceY * 16);
      ctx.closePath();
      ctx.fill();
    }
    if (isReceiver) {
      ctx.strokeStyle = 'rgba(246, 236, 215, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(x, y, 23, state.time * 2, state.time * 2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, player.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = player.role === 'keeper' ? team.keeperShirt : team.shirt;
    ctx.fillRect(x - 17, y - 17, 34, 34);
    ctx.fillStyle = team.sash;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.62);
    ctx.fillRect(-20, -4, 40, 8);
    ctx.restore();
    ctx.fillStyle = team.shorts;
    ctx.fillRect(x - 17, y + 7, 34, 12);
    ctx.restore();

    ctx.strokeStyle = 'rgba(20, 28, 40, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, player.radius, 0, Math.PI * 2);
    ctx.stroke();

    const headX = x + player.faceX * 4;
    const headY = y - 5 + player.faceY * 3;
    circle(ctx, headX, headY, 7.2, player.skin);
    ctx.fillStyle = player.hair;
    ctx.beginPath();
    ctx.arc(headX, headY - 1.6, 7.2, Math.PI * 1.02, Math.PI * 1.98);
    ctx.fill();

    ctx.fillStyle = player.team === 'aurelia' ? '#274b5c' : '#f6ecd7';
    ctx.font = '700 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), x, y + 8);

    if (player.role === 'keeper') {
      circle(ctx, x - 15, y + 5, 4.5, COLORS.ivory);
      circle(ctx, x + 15, y + 5, 4.5, COLORS.ivory);
    }
    if (state.charging && state.ball.ownerId === player.id) {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 24, -Math.PI / 2, -Math.PI / 2 + state.charge * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBall(ctx, state) {
    const ball = state.ball;
    for (let i = ball.trail.length - 1; i >= 0; i -= 1) {
      const point = ball.trail[i];
      const alpha = 0.16 * (1 - i / Math.max(1, ball.trail.length));
      circle(ctx, point.x, point.y - point.z * 0.72, Math.max(2, ball.radius - i * 0.42), `rgba(246, 236, 215, ${alpha})`);
    }
    const scale = 1 + ball.z / 92;
    const drawY = ball.y - ball.z * 0.72;
    ctx.fillStyle = 'rgba(4, 20, 17, 0.38)';
    ctx.beginPath();
    ctx.ellipse(ball.x + ball.z * 0.18, ball.y + 8, ball.radius * (1 + ball.z / 130), 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    circle(ctx, ball.x, drawY, ball.radius * scale, COLORS.ivory);
    ctx.save();
    ctx.beginPath();
    ctx.arc(ball.x, drawY, ball.radius * scale, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(ball.x, drawY);
    ctx.rotate(ball.spin);
    ctx.fillStyle = COLORS.burgundy;
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const px = Math.cos(angle) * 4.6 * scale;
      const py = Math.sin(angle) * 4.6 * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.goldDeep;
    for (let i = 0; i < 5; i += 1) {
      const angle = (i * Math.PI * 2) / 5 + 0.35;
      circle(ctx, Math.cos(angle) * 8.4 * scale, Math.sin(angle) * 8.4 * scale, 2.1 * scale, COLORS.goldDeep);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(29, 39, 56, 0.78)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, drawY, ball.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawConfetti(ctx, state) {
    for (const piece of state.confetti) {
      ctx.save();
      ctx.translate(piece.x, piece.y);
      ctx.rotate(piece.rotation);
      ctx.globalAlpha = clamp(piece.life, 0, 1);
      ctx.fillStyle = piece.color;
      ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawScene(ctx, state, input) {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate(Math.sin(state.time * 71) * state.shake, Math.cos(state.time * 83) * state.shake * 0.6);
    }
    drawStadium(ctx, state);
    drawPitchSurface(ctx);
    drawGoal(ctx, -1);
    drawGoal(ctx, 1);
    drawPitchMarkings(ctx);
    drawAimGuide(ctx, state, input);
    const sortedPlayers = [...state.players].sort((a, b) => a.y - b.y);
    for (const player of sortedPlayers) drawPlayer(ctx, state, player);
    drawBall(ctx, state);
    drawConfetti(ctx, state);
    ctx.restore();
  }

  VP.render = { drawScene, roundedRect, COLORS };
})();
