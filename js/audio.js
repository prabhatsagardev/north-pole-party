/* High-craft procedural Web Audio synthesizer + festive music engine.
 * Designed to sound crisp, warm, and joyful on both phone speakers & laptop headphones!
 */
window.PartyAudio = (() => {
  'use strict';

  let ctx = null;
  let master = null;
  let muted = false;
  let musicId = null;
  let beat = 0;
  let mode = 'lobby'; // 'lobby' | 'quiz' | 'sleigh'

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.72;
      // Subtle compressor so combos & fireworks never clip on phone speakers!
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function note(freq, dur, type = 'sine', vol = 0.14, slide = null, delay = 0) {
    const c = ensure(); if (!c) return;
    const now = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(35, slide), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g); g.connect(master);
    o.start(now); o.stop(now + dur + 0.03);
  }

  function chime(freq, dur = 0.35, vol = 0.11, delay = 0) {
    // Bell harmonic pair (fundamental + sparkly octave/fifth)
    note(freq, dur, 'sine', vol, null, delay);
    note(freq * 2.0, dur * 0.55, 'triangle', vol * 0.35, null, delay);
    note(freq * 3.0, dur * 0.28, 'sine', vol * 0.16, null, delay);
  }

  function noiseBurst(dur = 0.16, vol = 0.08, cutoff = 1800, type = 'lowpass', delay = 0) {
    const c = ensure(); if (!c) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = type; f.frequency.value = cutoff;
    const g = c.createGain();
    const now = c.currentTime + delay;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(now);
  }

  function tickMusic() {
    if (muted || !ctx || ctx.state !== 'running') return;
    // Playful cozy Jingle-inspired chord progression (C - Am - F - G)
    const chords = [
      [261.6, 329.6, 392.0],
      [220.0, 261.6, 329.6],
      [174.6, 220.0, 261.6],
      [196.0, 246.9, 293.7]
    ];
    const bar = Math.floor(beat / 8) % 4;
    const step = beat % 8;
    const chord = chords[bar];

    if (step === 0 || step === 4) {
      // Warm bouncy bass
      note(chord[0] * 0.5, 0.22, 'triangle', mode === 'sleigh' ? 0.075 : 0.055);
    }
    if (step === 2 || step === 6) {
      // Soft sleigh bell shake
      noiseBurst(0.05, mode === 'sleigh' ? 0.032 : 0.02, 5200, 'highpass');
    }
    if (mode === 'sleigh') {
      const melody = [523.3, 659.3, 784.0, 659.3, 698.5, 587.3, 659.3, 523.3];
      if (step % 2 === 0) chime(melody[(bar * 2 + step / 2) % melody.length], 0.22, 0.038);
    } else if (mode === 'quiz') {
      if (step === 0 || step === 3 || step === 6) {
        chime(chord[step === 0 ? 2 : step === 3 ? 1 : 0] * 2, 0.2, 0.028);
      }
    } else {
      if (step === 0) chime(chord[2] * 2, 0.45, 0.026);
    }
    beat++;
  }

  return {
    unlock() { ensure(); },
    isMuted() { return muted; },
    setMuted(m) {
      muted = !!m;
      if (muted) this.stopMusic();
      else this.startMusic(mode);
    },
    startMusic(nextMode = 'lobby') {
      mode = nextMode;
      if (musicId) { clearInterval(musicId); musicId = null; }
      if (muted) return;
      ensure();
      const ms = mode === 'sleigh' ? 195 : mode === 'quiz' ? 245 : 320;
      musicId = setInterval(tickMusic, ms);
    },
    stopMusic() {
      if (musicId) { clearInterval(musicId); musicId = null; }
    },
    sfx(name, param = 1) {
      if (muted) return;
      const pitch = Math.min(2.0, 0.85 + (param - 1) * 0.1);
      switch (name) {
        case 'tap':
          note(620, 0.055, 'sine', 0.11, 880);
          break;
        case 'hover':
          note(540, 0.03, 'sine', 0.04, 620);
          break;
        case 'correct':
          chime(523.3 * pitch, 0.26, 0.13, 0);
          chime(659.3 * pitch, 0.28, 0.13, 0.06);
          chime(784.0 * pitch, 0.42, 0.14, 0.12);
          noiseBurst(0.12, 0.04, 5500, 'highpass', 0.08);
          break;
        case 'wrong':
          note(240, 0.18, 'sawtooth', 0.09, 170, 0);
          note(175, 0.28, 'sawtooth', 0.085, 110, 0.12);
          break;
        case 'tick':
          note(980, 0.04, 'triangle', 0.09, 760);
          break;
        case 'countdown':
          chime(740, 0.14, 0.12);
          break;
        case 'roast':
          // Hilarious playful party horn!
          note(440, 0.11, 'sawtooth', 0.075, 580, 0);
          note(587, 0.18, 'triangle', 0.1, 660, 0.09);
          noiseBurst(0.14, 0.045, 4200, 'highpass', 0.08);
          break;
        case 'match':
          // Heart firework sparkle arpeggio!
          [523.3, 659.3, 784.0, 1046.5, 1318.5].forEach((f, i) => chime(f, 0.36, 0.12, i * 0.055));
          noiseBurst(0.28, 0.06, 3600, 'bandpass', 0.15);
          break;
        case 'nomatch':
          note(392, 0.14, 'triangle', 0.09, 320, 0);
          note(311, 0.24, 'triangle', 0.085, 220, 0.11);
          break;
        case 'victory':
          [523.3, 659.3, 784.0, 1046.5].forEach((f, i) => chime(f, 0.55, 0.14, i * 0.09));
          noiseBurst(0.35, 0.07, 4500, 'highpass', 0.18);
          break;
        case 'boost':
          noiseBurst(0.18, 0.075, 2200, 'bandpass');
          note(310, 0.14, 'sine', 0.1, 640);
          break;
        case 'ring':
          chime(660 * pitch, 0.24, 0.13, 0);
          chime(990 * pitch, 0.32, 0.12, 0.05);
          noiseBurst(0.2, 0.05, 4800, 'highpass', 0.04);
          break;
        case 'chimney':
          chime(587.3 * pitch, 0.2, 0.12, 0);
          chime(880.0 * pitch, 0.26, 0.12, 0.05);
          noiseBurst(0.14, 0.05, 2800, 'bandpass', 0.03);
          break;
        case 'crash':
          noiseBurst(0.32, 0.15, 650, 'lowpass');
          note(180, 0.34, 'sawtooth', 0.11, 52);
          break;
        case 'wind':
          // Soft howling North Pole winter breeze
          noiseBurst(3.4, 0.048, 520, 'bandpass', 0);
          noiseBurst(2.2, 0.032, 860, 'bandpass', 0.6);
          break;
        case 'sleighBell': {
          // Crisp loud metallic sleigh-bell shake scaled by proximity
          const v = Math.min(0.22, 0.08 + param * 0.12);
          noiseBurst(0.095, v, 4800, 'highpass', 0);
          chime(2093, 0.11, v * 0.55, 0);
          chime(2637, 0.1, v * 0.42, 0.04);
          break;
        }
        case 'jingleBells': {
          // Classic unmistakable "Jingle Bells" melody on shimmering Christmas bells!
          const E = 659.3, G = 784.0, C = 523.3, D = 587.3, F = 698.5;
          const seq = [
            [E,0.00,0.22],[E,0.26,0.22],[E,0.52,0.42],
            [E,1.02,0.22],[E,1.28,0.22],[E,1.54,0.42],
            [E,2.04,0.22],[G,2.30,0.22],[C,2.56,0.30],[D,2.90,0.18],[E,3.12,0.68],
            [F,3.88,0.22],[F,4.14,0.22],[F,4.40,0.32],[F,4.74,0.18],
            [F,4.96,0.22],[E,5.22,0.22],[E,5.48,0.22],[E,5.74,0.14],
            [E,5.92,0.20],[D,6.16,0.20],[D,6.40,0.20],[E,6.64,0.22],[D,6.90,0.34],[G,7.28,0.52]
          ];
          for (const [freq, delay, dur] of seq) {
            chime(freq, dur + 0.16, 0.135, delay);
            if (Math.round(delay * 10) % 5 === 0) {
              noiseBurst(0.065, 0.06, 5200, 'highpass', delay);
            }
          }
          break;
        }
        case 'flyby':
          // Cinematic Doppler sleigh whoosh as Santa swoops past!
          noiseBurst(1.5, 0.13, 1400, 'bandpass', 0);
          note(240, 0.75, 'sine', 0.08, 520, 0);
          note(520, 0.9, 'sine', 0.075, 190, 0.55);
          chime(1046, 0.38, 0.09, 0.35);
          chime(1318, 0.44, 0.08, 0.5);
          break;
        case 'landing':
          // Warm snowy touchdown thump + golden bell flourish
          note(110, 0.24, 'sine', 0.18, 42, 0);
          noiseBurst(0.28, 0.09, 480, 'lowpass', 0);
          [523.3, 659.3, 784.0, 1046.5].forEach((f, i) => chime(f, 0.55, 0.1, 0.12 + i * 0.07));
          break;
        case 'fanfare':
          // Warm festive movie brass/chime chord
          [261.6, 329.6, 392.0, 523.3].forEach((f) => note(f, 1.35, 'triangle', 0.068, null, 0));
          [523.3, 659.3, 784.0, 1046.5, 1318.5].forEach((f, i) => chime(f, 0.65, 0.1, i * 0.085));
          break;
        case 'harpGliss':
          [523.3, 587.3, 659.3, 784.0, 880.0, 1046.5, 1318.5].forEach((f, i) => chime(f, 0.48, 0.095, i * 0.055));
          noiseBurst(0.32, 0.05, 5000, 'highpass', 0.12);
          break;
      }
    }
  };
})();
