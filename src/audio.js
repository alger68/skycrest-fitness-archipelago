/**
 * Skycrest Fitness Archipelago — Pure Web Audio API Sound Synthesizer
 * Zero external audio assets; lazily unlocks AudioContext on first user gesture.
 */

export function createAudioManager() {
  let ctx = null;
  let muted = false;
  let unlockBound = false;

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

  function unlock() {
    const audioCtx = getAudioContext();
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function bindAutoUnlock() {
    if (unlockBound || typeof window === 'undefined') return;
    unlockBound = true;
    const onGesture = () => {
      unlock();
      window.removeEventListener('pointerdown', onGesture, true);
      window.removeEventListener('touchstart', onGesture, true);
      window.removeEventListener('keydown', onGesture, true);
    };
    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', onGesture, { capture: true, passive: true });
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
    if (audioCtx.state === 'suspended') {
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

    const safePeak = Math.max(0.001, volume);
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
    return muted;
  }

  function isMuted() {
    return muted;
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
    playWorkoutLogged,
    playCheer,
    playCrystal,
    playIslandUnlock,
    playUiTap,
    playStuckAlert,
  };
}
