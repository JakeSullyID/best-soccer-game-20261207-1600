(function () {
  'use strict';

  const VP = window.VP;

  function createCrowdAudio() {
    const audio = {
      context: null,
      master: null,
      muted: false,
    };

    function ensureAudio() {
      if (audio.context) {
        if (audio.context.state === 'suspended') audio.context.resume();
        return true;
      }
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      audio.context = new AudioCtor();
      audio.master = audio.context.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.5;
      audio.master.connect(audio.context.destination);
      return true;
    }

    function tone(frequency, duration, type, volume, slideTo, delay) {
      if (!ensureAudio()) return;
      const start = audio.context.currentTime + (delay || 0);
      const oscillator = audio.context.createOscillator();
      const gain = audio.context.createGain();
      oscillator.type = type || 'sine';
      oscillator.frequency.setValueAtTime(frequency, start);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume || 0.12, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(audio.master);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.03);
    }

    function noiseBurst(duration, volume, filterFrequency, delay) {
      if (!ensureAudio()) return;
      const start = audio.context.currentTime + (delay || 0);
      const sampleRate = audio.context.sampleRate;
      const buffer = audio.context.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        const envelope = Math.sin((i / data.length) * Math.PI);
        data[i] = (Math.random() * 2 - 1) * envelope;
      }
      const source = audio.context.createBufferSource();
      const filter = audio.context.createBiquadFilter();
      const gain = audio.context.createGain();
      source.buffer = buffer;
      filter.type = 'bandpass';
      filter.frequency.value = filterFrequency || 900;
      filter.Q.value = 0.65;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume || 0.16, start + duration * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      source.connect(filter).connect(gain).connect(audio.master);
      source.start(start);
    }

    function whistle(blasts) {
      const count = blasts || 1;
      for (let i = 0; i < count; i += 1) {
        tone(2250, 0.22, 'square', 0.035, 2450, i * 0.3);
        tone(2850, 0.18, 'sine', 0.025, 2600, i * 0.3 + 0.02);
      }
    }

    function kick(power) {
      tone(118 + (power || 0) * 46, 0.13, 'sine', 0.16, 52, 0);
      noiseBurst(0.07, 0.045, 520, 0);
    }

    function cheer(big) {
      noiseBurst(big ? 1.7 : 0.8, big ? 0.24 : 0.12, 980, 0);
      noiseBurst(big ? 1.25 : 0.55, big ? 0.16 : 0.08, 1450, 0.12);
      if (big) {
        tone(523, 0.34, 'triangle', 0.045, 659, 0.08);
        tone(659, 0.42, 'triangle', 0.04, 784, 0.28);
      }
    }

    function uiClick() {
      tone(660, 0.07, 'triangle', 0.035, 520, 0);
    }

    function toggleMute() {
      audio.muted = !audio.muted;
      if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
      return audio.muted;
    }

    return { ensureAudio, whistle, kick, cheer, uiClick, toggleMute, isMuted: () => audio.muted };
  }

  VP.audio = { createCrowdAudio };
})();
