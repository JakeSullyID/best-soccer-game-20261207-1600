(function () {
  'use strict';

  const VP = window.VP;
  const PITCH = VP.PITCH;
  const clamp = VP.math.clamp;
  const distance = VP.math.distance;

  const canvas = document.getElementById('velvet-pitch');
  const ctx = canvas.getContext('2d');
  const statusLine = document.getElementById('match-status');
  const input = VP.input.createInput(canvas);
  const audio = VP.audio.createCrowdAudio();

  let state = VP.state.createMatch(120);
  let lastFrame = performance.now();
  let mouseAction = null;
  let jWasDown = false;
  let suppressMouseUntilRelease = false;
  let keeperHoldTimer = 0;
  let pendingRestartAction = null;
  let overtimeTimer = 0;

  function setBanner(text, subtext, seconds) {
    state.banner = text;
    state.bannerSubtext = subtext || '';
    state.bannerTimer = seconds || 1.4;
  }

  function updateStatusLine() {
    const score = `Aurelia ${state.score.aurelia} – ${state.score.vesper} Vesper`;
    const clock = VP.state.formatClock(state);
    if (state.mode === 'fulltime') {
      document.title = `Full time — ${score} · Velvet Pitch`;
      statusLine.textContent = `Full time. ${score}. ${VP.state.resultText(state)}.`;
    } else if (state.mode === 'menu') {
      document.title = 'Velvet Pitch — Aurelia Cup';
      statusLine.textContent = 'Velvet Pitch. Aurelia against Vesper. Choose a match length and kick off.';
    } else {
      document.title = `${score} · ${clock} · Velvet Pitch`;
      statusLine.textContent = `${score}, ${clock}.`;
    }
  }

  function startMatch(durationSeconds) {
    const duration = durationSeconds || state.duration;
    state = VP.state.createMatch(duration);
    state.mode = 'kickoff';
    state.restartTimer = 0.95;
    keeperHoldTimer = 0;
    pendingRestartAction = null;
    overtimeTimer = 0;
    setBanner('Kickoff', 'Aurelia to begin under the floodlights', 0.95);
    audio.ensureAudio();
    audio.whistle(1);
    updateStatusLine();
  }

  function goToMenu() {
    const duration = state.duration;
    state = VP.state.createMatch(duration);
    state.mode = 'menu';
    pendingRestartAction = null;
    updateStatusLine();
  }

  function finishMatch() {
    state.mode = 'fulltime';
    state.elapsed = state.duration;
    state.banner = '';
    state.bannerTimer = 0;
    state.charging = false;
    state.charge = 0;
    audio.whistle(3);
    if (state.score.aurelia >= state.score.vesper) audio.cheer(state.score.aurelia > state.score.vesper);
    state.crowdExcitement = Math.max(state.crowdExcitement, 0.72);
    updateStatusLine();
  }

  function activePlayer() {
    return VP.state.findPlayer(state, state.activeId);
  }

  function ballOwner() {
    return VP.state.findPlayer(state, state.ball.ownerId);
  }

  function spawnConfetti(teamId) {
    const colors = teamId === 'aurelia'
      ? ['#d8b56a', '#f6ecd7', '#2e6f73', '#e8dcc3']
      : ['#6d2137', '#e8dcc3', '#d8b56a', '#4b3a63'];
    for (let i = 0; i < 150; i += 1) {
      const fromGoal = i < 95;
      state.confetti.push({
        x: fromGoal ? state.ball.x + (state.random() - 0.5) * 180 : 640 + (state.random() - 0.5) * 720,
        y: fromGoal ? state.ball.y - 70 - state.random() * 120 : 120 + state.random() * 90,
        vx: (state.random() - 0.5) * 190,
        vy: -40 - state.random() * 150,
        size: 5 + state.random() * 8,
        rotation: state.random() * Math.PI,
        spin: (state.random() - 0.5) * 9,
        life: 1.6 + state.random() * 1.3,
        color: colors[Math.floor(state.random() * colors.length)],
      });
    }
  }

  function updateConfetti(dt) {
    for (const piece of state.confetti) {
      piece.life -= dt * 0.55;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.vy += 260 * dt;
      piece.vx *= Math.pow(0.985, dt * 60);
      piece.rotation += piece.spin * dt;
    }
    state.confetti = state.confetti.filter((piece) => piece.life > 0 && piece.y < 735);
  }

  function executePass(passer, aimPoint) {
    const target = VP.ai.choosePassTarget(state, passer, aimPoint);
    if (!target) return false;
    const dist = distance(passer, target);
    const lead = clamp(dist / 620, 0.08, 0.42);
    const targetX = target.x + target.vx * lead + VP.TEAMS[passer.team].attackDirection * 18;
    const targetY = target.y + target.vy * lead;
    const angle = Math.atan2(targetY - passer.y, targetX - passer.x);
    const speed = clamp(405 + dist * 0.58, 440, 660);
    VP.ball.kickBall(state, passer, angle, speed, 8, 'pass');
    state.ball.receiverId = target.id;
    passer.cooldown = 0.35;
    if (passer.team === 'aurelia') state.activeId = target.id;
    audio.kick(0.28);
    return true;
  }

  function executeShot(shooter, aimPoint, charge) {
    const rhythmBonus = shooter.team === 'aurelia' ? state.rhythm : 0;
    const spread = (state.random() - 0.5) * 0.075 * (1 - charge * 0.35) * (1 - rhythmBonus * 0.07) * (shooter.team === 'vesper' ? 1.85 : 1);
    const angle = Math.atan2(aimPoint.y - shooter.y, aimPoint.x - shooter.x) + spread;
    const speed = 515 + charge * 455 + rhythmBonus * 13;
    const lift = 32 + charge * 58;
    VP.ball.kickBall(state, shooter, angle, speed, lift, 'shot');
    state.stats[shooter.team].shots += 1;
    shooter.cooldown = 0.5;
    state.crowdExcitement = Math.max(state.crowdExcitement, 0.58 + charge * 0.3);
    if (charge > 0.78) state.shake = Math.max(state.shake, 2.2);
    audio.kick(0.45 + charge * 0.55);
    if (shooter.team === 'aurelia') {
      state.passStreak = 0;
    }
  }

  function switchActivePlayer() {
    const owner = ballOwner();
    if (owner && owner.team === 'aurelia' && owner.role !== 'keeper') {
      state.activeId = owner.id;
      return;
    }
    const candidates = VP.ai.nearestPlayers(state, 'aurelia', state.ball, null);
    if (!candidates.length) return;
    const currentIndex = candidates.findIndex((player) => player.id === state.activeId);
    const next = candidates[(currentIndex + 1) % Math.min(candidates.length, 4)] || candidates[0];
    state.activeId = next.id;
    audio.uiClick();
  }

  function executeTackleOrPress() {
    const active = activePlayer();
    const owner = ballOwner();
    if (!active || active.cooldown > 0) return;
    active.cooldown = 0.55;
    active.lungeTimer = 0.22;
    active.stamina = clamp(active.stamina - 7, 0, 100);
    const dx = state.ball.x - active.x;
    const dy = state.ball.y - active.y;
    const dist = Math.hypot(dx, dy) || 1;
    active.faceX = dx / dist;
    active.faceY = dy / dist;
    active.vx += (dx / dist) * 260;
    active.vy += (dy / dist) * 260;

    if (owner && owner.team === 'aurelia') {
      active.vx += active.faceX * 130;
      active.vy += active.faceY * 130;
      return;
    }
    if (owner && owner.team === 'vesper' && dist < 58) {
      state.ball.ownerId = active.id;
      state.ball.receiverId = null;
      state.ball.passTeam = null;
      state.ball.shotTeam = null;
      state.ball.lastTouchTeam = 'aurelia';
      state.stats.aurelia.tackles += 1;
      state.rhythm = clamp(state.rhythm + 1, 0, 5);
      state.crowdExcitement = Math.max(state.crowdExcitement, 0.66);
      owner.cooldown = 0.65;
      audio.kick(0.35);
      setBanner('Won back', 'Aurelia press pays off', 0.85);
    } else if (owner && owner.team === 'vesper' && dist < 82) {
      const angle = Math.atan2(dy, dx) + (state.random() - 0.5) * 0.8;
      VP.ball.kickBall(state, active, angle, 330, 5, 'tackle');
      state.ball.lastTouchTeam = 'aurelia';
      state.stats.aurelia.tackles += 1;
      audio.kick(0.4);
    }
  }

  function gainPossession(player, wasPass) {
    const ball = state.ball;
    const previousPassTeam = ball.passTeam;
    ball.ownerId = player.id;
    ball.receiverId = null;
    ball.passTeam = null;
    ball.shotTeam = null;
    ball.vx = player.vx;
    ball.vy = player.vy;
    ball.vz = 0;
    ball.z = 0;
    ball.lastTouchTeam = player.team;
    player.cooldown = Math.max(player.cooldown, 0.22);
    if (player.role === 'keeper') keeperHoldTimer = 0.78;
    if (player.team === 'aurelia' && player.role !== 'keeper') state.activeId = player.id;
    if (wasPass && previousPassTeam === player.team) {
      state.stats[player.team].passes += 1;
      if (player.team === 'aurelia') {
        state.passStreak += 1;
        state.rhythm = clamp(state.rhythm + 1, 0, 5);
        activePlayer().stamina = clamp(activePlayer().stamina + 4, 0, 100);
      }
    } else if (previousPassTeam && previousPassTeam !== player.team && player.team === 'vesper') {
      state.rhythm = 0;
      state.passStreak = 0;
    }
    if (player.team === 'vesper') player.aiTimer = Math.max(player.aiTimer || 0, 0.48);
  }

  function deflectSave(keeper) {
    const ball = state.ball;
    const direction = VP.TEAMS[keeper.team].attackDirection;
    const angle = Math.atan2(ball.y - PITCH.centerY, direction * 180) + (state.random() - 0.5) * 0.7;
    ball.ownerId = null;
    ball.receiverId = null;
    ball.passTeam = null;
    ball.shotTeam = null;
    ball.lastTouchTeam = keeper.team;
    ball.vx = Math.cos(angle) * 390;
    ball.vy = Math.sin(angle) * 390;
    ball.vz = 28;
    ball.gainCooldown = 0.18;
    keeper.diveTimer = Math.max(keeper.diveTimer, 0.34);
    setBanner('Saved', `${VP.TEAMS[keeper.team].name} keeper turns it away`, 0.95);
    state.crowdExcitement = Math.max(state.crowdExcitement, 0.78);
    audio.cheer(false);
  }

  function updateLoosePossession() {
    const ball = state.ball;
    if (ball.ownerId || ball.z > 54) return;
    const speed = VP.ball.ballSpeed(ball);
    const receiver = VP.state.findPlayer(state, ball.receiverId);

    for (const keeper of state.players.filter((player) => player.role === 'keeper')) {
      const shotAgainstKeeper = ball.shotTeam && ball.shotTeam !== keeper.team;
      const reach = keeper.team === 'aurelia'
        ? (keeper.diveTimer > 0 ? 58 : 46)
        : (keeper.diveTimer > 0 ? 46 : 36);
      if (shotAgainstKeeper && distance(keeper, ball) < reach && ball.z < 52) {
        if (speed > 860 && state.random() < 0.42) deflectSave(keeper);
        else {
          gainPossession(keeper, false);
          setBanner('Held', `${VP.TEAMS[keeper.team].name} keeper gathers it`, 0.85);
          state.crowdExcitement = Math.max(state.crowdExcitement, 0.7);
          audio.cheer(false);
        }
        return;
      }
    }

    if (ball.gainCooldown > 0) return;
    if (receiver && distance(receiver, ball) < 36) {
      gainPossession(receiver, true);
      return;
    }

    const candidates = state.players
      .filter((player) => player.role !== 'keeper')
      .sort((a, b) => distance(a, ball) - distance(b, ball));
    for (const player of candidates) {
      const reach = player.radius + ball.radius + 6;
      if (distance(player, ball) > reach) continue;
      const isReceiver = receiver && player.id === receiver.id;
      const canControl = isReceiver || speed < 690 || (speed < 790 && state.random() < 0.34);
      if (!canControl) continue;
      gainPossession(player, Boolean(ball.passTeam));
      return;
    }
  }

  function triggerKeeperDives() {
    const ball = state.ball;
    if (!ball.shotTeam || ball.ownerId) return;
    const defendingTeam = ball.shotTeam === 'aurelia' ? 'vesper' : 'aurelia';
    const keeper = VP.state.teamPlayers(state, defendingTeam).find((player) => player.role === 'keeper');
    const goalX = defendingTeam === 'aurelia' ? PITCH.left : PITCH.right;
    const headingToGoal = defendingTeam === 'aurelia' ? ball.vx < -160 : ball.vx > 160;
    if (!keeper || !headingToGoal || Math.abs(ball.x - goalX) > 330 || keeper.diveTimer > 0) return;
    const timeToGoal = Math.abs((goalX - ball.x) / (ball.vx || 1));
    const predictedY = ball.y + ball.vy * timeToGoal;
    if (Math.abs(predictedY - keeper.y) > 20) {
      keeper.diveDirection = predictedY > keeper.y ? 1 : -1;
      keeper.diveTimer = 0.44;
    }
  }

  function setupRestart(event) {
    state.mode = 'restart';
    state.restartTimer = 1.18;
    state.charge = 0;
    state.charging = false;
    pendingRestartAction = null;
    const teamName = VP.TEAMS[event.team].name;
    let owner = null;

    if (event.type === 'throw-in') {
      const spot = { x: event.x, y: event.y };
      owner = VP.ai.nearestPlayers(state, event.team, spot, null)[0];
      owner.x = clamp(event.x, PITCH.left + 28, PITCH.right - 28);
      owner.y = event.y < PITCH.centerY ? PITCH.top + 18 : PITCH.bottom - 18;
      setBanner('Throw-in', `${teamName} ball`, 1.18);
      state.lastRestart = 'throw-in';
    } else if (event.type === 'corner') {
      const cornerX = event.side === 'right' ? PITCH.right - 24 : PITCH.left + 24;
      const cornerY = event.y < PITCH.centerY ? PITCH.top + 24 : PITCH.bottom - 24;
      owner = VP.state.teamPlayers(state, event.team)
        .filter((player) => player.role === 'midfielder' || player.role === 'striker')
        .sort((a, b) => distance(a, { x: cornerX, y: cornerY }) - distance(b, { x: cornerX, y: cornerY }))[0];
      owner.x = cornerX;
      owner.y = cornerY;
      setBanner('Corner', `${teamName} swing it into the box`, 1.18);
      state.lastRestart = 'corner';
      pendingRestartAction = { type: 'corner', team: event.team, side: event.side };
    } else {
      owner = VP.state.teamPlayers(state, event.team).find((player) => player.role === 'keeper');
      owner.x = event.team === 'aurelia' ? PITCH.left + 58 : PITCH.right - 58;
      owner.y = PITCH.centerY;
      keeperHoldTimer = 0.9;
      setBanner(event.overBar ? 'Over the bar' : 'Goal kick', `${teamName} restart from the keeper`, 1.18);
      state.lastRestart = 'goal-kick';
    }

    state.ball = {
      ...state.ball,
      x: owner.x,
      y: owner.y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      ownerId: owner.id,
      receiverId: null,
      passTeam: null,
      shotTeam: null,
      lastTouchTeam: event.team,
      trail: [],
      gainCooldown: 0,
    };
    if (event.team === 'aurelia' && owner.role !== 'keeper') state.activeId = owner.id;
    if (event.team === 'vesper') {
      state.rhythm = 0;
      state.passStreak = 0;
      owner.aiTimer = 0.7;
    }
    audio.whistle(1);
    updateStatusLine();
  }

  function handleBallEvent(event) {
    if (!event) return;
    if (event.type !== 'goal') {
      setupRestart(event);
      return;
    }
    VP.state.recordGoal(state, event.team);
    state.mode = 'goal';
    state.goalTimer = 2.75;
    state.ball.ownerId = null;
    state.ball.receiverId = null;
    state.ball.passTeam = null;
    state.ball.shotTeam = null;
    state.crowdExcitement = 1;
    state.shake = Math.max(state.shake, 3.2);
    setBanner(`Goal — ${VP.TEAMS[event.team].name}`, `Aurelia ${state.score.aurelia} – ${state.score.vesper} Vesper · ${VP.state.formatClock(state)}`, 2.75);
    spawnConfetti(event.team);
    audio.cheer(true);
    audio.whistle(1);
    if (event.team === 'vesper') {
      state.rhythm = 0;
      state.passStreak = 0;
    }
    updateStatusLine();
  }

  function updateActivePlayer(dt) {
    const active = activePlayer();
    if (!active) return;
    const move = VP.input.movementVector(input);
    const owner = ballOwner();
    const sprinting = move.moving && VP.input.isDown(input, ['ShiftLeft', 'ShiftRight']) && active.stamina > 2;
    let speed = active.speed * (owner && owner.id === active.id ? 0.96 : 1.02);
    if (sprinting) {
      speed *= 1.34;
      active.stamina = clamp(active.stamina - dt * 29, 0, 100);
    } else {
      active.stamina = clamp(active.stamina + dt * (15 + state.rhythm * 1.6), 0, 100);
    }
    if (active.stamina < 18) speed *= 0.82;

    const desiredX = move.x * speed;
    const desiredY = move.y * speed;
    const blend = clamp(dt * 9, 0, 1);
    active.vx += (desiredX - active.vx) * blend;
    active.vy += (desiredY - active.vy) * blend;
    if (active.lungeTimer > 0) {
      active.x += active.vx * dt * 1.45;
      active.y += active.vy * dt * 1.45;
    } else {
      active.x += active.vx * dt;
      active.y += active.vy * dt;
    }
    active.x = clamp(active.x, PITCH.left + 14, PITCH.right - 14);
    active.y = clamp(active.y, PITCH.top + 14, PITCH.bottom - 14);
    if (move.moving) {
      active.faceX = move.x;
      active.faceY = move.y;
    } else if (owner && owner.id === active.id) {
      const dx = input.mouse.x - active.x;
      const dy = input.mouse.y - active.y;
      const dist = Math.hypot(dx, dy) || 1;
      active.faceX = dx / dist;
      active.faceY = dy / dist;
    }
    active.cooldown = Math.max(0, active.cooldown - dt);
    active.lungeTimer = Math.max(0, active.lungeTimer - dt);
  }

  function separatePlayers() {
    for (let i = 0; i < state.players.length; i += 1) {
      for (let j = i + 1; j < state.players.length; j += 1) {
        const a = state.players[i];
        const b = state.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minimum = a.radius + b.radius - 3;
        if (dist === 0 || dist >= minimum) continue;
        const push = (minimum - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }

  function updateOpponentPressure(dt) {
    const owner = ballOwner();
    if (!owner || owner.cooldown > 0.18) return;
    const pressingTeam = owner.team === 'aurelia' ? 'vesper' : 'aurelia';
    const presser = VP.ai.nearestPlayers(state, pressingTeam, owner, pressingTeam === 'aurelia' ? state.activeId : null)[0];
    if (!presser || distance(presser, owner) > 43 || presser.cooldown > 0) return;
    presser.cooldown = 1.05;
    const chance = pressingTeam === 'vesper' ? 0.24 : 0.38;
    if (state.random() >= chance) return;
    const angle = Math.atan2(owner.y - presser.y, owner.x - presser.x) + (state.random() - 0.5) * 1.1;
    VP.ball.kickBall(state, presser, angle, 315, 5, 'tackle');
    state.ball.lastTouchTeam = pressingTeam;
    state.stats[pressingTeam].tackles += 1;
    owner.cooldown = 0.6;
    if (pressingTeam === 'vesper') {
      state.rhythm = 0;
      state.passStreak = 0;
    }
    audio.kick(0.32);
  }

  function updateAiOwner(dt) {
    const owner = ballOwner();
    if (!owner) return;
    if (owner.role === 'keeper') {
      keeperHoldTimer -= dt;
      VP.ai.movePlayerToward(owner, owner.x, PITCH.centerY, owner.speed * 0.55, dt);
      if (keeperHoldTimer <= 0) {
        const direction = VP.TEAMS[owner.team].attackDirection;
        executePass(owner, { x: owner.x + direction * 360, y: PITCH.centerY + (state.random() - 0.5) * 180 });
      }
      return;
    }
    if (owner.id === state.activeId) return;
    if (owner.team === 'vesper') {
      const decision = VP.ai.vesperOwnerDecision(state, owner, dt);
      if (decision === 'pass') executePass(owner, { x: owner.x - 300, y: owner.y + (state.random() - 0.5) * 160 });
      if (decision === 'shoot') {
        const keeper = VP.state.teamPlayers(state, 'aurelia').find((player) => player.role === 'keeper');
        const aimY = keeper && keeper.y > PITCH.centerY ? PITCH.goalTop + 24 : PITCH.goalBottom - 24;
        executeShot(owner, { x: PITCH.left, y: aimY }, 0.44 + state.random() * 0.2);
      }
    } else {
      const decision = VP.ai.aureliaAiOwnerDecision(state, owner, dt);
      if (decision === 'pass') executePass(owner, { x: owner.x + 300, y: owner.y + (state.random() - 0.5) * 140 });
      if (decision === 'shoot') executeShot(owner, { x: PITCH.right, y: PITCH.centerY + (state.random() - 0.5) * 70 }, 0.62);
    }
  }

  function beginCharge() {
    state.charging = true;
    state.charge = 0.08;
  }

  function releaseCharge(aimPoint) {
    const owner = ballOwner();
    if (owner && owner.team === 'aurelia' && state.mode === 'play') {
      executeShot(owner, aimPoint, clamp(state.charge, 0.12, 1));
    }
    state.charging = false;
    state.charge = 0;
  }

  function handlePlayActions(dt) {
    const owner = ballOwner();
    const aureliaHasBall = owner && owner.team === 'aurelia';

    if (VP.input.wasPressed(input, ['KeyQ', 'Tab'])) switchActivePlayer();
    if (VP.input.wasPressed(input, ['KeyK'])) executeTackleOrPress();
    if (VP.input.wasPressed(input, ['Space'])) {
      if (aureliaHasBall) executePass(owner, input.mouse);
      else switchActivePlayer();
    }

    if (input.mouse.pressed && !suppressMouseUntilRelease) {
      mouseAction = { startedAt: state.time, charging: false };
      if (!aureliaHasBall && owner && owner.team === 'vesper') {
        const active = activePlayer();
        if (active && distance(active, owner) < 92) executeTackleOrPress();
        else switchActivePlayer();
        mouseAction = null;
      }
    }
    if (mouseAction && input.mouse.down && aureliaHasBall && state.time - mouseAction.startedAt > 0.18 && !mouseAction.charging) {
      mouseAction.charging = true;
      beginCharge();
    }
    if (mouseAction && input.mouse.released) {
      if (mouseAction.charging) releaseCharge(input.mouse);
      else if (aureliaHasBall && state.time - mouseAction.startedAt < 0.32) executePass(owner, input.mouse);
      mouseAction = null;
    }
    if (!input.mouse.down) suppressMouseUntilRelease = false;

    const jDown = VP.input.isDown(input, ['KeyJ']);
    if (jDown && !jWasDown && aureliaHasBall) beginCharge();
    if (!jDown && jWasDown && state.charging) {
      const keeper = VP.state.teamPlayers(state, 'vesper').find((player) => player.role === 'keeper');
      const aimY = keeper && keeper.y > PITCH.centerY ? PITCH.goalTop + 22 : PITCH.goalBottom - 22;
      releaseCharge({ x: PITCH.right, y: aimY });
    }
    jWasDown = jDown;

    if (state.charging) {
      if (!aureliaHasBall) {
        state.charging = false;
        state.charge = 0;
      } else {
        state.charge = clamp(state.charge + dt / 0.78, 0, 1);
      }
    }
  }

  function handleButtons() {
    if (!input.mouse.pressed) return false;
    const buttons = VP.hud.buttonsForMode(state);
    const clicked = buttons.find((button) => VP.hud.pointInButton(input.mouse, button));
    if (!clicked) return false;
    audio.ensureAudio();
    if (clicked.id === 'mute') {
      audio.toggleMute();
      suppressMouseUntilRelease = true;
    } else if (clicked.id === 'quick') {
      state.duration = 45;
      audio.uiClick();
    } else if (clicked.id === 'classic') {
      state.duration = 120;
      audio.uiClick();
    } else if (clicked.id === 'start' || clicked.id === 'play-again') {
      startMatch(state.duration);
    } else if (clicked.id === 'resume') {
      state.mode = state.previousMode === 'pause' ? 'play' : state.previousMode;
      audio.uiClick();
    } else if (clicked.id === 'restart') {
      startMatch(state.duration);
    } else if (clicked.id === 'menu') {
      goToMenu();
      audio.uiClick();
    }
    return true;
  }

  function handleGlobalKeys() {
    if (VP.input.wasPressed(input, ['KeyM'])) audio.toggleMute();
    if (state.mode === 'menu') {
      if (VP.input.wasPressed(input, ['Digit1'])) state.duration = 45;
      if (VP.input.wasPressed(input, ['Digit2'])) state.duration = 120;
      if (VP.input.wasPressed(input, ['Enter', 'Space'])) startMatch(state.duration);
      return;
    }
    if (state.mode === 'pause') {
      if (VP.input.wasPressed(input, ['KeyP', 'Escape', 'Enter'])) {
        state.mode = state.previousMode === 'pause' ? 'play' : state.previousMode;
      }
      if (VP.input.wasPressed(input, ['KeyR'])) startMatch(state.duration);
      return;
    }
    if (state.mode === 'fulltime') {
      if (VP.input.wasPressed(input, ['Enter', 'KeyR', 'Space'])) startMatch(state.duration);
      return;
    }
    if (VP.input.wasPressed(input, ['KeyP', 'Escape'])) {
      state.previousMode = state.mode;
      state.mode = 'pause';
      state.charging = false;
      state.charge = 0;
      return;
    }
    if (VP.input.wasPressed(input, ['KeyR'])) startMatch(state.duration);
  }

  function updatePlay(dt) {
    state.elapsed += dt;
    handlePlayActions(dt);
    updateActivePlayer(dt);
    VP.ai.updateOffBallPlayers(state, dt);
    updateAiOwner(dt);
    updateOpponentPressure(dt);
    separatePlayers();

    const owner = ballOwner();
    if (owner) VP.ball.dribbleBall(state, owner);
    else {
      triggerKeeperDives();
      const event = VP.ball.updateLooseBall(state, dt);
      if (event) handleBallEvent(event);
      else updateLoosePossession();
    }

    if (state.mode === 'play' && state.elapsed >= state.duration) {
      const shotInFlight = !state.ball.ownerId && state.ball.shotTeam;
      if (shotInFlight && overtimeTimer < 1.6) overtimeTimer += dt;
      else finishMatch();
    }
    updateStatusLine();
  }

  function updateRestart(dt) {
    state.restartTimer -= dt;
    updateActivePlayer(dt);
    VP.ai.updateOffBallPlayers(state, dt);
    separatePlayers();
    const owner = ballOwner();
    if (owner) VP.ball.dribbleBall(state, owner);
    if (state.restartTimer <= 0) {
      state.mode = 'play';
      state.bannerTimer = Math.min(state.bannerTimer, 0.25);
      if (pendingRestartAction && pendingRestartAction.team === 'vesper') {
        const taker = ballOwner();
        if (taker) executePass(taker, { x: PITCH.left + 118, y: PITCH.centerY });
      }
      pendingRestartAction = null;
      updateStatusLine();
    }
  }

  function updateGoalCelebration(dt) {
    state.goalTimer -= dt;
    VP.ball.settleBallInNet(state, dt);
    VP.ai.updateOffBallPlayers(state, dt);
    separatePlayers();
    if (state.goalTimer <= 0) {
      if (state.elapsed >= state.duration) {
        finishMatch();
        return;
      }
      const concedingTeam = state.goals[state.goals.length - 1].team === 'aurelia' ? 'vesper' : 'aurelia';
      VP.state.resetKickoff(state, concedingTeam);
      state.mode = 'kickoff';
      state.restartTimer = 1.0;
      setBanner('Kickoff', `${VP.TEAMS[concedingTeam].name} to restart`, 1.0);
      audio.whistle(1);
      updateStatusLine();
    }
  }

  function update(dt) {
    handleButtons();
    handleGlobalKeys();
    if (state.mode !== 'pause') state.time += dt;
    state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    state.shake = Math.max(0, state.shake - dt * 7);
    state.crowdExcitement += ((state.mode === 'goal' ? 1 : 0.28) - state.crowdExcitement) * clamp(dt * 1.6, 0, 1);
    updateConfetti(dt);

    if (state.mode === 'play') updatePlay(dt);
    else if (state.mode === 'kickoff' || state.mode === 'restart') updateRestart(dt);
    else if (state.mode === 'goal') updateGoalCelebration(dt);
    else if (state.mode === 'menu') {
      VP.ai.updateOffBallPlayers(state, dt * 0.35);
      const owner = ballOwner();
      if (owner) VP.ball.dribbleBall(state, owner);
    }
  }

  function frame(now) {
    const dt = clamp((now - lastFrame) / 1000, 0, 0.033);
    lastFrame = now;
    update(dt);
    VP.render.drawScene(ctx, state, input);
    VP.hud.drawHud(ctx, state, input, audio);
    VP.input.clearFrame(input);
    requestAnimationFrame(frame);
  }

  canvas.focus();
  updateStatusLine();
  requestAnimationFrame(frame);
})();
