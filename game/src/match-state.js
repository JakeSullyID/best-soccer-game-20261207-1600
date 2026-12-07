(function () {
  'use strict';

  const VP = window.VP = window.VP || {};

  const PITCH = {
    left: 92,
    right: 1188,
    top: 118,
    bottom: 648,
    centerX: 640,
    centerY: 383,
    goalTop: 317,
    goalBottom: 449,
    goalDepth: 36,
    barHeight: 58,
  };

  const TEAMS = {
    aurelia: {
      id: 'aurelia',
      name: 'Aurelia',
      shortName: 'AUR',
      attackDirection: 1,
      shirt: '#f6ecd7',
      sash: '#c9a24d',
      shorts: '#274b5c',
      socks: '#f6ecd7',
      keeperShirt: '#2e6f73',
    },
    vesper: {
      id: 'vesper',
      name: 'Vesper',
      shortName: 'VES',
      attackDirection: -1,
      shirt: '#6d2137',
      sash: '#e8dcc3',
      shorts: '#2b2438',
      socks: '#6d2137',
      keeperShirt: '#4b3a63',
    },
  };

  const SKIN_TONES = ['#8d5a3b', '#c68863', '#e0ac82', '#6f4630', '#b97852', '#d9a06f'];
  const HAIR_TONES = ['#241a16', '#3a261c', '#151312', '#5a3a24', '#2d211d', '#463026'];

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function length(x, y) {
    return Math.hypot(x, y) || 1;
  }

  function seededRandom(seed) {
    let value = seed >>> 0;
    return function nextRandom() {
      value += 0x6d2b79f5;
      let mixed = value;
      mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
      mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  }

  function formationFor(teamId) {
    const aureliaShape = [
      { role: 'keeper', label: 'Keeper', number: 1, x: 136, y: 383, speed: 252 },
      { role: 'defender', label: 'Left back', number: 3, x: 302, y: 242, speed: 238 },
      { role: 'defender', label: 'Right back', number: 4, x: 302, y: 524, speed: 238 },
      { role: 'midfielder', label: 'Left midfield', number: 8, x: 500, y: 252, speed: 248 },
      { role: 'midfielder', label: 'Right midfield', number: 10, x: 500, y: 514, speed: 248 },
      { role: 'striker', label: 'Striker', number: 9, x: 742, y: 383, speed: 262 },
    ];
    if (teamId === 'aurelia') return aureliaShape;
    return aureliaShape.map((spot) => ({
      role: spot.role,
      label: spot.label,
      number: spot.number,
      x: PITCH.left + PITCH.right - spot.x,
      y: spot.y,
      speed: spot.speed,
    }));
  }

  function createPlayers() {
    const players = [];
    for (const teamId of ['aurelia', 'vesper']) {
      formationFor(teamId).forEach((spot, index) => {
        players.push({
          id: `${teamId}-${index}`,
          team: teamId,
          role: spot.role,
          label: spot.label,
          number: spot.number,
          x: spot.x,
          y: spot.y,
          homeX: spot.x,
          homeY: spot.y,
          vx: 0,
          vy: 0,
          faceX: TEAMS[teamId].attackDirection,
          faceY: 0,
          radius: spot.role === 'keeper' ? 16 : 15,
          speed: spot.speed,
          stamina: 100,
          cooldown: 0,
          lungeTimer: 0,
          diveTimer: 0,
          diveDirection: 0,
          skin: SKIN_TONES[(index + (teamId === 'vesper' ? 3 : 0)) % SKIN_TONES.length],
          hair: HAIR_TONES[(index * 2 + (teamId === 'vesper' ? 1 : 0)) % HAIR_TONES.length],
        });
      });
    }
    return players;
  }

  function createBall() {
    return {
      x: PITCH.centerX,
      y: PITCH.centerY,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 9,
      ownerId: null,
      receiverId: null,
      lastTouchTeam: 'aurelia',
      passTeam: null,
      shotTeam: null,
      spin: 0,
      trail: [],
      gainCooldown: 0,
    };
  }

  function createMatch(durationSeconds) {
    const state = {
      mode: 'menu',
      previousMode: 'menu',
      duration: durationSeconds || 120,
      elapsed: 0,
      score: { aurelia: 0, vesper: 0 },
      goals: [],
      players: createPlayers(),
      ball: createBall(),
      activeId: 'aurelia-5',
      rhythm: 0,
      passStreak: 0,
      charge: 0,
      charging: false,
      banner: '',
      bannerSubtext: '',
      bannerTimer: 0,
      restartTimer: 0,
      goalTimer: 0,
      crowdExcitement: 0.25,
      confetti: [],
      shake: 0,
      time: 0,
      random: seededRandom(20261208),
      stats: {
        aurelia: { shots: 0, passes: 0, tackles: 0 },
        vesper: { shots: 0, passes: 0, tackles: 0 },
      },
      lastRestart: '',
    };
    resetKickoff(state, 'aurelia');
    state.mode = 'menu';
    return state;
  }

  function findPlayer(state, playerId) {
    return state.players.find((player) => player.id === playerId) || null;
  }

  function teamPlayers(state, teamId) {
    return state.players.filter((player) => player.team === teamId);
  }

  function strikerFor(state, teamId) {
    return teamPlayers(state, teamId).find((player) => player.role === 'striker');
  }

  function resetKickoff(state, possessionTeam) {
    for (const player of state.players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.cooldown = 0;
      player.lungeTimer = 0;
      player.diveTimer = 0;
      player.faceX = TEAMS[player.team].attackDirection;
      player.faceY = 0;
    }
    const taker = strikerFor(state, possessionTeam);
    const otherStriker = strikerFor(state, possessionTeam === 'aurelia' ? 'vesper' : 'aurelia');
    taker.x = PITCH.centerX - TEAMS[possessionTeam].attackDirection * 18;
    taker.y = PITCH.centerY;
    otherStriker.x = PITCH.centerX + TEAMS[possessionTeam].attackDirection * 86;
    otherStriker.y = PITCH.centerY - 54;
    state.ball = createBall();
    state.ball.ownerId = taker.id;
    state.ball.lastTouchTeam = possessionTeam;
    state.ball.x = PITCH.centerX;
    state.ball.y = PITCH.centerY;
    state.rhythm = 0;
    state.passStreak = 0;
    state.charge = 0;
    state.charging = false;
    state.activeId = possessionTeam === 'aurelia' ? taker.id : 'aurelia-3';
  }

  function matchMinute(state) {
    if (state.mode === 'fulltime') return 90;
    return clamp(Math.floor((state.elapsed / state.duration) * 90), 0, 90);
  }

  function formatClock(state) {
    return `${matchMinute(state)}'`;
  }

  function recordGoal(state, teamId) {
    state.score[teamId] += 1;
    state.goals.push({ team: teamId, minute: Math.max(1, matchMinute(state)) });
  }

  function resultText(state) {
    if (state.score.aurelia > state.score.vesper) return 'Aurelia lift the cup';
    if (state.score.vesper > state.score.aurelia) return 'Vesper take the night';
    return 'Honours shared under the lights';
  }

  VP.PITCH = PITCH;
  VP.TEAMS = TEAMS;
  VP.math = { clamp, distance, length };
  VP.state = {
    createMatch,
    findPlayer,
    teamPlayers,
    strikerFor,
    resetKickoff,
    matchMinute,
    formatClock,
    recordGoal,
    resultText,
  };
})();
