(function () {
  'use strict';

  const VP = window.VP;
  const COLORS = VP.render.COLORS;
  const roundedRect = VP.render.roundedRect;
  const clamp = VP.math.clamp;

  const BUTTONS = {
    mute: { id: 'mute', x: 1136, y: 16, width: 118, height: 38 },
    quick: { id: 'quick', x: 452, y: 356, width: 164, height: 46 },
    classic: { id: 'classic', x: 664, y: 356, width: 164, height: 46 },
    start: { id: 'start', x: 535, y: 424, width: 210, height: 54 },
    resume: { id: 'resume', x: 520, y: 330, width: 240, height: 50 },
    restart: { id: 'restart', x: 520, y: 394, width: 240, height: 50 },
    menuFromPause: { id: 'menu', x: 520, y: 458, width: 240, height: 50 },
    playAgain: { id: 'play-again', x: 452, y: 500, width: 176, height: 52 },
    menuFromFulltime: { id: 'menu', x: 652, y: 500, width: 176, height: 52 },
  };

  function buttonsForMode(state) {
    const buttons = [BUTTONS.mute];
    if (state.mode === 'menu') buttons.push(BUTTONS.quick, BUTTONS.classic, BUTTONS.start);
    if (state.mode === 'pause') buttons.push(BUTTONS.resume, BUTTONS.restart, BUTTONS.menuFromPause);
    if (state.mode === 'fulltime') buttons.push(BUTTONS.playAgain, BUTTONS.menuFromFulltime);
    return buttons;
  }

  function pointInButton(point, button) {
    return point.x >= button.x && point.x <= button.x + button.width &&
      point.y >= button.y && point.y <= button.y + button.height;
  }

  function drawButton(ctx, input, button, label, selected) {
    const hovered = pointInButton(input.mouse, button);
    ctx.save();
    roundedRect(ctx, button.x, button.y, button.width, button.height, 12);
    ctx.fillStyle = selected || hovered ? COLORS.gold : 'rgba(246, 236, 215, 0.94)';
    ctx.fill();
    ctx.strokeStyle = selected || hovered ? '#8a6a2b' : 'rgba(216, 181, 106, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#24344d';
    ctx.font = '600 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, button.x + button.width / 2, button.y + button.height / 2 + 1);
    ctx.restore();
  }

  function drawScoreboard(ctx, state) {
    const x = 356;
    const y = 12;
    const width = 568;
    const height = 76;
    ctx.save();
    ctx.shadowColor = 'rgba(5, 12, 24, 0.42)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    roundedRect(ctx, x, y, width, height, 16);
    ctx.fillStyle = COLORS.ivory;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
    roundedRect(ctx, x + 7, y + 7, width - 14, height - 14, 11);
    ctx.strokeStyle = 'rgba(185, 143, 62, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8a6a2b';
    ctx.font = 'italic 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Aurelia Cup', 640, y + 17);

    ctx.fillStyle = '#274b5c';
    ctx.font = '700 29px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('Aurelia', 548, y + 49);
    ctx.fillStyle = COLORS.burgundy;
    ctx.textAlign = 'left';
    ctx.fillText('Vesper', 732, y + 49);

    ctx.fillStyle = COLORS.ink;
    ctx.font = '700 43px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${state.score.aurelia} – ${state.score.vesper}`, 640, y + 47);

    roundedRect(ctx, 612, y + 64, 56, 25, 12);
    ctx.fillStyle = COLORS.burgundy;
    ctx.fill();
    ctx.fillStyle = COLORS.ivory;
    ctx.font = '700 18px Georgia, serif';
    ctx.fillText(VP.state.formatClock(state), 640, y + 77);

    ctx.restore();
  }

  function drawMeter(ctx, x, y, width, label, value, fill) {
    ctx.save();
    ctx.fillStyle = 'rgba(16, 29, 48, 0.72)';
    roundedRect(ctx, x - 10, y - 22, width + 20, 42, 12);
    ctx.fill();
    ctx.fillStyle = COLORS.ivory;
    ctx.font = '15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - 9);
    roundedRect(ctx, x, y + 2, width, 9, 5);
    ctx.fillStyle = 'rgba(246, 236, 215, 0.24)';
    ctx.fill();
    roundedRect(ctx, x, y + 2, width * clamp(value, 0, 1), 9, 5);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  }

  function drawBottomHud(ctx, state) {
    const active = VP.state.findPlayer(state, state.activeId);
    drawMeter(ctx, 92, 690, 178, 'Stamina', active ? active.stamina / 100 : 1, COLORS.gold);
    if (state.charging) drawMeter(ctx, 316, 690, 150, 'Shot power', state.charge, '#e8dcc3');

    ctx.save();
    ctx.fillStyle = 'rgba(16, 29, 48, 0.72)';
    roundedRect(ctx, 512, 668, 256, 42, 12);
    ctx.fill();
    ctx.fillStyle = COLORS.ivory;
    ctx.font = '15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Rhythm', 528, 689);
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(606 + i * 28, 689, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < state.rhythm ? COLORS.gold : 'rgba(246, 236, 215, 0.24)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(246, 236, 215, 0.55)';
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(16, 29, 48, 0.72)';
    roundedRect(ctx, 800, 668, 388, 42, 12);
    ctx.fill();
    ctx.fillStyle = COLORS.ivory;
    ctx.font = '14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Move WASD · Pass click · Shoot hold · Tackle K · Switch Q', 994, 689);
    ctx.restore();
  }

  function drawBanner(ctx, state) {
    if (!state.banner || state.bannerTimer <= 0) return;
    const alpha = clamp(state.bannerTimer / 0.35, 0, 1);
    const isGoal = state.banner.startsWith('Goal');
    const width = isGoal ? 520 : 430;
    const height = isGoal ? 118 : 92;
    const x = 640 - width / 2;
    const y = isGoal ? 238 : 150;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(5, 12, 24, 0.45)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    roundedRect(ctx, x, y, width, height, 18);
    ctx.fillStyle = COLORS.ivory;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = isGoal ? COLORS.burgundy : '#274b5c';
    ctx.font = isGoal ? '700 48px Georgia, serif' : '700 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner, 640, y + height / 2 - (state.bannerSubtext ? 16 : 0));
    if (state.bannerSubtext) {
      ctx.fillStyle = '#5d6b7d';
      ctx.font = 'italic 19px Georgia, serif';
      ctx.fillText(state.bannerSubtext, 640, y + height / 2 + 30);
    }
    ctx.restore();
  }

  function drawPanel(ctx, x, y, width, height) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 20, 36, 0.58)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 14;
    roundedRect(ctx, x, y, width, height, 24);
    ctx.fillStyle = 'rgba(23, 38, 59, 0.96)';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
    roundedRect(ctx, x + 10, y + 10, width - 20, height - 20, 18);
    ctx.strokeStyle = 'rgba(216, 181, 106, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function drawMenu(ctx, state, input) {
    drawPanel(ctx, 330, 104, 620, 528);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Aurelia Cup final', 640, 148);
    ctx.fillStyle = COLORS.ivory;
    ctx.font = '700 62px Georgia, serif';
    ctx.fillText('Velvet Pitch', 640, 202);
    ctx.fillStyle = '#d9c7a5';
    ctx.font = '20px Georgia, serif';
    ctx.fillText('Aurelia in ivory and gold, Vesper in burgundy,', 640, 252);
    ctx.fillText('one elegant match under the floodlights.', 640, 280);

    ctx.fillStyle = COLORS.ivory;
    ctx.font = '600 21px Georgia, serif';
    ctx.fillText('Pass to build rhythm. Press to win it back.', 640, 322);
    drawButton(ctx, input, BUTTONS.quick, 'Quick · 45 sec', state.duration <= 45);
    drawButton(ctx, input, BUTTONS.classic, 'Classic · 2 min', state.duration > 45);
    drawButton(ctx, input, BUTTONS.start, 'Kick off', false);

    ctx.fillStyle = '#cbd6e2';
    ctx.font = '17px Georgia, serif';
    ctx.textAlign = 'left';
    const leftLines = ['Move — WASD or arrows', 'Sprint — Shift, watch stamina', 'Pass — click or Space'];
    const rightLines = ['Shoot — hold and release', 'Tackle or press — K', 'Switch — Q or Tab · Pause — P'];
    leftLines.forEach((line, index) => ctx.fillText(line, 398, 522 + index * 30));
    rightLines.forEach((line, index) => ctx.fillText(line, 682, 522 + index * 30));
    ctx.restore();
  }

  function drawPause(ctx, state, input) {
    drawPanel(ctx, 440, 196, 400, 340);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.ivory;
    ctx.font = '700 44px Georgia, serif';
    ctx.fillText('Paused', 640, 258);
    ctx.fillStyle = '#d9c7a5';
    ctx.font = 'italic 19px Georgia, serif';
    ctx.fillText(`Aurelia ${state.score.aurelia} – ${state.score.vesper} Vesper · ${VP.state.formatClock(state)}`, 640, 298);
    drawButton(ctx, input, BUTTONS.resume, 'Resume', false);
    drawButton(ctx, input, BUTTONS.restart, 'Restart match', false);
    drawButton(ctx, input, BUTTONS.menuFromPause, 'Back to menu', false);
    ctx.restore();
  }

  function drawFulltime(ctx, state, input) {
    drawPanel(ctx, 356, 126, 568, 452);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Full time', 640, 168);
    ctx.fillStyle = COLORS.ivory;
    const result = VP.state.resultText(state);
    ctx.font = result.length > 24 ? '700 35px Georgia, serif' : '700 42px Georgia, serif';
    ctx.fillText(result, 640, 216);
    ctx.font = '700 72px Georgia, serif';
    ctx.fillText(`${state.score.aurelia} – ${state.score.vesper}`, 640, 292);
    ctx.fillStyle = '#d9c7a5';
    ctx.font = '21px Georgia, serif';
    ctx.fillText('Aurelia · Vesper', 640, 340);

    const aurelia = state.stats.aurelia;
    const vesper = state.stats.vesper;
    ctx.fillStyle = '#cbd6e2';
    ctx.font = '18px Georgia, serif';
    ctx.fillText(`Shots ${aurelia.shots} – ${vesper.shots} · Passes ${aurelia.passes} – ${vesper.passes} · Tackles ${aurelia.tackles} – ${vesper.tackles}`, 640, 386);
    const goalLabels = state.goals.map((goal) => `${VP.TEAMS[goal.team].name} ${goal.minute}'`);
    ctx.font = 'italic 17px Georgia, serif';
    if (!goalLabels.length) {
      ctx.fillText('No goals, but the crowd stayed to the end.', 640, 424);
    } else if (goalLabels.length <= 5) {
      ctx.fillText(goalLabels.join(' · '), 640, 424);
    } else {
      const splitAt = Math.ceil(goalLabels.length / 2);
      ctx.fillText(goalLabels.slice(0, splitAt).join(' · '), 640, 414);
      ctx.fillText(goalLabels.slice(splitAt).join(' · '), 640, 440);
    }
    ctx.fillStyle = COLORS.ivory;
    ctx.font = '18px Georgia, serif';
    ctx.fillText('The clock reached ninety minutes.', 640, 466);
    drawButton(ctx, input, BUTTONS.playAgain, 'Play again', false);
    drawButton(ctx, input, BUTTONS.menuFromFulltime, 'Menu', false);
    ctx.restore();
  }

  function drawHud(ctx, state, input, audio) {
    drawScoreboard(ctx, state);
    drawButton(ctx, input, BUTTONS.mute, audio.isMuted() ? 'Sound off' : 'Sound on', false);
    if (state.mode !== 'menu') drawBottomHud(ctx, state);
    drawBanner(ctx, state);
    if (state.mode === 'menu') drawMenu(ctx, state, input);
    if (state.mode === 'pause') drawPause(ctx, state, input);
    if (state.mode === 'fulltime') drawFulltime(ctx, state, input);
  }

  VP.hud = { drawHud, buttonsForMode, pointInButton, BUTTONS };
})();
