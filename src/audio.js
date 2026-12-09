/**
 * Skycrest Fitness Archipelago — Pure Web Audio API Sound Synthesizer
 * Zero external audio assets; lazily unlocks AudioContext on first user gesture.
 */

export function createAudioManager() {
  let ctx = null;
  let muted = false;
  let unlockBound = false;

  // Procedural ambient/upbeat BGM state
  let bgmEnabled = false;
  let bgmMood = 'daylight';
  let bgmTimer = null;
  let bgmStep = 0;
  let bgmGain = null;
  let bgmFilter = null;

  const BGM_THEMES = {
    daylight: {
      stepMs: 280,
      chords: [
        [261.63, 329.63, 392.0], // C
        [220.0, 261.63, 329.63], // Am
        [174.61, 220.0, 261.63], // F
        [196.0, 246.94, 293.66], // G
      ],
      melody: [523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 523.25, 440.0, 0, 523.25, 659.25, 587.33, 0, 392.0, 0],
      wave: 'triangle',
      cutoff: 2400,
    },
    sunset: {
      stepMs: 340,
      chords: [
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [164.81, 196.0, 246.94, 293.66], // Em7
        [146.83, 174.61, 220.0, 261.63], // Dm7
        [130.81, 164.81, 196.0, 246.94], // Cmaj7
      ],
      melody: [659.25, 0, 587.33, 523.25, 0, 440.0, 523.25, 0, 587.33, 0, 523.25, 493.88, 0, 392.0, 440.0, 0],
      wave: 'triangle',
      cutoff: 2000,
    },
    starlight: {
      stepMs: 400,
      chords: [
        [220.0, 261.63, 329.63], // Am
        [174.61, 220.0, 261.63], // F
        [130.81, 196.0, 261.63], // C
        [196.0, 246.94, 293.66], // G
      ],
      melody: [880.0, 0, 783.99, 0, 659.25, 0, 523.25, 659.25, 783.99, 0, 659.25, 0, 587.33, 0, 523.25, 0],
      wave: 'triangle',
      cutoff: 1900,
    },
  };

  function ensureBgmBus(audioCtx) {
    if (bgmGain && bgmFilter) return;
    bgmFilter = audioCtx.createBiquadFilter();
    bgmFilter.type = 'lowpass';
    bgmFilter.frequency.value = (BGM_THEMES[bgmMood] || BGM_THEMES.daylight).cutoff;

    bgmGain = audioCtx.createGain();
    bgmGain.gain.value = 0.0001;

    bgmFilter.connect(bgmGain);
    bgmGain.connect(audioCtx.destination);
  }

  function playBgmNote(audioCtx, freq, duration, volume, type = 'sine') {
    if (!bgmFilter || !freq) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(Math.max(0.0005, volume), now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(bgmFilter);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function tickBgm() {
    if (!bgmEnabled || muted) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const audioCtx = getAudioContext();
    if (!audioCtx || audioCtx.state !== 'running') return;

    ensureBgmBus(audioCtx);
    const theme = BGM_THEMES[bgmMood] || BGM_THEMES.daylight;
    const stepInBar = bgmStep % 16;
    const chordIdx = Math.floor(stepInBar / 4) % theme.chords.length;

    // Warm pad chord every 4 steps (audible on phone speakers)
    if (stepInBar % 4 === 0) {
      const chord = theme.chords[chordIdx];
      chord.forEach((f) => {
        playBgmNote(audioCtx, f, (theme.stepMs * 4.2) / 1000, 0.068, 'sine');
      });
    }

    // Clear melodic pluck (phone-speaker friendly)
    const melFreq = theme.melody[stepInBar];
    if (melFreq) {
      playBgmNote(audioCtx, melFreq, (theme.stepMs * 1.9) / 1000, 0.135, theme.wave);
    }

    bgmStep = (bgmStep + 1) % 64;
  }

  function startBgmLoop() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    if (!bgmEnabled) return;
    const audioCtx = getAudioContext();
    if (!audioCtx) return;
    ensureBgmBus(audioCtx);
    const theme = BGM_THEMES[bgmMood] || BGM_THEMES.daylight;
    bgmFilter.frequency.setTargetAtTime(theme.cutoff, audioCtx.currentTime, 0.25);
    bgmGain.gain.setTargetAtTime(muted ? 0.0001 : 0.85, audioCtx.currentTime, 0.25);

    tickBgm();
    bgmTimer = setInterval(tickBgm, theme.stepMs);
  }

  function stopBgmLoop() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    if (ctx && bgmGain) {
      try {
        bgmGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.18);
      } catch {
        // ignore
      }
    }
  }

  function getAudioContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
    } catch {
      return null;
    }
    return ctx;
  }

  // Tiny silent WAV data URI to activate iOS media playback audio session on user tap
  let iosAudioUnlocked = false;
  const SILENT_WAV_URI = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

  function unlock() {
    const audioCtx = getAudioContext();
    if (!audioCtx) return;

    if (!iosAudioUnlocked && typeof Audio !== 'undefined') {
      iosAudioUnlocked = true;
      try {
        const a = new Audio(SILENT_WAV_URI);
        a.setAttribute('playsinline', '');
        a.play().catch(() => {
          iosAudioUnlocked = false;
        });
      } catch {
        // ignore
      }
    }

    // Gold-standard iOS Safari unlock: play a 1-sample silent buffer synchronously in user gesture
    if (audioCtx.state !== 'running') {
      try {
        const silentBuf = audioCtx.createBuffer(1, 1, 22050);
        const src = audioCtx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(audioCtx.destination);
        src.start(0);
      } catch {
        // ignore
      }
      audioCtx.resume().then(() => {
        if (bgmEnabled) startBgmLoop();
      }).catch(() => {});
    } else if (bgmEnabled && !bgmTimer) {
      startBgmLoop();
    }
  }

  function bindAutoUnlock() {
    if (unlockBound || typeof window === 'undefined') return;
    unlockBound = true;
    const onGesture = () => {
      unlock();
      // Only remove listeners once AudioContext is genuinely running (iOS Safari ignores touchstart!)
      if (ctx && ctx.state === 'running') {
        window.removeEventListener('touchend', onGesture, true);
        window.removeEventListener('click', onGesture, true);
        window.removeEventListener('keydown', onGesture, true);
      }
    };
    window.addEventListener('touchend', onGesture, { capture: true, passive: true });
    window.addEventListener('click', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });
  }

  bindAutoUnlock();

  /**
   * Plays a single warm synthesized tone with smooth attack/release envelope.
   */
  function playTone({
    freq = 440,
    endFreq = null,
    type = 'sine',
    startOffset = 0,
    duration = 0.25,
    volume = 0.12,
    attack = 0.012,
  }) {
    if (muted) return;
    const audioCtx = getAudioContext();
    if (!audioCtx) return;
    if (audioCtx.state !== 'running') {
      audioCtx.resume().catch(() => {});
    }

    const now = audioCtx.currentTime + startOffset;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    const safePeak = Math.max(0.001, Math.min(0.45, volume * 1.65));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(safePeak, now + Math.min(attack, duration * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function setMuted(value) {
    muted = Boolean(value);
    if (ctx && bgmGain) {
      bgmGain.gain.setTargetAtTime(muted || !bgmEnabled ? 0.0001 : 0.85, ctx.currentTime, 0.15);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function setBgmEnabled(value) {
    bgmEnabled = Boolean(value);
    if (bgmEnabled) {
      unlock();
      startBgmLoop();
      if (!muted) playUiTap();
    } else {
      stopBgmLoop();
    }
    return bgmEnabled;
  }

  function isBgmEnabled() {
    return bgmEnabled;
  }

  function setBgmMood(preset) {
    if (!BGM_THEMES[preset]) return bgmMood;
    bgmMood = preset;
    if (bgmEnabled) {
      startBgmLoop();
    }
    return bgmMood;
  }

  /**
   * Warm ascending major-9th arpeggio when a workout is logged.
   */
  function playWorkoutLogged() {
    if (muted) return;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66]; // C5 E5 G5 B5 D6
    notes.forEach((freq, i) => {
      playTone({
        freq,
        type: i % 2 === 0 ? 'triangle' : 'sine',
        startOffset: i * 0.065,
        duration: 0.34,
        volume: 0.11 - i * 0.008,
        attack: 0.01,
      });
    });
  }

  /**
   * Bright, uplifting chime burst when sending or receiving encouragement.
   */
  function playCheer() {
    if (muted) return;
    const notes = [587.33, 739.99, 880.0, 1174.66]; // D5 F#5 A5 D6
    notes.forEach((freq, i) => {
      playTone({
        freq,
        type: 'sine',
        startOffset: i * 0.055,
        duration: 0.28,
        volume: 0.1,
        attack: 0.008,
      });
      playTone({
        freq: freq * 2,
        type: 'triangle',
        startOffset: i * 0.055 + 0.01,
        duration: 0.16,
        volume: 0.025,
        attack: 0.008,
      });
    });
  }

  /**
   * Crystalline bell shimmer when collecting a sky crystal while gliding.
   */
  function playCrystal() {
    if (muted) return;
    playTone({ freq: 1046.5, type: 'sine', startOffset: 0, duration: 0.36, volume: 0.11, attack: 0.006 });
    playTone({ freq: 1318.51, type: 'triangle', startOffset: 0.05, duration: 0.42, volume: 0.09, attack: 0.008 });
    playTone({ freq: 2093.0, type: 'sine', startOffset: 0.09, duration: 0.32, volume: 0.045, attack: 0.008 });
  }

  /**
   * Majestic warm fanfare when a new Sky Island unlocks.
   */
  function playIslandUnlock() {
    if (muted) return;
    const arp = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5]; // C4 G4 C5 E5 G5 C6
    arp.forEach((freq, i) => {
      playTone({
        freq,
        type: i < 2 ? 'triangle' : 'sine',
        startOffset: i * 0.085,
        duration: 0.55,
        volume: 0.11,
        attack: 0.02,
      });
    });
    // Warm final chord bloom
    [523.25, 659.25, 783.99].forEach((freq) => {
      playTone({
        freq,
        type: 'triangle',
        startOffset: 0.52,
        duration: 0.9,
        volume: 0.075,
        attack: 0.04,
      });
    });
  }

  /**
   * Subtle, soft marimba-like tap for UI interactions.
   */
  function playUiTap() {
    if (muted) return;
    playTone({
      freq: 620,
      endFreq: 740,
      type: 'sine',
      startOffset: 0,
      duration: 0.075,
      volume: 0.065,
      attack: 0.004,
    });
  }

  /**
   * Gentle, warm supportive chime for stuck / help-needed notifications.
   */
  function playStuckAlert() {
    if (muted) return;
    playTone({
      freq: 523.25,
      type: 'triangle',
      startOffset: 0,
      duration: 0.24,
      volume: 0.09,
      attack: 0.015,
    });
    playTone({
      freq: 440.0,
      type: 'sine',
      startOffset: 0.16,
      duration: 0.32,
      volume: 0.095,
      attack: 0.015,
    });
    playTone({
      freq: 493.88,
      type: 'sine',
      startOffset: 0.34,
      duration: 0.36,
      volume: 0.08,
      attack: 0.015,
    });
  }

  return {
    setMuted,
    isMuted,
    setBgmEnabled,
    isBgmEnabled,
    setBgmMood,
    playWorkoutLogged,
    playCheer,
    playCrystal,
    playIslandUnlock,
    playUiTap,
    playStuckAlert,
  };
}
