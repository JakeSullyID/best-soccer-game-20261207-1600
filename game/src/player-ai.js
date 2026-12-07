(function () {
  'use strict';

  const VP = window.VP;
  const PITCH = VP.PITCH;
  const clamp = VP.math.clamp;
  const distance = VP.math.distance;

  function movePlayerToward(player, targetX, targetY, speed, dt) {
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const dist = Math.hypot(dx, dy);
    let desiredX = 0;
    let desiredY = 0;
    if (dist > 4) {
      const pace = speed * clamp(dist / 70, 0.25, 1);
      desiredX = (dx / dist) * pace;
      desiredY = (dy / dist) * pace;
      player.faceX = dx / dist;
      player.faceY = dy / dist;
    }
    const blend = clamp(dt * 7.5, 0, 1);
    player.vx += (desiredX - player.vx) * blend;
    player.vy += (desiredY - player.vy) * blend;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = clamp(player.x, PITCH.left + 14, PITCH.right - 14);
    player.y = clamp(player.y, PITCH.top + 14, PITCH.bottom - 14);
    player.stamina = clamp(player.stamina + dt * 5, 0, 100);
  }

  function possessionTeam(state) {
    const owner = VP.state.findPlayer(state, state.ball.ownerId);
    return owner ? owner.team : state.ball.passTeam || state.ball.lastTouchTeam;
  }

  function desiredPosition(state, player) {
    const direction = VP.TEAMS[player.team].attackDirection;
    const hasBall = possessionTeam(state) === player.team;
    const ballShift = (state.ball.x - PITCH.centerX) * 0.17;
    let x = player.homeX + ballShift;
    let y = player.homeY + (state.ball.y - player.homeY) * (hasBall ? 0.07 : 0.22);
    if (player.role !== 'keeper') {
      if (hasBall) x += direction * (player.role === 'striker' ? 86 : player.role === 'midfielder' ? 64 : 34);
      else x -= direction * (player.role === 'striker' ? 42 : 58);
    }
    if (hasBall && player.role === 'striker') y += Math.sin(state.time * 1.7 + player.number) * 34;
    if (hasBall && player.role === 'midfielder') y += (player.y < PITCH.centerY ? -26 : 26);
    return {
      x: clamp(x, PITCH.left + 34, PITCH.right - 34),
      y: clamp(y, PITCH.top + 34, PITCH.bottom - 34),
    };
  }

  function nearestPlayers(state, teamId, point, excludeId) {
    return VP.state.teamPlayers(state, teamId)
      .filter((player) => player.role !== 'keeper' && player.id !== excludeId)
      .sort((a, b) => distance(a, point) - distance(b, point));
  }

  function goalkeeperTarget(state, keeper) {
    const ownGoalX = keeper.team === 'aurelia' ? PITCH.left : PITCH.right;
    const direction = VP.TEAMS[keeper.team].attackDirection;
    const ballNear = Math.abs(state.ball.x - ownGoalX) < 300;
    const stepOut = ballNear ? 54 : 34;
    return {
      x: ownGoalX + direction * stepOut,
      y: clamp(PITCH.centerY + (state.ball.y - PITCH.centerY) * 0.68, PITCH.goalTop - 18, PITCH.goalBottom + 18),
    };
  }

  function updateGoalkeeper(state, keeper, dt) {
    keeper.diveTimer = Math.max(0, keeper.diveTimer - dt);
    if (keeper.diveTimer > 0) {
      keeper.vy = keeper.diveDirection * 540;
      keeper.y += keeper.vy * dt;
      keeper.y = clamp(keeper.y, PITCH.goalTop - 34, PITCH.goalBottom + 34);
      keeper.faceY = keeper.diveDirection;
      return;
    }
    const target = goalkeeperTarget(state, keeper);
    movePlayerToward(keeper, target.x, target.y, keeper.speed, dt);
  }

  function choosePassTarget(state, passer, aimPoint) {
    const direction = VP.TEAMS[passer.team].attackDirection;
    const aim = aimPoint || { x: passer.x + direction * 260, y: passer.y };
    let best = null;
    let bestScore = -Infinity;
    for (const mate of VP.state.teamPlayers(state, passer.team)) {
      if (mate.id === passer.id || mate.role === 'keeper') continue;
      const toMateX = mate.x - passer.x;
      const toMateY = mate.y - passer.y;
      const mateDistance = Math.hypot(toMateX, toMateY) || 1;
      const toAimX = aim.x - passer.x;
      const toAimY = aim.y - passer.y;
      const aimDistance = Math.hypot(toAimX, toAimY) || 1;
      const alignment = (toMateX * toAimX + toMateY * toAimY) / (mateDistance * aimDistance);
      const forward = ((mate.x - passer.x) * direction) / 420;
      const openness = Math.min(...VP.state.teamPlayers(state, passer.team === 'aurelia' ? 'vesper' : 'aurelia')
        .map((opponent) => distance(mate, opponent))) / 260;
      const score = alignment * 2.4 + forward + openness - mateDistance / 720;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function updateOffBallPlayers(state, dt) {
    const owner = VP.state.findPlayer(state, state.ball.ownerId);
    const receiver = VP.state.findPlayer(state, state.ball.receiverId);
    const aureliaPressers = nearestPlayers(state, 'aurelia', state.ball, state.activeId);
    const vesperPressers = nearestPlayers(state, 'vesper', state.ball, owner && owner.team === 'vesper' ? owner.id : null);

    for (const player of state.players) {
      player.cooldown = Math.max(0, player.cooldown - dt);
      player.lungeTimer = Math.max(0, player.lungeTimer - dt);
      if (player.role === 'keeper') {
        if (!owner || owner.id !== player.id) updateGoalkeeper(state, player, dt);
        continue;
      }
      if (player.id === state.activeId) continue;
      if (owner && player.id === owner.id) continue;
      if (receiver && player.id === receiver.id) {
        const lead = 0.16;
        movePlayerToward(player, state.ball.x + state.ball.vx * lead, state.ball.y + state.ball.vy * lead, player.speed + 34, dt);
        continue;
      }

      let target = desiredPosition(state, player);
      let speed = player.speed * (player.team === 'aurelia' ? 0.93 : 0.84);
      if (player.team === 'vesper' && owner && owner.team === 'aurelia') {
        if (vesperPressers[0] && player.id === vesperPressers[0].id) {
          target = { x: owner.x + owner.faceX * 18, y: owner.y + owner.faceY * 18 };
          speed = player.speed + 18;
        } else if (vesperPressers[1] && player.id === vesperPressers[1].id) {
          target = { x: (owner.x + PITCH.right) / 2, y: (owner.y + PITCH.centerY) / 2 };
          speed = player.speed * 0.94;
        }
      }
      if (player.team === 'aurelia' && owner && owner.team === 'vesper') {
        if (aureliaPressers[0] && player.id === aureliaPressers[0].id) {
          target = { x: owner.x - 24, y: owner.y + (player.y < owner.y ? -30 : 30) };
          speed = player.speed + 16;
        }
      }
      if (!owner && player.team === 'vesper' && vesperPressers[0] && player.id === vesperPressers[0].id && state.ball.shotTeam !== 'aurelia') {
        target = { x: state.ball.x, y: state.ball.y };
        speed = player.speed;
      }
      movePlayerToward(player, target.x, target.y, speed, dt);
    }
  }

  function vesperOwnerDecision(state, owner, dt) {
    owner.aiTimer = Math.max(0, (owner.aiTimer || 0) - dt);
    const active = VP.state.findPlayer(state, state.activeId);
    const pressure = active ? distance(active, owner) : 999;
    const weave = Math.sin(state.time * 2.1 + owner.number) * 74;
    const targetX = PITCH.left + 86;
    const targetY = clamp(PITCH.centerY + weave + (owner.y - PITCH.centerY) * 0.24, PITCH.top + 70, PITCH.bottom - 70);
    movePlayerToward(owner, targetX, targetY, owner.speed * 0.82, dt);
    if (owner.aiTimer > 0) return null;
    if (owner.x < 332 && Math.abs(owner.y - PITCH.centerY) < 158) {
      owner.aiTimer = 1.7;
      return 'shoot';
    }
    if (pressure < 98 || owner.x < 330) {
      owner.aiTimer = 1.15;
      return 'pass';
    }
    owner.aiTimer = 0.32;
    return null;
  }

  function aureliaAiOwnerDecision(state, owner, dt) {
    owner.aiTimer = Math.max(0, (owner.aiTimer || 0) - dt);
    movePlayerToward(owner, PITCH.right - 110, PITCH.centerY + Math.sin(state.time * 1.8) * 58, owner.speed * 0.92, dt);
    if (owner.aiTimer > 0) return null;
    if (owner.x > 948) {
      owner.aiTimer = 1.2;
      return 'shoot';
    }
    if (owner.x > 760) {
      owner.aiTimer = 1.0;
      return 'pass';
    }
    owner.aiTimer = 0.3;
    return null;
  }

  VP.ai = {
    movePlayerToward,
    desiredPosition,
    nearestPlayers,
    choosePassTarget,
    updateOffBallPlayers,
    vesperOwnerDecision,
    aureliaAiOwnerDecision,
  };
})();
