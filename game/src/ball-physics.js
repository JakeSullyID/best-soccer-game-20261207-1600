(function () {
  'use strict';

  const VP = window.VP;
  const PITCH = VP.PITCH;
  const clamp = VP.math.clamp;

  function ballSpeed(ball) {
    return Math.hypot(ball.vx, ball.vy);
  }

  function kickBall(state, player, angle, speed, lift, kind) {
    const ball = state.ball;
    ball.ownerId = null;
    ball.receiverId = null;
    ball.x = player.x + Math.cos(angle) * 20;
    ball.y = player.y + Math.sin(angle) * 20;
    ball.z = Math.max(ball.z, 1);
    ball.vx = Math.cos(angle) * speed;
    ball.vy = Math.sin(angle) * speed;
    ball.vz = lift || 0;
    ball.lastTouchTeam = player.team;
    ball.passTeam = kind === 'pass' ? player.team : null;
    ball.shotTeam = kind === 'shot' ? player.team : null;
    ball.gainCooldown = kind === 'pass' ? 0.16 : 0.24;
    ball.trail.length = 0;
    player.faceX = Math.cos(angle);
    player.faceY = Math.sin(angle);
  }

  function dribbleBall(state, owner) {
    const ball = state.ball;
    const reach = owner.radius + ball.radius + 3;
    const targetX = owner.x + owner.faceX * reach;
    const targetY = owner.y + owner.faceY * reach;
    ball.x += (targetX - ball.x) * 0.42;
    ball.y += (targetY - ball.y) * 0.42;
    ball.z = Math.max(0, ball.z - 180 * 0.016);
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.spin += Math.hypot(owner.vx, owner.vy) * 0.012;
    ball.trail.length = 0;
  }

  function rememberTrail(ball) {
    ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > 14) ball.trail.pop();
  }

  function bounceFromPost(ball, postX, postY) {
    const dx = ball.x - postX;
    const dy = ball.y - postY;
    const distance = Math.hypot(dx, dy);
    const minimum = ball.radius + 5;
    if (distance === 0 || distance >= minimum) return false;
    const nx = dx / distance;
    const ny = dy / distance;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx -= 1.72 * dot * nx;
      ball.vy -= 1.72 * dot * ny;
      ball.vx *= 0.72;
      ball.vy *= 0.72;
    }
    ball.x = postX + nx * minimum;
    ball.y = postY + ny * minimum;
    return true;
  }

  function restartEvent(ball, side) {
    const defendingTeam = side === 'right' ? 'vesper' : 'aurelia';
    const attackingTeam = side === 'right' ? 'aurelia' : 'vesper';
    if (ball.lastTouchTeam === defendingTeam) {
      return { type: 'corner', team: attackingTeam, side, x: ball.x, y: ball.y };
    }
    return { type: 'goal-kick', team: defendingTeam, side, x: ball.x, y: ball.y };
  }

  function updateLooseBall(state, dt) {
    const ball = state.ball;
    if (ball.ownerId) return null;
    rememberTrail(ball);
    ball.gainCooldown = Math.max(0, ball.gainCooldown - dt);
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    ball.vz -= 215 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 34 ? Math.abs(ball.vz) * 0.38 : 0;
    }
    const friction = ball.z > 2 ? 0.992 : 0.965;
    const keep = Math.pow(friction, dt * 60);
    ball.vx *= keep;
    ball.vy *= keep;
    ball.spin += ballSpeed(ball) * dt * 0.035;

    const posts = [
      [PITCH.left, PITCH.goalTop],
      [PITCH.left, PITCH.goalBottom],
      [PITCH.right, PITCH.goalTop],
      [PITCH.right, PITCH.goalBottom],
    ];
    for (const [postX, postY] of posts) bounceFromPost(ball, postX, postY);

    const insideGoalMouth = ball.y > PITCH.goalTop + 4 && ball.y < PITCH.goalBottom - 4;
    if (ball.x >= PITCH.right && insideGoalMouth) {
      if (ball.z < PITCH.barHeight) return { type: 'goal', team: 'aurelia', side: 'right' };
      return { type: 'goal-kick', team: 'vesper', side: 'right', x: ball.x, y: ball.y, overBar: true };
    }
    if (ball.x <= PITCH.left && insideGoalMouth) {
      if (ball.z < PITCH.barHeight) return { type: 'goal', team: 'vesper', side: 'left' };
      return { type: 'goal-kick', team: 'aurelia', side: 'left', x: ball.x, y: ball.y, overBar: true };
    }
    if (ball.y < PITCH.top - ball.radius || ball.y > PITCH.bottom + ball.radius) {
      return {
        type: 'throw-in',
        team: ball.lastTouchTeam === 'aurelia' ? 'vesper' : 'aurelia',
        x: clamp(ball.x, PITCH.left + 24, PITCH.right - 24),
        y: ball.y < PITCH.top ? PITCH.top + 8 : PITCH.bottom - 8,
      };
    }
    if (ball.x > PITCH.right + ball.radius) return restartEvent(ball, 'right');
    if (ball.x < PITCH.left - ball.radius) return restartEvent(ball, 'left');
    if (ballSpeed(ball) < 7 && ball.z === 0) {
      ball.vx = 0;
      ball.vy = 0;
    }
    return null;
  }

  function settleBallInNet(state, dt) {
    const ball = state.ball;
    rememberTrail(ball);
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z = Math.max(0, ball.z + ball.vz * dt);
    ball.vz -= 215 * dt;
    ball.vx *= Math.pow(0.86, dt * 60);
    ball.vy *= Math.pow(0.86, dt * 60);
    ball.x = clamp(ball.x, PITCH.left - PITCH.goalDepth + 12, PITCH.right + PITCH.goalDepth - 12);
    ball.y = clamp(ball.y, PITCH.goalTop + 10, PITCH.goalBottom - 10);
  }

  VP.ball = { ballSpeed, kickBall, dribbleBall, updateLooseBall, settleBallInNet };
})();
