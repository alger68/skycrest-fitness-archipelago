/**
 * Skycrest Fitness Archipelago — Mobile-Bulletproof Audio Engine
 * Zero external audio files:
 *  - Procedural BGM rendered to real PCM WAV Blobs played via HTMLAudioElement (<audio loop>)
 *    so it plays loudly and reliably on iPhone Safari (even with Silent Switch ON!) and Android.
 *  - Web Audio API procedural SFX with iOS touchend/click unlock + HTMLAudio click chime fallback.
 */

function encodePcmWavBlob(samples, sampleRate = 22050) {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  function writeStr(offset, str) {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

const BGM_THEMES = {
  daylight: {
    stepSec: 0.28,
    chords: [
      [261.63, 329.63, 392.0], // C
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
      [196.0, 246.94, 293.66], // G
    ],
    melody: [523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 523.25, 440.0, 0, 523.25, 659.25, 587.33, 0, 392.0, 0],
  },
  sunset: {
    stepSec: 0.34,
    chords: [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ],
    melody: [659.25, 0, 587.33, 523.25, 0, 440.0, 523.25, 0, 587.33, 0, 523.25, 493.88, 0, 392.0, 440.0, 0],
  },
  starlight: {
    stepSec: 0.4,
    chords: [
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // F
      [130.81, 196.0, 261.63], // C
      [196.0, 246.94, 293.66], // G
    ],
    melody: [880.0, 0, 783.99, 0, 659.25, 0, 523.25, 659.25, 783.99, 0, 659.25, 0, 587.33, 0, 523.25, 0],
  },
  christmas: {
    stepSec: 0.25,
    chords: [
      [261.63, 329.63, 392.0], // C
      [261.63, 329.63, 392.0], // C
      [174.61, 220.0, 261.63], // F
      [196.0, 246.94, 293.66], // G
    ],
    // Jingle Bells music-box motif: E E E - E E E - E G C D E - - -
    melody: [659.25, 659.25, 659.25, 0, 659.25, 659.25, 659.25, 0, 659.25, 783.99, 523.25, 587.33, 659.25, 0, 1046.5, 0],
  },
};

function renderBgmLoopUrl(mood = 'daylight') {
  const theme = BGM_THEMES[mood] || BGM_THEMES.daylight;
  const sampleRate = 22050;
  const totalSteps = 16;
  const totalSec = totalSteps * theme.stepSec;
  const totalSamples = Math.floor(totalSec * sampleRate);
  const samples = new Float32Array(totalSamples);

  function addNote(freq, startSec, durSec, amp, harmonic = 0.25) {
    const startIdx = Math.floor(startSec * sampleRate);
    const len = Math.floor(durSec * sampleRate);
    const attack = Math.max(1, Math.floor(0.02 * sampleRate));
    for (let i = 0; i < len; i += 1) {
      const idx = (startIdx + i) % totalSamples;
      const t = i / sampleRate;
      const env = i < attack ? i / attack : Math.exp((-4.2 * (i - attack)) / Math.max(1, len - attack));
      const wave =
        Math.sin(2 * Math.PI * freq * t) +
        harmonic * Math.sin(2 * Math.PI * freq * 2 * t) * 0.45;
      samples[idx] += wave * amp * env;
    }
  }

  for (let step = 0; step < totalSteps; step += 1) {
    const t = step * theme.stepSec;
    if (step % 4 === 0) {
      const chord = theme.chords[(step / 4) % theme.chords.length];
      chord.forEach((f) => addNote(f, t, theme.stepSec * 4.0, 0.12, 0.15));
    }
    const mel = theme.melody[step];
    if (mel) {
      addNote(mel, t, theme.stepSec * 1.85, 0.24, 0.35);
    }
  }

  // Soft-clip & normalize cleanly for phone speakers
  for (let i = 0; i < totalSamples; i += 1) {
    samples[i] = Math.tanh(samples[i] * 1.15) * 0.72;
  }

  const blob = encodePcmWavBlob(samples, sampleRate);
  return URL.createObjectURL(blob);
}

function renderChimeUrl(freqs = [523.25, 659.25, 783.99]) {
  const sampleRate = 22050;
  const totalSec = 0.42;
  const totalSamples = Math.floor(totalSec * sampleRate);
  const samples = new Float32Array(totalSamples);
  freqs.forEach((f, idx) => {
    const start = Math.floor(idx * 0.055 * sampleRate);
    const len = totalSamples - start;
    for (let i = 0; i < len; i += 1) {
      const t = i / sampleRate;
      const env = Math.min(1, i / 160) * Math.exp((-7 * i) / len);
      samples[start + i] += Math.sin(2 * Math.PI * f * t) * 0.28 * env;
    }
  });
  const blob = encodePcmWavBlob(samples, sampleRate);
  return URL.createObjectURL(blob);
}

export function createAudioManager() {
  let ctx = null;
  let muted = false;
  let unlockBound = false;

  // HTMLAudioElement-backed BGM (works reliably on iOS Safari even with Silent Switch ON!)
  let bgmEnabled = false;
  let bgmMood = 'daylight';
  let bgmAudioEl = null;
  const bgmUrlCache = {};
  let chimeUrl = null;

  function getBgmUrl(mood) {
    const key = BGM_THEMES[mood] ? mood : 'daylight';
    if (!bgmUrlCache[key] && typeof URL !== 'undefined' && typeof Blob !== 'undefined') {
      bgmUrlCache[key] = renderBgmLoopUrl(key);
    }
    return bgmUrlCache[key] || null;
  }

  function ensureBgmAudio() {
    if (bgmAudioEl || typeof Audio === 'undefined') return bgmAudioEl;
    bgmAudioEl = new Audio();
    bgmAudioEl.loop = true;
    bgmAudioEl.preload = 'auto';
    bgmAudioEl.setAttribute('playsinline', '');
    bgmAudioEl.volume = 0.55;
    return bgmAudioEl;
  }

  function playHtmlChimeFallback() {
    if (muted || typeof Audio === 'undefined') return;
    try {
      if (!chimeUrl) chimeUrl = renderChimeUrl([587.33, 783.99, 1046.5]);
      const el = new Audio(chimeUrl);
      el.setAttribute('playsinline', '');
      el.volume = 0.65;
      el.play().catch(() => {});
    } catch {
      // ignore
    }
  }

  function syncBgmPlayback() {
    const el = ensureBgmAudio();
    if (!el) return;
    if (!bgmEnabled || muted || (typeof document !== 'undefined' && document.hidden)) {
      try {
        el.pause();
      } catch {
        // ignore
      }
      return;
    }
    const url = getBgmUrl(bgmMood);
    if (!url) return;
    if (el.src !== url) {
      el.src = url;
    }
    el.volume = 0.55;
    el.play().catch(() => {});
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      syncBgmPlayback();
    });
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

  function unlock() {
    const audioCtx = getAudioContext();
    if (audioCtx && audioCtx.state !== 'running') {
      try {
        const silentBuf = audioCtx.createBuffer(1, 1, 22050);
        const src = audioCtx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(audioCtx.destination);
        src.start(0);
      } catch {
        // ignore
      }
      audioCtx.resume().catch(() => {});
    }
    if (bgmEnabled && !muted) {
      syncBgmPlayback();
    }
  }

  function bindAutoUnlock() {
    if (unlockBound || typeof window === 'undefined') return;
    unlockBound = true;
    const onGesture = () => {
      unlock();
      if (ctx && ctx.state === 'running' && (!bgmEnabled || (bgmAudioEl && !bgmAudioEl.paused))) {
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

  function playTone({
    freq = 440,
    endFreq = null,
    type = 'sine',
    startOffset = 0,
    duration = 0.25,
    volume = 0.14,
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
    syncBgmPlayback();
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function setBgmEnabled(value) {
    bgmEnabled = Boolean(value);
    if (bgmEnabled) {
      unlock();
      syncBgmPlayback();
      if (!muted) playHtmlChimeFallback();
    } else {
      syncBgmPlayback();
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
      syncBgmPlayback();
    }
    return bgmMood;
  }

  function playWorkoutLogged() {
    if (muted) return;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((freq, i) => {
      playTone({
        freq,
        type: i % 2 === 0 ? 'triangle' : 'sine',
        startOffset: i * 0.065,
        duration: 0.34,
        volume: 0.13 - i * 0.008,
        attack: 0.01,
      });
    });
    if (!ctx || ctx.state !== 'running') playHtmlChimeFallback();
  }

  function playCheer() {
    if (muted) return;
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      playTone({
        freq,
        type: 'sine',
        startOffset: i * 0.055,
        duration: 0.28,
        volume: 0.12,
        attack: 0.008,
      });
    });
    if (!ctx || ctx.state !== 'running') playHtmlChimeFallback();
  }

  function playCrystal() {
    if (muted) return;
    playTone({ freq: 1046.5, type: 'sine', startOffset: 0, duration: 0.36, volume: 0.13, attack: 0.006 });
    playTone({ freq: 1318.51, type: 'triangle', startOffset: 0.05, duration: 0.42, volume: 0.11, attack: 0.008 });
    playTone({ freq: 2093.0, type: 'sine', startOffset: 0.09, duration: 0.32, volume: 0.06, attack: 0.008 });
  }

  function playIslandUnlock() {
    if (muted) return;
    const arp = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    arp.forEach((freq, i) => {
      playTone({
        freq,
        type: i < 2 ? 'triangle' : 'sine',
        startOffset: i * 0.085,
        duration: 0.55,
        volume: 0.13,
        attack: 0.02,
      });
    });
    if (!ctx || ctx.state !== 'running') playHtmlChimeFallback();
  }

  function playUiTap() {
    if (muted) return;
    playTone({
      freq: 620,
      endFreq: 740,
      type: 'sine',
      startOffset: 0,
      duration: 0.075,
      volume: 0.085,
      attack: 0.004,
    });
  }

  function playStuckAlert() {
    if (muted) return;
    playTone({ freq: 523.25, type: 'triangle', startOffset: 0, duration: 0.24, volume: 0.11, attack: 0.015 });
    playTone({ freq: 440.0, type: 'sine', startOffset: 0.16, duration: 0.32, volume: 0.11, attack: 0.015 });
    playTone({ freq: 493.88, type: 'sine', startOffset: 0.34, duration: 0.36, volume: 0.1, attack: 0.015 });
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
