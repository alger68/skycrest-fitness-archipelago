/**
 * src/fitness_cam.js
 * Lazy-loaded MediaPipe Pose Landmarker webcam fitness rep counter.
 * MediaPipe Tasks Vision is ONLY fetched from CDN when startCameraCounter() is called.
 */

const MEDIAPIPE_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm';
const MEDIAPIPE_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

// MediaPipe Pose landmark indices
const LM = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
};

const SKELETON_EDGES = [
  [LM.LEFT_SHOULDER, LM.RIGHT_SHOULDER],
  [LM.LEFT_SHOULDER, LM.LEFT_ELBOW],
  [LM.LEFT_ELBOW, LM.LEFT_WRIST],
  [LM.RIGHT_SHOULDER, LM.RIGHT_ELBOW],
  [LM.RIGHT_ELBOW, LM.RIGHT_WRIST],
  [LM.LEFT_SHOULDER, LM.LEFT_HIP],
  [LM.RIGHT_SHOULDER, LM.RIGHT_HIP],
  [LM.LEFT_HIP, LM.RIGHT_HIP],
  [LM.LEFT_HIP, LM.LEFT_KNEE],
  [LM.LEFT_KNEE, LM.LEFT_ANKLE],
  [LM.RIGHT_HIP, LM.RIGHT_KNEE],
  [LM.RIGHT_KNEE, LM.RIGHT_ANKLE],
];

let cachedLandmarker = null;

function angleDegrees(a, b, c) {
  const abx = a.x - b.x;
  const aby = a.y - b.y;
  const cbx = c.x - b.x;
  const cby = c.y - b.y;
  const dot = abx * cbx + aby * cby;
  const mag = Math.hypot(abx, aby) * Math.hypot(cbx, cby);
  if (mag < 1e-6) return 180;
  const cos = Math.max(-1, Math.min(1, dot / mag));
  return (Math.acos(cos) * 180) / Math.PI;
}

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isVisible(pt, minVis = 0.45) {
  return Boolean(pt && (pt.visibility === undefined || pt.visibility >= minVis));
}

async function loadPoseLandmarker() {
  if (cachedLandmarker) return cachedLandmarker;
  const visionMod = await import(MEDIAPIPE_CDN);
  const { FilesetResolver, PoseLandmarker } = visionMod;
  const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);
  try {
    cachedLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numPoses: 1,
    });
  } catch {
    cachedLandmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numPoses: 1,
    });
  }
  return cachedLandmarker;
}

function drawSkeleton(ctx, landmarks, width, height, phase) {
  ctx.clearRect(0, 0, width, height);
  if (!landmarks || !landmarks.length) return;

  ctx.lineWidth = 3;
  ctx.strokeStyle = phase === 'down' || phase === 'open' || phase === 'up' ? '#34d399' : '#38bdf8';

  for (const [i, j] of SKELETON_EDGES) {
    const a = landmarks[i];
    const b = landmarks[j];
    if (!isVisible(a, 0.35) || !isVisible(b, 0.35)) continue;
    ctx.beginPath();
    ctx.moveTo(a.x * width, a.y * height);
    ctx.lineTo(b.x * width, b.y * height);
    ctx.stroke();
  }

  ctx.fillStyle = '#fbbf24';
  for (const idx of Object.values(LM)) {
    const p = landmarks[idx];
    if (!isVisible(p, 0.35)) continue;
    ctx.beginPath();
    ctx.arc(p.x * width, p.y * height, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Evaluate exercise state with hysteresis so reps don't double-count.
 * Returns { counted: boolean, nextPhase: string, hint: string }
 */
function evaluateExercise(exercise, lm, phase) {
  const ls = lm[LM.LEFT_SHOULDER];
  const rs = lm[LM.RIGHT_SHOULDER];
  const lw = lm[LM.LEFT_WRIST];
  const rw = lm[LM.RIGHT_WRIST];
  const lh = lm[LM.LEFT_HIP];
  const rh = lm[LM.RIGHT_HIP];
  const lk = lm[LM.LEFT_KNEE];
  const rk = lm[LM.RIGHT_KNEE];
  const la = lm[LM.LEFT_ANKLE];
  const ra = lm[LM.RIGHT_ANKLE];

  if (exercise === 'squat') {
    const leftOk = isVisible(lh) && isVisible(lk) && isVisible(la);
    const rightOk = isVisible(rh) && isVisible(rk) && isVisible(ra);
    if (!leftOk && !rightOk) {
      return { counted: false, nextPhase: phase, hint: '請讓下半身進入鏡頭畫面' };
    }
    const angles = [];
    if (leftOk) angles.push(angleDegrees(lh, lk, la));
    if (rightOk) angles.push(angleDegrees(rh, rk, ra));
    const kneeAngle = angles.reduce((s, v) => s + v, 0) / angles.length;

    if (phase === 'idle' && kneeAngle < 108) {
      return { counted: false, nextPhase: 'down', hint: '很好！準備站起完成 1 下' };
    }
    if (phase === 'down' && kneeAngle > 154) {
      return { counted: true, nextPhase: 'idle', hint: '完成 1 下深蹲！繼續保持' };
    }
    return {
      counted: false,
      nextPhase: phase,
      hint: phase === 'down' ? '往上站直即可計數' : '往下蹲至大腿接近水平',
    };
  }

  if (exercise === 'jumping_jack') {
    if (!isVisible(ls) || !isVisible(rs) || !isVisible(lw) || !isVisible(rw)) {
      return { counted: false, nextPhase: phase, hint: '請站在畫面中央讓全身入鏡' };
    }
    const shoulderW = Math.max(0.08, dist2D(ls, rs));
    const handsUp = lw.y < ls.y - 0.05 && rw.y < rs.y - 0.05;
    const handsDown = lw.y > ls.y + 0.12 && rw.y > rs.y + 0.12;
    const legsVisible = isVisible(la, 0.35) && isVisible(ra, 0.35);
    const ankleW = legsVisible ? dist2D(la, ra) : shoulderW * 1.4;
    const legsOpen = !legsVisible || ankleW > shoulderW * 1.28;
    const legsClosed = !legsVisible || ankleW < shoulderW * 1.05;

    if (phase === 'idle' && handsUp && legsOpen) {
      return { counted: false, nextPhase: 'open', hint: '雙手張開！跳回併攏計 1 下' };
    }
    if (phase === 'open' && handsDown && legsClosed) {
      return { counted: true, nextPhase: 'idle', hint: '完成 1 下開合跳！' };
    }
    return {
      counted: false,
      nextPhase: phase,
      hint: phase === 'open' ? '收回雙手雙腳' : '雙手上舉並跳開雙腳',
    };
  }

  // Default: arm_raise (雙手上舉)
  if (!isVisible(ls) || !isVisible(rs) || !isVisible(lw) || !isVisible(rw)) {
    return { counted: false, nextPhase: phase, hint: '請讓肩膀與雙手進入畫面' };
  }
  const bothHigh = lw.y < ls.y - 0.08 && rw.y < rs.y - 0.08;
  const bothLow = lw.y > ls.y + 0.1 && rw.y > rs.y + 0.1;

  if (phase === 'idle' && bothHigh) {
    return { counted: false, nextPhase: 'up', hint: '雙手舉高！放下完成 1 下' };
  }
  if (phase === 'up' && bothLow) {
    return { counted: true, nextPhase: 'idle', hint: '完成 1 下雙手上舉！' };
  }
  return {
    counted: false,
    nextPhase: phase,
    hint: phase === 'up' ? '緩慢放下雙手' : '雙手高舉過肩',
  };
}

/**
 * Starts the webcam pose rep counter.
 * @param {object} opts
 * @param {HTMLVideoElement} opts.videoEl
 * @param {HTMLCanvasElement} opts.canvasEl
 * @param {'squat'|'jumping_jack'|'arm_raise'} opts.exercise
 * @param {(reps: number) => void} [opts.onRep]
 * @param {(status: { state: string, message: string }) => void} [opts.onStatus]
 * @returns {Promise<{ stop: () => void, reset: () => void, setExercise: (ex: string) => void, getReps: () => number }>}
 */
export async function startCameraCounter({
  videoEl,
  canvasEl,
  exercise = 'squat',
  onRep,
  onStatus,
}) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    const err = new Error('此瀏覽器或非安全連線不支援鏡頭存取，請改用「快速打卡 & 計時器」。');
    err.code = 'NO_MEDIA_DEVICES';
    throw err;
  }

  onStatus?.({ state: 'loading', message: '正在請求鏡頭權限…' });

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
  } catch (e) {
    const msg =
      e?.name === 'NotAllowedError'
        ? '您已拒絕鏡頭權限，可至瀏覽器設定開啟，或直接改用「快速打卡」。'
        : '找不到可用鏡頭裝置，請改用「快速打卡 & 計時器」。';
    const err = new Error(msg);
    err.code = e?.name || 'CAMERA_ERROR';
    throw err;
  }

  videoEl.srcObject = stream;
  await videoEl.play();

  onStatus?.({ state: 'loading', message: '正在載入 AI 姿勢偵測模型…' });

  let landmarker;
  try {
    landmarker = await loadPoseLandmarker();
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    videoEl.srcObject = null;
    const err = new Error('無法載入 AI 姿勢模型（可能離線或網路受限），請改用「快速打卡」。');
    err.code = 'MODEL_LOAD_FAILED';
    throw err;
  }

  const ctx = canvasEl.getContext('2d');
  let activeExercise = exercise;
  let reps = 0;
  let phase = 'idle';
  let stopped = false;
  let rafId = 0;
  let lastVideoTime = -1;
  let lastRepTs = 0;

  onStatus?.({ state: 'ready', message: '偵測已啟動，開始動作吧！' });

  function tick() {
    if (stopped) return;
    if (videoEl.readyState >= 2 && videoEl.currentTime !== lastVideoTime) {
      lastVideoTime = videoEl.currentTime;
      if (canvasEl.width !== videoEl.videoWidth || canvasEl.height !== videoEl.videoHeight) {
        canvasEl.width = videoEl.videoWidth || 640;
        canvasEl.height = videoEl.videoHeight || 480;
      }

      const nowMs = performance.now();
      const result = landmarker.detectForVideo(videoEl, nowMs);
      const landmarks = result?.landmarks?.[0];

      if (landmarks) {
        const evalRes = evaluateExercise(activeExercise, landmarks, phase);
        phase = evalRes.nextPhase;
        if (evalRes.counted && nowMs - lastRepTs > 450) {
          lastRepTs = nowMs;
          reps += 1;
          onRep?.(reps);
        }
        onStatus?.({ state: 'tracking', message: evalRes.hint });
        drawSkeleton(ctx, landmarks, canvasEl.width, canvasEl.height, phase);
      } else {
        ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        onStatus?.({ state: 'tracking', message: '未偵測到人物，請退後一步讓身體入鏡' });
      }
    }
    rafId = requestAnimationFrame(tick);
  }

  rafId = requestAnimationFrame(tick);

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      if (rafId) cancelAnimationFrame(rafId);
      stream.getTracks().forEach((t) => t.stop());
      videoEl.srcObject = null;
      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    },
    reset() {
      reps = 0;
      phase = 'idle';
      onRep?.(0);
    },
    setExercise(nextEx) {
      activeExercise = nextEx;
      phase = 'idle';
    },
    getReps() {
      return reps;
    },
  };
}
