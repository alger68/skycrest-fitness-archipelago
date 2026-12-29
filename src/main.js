/**
 * src/main.js
 * Main integrator for Skycrest Fitness Archipelago (天際健身群島).
 */
import * as THREE from 'three';
import {
  ISLAND_THRESHOLDS,
  DEFAULT_ROOM_CODE,
  getRoomCodeFromUrl,
  createRoom,
  getRoom,
  joinRoom,
  logWorkout,
  updateStuckStatus,
  sendCheer,
  discoverRelic,
  solveMystery,
  reactToWorkout,
  createCustomMystery,
  deleteWorkout,
  deleteMember,
  updateMemberStyle,
  sendChatMessage,
  buildFacility,
  updateIslandTheme,
  claimDailyQuest,
  interactPet,
  drawCampfireFortune,
  useHotSpring,
  LEGENDARY_GEAR_RULES,
  logWaterCup,
  claimSleepStamp,
  claimHolidayGift,
  postNewYearWish,
  tossBottle,
  openBottle,
  CLASS_PASSIVES,
  fireTeamUltimate,
  forceLogoutRoom,
  reassignWorkout,
  loginMember,
  resetMemberPin,
} from './api_client.js?v=20261229b';
import { SKY_PRESETS, createWorld } from './world.js?v=20261229b';
import { createPlayerController } from './player.js?v=20261229b';
import { createAudioManager } from './audio.js?v=20261229b';
import { startCameraCounter } from './fitness_cam.js?v=20261229b';

if (typeof window !== 'undefined') {
  window.__SKYCREST_BOOTED__ = true;
}

const AVATAR_COLORS = [
  '#38bdf8',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#a78bfa',
  '#f97316',
  '#2dd4bf',
];

const SKY_META = {
  daylight: { icon: '☀️', label: '白晝' },
  sunset: { icon: '🌅', label: '夕陽' },
  starlight: { icon: '🌌', label: '星光' },
};

const CAM_EX_LABELS = {
  squat: '深蹲',
  jumping_jack: '開合跳',
  arm_raise: '雙手上舉',
  neck_stretch: '肩頸伸展',
  march: '原地踏步',
};

const ISLAND_EASTER_LINES = {
  pet: [
    '主人～今天喝水了沒？我盯著你喔，杯子拿起來',
    '加班加到狐狸都心疼，起來伸個懶腰好不好',
    '摸摸我可以，熬夜不行，這是護肝守護狐的規矩',
    '你的肝在偷偷跟我告狀，說它想下班休息了',
    '今天運動了嗎？沒有的話我就要開始碎碎念了',
    '乖，喝口水再繼續拚，我陪你一起守護肝臟',
  ],
  boss: [
    '哼，就憑你們也想打敗我？先去睡飽再來吧',
    '來啊，今晚陪我一起熬夜加班，保證超刺激',
    '沙發那麼舒服，幹嘛跟我過不去，躺下吧',
    '我才沒有在怕，你們的連勝遲早會斷在我手上',
    '手搖全糖加珍珠，不來一杯對得起自己嗎',
    '打我之前先問問你的肝，它說它想投降了',
  ],
  facility: [
    '營火燒得正旺，今晚的疲勞就先放這裡烤一烤',
    '溫泉泡下去，加班的怨氣都跟著蒸氣飄走了',
    '秘境小歇站：社畜專屬，躺五分鐘不算偷懶',
    '在這裡深呼吸，明天的會議我們明天再煩惱',
    '星空這麼美，不打卡紀錄一下對得起這片夜嗎',
    '休息是為了走更遠的路，肝臟表示非常同意',
  ],
  teammate: [
    '嗨！今天也準時上島，你的連勝我幫你盯著',
    '剛才那組深蹲超帥，我在旁邊都看呆了',
    '下班一起伸展十分鐘，肩頸僵硬退散退散',
    '你今天打魔王的傷害爆表，全隊都靠你了',
    '走啦走啦，喝水時間到，我陪你一起去裝水',
    '這週你超拚的，頒獎典禮我先幫你留個位子',
  ],
};

const lastEasterIdx = {};
function pickEasterLine(category) {
  const pool = ISLAND_EASTER_LINES[category] || ISLAND_EASTER_LINES.pet;
  if (!pool.length) return '';
  let idx = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && idx === lastEasterIdx[category]) {
    idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
  }
  lastEasterIdx[category] = idx;
  return pool[idx];
}

const CHEER_COLORS = {
  '💪': '#38bdf8',
  '🔥': '#f97316',
  '❤️': '#fb7185',
  '🌟': '#fbbf24',
};

const CHARACTER_STYLE_LIST = [
  { id: 'explorer', icon: '🧭', label: '探險家' },
  { id: 'runner', icon: '🏃', label: '疾風跑者' },
  { id: 'yogi', icon: '🧘', label: '禪風大師' },
  { id: 'lifter', icon: '🏋️', label: '鋼鐵巨力' },
  { id: 'cat', icon: '🐱', label: '活力貓耳俠' },
  { id: 'knight', icon: '🛡️', label: '肝膽騎士' },
];

const GEAR_GLIDER_LIST = [
  { id: 'sun_gold', label: '☀️ 黃金太陽翼' },
  { id: 'seraph_feather', label: '🪽 聖光六翼羽翼' },
  { id: 'phoenix_flame', label: '🔥 烈焰鳳凰之翼' },
  { id: 'celestial_star', label: '🌌 星海極光蝶翼' },
  { id: 'cyber_mecha', label: '⚡ 賽博雷射光翼' },
  { id: 'sakura_butterfly', label: '🌸 櫻吹雪幻蝶翼' },
];

const GEAR_BACK_LIST = [
  { id: 'none', label: '無' },
  { id: 'angel_wings', label: '🪽 天使光翼' },
  { id: 'royal_cape', label: '🧣 皇家披風' },
  { id: 'cyber_wings', label: '⚡ 霓虹星翼' },
  { id: 'sakura_aura', label: '🌸 櫻花光環' },
  { id: 'gift_sack', label: '🎁 聖誕禮物袋' },
  { id: 'snowflake_aura', label: '❄️ 極光雪花光環' },
  { id: 'firework_cape', label: '🎆 跨年煙火披風' },
  { id: 'phoenix_wings', label: '🔥 鳳凰烈焰翼', legendary: true },
];

const GEAR_HAND_LIST = [
  { id: 'none', label: '無' },
  { id: 'star_staff', label: '🪄 星辰法杖' },
  { id: 'sun_blade', label: '⚔️ 烈陽聖劍' },
  { id: 'gold_dumbbells', label: '🏋️ 黃金雙啞鈴' },
  { id: 'lantern', label: '🏮 秘境提燈' },
  { id: 'candy_cane', label: '🍬 巨型拐杖糖' },
  { id: 'sparkler_wand', label: '🪄 2027 許願仙女棒' },
  { id: 'golden_drumstick', label: '🍗 黃金雞腿法杖', legendary: true },
];

const GEAR_HEAD_LIST = [
  { id: 'default', label: '預設' },
  { id: 'gold_crown', label: '👑 傳說金冠' },
  { id: 'star_halo', label: '😇 聖光頭環' },
  { id: 'flower_wreath', label: '💐 精靈花冠' },
  { id: 'cyber_visor', label: '🕶️ 未來光鏡' },
  { id: 'santa_hat', label: '🎅 聖誕老人帽' },
  { id: 'sunrise_crown', label: '🌅 元旦日出冠冕' },
  { id: 'star_tiara', label: '🌟 星海傳說皇冠', legendary: true },
];

function getStyleMeta(styleId) {
  return CHARACTER_STYLE_LIST.find((s) => s.id === styleId) || CHARACTER_STYLE_LIST[0];
}

const ISLAND_THEME_LIST = [
  { id: 'newyear', icon: '🎆', label: '2027 跨年煙火', sub: '滿天煙火・祈福天燈・金紅慶典' },
  { id: 'emerald', icon: '🏝️', label: '翡翠群島', sub: '青翠草地・碧藍海' },
  { id: 'sakura', icon: '🌸', label: '櫻花溫泉鄉', sub: '粉紅花海・落櫻紛飛' },
  { id: 'glacier', icon: '❄️', label: '極光雪境', sub: '銀白冰原・雪花飄落' },
  { id: 'oasis', icon: '🏜️', label: '黃金沙漠綠洲', sub: '金色沙丘・翠綠湖泊' },
  { id: 'christmas', icon: '🎄', label: '聖誕雪夜', sub: '3D飄雪・星樹・雪橇' },
];

const TREE_STAGES = [
  {
    stage: 1,
    title: '沉睡微光',
    minEnergy: 0,
    nextEnergy: 150,
    desc: '巨樹尚在薄霧中沉睡。記錄第一場運動或送出鼓勵，讓微光照亮樹根！',
  },
  {
    stage: 2,
    title: '嫩芽初醒',
    minEnergy: 150,
    nextEnergy: 400,
    desc: '團隊的汗水滲入大地，翠綠枝葉開始甦醒，樹冠傳來陣陣清風。',
  },
  {
    stage: 3,
    title: '繁花綻放',
    minEnergy: 400,
    nextEnergy: 800,
    desc: '金色花瓣與光塵在巨樹周圍緩緩飄落，你們的節奏已喚醒整座群島！',
  },
  {
    stage: 4,
    title: '黃金星樹',
    minEnergy: 800,
    nextEnergy: null,
    desc: '傳說中的滿級生命巨樹！燦爛金光直衝星海，護肝小隊已成群島傳奇！',
  },
];

const LORE_TABLETS = [
  {
    id: 1,
    tag: '石碑 I · 巨樹祭壇',
    location: '巨樹祭壇旁',
    hint: '藏在東方高地「生命巨樹」的石碑祭壇周圍…',
    title: '《夜半螢幕的封印》',
    body: '「古卷記載：每當午夜鐘聲響起，若旅人仍凝視著發光的方磚，熬夜爆肝魔便會悄悄吸走明日的靈氣。\n\n放下手機、蓋上被子，讓肝膽在星光下安靜修復——這正是所有勇者最強大的第一道護盾。」',
  },
  {
    id: 2,
    tag: '石碑 II · 鏡面湖畔',
    location: '鏡面湖畔',
    hint: '在倒映天空的碧藍淺灘邊，靜靜佇立著一座微光石碑…',
    title: '《湖水與深呼吸》',
    body: '「當雙肩因加班而沉重如山，不妨走向鏡面湖畔，喝下一口清澈的白開水，代替全糖手搖的幻術。\n\n吸氣四秒、吐氣六秒，轉動僵硬的肩頸——你會發現，湖面與心境原來同樣清透。」',
  },
  {
    id: 3,
    tag: '石碑 III · 懸崖眺望台',
    location: '懸崖眺望台',
    hint: '登上俯瞰大海的微風崖邊，能望見刻著古老步數的石碑…',
    title: '《多走一站的秘密》',
    body: '「浮空群島從來不是靠一步登天解鎖的。\n\n提早一站下車散步、走兩層樓梯、或睡前伸展五分鐘——古代探險家把這些微小卻真實的步伐，稱為『連勝的火種』。」',
  },
  {
    id: 4,
    tag: '石碑 IV · 探險步道口',
    location: '探險步道口',
    hint: '順著發光石板步道前行，在營地與機關門之間尋找…',
    title: '《拉起卡關的旅伴》',
    body: '「獨自前行的人容易在第三個雨天停下腳步；但只要有一位同伴遞來一句『動個五分鐘也算贏』，熄滅的營火就會重新燃起。\n\n在天際群島，拉朋友一把，與自己流汗同樣珍貴。」',
  },
  {
    id: 5,
    tag: '石碑 V · 星光山脊',
    location: '星光山脊',
    hint: '在島嶼高處迎向星海的山脊上，封存著最後一篇手札…',
    title: '《黃金巨樹的甦醒》',
    body: '「世界健康圖書館的最後一頁寫著：巨樹並非靠魔法成長，而是靠你們一張張流汗的照片、一次次擊退爆肝怪獸的共鬥。\n\n當金色葉片飄滿天際，請記得——真正被喚醒的，是更健康、更自由的你們自己。」',
  },
];

const $ = (id) => document.getElementById(id);

const LAST_ROOM_STORAGE_KEY = 'skycrest_last_room';

function resolveInitialRoomCode() {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = (params.get('room') || '').trim().toUpperCase();
    if (fromUrl) return fromUrl;
    const saved = (localStorage.getItem(LAST_ROOM_STORAGE_KEY) || '').trim().toUpperCase();
    if (saved) return saved;
  } catch {
    // ignore
  }
  return getRoomCodeFromUrl(DEFAULT_ROOM_CODE);
}

function saveLastRoomCode(code) {
  if (!code) return;
  try {
    localStorage.setItem(LAST_ROOM_STORAGE_KEY, code);
  } catch {
    // ignore
  }
}

// ============================================================================
// App State
// ============================================================================
const state = {
  roomCode: resolveInitialRoomCode(),
  room: null,
  offline: false,
  activeMemberId: null,
  skyPreset: 'daylight',
  cameraMode: 'follow',
  activeSheet: null, // 'team' | 'workout' | 'room' | 'mystery' | null
  focusedMemberId: null,
  cheerTargetId: null,
  cheerEmoji: '💪',
  selectedExercise: '跑步',
  selectedColor: AVATAR_COLORS[0],
  collectedCrystals: 0,
  glideControlsOpen: false,
  // Timer state (wall-clock anchored + persisted across screen lock / reload)
  timerMode: 'up', // 'up' | 'down'
  timerRunning: false,
  timerStartedAtMs: null,
  timerBaseElapsedSec: 0,
  timerElapsedSec: 0,
  timerCountdownTotalSec: 300,
  timerRemainingSec: 300,
  timerIntervalId: null,
  // Camera counter state
  camExercise: 'squat',
  camController: null,
  camReps: 0,
  // Workout photo & mystery state
  pendingPhotoFile: null,
  pendingPhotoDataUrl: null,
  lightboxWorkoutId: null,
  focusedMysteryChapterId: null,
  mysteryHints: {},
  selectedWeek: 'all',
  // Character style & Island Chat state
  selectedJoinStyle: 'explorer',
  selectedCreateStyle: 'explorer',
  chatReplyTo: null, // { memberId, memberName } | null
  seenMessageIds: new Set(),
  lastPlayerPose: null,
  bossTab: 'raid', // 'raid' | 'quests'
  ecoMode: (() => {
    try {
      return localStorage.getItem('skycrest_eco_mode') === '1';
    } catch {
      return false;
    }
  })(),
};

const virtualInput = { moveX: 0, moveY: 0, jump: false, boost: false, descend: false };

// ============================================================================
// Three.js Scene, Renderer, World, Player, Audio
// ============================================================================
const canvas = $('game-canvas');
let webglUnavailable = false;

function createSafeRenderer(targetCanvas) {
  try {
    return new THREE.WebGLRenderer({
      canvas: targetCanvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch (e1) {
    console.warn('[Skycrest] High-perf WebGL failed, retrying default WebGL:', e1);
  }
  try {
    return new THREE.WebGLRenderer({
      canvas: targetCanvas,
      antialias: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    });
  } catch (e2) {
    console.warn('[Skycrest] WebGL unavailable, running in 2D UI fallback mode:', e2);
    webglUnavailable = true;
    return {
      isFallback: true,
      domElement: targetCanvas,
      shadowMap: { enabled: false, type: THREE.PCFSoftShadowMap, needsUpdate: false },
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1.08,
      outputColorSpace: THREE.SRGBColorSpace,
      setPixelRatio() {},
      setSize() {},
      render() {},
    };
  }
}

const renderer = createSafeRenderer(canvas);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = !webglUnavailable;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  58,
  window.innerWidth / Math.max(1, window.innerHeight),
  0.1,
  600
);

const world = createWorld(scene);
const audio = createAudioManager();
const player = createPlayerController(scene, camera, canvas, {
  handleCameraHotkey: false,
  onCameraModeChange(mode) {
    state.cameraMode = mode;
    updateCameraButton();
  },
});

// ============================================================================
// Toast & Helpers
// ============================================================================
function showToast(message, type = 'info') {
  const container = $('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type !== 'info' ? `toast-${type}` : ''}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.classList.add('toast-out');
    setTimeout(() => el.remove(), 260);
  }, 2800);
}

function formatWorkoutTimestamp(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${mi}`;
}

function formatShortWeek(weekKey) {
  if (!weekKey) return '';
  const parts = String(weekKey).split('-');
  return parts[1] || weekKey;
}

function getModeBadgeHtml(w) {
  let mainBadge = '<span class="mode-badge">⚡ 快速打卡</span>';
  if (w.mode === 'camera') {
    mainBadge = '<span class="mode-badge camera">🎥 鏡頭自動計數</span>';
  } else if (w.mode === 'timer') {
    mainBadge = '<span class="mode-badge">⏱️ 計時器</span>';
  }
  const photoBadge = w.photoDataUrl ? '<span class="mode-badge photo">📸 附照</span>' : '';
  return `${mainBadge}${photoBadge}`;
}

function canDeleteWorkout(w, me) {
  if (!me || !w) return false;
  const isAdmin = Boolean(me.isAdmin || me.id === state.room?.adminMemberId);
  return isAdmin || me.id === w.memberId;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getActiveMember() {
  if (!state.room || !state.room.members?.length) return null;
  const found = state.room.members.find((m) => m.id === state.activeMemberId);
  return found || state.room.members[0];
}

function setPersistCookie(name, value, maxAgeSec = 31536000) {
  try {
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; max-age=${maxAgeSec}; path=/; SameSite=Lax`;
  } catch {
    // ignore cookie errors
  }
}

function getPersistCookie(name) {
  try {
    const prefix = `${encodeURIComponent(name)}=`;
    const parts = (document.cookie || '').split(';');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        return decodeURIComponent(trimmed.slice(prefix.length));
      }
    }
  } catch {
    // ignore cookie errors
  }
  return null;
}

function saveActiveMemberId(code, memberId, remember = true) {
  state.activeMemberId = memberId;
  const key = `skycrest_member_${code}`;
  try {
    if (remember) {
      localStorage.setItem(key, memberId);
      sessionStorage.removeItem(key);
      setPersistCookie(key, memberId, 31536000);
    } else {
      sessionStorage.setItem(key, memberId);
      localStorage.removeItem(key);
      setPersistCookie(key, '', 0);
    }
  } catch {
    // ignore storage errors
  }
}

function loadSavedMemberId(code) {
  const key = `skycrest_member_${code}`;
  try {
    const fromSession = sessionStorage.getItem(key);
    if (fromSession) return fromSession;
    const fromLocal = localStorage.getItem(key);
    if (fromLocal) {
      // Keep cookie backup synced for iOS / LINE WebView resilience
      setPersistCookie(key, fromLocal, 31536000);
      return fromLocal;
    }
    const fromCookie = getPersistCookie(key);
    if (fromCookie) {
      localStorage.setItem(key, fromCookie);
      return fromCookie;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function clearSavedMemberId(code) {
  state.activeMemberId = null;
  const key = `skycrest_member_${code}`;
  try {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
    setPersistCookie(key, '', 0);
  } catch {
    // ignore storage errors
  }
}

function loadSavedSessionEpoch(code) {
  try {
    return Number(localStorage.getItem(`skycrest_epoch_${code}`)) || 0;
  } catch {
    return 0;
  }
}

function saveSessionEpoch(code, epoch) {
  const val = Number(epoch) || 0;
  state.knownSessionEpoch = val;
  try {
    localStorage.setItem(`skycrest_epoch_${code}`, String(val));
  } catch {
    // ignore storage errors
  }
}

function pauseSession(reason, title, desc, icon = '💤') {
  state.sessionPaused = true;
  state.sessionPauseReason = reason;
  closeSheets(true);
  const ov = $('session-pause-overlay');
  if (ov) {
    if ($('session-pause-ico')) $('session-pause-ico').textContent = icon;
    if ($('session-pause-title')) $('session-pause-title').textContent = title;
    if ($('session-pause-desc')) $('session-pause-desc').textContent = desc;
    const btn = $('btn-resume-session');
    if (btn) {
      btn.textContent =
        reason === 'forced'
          ? '🔄 重新載入最新版並進入房間'
          : reason === 'logout'
            ? '👤 重新選擇角色進入房間'
            : '⚡ 恢復連線繼續玩';
    }
    ov.classList.remove('hidden');
  }
}

function resumeSession() {
  const reason = state.sessionPauseReason;
  state.sessionPaused = false;
  state.sessionPauseReason = null;
  lastUserActivityMs = Date.now();
  $('session-pause-overlay')?.classList.add('hidden');
  if (reason === 'forced') {
    window.location.reload();
    return;
  }
  fetchRoomState(false);
  if (reason === 'logout') {
    openIdentityGate(state.room);
  }
}

function updateGatePinHint() {
  const sel = $('gate-member-select');
  const hint = $('gate-pin-hint');
  if (!sel || !hint || !state.room) return;
  const m = (state.room.members || []).find((x) => x.id === sel.value);
  if (!m) {
    hint.textContent = '🔒 請選擇你的名字或下方建立新帳號';
    return;
  }
  hint.textContent = m.hasPin
    ? `🔒「${m.name}」已鎖定帳號，請輸入你的 4 位數字專屬密碼`
    : `🆕「${m.name}」尚未設定密碼：本次輸入的 4 位數字將成為你的專屬密碼（之後只有你能登入！）`;
}

function showGateError(msg) {
  const el = $('gate-error-msg');
  if (!el) return;
  if (!msg) {
    el.textContent = '';
    el.classList.add('hidden');
  } else {
    el.textContent = `⚠️ ${msg}`;
    el.classList.remove('hidden');
  }
}

let lastGateMembersSig = '';

function openIdentityGate(room) {
  const ov = $('identity-gate-overlay');
  if (!ov || !room) return;
  const alreadyOpen = !ov.classList.contains('hidden');
  if (!alreadyOpen) {
    closeSheets(true);
    showGateError('');
  }
  if ($('gate-room-title')) {
    $('gate-room-title').textContent = `歡迎上島「${room.name || room.code}」！`;
  }
  const sel = $('gate-member-select');
  const members = room.members || [];
  const membersSig = members.map((m) => `${m.id}:${m.name}:${m.hasPin ? 1 : 0}:${m.isAdmin ? 1 : 0}`).join('|');
  if (sel && (!alreadyOpen || (membersSig !== lastGateMembersSig && document.activeElement !== sel))) {
    const prevVal = sel.value;
    sel.innerHTML = members
      .map(
        (m) =>
          `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}${m.isAdmin ? ' 👑' : ''}${m.hasPin ? ' 🔒' : '（未設密碼）'}</option>`
      )
      .join('');
    if (prevVal && members.some((m) => m.id === prevVal)) {
      sel.value = prevVal;
    }
    lastGateMembersSig = membersSig;
  }
  if (!alreadyOpen) {
    if ($('gate-pin-input')) $('gate-pin-input').value = '';
    ov.classList.remove('hidden');
  }
  updateGatePinHint();
}

function closeIdentityGate() {
  showGateError('');
  $('identity-gate-overlay')?.classList.add('hidden');
}

function updateUrlRoomParam(code) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    window.history.replaceState({}, '', url.toString());
  } catch {
    // ignore in file:// or restricted contexts
  }
}

function getShareableUrl() {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('room', state.roomCode);
    url.searchParams.set('openExternalBrowser', '1');
    return url.toString();
  } catch {
    return `?room=${encodeURIComponent(state.roomCode)}&openExternalBrowser=1`;
  }
}

async function copyInviteLink() {
  const shareUrl = getShareableUrl();
  const roomName = state.room?.name || state.roomCode;
  const text = shareUrl;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    audio.playUiTap();
    showToast(`🔗 已複製「${roomName}」邀請連結，快貼到 LINE 找朋友！`, 'success');
  } catch {
    showToast(`房間代碼：${state.roomCode}`, 'info');
  }
}

function applyEcoMode(enabled, silent = false) {
  state.ecoMode = Boolean(enabled);
  try {
    localStorage.setItem('skycrest_eco_mode', state.ecoMode ? '1' : '0');
  } catch {
    // ignore
  }
  renderer.setPixelRatio(state.ecoMode ? 0.9 : Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.shadowMap.enabled = !state.ecoMode;
  renderer.shadowMap.needsUpdate = true;
  world.setEcoMode?.(state.ecoMode);

  const btn = $('btn-eco-mode');
  const icon = $('eco-icon');
  const label = $('eco-label');
  if (btn) btn.classList.toggle('active', state.ecoMode);
  if (icon) icon.textContent = state.ecoMode ? '🔋' : '🌿';
  if (label) label.textContent = state.ecoMode ? '省電開' : '省電關';

  if (!silent) {
    audio.playUiTap();
    showToast(
      state.ecoMode
        ? '🔋 已開啟省電模式（降低渲染倍率與陰影）'
        : '🌿 已關閉省電模式（恢復完整畫質）'
    );
  }
  return state.ecoMode;
}

// ============================================================================
// Sky & Camera Controls
// ============================================================================
const SKY_EXPOSURE = {
  daylight: 1.06,
  sunset: 0.98,
  starlight: 1.04,
};

function applySkyPreset(presetName, silent = false) {
  const valid = SKY_PRESETS.includes(presetName) ? presetName : SKY_PRESETS[0];
  const applied = world.setSkyPreset(valid) || valid;
  state.skyPreset = applied;
  renderer.toneMappingExposure = SKY_EXPOSURE[applied] ?? 1.08;
  document.body.dataset.sky = applied;
  const meta = SKY_META[applied] || SKY_META.daylight;
  $('sky-icon').textContent = meta.icon;
  $('sky-label').textContent = meta.label;
  audio.setBgmMood(state.room?.islandTheme === 'christmas' ? 'christmas' : applied);
  if (!silent) {
    audio.playUiTap();
    showToast(`${meta.icon} 已切換天色：${meta.label}`);
  }
  return applied;
}

function cycleSkyPreset() {
  const idx = SKY_PRESETS.indexOf(state.skyPreset);
  const next = SKY_PRESETS[(idx + 1) % SKY_PRESETS.length];
  return applySkyPreset(next);
}

function updateCameraButton() {
  $('camera-label').textContent = state.cameraMode === 'orbit' ? '環繞' : '跟隨';
}

function toggleCamera() {
  state.cameraMode = player.toggleCameraMode();
  updateCameraButton();
  audio.playUiTap();
  showToast(state.cameraMode === 'orbit' ? '🎥 切換為 360° 環繞視角' : '🎥 切換為滑翔跟隨視角');
}

// ============================================================================
// Sheet Management
// ============================================================================
function setHudMoreOpen(open) {
  const menu = $('hud-more-menu');
  const btn = $('btn-hud-more');
  if (!menu || !btn) return;
  const next = Boolean(open);
  menu.classList.toggle('open', next);
  btn.setAttribute('aria-expanded', String(next));
}

function openSheet(name) {
  setHudMoreOpen(false);
  closeSheets(true);
  const resolvedName = name === 'quests' ? 'boss' : name;
  state.activeSheet = resolvedName;
  const sheetEl = $(`sheet-${resolvedName}`);
  if (!sheetEl) return;
  $('sheet-backdrop').classList.add('open');
  sheetEl.classList.add('open');
  sheetEl.setAttribute('aria-hidden', 'false');
  audio.playUiTap();

  if (resolvedName === 'team') renderTeamSheet();
  if (resolvedName === 'workout') renderWorkoutSheet();
  if (resolvedName === 'room') renderRoomSheet();
  if (resolvedName === 'mystery') renderMysterySheet();
  if (resolvedName === 'boss') {
    switchBossTab(name === 'quests' ? 'quests' : state.bossTab || 'raid', true);
    renderBossSheet();
    renderQuestsAndPet();
  }
  if (resolvedName === 'journal') renderJournalSheet();
  if (resolvedName === 'chat') {
    markChatMessagesSeen();
    renderChatSheet(true);
  }
}

function closeSheets(silent = false) {
  if (state.camController) {
    stopCameraCounterUI();
  }
  state.activeSheet = null;
  $('sheet-backdrop').classList.remove('open');
  document.querySelectorAll('.sheet.open').forEach((el) => {
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
  });
  if (!silent) audio.playUiTap();
}

// ============================================================================
// Room Data Sync & HUD Rendering
// ============================================================================
function applyRoomData(data) {
  if (!data) return;
  const room = data.room || data;
  if (!room || !room.code) return;

  state.room = room;
  state.roomCode = room.code;
  state.offline = Boolean(data.offline);
  saveLastRoomCode(room.code);

  // Detect admin force-logout epoch bump
  const serverEpoch = Number(room.sessionEpoch) || 0;
  const localEpoch = state.knownSessionEpoch || loadSavedSessionEpoch(room.code);
  if (serverEpoch > 0) {
    if (localEpoch > 0 && serverEpoch > localEpoch) {
      saveSessionEpoch(room.code, serverEpoch);
      // Keep remembered account intact so users can 1-tap reload without re-typing their PIN
      pauseSession(
        'forced',
        '👑 管理員已更新房間連線',
        '點擊下方按鈕重新載入最新版，系統會自動記住你的帳號免重打密碼！',
        '🔄'
      );
      return;
    }
    if (serverEpoch !== localEpoch) {
      saveSessionEpoch(room.code, serverEpoch);
    }
  }

  const savedId = loadSavedMemberId(room.code);
  const members = room.members || [];
  if (savedId && members.some((m) => m.id === savedId)) {
    state.activeMemberId = savedId;
    closeIdentityGate();
  } else if (room.code === DEFAULT_ROOM_CODE && members.length > 0) {
    // Allow instant demo preview on DEMO01 without blocking
    saveActiveMemberId(room.code, members[0].id);
    closeIdentityGate();
  } else {
    // Never silently auto-login into admin ("水果") on real rooms!
    state.activeMemberId = null;
    if (!state.sessionPaused) {
      openIdentityGate(room);
    }
  }

  const discoveredCount = room.mysteries?.discoveredRelics?.length || 0;
  if (discoveredCount > state.collectedCrystals) {
    state.collectedCrystals = discoveredCount;
  }

  world.syncTeamState(room);
  world.syncNewYearWishes?.(room.newYearWishes || []);
  const activeMeForGlider = getActiveMember();
  if (activeMeForGlider && player.setGliderSkin) {
    player.setGliderSkin(activeMeForGlider.avatarGear?.glider || 'sun_gold');
  }
  renderTopHud();
  if (state.activeSheet === 'team') renderTeamSheet();
  if (state.activeSheet === 'workout') renderWorkoutSheet();
  if (state.activeSheet === 'room') renderRoomSheet();
  if (state.activeSheet === 'mystery') renderMysterySheet();
  if (state.activeSheet === 'boss') {
    renderBossSheet();
    renderQuestsAndPet();
  }
  if (state.activeSheet === 'journal') renderJournalSheet();
  if (state.activeSheet === 'chat') {
    markChatMessagesSeen();
    renderChatSheet(false);
  }
  if (state.lightboxWorkoutId) renderLightboxSocial();
}

async function fetchRoomState(showError = false) {
  try {
    const res = await getRoom(state.roomCode, state.activeMemberId || '', state.lastPlayerPose);
    applyRoomData(res);
  } catch (err) {
    if (showError) {
      showToast(`無法讀取房間 ${state.roomCode}：${err.message || '請稍後再試'}`, 'warn');
    }
  }
}

function renderTopHud() {
  const room = state.room;
  if (!room) return;

  $('room-label').textContent = room.name || room.code;
  $('conn-dot').classList.toggle('offline', state.offline);

  const energy = room.teamEnergy || 0;
  const unlocked = room.unlockedIslands || 1;
  const thresholds = room.islandThresholds || ISLAND_THRESHOLDS;
  const nextThreshold = room.nextIslandEnergy ?? thresholds[unlocked] ?? thresholds[thresholds.length - 1];
  const prevThreshold = thresholds[Math.max(0, unlocked - 1)] || 0;

  $('island-counter').textContent = `${unlocked}/4 浮空島`;
  if (unlocked >= 4) {
    $('energy-value').textContent = `${energy}⚡ 全解鎖`;
    $('energy-bar-fill').style.width = '100%';
  } else {
    $('energy-value').textContent = `${energy} / ${nextThreshold} 能量`;
    const span = Math.max(1, nextThreshold - prevThreshold);
    const pct = Math.max(4, Math.min(100, ((energy - prevThreshold) / span) * 100));
    $('energy-bar-fill').style.width = `${pct.toFixed(1)}%`;
  }

  $('crystal-counter').textContent = `💎 ${state.collectedCrystals}/8`;

  // Stuck count badge on bottom bar
  const stuckCount =
    typeof room.stuckCount === 'number'
      ? room.stuckCount
      : (room.members || []).filter((m) => m.isStuck || m.autoStuck || m.isManualStuck).length;
  const badge = $('stuck-badge');
  if (stuckCount > 0) {
    badge.textContent = String(stuckCount);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }

  // Mystery clues / ready badge on bottom bar
  const mBadge = $('mystery-badge');
  const mysteries = room.mysteries;
  if (mBadge && mysteries) {
    const hasReady = (mysteries.chapters || []).some((ch) => ch.readyToSolve && !ch.solved);
    if (mysteries.allSolved) {
      mBadge.textContent = '✓';
      mBadge.classList.remove('hidden', 'ready');
    } else if (mysteries.cluesFound > 0 || hasReady) {
      mBadge.textContent = hasReady ? '!' : String(mysteries.cluesFound);
      mBadge.classList.remove('hidden');
      mBadge.classList.toggle('ready', hasReady);
    } else {
      mBadge.classList.add('hidden');
    }
  }

  // Chat unread badge on bottom bar
  const chatBadge = $('chat-badge');
  if (chatBadge) {
    const msgs = room.messages || [];
    const unread = msgs.filter((msg) => msg.id && !state.seenMessageIds.has(msg.id)).length;
    if (unread > 0 && state.activeSheet !== 'chat') {
      chatBadge.textContent = unread > 9 ? '9+' : String(unread);
      chatBadge.classList.remove('hidden');
    } else {
      chatBadge.classList.add('hidden');
    }
  }

  // Journal buildable dot on top-right HUD
  const jDot = $('journal-dot');
  if (jDot) {
    const anyBuildable = (room.facilities?.items || []).some((f) => f.canBuild);
    jDot.classList.toggle('hidden', !anyBuildable);
  }

  // Daily Quests claimable dot next to Boss HP strip
  const qDot = $('quests-dot');
  const dq = room.dailyQuests;
  if (qDot && dq) {
    const anyClaimable =
      Boolean(dq.canClaimChest) ||
      (dq.items || []).some((q) => q.completed && !q.claimed);
    qDot.classList.toggle('hidden', !anyClaimable);
  }

  // Top Weekly Boss HP Strip
  const boss = room.weeklyBoss;
  const bossBtn = $('btn-boss-hud');
  if (bossBtn && boss) {
    const defeated = Boolean(boss.defeated);
    const maxHp = Math.max(1, boss.maxHp || 1);
    const curHp = Math.max(0, boss.currentHp ?? 0);
    const hpPct = defeated ? 100 : Math.max(0, Math.min(100, (curHp / maxHp) * 100));
    bossBtn.classList.toggle('defeated', defeated);
    $('boss-hud-fill').classList.toggle('defeated', defeated);
    $('boss-hud-fill').style.width = `${hpPct.toFixed(1)}%`;
    $('boss-hud-name').textContent = defeated ? `🏆 ${boss.name}` : `👾 ${boss.name}`;
    $('boss-hud-hp').textContent = defeated ? '本週魔王已擊敗！' : `${curHp}/${maxHp} HP`;
  }

  renderHolidayBanner(room);
}

function formatHolidayCountdownShort(adv) {
  if (!adv) return '🎆 2027 跨年慶典';
  if (adv.phase === 'newyear') {
    const md = String(adv.todayKey || '').slice(5);
    if (md === '12-29') return '🎆 2027 跨年倒數 2 天';
    if (md === '12-30') return '🎆 2027 跨年倒數 1 天';
    if (md === '12-31') return '🎆 2027 跨年夜煙火大典';
    if (md === '01-01') return '🌅 2027 元旦快樂！新年第一動';
    return '🎆 2027 跨年元旦慶典';
  }
  const d = Number(adv.daysUntilChristmas);
  if (d > 1) return `⏳ 距聖誕還有 ${d} 天`;
  if (d === 1) return '🌟 明天就是聖誕節！平安夜';
  if (d === 0) return '🎅 今天是聖誕節！領超級大禮包';
  if (d >= -3) return `🎉 聖誕後第 ${Math.abs(d)} 天慶典`;
  return '🎆 2027 跨年慶典';
}

function renderHolidayBanner(room) {
  const xmasBannerText = $('holiday-banner-text');
  if (!xmasBannerText || !room) return;
  const me = getActiveMember();
  const isXmas = room.islandTheme === 'christmas';
  const adv = room.holidayAdvent || {};
  const isNewYear = adv.phase === 'newyear';
  const habits = room.todayHabits || {};
  const myHolidayGift = Boolean(
    me && (habits.holidayGiftByMember?.[me.id] || (adv.claimedByMember?.[me.id] || []).includes(adv.todayKey))
  );
  const todayGift = adv.todayGift || { icon: '🎆', title: '今日跨年驚喜', energy: 40 };
  const cdText = formatHolidayCountdownShort(adv);

  if (isNewYear) {
    if (!myHolidayGift) {
      xmasBannerText.textContent = `${cdText} · 點此拆「${todayGift.icon} ${todayGift.title}」(+${todayGift.energy}) ＆寫 2027 許願牆`;
    } else {
      const myDays = me ? (adv.claimedByMember?.[me.id] || []).length : 0;
      xmasBannerText.textContent = `${cdText} · 今日已拆「${todayGift.icon}」· 累積 ${myDays} 天（點此放煙火＆許願）`;
    }
    return;
  }

  if (!isXmas) {
    xmasBannerText.textContent = `${cdText} · 點擊開啟飄雪與「${todayGift.icon} ${todayGift.title}」`;
  } else if (!myHolidayGift) {
    xmasBannerText.textContent = `${cdText} · 點此拆今日「${todayGift.icon} ${todayGift.title}」(+${todayGift.energy})`;
  } else {
    const myDays = me ? (adv.claimedByMember?.[me.id] || []).length : 0;
    xmasBannerText.textContent = `🎄 今日已拆「${todayGift.icon}」· 已累積 ${myDays} 天（全隊 ${adv.totalTeamGifts || habits.teamHolidayGiftCount || 0} 份）`;
  }
}

// ============================================================================
// Sheet 1: Team Progress & Stuck Board
// ============================================================================
function renderWeeklyAwards(room) {
  const card = $('weekly-awards-card');
  const grid = $('weekly-awards-grid');
  if (!card || !grid) return;

  const awards = Array.isArray(room?.weeklyAwards) ? room.weeklyAwards : [];
  if (awards.length === 0) {
    card.classList.add('hidden');
    grid.innerHTML = '';
    return;
  }

  card.classList.remove('hidden');
  grid.innerHTML = awards
    .map(
      (a) => `
      <div class="award-tile" title="${escapeHtml(a.subtitle || '')}">
        <div class="award-tile-top">
          <span class="award-tile-title">${escapeHtml(a.icon || '🏆')} ${escapeHtml(a.title || '')}</span>
          <span class="award-tile-metric">${escapeHtml(a.metricText || '')}</span>
        </div>
        <div class="award-tile-winner">
          <span class="award-winner-dot" style="background:${escapeHtml(a.winnerColor || '#38bdf8')};"></span>
          <span>${escapeHtml(a.winnerName || '夥伴')}</span>
        </div>
        <div class="award-tile-quote">${escapeHtml(a.quote || '')}</div>
      </div>`
    )
    .join('');
}

function renderTeamSheet() {
  const room = state.room;
  if (!room) return;
  renderWeeklyAwards(room);
  const me = getActiveMember();

  // My status card
  if (me) {
    const myStuck = Boolean(me.isStuck || me.isManualStuck || me.autoStuck);
    $('my-status-title').textContent = `我的身份：${me.name}（連續 ${me.streakDays || 0} 天）`;
    $('my-status-sub').textContent = myStuck
      ? `目前狀態：⚠️ 卡關中 — ${me.stuckNote || me.stuckReason || '等待同伴拉一把'}`
      : `本週累積 ${me.weeklyMinutes || 0} / ${me.weeklyGoalMins || 120} 分鐘，繼續保持！`;
    const toggleBtn = $('btn-toggle-my-stuck');
    if (me.isManualStuck) {
      toggleBtn.textContent = '✅ 我已突破卡關';
      toggleBtn.className = 'btn btn-sm btn-primary';
    } else {
      toggleBtn.textContent = '🙋 我卡關了 / 舉手求救';
      toggleBtn.className = 'btn btn-sm btn-danger';
    }
  }

  // Sort members so stuck friends appear first for quick help
  const members = [...(room.members || [])].sort((a, b) => {
    const aStuck = a.isStuck || a.autoStuck || a.isManualStuck ? 1 : 0;
    const bStuck = b.isStuck || b.autoStuck || b.isManualStuck ? 1 : 0;
    return bStuck - aStuck;
  });

  const listEl = $('team-list');
  listEl.innerHTML = '';
  const meIsAdmin = Boolean(me && (me.isAdmin || me.id === room.adminMemberId));

  for (const m of members) {
    const isMe = me && m.id === me.id;
    const isMemberAdmin = Boolean(m.isAdmin || m.id === room.adminMemberId);
    const isStuck = Boolean(m.isStuck || m.autoStuck || m.isManualStuck);
    const goal = Math.max(1, m.weeklyGoalMins || 120);
    const mins = m.weeklyMinutes || 0;
    const pct = Math.min(100, Math.round((mins / goal) * 100));
    const initial = (m.name || '?').slice(0, 1);

    const card = document.createElement('div');
    card.className = `card ${isStuck ? 'stuck-card' : ''} ${
      state.focusedMemberId === m.id ? 'focused-card' : ''
    }`;
    card.dataset.memberId = m.id;

    const reasonText =
      m.stuckNote ||
      m.stuckReason ||
      (m.autoStuck ? '已超過 3 天未記錄運動，快送個鼓勵拉他一把！' : '');

    const styleMeta = getStyleMeta(m.avatarStyle);
    card.innerHTML = `
      <div class="member-header" data-focus-member="${escapeHtml(m.id)}">
        <div class="member-id-row">
          <span class="avatar-dot" style="background:${escapeHtml(m.avatarColor || '#38bdf8')}">${escapeHtml(initial)}</span>
          <div>
            <div class="member-name">
              <span title="${escapeHtml(styleMeta.label)}">${styleMeta.icon}</span>
              <span>${escapeHtml(m.name)}</span>
              ${m.isOnline ? '<span class="me-tag" style="background:rgba(34,197,94,0.22);color:#86efac;border:1px solid rgba(34,197,94,0.45);">🟢 在線中</span>' : ''}
              ${isMemberAdmin ? '<span class="admin-tag">👑 管理員</span>' : ''}
              ${isMe ? '<span class="me-tag">我</span>' : ''}
              ${isStuck ? '<span class="stuck-pill">⚠️ 卡關中</span>' : ''}
            </div>
            <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">
              ${escapeHtml(m.lastWorkoutSummary || '尚無近期運動紀錄')}
            </div>
          </div>
        </div>
        <span class="streak-pill">🔥 ${m.streakDays || 0} 天</span>
      </div>

      <div class="member-sub">
        <span>本週目標進度</span>
        <span>${mins} / ${goal} 分 (${pct}%)</span>
      </div>
      <div class="progress-track" style="margin-top:5px;">
        <div class="progress-fill" style="width:${pct}%;"></div>
      </div>

      ${reasonText ? `<div class="stuck-reason-box">🆘 ${escapeHtml(reasonText)}</div>` : ''}

      ${
        Array.isArray(m.badges) && m.badges.length > 0
          ? `<div class="member-badges-row">${m.badges
              .map(
                (b) =>
                  `<span class="member-badge-pill">${escapeHtml(b.icon || '🏅')} ${escapeHtml(b.label || '')}</span>`
              )
              .join('')}</div>`
          : ''
      }

      <div class="member-actions">
        <button type="button" class="btn btn-sm" data-focus-btn="${escapeHtml(m.id)}">📍 看 3D 頭像</button>
        ${
          !isMe
            ? `<button type="button" class="btn btn-sm btn-cheer" data-cheer-btn="${escapeHtml(m.id)}">👏 送鼓勵</button>
               <button type="button" class="btn btn-sm btn-nudge" data-nudge-btn="${escapeHtml(m.id)}">📣 催促梗圖</button>`
            : ''
        }
        ${
          meIsAdmin && !isMe
            ? `<button type="button" class="btn-delete-xs" style="margin-left:auto;" data-remove-member="${escapeHtml(m.id)}" data-member-name="${escapeHtml(m.name)}">🗑️ 移除</button>`
            : ''
        }
      </div>
    `;
    listEl.appendChild(card);
  }

  // Weekly filter tabs + Photo Wall + Full Workout Log Manager
  renderWeekTabs(room);
  renderPhotoWall(room);
  renderWorkoutManageList(room);

  // Recent cheers feed
  const feedEl = $('recent-feed');
  feedEl.innerHTML = '';
  const memberById = new Map((room.members || []).map((m) => [m.id, m.name]));
  const items = [];
  for (const c of (room.cheers || []).slice(-8)) {
    const fromName = c.fromName || memberById.get(c.fromMemberId) || '同伴';
    const toName = c.toName || memberById.get(c.toMemberId) || '同伴';
    items.push({
      ts: new Date(c.createdAt || 0).getTime(),
      text: `${c.emoji || '💪'} ${fromName} 鼓勵了 ${toName}：${c.message || '加油！'}`,
    });
  }
  items.sort((a, b) => b.ts - a.ts);

  if (items.length === 0) {
    feedEl.innerHTML = '<div class="feed-item">還沒有打氣動態，快送個鼓勵給同伴吧！</div>';
  } else {
    for (const it of items.slice(0, 8)) {
      const row = document.createElement('div');
      row.className = 'feed-item';
      row.textContent = it.text;
      feedEl.appendChild(row);
    }
  }
}

function renderWeekTabs(room) {
  const tabsEl = $('photo-week-tabs');
  if (!tabsEl) return;
  const weeks = Array.isArray(room.availableWeeks) ? room.availableWeeks : [];
  if (state.selectedWeek !== 'all' && !weeks.includes(state.selectedWeek)) {
    state.selectedWeek = 'all';
  }
  const currentWeek = room.weeklyBoss?.weekKey || weeks[0] || '';

  tabsEl.innerHTML = '';
  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `chip ${state.selectedWeek === 'all' ? 'selected' : ''}`;
  allBtn.dataset.weekFilter = 'all';
  allBtn.textContent = '全部週別';
  tabsEl.appendChild(allBtn);

  for (const wk of weeks) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chip ${state.selectedWeek === wk ? 'selected' : ''}`;
    btn.dataset.weekFilter = wk;
    btn.textContent = wk === currentWeek ? `本週 ${wk}` : wk;
    tabsEl.appendChild(btn);
  }
}

function renderWorkoutManageList(room) {
  const listEl = $('workout-manage-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  const me = getActiveMember();
  const memberById = new Map((room.members || []).map((m) => [m.id, m.name]));
  const workouts = (room.workouts || [])
    .filter((w) => state.selectedWeek === 'all' || w.weekKey === state.selectedWeek)
    .slice()
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .slice(0, 25);

  if (workouts.length === 0) {
    listEl.innerHTML = '<div class="feed-item">此週別尚無運動紀錄，快去打卡累積能量吧！</div>';
    return;
  }

  for (const w of workouts) {
    const who = w.memberName || memberById.get(w.memberId) || '同伴';
    const detail =
      w.reps > 0 && w.minutes > 0
        ? `${w.minutes} 分 · ${w.reps} 下`
        : w.reps > 0
          ? `${w.reps} 下`
          : `${w.minutes} 分鐘`;
    const tsStr = formatWorkoutTimestamp(w.createdAt);
    const wkShort = formatShortWeek(w.weekKey);
    const deletable = canDeleteWorkout(w, me);

    const row = document.createElement('div');
    row.className = 'workout-log-row';
    row.dataset.workoutRow = w.id;
    row.innerHTML = `
      <div class="workout-log-top">
        <div style="font-size:13px;font-weight:700;">
          ${escapeHtml(who)} · ${escapeHtml(w.exercise)}（${escapeHtml(detail)}）
        </div>
        ${
          deletable
            ? `<button type="button" class="btn-delete-xs" data-delete-workout="${escapeHtml(w.id)}">🗑️ 刪除</button>`
            : ''
        }
      </div>
      <div class="workout-log-badges">
        ${tsStr ? `<span class="time-badge">🕒 ${escapeHtml(tsStr)}${wkShort ? ` · ${escapeHtml(wkShort)}` : ''}</span>` : ''}
        ${getModeBadgeHtml(w)}
      </div>
      ${w.note ? `<div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(w.note)}</div>` : ''}
    `;
    listEl.appendChild(row);
  }
}

const PHOTO_REACT_EMOJIS = ['🔥', '💪', '❤️'];

function renderWorkoutSocialHtml(w, me) {
  const meId = me?.id;
  const reactions = w.reactions || {};
  const comments = w.comments || [];
  const deletable = canDeleteWorkout(w, me);

  const isAdmin = Boolean(me && (me.isAdmin || me.id === state.room?.adminMemberId));
  const reactBtns =
    PHOTO_REACT_EMOJIS.map((emoji) => {
      const list = Array.isArray(reactions[emoji]) ? reactions[emoji] : [];
      const active = meId && list.includes(meId);
      return `<button type="button" class="react-btn ${active ? 'active' : ''}" data-react-workout="${escapeHtml(w.id)}" data-react-emoji="${emoji}">${emoji} <span>${list.length}</span></button>`;
    }).join('') +
    `<button type="button" class="react-btn" data-share-photo="${escapeHtml(w.id)}" title="分享或下載這張運動照">📤 分享</button>` +
    (isAdmin
      ? `<button type="button" class="react-btn" data-reassign-workout="${escapeHtml(w.id)}" title="管理員專用：將此打卡改掛給其他成員">🔄 改人</button>`
      : '') +
    (deletable
      ? `<button type="button" class="btn-delete-xs" style="margin-left:auto;" data-delete-workout="${escapeHtml(w.id)}">🗑️ 刪除</button>`
      : '');

  const commentsHtml = comments.length
    ? `<div class="photo-comments-list">${comments
        .slice(-4)
        .map(
          (c) =>
            `<div class="photo-comment-item"><strong>${escapeHtml(c.memberName || '同伴')}</strong>${escapeHtml(c.text)}</div>`
        )
        .join('')}</div>`
    : '';

  return `
    <div class="reaction-row">${reactBtns}</div>
    ${commentsHtml}
    <div class="photo-comment-form">
      <input type="text" class="input" maxlength="80" placeholder="說句鼓勵..." data-comment-input="${escapeHtml(w.id)}" />
      <button type="button" class="btn btn-primary" data-comment-send="${escapeHtml(w.id)}">送出</button>
    </div>
  `;
}

function isTypingInside(el) {
  if (!el || typeof document === 'undefined') return false;
  const active = document.activeElement;
  if (!active || !el.contains(active)) return false;
  const tag = active.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function buildWorkoutSocialSig(w, me) {
  const reactions = w.reactions || {};
  const reactSig = PHOTO_REACT_EMOJIS.map((emoji) => {
    const arr = Array.isArray(reactions[emoji]) ? reactions[emoji] : [];
    const mine = me?.id && arr.includes(me.id) ? 1 : 0;
    return `${arr.length}:${mine}`;
  }).join(',');
  const comments = w.comments || [];
  const lastComment = comments[comments.length - 1];
  const lastCommentKey = lastComment
    ? `${lastComment.id || ''}:${lastComment.memberName || ''}:${lastComment.text || ''}`
    : '';
  const deletable = canDeleteWorkout(w, me) ? 1 : 0;
  return `${w.id}|${w.memberId || ''}|${w.memberName || ''}|${deletable}|${reactSig}|${comments.length}|${lastCommentKey}`;
}

function formatWorkoutDetail(w) {
  const mins = Math.max(0, Number(w?.minutes) || 0);
  const reps = Math.max(0, Number(w?.reps) || 0);
  const repExercises = new Set(['深蹲', '開合跳']);
  if (mins > 0 && reps > 0) {
    if (!repExercises.has(w?.exercise) && reps <= 5) {
      return `${mins} 分鐘`;
    }
    return `${mins} 分鐘 · ${reps} 下`;
  }
  if (mins > 0) return `${mins} 分鐘`;
  if (reps > 0) return `${reps} 下`;
  return '已完成';
}

function renderPhotoWall(room) {
  const gridEl = $('photo-wall-grid');
  if (!gridEl) return;

  const me = getActiveMember();
  const memberById = new Map((room.members || []).map((m) => [m.id, m.name]));
  const photoWorkouts = (room.workouts || [])
    .filter(
      (w) =>
        typeof w.photoDataUrl === 'string' &&
        (w.photoDataUrl.startsWith('data:image/') || w.photoDataUrl.startsWith('/api/')) &&
        (state.selectedWeek === 'all' || w.weekKey === state.selectedWeek)
    )
    .slice()
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .slice(0, 36);

  const renderSig = `${state.selectedWeek || 'all'}|${me?.id || ''}|${photoWorkouts
    .map((w) => buildWorkoutSocialSig(w, me))
    .join(';')}`;

  // Skip rebuild when unchanged or while user is typing in a photo comment box
  if (gridEl.dataset.renderSig === renderSig || isTypingInside(gridEl)) {
    return;
  }

  // Preserve any typed comment drafts
  const draftComments = {};
  gridEl.querySelectorAll('[data-comment-input]').forEach((inp) => {
    if (inp.value) draftComments[inp.dataset.commentInput] = inp.value;
  });

  gridEl.innerHTML = '';

  if (photoWorkouts.length === 0) {
    gridEl.innerHTML =
      '<div class="feed-item">此週別還沒有運動打卡照，點擊「＋ 記錄運動」上傳照片賺 +25 能量與 +2 線索！</div>';
    gridEl.dataset.renderSig = renderSig;
    return;
  }

  for (const w of photoWorkouts) {
    const who = w.memberName || memberById.get(w.memberId) || '同伴';
    const detail = formatWorkoutDetail(w);
    const tsStr = formatWorkoutTimestamp(w.createdAt);
    const wkShort = formatShortWeek(w.weekKey);
    const timeLabel = tsStr ? `🕒 ${tsStr}${wkShort ? ` · ${wkShort}` : ''}` : '';
    const caption = `${who} · ${w.exercise}（${detail}）${tsStr ? ` · ${tsStr}` : ''}${w.note ? ` — ${w.note}` : ''}`;

    const card = document.createElement('div');
    card.className = 'photo-wall-card';
    card.dataset.workoutId = w.id;
    card.innerHTML = `
      <img class="photo-wall-img" src="${escapeHtml(w.photoDataUrl)}" alt="${escapeHtml(who)} 的運動打卡照" loading="lazy" data-open-lightbox="${escapeHtml(w.id)}" data-photo-caption="${escapeHtml(caption)}" />
      <div class="photo-wall-meta">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
          <div class="photo-wall-title">${escapeHtml(who)} · ${escapeHtml(w.exercise)}（${escapeHtml(detail)}）</div>
          ${timeLabel ? `<span class="time-badge">${escapeHtml(timeLabel)}</span>` : ''}
        </div>
        ${w.note ? `<div class="photo-wall-sub">${escapeHtml(w.note)}</div>` : ''}
        ${renderWorkoutSocialHtml(w, me)}
      </div>
    `;
    const draft = draftComments[w.id];
    if (draft) {
      const inp = card.querySelector(`[data-comment-input="${CSS.escape(w.id)}"]`);
      if (inp) inp.value = draft;
    }
    gridEl.appendChild(card);
  }
  gridEl.dataset.renderSig = renderSig;
}

function renderLightboxSocial() {
  const panel = $('lightbox-social');
  if (!panel || !state.lightboxWorkoutId || !state.room) return;
  const w = (state.room.workouts || []).find((wk) => wk.id === state.lightboxWorkoutId);
  if (!w) {
    closePhotoLightbox();
    return;
  }
  const me = getActiveMember();
  const lbSig = buildWorkoutSocialSig(w, me);
  if (panel.dataset.renderSig === lbSig || isTypingInside(panel)) {
    return;
  }
  const prevInput = panel.querySelector('[data-comment-input]');
  const draft = prevInput ? prevInput.value : '';
  panel.innerHTML = renderWorkoutSocialHtml(w, me);
  panel.dataset.renderSig = lbSig;
  if (draft) {
    const nextInput = panel.querySelector('[data-comment-input]');
    if (nextInput) nextInput.value = draft;
  }
}

async function handleReassignWorkout(workoutId) {
  const me = getActiveMember();
  const members = state.room?.members || [];
  if (!me || !workoutId || members.length === 0) return;
  const listText = members.map((m, idx) => `${idx + 1}. ${m.name}`).join('\n');
  const raw = window.prompt(`請輸入要改掛給哪位成員的編號或名字：\n${listText}`);
  if (!raw || !raw.trim()) return;
  const input = raw.trim();
  const num = Number(input);
  let target = null;
  if (Number.isInteger(num) && num >= 1 && num <= members.length) {
    target = members[num - 1];
  } else {
    target = members.find((m) => m.name === input || m.name.includes(input));
  }
  if (!target) {
    showToast('找不到對應的成員編號或名字，請重試', 'warn');
    return;
  }
  try {
    const res = await reassignWorkout(state.roomCode, workoutId, me.id, target.id);
    const gridEl = $('photo-wall-grid');
    if (gridEl) delete gridEl.dataset.renderSig;
    const lbPanel = $('lightbox-social');
    if (lbPanel) delete lbPanel.dataset.renderSig;
    applyRoomData(res);
    audio.playCrystal();
    showToast(`✅ 已將這筆運動打卡改掛給「${target.name}」！`, 'success');
  } catch (e) {
    showToast(`修改歸屬失敗：${e.message}`, 'warn');
  }
}

async function handleDeleteWorkout(workoutId) {
  const me = getActiveMember();
  if (!me || !workoutId) return;
  if (!window.confirm('確定要刪除這筆運動紀錄／照片嗎？')) return;
  try {
    const res = await deleteWorkout(state.roomCode, workoutId, me.id);
    if (state.lightboxWorkoutId === workoutId) {
      closePhotoLightbox();
    }
    applyRoomData(res);
    audio.playUiTap();
    showToast('🗑️ 已刪除該筆運動紀錄', 'info');
  } catch (e) {
    showToast(`刪除失敗：${e.message}`, 'warn');
  }
}

async function handleDeleteMember(memberId, memberName) {
  const me = getActiveMember();
  if (!me || !memberId) return;
  if (!window.confirm(`確定要將「${memberName || '此同伴'}」移出房間嗎？`)) return;
  try {
    const res = await deleteMember(state.roomCode, memberId, me.id);
    applyRoomData(res);
    audio.playUiTap();
    showToast(`已將「${memberName || '同伴'}」移出房間`, 'info');
  } catch (e) {
    showToast(`移除失敗：${e.message}`, 'warn');
  }
}

function openPhotoLightbox(workoutId, caption) {
  const lb = $('photo-lightbox');
  const w = (state.room?.workouts || []).find((wk) => wk.id === workoutId);
  if (!lb || !w || !w.photoDataUrl) return;
  state.lightboxWorkoutId = workoutId;
  $('lightbox-img').src = w.photoDataUrl;
  $('lightbox-caption').textContent = caption || '';
  renderLightboxSocial();
  lb.classList.remove('hidden');
  audio.playUiTap();
}

function closePhotoLightbox() {
  const lb = $('photo-lightbox');
  if (!lb || lb.classList.contains('hidden')) return;
  state.lightboxWorkoutId = null;
  lb.classList.add('hidden');
  $('lightbox-img').removeAttribute('src');
  const panel = $('lightbox-social');
  if (panel) {
    panel.innerHTML = '';
    delete panel.dataset.renderSig;
  }
}

async function shareWorkoutPhoto(workoutId) {
  const room = state.room;
  const w = (room?.workouts || []).find((wk) => wk.id === workoutId);
  if (!w || !w.photoDataUrl) return;

  const who = w.memberName || '同伴';
  const detail = formatWorkoutDetail(w);
  const shareUrl = getShareableUrl();
  const shareText = `🏝️ 搶救肝膽計劃打卡！${who} 完成了「${w.exercise} ${detail}」${w.note ? `（${w.note}）` : ''} 💪\n一起加入群島：${shareUrl}`;

  try {
    const res = await fetch(w.photoDataUrl);
    const blob = await res.blob();
    const ext = blob.type.includes('svg') ? 'svg' : blob.type.includes('png') ? 'png' : 'jpg';
    const file = new File([blob], `skycrest-workout.${ext}`, { type: blob.type || 'image/jpeg' });

    if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: '上島啦 · 運動打卡照',
        text: shareText,
        files: [file],
      });
      showToast('📤 已分享運動照！');
      return;
    }

    // Fallback: download image + copy share text for LINE
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skycrest-${who}-${w.exercise}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    try {
      await navigator.clipboard?.writeText(shareText);
    } catch {
      // ignore clipboard errors
    }
    showToast('📥 已下載運動照並複製打卡文字，可直接貼到 LINE 群組！');
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    showToast('分享照片失敗，可長按圖片儲存分享', 'warn');
  }
}

async function handleWorkoutReact(workoutId, { emoji, comment }) {
  const me = getActiveMember();
  if (!me || !workoutId) return;
  try {
    const res = await reactToWorkout(state.roomCode, workoutId, {
      memberId: me.id,
      emoji,
      comment,
    });
    const gridEl = $('photo-wall-grid');
    if (gridEl) delete gridEl.dataset.renderSig;
    const lbPanel = $('lightbox-social');
    if (lbPanel) delete lbPanel.dataset.renderSig;
    applyRoomData(res);
    audio.playCheer();
    if (res.bossDamage?.damage > 0) {
      world.triggerBossHit?.(false);
    }
    if (comment) {
      if (res.bossDamage?.bossDefeatedNow) {
        audio.playIslandUnlock();
        launchConfetti();
        showToast(`🏆 留言助攻最後一擊！擊敗本週魔王「${res.bossDamage.bossName}」！`, 'cheer');
      } else if (res.newlyUnlockedIsland) {
        audio.playIslandUnlock();
        showToast(`🏝️ 暖心留言解鎖第 ${res.newlyUnlockedIsland} 座浮空島！（+2 能量）`, 'success');
      } else {
        showToast('💬 留言已送出！團隊能量 +2', 'cheer');
      }
    }
  } catch (e) {
    showToast(`互動失敗：${e.message}`, 'warn');
  }
}

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const CARD_FONT = '-apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif';

const PALETTE_NORMAL = {
  bgTop: '#244b7a',
  bgBottom: '#0b152a',
  card: 'rgba(13, 27, 48, 0.84)',
  cardBorder: 'rgba(255, 255, 255, 0.18)',
  accent: '#FFD166',
  danger: '#FF6B6B',
  safe: '#4ADE80',
  textMain: '#FFFFFF',
  textSub: '#A8C5E0',
  snow: null,
};

const PALETTE_XMAS = {
  bgTop: '#0F3D2E',
  bgBottom: '#5C1A1A',
  card: 'rgba(20, 40, 30, 0.86)',
  cardBorder: 'rgba(255, 215, 130, 0.38)',
  accent: '#FFD700',
  danger: '#FF5252',
  safe: '#69F0AE',
  textMain: '#FFF8E7',
  textSub: '#C8E6C9',
  snow: '#FFFFFF',
};

const DANGER_ZONE_LINES = [
  '{name} 正在請客危險區邊緣試探，飲料錢先準備好',
  '本週墊底：{name}，珍奶基金默默累積中',
  '{name} 的肝在抗議，錢包在顫抖',
  '危險區居民 {name}，再不動就要請全隊喝飲料啦',
  '{name} 距離請客只差一次偷懶',
];

const NAG_LINES_INACTIVE = [
  '{name}，你的守護獸已經 {days} 天沒吃飯了，牠看我的眼神都不對了',
  '報告 {name}：你的肝已連續 {days} 天加班，申請外派運動紓壓',
  '{name} 你再不出現，{days} 天的灰塵都要幫你打卡了',
  '緊急通知：{name} 的運動鞋 {days} 天沒出門，正在籌組抗議',
  '{name}，{days} 天了！沙發跟你說它需要一點個人空間',
];

const NAG_LINES_BOTTOM = [
  '{name} 本週墊底中，珍奶基金已默默為你留位',
  '求救訊號：{name} 的進度條需要人工呼吸，來動一下吧',
  '{name}，墊底不可怕，可怕的是下週還墊底還要請客',
  '全隊注意：{name} 正在請客危險區熱身，誰去拉他一把',
  '{name} 的肝發出求救：只要 10 分鐘，我就原諒你',
];

const CLOSING_VICTORY = [
  '本週魔王已討伐，肝臟全員獲救！',
  '爆肝魔王倒下，今晚可以安心吃宵夜了',
  '全隊勝利！下週魔王已經在瑟瑟發抖',
];

const CLOSING_ONGOING = [
  '魔王還剩一口氣，全隊再補一刀！',
  '討伐進行中，你的 10 分鐘就是關鍵一擊',
  '肝膽保衛戰未完待續，明天見！',
];

function formatCardDate(now = new Date()) {
  const days = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}.${m}.${d} ${days[now.getDay()]}`;
}

function drawWrappedText(ctx, text, cx, startY, maxWidth, lineHeight, maxLines = 3, strokeWidth = 0) {
  const chars = Array.from(String(text || ''));
  const lines = [];
  let current = '';
  for (let i = 0; i < chars.length; i += 1) {
    const test = current + chars[i];
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = chars[i];
      if (lines.length === maxLines - 1) {
        const rest = current + chars.slice(i + 1).join('');
        let clipped = rest;
        while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1);
        }
        lines.push(clipped.length < rest.length ? `${clipped}…` : clipped);
        current = '';
        break;
      }
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const totalH = (lines.length - 1) * lineHeight;
  const baseTop = startY - totalH / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, idx) => {
    const ly = baseTop + idx * lineHeight;
    if (strokeWidth > 0) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = strokeWidth;
      ctx.strokeText(line, cx, ly);
    }
    ctx.fillText(line, cx, ly);
  });
}

function createHazardPattern(ctx, stripeW = 18) {
  const p = document.createElement('canvas');
  p.width = stripeW * 2;
  p.height = stripeW * 2;
  const pctx = p.getContext('2d');
  if (!pctx) return null;
  pctx.fillStyle = '#141824';
  pctx.fillRect(0, 0, p.width, p.height);
  pctx.strokeStyle = '#FFD166';
  pctx.lineWidth = stripeW * 0.85;
  for (let offset = -p.width; offset <= p.width * 2; offset += stripeW * 2) {
    pctx.beginPath();
    pctx.moveTo(offset, 0);
    pctx.lineTo(offset + p.height, p.height);
    pctx.stroke();
  }
  return ctx.createPattern(p, 'repeat');
}

function drawImageCover(ctx, src, dx, dy, dw, dh) {
  const sw = src?.width || 0;
  const sh = src?.height || 0;
  if (!sw || !sh) return false;
  const targetRatio = dw / dh;
  const srcRatio = sw / sh;
  let sx = 0;
  let sy = 0;
  let cropW = sw;
  let cropH = sh;
  if (srcRatio > targetRatio) {
    cropW = sh * targetRatio;
    sx = (sw - cropW) / 2;
  } else {
    cropH = sw / targetRatio;
    sy = (sh - cropH) / 2;
  }
  ctx.drawImage(src, sx, sy, cropW, cropH, dx, dy, dw, dh);
  return true;
}

function captureLive3DHero() {
  try {
    renderer.render(scene, camera);
    return renderer.domElement;
  } catch {
    return null;
  }
}

function computeInactiveDays(member) {
  const ts = member?.lastWorkoutAt ? Date.parse(member.lastWorkoutAt) : NaN;
  if (Number.isFinite(ts)) {
    const diffDays = Math.floor((Date.now() - ts) / 86400000);
    if (diffDays >= 1) return diffDays;
  }
  return member?.isStuck || member?.autoStuck || member?.isManualStuck ? 3 : 1;
}

async function shareOrDownloadCanvas(canvas, filename, shareTitle, successToast) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) {
    showToast('無法生成圖片，請再試一次', 'warn');
    return;
  }
  const file = new File([blob], filename, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ title: shareTitle, files: [file] });
      showToast(successToast, 'success');
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  showToast('💾 圖片已下載！可直接傳到 LINE 群組', 'success');
}

const cardPreviewState = {
  seed: 0,
  title: '🖼️ 分享圖片預覽',
  filename: 'skycrest-card.png',
  shareTitle: '上島啦',
  renderFn: null,
  canvas: null,
  objectUrl: null,
};

function closeCardPreviewModal() {
  $('card-preview-modal')?.classList.add('hidden');
  if (cardPreviewState.objectUrl) {
    URL.revokeObjectURL(cardPreviewState.objectUrl);
    cardPreviewState.objectUrl = null;
  }
  cardPreviewState.renderFn = null;
  cardPreviewState.canvas = null;
}

async function refreshCardPreviewCanvas() {
  if (!cardPreviewState.renderFn) return;
  const canvas = cardPreviewState.renderFn(cardPreviewState.seed);
  if (!canvas) return;
  cardPreviewState.canvas = canvas;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  if (cardPreviewState.objectUrl) {
    URL.revokeObjectURL(cardPreviewState.objectUrl);
  }
  const url = URL.createObjectURL(blob);
  cardPreviewState.objectUrl = url;
  const img = $('card-preview-img');
  if (img) img.src = url;
}

async function openCardPreviewModal({ title, filename, shareTitle, renderFn }) {
  cardPreviewState.seed = Math.floor(Math.random() * 100);
  cardPreviewState.title = title;
  cardPreviewState.filename = filename;
  cardPreviewState.shareTitle = shareTitle;
  cardPreviewState.renderFn = renderFn;
  if ($('card-preview-title')) $('card-preview-title').textContent = title;
  await refreshCardPreviewCanvas();
  $('card-preview-modal')?.classList.remove('hidden');
}

async function generateAndSharePassportCard() {
  const room = state.room;
  const me = getActiveMember();
  if (!room || !me) return;
  audio.playUiTap();

  const W = 720;
  const H = 960;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const fontBase = '-apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC", sans-serif';

  // Deep royal indigo-emerald passport gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0a1628');
  bg.addColorStop(0.5, '#172554');
  bg.addColorStop(1, '#0d262b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Gold filigree border
  drawRoundRect(ctx, 26, 26, W - 52, H - 52, 30);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
  ctx.lineWidth = 3;
  ctx.stroke();
  drawRoundRect(ctx, 38, 38, W - 76, H - 76, 22);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = `800 20px ${fontBase}`;
  ctx.fillText('✦ SKYCREST FITNESS ARCHIPELAGO ✦', W / 2, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 36px ${fontBase}`;
  ctx.fillText('🪪 搶救肝膽冒險護照', W / 2, 142);

  // Avatar Emblem Circle
  const styleMeta = getStyleMeta(me.avatarStyle);
  const passive =
    room.classPassives?.[me.avatarStyle] || CLASS_PASSIVES?.[me.avatarStyle] || CLASS_PASSIVES.explorer;
  ctx.beginPath();
  ctx.arc(W / 2, 244, 62, 0, Math.PI * 2);
  ctx.fillStyle = me.avatarColor || '#38bdf8';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#fbbf24';
  ctx.stroke();

  ctx.font = `700 54px ${fontBase}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(styleMeta.icon, W / 2, 248);
  ctx.textBaseline = 'alphabetic';

  // Member Name & Class
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 34px ${fontBase}`;
  ctx.fillText(`${me.name}${me.isAdmin ? ' 👑' : ''}`, W / 2, 354);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = `700 21px ${fontBase}`;
  ctx.fillText(`${styleMeta.label} · 職業被動「${passive?.name || '秘境行者'}」`, W / 2, 392);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 17px ${fontBase}`;
  ctx.fillText(passive?.desc || '', W / 2, 422, W - 120);

  // 4 Passport Stats Grid (2x2)
  const unlockedLegCount = Array.isArray(me.unlockedLegendaryGear) ? me.unlockedLegendaryGear.length : 0;
  const petBranch = room.guardianPet?.branchTitle || '⚡ 疾風雷狐';
  const tiles = [
    { label: '🔥 連續天數', val: `${me.streakDays || 0} 天` },
    { label: '⚡ 本週運動', val: `${me.weeklyMinutes || 0} / ${me.weeklyGoalMins || 120} 分` },
    { label: '🌟 傳說裝備解鎖', val: `${unlockedLegCount} / 3 件` },
    { label: '🦊 守護獸路線', val: petBranch },
  ];
  tiles.forEach((t, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const tx = 60 + col * 308;
    const ty = 456 + row * 110;
    drawRoundRect(ctx, tx, ty, 292, 94, 18);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 17px ${fontBase}`;
    ctx.fillText(t.label, tx + 18, ty + 34);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `900 24px ${fontBase}`;
    ctx.fillText(t.val, tx + 18, ty + 72, 256);
  });

  // Earned Badges Box
  drawRoundRect(ctx, 60, 688, W - 120, 128, 18);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#fde68a';
  ctx.font = `800 19px ${fontBase}`;
  ctx.fillText('🏅 已獲得個人勳章', 82, 724);

  const badges = Array.isArray(me.badges) && me.badges.length > 0
    ? me.badges.map((b) => `${b.icon} ${b.label}`).join('   ')
    : '持續打卡解鎖專屬護肝勳章！';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 21px ${fontBase}`;
  ctx.fillText(badges, 82, 774, W - 164);

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `700 19px ${fontBase}`;
  ctx.fillText(`所屬群島：${room.name || room.code}（代碼 ${room.code}）`, W / 2, 868);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = `600 16px ${fontBase}`;
  ctx.fillText(getShareableUrl(), W / 2, 902, W - 110);

  const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/png'));
  if (!blob) {
    showToast('無法生成護照圖片', 'warn');
    return;
  }

  const file = new File([blob], `skycrest-passport-${me.name}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ title: `${me.name} 的搶救肝膽護照`, files: [file] });
      showToast('🪪 個人搶救肝膽護照已分享！', 'success');
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'skycrest-passport.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  showToast('🪪 已下載個人「搶救肝膽護照」PNG！', 'success');
}

function renderPosterCanvas(seed = 0) {
  const room = state.room;
  if (!room) return null;

  const W = 720;
  const H = 1280;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const isXmas = room.islandTheme === 'christmas' || new Date().getMonth() === 11;
  const pal = isXmas ? PALETTE_XMAS : PALETTE_NORMAL;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, pal.bgTop);
  bg.addColorStop(0.42, pal.bgBottom);
  bg.addColorStop(1, '#070c18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Festive snow dots or sky stars in top band
  ctx.fillStyle = pal.snow || 'rgba(255, 255, 255, 0.55)';
  for (let i = 0; i < 38; i += 1) {
    const sx = (i * 173 + 47) % W;
    const sy = (i * 197 + 19) % 240;
    const sr = isXmas ? (i % 3) + 1.5 : (i % 2) + 1;
    ctx.globalAlpha = isXmas ? 0.38 : 0.48;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Outer poster frame
  drawRoundRect(ctx, 20, 20, W - 40, H - 40, 30);
  ctx.strokeStyle = pal.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 1. Top Title Band (Y: 0–116)
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.accent;
  ctx.font = `800 20px ${CARD_FONT}`;
  ctx.fillText(isXmas ? '🎄 上島啦 · 聖誕跨年特別季' : '🏝️ 上島啦 · 搶救肝膽大作戰', 46, 62);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = pal.textMain;
  ctx.font = `900 34px ${CARD_FONT}`;
  ctx.fillText(room.name || room.code, 46, 102, 410);
  ctx.restore();

  // Right date capsule
  drawRoundRect(ctx, W - 238, 48, 192, 44, 22);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
  ctx.fill();
  ctx.strokeStyle = pal.cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = pal.textMain;
  ctx.font = `700 18px ${CARD_FONT}`;
  ctx.fillText(formatCardDate(), W - 142, 76);

  // 2. Live 3D WebGL Hero Snapshot (Y: 120–558)
  const heroX = 40;
  const heroY = 120;
  const heroW = W - 80;
  const heroH = 438;
  ctx.save();
  drawRoundRect(ctx, heroX, heroY, heroW, heroH, 26);
  ctx.clip();
  const webglCanvas = captureLive3DHero();
  if (!drawImageCover(ctx, webglCanvas, heroX, heroY, heroW, heroH)) {
    const fallbackGrad = ctx.createLinearGradient(0, heroY, 0, heroY + heroH);
    fallbackGrad.addColorStop(0, '#38bdf8');
    fallbackGrad.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = fallbackGrad;
    ctx.fillRect(heroX, heroY, heroW, heroH);
  }
  const blend = ctx.createLinearGradient(0, heroY + heroH - 96, 0, heroY + heroH);
  blend.addColorStop(0, 'rgba(7, 12, 24, 0)');
  blend.addColorStop(1, 'rgba(7, 12, 24, 0.92)');
  ctx.fillStyle = blend;
  ctx.fillRect(heroX, heroY + heroH - 96, heroW, 96);
  ctx.restore();

  drawRoundRect(ctx, heroX, heroY, heroW, heroH, 26);
  ctx.strokeStyle = pal.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top-left team energy overlay chip
  drawRoundRect(ctx, heroX + 14, heroY + 14, 290, 40, 20);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.accent;
  ctx.font = `800 18px ${CARD_FONT}`;
  ctx.fillText(`⚡ ${room.teamEnergy || 0} 能量 · 🏝️ ${room.unlockedIslands || 1}/4 島`, heroX + 30, heroY + 40);

  // Bottom-right MVP Crown Badge
  const boss = room.weeklyBoss;
  const mvp = [...(boss?.damageByMember || [])].sort((a, b) => (b.damage || 0) - (a.damage || 0))[0];
  if (mvp && mvp.damage > 0) {
    drawRoundRect(ctx, heroX + heroW - 256, heroY + heroH - 54, 242, 40, 20);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.fill();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillStyle = pal.accent;
    ctx.font = `800 17px ${CARD_FONT}`;
    ctx.fillText(`👑 MVP ${String(mvp.memberName || '').slice(0, 6)} (${mvp.damage})`, heroX + heroW - 28, heroY + heroH - 28);
  }

  // 3. Weekly Boss Card (Y: 572–718)
  const bossY = 572;
  drawRoundRect(ctx, 40, bossY, W - 80, 146, 22);
  ctx.fillStyle = pal.card;
  ctx.fill();
  ctx.strokeStyle = boss?.defeated ? pal.safe : 'rgba(255, 107, 107, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const maxHp = Math.max(1, boss?.maxHp || 1);
  const curHp = Math.max(0, boss?.currentHp ?? 0);
  const hpRatio = boss?.defeated ? 1 : Math.max(0, Math.min(1, curHp / maxHp));
  const dmgPct = boss?.defeated ? 100 : Math.max(0, Math.min(100, Math.round((1 - curHp / maxHp) * 100)));

  ctx.textAlign = 'left';
  ctx.fillStyle = boss?.defeated ? pal.safe : pal.danger;
  ctx.font = `800 18px ${CARD_FONT}`;
  ctx.fillText(boss?.defeated ? '🏆 本週魔王討伐成功' : '👾 本週爆肝魔王討伐戰', 64, bossY + 34);

  ctx.textAlign = 'right';
  ctx.fillStyle = pal.accent;
  ctx.font = `900 22px ${CARD_FONT}`;
  ctx.fillText(boss?.defeated ? '100% 擊破!' : `已討伐 ${dmgPct}%`, W - 64, bossY + 36);

  ctx.textAlign = 'left';
  ctx.fillStyle = pal.textMain;
  ctx.font = `900 28px ${CARD_FONT}`;
  ctx.fillText(boss?.name || '每週爆肝魔王', 64, bossY + 72, W - 260);

  ctx.textAlign = 'right';
  ctx.fillStyle = pal.textSub;
  ctx.font = `700 17px ${CARD_FONT}`;
  ctx.fillText(boss?.defeated ? `總輸出 ${boss.totalDamage || maxHp}` : `${curHp} / ${maxHp} HP`, W - 64, bossY + 72);

  // 26px tall boss HP bar
  drawRoundRect(ctx, 64, bossY + 92, W - 128, 26, 13);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();
  drawRoundRect(ctx, 64, bossY + 92, Math.max(26, (W - 128) * hpRatio), 26, 13);
  const hpGrad = ctx.createLinearGradient(64, 0, W - 64, 0);
  hpGrad.addColorStop(0, boss?.defeated ? '#34d399' : '#f43f5e');
  hpGrad.addColorStop(1, boss?.defeated ? '#fbbf24' : '#a855f7');
  ctx.fillStyle = hpGrad;
  ctx.fill();

  // 4. Top 3 Teammates (Y: 732–958)
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.textSub;
  ctx.font = `800 19px ${CARD_FONT}`;
  ctx.fillText('👥 本週護肝小隊 Top 3', 44, 752);

  const members = [...(room.members || [])];
  const awardsList = Array.isArray(room.weeklyAwards) ? room.weeklyAwards : [];
  const awardByWinner = {};
  for (const a of awardsList) {
    if (a?.winnerId && !awardByWinner[a.winnerId]) awardByWinner[a.winnerId] = a;
  }
  const topMembers = [...members]
    .sort((a, b) => (b.weeklyMinutes || 0) - (a.weeklyMinutes || 0))
    .slice(0, 3);
  const rankIcons = ['🥇', '🥈', '🥉'];
  topMembers.forEach((m, idx) => {
    const my = 766 + idx * 66;
    drawRoundRect(ctx, 40, my, W - 80, 58, 16);
    ctx.fillStyle = idx === 0 ? 'rgba(251, 191, 36, 0.14)' : pal.card;
    ctx.fill();
    ctx.strokeStyle = idx === 0 ? pal.accent : pal.cardBorder;
    ctx.lineWidth = idx === 0 ? 2 : 1.2;
    ctx.stroke();

    const styleMeta = getStyleMeta(m.avatarStyle);
    ctx.fillStyle = m.avatarColor || '#38bdf8';
    ctx.beginPath();
    ctx.arc(82, my + 29, 14, 0, Math.PI * 2);
    ctx.fill();

    const winAward = awardByWinner[m.id];
    const nameLabel = winAward
      ? `${rankIcons[idx]} ${styleMeta.icon} ${String(m.name || '').slice(0, 6)} · ${winAward.icon}${winAward.title}`
      : `${rankIcons[idx]} ${styleMeta.icon} ${String(m.name || '').slice(0, 8)}`;

    ctx.textAlign = 'left';
    ctx.fillStyle = pal.textMain;
    ctx.font = `800 19px ${CARD_FONT}`;
    ctx.fillText(nameLabel, 108, my + 36, 315);

    ctx.textAlign = 'right';
    ctx.fillStyle = idx === 0 ? pal.accent : pal.safe;
    ctx.font = `800 18px ${CARD_FONT}`;
    ctx.fillText(`🔥${m.streakDays || 0}天 · ${m.weeklyMinutes || 0}/${m.weeklyGoalMins || 120}分`, W - 60, my + 36);
  });

  // 5. Treat Danger Zone Card (Y: 972–1080)
  const dangerCandidate = [...members].sort((a, b) => {
    const aScore = (a.weeklyMinutes || 0) - (a.isStuck || a.autoStuck || a.isManualStuck ? 30 : 0);
    const bScore = (b.weeklyMinutes || 0) - (b.isStuck || b.autoStuck || b.isManualStuck ? 30 : 0);
    return aScore - bScore;
  })[0];

  const dangerY = 972;
  const dangerH = 108;
  const hazardPat = createHazardPattern(ctx, 14);
  drawRoundRect(ctx, 40, dangerY, W - 80, dangerH, 20);
  if (hazardPat) {
    ctx.fillStyle = hazardPat;
    ctx.fill();
  }
  drawRoundRect(ctx, 48, dangerY + 8, W - 96, dangerH - 16, 14);
  ctx.fillStyle = 'rgba(20, 24, 36, 0.92)';
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFD166';
  ctx.font = `900 19px ${CARD_FONT}`;
  ctx.fillText('⚠️ 請客危險區警報', 68, dangerY + 38);

  const dangerTemplate = DANGER_ZONE_LINES[seed % DANGER_ZONE_LINES.length];
  const dangerText = dangerTemplate.replace('{name}', dangerCandidate?.name || '神秘隊友');
  ctx.fillStyle = '#FFE4E6';
  ctx.font = `800 22px ${CARD_FONT}`;
  drawWrappedText(ctx, dangerText, W / 2, dangerY + 72, W - 140, 26, 2, 0);

  // 6. Randomized Closing Quote (Y: 1094–1186)
  const closingPool = boss?.defeated ? CLOSING_VICTORY : CLOSING_ONGOING;
  const closingQuote = closingPool[seed % closingPool.length];
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = pal.accent;
  ctx.font = `900 27px ${CARD_FONT}`;
  drawWrappedText(ctx, `「${closingQuote}」`, W / 2, 1140, W - 84, 36, 2, 0);
  ctx.restore();

  // 7. Bottom CTA Bar (Y: 1192–1250)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.textSub;
  ctx.font = `700 17px ${CARD_FONT}`;
  ctx.fillText(`房間代碼 ${room.code}  ·  ${getShareableUrl()}`, W / 2, 1228, W - 80);

  return c;
}

async function generateAndSharePosterCard() {
  const room = state.room;
  if (!room) return;
  audio.playUiTap();
  await openCardPreviewModal({
    title: '🖼️ 9:16 團隊戰報海報',
    filename: `skycrest-report-${room.code}.png`,
    shareTitle: `上島啦戰報 — ${room.name || room.code}`,
    renderFn: renderPosterCanvas,
  });
}

function renderNudgeCanvas(member, seed = 0) {
  const room = state.room;
  const me = getActiveMember();
  if (!room || !member) return null;

  const W = 900;
  const H = 900;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Dark canvas + 36px 45° yellow-black hazard border pattern
  ctx.fillStyle = '#141824';
  ctx.fillRect(0, 0, W, H);
  const hazardPat = createHazardPattern(ctx, 20);
  if (hazardPat) {
    ctx.fillStyle = hazardPat;
    ctx.fillRect(0, 0, W, H);
  }
  drawRoundRect(ctx, 36, 36, W - 72, H - 72, 26);
  ctx.fillStyle = '#141824';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Subtle radial spotlight behind target portrait
  const spot = ctx.createRadialGradient(W / 2, 310, 20, W / 2, 310, 320);
  spot.addColorStop(0, 'rgba(244, 63, 94, 0.24)');
  spot.addColorStop(0.6, 'rgba(251, 191, 36, 0.08)');
  spot.addColorStop(1, 'rgba(20, 24, 36, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(36, 36, W - 72, H - 72);

  // Rotated red stamp badge: 偷懶通緝令
  ctx.save();
  ctx.translate(215, 130);
  ctx.rotate((-8 * Math.PI) / 180);
  drawRoundRect(ctx, -142, -38, 284, 76, 14);
  ctx.fillStyle = 'rgba(225, 29, 72, 0.2)';
  ctx.fill();
  ctx.strokeStyle = '#FF5252';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FF6B6B';
  ctx.font = `900 36px ${CARD_FONT}`;
  ctx.fillText('🚨 偷懶通緝令', 0, 2);
  ctx.restore();

  // Room pill top-right
  drawRoundRect(ctx, W - 290, 74, 224, 46, 23);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `700 20px ${CARD_FONT}`;
  ctx.fillText(`${room.name || room.code}`, W - 178, 98, 200);

  // Center circular target portrait (diameter 290px)
  const cx = W / 2;
  const cy = 310;
  const radius = 145;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  const webglCanvas = captureLive3DHero();
  if (drawImageCover(ctx, webglCanvas, cx - radius, cy - radius, radius * 2, radius * 2)) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.56)';
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }
  ctx.fillStyle = member.avatarColor || '#38bdf8';
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.arc(cx, cy - 12, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 8;
  ctx.stroke();

  const styleMeta = getStyleMeta(member.avatarStyle);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 84px ${CARD_FONT}`;
  ctx.fillText(styleMeta.icon || '🏃', cx, cy - 14);

  // Name & inactive pill overlapping bottom of circle
  const inactiveDays = computeInactiveDays(member);
  const isInactive = inactiveDays >= 3 || Boolean(member.isStuck || member.autoStuck || member.isManualStuck);
  drawRoundRect(ctx, cx - 150, cy + 92, 300, 52, 26);
  ctx.fillStyle = '#0f172a';
  ctx.fill();
  ctx.strokeStyle = isInactive ? '#FF5252' : '#FFD166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 26px ${CARD_FONT}`;
  ctx.fillText(
    `${String(member.name || '同伴').slice(0, 7)} · ${isInactive ? `${inactiveDays}天未動` : `本週${member.weeklyMinutes || 0}分`}`,
    cx,
    cy + 119,
    272
  );

  // Guardian Pet mood bubble
  const petMood =
    inactiveDays >= 7
      ? '🦊 守護獸已離家出走（開玩笑的，快回來！）'
      : inactiveDays >= 5
        ? '🦊 守護獸已經餓扁了！快來餵能量'
        : inactiveDays >= 3
          ? '🦊 守護獸肚子咕嚕叫，有點餓囉'
          : '🦊 守護獸在等你一起衝進度！';
  drawRoundRect(ctx, cx - 280, 488, 560, 48, 24);
  ctx.fillStyle = 'rgba(255, 209, 102, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FDE68A';
  ctx.font = `800 22px ${CARD_FONT}`;
  ctx.fillText(petMood, cx, 513, 520);

  // Giant bold meme headline
  const pool = isInactive ? NAG_LINES_INACTIVE : NAG_LINES_BOTTOM;
  const rawLine = pool[seed % pool.length];
  const headline = rawLine
    .replace(/\{name\}/g, String(member.name || '同伴').slice(0, 8))
    .replace(/\{days\}/g, String(inactiveDays));

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#070b14';
  ctx.font = `900 48px ${CARD_FONT}`;
  drawWrappedText(ctx, headline, cx, 672, W - 150, 62, 3, 10);

  // Footer
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#94A3B8';
  ctx.font = `700 20px ${CARD_FONT}`;
  const senderName = me?.name ? `${me.name}` : '護肝小隊';
  ctx.fillText(`來自 ${senderName} 的關心 · 上島啦 · ${formatCardDate()}`, cx, H - 64, W - 140);

  return c;
}

function pickNudgeTargetMember(preferredId = null) {
  const members = [...(state.room?.members || [])];
  if (!members.length) return null;
  if (preferredId) {
    const exact = members.find((m) => m.id === preferredId);
    if (exact) return exact;
  }
  const me = getActiveMember();
  const others = members.filter((m) => !me || m.id !== me.id);
  const candidates = others.length ? others : members;
  candidates.sort((a, b) => {
    const aStuck = a.isStuck || a.autoStuck || a.isManualStuck ? 1 : 0;
    const bStuck = b.isStuck || b.autoStuck || b.isManualStuck ? 1 : 0;
    if (aStuck !== bStuck) return bStuck - aStuck;
    return (a.weeklyMinutes || 0) - (b.weeklyMinutes || 0);
  });
  return candidates[0] || null;
}

async function generateAndShareNudgeCard(memberId = null) {
  const room = state.room;
  const target = pickNudgeTargetMember(memberId);
  if (!room || !target) {
    showToast('目前沒有可催促的隊友', 'warn');
    return;
  }
  audio.playUiTap();
  await openCardPreviewModal({
    title: `📣 催促梗圖 — ${target.name}`,
    filename: `skycrest-nudge-${target.name || 'friend'}.png`,
    shareTitle: `上島啦催促通知 — ${target.name}`,
    renderFn: (seed) => renderNudgeCanvas(target, seed),
  });
}

const WISH_BLESSINGS = [
  '2027 新年新肝！大家一起把熬夜債甩在身後！',
  '煙火升空、煩惱歸零，今年也要陪彼此天天動！',
  '願 2027 少加班多流汗，群組個個健康達標！',
];

function renderNewYearWishCardCanvas(seed = 0) {
  const room = state.room;
  if (!room) return null;

  const W = 720;
  const H = 1280;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0f172a');
  bg.addColorStop(0.45, '#1e1b4b');
  bg.addColorStop(1, '#090d1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Firework sparks across top
  const sparkColors = ['#fde047', '#38bdf8', '#f472b6', '#34d399', '#fb923c'];
  for (let i = 0; i < 48; i += 1) {
    ctx.fillStyle = sparkColors[i % sparkColors.length];
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc((i * 157 + 23) % W, (i * 193 + 19) % 340, (i % 3) + 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawRoundRect(ctx, 20, 20, W - 40, H - 40, 30);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.48)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = `800 22px ${CARD_FONT}`;
  ctx.fillText('🎆 HAPPY NEW YEAR 2027 🎆', W / 2, 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 36px ${CARD_FONT}`;
  ctx.fillText(`${room.name || room.code} · 護肝許願煙火卡`, W / 2, 114, W - 88);

  // Live 3D Hero Snapshot
  const hx = 42;
  const hy = 140;
  const hw = W - 84;
  const hh = 390;
  ctx.save();
  drawRoundRect(ctx, hx, hy, hw, hh, 24);
  ctx.clip();
  const webglCanvas = captureLive3DHero();
  if (!drawImageCover(ctx, webglCanvas, hx, hy, hw, hh)) {
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(hx, hy, hw, hh);
  }
  const grad = ctx.createLinearGradient(0, hy + hh - 80, 0, hy + hh);
  grad.addColorStop(0, 'rgba(9, 13, 26, 0)');
  grad.addColorStop(1, 'rgba(9, 13, 26, 0.9)');
  ctx.fillStyle = grad;
  ctx.fillRect(hx, hy + hh - 80, hw, 80);
  ctx.restore();

  drawRoundRect(ctx, hx, hy, hw, hh, 24);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Wishes list panel
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fde68a';
  ctx.font = `800 22px ${CARD_FONT}`;
  ctx.fillText('✨ 小隊 2027 護肝願望清單', 48, 574);

  const wishes = Array.isArray(room.newYearWishes) ? room.newYearWishes.slice(0, 6) : [];
  if (wishes.length === 0) {
    drawRoundRect(ctx, 42, 594, W - 84, 140, 20);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `700 24px ${CARD_FONT}`;
    ctx.fillText('還沒有人許願～快寫下第一個 2027 健康目標！', W / 2, 672, W - 120);
  } else {
    wishes.forEach((w, idx) => {
      const wy = 594 + idx * 84;
      drawRoundRect(ctx, 42, wy, W - 84, 72, 16);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = w.avatarColor || '#fde047';
      ctx.beginPath();
      ctx.arc(72, wy + 36, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde68a';
      ctx.font = `800 20px ${CARD_FONT}`;
      ctx.fillText(`${String(w.memberName || '隊友').slice(0, 6)}：`, 96, wy + 43);

      ctx.fillStyle = '#ffffff';
      ctx.font = `700 21px ${CARD_FONT}`;
      ctx.fillText(`「${w.text}」`, 212, wy + 43, W - 275);
    });
  }

  // Closing blessing
  const quote = WISH_BLESSINGS[seed % WISH_BLESSINGS.length];
  ctx.fillStyle = '#fde047';
  ctx.font = `900 28px ${CARD_FONT}`;
  drawWrappedText(ctx, `「${quote}」`, W / 2, 1148, W - 96, 38, 2, 0);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 17px ${CARD_FONT}`;
  ctx.fillText(`${formatCardDate()} · 房間代碼 ${room.code} · ${getShareableUrl()}`, W / 2, 1228, W - 80);
  return c;
}

const AWARDS_CARD_QUOTES = [
  '本週的肝，靠運動續命成功，下週繼續跟魔王拚了',
  '加班可以輸，護肝不能輸，這座獎盃是我們拚來的',
  '別人領年終，我們領健康，這筆投資報酬率最高',
  '汗水不會背叛你，沙發才是本週最大的敵人',
  '這週沒被魔王打趴，明天開會我們也能站著進去',
  '護肝不是口號，是我們每天打卡打出來的江山',
];

function renderWeeklyAwardsCanvas(seed = 0) {
  const room = state.room;
  if (!room) return null;

  const W = 720;
  const H = 1280;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1e1b4b');
  bg.addColorStop(0.45, '#172554');
  bg.addColorStop(1, '#090d1a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawRoundRect(ctx, 20, 20, W - 40, H - 40, 30);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.52)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = `800 21px ${CARD_FONT}`;
  ctx.fillText('🏆 WEEKLY LIVER-SAVING AWARDS 🏆', W / 2, 66);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 34px ${CARD_FONT}`;
  ctx.fillText(`${room.name || room.code} · 本週護肝頒獎典禮`, W / 2, 110, W - 88);

  // Live 3D Hero Banner
  const hx = 42;
  const hy = 134;
  const hw = W - 84;
  const hh = 232;
  ctx.save();
  drawRoundRect(ctx, hx, hy, hw, hh, 22);
  ctx.clip();
  const webglCanvas = captureLive3DHero();
  if (!drawImageCover(ctx, webglCanvas, hx, hy, hw, hh)) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(hx, hy, hw, hh);
  }
  const grad = ctx.createLinearGradient(0, hy + hh - 72, 0, hy + hh);
  grad.addColorStop(0, 'rgba(9, 13, 26, 0)');
  grad.addColorStop(1, 'rgba(9, 13, 26, 0.92)');
  ctx.fillStyle = grad;
  ctx.fillRect(hx, hy + hh - 72, hw, 72);
  ctx.restore();
  drawRoundRect(ctx, hx, hy, hw, hh, 22);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundRect(ctx, hx + 14, hy + 14, 248, 36, 18);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fde047';
  ctx.font = `800 16px ${CARD_FONT}`;
  ctx.fillText('✨ 護肝金像獎 · 榮耀時刻', hx + 28, hy + 38);

  const awards = (room.weeklyAwards || []).slice(0, 5);
  if (awards.length === 0) {
    drawRoundRect(ctx, 42, 410, W - 84, 150, 20);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `800 24px ${CARD_FONT}`;
    ctx.fillText('本週剛開局！快打卡搶下第一座護肝獎盃！', W / 2, 492, W - 120);
  } else {
    awards.forEach((a, idx) => {
      const ay = 392 + idx * 130;
      drawRoundRect(ctx, 42, ay, W - 84, 116, 20);
      ctx.fillStyle = idx === 0 ? 'rgba(251, 191, 36, 0.14)' : 'rgba(15, 23, 42, 0.8)';
      ctx.fill();
      ctx.strokeStyle = idx === 0 ? 'rgba(251, 191, 36, 0.65)' : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = idx === 0 ? 2 : 1.4;
      ctx.stroke();

      // Icon medallion
      ctx.fillStyle = 'rgba(251, 191, 36, 0.18)';
      ctx.beginPath();
      ctx.arc(92, ay + 58, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = `800 30px ${CARD_FONT}`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(a.icon || '🏆', 92, ay + 69);

      // Award Title & Winner
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde68a';
      ctx.font = `900 24px ${CARD_FONT}`;
      ctx.fillText(a.title || '護肝獎項', 138, ay + 43, 250);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#38bdf8';
      ctx.font = `800 19px ${CARD_FONT}`;
      ctx.fillText(`${String(a.winnerName || '夥伴').slice(0, 7)} · ${a.metricText || ''}`, W - 62, ay + 43, 260);

      // Muse Quote
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `600 18px ${CARD_FONT}`;
      ctx.fillText(`「${a.quote || ''}」`, 138, ay + 84, W - 208);
    });
  }

  // Closing Ceremony Quote
  const quote = AWARDS_CARD_QUOTES[seed % AWARDS_CARD_QUOTES.length];
  ctx.fillStyle = '#fde047';
  ctx.font = `900 26px ${CARD_FONT}`;
  drawWrappedText(ctx, `「${quote}」`, W / 2, 1114, W - 96, 36, 2, 0);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 17px ${CARD_FONT}`;
  ctx.fillText(`${formatCardDate()} · 房間代碼 ${room.code} · ${getShareableUrl()}`, W / 2, 1228, W - 80);
  return c;
}

async function generateAndShareAwardsCard() {
  const room = state.room;
  if (!room) return;
  audio.playUiTap();
  await openCardPreviewModal({
    title: '🏆 9:16 本週護肝頒獎典禮',
    filename: `skycrest-awards-${room.code}.png`,
    shareTitle: `本週護肝頒獎典禮 — ${room.name || room.code}`,
    renderFn: renderWeeklyAwardsCanvas,
  });
}

async function generateAndShareWishCard() {
  const room = state.room;
  if (!room) return;
  audio.playUiTap();
  await openCardPreviewModal({
    title: '🎆 2027 護肝許願煙火卡',
    filename: `skycrest-2027-wishes-${room.code}.png`,
    shareTitle: `2027 護肝許願煙火卡 — ${room.name || room.code}`,
    renderFn: renderNewYearWishCardCanvas,
  });
}

function buildShareReportText() {
  const room = state.room;
  if (!room) return getShareableUrl();
  const members = room.members || [];
  const sortedByStreak = [...members].sort((a, b) => (b.streakDays || 0) - (a.streakDays || 0));
  const streakLine = sortedByStreak
    .slice(0, 3)
    .map((m) => `${m.name}(${m.streakDays || 0}天)`)
    .join('、');
  const stuckMembers = members.filter((m) => m.isStuck || m.autoStuck || m.isManualStuck);
  const stuckLine = stuckMembers.length
    ? `\n🆘 需要大家拉一把：${stuckMembers.map((m) => `${m.name}${m.stuckNote ? `（${m.stuckNote}）` : ''}`).join('、')}`
    : '\n✅ 全員節奏穩定，無人卡關！';

  const myst = room.mysteries || {};
  const totalCh = (myst.chapters || []).length || 4;
  const solvedCh = (myst.solvedChapters || []).length;

  const boss = room.weeklyBoss;
  let bossLine = '';
  if (boss) {
    const mvp = [...(boss.damageByMember || [])].sort((a, b) => (b.damage || 0) - (a.damage || 0))[0];
    const mvpText = mvp && mvp.damage > 0 ? `｜輸出 MVP：${mvp.memberName} (${mvp.damage} 傷害)` : '';
    bossLine = boss.defeated
      ? `🏆 本週魔王「${boss.name}」已討伐完成！${mvpText}`
      : `👾 本週魔王「${boss.name}」剩餘 ${boss.currentHp}/${boss.maxHp} HP${mvpText}`;
  }

  return [
    `🏝️ 上島啦戰報 — ${room.name} (${room.code})`,
    `⚡ 團隊能量：${room.teamEnergy || 0}（已解鎖 ${room.unlockedIslands || 1}/4 座浮空島）`,
    bossLine,
    `🔥 連續天數榜：${streakLine || '快來打卡搶頭香！'}${stuckLine}`,
    `🔍 島嶼解密：已破關 ${solvedCh}/${totalCh} 關（收集 ${myst.cluesFound || 0} 枚線索）`,
    `👉 一起來打卡破關：${getShareableUrl()}`,
  ]
    .filter(Boolean)
    .join('\n');
}

async function shareTeamReport() {
  const text = buildShareReportText();
  const title = `上島啦戰報 — ${state.room?.name || state.roomCode}`;
  audio.playUiTap();

  if (navigator.share) {
    try {
      await navigator.share({ title, text, url: getShareableUrl() });
      showToast('📤 戰報已分享！', 'success');
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast('📤 已複製戰報，快貼到 LINE 群組分享！', 'success');
  } catch {
    showToast('無法複製戰報，請手動分享網址', 'warn');
  }
}

function focusOnMember(memberId, shouldCloseSheet = true) {
  state.focusedMemberId = memberId;
  const pos = world.getMemberPosition(memberId);
  if (pos) {
    player.focusOnPosition(pos);
    state.cameraMode = 'orbit';
    updateCameraButton();
  }
  audio.playUiTap();
  if (shouldCloseSheet) {
    const member = state.room?.members?.find((m) => m.id === memberId);
    closeSheets();
    showToast(`📍 鏡頭已飛到「${member?.name || '同伴'}」的 3D 角色！點頭像名牌可送鼓勵`);
  }
}

function openCheerComposer(memberId) {
  const member = state.room?.members?.find((m) => m.id === memberId);
  if (!member) return;
  state.cheerTargetId = memberId;
  $('cheer-target-title').textContent = `👏 拉「${member.name}」一把 / 送鼓勵`;
  $('cheer-composer').classList.remove('hidden');
  $('cheer-composer').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  focusOnMember(memberId, false);
}

// ============================================================================
// Sheet 2: Dual Workout Modal (Quick + Timer & Camera Counter) + Photo Upload
// ============================================================================
function buildWatermarkText() {
  const me = getActiveMember();
  const memberName = me?.name || '探險家';
  const isCamTab = !$('panel-camera').classList.contains('hidden');
  const exercise = isCamTab
    ? CAM_EX_LABELS[state.camExercise] || '深蹲'
    : state.selectedExercise || '運動';
  const mins = Math.max(0, Number($('input-minutes')?.value) || 0);
  const reps = isCamTab ? state.camReps : Math.max(0, Number($('input-reps')?.value) || 0);
  const metric = mins > 0 ? `${mins}分` : reps > 0 ? `${reps}下` : '打卡';
  const now = new Date();
  const dateStr = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(
    now.getDate()
  ).padStart(2, '0')}`;
  return `上島啦 • ${exercise} ${metric} • ${memberName} • ${dateStr}`;
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('不支援的圖片格式'));
    el.src = src;
  });
}

async function compressWorkoutPhoto(file, { addWatermark = true, watermarkText = '' } = {}) {
  let objectUrl = null;
  let img = null;
  try {
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      try {
        objectUrl = URL.createObjectURL(file);
        img = await loadImageElement(objectUrl);
      } catch {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
          objectUrl = null;
        }
        img = null;
      }
    }
    if (!img) {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('無法讀取照片檔案'));
        reader.readAsDataURL(file);
      });
      img = await loadImageElement(dataUrl);
    }

    const maxSide = 640;
    let w = img.naturalWidth || img.width || 640;
    let h = img.naturalHeight || img.height || 480;
    if (w > maxSide || h > maxSide) {
      const scale = maxSide / Math.max(w, h);
      w = Math.max(1, Math.round(w * scale));
      h = Math.max(1, Math.round(h * scale));
    }

    function renderToCanvas(cw, ch, quality) {
      const offscreen = document.createElement('canvas');
      offscreen.width = cw;
      offscreen.height = ch;
      const ctx = offscreen.getContext('2d');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);

      if (addWatermark && watermarkText) {
        const barH = Math.max(30, Math.round(ch * 0.11));
        const y = ch - barH;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.74)';
        ctx.fillRect(0, y, cw, barH);
        const grad = ctx.createLinearGradient(0, y, cw, y);
        grad.addColorStop(0, '#38bdf8');
        grad.addColorStop(0.5, '#34d399');
        grad.addColorStop(1, '#fbbf24');
        ctx.fillStyle = grad;
        ctx.fillRect(0, y, cw, 2);

        const fontSize = Math.max(11, Math.min(16, Math.round(cw * 0.025)));
        ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC", sans-serif`;
        ctx.fillStyle = '#f8fafc';
        ctx.textBaseline = 'middle';
        ctx.fillText(watermarkText, 12, y + barH / 2 + 1, cw - 24);
      }

      return offscreen.toDataURL('image/jpeg', quality);
    }

    let out = renderToCanvas(w, h, 0.72);
    if (out.length > 120 * 1024) {
      out = renderToCanvas(w, h, 0.55);
    }
    if (out.length > 120 * 1024) {
      out = renderToCanvas(Math.max(1, Math.round(w * 0.75)), Math.max(1, Math.round(h * 0.75)), 0.5);
    }
    return out;
  } finally {
    if (objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

function setPendingPhoto(dataUrl, file = null) {
  state.pendingPhotoDataUrl = dataUrl;
  state.pendingPhotoFile = dataUrl ? file ?? state.pendingPhotoFile : null;
  const previewWrap = $('workout-photo-preview-wrap');
  const thumb = $('workout-photo-thumb');
  const metaEl = $('workout-photo-meta');
  const pickerLabel = $('workout-photo-picker-label');
  const pickBtn = $('btn-pick-gallery');
  if (dataUrl) {
    const kb = Math.max(1, Math.round((dataUrl.length * 0.75) / 1024));
    const hasWm = $('check-photo-watermark')?.checked;
    if (thumb) thumb.src = dataUrl;
    if (metaEl) metaEl.textContent = `已壓縮（約 ${kb} KB${hasWm ? '・含浮水印' : ''}）· +25 能量 & +2 線索`;
    previewWrap?.classList.remove('hidden');
    pickerLabel?.classList.add('hidden');
    if (pickBtn) {
      const span = pickBtn.querySelector('span');
      if (span) span.textContent = '📸 更換運動照（已附照）';
    }
  } else {
    thumb?.removeAttribute('src');
    previewWrap?.classList.add('hidden');
    pickerLabel?.classList.remove('hidden');
    if (pickBtn) {
      const span = pickBtn.querySelector('span');
      if (span) span.textContent = '📸 加運動照（+25 能量 & +2 線索）';
    }
    const fileInput = $('input-workout-photo');
    if (fileInput) fileInput.value = '';
    const camInput = $('input-workout-camera');
    if (camInput) camInput.value = '';
  }
  updateEnergyPreview();
}

function updateEnergyPreview() {
  const mins = Math.max(0, Number($('input-minutes').value) || 0);
  const reps = Math.max(0, Number($('input-reps').value) || 0);
  const base = Math.max(15, Math.round(mins * 10 + reps * 0.5));
  const luckyEx = state.room?.dailyFortune?.exercise;
  const isLucky = Boolean(luckyEx && state.selectedExercise === luckyEx);
  const luckyBonus = isLucky ? base : 0;
  const photoBonus = state.pendingPhotoDataUrl ? 25 : 0;
  const clues = state.pendingPhotoDataUrl ? 2 : 1;
  const luckyTag = isLucky ? '（🎋 2× 幸運加倍！）' : '';
  $('energy-preview').textContent = `預計獲得 +${base + luckyBonus + photoBonus} 團隊能量${luckyTag} & +${clues} 解密線索碎片`;
}

function renderWorkoutSheet() {
  const me = getActiveMember();
  const isStuck = Boolean(me && (me.isStuck || me.isManualStuck || me.autoStuck));
  $('clear-stuck-wrap').classList.toggle('hidden', !isStuck);

  if ($('workout-active-name')) {
    $('workout-active-name').textContent = me ? `${me.name}${me.hasPin ? ' 🔒' : ''}` : '尚未登入';
  }
  const submitBtn = $('btn-submit-workout');
  if (submitBtn) {
    submitBtn.textContent = me ? `✅ 以「${me.name}」身分打卡並注入能量` : '請先登入你的帳號';
  }

  const luckyEx = state.room?.dailyFortune?.exercise;
  const luckyBanner = $('lucky-workout-banner');
  if (luckyBanner) {
    if (luckyEx) {
      $('lucky-workout-name').textContent = luckyEx;
      luckyBanner.classList.remove('hidden');
    } else {
      luckyBanner.classList.add('hidden');
    }
  }

  updateEnergyPreview();
  renderTimerDisplay();
}

const ACTIVE_TIMER_KEY = 'skycrest_active_timer_v1';

function saveTimerPersistence() {
  try {
    if (state.timerRunning && state.timerStartedAtMs) {
      localStorage.setItem(
        ACTIVE_TIMER_KEY,
        JSON.stringify({
          mode: state.timerMode,
          startedAtMs: state.timerStartedAtMs,
          baseElapsedSec: state.timerBaseElapsedSec,
          countdownTotalSec: state.timerCountdownTotalSec,
        })
      );
    } else {
      localStorage.removeItem(ACTIVE_TIMER_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function restoreTimerPersistence() {
  try {
    const raw = localStorage.getItem(ACTIVE_TIMER_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || !Number.isFinite(saved.startedAtMs)) return;
    state.timerMode = saved.mode === 'down' ? 'down' : 'up';
    state.timerStartedAtMs = saved.startedAtMs;
    state.timerBaseElapsedSec = Math.max(0, Number(saved.baseElapsedSec) || 0);
    state.timerCountdownTotalSec = Math.max(60, Number(saved.countdownTotalSec) || 300);
    state.timerRunning = true;
    syncWallClockTimer();
    if (state.timerRunning && !state.timerIntervalId) {
      state.timerIntervalId = setInterval(syncWallClockTimer, 500);
    }
  } catch {
    // ignore
  }
}

function formatMMSS(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function setTimerExpanded(expanded) {
  const body = $('timer-collapsible-body');
  const btn = $('btn-expand-timer');
  const caret = $('timer-expand-caret');
  if (!body) return;
  const isOpen = Boolean(expanded);
  body.classList.toggle('hidden', !isOpen);
  if (btn) btn.setAttribute('aria-expanded', String(isOpen));
  if (caret) caret.textContent = isOpen ? '收合 ▴' : '展開 ▾';
}

function renderTimerDisplay() {
  const sec = state.timerMode === 'up' ? state.timerElapsedSec : state.timerRemainingSec;
  const formatted = formatMMSS(sec);
  $('timer-display').textContent = formatted;
  $('btn-timer-toggle').textContent = state.timerRunning ? '⏸ 暫停' : '▶ 開始計時';
  const mini = $('timer-mini-badge');
  if (mini) {
    mini.textContent = formatted;
    mini.classList.toggle('running', Boolean(state.timerRunning));
  }
  if (state.timerRunning) {
    setTimerExpanded(true);
  }
}

function syncWallClockTimer() {
  if (!state.timerRunning || !state.timerStartedAtMs) return;
  const deltaSec = Math.max(0, Math.floor((Date.now() - state.timerStartedAtMs) / 1000));
  const totalElapsed = state.timerBaseElapsedSec + deltaSec;

  if (state.timerMode === 'up') {
    state.timerElapsedSec = totalElapsed;
    const mins = Math.max(1, Math.round(totalElapsed / 60));
    if (totalElapsed >= 60 && document.activeElement !== $('input-minutes')) {
      $('input-minutes').value = String(mins);
      updateEnergyPreview();
    }
  } else {
    state.timerRemainingSec = Math.max(0, state.timerCountdownTotalSec - totalElapsed);
    if (state.timerRemainingSec === 0) {
      stopTimerInterval();
      applyTimerToMinutes(true);
      audio.playWorkoutLogged();
      showToast('⏱️ 倒數計時完成！已自動填入運動分鐘數', 'success');
      return;
    }
  }
  renderTimerDisplay();
}

function stopTimerInterval() {
  if (state.timerRunning && state.timerStartedAtMs) {
    const deltaSec = Math.max(0, Math.floor((Date.now() - state.timerStartedAtMs) / 1000));
    const totalElapsed = state.timerBaseElapsedSec + deltaSec;
    state.timerBaseElapsedSec = totalElapsed;
    if (state.timerMode === 'up') {
      state.timerElapsedSec = totalElapsed;
    } else {
      state.timerRemainingSec = Math.max(0, state.timerCountdownTotalSec - totalElapsed);
    }
  }
  if (state.timerIntervalId) {
    clearInterval(state.timerIntervalId);
    state.timerIntervalId = null;
  }
  state.timerRunning = false;
  state.timerStartedAtMs = null;
  saveTimerPersistence();
  renderTimerDisplay();
}

function applyTimerToMinutes(silent = false) {
  if (state.timerRunning) {
    syncWallClockTimer();
  }
  const elapsed =
    state.timerMode === 'up'
      ? state.timerElapsedSec
      : state.timerCountdownTotalSec - state.timerRemainingSec;
  if (elapsed <= 0) {
    if (!silent) showToast('請先啟動計時器再套用分鐘數');
    return;
  }
  const mins = Math.max(1, Math.round(elapsed / 60));
  $('input-minutes').value = String(mins);
  updateEnergyPreview();
  if (!silent) {
    audio.playUiTap();
    showToast(`⏱️ 已套用計時結果：${mins} 分鐘`);
  }
}

function toggleTimer() {
  audio.playUiTap();
  if (state.timerRunning) {
    stopTimerInterval();
    applyTimerToMinutes(true);
    return;
  }
  state.timerBaseElapsedSec =
    state.timerMode === 'up'
      ? state.timerElapsedSec
      : Math.max(0, state.timerCountdownTotalSec - state.timerRemainingSec);
  state.timerStartedAtMs = Date.now();
  state.timerRunning = true;
  saveTimerPersistence();
  renderTimerDisplay();
  state.timerIntervalId = setInterval(syncWallClockTimer, 500);
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.timerRunning) {
      syncWallClockTimer();
    }
  });
}

function switchWorkoutTab(tab) {
  audio.playUiTap();
  const isQuick = tab === 'quick';
  $('tab-quick').classList.toggle('active', isQuick);
  $('tab-quick').setAttribute('aria-selected', String(isQuick));
  $('tab-camera').classList.toggle('active', !isQuick);
  $('tab-camera').setAttribute('aria-selected', String(!isQuick));
  $('panel-quick').classList.toggle('hidden', !isQuick);
  $('panel-camera').classList.toggle('hidden', isQuick);

  if (isQuick && state.camController) {
    stopCameraCounterUI();
  }
}

function stopCameraCounterUI() {
  if (state.camController) {
    state.camController.stop();
    state.camController = null;
  }
  $('btn-cam-start').textContent = '▶ 啟動鏡頭偵測';
  $('cam-placeholder').classList.remove('hidden');
  $('cam-hint').textContent = '鏡頭已停止';
  if ($('btn-cam-snap')) $('btn-cam-snap').disabled = true;
}

function captureCameraSnapshot(silent = false) {
  const video = $('cam-video');
  if (!video || !video.videoWidth || !video.videoHeight) {
    if (!silent) showToast('請先啟動鏡頭偵測再拍照', 'warn');
    return null;
  }

  const maxDim = 640;
  let w = video.videoWidth;
  let h = video.videoHeight;
  if (w > maxDim || h > maxDim) {
    const ratio = Math.min(maxDim / w, maxDim / h);
    w = Math.max(1, Math.round(w * ratio));
    h = Math.max(1, Math.round(h * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Draw live video frame (un-mirrored or natural frame)
  ctx.drawImage(video, 0, 0, w, h);

  // Stamp Strava-style watermark if checked
  const addWm = Boolean($('check-photo-watermark')?.checked);
  if (addWm) {
    const me = getActiveMember();
    const exLabel = CAM_EX_LABELS[state.camExercise] || '深蹲';
    const reps = state.camReps || 0;
    const now = new Date();
    const dateStr = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
    const barH = Math.max(36, Math.round(h * 0.12));
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(0, h - barH, w, barH);

    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold ${Math.max(13, Math.round(barH * 0.44))}px -apple-system, BlinkMacSystemFont, "Noto Sans TC", sans-serif`;
    ctx.textBaseline = 'middle';
    const text = `上島啦 • 🎥 ${exLabel} ${reps}下 • ${me?.name || '同伴'} • ${dateStr}`;
    ctx.fillText(text, 12, h - barH / 2, w - 24);
  }

  let dataUrl = canvas.toDataURL('image/jpeg', 0.74);
  if (dataUrl.length > 160000) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.56);
  }

  state.pendingPhotoSourceImg = null;
  setPendingPhoto(dataUrl);
  if (!silent) {
    audio.playCrystal();
    showToast('📸 已拍下當下畫面！存入紀錄時會一起上架照片牆（+25 暴擊 & +2 線索）');
  }
  return dataUrl;
}

async function toggleCameraCounterUI() {
  if (state.camController) {
    stopCameraCounterUI();
    audio.playUiTap();
    return;
  }

  $('cam-error').classList.add('hidden');
  $('btn-cam-start').disabled = true;
  $('btn-cam-start').textContent = '載入中…';

  try {
    state.camReps = 0;
    $('cam-rep-count').textContent = '0';
    $('btn-cam-save').disabled = true;

    const ctrl = await startCameraCounter({
      videoEl: $('cam-video'),
      canvasEl: $('cam-overlay'),
      exercise: state.camExercise,
      onRep(reps) {
        state.camReps = reps;
        $('cam-rep-count').textContent = String(reps);
        $('btn-cam-save').disabled = reps <= 0;
        if (reps > 0) audio.playCrystal();
      },
      onStatus({ message }) {
        $('cam-hint').textContent = message;
      },
    });

    state.camController = ctrl;
    $('cam-placeholder').classList.add('hidden');
    $('btn-cam-start').textContent = '⏹ 停止偵測';
    if ($('btn-cam-snap')) $('btn-cam-snap').disabled = false;
  } catch (err) {
    $('cam-error-text').textContent = err.message || '無法啟動鏡頭偵測，請改用快速打卡。';
    $('cam-error').classList.remove('hidden');
    $('btn-cam-start').textContent = '▶ 啟動鏡頭偵測';
  } finally {
    $('btn-cam-start').disabled = false;
  }
}

// ============================================================================
// Sheet 3: Room Settings & Join
// ============================================================================
function renderStylePicker(containerEl, selectedStyleId, dataAttr) {
  if (!containerEl) return;
  containerEl.innerHTML = CHARACTER_STYLE_LIST.map(
    (s) => `
      <button type="button" class="style-card-btn ${s.id === selectedStyleId ? 'selected' : ''}" ${dataAttr}="${s.id}">
        <span class="style-card-ico">${s.icon}</span>
        <span>${s.label}</span>
      </button>
    `
  ).join('');
}

function renderGearPicker(containerEl, list, selectedId, slot, unlockedLegendary = []) {
  if (!containerEl) return;
  containerEl.innerHTML = list
    .map((item) => {
      const isLocked = Boolean(item.legendary && !unlockedLegendary.includes(item.id));
      const cls = [
        'gear-chip-btn',
        item.id === selectedId ? 'selected' : '',
        item.legendary && !isLocked ? 'legendary' : '',
        isLocked ? 'locked' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const text = isLocked ? `🔒 ${item.label}` : item.label;
      return `<button type="button" class="${cls}" data-gear-slot="${slot}" data-gear-val="${item.id}" data-gear-label="${escapeHtml(item.label)}" data-gear-locked="${isLocked ? '1' : '0'}">${escapeHtml(text)}</button>`;
    })
    .join('');
}

function renderRoomSheet() {
  const room = state.room;
  if (!room) return;

  $('room-sheet-name').textContent = room.name || room.code;
  $('room-sheet-code').textContent = room.code;
  $('room-offline-tag').classList.toggle('hidden', !state.offline);
  $('join-room-code').value = room.code;

  // Account security status (no free-switching into other members' accounts)
  const me = getActiveMember();
  const isMeAdmin = Boolean(me && (me.isAdmin || me.id === room.adminMemberId));
  const accStatusEl = $('my-account-status');
  if (accStatusEl) {
    if (me) {
      accStatusEl.textContent = me.hasPin
        ? `👤 ${me.name}${isMeAdmin ? ' 👑' : ''} · 🔒 已綁定 4 位數專屬密碼`
        : `👤 ${me.name}${isMeAdmin ? ' 👑' : ''} · ⚠️ 尚未設定密碼（建議立即設定鎖定帳號）`;
    } else {
      accStatusEl.textContent = '尚未登入帳號';
    }
  }
  const setPinBtn = $('btn-set-my-pin');
  if (setPinBtn) {
    setPinBtn.classList.toggle('hidden', !me || Boolean(me.hasPin));
  }
  const adminSecRow = $('admin-security-row');
  if (adminSecRow) {
    adminSecRow.classList.toggle('hidden', !isMeAdmin);
  }
  const gear = me?.avatarGear || { back: 'none', hand: 'none', head: 'default' };
  const unlockedLeg = Array.isArray(me?.unlockedLegendaryGear) ? me.unlockedLegendaryGear : [];
  renderStylePicker($('my-style-picker'), me?.avatarStyle || 'explorer', 'data-my-style');
  const passiveBox = $('my-class-passive');
  if (passiveBox) {
    const p =
      room.classPassives?.[me?.avatarStyle] ||
      CLASS_PASSIVES?.[me?.avatarStyle] ||
      CLASS_PASSIVES.explorer;
    if (p) {
      passiveBox.textContent = `✨ 職業被動：${p.name} — ${p.desc}`;
    }
  }
  renderGearPicker($('gear-glider-picker'), GEAR_GLIDER_LIST, gear.glider || 'sun_gold', 'glider', unlockedLeg);
  renderGearPicker($('gear-back-picker'), GEAR_BACK_LIST, gear.back || 'none', 'back', unlockedLeg);
  renderGearPicker($('gear-hand-picker'), GEAR_HAND_LIST, gear.hand || 'none', 'hand', unlockedLeg);
  renderGearPicker($('gear-head-picker'), GEAR_HEAD_LIST, gear.head || 'default', 'head', unlockedLeg);
  renderStylePicker($('join-style-picker'), state.selectedJoinStyle, 'data-join-style');
  renderStylePicker($('create-style-picker'), state.selectedCreateStyle, 'data-create-style');
}

function initColorSwatches() {
  const row = $('join-color-row');
  row.innerHTML = '';
  AVATAR_COLORS.forEach((hex, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `color-swatch ${idx === 0 ? 'selected' : ''}`;
    btn.style.background = hex;
    btn.setAttribute('aria-label', `選擇顏色 ${hex}`);
    btn.addEventListener('click', () => {
      state.selectedColor = hex;
      row.querySelectorAll('.color-swatch').forEach((s) => s.classList.remove('selected'));
      btn.classList.add('selected');
      audio.playUiTap();
    });
    row.appendChild(btn);
  });
}

// ============================================================================
// Sheet 4: 4-Chapter Island Mystery Decryption
// ============================================================================
function launchConfetti() {
  const layer = $('confetti-layer');
  if (!layer) return;
  const colors = ['#38bdf8', '#34d399', '#fbbf24', '#fb7185', '#a78bfa', '#f97316'];
  for (let i = 0; i < 36; i += 1) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 160)}px`);
    piece.style.animationDelay = `${(Math.random() * 0.35).toFixed(2)}s`;
    layer.appendChild(piece);
    setTimeout(() => piece.remove(), 2600);
  }
}

function renderMysterySheet() {
  const room = state.room;
  const mysteries = room?.mysteries;
  const listEl = $('mystery-list');
  if (!listEl || !mysteries) return;

  const chapters = mysteries.chapters || [];
  const solvedCount = (mysteries.solvedChapters || []).length;
  const nextDays = mysteries.nextAutoChapterInDays;
  const autoNote = Number.isFinite(nextDays) ? ` · ⏳ 每 3 天加開新關（倒數 ${nextDays} 天）` : '';
  $('mystery-clues-summary').textContent = `已收集 ${mysteries.cluesFound || 0} 枚線索 · 已破關 ${solvedCount}/${chapters.length || 4}${autoNote}`;

  // Preserve any typed cipher drafts before re-rendering
  const draftAnswers = {};
  listEl.querySelectorAll('[data-cipher-input]').forEach((inp) => {
    draftAnswers[inp.dataset.cipherInput] = inp.value;
  });

  listEl.innerHTML = '';

  for (const ch of chapters) {
    const card = document.createElement('div');
    const stateCls = ch.solved ? 'solved' : ch.readyToSolve ? 'ready' : '';
    const focusCls = state.focusedMysteryChapterId === ch.id ? 'focused-card' : '';
    card.className = `card mystery-card ${stateCls} ${focusCls}`;
    card.dataset.chapterCard = String(ch.id);

    const statusBadge = ch.solved
      ? '<span class="mystery-status-pill solved">✅ 已破關 (+80 能量)</span>'
      : ch.readyToSolve
        ? '<span class="mystery-status-pill ready">🔓 線索齊全・可解鎖！</span>'
        : `<span class="mystery-status-pill locked">🔒 需 ${ch.requiredClues} 枚線索</span>`;

    const customBadge = ch.isCustom
      ? `<span class="custom-tag">朋友出題${ch.createdBy ? ` · ${escapeHtml(ch.createdBy)}` : ''}</span>`
      : ch.isAutoTimed
        ? `<span class="custom-tag" style="background:rgba(56,189,248,0.18);color:#7dd3fc;border-color:rgba(56,189,248,0.45);">⏰ 每3天加開 #${ch.autoWave || 1}</span>`
        : '';

    const unlockedHtml = (ch.unlockedClues || [])
      .map((clue, idx) => `<div class="clue-item">線索 ${idx + 1}：${escapeHtml(clue)}</div>`)
      .join('');

    const lockedCount = Math.max(0, (ch.totalClues || 1) - (ch.unlockedClues || []).length);
    const lockedHtml =
      lockedCount > 0 && !ch.solved
        ? `<div class="clue-locked">🔒 尚有 ${lockedCount} 條線索未解鎖（拍照打卡 +2 線索，找水晶 +1 線索）</div>`
        : '';

    const hintMsg = state.mysteryHints[ch.id]
      ? `<div style="font-size:12px;color:#fde68a;">💡 ${escapeHtml(state.mysteryHints[ch.id])}</div>`
      : '';

    const draftVal = draftAnswers[String(ch.id)] || '';
    const has3dGate = !ch.isCustom && !ch.isAutoTimed && ch.id >= 1 && ch.id <= 4;

    card.innerHTML = `
      <div class="mystery-head">
        <div>
          <div class="mystery-title">第 ${ch.id} 章 · ${escapeHtml(ch.title)} ${customBadge}</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">${escapeHtml(ch.subtitle || '')}</div>
        </div>
        ${statusBadge}
      </div>

      ${ch.riddle ? `<div style="font-size:13px;color:var(--text-secondary);line-height:1.5;">${escapeHtml(ch.riddle)}</div>` : ''}

      <div class="clue-list">
        ${unlockedHtml}
        ${lockedHtml}
      </div>

      ${
        ch.solved
          ? `<div class="story-box">📜 ${escapeHtml(ch.story || '機關已成功解開！')}</div>`
          : `
            <div class="cipher-row">
              <input
                type="text"
                maxlength="16"
                class="input cipher-input"
                data-cipher-input="${ch.id}"
                placeholder="輸入通關密碼"
                value="${escapeHtml(draftVal)}"
              />
              <button type="button" class="btn btn-primary" data-solve-btn="${ch.id}">解開機關</button>
            </div>
            ${hintMsg}
          `
      }

      ${
        has3dGate
          ? `<div><button type="button" class="btn btn-sm" data-focus-mystery="${ch.id}">📍 聚焦 3D 機關門</button></div>`
          : ''
      }
    `;
    listEl.appendChild(card);
  }
}

async function handleSolveMystery(chapterId, answer) {
  const cleaned = String(answer || '').trim();
  if (!cleaned) {
    showToast('請輸入 4 位數密碼', 'warn');
    return;
  }
  const me = getActiveMember();
  try {
    const res = await solveMystery(state.roomCode, chapterId, {
      memberId: me?.id,
      answer: cleaned,
    });
    if (res.correct) {
      delete state.mysteryHints[chapterId];
      applyRoomData(res);
      audio.playIslandUnlock();
      world.triggerMysteryBurst?.(chapterId);
      if (res.bossDamage?.damage > 0) {
        world.triggerBossHit?.(true);
      }
      launchConfetti();
      if (res.newlyUnlockedIsland) {
        showToast(
          `🎉 解開第 ${chapterId} 章並解鎖第 ${res.newlyUnlockedIsland} 座浮空島！（+${res.energyGained || 80} 能量）`,
          'success'
        );
      } else {
        showToast(`🎉 成功解開第 ${chapterId} 章機關！團隊能量 +${res.energyGained || 80}`, 'success');
      }
    } else {
      state.mysteryHints[chapterId] = res.hint || '密碼不對，再對照看看線索中的數字吧！';
      audio.playStuckAlert();
      showToast(`💡 ${state.mysteryHints[chapterId]}`, 'warn');
      renderMysterySheet();
    }
  } catch (e) {
    showToast(`驗證密碼失敗：${e.message}`, 'warn');
  }
}

// ============================================================================
// Sheet 5: Weekly Boss Raid (每週爆肝怪獸團隊共鬥)
// ============================================================================
function renderBossSheet() {
  const boss = state.room?.weeklyBoss;
  if (!boss) return;

  const defeated = Boolean(boss.defeated);
  const maxHp = Math.max(1, boss.maxHp || 1);
  const curHp = Math.max(0, boss.currentHp ?? 0);
  const hpPct = defeated ? 100 : Math.max(0, Math.min(100, (curHp / maxHp) * 100));

  $('boss-hero-card').classList.toggle('defeated', defeated);
  $('boss-week-pill').textContent = `${boss.weekKey || '本週'} · 剩餘 ${boss.daysRemaining ?? 1} 天結算`;

  const statusPill = $('boss-status-pill');
  statusPill.textContent = defeated ? '🏆 已討伐' : '⚔️ 團隊共鬥中';
  statusPill.className = `mystery-status-pill ${defeated ? 'solved' : 'ready'}`;

  $('boss-name').textContent = boss.name || '每週魔王';
  $('boss-title').textContent = boss.title || '';
  const rawTaunt = boss.activeTaunt || boss.taunt ? String(boss.activeTaunt || boss.taunt).trim() : '';
  $('boss-taunt').textContent = rawTaunt
    ? rawTaunt.startsWith('「')
      ? rawTaunt
      : `「${rawTaunt}」`
    : '';
  $('boss-sheet-hp-text').textContent = defeated ? `0 / ${maxHp} HP（已擊破！）` : `${curHp} / ${maxHp} HP`;
  $('boss-sheet-hp-fill').classList.toggle('defeated', defeated);
  $('boss-sheet-hp-fill').style.width = `${hpPct.toFixed(1)}%`;
  $('boss-victory-banner').classList.toggle('hidden', !defeated);

  const weakEl = $('boss-weakness-card');
  if (weakEl) {
    const discovered = Boolean(boss.weaknessDiscovered && boss.weaknessExercise);
    weakEl.classList.toggle('discovered', discovered);
    weakEl.textContent = discovered
      ? `💥 弱點已揭曉：最怕「${boss.weaknessExercise}」（1.5× 破防傷害！${
          boss.weaknessDiscoveredBy ? `由 ${boss.weaknessDiscoveredBy} 發現` : ''
        }）`
      : '💥 隱藏弱點：❓ 未知（試著用不同運動打卡找出魔王弱點，觸發 1.5× 破防傷害！）';
  }

  // Team Ultimate Gauge
  const gauge = Math.max(0, Math.min(100, Number(state.room?.ultimateGauge || 0)));
  const isUltReady = gauge >= 100;
  $('ultimate-card')?.classList.toggle('ready', isUltReady);
  if ($('ultimate-pct-text')) $('ultimate-pct-text').textContent = `${gauge}%`;
  if ($('ultimate-bar-fill')) $('ultimate-bar-fill').style.width = `${gauge}%`;
  const ultBtn = $('btn-fire-ultimate');
  if (ultBtn) {
    ultBtn.disabled = !isUltReady;
    ultBtn.textContent = isUltReady
      ? '☄️ 發動天際流星破（-250 HP！立即施放）'
      : `☄️ 蓄力中 (${gauge}/100%) · 打卡與打氣集氣`;
  }

  // Damage leaderboard
  const lbEl = $('boss-leaderboard');
  lbEl.innerHTML = '';
  const rows = [...(boss.damageByMember || [])].sort((a, b) => (b.damage || 0) - (a.damage || 0));
  const topDmg = Math.max(1, rows[0]?.damage || 1);

  if (rows.length === 0) {
    lbEl.innerHTML = '<div class="feed-item">還沒有輸出紀錄，快成為第一個攻擊魔王的勇者！</div>';
  } else {
    rows.forEach((r, idx) => {
      const isMvp = idx === 0 && (r.damage || 0) > 0;
      const pct = Math.min(100, Math.round(((r.damage || 0) / topDmg) * 100));
      const initial = (r.memberName || '?').slice(0, 1);
      const item = document.createElement('div');
      item.className = `boss-lb-row ${isMvp ? 'mvp' : ''}`;
      item.innerHTML = `
        <div class="boss-lb-top">
          <div style="display:flex;align-items:center;gap:8px;">
            <span>${isMvp ? '👑' : `#${idx + 1}`}</span>
            <span class="avatar-dot" style="width:24px;height:24px;font-size:11px;background:${escapeHtml(r.avatarColor || '#38bdf8')}">${escapeHtml(initial)}</span>
            <span>${escapeHtml(r.memberName || '同伴')}</span>
          </div>
          <span style="color:var(--amber);font-variant-numeric:tabular-nums;">${r.damage || 0} 傷害 (${r.hits || 0} 擊)</span>
        </div>
        <div class="progress-track" style="height:6px;">
          <div class="progress-fill" style="width:${pct}%;"></div>
        </div>
      `;
      lbEl.appendChild(item);
    });
  }

  // Recent hits
  const hitsEl = $('boss-hits');
  hitsEl.innerHTML = '';
  const hits = [...(boss.recentHits || [])].slice(-10).reverse();
  if (hits.length === 0) {
    hitsEl.innerHTML = '<div class="feed-item">尚無攻擊紀錄，運動打卡或鼓勵同伴都能對魔王造成傷害！</div>';
  } else {
    for (const h of hits) {
      const row = document.createElement('div');
      row.className = 'feed-item';
      row.innerHTML = `
        <span>${h.isCrit ? '💥' : '⚔️'} <strong>${escapeHtml(h.memberName || '同伴')}</strong> ${escapeHtml(h.label || '攻擊魔王')}${
          h.isCrit ? '<span class="boss-crit-tag">暴擊!</span>' : ''
        }</span>
        <span style="color:#fda4af;font-weight:700;white-space:nowrap;">-${h.damage || 0} HP</span>
      `;
      hitsEl.appendChild(row);
    }
  }

  // Hall of Fame history
  const histEl = $('boss-history');
  histEl.innerHTML = '';
  const history = [...(boss.history || [])].reverse();
  if (history.length === 0) {
    histEl.innerHTML = '<div class="feed-item">本週是第一戰，打倒魔王就會記錄在名人堂！</div>';
  } else {
    for (const h of history) {
      const row = document.createElement('div');
      row.className = 'feed-item';
      row.textContent = `${h.defeated ? '🏆' : '⏳'} ${h.weekKey} · ${h.bossName}（輸出 ${h.totalDamage}/${h.maxHp}${
        h.mvpName ? `｜MVP：${h.mvpName}` : ''
      }）`;
      histEl.appendChild(row);
    }
  }
}

const FACILITY_PLAY_LABELS = {
  campfire: '🎋 抽今日幸運運動籤 (2× 能量)',
  hotspring: '♨️ 泡溫泉領連勝護盾 (+10 能量)',
  ferris: '🎡 搭摩天輪高空賞景',
};

function switchBossTab(tab, silent = false) {
  state.bossTab = tab === 'quests' ? 'quests' : 'raid';
  const isRaid = state.bossTab === 'raid';
  $('tab-boss-raid')?.classList.toggle('active', isRaid);
  $('tab-boss-raid')?.setAttribute('aria-selected', String(isRaid));
  $('tab-boss-quests')?.classList.toggle('active', !isRaid);
  $('tab-boss-quests')?.setAttribute('aria-selected', String(!isRaid));
  $('panel-boss-raid')?.classList.toggle('hidden', !isRaid);
  $('panel-boss-quests')?.classList.toggle('hidden', isRaid);
  if (!silent) audio.playUiTap();
}

function renderQuestsAndPet() {
  const room = state.room;
  if (!room) return;
  const me = getActiveMember();

  // Guardian Spirit Pet
  const pet = room.guardianPet;
  if (pet) {
    const moodMap = {
      happy: '✨ 活力滿滿',
      hungry: '🍽️ 肚子咕嚕叫',
      sleepy: '💤 餓到打瞌睡',
    };
    const displayTitle = (pet.stage || 1) >= 2 && pet.speciesTitle ? pet.speciesTitle : pet.stageTitle || '🦊 九尾星狐';
    $('pet-stage-pill').textContent = `${displayTitle} · Stage ${pet.stage || 1}`;
    const spPicker = $('pet-species-picker');
    if (spPicker) {
      const activeSp = pet.species || 'nine_tail_fox';
      spPicker.querySelectorAll('[data-pet-species]').forEach((btn) => {
        btn.classList.toggle('selected', btn.dataset.petSpecies === activeSp);
      });
    }
    $('pet-mood-pill').textContent = moodMap[pet.mood] || moodMap.happy;
    $('pet-name').textContent = pet.name || '小肝守護狐';
    if ($('pet-branch-pill')) {
      $('pet-branch-pill').textContent = `${pet.branchTitle || '⚡ 疾風雷狐'}路線`;
    }
    const rawQuote = pet.quote ? String(pet.quote).trim() : '';
    $('pet-quote').textContent = rawQuote
      ? rawQuote.startsWith('「')
        ? rawQuote
        : `「${rawQuote}」`
      : '';

    const xp = pet.xp || 0;
    const nextXp = pet.nextStageXp;
    if (!nextXp) {
      $('pet-xp-text').textContent = `${xp} XP（已滿級神獸！）`;
      $('pet-xp-fill').style.width = '100%';
    } else {
      $('pet-xp-text').textContent = `${xp} / ${nextXp} XP`;
      const pct = Math.max(5, Math.min(100, (xp / Math.max(1, nextXp)) * 100));
      $('pet-xp-fill').style.width = `${pct.toFixed(1)}%`;
    }

    const alreadyPetted = Boolean(me && (pet.pettedTodayIds || []).includes(me.id));
    const petBtn = $('btn-pet-stroke');
    if (petBtn) {
      petBtn.textContent = alreadyPetted ? '💕 今日已摸摸（再互動）' : '💕 摸摸守護獸 (+15 XP)';
    }
  }

  // Daily Team Relay Quests
  const dq = room.dailyQuests;
  const listEl = $('daily-quests-list');
  if (dq && listEl) {
    listEl.innerHTML = '';
    for (const q of dq.items || []) {
      const pct = Math.min(100, Math.round(((q.progress || 0) / Math.max(1, q.target || 1)) * 100));
      const card = document.createElement('div');
      card.className = `card quest-card ${q.claimed ? 'claimed' : q.completed ? 'completed' : ''}`;
      let rightEl = `<span class="mystery-status-pill locked">${q.progress || 0}/${q.target || 1}</span>`;
      if (q.claimed) {
        rightEl = '<span class="mystery-status-pill solved">✅ 已領取</span>';
      } else if (q.completed) {
        rightEl = `<button type="button" class="btn btn-sm btn-cheer" data-claim-quest="${escapeHtml(q.id)}">🎁 領取獎勵</button>`;
      }

      card.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <strong style="font-size:13px;">${escapeHtml(q.icon || '🎯')} ${escapeHtml(q.title)}</strong>
          ${rightEl}
        </div>
        <div style="font-size:12px;color:var(--text-secondary);">${escapeHtml(q.desc || '')} · <span style="color:var(--amber);">${escapeHtml(q.rewardText || '')}</span></div>
        <div class="progress-track" style="height:6px;">
          <div class="progress-fill" style="width:${pct}%;"></div>
        </div>
      `;
      listEl.appendChild(card);
    }

    const chestBtn = $('btn-claim-golden-chest');
    if (chestBtn) {
      if (dq.chestClaimed) {
        chestBtn.disabled = true;
        chestBtn.textContent = '🏆 今日黃金寶箱已領取！';
      } else if (dq.canClaimChest) {
        chestBtn.disabled = false;
        chestBtn.textContent = '🏆 開啟每日黃金寶箱（+100 能量 & 暴擊）';
      } else {
        chestBtn.disabled = true;
        chestBtn.textContent = '🔒 完成全部 3 項每日任務即可開啟黃金寶箱';
      }
    }
  }

  // Daily Liver-Saving Habits (Water & Sleep)
  const habits = room.todayHabits || {};
  const myWater = me ? Number(habits.waterByMember?.[me.id] || 0) : 0;
  const mySlept = Boolean(me && habits.sleepByMember?.[me.id]);
  if ($('water-status-text')) {
    $('water-status-text').textContent = `${myWater} / 8 杯（團隊 ${habits.teamWaterTotal || 0} 杯）`;
  }
  const waterBtn = $('btn-drink-water');
  if (waterBtn) {
    waterBtn.disabled = myWater >= 8;
    waterBtn.textContent = myWater >= 8 ? '✅ 今日 8 杯達標！' : '💧 喝一杯 (+3)';
  }
  if ($('sleep-status-text')) {
    $('sleep-status-text').textContent = mySlept
      ? `✅ 今日已蓋章（團隊 ${habits.teamSleepCount || 0} 人）`
      : `今日未領取（團隊 ${habits.teamSleepCount || 0} 人）`;
  }
  const sleepBtn = $('btn-claim-sleep');
  if (sleepBtn) {
    sleepBtn.disabled = mySlept;
    sleepBtn.textContent = mySlept ? '✅ 已領早睡印章' : '🌙 領印章 (+15)';
  }

  function isAdventMdFuture(itemMd, todayMd) {
  if (!todayMd || !itemMd) return false;
  const itemMonth = Number(String(itemMd).slice(0, 2));
  const todayMonth = Number(String(todayMd).slice(0, 2));
  if (todayMonth === 12 && itemMonth === 1) return true;
  if (todayMonth === 1 && itemMonth === 12) return false;
  return itemMd > todayMd;
}

function renderNewYearWishes(room) {
  const listEl = $('newyear-wish-list');
  const countEl = $('wish-count-badge');
  const wishes = Array.isArray(room?.newYearWishes) ? room.newYearWishes : [];
  if (countEl) {
    countEl.textContent = `${wishes.length} 個願望`;
  }
  if (!listEl) return;
  if (wishes.length === 0) {
    listEl.innerHTML = '<div style="font-size:12px;color:#cbd5e1;">寫下你的 2027 健康願望，掛上生命巨樹旁的發光許願球！（首次許願 +15 能量）</div>';
    return;
  }
  listEl.innerHTML = wishes
    .map(
      (w) => `
      <div class="wish-pill">
        <span class="wish-pill-dot" style="background:${escapeHtml(w.avatarColor || '#fde047')};color:${escapeHtml(w.avatarColor || '#fde047')};"></span>
        <span class="wish-pill-author">${escapeHtml(w.memberName || '隊友')}</span>
        <span class="wish-pill-text">「${escapeHtml(w.text)}」</span>
      </div>`
    )
    .join('');
}
  const isXmas = room.islandTheme === 'christmas';
  const adv = room.holidayAdvent || {};
  const myDates = me && Array.isArray(adv.claimedByMember?.[me.id]) ? adv.claimedByMember[me.id] : [];
  const todayKey = adv.todayKey || '';
  const todayMd = adv.todayMd || '';
  const myHolidayGift = Boolean(me && (habits.holidayGiftByMember?.[me.id] || (todayKey && myDates.includes(todayKey))));
  const todayGift = adv.todayGift || { label: '今日', icon: '🎁', title: '聖誕驚喜盒', desc: '拆開驚喜！', energy: 15, bossDamage: 20 };

  renderHolidayBanner(room);

  const countdownEl = $('holiday-countdown-line');
  if (countdownEl) {
    const d = Number(adv.daysUntilChristmas);
    let phaseLabel = '🎄 聖誕＆跨年驚喜季進行中';
    if (adv.phase === 'newyear') phaseLabel = '🎆 <b>2027 跨年＆尾牙季狂歡中！</b>記得許願齊放煙火！';
    else if (d > 1) phaseLabel = `⏳ 距離聖誕節還有 <b>${d} 天</b>（聖誕＋跨年驚喜一路連放到 01/05！）`;
    else if (d === 1) phaseLabel = '🌟 <b>平安夜倒數！</b>明天 12/25 有聖誕老人超級大禮包！';
    else if (d === 0) phaseLabel = '🎅 <b>Merry Christmas！</b>今天是聖誕節超級大禮包日！';
    else if (d >= -3) phaseLabel = `🎉 <b>聖誕節後加碼慶典（第 ${Math.abs(d)} 天）！</b>馬上銜接 12/29 跨年活動！`;
    countdownEl.innerHTML = `
      <div>${phaseLabel}</div>
      <div style="margin-top:4px;color:#fef2f2;">
        今日（${escapeHtml(todayGift.label || '今天')}）：<b>${escapeHtml(todayGift.icon)} ${escapeHtml(todayGift.title)}</b>（+${todayGift.energy} 能量 · ${todayGift.bossDamage} 傷害）
      </div>
    `;
  }

  const msRow = $('holiday-milestone-row');
  if (msRow) {
    const milestones = Array.isArray(adv.milestones)
      ? adv.milestones
      : [
          { days: 3, icon: '🔔', title: '3天獎勵', bonusEnergy: 30 },
          { days: 7, icon: '❄️', title: '7天獎勵', bonusEnergy: 60 },
          { days: 12, icon: '🎅', title: '12天獎勵', bonusEnergy: 100 },
        ];
    const myMs = me && Array.isArray(adv.milestonesClaimed?.[me.id]) ? adv.milestonesClaimed[me.id] : [];
    msRow.innerHTML = milestones
      .map((ms) => {
        const done = myDates.length >= ms.days || myMs.includes(ms.days);
        return `<div class="milestone-pill ${done ? 'done' : ''}" title="${escapeHtml(ms.title)}：累積拆滿 ${ms.days} 天額外 +${ms.bonusEnergy} 能量">${done ? '✅' : ms.icon} 滿${ms.days}天 +${ms.bonusEnergy}</div>`;
      })
      .join('');
  }

  const advGrid = $('holiday-advent-grid');
  if (advGrid) {
    const cal = Array.isArray(adv.calendar) ? adv.calendar : [];
    const claimedMds = new Set(myDates.map((dt) => String(dt).slice(5)));
    advGrid.innerHTML = cal
      .map((item) => {
        const isClaimed = claimedMds.has(item.md);
        const isToday = item.md === todayMd;
        const isFuture = isAdventMdFuture(item.md, todayMd);
        const cls = [
          'advent-cell',
          item.tier || 'normal',
          isToday ? 'today' : '',
          isClaimed ? 'claimed' : '',
          !isToday && !isClaimed && isFuture ? 'locked' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const tag = isClaimed ? '已拆✓' : isToday ? '今日!' : item.tier === 'grand' ? '大獎★' : `+${item.energy}`;
        return `
          <button type="button" class="${cls}" data-advent-md="${escapeHtml(item.md)}" title="${escapeHtml(item.label)} ${escapeHtml(item.title)}">
            <span class="adv-date">${escapeHtml(item.label)}</span>
            <span class="adv-ico">${isClaimed ? '✅' : escapeHtml(item.icon)}</span>
            <span class="adv-tag">${escapeHtml(tag)}</span>
          </button>
        `;
      })
      .join('');
  }

  const giftBadge = $('holiday-gift-badge');
  if (giftBadge) {
    giftBadge.textContent = myHolidayGift ? `✅ 已拆 ${myDates.length} 天` : '🎁 今日可領';
    giftBadge.className = `mystery-status-pill ${myHolidayGift ? 'locked' : 'ready'}`;
  }
  const giftBtn = $('btn-claim-holiday-gift');
  if (giftBtn) {
    giftBtn.disabled = myHolidayGift;
    giftBtn.textContent = myHolidayGift
      ? `✅ 今日已拆（已集 ${myDates.length} 天）`
      : `🎁 拆 ${todayGift.label || '今日'} 禮盒 (+${todayGift.energy})`;
  }
  const xmasToggleBtn = $('btn-enable-christmas');
  if (xmasToggleBtn) {
    xmasToggleBtn.textContent = isXmas ? '✨ 已開啟聖誕雪夜' : '🎄 切換聖誕雪夜';
  }
  if (isXmas) {
    audio.setBgmMood('christmas');
  }
  renderNewYearWishes(room);

  // Beach Drift Bottles
  const bottles = Array.isArray(room.bottles) ? room.bottles : [];
  const unopenedCount = Number(room.unopenedBottleCount || 0);
  const countPill = $('bottles-count-pill');
  if (countPill) {
    countPill.textContent = unopenedCount > 0 ? `✨ ${unopenedCount} 瓶未撿` : '海灘已清空';
    countPill.className = `mystery-status-pill ${unopenedCount > 0 ? 'ready' : 'locked'}`;
  }
  const bList = $('bottles-list');
  if (bList) {
    bList.innerHTML = '';
    if (bottles.length === 0) {
      bList.innerHTML = '<div class="feed-item">沙灘上目前沒有漂流瓶，寫一句鼓勵丟進海裡吧！</div>';
    } else {
      const sorted = [...bottles].reverse().slice(0, 6);
      for (const b of sorted) {
        const isOpened = Boolean(b.openedAt || b.openedByMemberId);
        const sender = b.isAnonymous ? '神秘旅人' : b.fromMemberName || '同伴';
        const row = document.createElement('div');
        row.className = `bottle-item ${isOpened ? '' : 'unopened'}`;
        row.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong>🍾 來自 ${escapeHtml(sender)}</strong>
            <span class="mystery-status-pill ${isOpened ? 'solved' : 'ready'}">${isOpened ? `✅ ${escapeHtml(b.openedByName || '已撿取')}` : '✨ 漂流中'}</span>
          </div>
          <div>「${escapeHtml(b.message)}」</div>
          ${
            !isOpened
              ? `<div><button type="button" class="btn btn-sm btn-cheer" data-open-bottle="${escapeHtml(b.id)}">🍾 撿起並完成 (+25 能量)</button></div>`
              : ''
          }
        `;
        bList.appendChild(row);
      }
    }
  }
}

async function handleFacilityAction(facilityId) {
  const me = getActiveMember();
  if (facilityId === 'campfire') {
    try {
      const res = await drawCampfireFortune(state.roomCode, me?.id);
      applyRoomData(res);
      audio.playCrystal();
      const f = res.fortune;
      showToast(
        `🎋 今日營火幸運運動：${f?.exercise || '伸展'}（打卡雙倍基礎能量！）${f?.luckyTip ? ` — ${f.luckyTip}` : ''}`,
        'cheer'
      );
    } catch (err) {
      showToast(`抽籤失敗：${err.message}`, 'warn');
    }
    return;
  }

  if (facilityId === 'hotspring') {
    try {
      const res = await useHotSpring(state.roomCode, me?.id);
      applyRoomData(res);
      audio.playCrystal();
      showToast(res.message || '♨️ 泡完星空溫泉！獲得連勝護盾 & +10 團隊能量！', 'success');
    } catch (err) {
      showToast(`泡溫泉失敗：${err.message}`, 'warn');
    }
    return;
  }

  if (facilityId === 'ferris') {
    const pos = world.getFacilityPosition?.('ferris');
    closeSheets(true);
    if (pos) {
      player.focusOnPosition(pos.clone().add(new THREE.Vector3(0, 12, 0)));
      state.cameraMode = 'orbit';
      updateCameraButton();
    }
    audio.playUiTap();
    showToast('🎡 正在摩天輪最高點俯瞰整座群島！', 'success');
    return;
  }

  const pos = world.getFacilityPosition?.(facilityId);
  if (pos) {
    player.focusOnPosition(pos);
    state.cameraMode = 'orbit';
    updateCameraButton();
  }
  closeSheets();
  showToast('📍 鏡頭已飛往島嶼地標！');
}

// ============================================================================
// Sheet 6: Island Chat Room (3D Speech Bubbles)
// ============================================================================
function markChatMessagesSeen() {
  const msgs = state.room?.messages || [];
  for (const m of msgs) {
    if (m.id) state.seenMessageIds.add(m.id);
  }
  const chatBadge = $('chat-badge');
  if (chatBadge) chatBadge.classList.add('hidden');
}

function formatChatTime(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function renderChatSheet(scrollToBottom = false) {
  const listEl = $('chat-message-list');
  if (!listEl || !state.room) return;

  const wasNearBottom =
    scrollToBottom || listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight < 60;

  const me = getActiveMember();
  const msgs = state.room.messages || [];
  const lastMsg = msgs[msgs.length - 1];
  const chatSig = `${me?.id || ''}|${msgs.length}|${lastMsg?.id || ''}`;
  if (listEl.dataset.chatSig !== chatSig) {
    listEl.innerHTML = '';

    if (msgs.length === 0) {
      listEl.innerHTML =
        '<div class="feed-item">島嶼聊天室還很安靜，發第一句話讓 3D 角色頭頂冒出對話泡泡吧！</div>';
    } else {
      for (const msg of msgs) {
        const isMine = Boolean(me && msg.memberId === me.id);
        const styleMeta = getStyleMeta(msg.avatarStyle);
        const timeStr = formatChatTime(msg.createdAt);
        const replyHtml = msg.replyToName
          ? `<span class="chat-reply-tag">@${escapeHtml(msg.replyToName)}</span>`
          : '';

        const item = document.createElement('div');
        item.className = `chat-msg ${isMine ? 'mine' : ''}`;
        item.innerHTML = `
          <div class="chat-msg-head">
            <span class="chat-msg-author">
              <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${escapeHtml(msg.avatarColor || '#38bdf8')};"></span>
              <span>${styleMeta.icon} ${escapeHtml(msg.memberName || '同伴')}</span>
            </span>
            <span class="chat-msg-time">${escapeHtml(timeStr)}</span>
          </div>
          <div class="chat-msg-text">${replyHtml}${escapeHtml(msg.text)}</div>
          ${
            !isMine
              ? `<div class="chat-msg-actions"><button type="button" class="chat-reply-btn" data-reply-member="${escapeHtml(msg.memberId)}" data-reply-name="${escapeHtml(msg.memberName || '同伴')}">↩ 回覆</button></div>`
              : ''
          }
        `;
        listEl.appendChild(item);
      }
    }
    listEl.dataset.chatSig = chatSig;
  }

  // Reply banner
  const replyBanner = $('chat-reply-banner');
  if (replyBanner) {
    if (state.chatReplyTo) {
      $('chat-reply-label').textContent = `正在回覆 @${state.chatReplyTo.memberName}`;
      replyBanner.classList.remove('hidden');
    } else {
      replyBanner.classList.add('hidden');
    }
  }

  if (wasNearBottom) {
    listEl.scrollTop = listEl.scrollHeight;
  }
}

async function handleSendChat(textOverride = null) {
  const me = getActiveMember();
  if (!me) return;
  const inputEl = $('input-chat-msg');
  const text = String(textOverride !== null ? textOverride : inputEl?.value || '').trim();
  if (!text) {
    showToast('請輸入聊天訊息', 'warn');
    return;
  }

  const replyToMemberId = state.chatReplyTo?.memberId || undefined;
  if (textOverride === null && inputEl) inputEl.value = '';
  state.chatReplyTo = null;

  try {
    const res = await sendChatMessage(state.roomCode, {
      memberId: me.id,
      text,
      replyToMemberId,
    });
    if (res.chatMessage?.id) {
      state.seenMessageIds.add(res.chatMessage.id);
    }
    world.showChatBubble?.(me.id, text);
    audio.playUiTap();
    applyRoomData(res);
    renderChatSheet(true);
  } catch (e) {
    showToast(`發送訊息失敗：${e.message}`, 'warn');
  }
}

// ============================================================================
// Sheet 7: Field Journal (#sheet-journal), Lore Overlay (#lore-overlay),
// Scenic Mode & Opening Vignette (YARETA Narrative Presentation)
// ============================================================================
function getTreeStageInfo(room) {
  const energy = room?.teamEnergy || 0;
  const bossDefeated = Boolean(room?.weeklyBoss?.defeated);
  let stageIdx = 0;
  if (energy >= 800 || bossDefeated) stageIdx = 3;
  else if (energy >= 400) stageIdx = 2;
  else if (energy >= 150) stageIdx = 1;
  return { ...TREE_STAGES[stageIdx], energy, bossDefeated };
}

const SKY_ISLAND_LORE = [
  {
    id: 1,
    icon: '🌅',
    name: '晨光起點島',
    landmark: '白色迎風風車塔 ＋ 日式暖燈涼亭',
    unlockEnergy: 0,
    desc: '旅程起點！轉動的白色風車與木造涼亭迎接每位早起伸展、散步打卡的夥伴。',
  },
  {
    id: 2,
    icon: '⚡',
    name: '疾風鍛鍊島',
    landmark: '雲端環島紅白跑道 ＋ 3 座疾風加速環 ＋ 黃金啞鈴碑',
    unlockEnergy: 150,
    desc: '團隊累積 150 能量解鎖！高空跑道與旋轉加速光環，最適合跑步、自行車與有氧衝刺。',
  },
  {
    id: 3,
    icon: '✨',
    name: '星輝耐力島',
    landmark: '紫金三層星象渾天儀 ＋ 6 座星輝水晶石柱',
    unlockEnergy: 400,
    desc: '團隊累積 400 能量解鎖！寧靜懸浮的星象觀測台，見證大家瑜珈、早睡與持續耐力。',
  },
  {
    id: 4,
    icon: '👑',
    name: '天際巔峰島',
    landmark: '六柱大理石黃金圓頂聖殿 ＋ 雙聖火炬 ＋ 旋轉皇冠星芒',
    unlockEnergy: 800,
    desc: '團隊累積 800 能量解鎖！全群島最高榮耀聖殿，點燃雙座黃金聖火慶祝護肝登頂！',
  },
];

function renderJournalSheet() {
  const room = state.room;
  if (!room) return;

  // 4-Biome Island Theme Switcher
  const themePicker = $('island-theme-picker');
  if (themePicker) {
    const activeTheme = room.islandTheme || world.getActiveIslandTheme?.() || 'emerald';
    themePicker.innerHTML = ISLAND_THEME_LIST.map(
      (t) => `
        <button type="button" class="theme-card-btn ${t.id === activeTheme ? 'selected' : ''}" data-island-theme="${t.id}">
          <span class="theme-card-ico">${t.icon}</span>
          <span style="display:flex;flex-direction:column;gap:1px;">
            <span>${t.label}</span>
            <span style="font-size:10px;font-weight:500;color:var(--text-muted);">${t.sub}</span>
          </span>
        </button>
      `
    ).join('');
  }

  const info = getTreeStageInfo(room);
  $('tree-stage-badge').textContent = `Stage ${info.stage} / 4`;
  $('tree-stage-badge').className = `mystery-status-pill ${info.stage >= 4 ? 'solved' : 'ready'}`;
  $('tree-stage-title').textContent = `🌳 ${info.title}`;
  $('tree-stage-desc').textContent = info.desc;

  if (info.stage >= 4) {
    $('tree-stage-fill').style.width = '100%';
    $('tree-stage-next').textContent = info.bossDefeated
      ? '✨ 魔王已擊敗，巨樹綻放最高階段黃金星光！'
      : '✨ 巨樹已達滿級黃金星樹狀態！';
  } else {
    const span = Math.max(1, info.nextEnergy - info.minEnergy);
    const pct = Math.max(6, Math.min(100, ((info.energy - info.minEnergy) / span) * 100));
    $('tree-stage-fill').style.width = `${pct.toFixed(1)}%`;
    $('tree-stage-next').textContent = `距離下一階段還需 ${Math.max(0, info.nextEnergy - info.energy)} 能量`;
  }

  // 4 Floating Sky Islands Guide
  const skyListEl = $('sky-islands-guide-list');
  if (skyListEl) {
    const unlockedCount = Number(room.unlockedIslands || 1);
    skyListEl.innerHTML = SKY_ISLAND_LORE.map((isl, idx) => {
      const unlocked = idx < unlockedCount;
      const statusPill = unlocked
        ? '<span class="mystery-status-pill solved">✅ 已解鎖</span>'
        : `<span class="mystery-status-pill locked">🔒 需 ${isl.unlockEnergy} 能量</span>`;
      return `
        <div class="card facility-card ${unlocked ? 'built' : ''}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:14px;">${isl.icon} 第 ${isl.id} 島・${isl.name}</strong>
            ${statusPill}
          </div>
          <div style="font-size:12px;color:#fde68a;font-weight:700;">🏛️ ${isl.landmark}</div>
          <div style="font-size:12px;color:var(--text-secondary);line-height:1.48;">${isl.desc}</div>
          <div>
            <button type="button" class="btn btn-sm ${unlocked ? 'btn-primary' : ''}" data-visit-sky-island="${isl.id}">
              📍 飛去參觀${unlocked ? '' : '（遠眺）'}
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  // Co-Built Island Facilities
  const facEl = $('facility-list');
  if (facEl) {
    facEl.innerHTML = '';
    const items = room.facilities?.items || [];
    for (const f of items) {
      const card = document.createElement('div');
      card.className = `card facility-card ${f.built ? 'built' : f.canBuild ? 'can-build' : ''}`;
      const statusPill = f.built
        ? '<span class="mystery-status-pill solved">✅ 已建成</span>'
        : f.canBuild
          ? '<span class="mystery-status-pill ready">✨ 可建造！</span>'
          : `<span class="mystery-status-pill locked">🔒 需 ${f.unlockEnergy} 能量</span>`;
      const playLabel = FACILITY_PLAY_LABELS[f.id];
      const actionHtml = f.built
        ? `<div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${playLabel ? `<button type="button" class="btn btn-sm btn-primary" data-play-facility="${escapeHtml(f.id)}">${playLabel}</button>` : ''}
            <button type="button" class="btn btn-sm" data-visit-facility="${escapeHtml(f.id)}">📍 飛去參觀</button>
          </div>`
        : f.canBuild
          ? `<button type="button" class="btn btn-sm btn-cheer" data-build-facility="${escapeHtml(f.id)}">🏗️ 立即建造！</button>`
          : '';

      card.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <strong style="font-size:14px;">${escapeHtml(f.icon || '🏗️')} ${escapeHtml(f.name)}</strong>
          ${statusPill}
        </div>
        <div style="font-size:12px;color:var(--text-secondary);line-height:1.45;">${escapeHtml(f.desc || '')}</div>
        ${actionHtml ? `<div style="margin-top:2px;">${actionHtml}</div>` : ''}
      `;
      facEl.appendChild(card);
    }
  }

  const discovered = new Set(room.mysteries?.discoveredRelics || []);
  const listEl = $('journal-lore-list');
  if (!listEl) return;
  listEl.innerHTML = '';

  for (const tablet of LORE_TABLETS) {
    const isFound = discovered.has(`lore_${tablet.id}`);
    const card = document.createElement('div');
    card.className = `card lore-list-card ${isFound ? 'discovered' : ''}`;
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <strong style="font-size:14px;">${escapeHtml(tablet.tag)}</strong>
        <span class="mystery-status-pill ${isFound ? 'solved' : 'locked'}">${isFound ? '✨ 已拓印' : '🔒 未發現'}</span>
      </div>
      <div style="font-size:13px;font-weight:700;color:${isFound ? '#fef3c7' : 'var(--text-secondary)'};">
        ${isFound ? escapeHtml(tablet.title) : escapeHtml(tablet.hint)}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:2px;">
        ${
          isFound
            ? `<button type="button" class="btn btn-sm btn-primary" data-read-lore="${tablet.id}">📜 閱讀銘文</button>`
            : ''
        }
        <button type="button" class="btn btn-sm" data-fly-lore="${tablet.id}">
          ${isFound ? '📍 飛往石碑' : '📍 前往探索'}
        </button>
      </div>
    `;
    listEl.appendChild(card);
  }
}

async function openLoreOverlay(loreId, { discover = false } = {}) {
  const tablet = LORE_TABLETS.find((t) => t.id === Number(loreId));
  const overlay = $('lore-overlay');
  if (!tablet || !overlay) return;

  $('lore-tag').textContent = tablet.tag;
  $('lore-title').textContent = tablet.title;
  $('lore-body').textContent = tablet.body;
  $('lore-reward-pill').classList.add('hidden');
  overlay.classList.remove('hidden');
  audio.playUiTap();

  if (discover && state.room) {
    const relicId = `lore_${tablet.id}`;
    const alreadyFound = (state.room.mysteries?.discoveredRelics || []).includes(relicId);
    if (!alreadyFound) {
      const me = getActiveMember();
      try {
        const res = await discoverRelic(state.roomCode, { memberId: me?.id, relicId });
        applyRoomData(res);
        if (res.newlyDiscovered) {
          $('lore-reward-pill').classList.remove('hidden');
          audio.playCrystal();
          showToast(`🗿 發現古代石碑「${tablet.title}」！+10 能量 & +1 線索`, 'success');
        }
      } catch {
        // ignore network errors silently when reading lore
      }
    }
  }
}

function closeLoreOverlay() {
  const overlay = $('lore-overlay');
  if (!overlay || overlay.classList.contains('hidden')) return;
  overlay.classList.add('hidden');
  audio.playUiTap();
}

function setScenicMode(enabled) {
  const active = Boolean(enabled);
  if (active) closeSheets(true);
  document.body.classList.toggle('scenic-mode', active);
  $('btn-exit-scenic')?.classList.toggle('hidden', !active);
  audio.playUiTap();
  if (active) {
    showToast('📷 已進入純淨觀景模式，點擊右下角可恢復介面');
  }
  return active;
}

function initIntroVignette() {
  const el = $('intro-vignette');
  if (!el) return;
  try {
    if (sessionStorage.getItem('skycrest_intro_seen') === '1') return;
    sessionStorage.setItem('skycrest_intro_seen', '1');
  } catch {
    // ignore storage errors
  }
  el.classList.remove('hidden');
  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    el.classList.add('fade-out');
    setTimeout(() => el.classList.add('hidden'), 720);
  };
  el.addEventListener('click', dismiss, { once: true });
  setTimeout(dismiss, 2600);
}

// ============================================================================
// Mobile Virtual Joystick & Glide Touch Controls
// ============================================================================
function initMobileControls() {
  const zone = $('joystick-zone');
  const knob = $('joystick-knob');
  const maxR = 34;
  let activePointerId = null;
  let center = { x: 0, y: 0 };

  function resetStick() {
    activePointerId = null;
    knob.style.transform = 'translate(0px, 0px)';
    virtualInput.moveX = 0;
    virtualInput.moveY = 0;
    player.setVirtualInput({ ...virtualInput });
  }

  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    activePointerId = e.pointerId;
    zone.setPointerCapture(e.pointerId);
    const rect = zone.getBoundingClientRect();
    center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateStick(e.clientX, e.clientY);
  });

  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activePointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  });

  zone.addEventListener('pointerup', (e) => {
    if (e.pointerId === activePointerId) resetStick();
  });
  zone.addEventListener('pointercancel', (e) => {
    if (e.pointerId === activePointerId) resetStick();
  });

  function updateStick(cx, cy) {
    let dx = cx - center.x;
    let dy = cy - center.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    virtualInput.moveX = dx / maxR;
    virtualInput.moveY = -dy / maxR; // up on stick = forward (+1)
    player.setVirtualInput({ ...virtualInput });
  }

  function bindHoldButton(btn, key) {
    if (!btn) return;
    const setVal = (val) => {
      virtualInput[key] = val;
      btn.classList.toggle('active', val);
      player.setVirtualInput({ ...virtualInput });
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btn.setPointerCapture(e.pointerId);
      setVal(true);
    });
    btn.addEventListener('pointerup', () => setVal(false));
    btn.addEventListener('pointercancel', () => setVal(false));
    btn.addEventListener('lostpointercapture', () => setVal(false));
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  bindHoldButton($('btn-touch-jump'), 'jump');
  bindHoldButton($('btn-touch-boost'), 'boost');
  bindHoldButton($('btn-touch-descend'), 'descend');

  $('btn-touch-glider-skin')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const cur = player.getGliderSkin ? player.getGliderSkin() : 'sun_gold';
    const idx = GEAR_GLIDER_LIST.findIndex((g) => g.id === cur);
    const next = GEAR_GLIDER_LIST[(idx + 1) % GEAR_GLIDER_LIST.length];
    player.setGliderSkin?.(next.id);
    audio.playCrystal();
    showToast(`🪂 已切換滑翔翼：${next.label}`, 'success');
    const me = getActiveMember();
    if (me && state.roomCode) {
      try {
        const res = await updateMemberStyle(state.roomCode, me.id, {
          avatarGear: { ...(me.avatarGear || {}), glider: next.id },
        });
        applyRoomData(res);
      } catch {
        // keep local visual change even if offline
      }
    }
  });
}

// ============================================================================
// Canvas Raycasting for Friend Avatars
// ============================================================================
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let pointerDownPos = null;
let pointerDownTime = 0;

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  pointerDownPos = { x: e.clientX, y: e.clientY };
  pointerDownTime = performance.now();
});

canvas.addEventListener('pointerup', (e) => {
  if (!pointerDownPos) return;
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  const elapsed = performance.now() - pointerDownTime;
  pointerDownPos = null;

  // Only treat as tap/click if minimal drag and quick press
  if (dist > 8 || elapsed > 380) return;

  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointerNDC, camera);
  const memberInteractables = world.getMemberInteractables();
  const mysteryInteractables = world.getMysteryInteractables ? world.getMysteryInteractables() : [];
  const bossInteractables = world.getBossInteractables ? world.getBossInteractables() : [];
  const loreInteractables = world.getLoreInteractables ? world.getLoreInteractables() : [];
  const petInteractables = world.getPetInteractables ? world.getPetInteractables() : [];
  const facilityInteractables = world.getFacilityInteractables ? world.getFacilityInteractables() : [];
  const bottleInteractables = world.getBottleInteractables ? world.getBottleInteractables() : [];
  const billboardInteractables = world.getBillboardInteractables ? world.getBillboardInteractables() : [];
  const holidayGiftInteractables = world.getHolidayGiftInteractables ? world.getHolidayGiftInteractables() : [];
  const skyIslandInteractables = world.getSkyIslandInteractables ? world.getSkyIslandInteractables() : [];
  const hits = raycaster.intersectObjects(
    [
      ...memberInteractables,
      ...mysteryInteractables,
      ...bossInteractables,
      ...loreInteractables,
      ...petInteractables,
      ...facilityInteractables,
      ...bottleInteractables,
      ...billboardInteractables,
      ...holidayGiftInteractables,
      ...skyIslandInteractables,
    ],
    true
  );
  if (!hits.length) return;

  let obj = hits[0].object;
  let memberId = null;
  let chapterId = null;
  let hitBoss = false;
  let loreId = null;
  let hitPet = false;
  let facilityId = null;
  let hitBottle = false;
  let hitBillboard = false;
  let hitHolidayGift = false;
  let skyIslandId = null;
  while (obj) {
    if (obj.userData?.type === 'member' && obj.userData.memberId) {
      memberId = obj.userData.memberId;
      break;
    }
    if (obj.userData?.type === 'mystery' && obj.userData.chapterId) {
      chapterId = obj.userData.chapterId;
      break;
    }
    if (obj.userData?.type === 'boss') {
      hitBoss = true;
      break;
    }
    if (obj.userData?.type === 'lore' && obj.userData.loreId) {
      loreId = obj.userData.loreId;
      break;
    }
    if (obj.userData?.type === 'pet') {
      hitPet = true;
      break;
    }
    if (obj.userData?.type === 'facility' && obj.userData.facilityId) {
      facilityId = obj.userData.facilityId;
      break;
    }
    if (obj.userData?.type === 'bottle') {
      hitBottle = true;
      break;
    }
    if (obj.userData?.type === 'billboard') {
      hitBillboard = true;
      break;
    }
    if (obj.userData?.type === 'holiday_gift') {
      hitHolidayGift = true;
      break;
    }
    if (obj.userData?.type === 'sky_island' && obj.userData.islandId) {
      skyIslandId = Number(obj.userData.islandId);
      break;
    }
    obj = obj.parent;
  }

  if (memberId) {
    state.focusedMemberId = memberId;
    const pos = world.getMemberPosition(memberId);
    if (pos) {
      player.focusOnPosition(pos);
      state.cameraMode = 'orbit';
      updateCameraButton();
    }
    world.showChatBubble?.(memberId, pickEasterLine('teammate'), 8);
    openSheet('team');
    const me = getActiveMember();
    if (!me || me.id !== memberId) {
      openCheerComposer(memberId);
    }
  } else if (chapterId) {
    state.focusedMysteryChapterId = chapterId;
    const pos = world.getMysteryPosition?.(chapterId);
    if (pos) {
      player.focusOnPosition(pos);
      state.cameraMode = 'orbit';
      updateCameraButton();
    }
    openSheet('mystery');
    const cardEl = document.querySelector(`[data-chapter-card="${chapterId}"]`);
    cardEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } else if (hitBoss) {
    const pos = world.getBossPosition?.();
    if (pos) {
      player.focusOnPosition(pos);
      state.cameraMode = 'orbit';
      updateCameraButton();
    }
    showToast(`👾 ${state.room?.weeklyBoss?.name || '本週魔王'}：「${pickEasterLine('boss')}」`);
    openSheet('boss');
  } else if (loreId) {
    const pos = world.getLorePosition?.(loreId);
    if (pos) {
      player.focusOnPosition(pos);
      state.cameraMode = 'orbit';
      updateCameraButton();
    }
    openLoreOverlay(loreId, { discover: true });
  } else if (hitPet) {
    const pos = world.getPetPosition?.();
    if (pos) {
      player.focusOnPosition(pos);
      state.cameraMode = 'orbit';
      updateCameraButton();
    }
    world.triggerPetHeartBurst?.();
    audio.playCheer();
    showToast(`🦊 ${state.room?.guardianPet?.name || '護肝守護狐'}：「${pickEasterLine('pet')}」`);
    openSheet('quests');
  } else if (facilityId) {
    showToast(`🏕️ 「${pickEasterLine('facility')}」`);
    handleFacilityAction(facilityId);
  } else if (hitBottle) {
    const pos = world.getBottlePosition?.();
    if (pos) {
      player.focusOnPosition(pos);
      state.cameraMode = 'orbit';
      updateCameraButton();
    }
    audio.playCrystal();
    openSheet('quests');
    setTimeout(() => {
      $('bottles-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  } else if (hitBillboard) {
    const fp = state.room?.featuredPhoto;
    if (fp?.workoutId) {
      const cap = `🏆 本週人氣榮譽打卡照 · ${fp.memberName} · ${fp.exercise}（❤️ ${fp.likesCount || 0} 互動）`;
      openPhotoLightbox(fp.workoutId, cap);
    } else {
      openSheet('team');
      showToast('📸 上傳運動照並互相按讚留言，就會登上 3D 榮譽打卡看板！');
    }
  } else if (hitHolidayGift) {
    handleClaimHolidayGift();
  } else if (skyIslandId) {
    const meta = SKY_ISLAND_LORE.find((i) => i.id === skyIslandId);
    const pos = world.getSkyIslandPosition?.(skyIslandId);
    if (pos) {
      player.focusOnPosition(pos);
      state.cameraMode = 'orbit';
      updateCameraButton();
    }
    audio.playUiTap();
    if (meta) {
      showToast(`${meta.icon} ${meta.name}（${meta.landmark}）— ${meta.desc}`);
    }
  }
});

async function handleEnableNewYearMode() {
  try {
    world.setIslandTheme?.('newyear');
    applySkyPreset('starlight', true);
    audio.setBgmMood('starlight');
    audio.playCrystal();
    const res = await updateIslandTheme(state.roomCode, 'newyear', state.activeMemberId || '');
    applyRoomData(res);
    world.triggerFireworks?.(4);
    showToast('🎆 已切換成「2027 跨年煙火主題」！祈福天燈、金色光環與慶祝煙火已全面啟動！', 'success');
  } catch (err) {
    showToast(`切換跨年主題失敗：${err.message}`, 'warn');
  }
}

async function handleEnableChristmasMode() {
  try {
    world.setIslandTheme?.('christmas');
    applySkyPreset('starlight', true);
    audio.setBgmMood('christmas');
    audio.playCrystal();
    const res = await updateIslandTheme(state.roomCode, 'christmas', state.activeMemberId || '');
    applyRoomData(res);
    world.triggerFireworks?.();
    showToast('🎄 已開啟聖誕雪夜特別版！飄雪、星光聖誕樹、雪橇與《Jingle Bells》已啟動！', 'success');
  } catch (err) {
    showToast(`切換聖誕主題失敗：${err.message}`, 'warn');
  }
}

async function handleClaimHolidayGift() {
  const me = getActiveMember();
  if (!me) {
    showToast('請先加入房間才能拆聖誕禮盒喔！', 'warn');
    openSheet('room');
    return;
  }
  try {
    const res = await claimHolidayGift(state.roomCode, me.id);
    applyRoomData(res);
    if (res.alreadyClaimed) {
      showToast('🎄 你今天已經拆過聖誕樹下的禮盒囉，明天再來領新祝福！');
      return;
    }
    audio.playCrystal();
    world.triggerFireworks?.();
    if (res.gift?.tier === 'grand' || res.milestoneUnlocked) {
      setTimeout(() => world.triggerFireworks?.(), 550);
    }
    if (res.bossDamage) {
      world.spawnBossDamageNumber?.(res.bossDamage, 'crit');
    }
    const g = res.gift || { icon: '🎁', title: '聖誕護肝祝福', desc: '祝你聖誕快樂！' };
    const msMsg = res.milestoneUnlocked
      ? ` 🏆 並達成累積 ${res.milestoneUnlocked.days} 天「${res.milestoneUnlocked.icon} ${res.milestoneUnlocked.title}」額外 +${res.milestoneUnlocked.bonusEnergy} 能量！`
      : '';
    showToast(`🎁 [${g.label || '今日'}] 獲得「${g.icon} ${g.title}」（+${res.energyGained} 能量）！${g.desc}${msMsg}`, 'success');
  } catch (err) {
    showToast(`領取聖誕禮盒失敗：${err.message}`, 'warn');
  }
}

// ============================================================================
// Event Bindings
// ============================================================================
function bindEvents() {
  // Top HUD
  $('btn-room').addEventListener('click', () => openSheet('room'));
  $('btn-copy-invite').addEventListener('click', copyInviteLink);
  $('btn-energy-info').addEventListener('click', () => openSheet('team'));
  $('btn-boss-hud')?.addEventListener('click', () => {
    state.bossTab = 'raid';
    openSheet('boss');
  });
  $('btn-quests-hud')?.addEventListener('click', () => openSheet('quests'));
  $('btn-holiday-banner')?.addEventListener('click', () => {
    const isNewYearPhase = state.room?.holidayAdvent?.phase === 'newyear';
    if (isNewYearPhase) {
      if (state.room?.islandTheme !== 'newyear') {
        handleEnableNewYearMode();
      } else {
        state.bossTab = 'quests';
        openSheet('boss');
      }
      return;
    }
    if (state.room?.islandTheme !== 'christmas') {
      handleEnableChristmasMode();
    } else {
      state.bossTab = 'quests';
      openSheet('boss');
    }
  });
  $('btn-enable-christmas')?.addEventListener('click', () => {
    handleEnableChristmasMode();
    closeSheets(true);
  });
  $('btn-claim-holiday-gift')?.addEventListener('click', handleClaimHolidayGift);
  $('holiday-advent-grid')?.addEventListener('click', (e) => {
    const cell = e.target.closest('[data-advent-md]');
    if (!cell) return;
    const md = cell.dataset.adventMd;
    const adv = state.room?.holidayAdvent;
    const cal = Array.isArray(adv?.calendar) ? adv.calendar : [];
    const item = cal.find((x) => x.md === md);
    if (!item) return;

    const me = getActiveMember();
    const myDates = me && Array.isArray(adv?.claimedByMember?.[me.id]) ? adv.claimedByMember[me.id] : [];
    const isClaimed = myDates.some((dt) => String(dt).slice(5) === md);
    const todayMd = adv?.todayMd || '';

    if (md === todayMd) {
      if (isClaimed) {
        showToast(`✅ 今日（${item.label}）已領取「${item.icon} ${item.title}」：${item.desc}`);
      } else {
        handleClaimHolidayGift();
      }
      return;
    }
    if (isClaimed) {
      showToast(`✅ ${item.label} 已拆開「${item.icon} ${item.title}」（+${item.energy} 能量）：${item.desc}`);
    } else if (isAdventMdFuture(md, todayMd)) {
      showToast(`🤫 ${item.label} 驚喜預告：「${item.icon} ${item.title}」（+${item.energy} 能量）！當天記得回來拆喔！`);
    } else {
      showToast(`🎄 ${item.label}（${item.icon} ${item.title}）已過期～明天記得回來拆新禮盒，累積滿 3/7/12 天一樣領大獎！`);
    }
  });
  $('btn-equip-newyear-set')?.addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me) {
      openSheet('room');
      return;
    }
    try {
      const res = await updateMemberStyle(state.roomCode, me.id, {
        avatarStyle: me.avatarStyle || 'explorer',
        avatarGear: {
          head: 'sunrise_crown',
          back: 'firework_cape',
          hand: 'sparkler_wand',
        },
      });
      applyRoomData(res);
      audio.playIslandUnlock();
      world.triggerAvatarCelebrate?.(me.id);
      world.triggerFireworks?.();
      closeSheets(true);
      showToast('🎆 已換上跨年套裝「元旦日出冠冕＋跨年煙火披風＋2027 許願仙女棒」！', 'success');
    } catch (err) {
      showToast(`換裝失敗：${err.message}`, 'warn');
    }
  });
  $('btn-submit-wish')?.addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me) {
      openSheet('room');
      return;
    }
    const input = $('input-newyear-wish');
    const text = input?.value.trim() || '';
    if (!text) {
      showToast('請先輸入你的 2027 護肝願望！', 'warn');
      return;
    }
    try {
      const res = await postNewYearWish(state.roomCode, me.id, text);
      if (input) input.value = '';
      applyRoomData(res);
      audio.playCrystal();
      world.triggerAvatarCelebrate?.(me.id);
      showToast(
        res.energyGained > 0
          ? `🎆 許願成功！願望球已掛上生命巨樹（+${res.energyGained} 能量）`
          : '🎆 已更新你的 2027 護肝願望球！',
        'success'
      );
    } catch (err) {
      showToast(`許願失敗：${err.message}`, 'warn');
    }
  });
  $('btn-launch-wish-fireworks')?.addEventListener('click', () => {
    closeSheets(true);
    player.focusOnPosition(new THREE.Vector3(0, 6, 0));
    state.cameraMode = 'orbit';
    updateCameraButton();
    world.launchWishFireworks?.();
    launchConfetti();
    audio.playIslandUnlock();
    showToast('🎆 全隊 2027 護肝許願球升空！跨年煙火齊放中！', 'success');
  });
  $('btn-wish-card')?.addEventListener('click', generateAndShareWishCard);
  $('btn-equip-santa-set')?.addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me) {
      openSheet('room');
      return;
    }
    try {
      const res = await updateMemberStyle(state.roomCode, me.id, {
        avatarStyle: me.avatarStyle || 'explorer',
        avatarGear: {
          head: 'santa_hat',
          back: 'gift_sack',
          hand: 'candy_cane',
        },
      });
      applyRoomData(res);
      audio.playCrystal();
      world.triggerAvatarCelebrate?.(me.id);
      closeSheets(true);
      showToast('🎅 已一鍵換上「聖誕老人帽＋禮物大袋＋巨型拐杖糖」！', 'success');
    } catch (err) {
      showToast(`換裝失敗：${err.message}`, 'warn');
    }
  });
  $('btn-visit-holiday-gift')?.addEventListener('click', () => {
    if (state.room?.islandTheme !== 'christmas') {
      handleEnableChristmasMode();
    }
    const pos = world.getHolidayGiftPosition?.();
    if (pos) {
      player.focusOnPosition(pos);
      state.cameraMode = 'orbit';
      updateCameraButton();
    }
    closeSheets(true);
    showToast('🎄 已飛到星光聖誕樹下！直接點選 3D 禮物盒就能拆禮物喔！');
  });
  $('tab-boss-raid')?.addEventListener('click', () => switchBossTab('raid'));
  $('tab-boss-quests')?.addEventListener('click', () => switchBossTab('quests'));
  $('btn-boss-attack')?.addEventListener('click', () => openSheet('workout'));
  $('btn-boss-poster')?.addEventListener('click', generateAndSharePosterCard);
  $('btn-awards-card')?.addEventListener('click', generateAndShareAwardsCard);
  $('btn-poster-card')?.addEventListener('click', generateAndSharePosterCard);
  $('btn-nudge-card')?.addEventListener('click', () => generateAndShareNudgeCard());
  $('btn-passport-card')?.addEventListener('click', generateAndSharePassportCard);
  $('btn-card-close')?.addEventListener('click', closeCardPreviewModal);
  $('card-preview-modal')?.addEventListener('click', (e) => {
    if (e.target === $('card-preview-modal')) closeCardPreviewModal();
  });
  $('btn-card-reroll')?.addEventListener('click', async () => {
    audio.playUiTap();
    cardPreviewState.seed += 1;
    await refreshCardPreviewCanvas();
  });
  $('btn-card-share')?.addEventListener('click', async () => {
    if (!cardPreviewState.canvas) return;
    audio.playUiTap();
    await shareOrDownloadCanvas(
      cardPreviewState.canvas,
      cardPreviewState.filename,
      cardPreviewState.shareTitle,
      '📤 圖片已準備好分享到 LINE 群組！'
    );
  });

  $('btn-fire-ultimate')?.addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me) return;
    try {
      const res = await fireTeamUltimate(state.roomCode, me.id);
      applyRoomData(res);
      closeSheets(true);
      const bossPos = world.getBossPosition?.();
      if (bossPos) {
        player.focusOnPosition(bossPos);
        state.cameraMode = 'orbit';
        updateCameraButton();
      }
      world.triggerMeteorUltimate?.();
      world.triggerFireworks?.();
      audio.playIslandUnlock();
      launchConfetti();
      showToast(
        res.bossDamage?.bossDefeatedNow
          ? `☄️ 天際流星破終結魔王「${res.bossDamage.bossName}」！全員勝利！`
          : `☄️ 全隊終極奧義「天際流星破」！對魔王轟出 -${res.damage || 250} 毀滅暴擊！`,
        'cheer'
      );
    } catch (err) {
      showToast(`奧義施放失敗：${err.message}`, 'warn');
    }
  });

  $('btn-fireworks')?.addEventListener('click', () => {
    closeSheets(true);
    world.triggerFireworks?.();
    audio.playIslandUnlock();
    showToast('🎆 燦爛慶祝煙火已在群島夜空綻放！', 'cheer');
  });

  // Daily Liver Habits (Water & Early Sleep) + Beach Drift Bottles
  $('btn-drink-water')?.addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me) return;
    try {
      const res = await logWaterCup(state.roomCode, me.id);
      applyRoomData(res);
      audio.playCrystal();
      if (res.reachedGoal) {
        launchConfetti();
        showToast('💧 太棒了！今日 8 杯水達標，獲得額外 +15 能量 & +15 守護獸經驗！', 'success');
      } else if (res.alreadyMax) {
        showToast('💧 今日已經喝滿 8 杯水囉！超棒！');
      } else {
        showToast(`💧 喝水澆巨樹（${res.cupsToday}/8 杯）+${res.energyGained || 3} 團隊能量！`, 'success');
      }
    } catch (err) {
      showToast(`喝水打卡失敗：${err.message}`, 'warn');
    }
  });

  $('btn-claim-sleep')?.addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me) return;
    try {
      const res = await claimSleepStamp(state.roomCode, me.id);
      applyRoomData(res);
      audio.playCheer();
      if (res.alreadyClaimed) {
        showToast('🌙 今天已經領過早睡護肝印章囉！');
      } else {
        showToast('🌙 護肝早睡印章已蓋章！+15 團隊能量 & +15 守護獸經驗！', 'success');
      }
    } catch (err) {
      showToast(`領取印章失敗：${err.message}`, 'warn');
    }
  });

  $('btn-toss-bottle')?.addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me) return;
    const inp = $('input-bottle-msg');
    const message = (inp?.value || '').trim();
    if (!message) {
      showToast('請輸入要放入漂流瓶的鼓勵或挑戰訊息', 'warn');
      return;
    }
    const isAnonymous = Boolean($('check-bottle-anon')?.checked);
    try {
      const res = await tossBottle(state.roomCode, {
        memberId: me.id,
        message,
        isAnonymous,
      });
      if (inp) inp.value = '';
      applyRoomData(res);
      audio.playUiTap();
      showToast('🍾 神秘漂流瓶已丟入海中！+5 團隊能量', 'success');
    } catch (err) {
      showToast(`丟出漂流瓶失敗：${err.message}`, 'warn');
    }
  });

  $('bottles-list')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-open-bottle]');
    if (!btn) return;
    const me = getActiveMember();
    if (!me) return;
    try {
      const res = await openBottle(state.roomCode, btn.dataset.openBottle, me.id);
      applyRoomData(res);
      if (res.alreadyOpened) {
        showToast('🍾 這個漂流瓶已經被同伴撿走囉！');
      } else {
        audio.playIslandUnlock();
        launchConfetti();
        showToast('🍾 成功撿起並完成漂流瓶挑戰！+25 團隊能量 & +20 守護獸經驗！', 'success');
      }
    } catch (err) {
      showToast(`開啟漂流瓶失敗：${err.message}`, 'warn');
    }
  });

  // Guardian Pet & Daily Quests Interactions
  $('pet-species-picker')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-pet-species]');
    if (!btn) return;
    const me = getActiveMember();
    if (!me) return;
    const species = btn.dataset.petSpecies;
    try {
      const res = await interactPet(state.roomCode, { memberId: me.id, action: 'species', species });
      applyRoomData(res);
      audio.playCrystal();
      world.triggerPetHeartBurst?.();
      const pos = world.getPetPosition?.();
      if (pos) {
        player.focusOnPosition(pos);
        state.cameraMode = 'orbit';
        updateCameraButton();
      }
      closeSheets(true);
      showToast(res.message || `✨ 已召喚新護肝神獸降臨群島！`, 'success');
    } catch (err) {
      showToast(`召喚神獸失敗：${err.message}`, 'warn');
    }
  });

  $('btn-pet-stroke')?.addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me) return;
    world.triggerPetHeartBurst?.();
    audio.playCheer();
    try {
      const res = await interactPet(state.roomCode, { memberId: me.id, action: 'pet' });
      applyRoomData(res);
      showToast(res.message || '💕 守護獸開心地搖尾巴！+15 XP & +5 能量', 'cheer');
    } catch (err) {
      showToast(`互動失敗：${err.message}`, 'warn');
    }
  });

  $('btn-pet-find')?.addEventListener('click', () => {
    const pos = world.getPetPosition?.();
    if (pos) {
      player.focusOnPosition(pos);
      state.cameraMode = 'orbit';
      updateCameraButton();
    }
    world.triggerPetHeartBurst?.();
    closeSheets();
    showToast('🦊 鏡頭已找到護肝守護獸！點擊牠可以隨時互動');
  });

  async function handleClaimQuest(questId) {
    const me = getActiveMember();
    if (!me || !questId) return;
    try {
      const res = await claimDailyQuest(state.roomCode, questId, me.id);
      applyRoomData(res);
      if (questId === 'golden_chest') {
        audio.playIslandUnlock();
        launchConfetti();
        world.triggerBossHit?.(true);
        showToast(res.rewardText || '🏆 開啟每日黃金寶箱！+100 團隊能量 & 暴擊魔王！', 'success');
      } else {
        audio.playWorkoutLogged();
        if (res.bossDamage?.damage > 0) world.triggerBossHit?.(false);
        showToast(`🎁 任務獎勵已領取！${res.rewardText || ''}`, 'success');
      }
    } catch (err) {
      showToast(`領取失敗：${err.message}`, 'warn');
    }
  }

  $('daily-quests-list')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-claim-quest]');
    if (btn) handleClaimQuest(btn.dataset.claimQuest);
  });

  $('btn-claim-golden-chest')?.addEventListener('click', () => handleClaimQuest('golden_chest'));
  $('btn-hud-more')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const menu = $('hud-more-menu');
    setHudMoreOpen(!menu?.classList.contains('open'));
  });
  document.addEventListener('click', (e) => {
    const menu = $('hud-more-menu');
    if (!menu?.classList.contains('open')) return;
    if (!e.target.closest('.top-right')) {
      setHudMoreOpen(false);
    }
  });
  if (typeof window !== 'undefined' && window.innerWidth < 768) {
    setTimeout(() => {
      $('holiday-hud-row')?.classList.add('is-compact');
    }, 4000);
  }
  $('btn-sky').addEventListener('click', cycleSkyPreset);
  $('btn-camera').addEventListener('click', toggleCamera);
  const updateBgmBtn = () => {
    const on = audio.isBgmEnabled();
    const btn = $('btn-bgm');
    if (btn) btn.classList.toggle('active', on);
    if ($('bgm-icon')) $('bgm-icon').textContent = on ? '🎶' : '🎵';
    if ($('bgm-label')) $('bgm-label').textContent = on ? '音樂開' : '音樂關';
  };
  try {
    if (localStorage.getItem('skycrest_bgm') === '1') {
      audio.setBgmEnabled(true);
    }
  } catch {
    // ignore storage restrictions
  }
  updateBgmBtn();

  $('btn-bgm')?.addEventListener('click', () => {
    const nextOn = !audio.isBgmEnabled();
    if (nextOn && audio.isMuted()) {
      audio.setMuted(false);
      $('sound-icon').textContent = '🔊';
    }
    audio.setBgmEnabled(nextOn);
    try {
      localStorage.setItem('skycrest_bgm', nextOn ? '1' : '0');
    } catch {
      // ignore
    }
    updateBgmBtn();
    showToast(nextOn ? '🎶 背景音樂已開啟（隨天色變換曲風）' : '🎵 背景音樂已關閉');
  });

  $('btn-sound').addEventListener('click', () => {
    const nextMuted = !audio.isMuted();
    audio.setMuted(nextMuted);
    $('sound-icon').textContent = nextMuted ? '🔇' : '🔊';
    if (!nextMuted) audio.playUiTap();
  });
  $('btn-eco-mode')?.addEventListener('click', () => {
    applyEcoMode(!state.ecoMode);
  });
  $('btn-journal')?.addEventListener('click', () => openSheet('journal'));
  $('btn-scenic')?.addEventListener('click', () =>
    setScenicMode(!document.body.classList.contains('scenic-mode'))
  );
  $('btn-exit-scenic')?.addEventListener('click', () => setScenicMode(false));
  $('btn-close-lore')?.addEventListener('click', closeLoreOverlay);
  $('lore-overlay')?.addEventListener('click', (e) => {
    if (e.target === $('lore-overlay')) closeLoreOverlay();
  });

  $('island-theme-picker')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-island-theme]');
    if (!btn) return;
    const themeId = btn.dataset.islandTheme;
    const meta = ISLAND_THEME_LIST.find((t) => t.id === themeId) || ISLAND_THEME_LIST[0];
    world.setIslandTheme?.(themeId);
    audio.setBgmMood(themeId === 'christmas' ? 'christmas' : state.skyPreset);
    audio.playCrystal();
    try {
      const res = await updateIslandTheme(state.roomCode, themeId, state.activeMemberId || '');
      applyRoomData(res);
      closeSheets(true);
      showToast(`${meta.icon} 已切換島嶼主題：${meta.label}！`, 'success');
    } catch (err) {
      showToast(`切換主題失敗：${err.message}`, 'warn');
    }
  });

  $('facility-list')?.addEventListener('click', async (e) => {
    const playBtn = e.target.closest('[data-play-facility]');
    if (playBtn) {
      handleFacilityAction(playBtn.dataset.playFacility);
      return;
    }

    const visitBtn = e.target.closest('[data-visit-facility]');
    if (visitBtn) {
      const id = visitBtn.dataset.visitFacility;
      const pos = world.getFacilityPosition?.(id);
      if (pos) {
        player.focusOnPosition(pos);
        state.cameraMode = 'orbit';
        updateCameraButton();
      }
      closeSheets();
      showToast('📍 鏡頭已飛往島嶼地標！');
      return;
    }

    const buildBtn = e.target.closest('[data-build-facility]');
    if (buildBtn) {
      const id = buildBtn.dataset.buildFacility;
      const me = getActiveMember();
      try {
        const res = await buildFacility(state.roomCode, id, me?.id);
        applyRoomData(res);
        audio.playIslandUnlock();
        launchConfetti();
        closeSheets(true);
        const pos = world.getFacilityPosition?.(id);
        if (pos) {
          player.focusOnPosition(pos);
          state.cameraMode = 'orbit';
          updateCameraButton();
        }
        const facName = res.facility?.name || id;
        showToast(`🏗️ 落成大吉！團隊共同建成了「${facName}」！`, 'success');
      } catch (err) {
        showToast(`建造失敗：${err.message}`, 'warn');
      }
    }
  });

  $('journal-lore-list')?.addEventListener('click', (e) => {
    const readBtn = e.target.closest('[data-read-lore]');
    if (readBtn) {
      openLoreOverlay(Number(readBtn.dataset.readLore), { discover: false });
      return;
    }
    const flyBtn = e.target.closest('[data-fly-lore]');
    if (flyBtn) {
      const id = Number(flyBtn.dataset.flyLore);
      const pos = world.getLorePosition?.(id);
      if (pos) {
        player.focusOnPosition(pos);
        state.cameraMode = 'orbit';
        updateCameraButton();
      }
      closeSheets();
      showToast('📍 鏡頭已飛往古代石碑！點擊發光石碑即可拓印收錄');
    }
  });

  $('btn-guide')?.addEventListener('click', () => openSheet('guide'));
  $('btn-guide-start')?.addEventListener('click', () => openSheet('workout'));

  // Bottom Action Bar
  $('btn-open-team').addEventListener('click', () => openSheet('team'));
  $('btn-open-chat')?.addEventListener('click', () => openSheet('chat'));
  $('btn-open-workout').addEventListener('click', () => openSheet('workout'));
  $('btn-open-mystery').addEventListener('click', () => openSheet('mystery'));
  $('btn-toggle-glide').addEventListener('click', () => {
    state.glideControlsOpen = !state.glideControlsOpen;
    $('mobile-controls').classList.toggle('hidden', !state.glideControlsOpen);
    $('btn-toggle-glide').classList.toggle('active', state.glideControlsOpen);
    audio.playUiTap();
    if (state.glideControlsOpen) {
      player.setCameraMode('follow');
      showToast('🪂 簡易滑翔模式：點「起飛滑翔」立刻升空懸停，推搖桿直接朝畫面方向飛，按「⬇️ 降落」穩穩著陸！');
    } else {
      virtualInput.moveX = 0;
      virtualInput.moveY = 0;
      virtualInput.jump = false;
      virtualInput.boost = false;
      virtualInput.descend = false;
      player.setVirtualInput({ ...virtualInput });
    }
  });

  // Sheet close buttons & backdrop
  $('sheet-backdrop').addEventListener('click', () => closeSheets());
  document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
    btn.addEventListener('click', () => closeSheets());
  });

  // --- Team Sheet Interactions ---
  $('btn-toggle-my-stuck').addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me) return;
    if (me.isManualStuck) {
      try {
        const res = await updateStuckStatus(state.roomCode, {
          memberId: me.id,
          isStuck: false,
          stuckReason: '',
        });
        applyRoomData(res);
        audio.playUiTap();
        showToast('🎉 太棒了！已解除你的卡關狀態', 'success');
      } catch (e) {
        showToast(`更新失敗：${e.message}`, 'warn');
      }
    } else {
      $('stuck-form-panel').classList.toggle('hidden');
      audio.playUiTap();
    }
  });

  $('btn-cancel-stuck').addEventListener('click', () => {
    $('stuck-form-panel').classList.add('hidden');
  });

  $('stuck-reason-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-reason]');
    if (!chip) return;
    $('stuck-reason-chips').querySelectorAll('.chip').forEach((c) => c.classList.remove('selected'));
    chip.classList.add('selected');
    $('input-stuck-reason').value = chip.dataset.reason;
    audio.playUiTap();
  });

  $('btn-submit-stuck').addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me) return;
    const reason = $('input-stuck-reason').value.trim() || '今天有點提不起勁，需要大家拉一把！';
    try {
      const res = await updateStuckStatus(state.roomCode, {
        memberId: me.id,
        isStuck: true,
        stuckReason: reason,
      });
      $('stuck-form-panel').classList.add('hidden');
      applyRoomData(res);
      audio.playStuckAlert();
      showToast('🆘 已發送卡關訊號，同伴會看到並來幫你打氣！', 'warn');
    } catch (e) {
      showToast(`發送失敗：${e.message}`, 'warn');
    }
  });

  // Delegated clicks on teammate cards
  $('team-list').addEventListener('click', (e) => {
    const removeBtn = e.target.closest('[data-remove-member]');
    if (removeBtn) {
      e.stopPropagation();
      handleDeleteMember(removeBtn.dataset.removeMember, removeBtn.dataset.memberName);
      return;
    }
    const cheerBtn = e.target.closest('[data-cheer-btn]');
    if (cheerBtn) {
      openCheerComposer(cheerBtn.dataset.cheerBtn);
      return;
    }
    const nudgeBtn = e.target.closest('[data-nudge-btn]');
    if (nudgeBtn) {
      generateAndShareNudgeCard(nudgeBtn.dataset.nudgeBtn);
      return;
    }
    const focusTarget = e.target.closest('[data-focus-btn], [data-focus-member]');
    if (focusTarget) {
      const id = focusTarget.dataset.focusBtn || focusTarget.dataset.focusMember;
      focusOnMember(id);
    }
  });

  // Weekly filter tabs for Photo Wall & Workout Log Manager
  $('photo-week-tabs')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-week-filter]');
    if (!chip || !state.room) return;
    state.selectedWeek = chip.dataset.weekFilter || 'all';
    audio.playUiTap();
    renderWeekTabs(state.room);
    renderPhotoWall(state.room);
    renderWorkoutManageList(state.room);
  });

  // Delegated delete on Full Workout Log Manager
  $('workout-manage-list')?.addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-delete-workout]');
    if (delBtn) {
      handleDeleteWorkout(delBtn.dataset.deleteWorkout);
    }
  });

  $('btn-close-cheer').addEventListener('click', () => {
    $('cheer-composer').classList.add('hidden');
    state.cheerTargetId = null;
  });

  $('cheer-emoji-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-emoji]');
    if (!chip) return;
    $('cheer-emoji-chips').querySelectorAll('.chip').forEach((c) => c.classList.remove('selected'));
    chip.classList.add('selected');
    state.cheerEmoji = chip.dataset.emoji;
    if (chip.dataset.msg) {
      $('input-cheer-msg').value = chip.dataset.msg;
    }
    audio.playUiTap();
  });

  $('btn-send-cheer').addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me || !state.cheerTargetId) return;
    const targetId = state.cheerTargetId;
    const message = $('input-cheer-msg').value.trim() || '加油！一起動起來！';
    try {
      const res = await sendCheer(state.roomCode, {
        fromMemberId: me.id,
        toMemberId: targetId,
        emoji: state.cheerEmoji,
        message,
      });
      applyRoomData(res);
      audio.playCheer();
      world.triggerCheerBurst(targetId, CHEER_COLORS[state.cheerEmoji] || '#fbbf24');
      world.triggerAvatarCelebrate?.(targetId);
      if (res.bossDamage?.damage > 0) {
        world.triggerBossHit?.(false);
      }
      $('cheer-composer').classList.add('hidden');
      state.cheerTargetId = null;

      if (res.bossDamage?.bossDefeatedNow) {
        audio.playIslandUnlock();
        launchConfetti();
        showToast(`🏆 助攻最後一擊！成功擊敗本週魔王「${res.bossDamage.bossName}」！`, 'cheer');
      } else if (res.newlyUnlockedIsland) {
        audio.playIslandUnlock();
        showToast(`🏝️ 團隊士氣爆棚！解鎖第 ${res.newlyUnlockedIsland} 座浮空島！`, 'cheer');
      } else {
        showToast(`${state.cheerEmoji} 鼓勵已送出！團隊能量 +5`, 'cheer');
      }
    } catch (e) {
      showToast(`送出鼓勵失敗：${e.message}`, 'warn');
    }
  });

  // One-tap Share Report Card
  $('btn-share-report')?.addEventListener('click', shareTeamReport);

  // Delegated clicks & Enter on photo wall & lightbox social interactions
  function bindPhotoSocialContainer(container) {
    if (!container) return;
    container.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-delete-workout]');
      if (delBtn) {
        e.stopPropagation();
        handleDeleteWorkout(delBtn.dataset.deleteWorkout);
        return;
      }
      const reassignBtn = e.target.closest('[data-reassign-workout]');
      if (reassignBtn) {
        e.stopPropagation();
        handleReassignWorkout(reassignBtn.dataset.reassignWorkout);
        return;
      }
      const shareBtn = e.target.closest('[data-share-photo]');
      if (shareBtn) {
        e.stopPropagation();
        shareWorkoutPhoto(shareBtn.dataset.sharePhoto);
        return;
      }
      const reactBtn = e.target.closest('[data-react-workout]');
      if (reactBtn) {
        e.stopPropagation();
        handleWorkoutReact(reactBtn.dataset.reactWorkout, {
          emoji: reactBtn.dataset.reactEmoji,
        });
        return;
      }

      const commentInput = e.target.closest('[data-comment-input]');
      if (commentInput) {
        e.stopPropagation();
        return;
      }

      const sendBtn = e.target.closest('[data-comment-send]');
      if (sendBtn) {
        e.stopPropagation();
        const wid = sendBtn.dataset.commentSend;
        const inp = container.querySelector(`[data-comment-input="${CSS.escape(wid)}"]`);
        const text = (inp?.value || '').trim();
        if (!text) {
          showToast('請先輸入鼓勵留言', 'warn');
          return;
        }
        if (inp) {
          inp.value = '';
          inp.blur();
        }
        handleWorkoutReact(wid, { comment: text });
        return;
      }

      const img = e.target.closest('[data-open-lightbox]');
      if (img) {
        openPhotoLightbox(img.dataset.openLightbox, img.dataset.photoCaption);
      }
    });

    container.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const inp = e.target.closest('[data-comment-input]');
      if (!inp) return;
      e.preventDefault();
      e.stopPropagation();
      const wid = inp.dataset.commentInput;
      const text = inp.value.trim();
      if (!text) return;
      inp.value = '';
      inp.blur();
      handleWorkoutReact(wid, { comment: text });
    });
  }

  bindPhotoSocialContainer($('photo-wall-grid'));
  bindPhotoSocialContainer($('lightbox-social'));

  $('btn-close-lightbox').addEventListener('click', closePhotoLightbox);
  $('photo-lightbox').addEventListener('click', (e) => {
    if (e.target === $('photo-lightbox')) closePhotoLightbox();
  });

  // Custom Friend Puzzle Builder
  $('btn-create-custom-mystery')?.addEventListener('click', async () => {
    const me = getActiveMember();
    const title = ($('custom-mystery-title')?.value || '').trim();
    const riddle = ($('custom-mystery-riddle')?.value || '').trim();
    const clue1 = ($('custom-mystery-clue1')?.value || '').trim();
    const clue2 = ($('custom-mystery-clue2')?.value || '').trim();
    const answer = ($('custom-mystery-answer')?.value || '').trim();
    const story = ($('custom-mystery-story')?.value || '').trim();
    const clues = [clue1, clue2].filter(Boolean);

    if (!title || !riddle || !answer || clues.length === 0) {
      showToast('請填寫關卡名稱、謎題描述、至少一條線索與通關密碼', 'warn');
      return;
    }

    try {
      const res = await createCustomMystery(state.roomCode, {
        memberId: me?.id,
        title,
        riddle,
        clues,
        answer,
        story: story || undefined,
      });
      $('custom-mystery-title').value = '';
      $('custom-mystery-riddle').value = '';
      $('custom-mystery-clue1').value = '';
      $('custom-mystery-clue2').value = '';
      $('custom-mystery-answer').value = '';
      $('custom-mystery-story').value = '';
      const details = $('custom-mystery-details');
      if (details) details.open = false;

      applyRoomData(res);
      audio.playWorkoutLogged();
      showToast(`✨ 已發布自訂謎題「${title}」，快叫朋友來猜！`, 'success');
    } catch (e) {
      showToast(`發布謎題失敗：${e.message}`, 'warn');
    }
  });

  // Delegated clicks & Enter on Mystery sheet
  $('mystery-list').addEventListener('click', (e) => {
    const solveBtn = e.target.closest('[data-solve-btn]');
    if (solveBtn) {
      const chId = Number(solveBtn.dataset.solveBtn);
      const inp = $('mystery-list').querySelector(`[data-cipher-input="${chId}"]`);
      handleSolveMystery(chId, inp?.value || '');
      return;
    }
    const focusBtn = e.target.closest('[data-focus-mystery]');
    if (focusBtn) {
      const chId = Number(focusBtn.dataset.focusMystery);
      state.focusedMysteryChapterId = chId;
      const pos = world.getMysteryPosition?.(chId);
      if (pos) {
        player.focusOnPosition(pos);
        state.cameraMode = 'orbit';
        updateCameraButton();
      }
      audio.playUiTap();
      closeSheets();
      showToast(`📍 鏡頭已飛往第 ${chId} 關 3D 機關門！點擊發光機關門可開啟解謎`);
    }
  });

  $('mystery-list').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const inp = e.target.closest('[data-cipher-input]');
    if (!inp) return;
    e.preventDefault();
    handleSolveMystery(Number(inp.dataset.cipherInput), inp.value);
  });

  // Workout photo upload, watermark toggle & remove
  async function processSelectedPhoto(file, showSuccessToast = true) {
    try {
      const addWatermark = Boolean($('check-photo-watermark')?.checked);
      const compressed = await compressWorkoutPhoto(file, {
        addWatermark,
        watermarkText: buildWatermarkText(),
      });
      setPendingPhoto(compressed, file);
      if (showSuccessToast) {
        audio.playUiTap();
        showToast('📸 運動照片已就緒！打卡即獲 +25 能量 & +2 線索', 'success');
      }
    } catch (err) {
      try {
        setPendingPhoto(null);
      } catch {
        // ignore cleanup error
      }
      showToast(`照片處理失敗：${err.message || '請重新選擇圖片'}`, 'warn');
    }
  }

  const handlePhotoFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processSelectedPhoto(file, true);
  };
  $('btn-pick-gallery')?.addEventListener('click', () => {
    const inp = $('input-workout-photo');
    if (inp) {
      inp.value = '';
      inp.click();
    }
  });
  $('btn-pick-camera')?.addEventListener('click', () => {
    const inp = $('input-workout-camera');
    if (inp) {
      inp.value = '';
      inp.click();
    }
  });
  $('input-workout-photo').addEventListener('change', handlePhotoFileChange);
  $('input-workout-camera')?.addEventListener('change', handlePhotoFileChange);

  $('check-photo-watermark')?.addEventListener('change', async () => {
    audio.playUiTap();
    if (state.pendingPhotoFile) {
      await processSelectedPhoto(state.pendingPhotoFile, false);
    }
  });

  $('btn-remove-photo').addEventListener('click', () => {
    setPendingPhoto(null);
    audio.playUiTap();
  });

  // --- Workout Sheet Interactions ---
  $('tab-quick').addEventListener('click', () => switchWorkoutTab('quick'));
  $('tab-camera').addEventListener('click', () => switchWorkoutTab('camera'));

  $('timer-mode-up').addEventListener('click', () => {
    stopTimerInterval();
    state.timerMode = 'up';
    $('timer-mode-up').classList.add('selected');
    $('timer-mode-down').classList.remove('selected');
    $('countdown-presets').classList.add('hidden');
    renderTimerDisplay();
  });

  $('timer-mode-down').addEventListener('click', () => {
    stopTimerInterval();
    state.timerMode = 'down';
    $('timer-mode-down').classList.add('selected');
    $('timer-mode-up').classList.remove('selected');
    $('countdown-presets').classList.remove('hidden');
    renderTimerDisplay();
  });

  $('countdown-presets').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-cd]');
    if (!chip) return;
    stopTimerInterval();
    $('countdown-presets').querySelectorAll('.chip').forEach((c) => c.classList.remove('selected'));
    chip.classList.add('selected');
    const sec = Number(chip.dataset.cd) || 300;
    state.timerCountdownTotalSec = sec;
    state.timerRemainingSec = sec;
    renderTimerDisplay();
  });

  $('btn-expand-timer')?.addEventListener('click', () => {
    const body = $('timer-collapsible-body');
    setTimerExpanded(body?.classList.contains('hidden'));
    audio.playUiTap();
  });
  $('btn-timer-toggle').addEventListener('click', toggleTimer);
  $('btn-timer-reset').addEventListener('click', () => {
    stopTimerInterval();
    state.timerBaseElapsedSec = 0;
    state.timerElapsedSec = 0;
    state.timerRemainingSec = state.timerCountdownTotalSec;
    renderTimerDisplay();
  });
  $('btn-timer-apply').addEventListener('click', () => applyTimerToMinutes(false));

  $('exercise-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-ex]');
    if (!chip) return;
    $('exercise-chips').querySelectorAll('.chip').forEach((c) => c.classList.remove('selected'));
    chip.classList.add('selected');
    state.selectedExercise = chip.dataset.ex;
    updateEnergyPreview();
    audio.playUiTap();
  });

  function startOfficeMicroWorkout({ exercise, minutes, seconds }) {
    const chipsWrap = $('exercise-chips');
    if (chipsWrap) {
      chipsWrap.querySelectorAll('.chip').forEach((c) => {
        c.classList.toggle('selected', c.dataset.ex === exercise);
      });
    }
    state.selectedExercise = exercise;
    if ($('input-minutes')) {
      $('input-minutes').value = String(minutes);
    }
    updateEnergyPreview();

    stopTimerInterval();
    state.timerMode = 'down';
    $('timer-mode-down')?.classList.add('selected');
    $('timer-mode-up')?.classList.remove('selected');
    $('countdown-presets')?.classList.remove('hidden');
    $('countdown-presets')?.querySelectorAll('.chip').forEach((c) => {
      c.classList.toggle('selected', Number(c.dataset.cd) === seconds);
    });
    state.timerCountdownTotalSec = seconds;
    state.timerRemainingSec = seconds;
    state.timerBaseElapsedSec = 0;
    setTimerExpanded(true);

    state.timerStartedAtMs = Date.now();
    state.timerRunning = true;
    saveTimerPersistence();
    renderTimerDisplay();
    state.timerIntervalId = setInterval(syncWallClockTimer, 500);

    audio.playUiTap();
    showToast(`🪑 已開始 ${minutes} 分鐘「${exercise}」倒數！動起來放鬆一下！`, 'success');
  }

  $('btn-micro-neck')?.addEventListener('click', () =>
    startOfficeMicroWorkout({ exercise: '肩頸伸展', minutes: 1, seconds: 60 })
  );
  $('btn-micro-march')?.addEventListener('click', () =>
    startOfficeMicroWorkout({ exercise: '原地踏步', minutes: 2, seconds: 120 })
  );

  $('input-minutes').addEventListener('input', updateEnergyPreview);
  $('input-reps').addEventListener('input', updateEnergyPreview);

  $('btn-submit-workout').addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me) return;
    if (state.timerRunning) {
      stopTimerInterval();
      applyTimerToMinutes(true);
    }
    const minutes = Math.max(0, Number($('input-minutes').value) || 0);
    const reps = Math.max(0, Number($('input-reps').value) || 0);
    if (minutes === 0 && reps === 0) {
      showToast('請輸入運動分鐘數或次數', 'warn');
      return;
    }
    const note = $('input-note').value.trim();
    const clearStuck = !$('clear-stuck-wrap').classList.contains('hidden') && $('check-clear-stuck').checked;
    const mode = state.timerElapsedSec > 0 || state.timerRemainingSec < state.timerCountdownTotalSec ? 'timer' : 'quick';

    try {
      const res = await logWorkout(state.roomCode, {
        memberId: me.id,
        exercise: state.selectedExercise,
        minutes,
        reps,
        mode,
        note,
        clearStuck,
        photoDataUrl: state.pendingPhotoDataUrl || undefined,
      });
      applyRoomData(res);
      audio.playWorkoutLogged();
      world.triggerCheerBurst(me.id, '#34d399');
      world.triggerAvatarCelebrate?.(me.id);
      if (res.syncCombo) {
        world.triggerComboBeam?.(me.id, res.syncCombo.partnerId);
        world.triggerBossHit?.(true, true);
        world.spawnBossDamageNumber?.(res.bossDamage?.damage || 120, 'combo');
        audio.playIslandUnlock();
        launchConfetti();
        showToast(
          `⚡ 跨空羈絆合擊！與 ${res.syncCombo.partnerName} 30分鐘內接力，轟出 +${res.syncCombo.bonusDamage || 120} 連攜暴擊！`,
          'cheer'
        );
      } else if (res.bossDamage?.damage > 0) {
        const dmgKind = res.bossDamage.isWeaknessHit
          ? 'weakness'
          : res.bossDamage.isCrit
            ? 'crit'
            : 'normal';
        world.triggerBossHit?.(Boolean(res.bossDamage.isCrit || res.bossDamage.isWeaknessHit), false);
        world.spawnBossDamageNumber?.(res.bossDamage.damage, dmgKind);
      }
      if (res.bossDamage?.newlyDiscoveredWeakness) {
        audio.playIslandUnlock();
        launchConfetti();
        showToast(`💥 發現魔王隱藏弱點！「${state.selectedExercise}」造成 1.5× 破防暴擊！`, 'cheer');
      }
      $('input-note').value = '';
      if ($('input-reps')) $('input-reps').value = '0';
      setPendingPhoto(null);
      closeSheets(true);

      const bd = res.bossDamage;
      const clueText = res.cluesGained ? ` · +${res.cluesGained} 線索` : '';
      if (bd?.bossDefeatedNow) {
        audio.playIslandUnlock();
        launchConfetti();
        showToast(`🏆 最後一擊！成功擊敗本週魔王「${bd.bossName}」！`, 'success');
      } else if (res.newlyUnlockedIsland) {
        audio.playIslandUnlock();
        showToast(
          `🏝️ 恭喜解鎖第 ${res.newlyUnlockedIsland} 座浮空島！（+${res.energyGained || 0} 能量${clueText}）`,
          'success'
        );
      } else if (bd?.damage > 0) {
        showToast(
          `💥 ${bd.isCrit ? '暴擊' : '攻擊'}「${bd.bossName}」-${bd.damage} HP！（+${res.energyGained || 0} 能量${clueText}）`,
          'success'
        );
      } else {
        showToast(`⚡ 打卡成功！+${res.energyGained || 0} 能量${clueText}`, 'success');
      }
    } catch (e) {
      showToast(`記錄失敗：${e.message}`, 'warn');
    }
  });

  // Camera counter controls
  $('cam-exercise-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-cam-ex]');
    if (!chip) return;
    $('cam-exercise-chips').querySelectorAll('.chip').forEach((c) => c.classList.remove('selected'));
    chip.classList.add('selected');
    state.camExercise = chip.dataset.camEx;
    if (state.camController) {
      state.camController.setExercise(state.camExercise);
    }
    audio.playUiTap();
  });

  $('btn-cam-start').addEventListener('click', toggleCameraCounterUI);
  $('btn-cam-snap')?.addEventListener('click', () => captureCameraSnapshot(false));
  $('btn-cam-reset').addEventListener('click', () => {
    state.camReps = 0;
    $('cam-rep-count').textContent = '0';
    $('btn-cam-save').disabled = true;
    state.camController?.reset();
    audio.playUiTap();
  });
  $('btn-cam-fallback').addEventListener('click', () => switchWorkoutTab('quick'));

  $('btn-cam-save').addEventListener('click', async () => {
    const me = getActiveMember();
    if (!me || state.camReps <= 0) return;
    const reps = state.camReps;
    const label = CAM_EX_LABELS[state.camExercise] || '深蹲';
    const estMins = Math.max(1, Math.round(reps * 0.08));
    if (!state.pendingPhotoDataUrl) {
      captureCameraSnapshot(true);
    }
    stopCameraCounterUI();

    try {
      const res = await logWorkout(state.roomCode, {
        memberId: me.id,
        exercise: label,
        minutes: estMins,
        reps,
        mode: 'camera',
        note: `AI 鏡頭自動計數 ${reps} 下`,
        clearStuck: true,
        photoDataUrl: state.pendingPhotoDataUrl || undefined,
      });
      applyRoomData(res);
      audio.playWorkoutLogged();
      world.triggerCheerBurst(me.id, '#38bdf8');
      world.triggerAvatarCelebrate?.(me.id);
      if (res.syncCombo) {
        world.triggerComboBeam?.(me.id, res.syncCombo.partnerId);
        world.triggerBossHit?.(true, true);
        world.spawnBossDamageNumber?.(res.bossDamage?.damage || 120, 'combo');
        audio.playIslandUnlock();
        launchConfetti();
        showToast(
          `⚡ 跨空羈絆合擊！與 ${res.syncCombo.partnerName} 30分鐘內接力，轟出 +${res.syncCombo.bonusDamage || 120} 連攜暴擊！`,
          'cheer'
        );
      } else if (res.bossDamage?.damage > 0) {
        const dmgKind = res.bossDamage.isWeaknessHit
          ? 'weakness'
          : res.bossDamage.isCrit
            ? 'crit'
            : 'normal';
        world.triggerBossHit?.(Boolean(res.bossDamage.isCrit || res.bossDamage.isWeaknessHit), false);
        world.spawnBossDamageNumber?.(res.bossDamage.damage, dmgKind);
      }
      if (res.bossDamage?.newlyDiscoveredWeakness) {
        audio.playIslandUnlock();
        launchConfetti();
        showToast(`💥 發現魔王隱藏弱點！「${label}」造成 1.5× 破防暴擊！`, 'cheer');
      }
      setPendingPhoto(null);
      closeSheets(true);
      const bd = res.bossDamage;
      const clueText = res.cluesGained ? ` · +${res.cluesGained} 線索` : '';
      if (bd?.bossDefeatedNow) {
        audio.playIslandUnlock();
        launchConfetti();
        showToast(`🏆 最後一擊！成功擊敗本週魔王「${bd.bossName}」！`, 'success');
      } else if (res.newlyUnlockedIsland) {
        audio.playIslandUnlock();
        showToast(`🏝️ 鏡頭打卡解鎖第 ${res.newlyUnlockedIsland} 座浮空島！`, 'success');
      } else if (bd?.damage > 0) {
        showToast(
          `💥 ${label} ${reps} 下 ${bd.isCrit ? '暴擊' : '命中'}「${bd.bossName}」-${bd.damage} HP！${clueText}`,
          'success'
        );
      } else {
        showToast(`📷 已存入 ${label} ${reps} 下（+${res.energyGained || 0} 能量${clueText}）`, 'success');
      }
    } catch (e) {
      showToast(`儲存失敗：${e.message}`, 'warn');
    }
  });

  // --- Chat Sheet Interactions ---
  $('btn-send-chat')?.addEventListener('click', () => handleSendChat());
  $('input-chat-msg')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSendChat();
    }
  });
  $('chat-stickers')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-sticker]');
    if (!chip) return;
    handleSendChat(chip.dataset.sticker);
  });
  $('chat-message-list')?.addEventListener('click', (e) => {
    const replyBtn = e.target.closest('[data-reply-member]');
    if (!replyBtn) return;
    state.chatReplyTo = {
      memberId: replyBtn.dataset.replyMember,
      memberName: replyBtn.dataset.replyName,
    };
    audio.playUiTap();
    renderChatSheet(false);
    $('input-chat-msg')?.focus();
  });
  $('btn-cancel-chat-reply')?.addEventListener('click', () => {
    state.chatReplyTo = null;
    renderChatSheet(false);
  });

  // --- Room Sheet Mix-and-Match 3D Wardrobe Pickers ---
  async function applyAvatarGearUpdate(avatarGear, labelMsg) {
    const me = getActiveMember();
    if (!me) return;
    try {
      const res = await updateMemberStyle(state.roomCode, me.id, { avatarGear });
      applyRoomData(res);
      audio.playCrystal();
      world.triggerAvatarCelebrate?.(me.id);
      showToast(labelMsg || '✨ 華麗裝備已換裝完成！', 'success');
    } catch (err) {
      showToast(`換裝失敗：${err.message}`, 'warn');
    }
  }

  ['gear-glider-picker', 'gear-back-picker', 'gear-hand-picker', 'gear-head-picker'].forEach((id) => {
    $(id)?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-gear-slot]');
      if (!btn) return;
      const slot = btn.dataset.gearSlot;
      const val = btn.dataset.gearVal;
      const lbl = btn.dataset.gearLabel || val;
      if (btn.dataset.gearLocked === '1') {
        const defs = state.room?.legendaryGearDefs || LEGENDARY_GEAR_RULES || {};
        const req = defs[val]?.reqText || '完成團隊挑戰即可解鎖';
        audio.playUiTap();
        showToast(`🔒 「${lbl}」解鎖條件：${req}`, 'warn');
        return;
      }
      applyAvatarGearUpdate({ [slot]: val }, `✨ 已裝備「${lbl}」！`);
    });
  });

  $('btn-random-gear')?.addEventListener('click', () => {
    const me = getActiveMember();
    const unlocked = Array.isArray(me?.unlockedLegendaryGear) ? me.unlockedLegendaryGear : [];
    const avail = (arr) => arr.slice(1).filter((it) => !it.legendary || unlocked.includes(it.id));
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
    const back = pick(avail(GEAR_BACK_LIST));
    const hand = pick(avail(GEAR_HAND_LIST));
    const head = pick(avail(GEAR_HEAD_LIST));
    applyAvatarGearUpdate({ back, hand, head }, '🎲 已套用隨機華麗傳說穿搭！');
  });

  // --- Room Sheet Character Style Pickers ---
  $('my-style-picker')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-my-style]');
    const me = getActiveMember();
    if (!btn || !me) return;
    const nextStyle = btn.dataset.myStyle;
    try {
      const res = await updateMemberStyle(state.roomCode, me.id, { avatarStyle: nextStyle });
      applyRoomData(res);
      const meta = getStyleMeta(nextStyle);
      audio.playWorkoutLogged();
      showToast(`🎭 已變身為「${meta.icon} ${meta.label}」！`, 'success');
    } catch (err) {
      showToast(`切換角色造型失敗：${err.message}`, 'warn');
    }
  });

  $('join-style-picker')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-join-style]');
    if (!btn) return;
    state.selectedJoinStyle = btn.dataset.joinStyle;
    audio.playUiTap();
    renderStylePicker($('join-style-picker'), state.selectedJoinStyle, 'data-join-style');
  });

  $('create-style-picker')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-create-style]');
    if (!btn) return;
    state.selectedCreateStyle = btn.dataset.createStyle;
    audio.playUiTap();
    renderStylePicker($('create-style-picker'), state.selectedCreateStyle, 'data-create-style');
  });

  // --- Room Sheet Interactions ---
  $('btn-sheet-copy-url').addEventListener('click', copyInviteLink);

  $('btn-join-room').addEventListener('click', async () => {
    const code = ($('join-room-code').value || '').trim().toUpperCase();
    const memberName = ($('join-member-name').value || '').trim();
    const weeklyGoalMins = Math.max(10, Number($('join-weekly-goal').value) || 120);
    if (!code || !memberName) {
      showToast('請輸入房間代碼與你的暱稱', 'warn');
      return;
    }
    try {
      const res = await joinRoom(code, {
        memberName,
        avatarColor: state.selectedColor,
        avatarStyle: state.selectedJoinStyle,
        weeklyGoalMins,
      });
      if (res.member?.id) {
        saveActiveMemberId(code, res.member.id);
      }
      updateUrlRoomParam(code);
      applyRoomData(res);
      $('join-member-name').value = '';
      audio.playWorkoutLogged();
      showToast(`🎉 歡迎 ${memberName} 加入「${res.room?.name || code}」！`, 'success');
      closeSheets(true);
    } catch (e) {
      showToast(`加入房間失敗：${e.message}`, 'warn');
    }
  });

  $('btn-create-room').addEventListener('click', async () => {
    const roomName = ($('create-room-name').value || '').trim();
    const memberName = ($('create-member-name').value || '').trim();
    const weeklyGoalMins = Math.max(10, Number($('create-weekly-goal').value) || 150);
    if (!roomName || !memberName) {
      showToast('請輸入房間名稱與你的暱稱', 'warn');
      return;
    }
    try {
      const res = await createRoom({
        roomName,
        memberName,
        avatarColor: state.selectedColor,
        avatarStyle: state.selectedCreateStyle,
        weeklyGoalMins,
      });
      const newCode = res.room?.code;
      if (newCode && res.member?.id) {
        saveActiveMemberId(newCode, res.member.id);
        updateUrlRoomParam(newCode);
      }
      applyRoomData(res);
      $('create-room-name').value = '';
      $('create-member-name').value = '';
      audio.playIslandUnlock();
      showToast(`✨ 已建立「${roomName}」（代碼 ${newCode}）`, 'success');
      closeSheets(true);
    } catch (e) {
      showToast(`建立房間失敗：${e.message}`, 'warn');
    }
  });

  // Keyboard shortcuts (ignored while typing in inputs)
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) {
      return;
    }
    if (e.code === 'KeyT') {
      e.preventDefault();
      cycleSkyPreset();
    } else if (e.code === 'KeyC') {
      e.preventDefault();
      toggleCamera();
    } else if (e.code === 'Escape') {
      if (!$('lore-overlay')?.classList.contains('hidden')) {
        closeLoreOverlay();
      } else if (!$('photo-lightbox').classList.contains('hidden')) {
        closePhotoLightbox();
      } else if (document.body.classList.contains('scenic-mode')) {
        setScenicMode(false);
      } else if (state.activeSheet) {
        closeSheets();
      }
    }
  });

  // Window Resize (skip WebGL reallocation when mobile virtual keyboard opens on height-only resize)
  let lastWinWidth = window.innerWidth;
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    const activeTag = document.activeElement?.tagName;
    if ((activeTag === 'INPUT' || activeTag === 'TEXTAREA') && w === lastWinWidth) {
      return;
    }
    lastWinWidth = w;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(state.ecoMode ? 0.9 : Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(w, h, false);
  });
}

// ============================================================================
// Crystal Collection Check & Animation Loop
// ============================================================================
function checkCrystalProximity(playerPos) {
  const crystals = world.getCrystalMeshes();
  for (const c of crystals) {
    if (c.userData?.collected) continue;
    if (c.position.distanceTo(playerPos) < 4.2) {
      c.userData.collected = true;
      c.visible = false;
      state.collectedCrystals += 1;
      $('crystal-counter').textContent = `💎 ${state.collectedCrystals}/8`;
      audio.playCrystal();
      const relicId = c.userData?.crystalId || `crystal_${state.collectedCrystals}`;
      const me = getActiveMember();
      discoverRelic(state.roomCode, { memberId: me?.id, relicId })
        .then((res) => {
          applyRoomData(res);
          if (res.newlyDiscovered) {
            showToast(
              `💎 發現水晶遺物！（${state.collectedCrystals}/8）+10 能量 & +1 解密線索`,
              'success'
            );
          } else {
            showToast(`💎 收集到能量水晶！（${state.collectedCrystals}/8）`, 'success');
          }
        })
        .catch(() => {
          showToast(`💎 收集到能量水晶！（${state.collectedCrystals}/8）`, 'success');
        });
    }
  }
}

let lastTime = performance.now();
let lastRenderMs = 0;
let elapsedSec = 0;

function animate(now) {
  requestAnimationFrame(animate);
  // Zero GPU/CPU cost while tab is hidden or session is paused!
  if ((typeof document !== 'undefined' && document.hidden) || state.sessionPaused) {
    lastTime = now;
    return;
  }
  // In Eco Mode, cap at ~30 FPS for cool, quiet laptop & phone performance
  if (state.ecoMode && now - lastRenderMs < 32) {
    return;
  }
  lastRenderMs = now;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  elapsedSec += dt;

  const pState = player.update(dt);
  if (pState?.position) {
    const yaw = player.mesh ? player.mesh.rotation.y : 0;
    state.lastPlayerPose = {
      x: Number(pState.position.x.toFixed(2)),
      y: Number(pState.position.y.toFixed(2)),
      z: Number(pState.position.z.toFixed(2)),
      yaw: Number(yaw.toFixed(2)),
      isGliding: Boolean(pState.isGliding),
    };
  }
  if (pState?.position && state.activeMemberId && world.setActiveMemberPose) {
    const syncedOwn = world.setActiveMemberPose(
      state.activeMemberId,
      pState.position,
      player.mesh ? player.mesh.rotation.y : 0,
      Boolean(pState.isGliding),
      pState.bank || 0,
      pState.pitch || 0
    );
    if (player.mesh) {
      player.setBodyVisible?.(!syncedOwn);
      player.mesh.visible = !syncedOwn || Boolean(pState.isGliding);
    }
  }
  if (state.glideControlsOpen && pState) {
    const gliding = Boolean(pState.isGliding);
    const jumpBtn = $('btn-touch-jump');
    const descendBtn = $('btn-touch-descend');
    const statusPill = $('glide-status-pill');
    const nextJumpLabel = gliding ? '⬆️ 上升' : '🪂 起飛滑翔';
    if (jumpBtn && jumpBtn.textContent !== nextJumpLabel) {
      jumpBtn.textContent = nextJumpLabel;
    }
    if (descendBtn) {
      descendBtn.classList.toggle('hidden', !gliding);
    }
    if (statusPill) {
      statusPill.classList.toggle('hidden', !gliding);
      if (gliding) {
        const nextStatus = `🪂 滑翔中 · 高度 ${pState.altitude ?? 0}m`;
        if (statusPill.textContent !== nextStatus) {
          statusPill.textContent = nextStatus;
        }
      }
    }
  }
  world.update(dt, elapsedSec);
  if (pState?.position) {
    checkCrystalProximity(pState.position);
  }
  renderer.render(scene, camera);
}

// ============================================================================
// Verification & Debug Bridge
// ============================================================================
window.__SKYCREST__ = {
  setSkyPreset(presetName) {
    return applySkyPreset(presetName, true);
  },
  openSheet(name) {
    openSheet(name);
  },
  closeSheets() {
    closeSheets(true);
  },
  openLore(id) {
    openLoreOverlay(id, { discover: true });
  },
  setScenicMode(enabled) {
    return setScenicMode(enabled);
  },
  setIslandTheme(theme) {
    return world.setIslandTheme ? world.setIslandTheme(theme) : theme;
  },
  openQuests() {
    openSheet('quests');
  },
  getState() {
    return {
      roomCode: state.roomCode,
      roomName: state.room?.name || null,
      skyPreset: state.skyPreset,
      cameraMode: state.cameraMode,
      teamEnergy: state.room?.teamEnergy ?? 0,
      unlockedIslands: state.room?.unlockedIslands ?? 1,
      stuckCount: state.room?.stuckCount ?? 0,
      memberCount: state.room?.members?.length ?? 0,
      activeMemberId: state.activeMemberId,
      collectedCrystals: state.collectedCrystals,
      cluesFound: state.room?.mysteries?.cluesFound ?? 0,
      solvedChapters: state.room?.mysteries?.solvedChapters ?? [],
      photoWorkoutCount: (state.room?.workouts || []).filter((w) => Boolean(w.photoDataUrl)).length,
      bossName: state.room?.weeklyBoss?.name ?? null,
      bossHp: state.room?.weeklyBoss?.currentHp ?? 0,
      bossMaxHp: state.room?.weeklyBoss?.maxHp ?? 0,
      bossDefeated: Boolean(state.room?.weeklyBoss?.defeated),
      chatCount: state.room?.messages?.length ?? 0,
      activeAvatarStyle: getActiveMember()?.avatarStyle ?? 'explorer',
      activeAvatarGear: getActiveMember()?.avatarGear ?? null,
      builtFacilities: state.room?.facilities?.builtIds ?? [],
      islandTheme: state.room?.islandTheme ?? world.getActiveIslandTheme?.() ?? 'emerald',
      petStage: state.room?.guardianPet?.stage ?? 1,
      luckyExercise: state.room?.dailyFortune?.exercise ?? null,
      offline: state.offline,
      activeSheet: state.activeSheet,
    };
  },
};

// ============================================================================
// Daily Workout Reminder (Browser Notification + Mobile .ics Calendar + LINE)
// ============================================================================
const REMINDER_STORAGE_KEY = 'skycrest_reminder_v1';

function loadReminderConfig() {
  try {
    const raw = localStorage.getItem(REMINDER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        enabled: Boolean(parsed.enabled),
        time: typeof parsed.time === 'string' && /^\d{2}:\d{2}$/.test(parsed.time) ? parsed.time : '20:00',
        lastFiredDate: parsed.lastFiredDate || '',
      };
    }
  } catch {
    // ignore
  }
  return { enabled: false, time: '20:00', lastFiredDate: '' };
}

function saveReminderConfig(cfg) {
  try {
    localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

function renderReminderUI() {
  const cfg = loadReminderConfig();
  const timeInput = $('input-reminder-time');
  const toggleBtn = $('btn-toggle-reminder');
  const badge = $('reminder-status-badge');
  if (timeInput && document.activeElement !== timeInput) {
    timeInput.value = cfg.time;
  }
  if (toggleBtn) {
    toggleBtn.textContent = cfg.enabled ? '🔕 關閉網頁提醒' : '🔔 開啟網頁提醒';
    toggleBtn.classList.toggle('btn-primary', !cfg.enabled);
  }
  if (badge) {
    badge.textContent = cfg.enabled ? `✅ 每日 ${cfg.time} 提醒中` : '未開啟';
    badge.style.color = cfg.enabled ? '#6ee7b7' : 'var(--text-muted)';
  }
}

function checkDailyReminderTick() {
  const cfg = loadReminderConfig();
  if (!cfg.enabled) return;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (`${hh}:${mm}` === cfg.time && cfg.lastFiredDate !== todayStr) {
    cfg.lastFiredDate = todayStr;
    saveReminderConfig(cfg);
    audio.playCheer();
    const roomName = state.room?.name || '上島啦';
    showToast(`⏰ ${cfg.time} 運動時間到囉！伸展 10 分鐘也算數，快來打卡救肝！`, 'success');
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(`🏝️ ${roomName} · 運動時間到！`, {
          body: '伸展 10 分鐘、下班多走一站也算數，快上島打卡打爆本週魔王！',
        });
      } catch {
        // ignore notification errors
      }
    }
  }
}

function downloadDailyReminderIcs() {
  const cfg = loadReminderConfig();
  const timeVal = $('input-reminder-time')?.value || cfg.time || '20:00';
  const [hStr, mStr] = timeVal.split(':');
  const hh = Math.max(0, Math.min(23, Number(hStr) || 20));
  const mm = Math.max(0, Math.min(59, Number(mStr) || 0));

  const start = new Date();
  start.setHours(hh, mm, 0, 0);
  if (start.getTime() < Date.now() - 60000) {
    start.setDate(start.getDate() + 1);
  }
  const end = new Date(start.getTime() + 15 * 60 * 1000);

  const fmtLocal = (d) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`;

  const shareUrl = getShareableUrl();
  const roomName = state.room?.name || '水果幫搶救肝膽大作戰';
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Skycrest Fitness Archipelago//Daily Reminder//ZH',
    'BEGIN:VEVENT',
    `UID:skycrest-reminder-${state.roomCode}@skycrest.app`,
    `DTSTAMP:${fmtLocal(new Date())}`,
    `DTSTART:${fmtLocal(start)}`,
    `DTEND:${fmtLocal(end)}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:🏝️ ${roomName} 每日運動打卡！`,
    `DESCRIPTION:伸展 10 分鐘、下班多走一站也算數，重點是天天動！\\n點擊直接進房間：${shareUrl}`,
    `URL:${shareUrl}`,
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:⏰ ${roomName} 運動時間到囉！`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `skycrest-daily-${state.roomCode}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  audio.playCrystal();
  showToast(`📅 已產生每日 ${timeVal} 手機行事曆提醒檔，打開加入行事曆即每天準時響鈴！`, 'success');
}

async function shareLineWorkoutReminder() {
  const cfg = loadReminderConfig();
  const timeVal = $('input-reminder-time')?.value || cfg.time || '20:00';
  const roomName = state.room?.name || '水果幫';
  const bossName = state.room?.weeklyBoss?.name || '本週魔王';
  const bossHp = state.room?.weeklyBoss?.currentHp ?? 0;
  const shareUrl = getShareableUrl();
  const text = `⏰【${roomName} 每日運動提醒｜${timeVal}】\n各位夥伴！伸展 10 分鐘、下班多走一站也算數，重點是天天動！💪\n👾 本週「${bossName}」還剩 ${bossHp} HP，快上島打卡湊 30 分鐘雙人合擊吧：\n👉 ${shareUrl}`;

  try {
    if (navigator.share) {
      await navigator.share({ title: `${roomName} 運動提醒`, text });
      showToast('📣 已分享運動提醒！');
      return;
    }
    await navigator.clipboard?.writeText(text);
    showToast('📣 已複製提醒文案，快貼到 LINE 群組叫大家動起來！', 'success');
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    showToast('已準備好提醒文案，請再試一次', 'warn');
  }
}

function initReminderControls() {
  renderReminderUI();

  $('input-reminder-time')?.addEventListener('change', (e) => {
    const cfg = loadReminderConfig();
    cfg.time = e.target.value || '20:00';
    cfg.lastFiredDate = '';
    saveReminderConfig(cfg);
    renderReminderUI();
  });

  $('reminder-presets')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-rem-time]');
    if (!btn) return;
    const cfg = loadReminderConfig();
    cfg.time = btn.dataset.remTime;
    cfg.lastFiredDate = '';
    saveReminderConfig(cfg);
    renderReminderUI();
    audio.playUiTap();
    showToast(`⏰ 已選擇每日提醒時間：${cfg.time}`);
  });

  $('btn-toggle-reminder')?.addEventListener('click', async () => {
    const cfg = loadReminderConfig();
    cfg.time = $('input-reminder-time')?.value || cfg.time || '20:00';
    cfg.enabled = !cfg.enabled;
    cfg.lastFiredDate = '';
    if (cfg.enabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore
      }
    }
    saveReminderConfig(cfg);
    renderReminderUI();
    audio.playUiTap();
    showToast(
      cfg.enabled
        ? `🔔 已開啟每日 ${cfg.time} 網頁提醒（建議也點「📅 加入手機行事曆」關掉網頁也準時響鈴！）`
        : '🔕 已關閉網頁每日提醒'
    );
  });

  $('btn-download-ics')?.addEventListener('click', downloadDailyReminderIcs);
  $('btn-share-reminder')?.addEventListener('click', shareLineWorkoutReminder);

  setInterval(checkDailyReminderTick, 20000);
}

// ============================================================================
// Boot
// ============================================================================
try {
  initColorSwatches();
  initMobileControls();
  bindEvents();
  initReminderControls();
  restoreTimerPersistence();
  initIntroVignette();
  applySkyPreset('daylight', true);
  applyEcoMode(state.ecoMode, true);
  updateCameraButton();
} catch (bootErr) {
  console.error('[Skycrest] Non-fatal boot error:', bootErr);
}
fetchRoomState(true);
if (typeof navigator !== 'undefined' && /Line\//i.test(navigator.userAgent || '')) {
  setTimeout(() => {
    showToast('📱 建議點右下角 ⋯ →「以預設瀏覽器開啟」，即可享完整音樂音效與 AI 鏡頭！', 'warn');
  }, 1500);
}

// Bandwidth-smart adaptive polling: pause when tab is hidden or idle >= 15 min,
// sync on return, 10s when chat/team/boss sheet is active, 20s while exploring 3D island.
const IDLE_SLEEP_MS = 15 * 60 * 1000;
let lastUserActivityMs = Date.now();
let lastPollAtMs = Date.now();

function markUserActive() {
  lastUserActivityMs = Date.now();
}
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', markUserActive, { passive: true });
  window.addEventListener('keydown', markUserActive, { passive: true });
  window.addEventListener('touchstart', markUserActive, { passive: true });
}

$('btn-resume-session')?.addEventListener('click', resumeSession);
$('sky-islands-guide-list')?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-visit-sky-island]');
  if (!btn) return;
  const id = Number(btn.dataset.visitSkyIsland);
  const meta = SKY_ISLAND_LORE.find((i) => i.id === id);
  const pos = world.getSkyIslandPosition?.(id);
  if (pos) {
    player.focusOnPosition(pos);
    state.cameraMode = 'orbit';
    updateCameraButton();
  }
  audio.playCrystal();
  closeSheets(true);
  if (meta) {
    showToast(`${meta.icon} 已飛往「${meta.name}」— ${meta.landmark}！`);
  }
});
$('btn-logout-self')?.addEventListener('click', () => {
  clearSavedMemberId(state.roomCode);
  audio.playUiTap();
  closeSheets(true);
  openIdentityGate(state.room);
  showToast('🚪 已登出，請選擇你的帳號並輸入 4 位數密碼登入');
});
$('btn-workout-switch-account')?.addEventListener('click', () => {
  clearSavedMemberId(state.roomCode);
  audio.playUiTap();
  closeSheets(true);
  openIdentityGate(state.room);
});
$('btn-set-my-pin')?.addEventListener('click', async () => {
  const me = getActiveMember();
  if (!me || !state.roomCode) return;
  const raw = window.prompt(`幫「${me.name}」設定 4 位數字專屬密碼（設定後別人無法誤登你的帳號）：`);
  if (!raw) return;
  const pin = raw.trim();
  if (!/^\d{4}$/.test(pin)) {
    showToast('請輸入剛好 4 位數字（例如 1234）', 'warn');
    return;
  }
  try {
    const res = await loginMember(state.roomCode, me.id, pin);
    applyRoomData(res);
    audio.playCrystal();
    showToast(`🔒 已為「${me.name}」鎖定 4 位數專屬密碼！`, 'success');
  } catch (err) {
    showToast(`設定密碼失敗：${err.message}`, 'warn');
  }
});
$('btn-admin-reset-pin')?.addEventListener('click', async () => {
  const me = getActiveMember();
  const members = state.room?.members || [];
  if (!me || !state.roomCode || members.length === 0) return;
  const listText = members.map((m, idx) => `${idx + 1}. ${m.name}${m.hasPin ? ' 🔒' : '（未設）'}`).join('\n');
  const raw = window.prompt(`請輸入要重設密碼的成員編號或名字：\n${listText}`);
  if (!raw || !raw.trim()) return;
  const input = raw.trim();
  const num = Number(input);
  const target =
    Number.isInteger(num) && num >= 1 && num <= members.length
      ? members[num - 1]
      : members.find((m) => m.name === input || m.name.includes(input));
  if (!target) {
    showToast('找不到該成員，請重新輸入', 'warn');
    return;
  }
  try {
    const res = await resetMemberPin(state.roomCode, target.id, me.id);
    applyRoomData(res);
    audio.playUiTap();
    showToast(`🔑 已重設「${target.name}」的密碼，他下次登入時可重新設定 4 位數密碼！`, 'success');
  } catch (err) {
    showToast(`重設密碼失敗：${err.message}`, 'warn');
  }
});
$('gate-member-select')?.addEventListener('change', () => {
  showGateError('');
  updateGatePinHint();
  $('gate-pin-input')?.focus();
});
$('gate-pin-input')?.addEventListener('input', () => showGateError(''));
$('gate-pin-input')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    $('btn-gate-login')?.click();
  }
});
$('gate-new-pin')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    $('btn-gate-register')?.click();
  }
});
$('btn-gate-login')?.addEventListener('click', async () => {
  const btn = $('btn-gate-login');
  const memberId = $('gate-member-select')?.value;
  const pin = ($('gate-pin-input')?.value || '').trim();
  const remember = $('gate-remember-me') ? $('gate-remember-me').checked : true;
  if (!memberId) {
    showGateError('請先選擇你的名字');
    return;
  }
  if (!/^\d{4}$/.test(pin)) {
    const msg = '請輸入剛好 4 位數字密碼（例如 1234）';
    showGateError(msg);
    showToast(msg, 'warn');
    $('gate-pin-input')?.focus();
    return;
  }
  showGateError('');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ 登入驗證中...';
  }
  try {
    const res = await loginMember(state.roomCode, memberId, pin);
    saveActiveMemberId(state.roomCode, memberId, remember);
    closeIdentityGate();
    applyRoomData(res);
    audio.playCrystal();
    showToast(
      res.newlySetPin
        ? `🔒 歡迎「${res.member?.name}」！已綁定密碼並記住此裝置！`
        : remember
          ? `👋 歡迎回來，「${res.member?.name}」！已記住帳號，下次免輸入密碼！`
          : `👋 歡迎回來，「${res.member?.name}」！`,
      'success'
    );
  } catch (err) {
    const msg = err.message || '密碼錯誤，請再試一次';
    showGateError(msg);
    showToast(msg, 'warn');
    $('gate-pin-input')?.focus();
    $('gate-pin-input')?.select?.();
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '✅ 登入進入房間';
    }
  }
});
$('btn-gate-register')?.addEventListener('click', async () => {
  const btn = $('btn-gate-register');
  const memberName = ($('gate-new-name')?.value || '').trim();
  const pin = ($('gate-new-pin')?.value || '').trim();
  const remember = $('gate-remember-me') ? $('gate-remember-me').checked : true;
  if (!memberName) {
    const msg = '請先輸入你的暱稱';
    showGateError(msg);
    showToast(msg, 'warn');
    $('gate-new-name')?.focus();
    return;
  }
  if (!/^\d{4}$/.test(pin)) {
    const msg = '請設定 4 位數字專屬密碼（例如 1234）';
    showGateError(msg);
    showToast(msg, 'warn');
    $('gate-new-pin')?.focus();
    return;
  }
  showGateError('');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '⏳ 建立帳號中...';
  }
  try {
    const res = await joinRoom(state.roomCode, { memberName, pin });
    if (res.member?.id) {
      saveActiveMemberId(state.roomCode, res.member.id, remember);
    }
    closeIdentityGate();
    applyRoomData(res);
    audio.playCrystal();
    showToast(`🎉 歡迎新夥伴「${memberName}」上島！已記住帳號，下次自動登入！`, 'success');
  } catch (err) {
    const msg = `建立帳號失敗：${err.message}`;
    showGateError(msg);
    showToast(msg, 'warn');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = '🚀 建立新帳號並上島';
    }
  }
});
$('btn-admin-force-logout')?.addEventListener('click', async () => {
  const me = getActiveMember();
  if (!me || !state.roomCode) return;
  if (!window.confirm('確定要強制將房間內所有掛網與在線同伴登出嗎？\n（其他人點一下即可重新載入最新省流量版）')) {
    return;
  }
  try {
    const res = await forceLogoutRoom(state.roomCode, me.id);
    if (res.sessionEpoch) {
      saveSessionEpoch(state.roomCode, res.sessionEpoch);
    }
    applyRoomData(res);
    audio.playCrystal();
    showToast(`👑 已強制登出所有人並清除 ${res.clearedOnline || 0} 個在線連線！`, 'success');
  } catch (err) {
    showToast(`強制登出失敗：${err.message}`, 'warn');
  }
});

setInterval(() => {
  if (state.sessionPaused) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  const nowMs = Date.now();
  if (nowMs - lastUserActivityMs >= IDLE_SLEEP_MS) {
    pauseSession(
      'idle',
      '💤 閒置超過 15 分鐘已自動休眠',
      '為了幫你省電與省流量，已自動暫停連線（0 流量）。點一下就能馬上恢復！',
      '💤'
    );
    return;
  }
  const isSocialSheetOpen =
    state.activeSheet === 'chat' || state.activeSheet === 'team' || state.activeSheet === 'boss';
  const intervalMs = isSocialSheetOpen ? 10000 : 20000;
  if (nowMs - lastPollAtMs < intervalMs) return;
  lastPollAtMs = nowMs;
  fetchRoomState(false);
}, 5000);

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !state.sessionPaused) {
      lastUserActivityMs = Date.now();
      lastPollAtMs = Date.now();
      fetchRoomState(false);
    }
  });
}

if (webglUnavailable) {
  setTimeout(() => {
    showToast('⚠️ 瀏覽器 3D 畫面暫時無法啟動（建議重開 Chrome 更新即可恢復 3D），目前仍可正常登入、打卡與聊天！', 'warn');
  }, 600);
}

requestAnimationFrame(animate);
