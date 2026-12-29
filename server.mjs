import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ISLAND_THRESHOLDS = [0, 150, 400, 800];
export const ISLAND_FACILITIES = [
  { id: 'campfire', name: '海邊營火營地', icon: '🔥', desc: '溫暖海灘營火與木頭長椅，夜晚聊天最有氛圍', unlockEnergy: 100 },
  { id: 'calisthenics', name: '露天單槓健身區', icon: '🏋️', desc: '海風相伴的單槓與雙槓體能公園', unlockEnergy: 250 },
  { id: 'sakura', name: '櫻花祈願步道', icon: '🌸', desc: '粉紅櫻花林與飄落花瓣的療癒慢跑道', unlockEnergy: 450 },
  { id: 'hotspring', name: '星空秘境溫泉池', icon: '♨️', desc: '運動完泡腳舒緩的冒煙溫泉秘境', unlockEnergy: 650 },
  { id: 'ferris', name: '雲端極光摩天輪', icon: '🎡', desc: '俯瞰鏡面湖與整座群島的發光摩天輪', unlockEnergy: 950 },
];
export const ONLINE_TTL_MS = 25 * 1000;
const presenceMap = new Map(); // `${roomCode}:${memberId}` -> { lastSeenMs, pos }

function sanitizeLivePos(pos) {
  if (!pos || typeof pos !== 'object') return null;
  const x = Number(pos.x);
  const y = Number(pos.y);
  const z = Number(pos.z);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  const yaw = Number(pos.yaw);
  return {
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    z: Math.round(z * 100) / 100,
    yaw: Number.isFinite(yaw) ? Math.round(yaw * 1000) / 1000 : 0,
    isGliding: Boolean(pos.isGliding),
  };
}

function touchPresence(roomCode, memberId, pos = null, nowMs = Date.now()) {
  if (!roomCode || !memberId) return;
  const key = `${String(roomCode).toUpperCase()}:${String(memberId)}`;
  const prev = presenceMap.get(key);
  const cleanPos = sanitizeLivePos(pos);
  const nextPos = cleanPos || (prev && nowMs - prev.lastSeenMs <= ONLINE_TTL_MS ? prev.pos : null);
  presenceMap.set(key, { lastSeenMs: nowMs, pos: nextPos });
}

function getMemberPresence(roomCode, memberId, nowMs = Date.now()) {
  if (!roomCode || !memberId) return { isOnline: false, livePos: null };
  const entry = presenceMap.get(`${String(roomCode).toUpperCase()}:${String(memberId)}`);
  if (!entry || nowMs - entry.lastSeenMs > ONLINE_TTL_MS) {
    return { isOnline: false, livePos: null };
  }
  return { isOnline: true, livePos: entry.pos || null };
}

function clearRoomPresence(roomCode) {
  if (!roomCode) return 0;
  const prefix = `${String(roomCode).toUpperCase()}:`;
  let cleared = 0;
  for (const key of presenceMap.keys()) {
    if (key.startsWith(prefix)) {
      presenceMap.delete(key);
      cleared += 1;
    }
  }
  return cleared;
}

export const AUTO_STUCK_HOURS = 72;
export const CHEER_ENERGY_BOOST = 5;
export const COMMENT_ENERGY_BOOST = 2;
export const PHOTO_ENERGY_BONUS = 25;
export const RELIC_ENERGY_BOOST = 10;
export const MYSTERY_SOLVE_ENERGY = 80;
export const DEFAULT_DEMO_CODE = 'DEMO01';
export const AVATAR_STYLES = ['explorer', 'runner', 'yogi', 'lifter', 'cat', 'knight'];
export const CLASS_PASSIVES = {
  explorer: {
    name: '秘境行者',
    desc: '走路／健走／自行車 額外 +15% 能量',
    exercises: ['走路', '健走', '自行車'],
    energyMult: 0.15,
  },
  runner: {
    name: '疾風加速',
    desc: '跑步／有氧／開合跳 額外 +20% 能量與傷害',
    exercises: ['跑步', '有氧', '開合跳'],
    energyMult: 0.2,
  },
  yogi: {
    name: '靈氣吐納',
    desc: '瑜珈／伸展 獲得 2× 守護獸經驗',
    exercises: ['瑜珈', '伸展'],
    petXpMult: 2,
  },
  lifter: {
    name: '鋼鐵重擊',
    desc: '重訓／深蹲／游泳 額外 +20% 能量與傷害',
    exercises: ['重訓', '深蹲', '游泳'],
    energyMult: 0.2,
  },
  cat: {
    name: '上鏡焦點',
    desc: '拍照打卡額外再 +20 能量',
    photoBonusExtra: 20,
  },
  knight: {
    name: '護肝誓言',
    desc: '送鼓勵額外 +10 團隊能量 & +15 魔王傷害',
    cheerEnergyExtra: 10,
    cheerBossExtra: 15,
  },
};

function addUltimateGauge(room, delta) {
  const curr = Math.max(0, Math.round(Number(room.ultimateGauge) || 0));
  room.ultimateGauge = Math.min(100, Math.max(0, curr + Math.round(Number(delta) || 0)));
  return room.ultimateGauge;
}

function computePetBranch(workouts) {
  const CARDIO = new Set(['跑步', '自行車', '有氧', '開合跳']);
  const ZEN = new Set(['瑜珈', '伸展', '走路', '健走']);
  const STRENGTH = new Set(['重訓', '深蹲', '游泳']);
  let cardio = 0;
  let zen = 0;
  let strength = 0;
  for (const w of Array.isArray(workouts) ? workouts : []) {
    const ex = String(w?.exercise || '').trim();
    if (CARDIO.has(ex)) cardio += 1;
    else if (ZEN.has(ex)) zen += 1;
    else if (STRENGTH.has(ex)) strength += 1;
  }
  if (zen > cardio && zen >= strength) {
    return { branch: 'jade_deer', branchTitle: '🌿 翡翠靈鹿' };
  }
  if (strength > cardio && strength > zen) {
    return { branch: 'golden_lion', branchTitle: '🦁 黃金聖獅' };
  }
  return { branch: 'thunder_fox', branchTitle: '⚡ 疾風雷狐' };
}

function computeFeaturedPhoto(workouts) {
  let best = null;
  let bestLikes = -1;
  for (const w of Array.isArray(workouts) ? workouts : []) {
    if (!w || !w.photoDataUrl) continue;
    const reactionCount = Object.values(w.reactions || {}).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
      0
    );
    const commentCount = Array.isArray(w.comments) ? w.comments.length : 0;
    const likesCount = reactionCount + commentCount;
    if (likesCount > bestLikes) {
      bestLikes = likesCount;
      best = {
        workoutId: w.id,
        memberName: w.memberName || '同伴',
        exercise: w.exercise || '運動',
        photoDataUrl: w.photoDataUrl,
        likesCount,
      };
    }
  }
  return best;
}
export const AVATAR_BACK_GEAR = ['none', 'angel_wings', 'royal_cape', 'cyber_wings', 'sakura_aura', 'phoenix_wings', 'gift_sack', 'snowflake_aura', 'firework_cape'];
export const AVATAR_HAND_GEAR = ['none', 'star_staff', 'sun_blade', 'gold_dumbbells', 'lantern', 'golden_drumstick', 'candy_cane', 'sparkler_wand'];
export const AVATAR_HEAD_GEAR = ['default', 'gold_crown', 'star_halo', 'flower_wreath', 'cyber_visor', 'star_tiara', 'santa_hat', 'sunrise_crown'];
export const AVATAR_GLIDER_SKINS = ['sun_gold', 'seraph_feather', 'phoenix_flame', 'celestial_star', 'cyber_mecha', 'sakura_butterfly'];
export const ISLAND_THEMES = ['emerald', 'sakura', 'glacier', 'oasis', 'christmas', 'newyear'];

export const LEGENDARY_GEAR_RULES = {
  phoenix_wings: {
    id: 'phoenix_wings',
    slot: 'back',
    name: '鳳凰烈焰翼',
    icon: '🔥',
    reqText: '連續打卡 3 天或本週運動滿 60 分鐘',
  },
  golden_drumstick: {
    id: 'golden_drumstick',
    slot: 'hand',
    name: '黃金雞腿法杖',
    icon: '🍗',
    reqText: '擊敗本週魔王或單週對魔王造成 200+ 傷害',
  },
  star_tiara: {
    id: 'star_tiara',
    slot: 'head',
    name: '星海傳說皇冠',
    icon: '🌟',
    reqText: '累積 2 次實拍運動照或送出 2 次鼓勵',
  },
};

function computeMemberUnlockedLegendaryGear(room, member, nowMs = Date.now()) {
  const workouts = Array.isArray(room.workouts) ? room.workouts : [];
  const cheers = Array.isArray(room.cheers) ? room.cheers : [];
  const memberWorkouts = workouts.filter((w) => w.memberId === member.id);
  const weeklyMinutes = memberWorkouts.reduce((sum, w) => {
    const ts = Date.parse(w.createdAt);
    if (Number.isFinite(ts) && nowMs - ts <= SEVEN_DAYS_MS) {
      return sum + (Number(w.minutes) || 0);
    }
    return sum;
  }, 0);
  const photoWorkoutCount = memberWorkouts.filter((w) => Boolean(w.photoDataUrl)).length;
  const cheersSent = cheers.filter((c) => c.fromMemberId === member.id).length;
  const streakDays = Number(member.streakDays) || 0;

  ensureWeeklyBoss(room, nowMs);
  const boss = room.weeklyBoss;
  const bossDefeated = Boolean(boss && boss.defeated);
  const hasBossHistory = Array.isArray(room.bossHistory) && room.bossHistory.length > 0;
  const memberBossDamage = Number(boss?.damageMap?.[member.id]?.damage) || 0;

  const unlocked = [];
  if (streakDays >= 3 || weeklyMinutes >= 60) unlocked.push('phoenix_wings');
  if (bossDefeated || hasBossHistory || memberBossDamage >= 200) unlocked.push('golden_drumstick');
  if (photoWorkoutCount >= 2 || cheersSent >= 2) unlocked.push('star_tiara');
  return unlocked;
}

function ensureTodayHabits(room, nowMs = Date.now()) {
  const dateKey = getTaipeiDateKey(new Date(nowMs));
  if (!room.dailyHabits || typeof room.dailyHabits !== 'object') {
    room.dailyHabits = {};
  }
  if (!room.dailyHabits[dateKey] || typeof room.dailyHabits[dateKey] !== 'object') {
    room.dailyHabits[dateKey] = { waterByMember: {}, sleepByMember: {}, holidayGiftByMember: {} };
  }
  const today = room.dailyHabits[dateKey];
  if (!today.waterByMember || typeof today.waterByMember !== 'object') today.waterByMember = {};
  if (!today.sleepByMember || typeof today.sleepByMember !== 'object') today.sleepByMember = {};
  if (!today.holidayGiftByMember || typeof today.holidayGiftByMember !== 'object') today.holidayGiftByMember = {};
  return { dateKey, today };
}

function serializeTodayHabits(room, nowMs = Date.now()) {
  const { dateKey, today } = ensureTodayHabits(room, nowMs);
  const waterByMember = { ...today.waterByMember };
  const sleepByMember = { ...today.sleepByMember };
  const holidayGiftByMember = { ...today.holidayGiftByMember };
  const teamWaterTotal = Object.values(waterByMember).reduce((s, n) => s + (Number(n) || 0), 0);
  const teamSleepCount = Object.values(sleepByMember).filter(Boolean).length;
  const teamHolidayGiftCount = Object.values(holidayGiftByMember).filter(Boolean).length;
  return {
    dateKey,
    waterByMember,
    sleepByMember,
    holidayGiftByMember,
    teamWaterTotal,
    teamSleepCount,
    teamHolidayGiftCount,
  };
}

export function sanitizeAvatarGear(gear, existing = null) {
  const base = existing && typeof existing === 'object' ? existing : {};
  const src = gear && typeof gear === 'object' ? gear : {};
  const backRaw = src.back !== undefined ? src.back : base.back;
  const handRaw = src.hand !== undefined ? src.hand : base.hand;
  const headRaw = src.head !== undefined ? src.head : base.head;
  const gliderRaw = src.glider !== undefined ? src.glider : base.glider;
  const back = String(backRaw || '').trim().toLowerCase();
  const hand = String(handRaw || '').trim().toLowerCase();
  const head = String(headRaw || '').trim().toLowerCase();
  const glider = String(gliderRaw || '').trim().toLowerCase();
  return {
    back: AVATAR_BACK_GEAR.includes(back) ? back : 'none',
    hand: AVATAR_HAND_GEAR.includes(hand) ? hand : 'none',
    head: AVATAR_HEAD_GEAR.includes(head) ? head : 'default',
    glider: AVATAR_GLIDER_SKINS.includes(glider) ? glider : 'sun_gold',
  };
}
export const LUCKY_EXERCISES = ['伸展', '走路', '健走', '深蹲', '跑步', '游泳', '自行車', '有氧', '瑜珈', '重訓', '開合跳'];

export function getTaipeiDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const t = new Date(d.getTime() + 8 * 60 * 60 * 1000);
  const y = t.getUTCFullYear();
  const m = String(t.getUTCMonth() + 1).padStart(2, '0');
  const day = String(t.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const HOLIDAY_ADVENT_DAYS = [
  { md: '12-10', label: '12/10', icon: '☕', title: '暖心薑茶祝福', desc: '聖誕倒數起跑！喝杯熱開水暖身、伸展一下肩膀吧！', energy: 15, bossDamage: 20, petXp: 15, ultGain: 8, tier: 'normal' },
  { md: '12-11', label: '12/11', icon: '🛷', title: '雪橇加速星塵', desc: '踏出穩健的一步，今天散步或慢跑特別輕盈！', energy: 18, bossDamage: 22, petXp: 15, ultGain: 8, tier: 'normal' },
  { md: '12-12', label: '12/12', icon: '🎊', title: '雙十二活力加碼', desc: '12/12 限定雙倍熱情！跟水果幫隊友互按鼓勵能量爆棚！', energy: 25, bossDamage: 35, petXp: 20, ultGain: 12, tier: 'special' },
  { md: '12-13', label: '12/13', icon: '🧣', title: '紅圍巾保暖護符', desc: '天冷也要保護好脖子與腰椎，做完運動記得拉筋！', energy: 18, bossDamage: 24, petXp: 15, ultGain: 8, tier: 'normal' },
  { md: '12-14', label: '12/14', icon: '🍪', title: '手工燕麥能量餅', desc: '補充優質碳水與蛋白質，晚上拒絕高糖宵夜誘惑！', energy: 20, bossDamage: 25, petXp: 18, ultGain: 9, tier: 'normal' },
  { md: '12-15', label: '12/15', icon: '🔔', title: '聖誕鈴鐺幸運音', desc: '打開背景音樂聽聽《Jingle Bells》，心情跟肝膽一起放鬆！', energy: 20, bossDamage: 25, petXp: 18, ultGain: 9, tier: 'normal' },
  { md: '12-16', label: '12/16', icon: '🕯️', title: '冬夜燭光許願瓶', desc: '寫一個健康的週末小願望，放進海邊漂流瓶送給夥伴吧！', energy: 22, bossDamage: 28, petXp: 20, ultGain: 10, tier: 'normal' },
  { md: '12-17', label: '12/17', icon: '🦌', title: '魯道夫領航衝刺', desc: '紅鼻子馴鹿帶隊加速！今天深蹲或開合跳格外帶勁！', energy: 22, bossDamage: 30, petXp: 20, ultGain: 10, tier: 'normal' },
  { md: '12-18', label: '12/18', icon: '🧤', title: '雪地健走手套禮', desc: '出門多走一站、多爬兩層樓梯，每天一點點最長久！', energy: 22, bossDamage: 30, petXp: 20, ultGain: 10, tier: 'normal' },
  { md: '12-19', label: '12/19', icon: '🍬', title: '薄荷拐杖糖補給', desc: '甜蜜不爆熱量！幫身邊還沒上線的同伴送個愛心加油！', energy: 24, bossDamage: 32, petXp: 22, ultGain: 12, tier: 'normal' },
  { md: '12-20', label: '12/20', icon: '🎶', title: '週末聖歌合唱夜', desc: '週末晚上 23 點前上床睡覺，就是送給肝臟最棒的歌！', energy: 26, bossDamage: 36, petXp: 24, ultGain: 12, tier: 'special' },
  { md: '12-21', label: '12/21', icon: '❄️', title: '冬至極光雪花祭', desc: '冬至長夜極光降臨！暖暖喝溫水、守護獸元氣大增！', energy: 30, bossDamage: 45, petXp: 30, ultGain: 15, tier: 'special' },
  { md: '12-22', label: '12/22', icon: '🎀', title: '紅絲帶團結徽章', desc: '倒數最後三天！兩位同伴 30 分鐘內接力打卡就觸發合擊！', energy: 25, bossDamage: 35, petXp: 22, ultGain: 12, tier: 'normal' },
  { md: '12-23', label: '12/23', icon: '🧦', title: '壁爐毛線聖誕襪', desc: '把聖誕襪掛在生命巨樹旁，明天平安夜有星光大禮等著你！', energy: 28, bossDamage: 40, petXp: 25, ultGain: 14, tier: 'normal' },
  { md: '12-24', label: '12/24', icon: '🌟', title: '平安夜奇蹟星光禮盒', desc: '平安夜快樂！願水果幫每位夥伴都平安健康、一覺好眠！', energy: 45, bossDamage: 60, petXp: 35, ultGain: 20, tier: 'grand' },
  { md: '12-25', label: '12/25', icon: '🎅', title: '聖誕老人超級大禮包', desc: 'Merry Christmas！聖誕老人親送巨額能量＆魔王重擊大禮！', energy: 80, bossDamage: 120, petXp: 50, ultGain: 35, tier: 'grand' },
  { md: '12-26', label: '12/26', icon: '🎁', title: 'Boxing Day 節禮日驚喜盒', desc: '聖誕過完狂歡不停歇！節禮日再領加碼好運禮盒！', energy: 50, bossDamage: 65, petXp: 35, ultGain: 20, tier: 'grand' },
  { md: '12-27', label: '12/27', icon: '🔥', title: '節後甩油暖身祭', desc: '聖誕大餐後動起來代謝最快！輕有氧 15 分鐘就超有感！', energy: 35, bossDamage: 50, petXp: 30, ultGain: 15, tier: 'special' },
  { md: '12-28', label: '12/28', icon: '🥂', title: '聖誕後完賽大慶典', desc: '一路從倒數堅持到節後！把滿滿健康能量帶往跨年吧！', energy: 45, bossDamage: 60, petXp: 40, ultGain: 25, tier: 'grand' },
  // v17: New Year & Year-End Feast 8-Day Countdown (12/29 - 01/05)
  { md: '12-29', label: '12/29', icon: '🧹', title: '年末大掃除日', desc: '打掃房間也是運動！幫肝臟一起做年末大掃除！', energy: 40, bossDamage: 30, petXp: 25, ultGain: 12, tier: 'normal' },
  { md: '12-30', label: '12/30', icon: '🍲', title: '尾牙暖身日', desc: '尾牙季開跑！先動起來存本錢，火鍋吃起來才安心！', energy: 40, bossDamage: 30, petXp: 25, ultGain: 12, tier: 'normal' },
  { md: '12-31', label: '12/31', icon: '🎆', title: '跨年夜煙火大典', desc: '跨年夜限定！全隊齊放煙火、許下 2027 護肝願望，狂轟魔王！', energy: 120, bossDamage: 100, petXp: 55, ultGain: 35, tier: 'grand' },
  { md: '01-01', label: '01/01', icon: '🌅', title: '元旦第一動', desc: '2027 第一打卡！新年新肝，開春元氣能量大爆發！', energy: 120, bossDamage: 100, petXp: 55, ultGain: 35, tier: 'grand' },
  { md: '01-02', label: '01/02', icon: '🍗', title: '連假甩油日', desc: '跨年大餐的債今天開始還！做點有氧或快走代謝超快！', energy: 50, bossDamage: 40, petXp: 30, ultGain: 15, tier: 'special' },
  { md: '01-03', label: '01/03', icon: '🧧', title: '尾牙抽獎日', desc: '尾牙抽獎靠運氣，健康靠自己！加碼獲得團隊士氣能量！', energy: 50, bossDamage: 40, petXp: 30, ultGain: 15, tier: 'special' },
  { md: '01-04', label: '01/04', icon: '🛋️', title: '沙發逃脫日', desc: '連假最後一天，離開沙發就是勝利！伸展瑜珈最剛好！', energy: 50, bossDamage: 40, petXp: 30, ultGain: 15, tier: 'special' },
  { md: '01-05', label: '01/05', icon: '💼', title: '開工收心日', desc: '開工第一天，用流汗把假期模式關掉，迎戰新年第一週！', energy: 60, bossDamage: 50, petXp: 35, ultGain: 18, tier: 'special' },
];

export const HOLIDAY_MILESTONES = [
  { days: 3, icon: '🔔', title: '聖誕小精靈', bonusEnergy: 30, bonusUlt: 10 },
  { days: 7, icon: '❄️', title: '極光雪花使者', bonusEnergy: 60, bonusUlt: 15 },
  { days: 12, icon: '🎅', title: '聖誕護肝傳說', bonusEnergy: 100, bonusUlt: 30 },
];

function ensureHolidayAdvent(room) {
  if (!room.holidayAdvent || typeof room.holidayAdvent !== 'object') {
    room.holidayAdvent = { claimedByMember: {}, milestonesClaimed: {} };
  }
  if (!room.holidayAdvent.claimedByMember || typeof room.holidayAdvent.claimedByMember !== 'object') {
    room.holidayAdvent.claimedByMember = {};
  }
  if (!room.holidayAdvent.milestonesClaimed || typeof room.holidayAdvent.milestonesClaimed !== 'object') {
    room.holidayAdvent.milestonesClaimed = {};
  }
  return room.holidayAdvent;
}

function resolveHolidayDayInfo(nowMs = Date.now()) {
  const todayKey = getTaipeiDateKey(new Date(nowMs));
  const [yStr, mStr, dStr] = todayKey.split('-');
  const todayMd = `${mStr}-${dStr}`;
  const xmasUtc = Date.UTC(Number(yStr), 11, 25);
  const todayUtc = Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr));
  const daysUntilChristmas = Math.round((xmasUtc - todayUtc) / 86400000);

  let phase = 'bonus';
  if (['12-29', '12-30', '12-31', '01-01', '01-02', '01-03', '01-04', '01-05'].includes(todayMd)) phase = 'newyear';
  else if (daysUntilChristmas > 1) phase = 'countdown';
  else if (daysUntilChristmas === 1) phase = 'eve';
  else if (daysUntilChristmas === 0) phase = 'christmas';
  else if (daysUntilChristmas >= -3) phase = 'afterparty';

  let todayGift = HOLIDAY_ADVENT_DAYS.find((d) => d.md === todayMd);
  if (!todayGift) {
    const hash = Math.abs(Number(yStr) * 372 + Number(mStr) * 31 + Number(dStr));
    todayGift = HOLIDAY_ADVENT_DAYS[hash % HOLIDAY_ADVENT_DAYS.length];
  }
  return { todayKey, todayMd, daysUntilChristmas, phase, todayGift };
}

function serializeHolidayAdvent(room, nowMs = Date.now()) {
  const adv = ensureHolidayAdvent(room);
  const info = resolveHolidayDayInfo(nowMs);
  const claimedByMember = {};
  let totalTeamGifts = 0;
  for (const [mId, dates] of Object.entries(adv.claimedByMember)) {
    const clean = Array.isArray(dates) ? [...new Set(dates.map((s) => String(s)))] : [];
    claimedByMember[mId] = clean;
    totalTeamGifts += clean.length;
  }
  const milestonesClaimed = {};
  for (const [mId, arr] of Object.entries(adv.milestonesClaimed)) {
    milestonesClaimed[mId] = Array.isArray(arr) ? arr.map(Number).filter(Number.isFinite) : [];
  }
  return {
    ...info,
    milestones: HOLIDAY_MILESTONES,
    calendar: HOLIDAY_ADVENT_DAYS,
    claimedByMember,
    milestonesClaimed,
    totalTeamGifts,
  };
}

function ensureRoomPet(room, nowMs = Date.now()) {
  if (!room.pet || typeof room.pet !== 'object') {
    room.pet = {
      name: '小肝守護狐',
      xp: 0,
      lastFedAt: room.createdAt || new Date(nowMs).toISOString(),
      pettedByDate: {},
    };
  }
  if (!Number.isFinite(Number(room.pet.xp))) room.pet.xp = 0;
  if (!room.pet.name) room.pet.name = '小肝守護狐';
  if (!room.pet.pettedByDate || typeof room.pet.pettedByDate !== 'object') {
    room.pet.pettedByDate = {};
  }
  return room.pet;
}

export const PET_SPECIES_DEFS = {
  nine_tail_fox: { id: 'nine_tail_fox', icon: '🦊', title: '🦊 九尾星狐' },
  azure_dragon: { id: 'azure_dragon', icon: '🐉', title: '🐉 東方青龍' },
  phoenix: { id: 'phoenix', icon: '🔥', title: '🔥 烈焰朱雀' },
  white_tiger: { id: 'white_tiger', icon: '🐯', title: '🐯 聖光白虎' },
  jade_qilin: { id: 'jade_qilin', icon: '🦌', title: '🦌 翡翠神鹿' },
};

function serializeGuardianPet(room, nowMs = Date.now()) {
  const pet = ensureRoomPet(room, nowMs);
  const speciesKey = PET_SPECIES_DEFS[pet.species] ? pet.species : 'nine_tail_fox';
  const speciesDef = PET_SPECIES_DEFS[speciesKey];
  const xp = Math.max(0, Math.round(Number(pet.xp) || 0));
  let stage = 1;
  let stageTitle = '🥚 守護靈蛋';
  let nextStageXp = 150;
  if (xp >= 900) {
    stage = 4;
    stageTitle = '🐉 天際星光神獸';
    nextStageXp = null;
  } else if (xp >= 450) {
    stage = 3;
    stageTitle = '✨ 翠光靈狐';
    nextStageXp = 900;
  } else if (xp >= 150) {
    stage = 2;
    stageTitle = '🦊 元氣小狐';
    nextStageXp = 450;
  }

  const lastFedMs = pet.lastFedAt ? Date.parse(pet.lastFedAt) : NaN;
  const hoursSinceFed = Number.isFinite(lastFedMs) ? (nowMs - lastFedMs) / (60 * 60 * 1000) : 48;
  let mood = 'happy';
  let quote = '「今天大家都超棒的！感受到滿滿的元氣光波～」';
  if (hoursSinceFed > 72) {
    mood = 'sleepy';
    quote = '「呼嚕嚕…好久沒看到大家打卡了，快來叫醒我一起動！」';
  } else if (hoursSinceFed > 24) {
    mood = 'hungry';
    quote = '「肚子有點咕嚕咕嚕叫…快用 5 分鐘伸展餵我吃能量吧！」';
  }

  const todayKey = getTaipeiDateKey(new Date(nowMs));
  const pettedTodayIds = Array.isArray(pet.pettedByDate[todayKey])
    ? [...new Set(pet.pettedByDate[todayKey].map(String))]
    : [];
  const { branch, branchTitle } = computePetBranch(room.workouts);

  return {
    name: pet.name,
    species: speciesKey,
    speciesTitle: speciesDef.title,
    stage,
    stageTitle,
    branch,
    branchTitle,
    xp,
    nextStageXp,
    mood,
    quote,
    pettedTodayIds,
  };
}

function serializeDailyQuests(room, workouts, cheers, nowMs = Date.now()) {
  const dateKey = getTaipeiDateKey(new Date(nowMs));
  const claimedMap = room.claimedDailyQuests && typeof room.claimedDailyQuests === 'object'
    ? room.claimedDailyQuests
    : {};
  const claimedToday = Array.isArray(claimedMap[dateKey]) ? claimedMap[dateKey] : [];

  const todayWorkouts = workouts.filter((w) => {
    const ts = Date.parse(w.createdAt);
    return Number.isFinite(ts) && getTaipeiDateKey(new Date(ts)) === dateKey;
  });
  const distinctMembers = new Set(todayWorkouts.map((w) => w.memberId).filter(Boolean));
  const todayPhotoCount = todayWorkouts.filter((w) => Boolean(w.photoDataUrl)).length;

  let todayCheerOrCommentCount = cheers.filter((c) => {
    const ts = Date.parse(c.createdAt);
    return Number.isFinite(ts) && getTaipeiDateKey(new Date(ts)) === dateKey;
  }).length;
  for (const w of workouts) {
    for (const cmt of w.comments || []) {
      const ts = Date.parse(cmt.createdAt);
      if (Number.isFinite(ts) && getTaipeiDateKey(new Date(ts)) === dateKey) {
        todayCheerOrCommentCount += 1;
      }
    }
  }

  const items = [
    {
      id: 'relay_2',
      title: '雙人接力打卡',
      icon: '🤝',
      desc: '今日 2 位不同成員完成運動打卡',
      progress: distinctMembers.size,
      target: 2,
      completed: distinctMembers.size >= 2,
      claimed: claimedToday.includes('relay_2'),
      rewardText: '+60 能量 ＆ 魔王 -60 HP',
    },
    {
      id: 'photo_1',
      title: '今日實拍認證',
      icon: '📸',
      desc: '今日團隊上傳 1 張真實運動照片',
      progress: todayPhotoCount,
      target: 1,
      completed: todayPhotoCount >= 1,
      claimed: claimedToday.includes('photo_1'),
      rewardText: '+40 能量 ＆ +1 解密線索',
    },
    {
      id: 'cheer_1',
      title: '暖心救援打氣',
      icon: '❤️',
      desc: '今日送出 1 次鼓勵或照片留言',
      progress: todayCheerOrCommentCount,
      target: 1,
      completed: todayCheerOrCommentCount >= 1,
      claimed: claimedToday.includes('cheer_1'),
      rewardText: '+30 能量 ＆ 守護獸 +25 XP',
    },
  ];

  const allCompleted = items.every((q) => q.completed);
  const chestClaimed = claimedToday.includes('golden_chest');
  const canClaimChest = allCompleted && !chestClaimed;

  return {
    dateKey,
    items,
    allCompleted,
    chestClaimed,
    canClaimChest,
  };
}

function sanitizeAvatarStyle(style) {
  const s = String(style || '').trim().toLowerCase();
  return AVATAR_STYLES.includes(s) ? s : 'explorer';
}

function sanitizeIslandTheme(theme) {
  const t = String(theme || '').trim().toLowerCase();
  return ISLAND_THEMES.includes(t) ? t : 'emerald';
}

export const WEEKLY_BOSSES = [
  {
    id: 'boss_burnout',
    name: '熬夜爆肝魔',
    title: '凌晨兩點的螢幕幽影',
    color: '#a855f7',
    weaknessExercise: '瑜珈',
    taunt: '「再滑五分鐘手機就睡？嘿嘿，明天還是別運動了吧！」',
    lowHpTaunt: '「等一下，我先瞇五分鐘……就五分鐘……」',
    defeatedLine: '「我認輸了……今晚十一點，我先睡為敬。」',
  },
  {
    id: 'boss_couch',
    name: '久坐沙發巨獸',
    title: '重力加倍的黏人沙發靈',
    color: '#f97316',
    weaknessExercise: '伸展',
    taunt: '「沙發這麼舒服，起身流汗太累了啦，乖乖坐著！」',
    lowHpTaunt: '「不要拉我……沙發已經記住我的形狀了……」',
    defeatedLine: '「好啦我起來了……沙發，我們冷靜一下。」',
  },
  {
    id: 'boss_boba',
    name: '手搖全糖怪',
    title: '珍奶全糖去冰的甜蜜陷阱',
    color: '#ec4899',
    weaknessExercise: '健走',
    taunt: '「今天這麼辛苦，來杯全糖珍奶犒賞自己，運動改天再說！」',
    lowHpTaunt: '「全糖的我快不行了……改半糖可以嗎……」',
    defeatedLine: '「輸給無糖茶了……下次我只點微糖。」',
  },
  {
    id: 'boss_overtime',
    name: '加班壓力龍',
    title: '無止盡會議的吐息巨龍',
    color: '#ef4444',
    weaknessExercise: '重訓',
    taunt: '「事情還沒做完還敢去跑步？留下來跟我一起爆肝吧！」',
    lowHpTaunt: '「我的待辦清單還沒做完……先放過我……」',
    defeatedLine: '「工作永遠做不完，但我先下班了。」',
  },
  {
    id: 'boss_fried',
    name: '宵夜鹹酥雞王',
    title: '半夜十一點的九層塔誘惑',
    color: '#f59e0b',
    weaknessExercise: '跑步',
    taunt: '「聞到炸雞配甜不辣的香味了嗎？今晚熱量就先不計了！」',
    lowHpTaunt: '「九層塔都加了……再讓我撐一下……」',
    defeatedLine: '「鹹酥雞認輸，明天改吃燙青菜。」',
  },
  {
    id: 'boss_procrastinate',
    name: '斷鏈拖延幽靈',
    title: '專偷連勝紀錄的迷霧靈',
    color: '#06b6d4',
    weaknessExercise: '深蹲',
    taunt: '「才休一天沒關係啦…休三天也沒關係啦…明天一定開始！」',
    lowHpTaunt: '「明天再打就好……啊，已經明天了……」',
    defeatedLine: '「拖延輸了，今天的我說到做到。」',
  },
  {
    id: 'boss_gingerbread',
    name: '暴走薑餅人王',
    title: '聖誕大餐與熱可可的甜蜜考驗',
    color: '#dc2626',
    weaknessExercise: '有氧',
    taunt: '「聖誕節就是要吃大餐配甜點！快放下跑鞋來跟我一起發福吧！」',
    lowHpTaunt: '「我的薑餅手臂快斷了……輕一點……」',
    defeatedLine: '「薑餅人投降，聖誕快樂，明年見。」',
  },
  {
    id: 'boss_yearend_toast',
    name: '尾牙乾杯魔王',
    title: '「再一杯就好」守護者',
    color: '#E63946',
    weaknessExercise: '跑步',
    taunt: '「尾牙不乾杯，感情少一半！來啊，今晚誰都不准用茶代酒！」',
    lowHpTaunt: '「等、等一下……我先去廁所喘口氣，馬上回來再戰……」',
    defeatedLine: '「我輸了……但你們明天早上醒來時，一定會感謝沒喝太多的自己……」',
  },
  {
    id: 'boss_sofa_beast',
    name: '連假沙發巨獸',
    title: '「再躺五分鐘」支配者',
    color: '#7B5EA7',
    weaknessExercise: '深蹲',
    taunt: '「連假就是要躺好躺滿！離開沙發的人，都是對假期的背叛！」',
    lowHpTaunt: '「不要拉我起來……我的背已經跟沙發長在一起了……」',
    defeatedLine: '「可惡……你們竟然真的站起來了……沙發……我先睡了……」',
  },
];

export const MYSTERY_CHAPTERS = [
  {
    id: 1,
    title: '晨曦之門',
    subtitle: '第一座浮空島的古老石門',
    requiredClues: 2,
    answer: '0600',
    riddle: '石門上刻著四格日光刻度：「破曉起跑，萬物甦醒之刻。」請輸入四位數時間密碼。',
    clues: [
      '晨跑隊長的日誌：「每天在太陽剛露臉的 06 時準點出發，絕不賴床。」',
      '石碑刻痕：「整點鐘聲響起，分針歸於 00，合起來就是開啟晨曦之門的四位數。」',
    ],
    hint: '提示：早晨六點整的 24 小時制四位數字（HHMM）。',
    story:
      '隨著「0600」刻紋亮起金光，晨曦之門緩緩敞開！第一道上升氣流湧出，只有願意在清晨邁出第一步的旅人，才能聽見天際群島甦醒的風聲。',
  },
  {
    id: 2,
    title: '燃脂吊橋',
    subtitle: '連結翡翠空島的能量鎖鏈',
    requiredClues: 4,
    answer: '3650',
    riddle: '吊橋鎖匣寫著：「每天只動 10 分鐘，堅持一整年 365 天，累積的總分鐘數即是鑰匙。」',
    clues: [
      '旅人筆記：「微習慣的奇蹟在於每天只要 10 分鐘，連卡關的日子都能輕鬆跨過去。」',
      '能量銘文：「將每日 10 分鐘乘以一年的 365 天，得出的四位數字就是吊橋密碼。」',
    ],
    hint: '提示：10 × 365 等於多少呢？請輸入四位數字。',
    story:
      '鎖鏈發出清脆的共鳴聲，燃脂吊橋化作流光展開！不求一天爆練，只要每天累積一點點，一年後就能跨越最遠的峽谷。',
  },
  {
    id: 3,
    title: '星塵山巔',
    subtitle: '雲海之上的觀星石碑',
    requiredClues: 6,
    answer: '8848',
    riddle: '星碑浮現世界最高峰的輪廓：「當團隊汗水匯聚，終將站上地球之巔。」請輸入聖母峰經典海拔公尺數。',
    clues: [
      '天文手札：「這座山峰位在喜馬拉雅山脈，海拔接近九千公尺，開頭兩位數字是 88。」',
      '登山徽章：「後兩位數字是 48，傳說中經典的聖母峰高度（公尺）。」',
    ],
    hint: '提示：聖母峰最廣為人知的四位數海拔高度（88xx 公尺）。',
    story:
      '星塵石碑綻放出銀河般的光柱！從山巔望去，同伴們的每個打卡光點連成星座——一起運動的路上，沒有人需要獨自攀登。',
  },
  {
    id: 4,
    title: '天際聖殿',
    subtitle: '群島核心的終極共鳴壇',
    requiredClues: 8,
    answer: '1000',
    riddle: '聖殿大門要求團隊寫下象徵「千點齊心能量」的四位聖數。',
    clues: [
      '守護者留言：「當小隊累積達四位數的整千團隊能量，聖殿核心就會永久甦醒。」',
      '共鳴石刻：「1 後面跟著三個 0，代表一百分的默契乘以十倍的堅持。」',
    ],
    hint: '提示：最小的正四位整數，象徵一千點團隊能量。',
    story:
      '天際聖殿的金色光翼在雲端盛放！四座浮空島連成永恆星環，見證了你們每一次互相拉一把、每一次真實流汗的奇蹟！',
  },
];

const AUTO_STUCK_MS = AUTO_STUCK_HOURS * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;
const MAX_BODY_BYTES = Math.round(1.5 * 1024 * 1024); // 1.5 MiB
const MAX_PHOTO_BYTES = 450 * 1024; // 450 KB

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomId(prefix) {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

function generateRoomCode(existingCodes) {
  for (let attempt = 0; attempt < 32; attempt += 1) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i += 1) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!existingCodes.has(code)) return code;
  }
  return `SC${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function getIsoWeekKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const t = new Date(d.getTime() + TAIPEI_OFFSET_MS);
  const dayNum = t.getUTCDay() || 7; // Mon=1..Sun=7
  t.setUTCDate(t.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function getDaysRemainingInWeek(nowMs = Date.now()) {
  const t = new Date(nowMs + TAIPEI_OFFSET_MS);
  const dayNum = t.getUTCDay() || 7; // Mon=1..Sun=7
  return Math.max(1, 8 - dayNum);
}

function pickBossForWeek(weekKey) {
  const match = String(weekKey || '').match(/^(\d{4})-W(\d{2})$/);
  let index = 0;
  if (match) {
    const year = Number(match[1]);
    const week = Number(match[2]);
    index = Math.abs(year * 53 + week) % WEEKLY_BOSSES.length;
  }
  return WEEKLY_BOSSES[index];
}

function computeBossMaxHp(memberCount) {
  return Math.max(400, (Number(memberCount) || 1) * 250);
}

function createFreshWeeklyBoss(weekKey, memberCount) {
  const template = pickBossForWeek(weekKey);
  return {
    weekKey,
    id: template.id,
    name: template.name,
    title: template.title,
    color: template.color,
    taunt: template.taunt,
    maxHp: computeBossMaxHp(memberCount),
    totalDamage: 0,
    defeated: false,
    defeatedAt: null,
    weaknessDiscovered: false,
    weaknessDiscoveredBy: null,
    damageMap: {},
    recentHits: [],
  };
}

function createSeededDemoBoss(nowMs = Date.now()) {
  const hoursAgo = (h) => new Date(nowMs - h * 60 * 60 * 1000).toISOString();
  const weekKey = getIsoWeekKey(new Date(nowMs));
  const boss = createFreshWeeklyBoss(weekKey, 3); // maxHp = 750
  boss.totalDamage = 265; // ~35% dealt -> 485 / 750 HP remaining
  boss.damageMap = {
    mem_ming: { memberId: 'mem_ming', memberName: '阿明', damage: 165, hits: 2 },
    mem_mei: { memberId: 'mem_mei', memberName: '小美', damage: 100, hits: 1 },
  };
  boss.recentHits = [
    {
      id: 'hit_demo_1',
      memberId: 'mem_ming',
      memberName: '阿明',
      damage: 115,
      isCrit: true,
      source: 'photo_workout',
      label: '跑步 25 分鐘',
      createdAt: hoursAgo(6),
    },
    {
      id: 'hit_demo_2',
      memberId: 'mem_mei',
      memberName: '小美',
      damage: 100,
      isCrit: true,
      source: 'photo_workout',
      label: '瑜珈 30 分鐘',
      createdAt: hoursAgo(18),
    },
    {
      id: 'hit_demo_3',
      memberId: 'mem_ming',
      memberName: '阿明',
      damage: 50,
      isCrit: false,
      source: 'workout',
      label: '深蹲 40 下',
      createdAt: hoursAgo(30),
    },
  ];
  return boss;
}

function ensureWeeklyBoss(room, nowMs = Date.now()) {
  let changed = false;
  if (!Array.isArray(room.bossHistory)) {
    room.bossHistory = [];
    changed = true;
  }
  const currentWeekKey = getIsoWeekKey(new Date(nowMs));
  const memberCount = Array.isArray(room.members) ? room.members.length : 1;

  if (!room.weeklyBoss || typeof room.weeklyBoss !== 'object') {
    room.weeklyBoss = createFreshWeeklyBoss(currentWeekKey, memberCount);
    return true;
  }

  if (room.weeklyBoss.weekKey !== currentWeekKey) {
    const prev = room.weeklyBoss;
    const damageEntries = Object.values(prev.damageMap || {});
    damageEntries.sort((a, b) => (Number(b.damage) || 0) - (Number(a.damage) || 0));
    const mvpName = damageEntries[0] && damageEntries[0].damage > 0 ? damageEntries[0].memberName : null;

    room.bossHistory.unshift({
      weekKey: prev.weekKey,
      bossId: prev.id,
      bossName: prev.name,
      maxHp: Number(prev.maxHp) || 400,
      totalDamage: Number(prev.totalDamage) || 0,
      defeated: Boolean(prev.defeated),
      defeatedAt: prev.defeatedAt || null,
      mvpName,
    });
    if (room.bossHistory.length > 20) room.bossHistory.length = 20;

    room.weeklyBoss = createFreshWeeklyBoss(currentWeekKey, memberCount);
    return true;
  }

  if (!room.weeklyBoss.damageMap || typeof room.weeklyBoss.damageMap !== 'object') {
    room.weeklyBoss.damageMap = {};
    changed = true;
  }
  if (!Array.isArray(room.weeklyBoss.recentHits)) {
    room.weeklyBoss.recentHits = [];
    changed = true;
  }
  const targetMaxHp = computeBossMaxHp(memberCount);
  if (!room.weeklyBoss.defeated && targetMaxHp > (Number(room.weeklyBoss.maxHp) || 0)) {
    room.weeklyBoss.maxHp = targetMaxHp;
    changed = true;
  }
  return changed;
}

function applyBossDamage(room, { memberId, memberName, amount, source, isCrit = false, label = '' }, nowMs = Date.now()) {
  ensureWeeklyBoss(room, nowMs);
  const boss = room.weeklyBoss;
  const damage = Math.max(0, Math.round(Number(amount) || 0));
  const nowIso = new Date(nowMs).toISOString();

  const prevDefeated = Boolean(boss.defeated);
  boss.totalDamage = (Number(boss.totalDamage) || 0) + damage;
  const remainingHp = Math.max(0, (Number(boss.maxHp) || 400) - boss.totalDamage);
  if (!prevDefeated && remainingHp <= 0) {
    boss.defeated = true;
    boss.defeatedAt = nowIso;
  }
  const bossDefeatedNow = !prevDefeated && boss.defeated;

  const actorId = String(memberId || 'guest');
  const actorName = String(memberName || '同伴');
  const existing = boss.damageMap[actorId] || {
    memberId: actorId,
    memberName: actorName,
    damage: 0,
    hits: 0,
  };
  existing.memberName = actorName;
  existing.damage = (Number(existing.damage) || 0) + damage;
  existing.hits = (Number(existing.hits) || 0) + 1;
  boss.damageMap[actorId] = existing;

  boss.recentHits.unshift({
    id: randomId('hit'),
    memberId: actorId,
    memberName: actorName,
    damage,
    isCrit: Boolean(isCrit),
    source: source || 'workout',
    label: String(label || '').trim().slice(0, 48),
    createdAt: nowIso,
  });
  if (boss.recentHits.length > 12) boss.recentHits.length = 12;

  return {
    damage,
    isCrit: Boolean(isCrit),
    bossDefeatedNow,
    remainingHp,
    bossName: boss.name,
  };
}

function serializeWeeklyBoss(room, nowMs = Date.now()) {
  ensureWeeklyBoss(room, nowMs);
  const boss = room.weeklyBoss;
  const membersById = new Map((room.members || []).map((m) => [m.id, m]));
  const maxHp = Math.max(400, Number(boss.maxHp) || 400);
  const totalDamage = Math.max(0, Math.round(Number(boss.totalDamage) || 0));
  const currentHp = Math.max(0, maxHp - totalDamage);
  const defeated = Boolean(boss.defeated || currentHp <= 0);

  const damageByMember = Object.values(boss.damageMap || {})
    .map((entry) => {
      const m = membersById.get(entry.memberId);
      return {
        memberId: entry.memberId,
        memberName: m ? m.name : entry.memberName || '同伴',
        avatarColor: m ? m.avatarColor || '#38bdf8' : '#38bdf8',
        damage: Math.max(0, Math.round(Number(entry.damage) || 0)),
        hits: Math.max(0, Math.round(Number(entry.hits) || 0)),
      };
    })
    .filter((e) => e.damage > 0)
    .sort((a, b) => b.damage - a.damage || b.hits - a.hits);

  const bossDef = WEEKLY_BOSSES.find((b) => b.id === boss.id) || WEEKLY_BOSSES[0];
  const weaknessDiscovered = Boolean(boss.weaknessDiscovered);
  const lowHpTaunt = bossDef?.lowHpTaunt || null;
  const defeatedLine = bossDef?.defeatedLine || null;
  const activeTaunt = defeated
    ? defeatedLine || boss.taunt
    : currentHp / maxHp <= 0.3 && lowHpTaunt
      ? lowHpTaunt
      : boss.taunt;

  return {
    weekKey: boss.weekKey,
    id: boss.id,
    name: boss.name,
    title: boss.title,
    color: boss.color,
    taunt: boss.taunt,
    lowHpTaunt,
    defeatedLine,
    activeTaunt,
    maxHp,
    currentHp,
    totalDamage,
    defeated,
    defeatedAt: boss.defeatedAt || null,
    weaknessDiscovered,
    weaknessDiscoveredBy: weaknessDiscovered ? boss.weaknessDiscoveredBy || null : null,
    weaknessExercise: weaknessDiscovered && bossDef ? bossDef.weaknessExercise : null,
    daysRemaining: getDaysRemainingInWeek(nowMs),
    damageByMember,
    recentHits: Array.isArray(boss.recentHits) ? boss.recentHits.slice(0, 12) : [],
    history: Array.isArray(room.bossHistory) ? room.bossHistory.slice(0, 20) : [],
  };
}

function makeSvgProofCard({ title, subtitle, stat, badge, bgStart, bgEnd, accent }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 300" width="480" height="300">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bgStart}"/>
      <stop offset="100%" stop-color="${bgEnd}"/>
    </linearGradient>
  </defs>
  <rect width="480" height="300" rx="22" fill="url(#g)"/>
  <circle cx="395" cy="72" r="46" fill="${accent}" opacity="0.22"/>
  <path d="M0 235 Q120 175 245 220 T480 200 L480 300 L0 300 Z" fill="#0f172a" opacity="0.24"/>
  <rect x="26" y="24" width="128" height="30" rx="15" fill="#ffffff" opacity="0.22"/>
  <text x="90" y="44" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="13" font-weight="700">${badge}</text>
  <text x="30" y="132" fill="#ffffff" font-family="sans-serif" font-size="30" font-weight="800">${title}</text>
  <text x="30" y="168" fill="#e2e8f0" font-family="sans-serif" font-size="16">${subtitle}</text>
  <rect x="28" y="218" width="210" height="50" rx="14" fill="#ffffff" opacity="0.18"/>
  <text x="44" y="249" fill="#ffffff" font-family="sans-serif" font-size="20" font-weight="700">${stat}</text>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

export function computeUnlockedIslands(teamEnergy) {
  const energy = Number(teamEnergy) || 0;
  let count = 1;
  for (let i = 1; i < ISLAND_THRESHOLDS.length; i += 1) {
    if (energy >= ISLAND_THRESHOLDS[i]) {
      count = i + 1;
    }
  }
  return count;
}

export function computeWorkoutEnergy(minutes, reps) {
  const mins = Math.max(0, Number(minutes) || 0);
  const repCount = Math.max(0, Number(reps) || 0);
  return Math.max(15, Math.round(mins * 10 + repCount * 0.5));
}

function validatePhotoDataUrl(photoDataUrl) {
  if (photoDataUrl === undefined || photoDataUrl === null || photoDataUrl === '') {
    return { valid: true, value: null };
  }
  if (typeof photoDataUrl !== 'string') {
    return { valid: false, error: 'photoDataUrl must be a string' };
  }
  const trimmed = photoDataUrl.trim();
  if (!trimmed.startsWith('data:image/')) {
    return { valid: false, error: 'photoDataUrl must start with data:image/' };
  }
  if (Buffer.byteLength(trimmed, 'utf8') > MAX_PHOTO_BYTES) {
    return { valid: false, error: 'photoDataUrl exceeds 450KB limit' };
  }
  return { valid: true, value: trimmed };
}

function ensureRoomMysteries(room) {
  if (!room.mysteries || typeof room.mysteries !== 'object') {
    room.mysteries = { cluesFound: 0, discoveredRelics: [], solvedChapters: [] };
  }
  if (!Number.isFinite(Number(room.mysteries.cluesFound))) {
    room.mysteries.cluesFound = 0;
  }
  if (!Array.isArray(room.mysteries.discoveredRelics)) {
    room.mysteries.discoveredRelics = [];
  }
  if (!Array.isArray(room.mysteries.solvedChapters)) {
    room.mysteries.solvedChapters = [];
  }
  if (!Array.isArray(room.customMysteries)) {
    room.customMysteries = [];
  }
  return room.mysteries;
}

export const AUTO_MYSTERY_INTERVAL_DAYS = 3;

export const AUTO_MYSTERY_POOL = [
  {
    title: '肝膽保衛戰',
    subtitle: '每 3 天自動解鎖 · 黃金養肝時刻',
    answer: '2300',
    riddle: '中醫與醫師一致叮嚀：「膽經與肝經修復的起點，就在晚間十一點整。」請輸入四位數 24 小時制時間。',
    clues: [
      '護肝守則：「晚上 23 時前放下手機躺平，明天才有精神運動。」',
      '星鐘刻度：「23 時 00 分，四個數字就是開啟肝膽守護結界的密碼。」',
    ],
    hint: '提示：晚上十一點整的 24 小時制四位數（HHMM）。',
    story: '柔和的翡翠星光照亮了群島！今晚早點睡，明天醒來你會感謝自己。',
  },
  {
    title: '喝水能量泉',
    subtitle: '每 3 天自動解鎖 · 每日補水目標',
    answer: '2000',
    riddle: '清澈山泉石碑寫著：「成人每日基本飲水量，剛好是兩公升。」請輸入毫升（cc）四位數字。',
    clues: [
      '健康筆記：「1 公升等於 1000 毫升，少喝含糖飲料、多喝白開水。」',
      '泉水刻度：「兩公升換算成毫升，就是 2 後面三個 0。」',
    ],
    hint: '提示：2 公升等於多少毫升（四位數字）？',
    story: '山泉湧出清涼甘甜的水流！每天補充足夠水分，代謝立刻加速。',
  },
  {
    title: '萬步環島道',
    subtitle: '每 3 天自動解鎖 · 日行健走挑戰',
    answer: '8000',
    riddle: '研究指出：「下班多走一站，每天累積八千步就能大幅降低久坐風險。」請輸入四位步數。',
    clues: [
      '健走徽章：「不用硬逼自己破萬，8000 步是最適合上班族天天達標的黃金門檻。」',
      '石磚數字：「8 開頭，後面跟著三個 0。」',
    ],
    hint: '提示：八千步的四位數字。',
    story: '環島步道的燈籠依序亮起！下班多走一站，日積月累就是最棒的護肝習慣。',
  },
  {
    title: '呼吸回血鐘',
    subtitle: '每 3 天自動解鎖 · 減壓助眠節奏',
    answer: '0478',
    riddle: '風鈴刻著經典減壓呼吸口訣：「吸氣 4 秒、憋氣 7 秒、吐氣 8 秒。」請在前面補 0 輸入四位數。',
    clues: [
      '舒壓手冊：「風靡全球的 4-7-8 呼吸法，三輪就能讓心跳慢下來。」',
      '鐘面提示：「四位數格式為 0 + 4 + 7 + 8。」',
    ],
    hint: '提示：0 加上 478。',
    story: '海風吹響回血風鈴！壓力大的時候先深呼吸三次，再回來陪朋友一起動。',
  },
  {
    title: '拒絕宵夜塔',
    subtitle: '每 3 天自動解鎖 · 腸胃休兵線',
    answer: '2100',
    riddle: '高塔守衛宣布：「晚間九點整之後，關閉鹹酥雞與泡麵補給線！」請輸入 24 小時制四位時間。',
    clues: [
      '減脂密語：「睡前 2～3 小時停止進食，晚上 21 時整就是最後防線。」',
      '塔鐘刻紋：「21 時 00 分，合起來四位數字。」',
    ],
    hint: '提示：晚上九點整的 24 小時制（HHMM）。',
    story: '宵夜誘惑煙消雲散！明天早起吃頓豐盛早餐犒賞自己吧。',
  },
  {
    title: '核心平板橋',
    subtitle: '每 3 天自動解鎖 · 穩定核心力',
    answer: '0060',
    riddle: '木橋刻著：「平板支撐撐滿整整一分鐘，核心就穩如磐石。」請輸入秒數（不足四位前補 0）。',
    clues: [
      '教練筆記：「一分鐘等於 60 秒，記得收緊肚子不塌腰！」',
      '橋柱數字：「前面補兩個 0，後面是 60。」',
    ],
    hint: '提示：00 加上 60 秒。',
    story: '核心木橋閃耀金光！每天一分鐘平板支撐，久坐腰痠慢慢說掰掰。',
  },
  {
    title: '護眼遠眺峰',
    subtitle: '每 3 天自動解鎖 · 盯螢幕救星',
    answer: '2020',
    riddle: '眼科醫師的護眼法則：「每看螢幕 20 分鐘，就要看遠方休息 20 秒。」請輸入這兩組數字。',
    clues: [
      '辦公族秘笈：「20-20-20 法則的前兩個數字合起來就是密碼。」',
      '石碑刻字：「兩個 20 連在一起寫。」',
    ],
    hint: '提示：20 加上 20。',
    story: '雲海散開，遠方的天空群島清晰可見！記得偶爾離開螢幕看看遠方。',
  },
  {
    title: '黃金拉筋刻',
    subtitle: '每 3 天自動解鎖 · 伸展不鐵腿',
    answer: '0015',
    riddle: '涼亭石凳寫著：「伸展 15 分鐘也是超棒的運動，重點是天天動！」請輸入四位分鐘數（前補 0）。',
    clues: [
      '小隊原則：「每天花 15 分鐘拉拉筋、鬆鬆肩頸，就能解除卡關！」',
      '數字格式：「兩個 0 加上 15。」',
    ],
    hint: '提示：00 加上 15。',
    story: '暖風拂過肩頸！不需要大汗淋漓，每天願意伸展 15 分鐘就是勝利。',
  },
  {
    title: '護肝密碼',
    subtitle: '每 3 天自動解鎖 · 上班族護肝',
    answer: '1500',
    riddle: '它默默加班不喊累，重量卻是人體器官界的重量級選手。猜猜它有多重？',
    clues: [
      '成人肝臟平均重量約 1.5 公斤',
      '1 公斤 = 1000 公克，換算成公克就是密碼',
    ],
    hint: '把 1.5 公斤換成公克，數字就出來了。',
    story: '你的肝臟約 1500 公克，每天默默處理你吃喝的一切。少熬夜、多喝水，就是給它最好的加班費。',
  },
  {
    title: '暖身密碼',
    subtitle: '每 3 天自動解鎖 · 冬季保暖熱身',
    answer: '1020',
    riddle: '冬天運動前有兩個黃金數字：一個是熱身分鐘數，一個是每個伸展停留的秒數。把它們拼起來！',
    clues: [
      '冬季運動前建議熱身 10 分鐘，讓肌肉先醒來',
      '每個伸展動作建議停留 20 秒，效果最好',
    ],
    hint: '前兩碼是分鐘，後兩碼是秒數。',
    story: '10 分鐘熱身＋每式 20 秒伸展，是冬天不拉傷的黃金組合。身體暖了，運動才安全。',
  },
  {
    title: '尾牙密碼',
    subtitle: '每 3 天自動解鎖 · 尾牙聚餐不爆卡',
    answer: '0600',
    riddle: '尾牙桌上最甜蜜的陷阱，一杯下肚熱量驚人。猜猜這杯全糖珍奶有多少大卡？',
    clues: [
      '一杯 700ml 全糖珍珠奶茶熱量約 600 大卡',
      '密碼是這個熱量數字，前面補一個 0 湊滿四位',
    ],
    hint: '想想你最愛的那杯手搖，熱量大概是三位數（前補 0）。',
    story: '一杯全糖珍奶約 600 大卡，差不多是一餐的熱量。尾牙改無糖或微糖，開心吃也不爆卡。',
  },
  {
    title: '伸展密碼',
    subtitle: '每 3 天自動解鎖 · 新年伸展計畫',
    answer: '0180',
    riddle: '新年伸展計畫：6 個動作，每個停留 30 秒。全部做完要花幾秒？',
    clues: [
      '每個伸展動作停留 30 秒',
      '總共 6 個動作，30 乘以 6 就是總秒數（前補 0）',
    ],
    hint: '做一個簡單的乘法：30 × 6，前面補 0 湊四位。',
    story: '只要 180 秒、三分鐘，就能完成一套全身伸展。新的一年，從每天三分鐘開始。',
  },
  {
    title: '心率密碼',
    subtitle: '每 3 天自動解鎖 · 每日步數與心率',
    answer: '0220',
    riddle: '運動心率有個神奇公式：用一個固定數字減掉你的年齡，就是最大心率。這個固定數字是？',
    clues: [
      '最大心率公式：220 減年齡',
      '密碼就是公式裡的那個固定數字，前面補 0',
    ],
    hint: '220 減年齡，是每個運動人都聽過的公式（前補 0）。',
    story: '最大心率約為 220 減年齡，運動時維持在最大心率的 60–80%，是燃脂又安全的黃金區間。',
  },
  {
    title: '睡眠密碼',
    subtitle: '每 3 天自動解鎖 · 深層睡眠',
    answer: '0090',
    riddle: '睡眠像搭火車，一站一站有節奏。一個完整的睡眠週期是幾分鐘？',
    clues: [
      '一個完整睡眠週期約 90 分鐘，包含淺眠、深眠與做夢期',
      '睡滿 4–5 個週期，起床最有精神（前面補兩個 0）',
    ],
    hint: '一個半小時，換算成分鐘就是答案（前面補兩個 0）。',
    story: '睡眠以 90 分鐘為一個週期，睡 4–5 個週期（6–7.5 小時）並在週期結束時醒來，精神最好。',
  },
];

function getAutoTimedMeta(room, nowMs = Date.now()) {
  const createdMs = Date.parse(room?.createdAt || '') || nowMs;
  const elapsedMs = Math.max(0, nowMs - createdMs);
  const daysSinceCreated = Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
  const autoCount = Math.min(24, Math.floor(daysSinceCreated / AUTO_MYSTERY_INTERVAL_DAYS));
  const nextAutoChapterInDays =
    AUTO_MYSTERY_INTERVAL_DAYS - (daysSinceCreated % AUTO_MYSTERY_INTERVAL_DAYS);
  const autoChapters = [];
  for (let k = 1; k <= autoCount; k += 1) {
    const tpl = AUTO_MYSTERY_POOL[(k - 1) % AUTO_MYSTERY_POOL.length];
    autoChapters.push({
      id: 100 + k,
      title: tpl.title,
      subtitle: `${tpl.subtitle}（第 ${k} 波）`,
      requiredClues: 2 + k * 2,
      answer: tpl.answer,
      riddle: tpl.riddle,
      clues: tpl.clues,
      hint: tpl.hint,
      story: tpl.story,
      isAutoTimed: true,
      autoWave: k,
    });
  }
  return { autoChapters, autoCount, nextAutoChapterInDays };
}

function getAllMysteryChapters(room, nowMs = Date.now()) {
  ensureRoomMysteries(room);
  const { autoChapters } = getAutoTimedMeta(room, nowMs);
  return [...MYSTERY_CHAPTERS, ...autoChapters, ...room.customMysteries];
}

function serializeChapter(ch, cluesFound, solvedChapters) {
  const solved = solvedChapters.includes(ch.id);
  const clues = Array.isArray(ch.clues) ? ch.clues : [];
  const unlockedClues = solved
    ? [...clues]
    : clues.filter((_, idx) => cluesFound >= Math.max(0, ch.requiredClues - clues.length + idx + 1));
  const readyToSolve = !solved && cluesFound >= ch.requiredClues;

  return {
    id: ch.id,
    title: ch.title,
    subtitle: ch.subtitle || '',
    riddle: ch.riddle,
    requiredClues: ch.requiredClues,
    totalClues: clues.length,
    unlockedClues,
    readyToSolve,
    solved,
    isCustom: Boolean(ch.isCustom),
    isAutoTimed: Boolean(ch.isAutoTimed),
    autoWave: ch.autoWave || null,
    createdBy: ch.createdBy || null,
    story: solved ? ch.story : null,
  };
}

function serializeMysteries(room, nowMs = Date.now()) {
  const state = ensureRoomMysteries(room);
  const { autoCount, nextAutoChapterInDays } = getAutoTimedMeta(room, nowMs);
  const allChapters = getAllMysteryChapters(room, nowMs);
  const validIds = new Set(allChapters.map((c) => c.id));
  const cluesFound = Math.max(0, Math.floor(Number(state.cluesFound) || 0));
  const discoveredRelics = [...new Set(state.discoveredRelics.map(String))];
  const solvedChapters = [
    ...new Set(state.solvedChapters.map((n) => Number(n)).filter((n) => validIds.has(n))),
  ].sort((a, b) => a - b);

  const chapters = allChapters.map((ch) => serializeChapter(ch, cluesFound, solvedChapters));
  const firstUnsolved = chapters.find((ch) => !ch.solved);
  const activeChapter = firstUnsolved ? firstUnsolved.id : chapters[chapters.length - 1]?.id || 1;

  return {
    cluesFound,
    discoveredRelics,
    solvedChapters,
    activeChapter,
    allSolved: chapters.length > 0 && solvedChapters.length >= chapters.length,
    autoIntervalDays: AUTO_MYSTERY_INTERVAL_DAYS,
    autoUnlockedCount: autoCount,
    nextAutoChapterInDays,
    chapters,
  };
}

function normalizeWorkout(w) {
  const createdMs = Date.parse(w.createdAt);
  const weekKey = w.weekKey || getIsoWeekKey(Number.isFinite(createdMs) ? new Date(createdMs) : new Date());
  return {
    ...w,
    weekKey,
    photoDataUrl: w.photoDataUrl || null,
    reactions: w.reactions && typeof w.reactions === 'object' ? w.reactions : {},
    comments: Array.isArray(w.comments) ? w.comments : [],
  };
}

function ensureRoomAdmin(room) {
  const members = Array.isArray(room.members) ? room.members : [];
  if (!room.adminMemberId || !members.some((m) => m.id === room.adminMemberId)) {
    const nextAdmin = members[0]?.id || null;
    if (room.adminMemberId !== nextAdmin) {
      room.adminMemberId = nextAdmin;
      return true;
    }
  }
  return false;
}

function toDayKey(ms) {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function updateStreak(prevStreak, lastWorkoutAt, nowMs) {
  const current = Math.max(0, Math.floor(Number(prevStreak) || 0));
  if (!lastWorkoutAt) return 1;
  const lastMs = Date.parse(lastWorkoutAt);
  if (!Number.isFinite(lastMs)) return 1;

  const lastKey = toDayKey(lastMs);
  const nowKey = toDayKey(nowMs);
  if (lastKey === nowKey) {
    return Math.max(1, current);
  }
  const diffMs = nowMs - lastMs;
  if (diffMs > 0 && diffMs <= 48 * 60 * 60 * 1000) {
    return current + 1;
  }
  return 1;
}

function createDemoRoom(nowMs = Date.now()) {
  const hoursAgo = (h) => new Date(nowMs - h * 60 * 60 * 1000).toISOString();

  const members = [
    {
      id: 'mem_ming',
      name: '阿明',
      avatarColor: '#38bdf8',
      avatarStyle: 'runner',
      avatarGear: { back: 'cyber_wings', hand: 'sun_blade', head: 'cyber_visor' },
      weeklyGoalMins: 150,
      streakDays: 5,
      isManualStuck: false,
      stuckReason: '',
      lastWorkoutAt: hoursAgo(6),
      joinedAt: hoursAgo(168),
    },
    {
      id: 'mem_mei',
      name: '小美',
      avatarColor: '#f472b6',
      avatarStyle: 'yogi',
      avatarGear: { back: 'sakura_aura', hand: 'star_staff', head: 'flower_wreath' },
      weeklyGoalMins: 120,
      streakDays: 3,
      isManualStuck: false,
      stuckReason: '',
      lastWorkoutAt: hoursAgo(18),
      joinedAt: hoursAgo(160),
    },
    {
      id: 'mem_hao',
      name: '阿豪',
      avatarColor: '#fb923c',
      avatarStyle: 'cat',
      avatarGear: { back: 'angel_wings', hand: 'lantern', head: 'gold_crown' },
      weeklyGoalMins: 120,
      streakDays: 0,
      isManualStuck: true,
      stuckReason: '連休三天斷鏈，今天提不起勁',
      lastWorkoutAt: hoursAgo(96),
      joinedAt: hoursAgo(155),
    },
  ];

  const runPhoto = makeSvgProofCard({
    badge: '📸 實拍運動打卡',
    title: '晨間河濱慢跑',
    subtitle: '阿明 · 06:00 破曉起跑完成！',
    stat: '🏃 25 分鐘 · +275 能量',
    bgStart: '#0284c7',
    bgEnd: '#1e3a8a',
    accent: '#fde047',
  });

  const yogaPhoto = makeSvgProofCard({
    badge: '📸 實拍運動打卡',
    title: '下班舒壓瑜珈',
    subtitle: '小美 · 放鬆肩頸與核心伸展',
    stat: '🧘 30 分鐘 · +325 能量',
    bgStart: '#db2777',
    bgEnd: '#581c87',
    accent: '#f9a8d4',
  });

  const workouts = [
    {
      id: 'wk_demo_1',
      memberId: 'mem_ming',
      memberName: '阿明',
      exercise: '跑步',
      minutes: 25,
      reps: 0,
      mode: 'timer',
      note: '河濱慢跑，風很舒服！',
      photoDataUrl: runPhoto,
      reactions: { '🔥': ['mem_mei'] },
      comments: [
        {
          id: 'cmt_demo_1',
          memberId: 'mem_mei',
          memberName: '小美',
          text: '早上六點起跑太自律了！',
          createdAt: hoursAgo(5),
        },
      ],
      energyGained: 275,
      cluesGained: 2,
      createdAt: hoursAgo(6),
    },
    {
      id: 'wk_demo_2',
      memberId: 'mem_mei',
      memberName: '小美',
      exercise: '瑜珈',
      minutes: 30,
      reps: 0,
      mode: 'quick',
      note: '下班伸展放鬆肩頸',
      photoDataUrl: yogaPhoto,
      reactions: { '💪': ['mem_ming'] },
      comments: [],
      energyGained: 325,
      cluesGained: 2,
      createdAt: hoursAgo(18),
    },
    {
      id: 'wk_demo_3',
      memberId: 'mem_ming',
      memberName: '阿明',
      exercise: '深蹲',
      minutes: 15,
      reps: 40,
      mode: 'camera',
      note: '鏡頭自動計數 40 下達成',
      photoDataUrl: null,
      reactions: {},
      comments: [],
      energyGained: 170,
      cluesGained: 1,
      createdAt: hoursAgo(30),
    },
    {
      id: 'wk_demo_4',
      memberId: 'mem_mei',
      memberName: '小美',
      exercise: '健走',
      minutes: 25,
      reps: 0,
      mode: 'quick',
      note: '晚飯後散步 25 分鐘',
      photoDataUrl: null,
      reactions: {},
      comments: [],
      energyGained: 250,
      cluesGained: 1,
      createdAt: hoursAgo(44),
    },
    {
      id: 'wk_demo_5',
      memberId: 'mem_hao',
      memberName: '阿豪',
      exercise: '伸展',
      minutes: 15,
      reps: 0,
      mode: 'quick',
      note: '上次小動一下，希望這週能重新啟動',
      photoDataUrl: null,
      reactions: {},
      comments: [],
      energyGained: 150,
      cluesGained: 1,
      createdAt: hoursAgo(96),
    },
  ];

  const cheers = [
    {
      id: 'ch_demo_1',
      fromMemberId: 'mem_ming',
      fromMemberName: '阿明',
      toMemberId: 'mem_hao',
      toMemberName: '阿豪',
      emoji: '💪',
      message: '阿豪先做 5 分鐘伸展就算達標，我們等你！',
      energyBoost: CHEER_ENERGY_BOOST,
      createdAt: hoursAgo(3),
    },
    {
      id: 'ch_demo_2',
      fromMemberId: 'mem_mei',
      fromMemberName: '小美',
      toMemberId: 'mem_ming',
      toMemberName: '阿明',
      emoji: '🔥',
      message: '五連勝太強了，大家一起衝第三座浮空島！',
      energyBoost: CHEER_ENERGY_BOOST,
      createdAt: hoursAgo(5),
    },
  ];

  const messages = [
    {
      id: 'msg_demo_1',
      memberId: 'mem_ming',
      memberName: '阿明',
      avatarColor: '#38bdf8',
      avatarStyle: 'runner',
      text: '大家早安！剛剛晨跑 25 分鐘，本週魔王快被打掉一半血啦！',
      replyToMemberId: null,
      replyToName: null,
      createdAt: hoursAgo(5),
    },
    {
      id: 'msg_demo_2',
      memberId: 'mem_mei',
      memberName: '小美',
      avatarColor: '#f472b6',
      avatarStyle: 'yogi',
      text: '阿豪別給自己壓力，今晚跟我一起伸展 10 分鐘就算過關！',
      replyToMemberId: 'mem_hao',
      replyToName: '阿豪',
      createdAt: hoursAgo(3),
    },
    {
      id: 'msg_demo_3',
      memberId: 'mem_hao',
      memberName: '阿豪',
      avatarColor: '#fb923c',
      avatarStyle: 'cat',
      text: '收到！下班先去換運動服，今天一定重新開張💪',
      replyToMemberId: 'mem_mei',
      replyToName: '小美',
      createdAt: hoursAgo(1),
    },
  ];

  return {
    code: DEFAULT_DEMO_CODE,
    name: '天際健身小隊',
    adminMemberId: 'mem_ming',
    islandTheme: 'emerald',
    createdAt: hoursAgo(168),
    updatedAt: hoursAgo(1),
    teamEnergy: 220,
    ultimateGauge: 80,
    mysteries: {
      cluesFound: 2,
      discoveredRelics: [],
      solvedChapters: [],
    },
    customMysteries: [],
    builtFacilities: ['campfire'],
    claimedDailyQuests: {},
    dailyHabits: {},
    hotspringRestByDate: {},
    dailyFortune: null,
    bottles: [
      {
        id: 'btl_demo_1',
        authorMemberId: 'mem_mei',
        authorName: '神秘島民',
        isAnonymous: true,
        message: '撿到的人今天喝一杯溫開水＋伸展 3 分鐘，一起救肝！💪',
        createdAt: hoursAgo(2),
        openedByMemberId: null,
        openedByName: null,
        openedAt: null,
      },
    ],
    pet: {
      name: '小肝守護狐',
      xp: 180,
      lastFedAt: hoursAgo(6),
      pettedByDate: {},
    },
    weeklyBoss: createSeededDemoBoss(nowMs),
    bossHistory: [],
    members,
    workouts,
    cheers,
    messages,
  };
}

export const WEEKLY_AWARD_DEFS = [
  { id: 'mvp_slayer', icon: '⚔️', title: '本週屠魔王', subtitle: '魔王總傷害第一名', quote: '魔王看到你都先寫遺書，傷害高到系統想幫你降難度' },
  { id: 'iron_liver', icon: '🦾', title: '鐵肝本肝', subtitle: '本週運動分鐘最高', quote: '肝臟強度堪比不鏽鋼，醫生看了都想跟你請教保養祕訣' },
  { id: 'streak_hero', icon: '🔥', title: '連勝不滅者', subtitle: '連勝天數全隊最高', quote: '一天都沒斷過，連颱風天都準時上島報到打卡' },
  { id: 'cheer_angel', icon: '💌', title: '打氣小天使', subtitle: '送出最多同伴鼓勵', quote: '你的加油聲比咖啡還提神，全隊靠你續命一整週' },
  { id: 'photo_star', icon: '📸', title: '打卡照天王', subtitle: '上傳最多運動打卡照', quote: '相簿全是汗水與笑容，攝影師都要跟你學取景角度' },
  { id: 'water_king', icon: '💧', title: '水牛本牛', subtitle: '今日喝水杯數最多', quote: '喝水喝到水桶都自卑，腎臟開心到想幫你頒獎' },
  { id: 'early_bird', icon: '🌙', title: '早睡護肝俠', subtitle: '十一點前準時早睡', quote: '全隊最早躺平的人，肝臟感動到想幫你蓋被子' },
];

function computeWeeklyAwards(memberStats, weeklyBoss, todayHabits) {
  if (!Array.isArray(memberStats) || memberStats.length === 0) return [];
  const damageById = {};
  for (const row of weeklyBoss?.damageByMember || []) {
    if (row?.memberId) damageById[row.memberId] = Number(row.damage) || 0;
  }

  const metricRules = {
    mvp_slayer: {
      score: (m) => damageById[m.id] || 0,
      min: 1,
      format: (v) => `${v} 傷害`,
    },
    iron_liver: {
      score: (m) => Number(m.weeklyMinutes) || 0,
      min: 1,
      format: (v) => `${v} 分鐘`,
    },
    streak_hero: {
      score: (m) => Number(m.streakDays) || 0,
      min: 2,
      format: (v) => `連勝 ${v} 天`,
    },
    cheer_angel: {
      score: (m) => Number(m.cheersSent) || 0,
      min: 1,
      format: (v) => `打氣 ${v} 次`,
    },
    photo_star: {
      score: (m) => Number(m.photoWorkoutCount) || 0,
      min: 1,
      format: (v) => `打卡照 ${v} 張`,
    },
    water_king: {
      score: (m) => Number(todayHabits?.waterByMember?.[m.id]) || 0,
      min: 1,
      format: (v) => `喝水 ${v} 杯`,
    },
    early_bird: {
      score: (m) => (todayHabits?.sleepByMember?.[m.id] ? 1 + (Number(m.streakDays) || 0) : 0),
      min: 1,
      format: () => '23:00 前早睡',
    },
  };

  const awards = [];
  for (const def of WEEKLY_AWARD_DEFS) {
    const rule = metricRules[def.id];
    if (!rule) continue;
    let bestMember = null;
    let bestScore = rule.min - 1;
    for (const m of memberStats) {
      const s = rule.score(m);
      if (s > bestScore || (s === bestScore && bestMember && (m.weeklyMinutes || 0) > (bestMember.weeklyMinutes || 0))) {
        bestScore = s;
        bestMember = m;
      }
    }
    if (!bestMember || bestScore < rule.min) continue;
    awards.push({
      id: def.id,
      icon: def.icon,
      title: def.title,
      subtitle: def.subtitle,
      quote: def.quote,
      winnerId: bestMember.id,
      winnerName: bestMember.name,
      winnerColor: bestMember.avatarColor || '#38bdf8',
      metricText: rule.format(bestScore),
    });
  }
  return awards;
}

function serializeRoom(room, nowMs = Date.now(), { inlinePhotos = true } = {}) {
  ensureRoomAdmin(room);
  const workouts = Array.isArray(room.workouts) ? room.workouts.map(normalizeWorkout) : [];
  const cheers = Array.isArray(room.cheers) ? room.cheers : [];
  const currentWeekKey = getIsoWeekKey(new Date(nowMs));
  const weekSet = new Set([currentWeekKey]);
  for (const w of workouts) {
    if (w.weekKey) weekSet.add(w.weekKey);
  }
  const availableWeeks = [...weekSet].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));

  const teamEnergy = Math.max(0, Math.round(Number(room.teamEnergy) || 0));
  const unlockedIslands = computeUnlockedIslands(teamEnergy);
  const nextIslandEnergy =
    unlockedIslands < ISLAND_THRESHOLDS.length ? ISLAND_THRESHOLDS[unlockedIslands] : null;
  const weeklyBoss = serializeWeeklyBoss(room, nowMs);
  const mvpMemberId =
    weeklyBoss.damageByMember[0] && weeklyBoss.damageByMember[0].damage > 0
      ? weeklyBoss.damageByMember[0].memberId
      : null;

  const builtSet = new Set(Array.isArray(room.builtFacilities) ? room.builtFacilities.map(String) : []);
  const builtIds = ISLAND_FACILITIES.filter((f) => builtSet.has(f.id)).map((f) => f.id);
  const facilities = {
    builtIds,
    items: ISLAND_FACILITIES.map((f) => {
      const built = builtSet.has(f.id);
      return {
        ...f,
        built,
        canBuild: !built && teamEnergy >= f.unlockEnergy,
      };
    }),
  };

  const todayHabits = serializeTodayHabits(room, nowMs);
  const memberAwardStats = [];
  const members = (room.members || []).map((m) => {
    const memberWorkouts = workouts.filter((w) => w.memberId === m.id);
    const weeklyMinutes = memberWorkouts.reduce((sum, w) => {
      const ts = Date.parse(w.createdAt);
      if (Number.isFinite(ts) && nowMs - ts <= SEVEN_DAYS_MS) {
        return sum + (Number(w.minutes) || 0);
      }
      return sum;
    }, 0);
    const photoWorkoutCount = memberWorkouts.filter((w) => Boolean(w.photoDataUrl)).length;
    const cheersSent = cheers.filter((c) => c.fromMemberId === m.id).length;

    const lastWorkout = memberWorkouts[0] || null;
    const lastWorkoutAt = m.lastWorkoutAt || (lastWorkout ? lastWorkout.createdAt : null);
    const lastWorkoutMs = lastWorkoutAt ? Date.parse(lastWorkoutAt) : NaN;
    const joinedMs = m.joinedAt ? Date.parse(m.joinedAt) : nowMs;

    const inactiveOver72h = Number.isFinite(lastWorkoutMs)
      ? nowMs - lastWorkoutMs > AUTO_STUCK_MS
      : nowMs - joinedMs > AUTO_STUCK_MS;

    const isManualStuck = Boolean(m.isManualStuck);
    const autoStuck = Boolean(
      isManualStuck || (inactiveOver72h && weeklyMinutes < (Number(m.weeklyGoalMins) || 120))
    );
    const stuckReason = (m.stuckReason || '').trim();
    const stuckNote = stuckReason || (autoStuck ? '超過 3 天未運動，需要同伴拉一把！' : '');

    let lastWorkoutSummary = null;
    if (lastWorkout) {
      const parts = [lastWorkout.exercise || '運動'];
      if (lastWorkout.minutes > 0) parts.push(`${lastWorkout.minutes} 分鐘`);
      if (lastWorkout.reps > 0) parts.push(`${lastWorkout.reps} 下`);
      lastWorkoutSummary = parts.join(' ');
    }

    const isAdmin = Boolean(room.adminMemberId && m.id === room.adminMemberId);
    const streakDays = Number(m.streakDays) || 0;
    const badges = [];
    if (isAdmin) badges.push({ id: 'captain', icon: '👑', label: '護肝隊長' });
    if (streakDays >= 3) badges.push({ id: 'streak', icon: '🔥', label: '連勝不滅' });
    if (photoWorkoutCount >= 2) badges.push({ id: 'photographer', icon: '📸', label: '拍照魔人' });
    if (cheersSent >= 2) badges.push({ id: 'rescuer', icon: '❤️', label: '最佳救援王' });
    if (weeklyMinutes >= 60) badges.push({ id: 'grit', icon: '💪', label: '毅力達人' });
    if (mvpMemberId && m.id === mvpMemberId) badges.push({ id: 'mvp', icon: '⚔️', label: '討伐輸出王' });

    const { isOnline, livePos } = getMemberPresence(room.code, m.id, nowMs);
    const unlockedLegendaryGear = computeMemberUnlockedLegendaryGear(room, m, nowMs);

    memberAwardStats.push({
      id: m.id,
      name: m.name,
      avatarColor: m.avatarColor || '#38bdf8',
      weeklyMinutes,
      streakDays,
      photoWorkoutCount,
      cheersSent,
    });

    return {
      id: m.id,
      name: m.name,
      isAdmin,
      hasPin: Boolean(m.pinHash),
      isOnline,
      livePos,
      badges,
      unlockedLegendaryGear,
      hasStreakShield: Boolean(m.hasStreakShield),
      avatarColor: m.avatarColor || '#38bdf8',
      avatarStyle: sanitizeAvatarStyle(m.avatarStyle),
      avatarGear: sanitizeAvatarGear(m.avatarGear),
      weeklyGoalMins: Number(m.weeklyGoalMins) || 120,
      weeklyMinutes,
      streakDays,
      lastWorkoutAt,
      lastWorkoutSummary,
      isManualStuck,
      autoStuck,
      isStuck: autoStuck,
      stuckReason,
      stuckNote,
      joinedAt: m.joinedAt || room.createdAt,
    };
  });

  const stuckCount = members.filter((m) => m.autoStuck).length;

  const messages = Array.isArray(room.messages)
    ? room.messages.slice(-60).map((msg) => ({
        ...msg,
        avatarStyle: sanitizeAvatarStyle(msg.avatarStyle),
      }))
    : [];

  const todayKey = getTaipeiDateKey(new Date(nowMs));
  const dailyFortune =
    room.dailyFortune && room.dailyFortune.dateKey === todayKey ? room.dailyFortune : null;
  const bottles = Array.isArray(room.bottles) ? room.bottles.slice(0, 12) : [];
  const unopenedBottleCount = bottles.filter((b) => !b.openedAt).length;
  const toPhotoUrl = (wid) =>
    `/api/rooms/${encodeURIComponent(room.code)}/workouts/${encodeURIComponent(wid)}/photo`;
  const featuredRaw = computeFeaturedPhoto(workouts);
  const featuredPhoto =
    !inlinePhotos && featuredRaw && featuredRaw.photoDataUrl
      ? { ...featuredRaw, photoDataUrl: toPhotoUrl(featuredRaw.workoutId) }
      : featuredRaw;
  const outWorkouts = inlinePhotos
    ? workouts
    : workouts.map((w) => (w.photoDataUrl ? { ...w, photoDataUrl: toPhotoUrl(w.id) } : w));

  return {
    code: room.code,
    name: room.name,
    adminMemberId: room.adminMemberId || null,
    sessionEpoch: Number(room.sessionEpoch) || 0,
    islandTheme: sanitizeIslandTheme(room.islandTheme),
    createdAt: room.createdAt,
    updatedAt: room.updatedAt || room.createdAt,
    teamEnergy,
    ultimateGauge: Math.min(100, Math.max(0, Math.round(Number(room.ultimateGauge) || 0))),
    unlockedIslands,
    islandThresholds: [...ISLAND_THRESHOLDS],
    nextIslandEnergy,
    stuckCount,
    availableWeeks,
    facilities,
    legendaryGearDefs: LEGENDARY_GEAR_RULES,
    classPassives: CLASS_PASSIVES,
    featuredPhoto,
    todayHabits,
    weeklyAwards: computeWeeklyAwards(memberAwardStats, weeklyBoss, todayHabits),
    holidayAdvent: serializeHolidayAdvent(room, nowMs),
    newYearWishes: Array.isArray(room.newYearWishes) ? room.newYearWishes.slice(0, 30) : [],
    bottles,
    unopenedBottleCount,
    dailyQuests: serializeDailyQuests(room, workouts, cheers, nowMs),
    guardianPet: serializeGuardianPet(room, nowMs),
    dailyFortune,
    weeklyBoss,
    mysteries: serializeMysteries(room),
    members,
    workouts: outWorkouts,
    cheers,
    messages,
  };
}

class SupabaseAdapter {
  constructor(url, serviceRoleKey) {
    this.baseUrl = String(url || '').replace(/\/+$/, '');
    this.key = String(serviceRoleKey || '');
    this.table = 'skycrest_rooms';
  }

  headers(extra = {}) {
    return {
      apikey: this.key,
      Authorization: `Bearer ${this.key}`,
      'Content-Type': 'application/json',
      ...extra,
    };
  }

  async loadAllRooms() {
    const res = await fetch(`${this.baseUrl}/rest/v1/${this.table}?select=code,data`, {
      method: 'GET',
      headers: this.headers(),
    });
    if (!res.ok) {
      throw new Error(`Supabase load failed (${res.status})`);
    }
    const rows = await res.json();
    const rooms = {};
    if (Array.isArray(rows)) {
      for (const row of rows) {
        if (row && row.code && row.data && typeof row.data === 'object') {
          rooms[String(row.code).toUpperCase()] = row.data;
        }
      }
    }
    return rooms;
  }

  async upsertRoom(room) {
    const res = await fetch(`${this.baseUrl}/rest/v1/${this.table}?on_conflict=code`, {
      method: 'POST',
      headers: this.headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({
        code: room.code,
        data: room,
        updated_at: room.updatedAt || new Date().toISOString(),
      }),
    });
    if (!res.ok) {
      throw new Error(`Supabase upsert failed (${res.status})`);
    }
  }
}

class RoomStore {
  constructor({ dataFile, supabaseUrl, supabaseKey }) {
    this.dataFile = dataFile;
    this.supabase =
      supabaseUrl && supabaseKey ? new SupabaseAdapter(supabaseUrl, supabaseKey) : null;
    this.data = { rooms: {} };
    this.loadDisk();
    this.readyPromise = this.supabase ? this.hydrateFromSupabase() : Promise.resolve();
  }

  async ready() {
    await this.readyPromise;
  }

  async hydrateFromSupabase() {
    try {
      const remoteRooms = await this.supabase.loadAllRooms();
      this.data.rooms = { ...this.data.rooms, ...remoteRooms };
      if (!this.data.rooms[DEFAULT_DEMO_CODE]) {
        this.data.rooms[DEFAULT_DEMO_CODE] = createDemoRoom();
        await this.supabase.upsertRoom(this.data.rooms[DEFAULT_DEMO_CODE]);
      }
      this.saveDisk();
    } catch (err) {
      console.warn('[Skycrest] Supabase sync unavailable, using local disk store:', err.message);
    }
  }

  loadDisk() {
    const dir = path.dirname(this.dataFile);
    fs.mkdirSync(dir, { recursive: true });

    let loaded = false;
    if (fs.existsSync(this.dataFile)) {
      try {
        const raw = fs.readFileSync(this.dataFile, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && parsed.rooms && typeof parsed.rooms === 'object') {
          this.data = parsed;
          loaded = true;
        }
      } catch {
        // Corrupt file; re-seed cleanly
      }
    }

    if (!this.data.rooms[DEFAULT_DEMO_CODE]) {
      this.data.rooms[DEFAULT_DEMO_CODE] = createDemoRoom();
      this.saveDisk();
    } else {
      const demo = this.data.rooms[DEFAULT_DEMO_CODE];
      let migrated = false;
      if (!demo.mysteries) {
        demo.mysteries = { cluesFound: 2, discoveredRelics: [], solvedChapters: [] };
        migrated = true;
      }
      if (!Array.isArray(demo.customMysteries)) {
        demo.customMysteries = [];
        migrated = true;
      }
      if (!demo.weeklyBoss) {
        demo.weeklyBoss = createSeededDemoBoss();
        migrated = true;
      }
      if (!Array.isArray(demo.bossHistory)) {
        demo.bossHistory = [];
        migrated = true;
      }
      if (ensureRoomAdmin(demo)) {
        migrated = true;
      }
      const seeded = createDemoRoom();
      if (!Array.isArray(demo.messages)) {
        demo.messages = seeded.messages;
        migrated = true;
      }
      if (!Array.isArray(demo.builtFacilities)) {
        demo.builtFacilities = ['campfire'];
        migrated = true;
      }
      if (!demo.pet) {
        demo.pet = seeded.pet;
        migrated = true;
      }
      if (!demo.claimedDailyQuests) {
        demo.claimedDailyQuests = {};
        migrated = true;
      }
      if (!demo.hotspringRestByDate) {
        demo.hotspringRestByDate = {};
        migrated = true;
      }
      if (!demo.dailyHabits) {
        demo.dailyHabits = {};
        migrated = true;
      }
      if (!Array.isArray(demo.bottles)) {
        demo.bottles = seeded.bottles;
        migrated = true;
      }
      if (!Number.isFinite(Number(demo.ultimateGauge))) {
        demo.ultimateGauge = 80;
        migrated = true;
      }
      for (const seededMem of seeded.members) {
        const existingMem = (demo.members || []).find((m) => m.id === seededMem.id);
        if (existingMem && !existingMem.avatarStyle) {
          existingMem.avatarStyle = seededMem.avatarStyle;
          migrated = true;
        }
        if (existingMem && !existingMem.avatarGear) {
          existingMem.avatarGear = sanitizeAvatarGear(seededMem.avatarGear);
          migrated = true;
        }
      }
      for (const seededWk of seeded.workouts) {
        if (!seededWk.photoDataUrl) continue;
        const existingWk = (demo.workouts || []).find((w) => w.id === seededWk.id);
        if (existingWk && !existingWk.photoDataUrl) {
          existingWk.photoDataUrl = seededWk.photoDataUrl;
          migrated = true;
        }
      }
      if (migrated || !loaded) {
        this.saveDisk();
      }
    }
  }

  saveDisk() {
    const dir = path.dirname(this.dataFile);
    fs.mkdirSync(dir, { recursive: true });
    const tmpFile = `${this.dataFile}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmpFile, this.dataFile);
  }

  persistRoom(room) {
    this.saveDisk();
    if (this.supabase && room) {
      this.supabase.upsertRoom(room).catch((err) => {
        console.warn('[Skycrest] Supabase upsert error:', err.message);
      });
    }
  }

  getRoom(code) {
    const normalized = String(code || '').trim().toUpperCase();
    const room = this.data.rooms[normalized] || null;
    if (room && ensureWeeklyBoss(room)) {
      this.persistRoom(room);
    }
    return room;
  }

  createRoom({ roomName, memberName, avatarColor, avatarStyle, avatarGear, islandTheme, weeklyGoalMins }) {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const existing = new Set(Object.keys(this.data.rooms));
    const code = generateRoomCode(existing);

    const member = {
      id: randomId('mem'),
      name: String(memberName || '隊長').trim().slice(0, 24) || '隊長',
      avatarColor: String(avatarColor || '#38bdf8').trim() || '#38bdf8',
      avatarStyle: sanitizeAvatarStyle(avatarStyle),
      avatarGear: sanitizeAvatarGear(avatarGear),
      weeklyGoalMins: clampNumber(weeklyGoalMins, 10, 2000, 120),
      streakDays: 0,
      isManualStuck: false,
      stuckReason: '',
      lastWorkoutAt: null,
      joinedAt: nowIso,
    };

    const room = {
      code,
      name: String(roomName || '天際健身小隊').trim().slice(0, 40) || '天際健身小隊',
      adminMemberId: member.id,
      islandTheme: sanitizeIslandTheme(islandTheme),
      createdAt: nowIso,
      updatedAt: nowIso,
      teamEnergy: 0,
      ultimateGauge: 0,
      mysteries: { cluesFound: 0, discoveredRelics: [], solvedChapters: [] },
      customMysteries: [],
      builtFacilities: [],
      claimedDailyQuests: {},
      dailyHabits: {},
      hotspringRestByDate: {},
      dailyFortune: null,
      bottles: [],
      pet: {
        name: '小肝守護狐',
        xp: 0,
        lastFedAt: nowIso,
        pettedByDate: {},
      },
      weeklyBoss: createFreshWeeklyBoss(getIsoWeekKey(new Date(nowMs)), 1),
      bossHistory: [],
      members: [member],
      workouts: [],
      cheers: [],
      messages: [],
    };

    this.data.rooms[code] = room;
    this.persistRoom(room);

    const serialized = serializeRoom(room, nowMs);
    const serializedMember = serialized.members.find((m) => m.id === member.id);
    return { room: serialized, member: serializedMember };
  }

  joinRoom(code, { memberId, memberName, avatarColor, avatarStyle, avatarGear, weeklyGoalMins, pin }) {
    const room = this.getRoom(code);
    if (!room) return null;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const cleanName = String(memberName || '').trim().slice(0, 24);
    const cleanPin = String(pin || '').trim();
    const validPin = /^\d{4}$/.test(cleanPin) ? cleanPin : '';
    let member = null;

    if (memberId) {
      member = room.members.find((m) => m.id === memberId) || null;
    }
    if (!member && cleanName) {
      member = room.members.find((m) => m.name.toLowerCase() === cleanName.toLowerCase()) || null;
    }

    if (member) {
      if (cleanName) member.name = cleanName;
      if (avatarColor) member.avatarColor = String(avatarColor).trim();
      if (avatarStyle !== undefined) member.avatarStyle = sanitizeAvatarStyle(avatarStyle);
      if (avatarGear !== undefined) member.avatarGear = sanitizeAvatarGear(avatarGear, member.avatarGear);
      if (weeklyGoalMins !== undefined) {
        member.weeklyGoalMins = clampNumber(weeklyGoalMins, 10, 2000, member.weeklyGoalMins);
      }
      if (validPin && !member.pinHash) {
        member.pinHash = crypto
          .createHash('sha256')
          .update(`${room.code}:${member.id}:${validPin}`)
          .digest('hex');
      }
    } else {
      const newId = randomId('mem');
      member = {
        id: newId,
        name: cleanName || `旅人${room.members.length + 1}`,
        avatarColor: String(avatarColor || '#34d399').trim() || '#34d399',
        avatarStyle: sanitizeAvatarStyle(avatarStyle),
        avatarGear: sanitizeAvatarGear(avatarGear),
        weeklyGoalMins: clampNumber(weeklyGoalMins, 10, 2000, 120),
        streakDays: 0,
        isManualStuck: false,
        stuckReason: '',
        lastWorkoutAt: null,
        joinedAt: nowIso,
        pinHash: validPin
          ? crypto.createHash('sha256').update(`${room.code}:${newId}:${validPin}`).digest('hex')
          : null,
      };
      room.members.push(member);
    }

    ensureWeeklyBoss(room, nowMs);
    room.updatedAt = nowIso;
    this.persistRoom(room);

    const serialized = serializeRoom(room, nowMs);
    const serializedMember = serialized.members.find((m) => m.id === member.id);
    return { room: serialized, member: serializedMember };
  }

  loginMember(code, { memberId, pin } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };
    const member = (room.members || []).find((m) => m.id === String(memberId || '').trim());
    if (!member) return { error: '找不到此成員帳號', status: 404 };

    const cleanPin = String(pin || '').trim();
    if (!/^\d{4}$/.test(cleanPin)) {
      return { error: '請輸入 4 位數字專屬密碼（例如 1234）', status: 400 };
    }

    const expectedHash = crypto
      .createHash('sha256')
      .update(`${room.code}:${member.id}:${cleanPin}`)
      .digest('hex');

    let newlySetPin = false;
    if (!member.pinHash) {
      member.pinHash = expectedHash;
      newlySetPin = true;
      room.updatedAt = new Date().toISOString();
      this.persistRoom(room);
    } else if (member.pinHash !== expectedHash) {
      return { error: '4 位數密碼不正確！請確認是否選到別人的帳號', status: 401 };
    }

    const serialized = serializeRoom(room);
    const serializedMember = serialized.members.find((m) => m.id === member.id);
    return { ok: true, newlySetPin, member: serializedMember, room: serialized };
  }

  resetMemberPin(code, memberId, { requesterId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };
    ensureRoomAdmin(room);
    if (!requesterId || String(requesterId).trim() !== room.adminMemberId) {
      return { error: '只有房間管理員可以重設成員密碼', status: 403 };
    }
    const member = (room.members || []).find((m) => m.id === String(memberId || '').trim());
    if (!member) return { error: 'Member not found', status: 404 };
    member.pinHash = null;
    room.updatedAt = new Date().toISOString();
    this.persistRoom(room);
    return { ok: true, memberId: member.id, memberName: member.name, room: serializeRoom(room) };
  }

  logWorkout(code, { memberId, exercise, minutes, reps, mode, note, photoDataUrl, clearStuck = true }) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const member = room.members.find((m) => m.id === memberId);
    if (!member) return { error: 'Member not found', status: 404 };

    const photoCheck = validatePhotoDataUrl(photoDataUrl);
    if (!photoCheck.valid) {
      return { error: photoCheck.error, status: 400 };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const safeMinutes = clampNumber(minutes, 0, 600, 0);
    const safeReps = Math.round(clampNumber(reps, 0, 10000, 0));
    const safeMode = ['quick', 'timer', 'camera'].includes(mode) ? mode : 'quick';
    const safeExercise = String(exercise || '自由運動').trim().slice(0, 32) || '自由運動';
    const safeNote = String(note || '').trim().slice(0, 140);

    const hasPhoto = Boolean(photoCheck.value);
    const photoBonus = hasPhoto ? PHOTO_ENERGY_BONUS : 0;
    const cluesGained = hasPhoto ? 2 : 1;
    const baseEnergy = computeWorkoutEnergy(safeMinutes, safeReps);
    const todayKey = getTaipeiDateKey(new Date(nowMs));
    const isLucky2x = Boolean(
      room.dailyFortune &&
        room.dailyFortune.dateKey === todayKey &&
        safeExercise === room.dailyFortune.exercise
    );
    const luckyBonus = isLucky2x ? baseEnergy : 0;

    // Class passive skill bonus
    const memberStyle = sanitizeAvatarStyle(member.avatarStyle);
    const passive = CLASS_PASSIVES[memberStyle];
    let classBonusEnergy = 0;
    if (passive && passive.energyMult && Array.isArray(passive.exercises) && passive.exercises.includes(safeExercise)) {
      classBonusEnergy += Math.round(baseEnergy * passive.energyMult);
    }
    if (passive && passive.photoBonusExtra && hasPhoto) {
      classBonusEnergy += passive.photoBonusExtra;
    }

    const energyGained = baseEnergy + luckyBonus + photoBonus + classBonusEnergy;

    let classBonusPetXp = 0;
    if (passive && passive.petXpMult && Array.isArray(passive.exercises) && passive.exercises.includes(safeExercise)) {
      classBonusPetXp = Math.round(energyGained * (passive.petXpMult - 1));
    }
    const classBonus =
      classBonusEnergy > 0 || classBonusPetXp > 0
        ? { skillName: passive.name, bonusEnergy: classBonusEnergy, bonusPetXp: classBonusPetXp }
        : null;

    const prevUnlocked = computeUnlockedIslands(room.teamEnergy);
    room.teamEnergy = (Number(room.teamEnergy) || 0) + energyGained;
    addUltimateGauge(room, hasPhoto ? 30 : 20);

    const pet = ensureRoomPet(room, nowMs);
    pet.xp = (Number(pet.xp) || 0) + energyGained + classBonusPetXp;
    pet.lastFedAt = nowIso;

    const mysteries = ensureRoomMysteries(room);
    mysteries.cluesFound += cluesGained;

    // 1. Check Hidden Boss Weakness (1.5x Armor Break)
    ensureWeeklyBoss(room, nowMs);
    const bossDef = WEEKLY_BOSSES.find((b) => b.id === room.weeklyBoss.id) || WEEKLY_BOSSES[0];
    const isWeaknessHit = Boolean(bossDef && safeExercise === bossDef.weaknessExercise);
    const weaknessBonus = isWeaknessHit ? Math.round(energyGained * 0.5) : 0;
    let newlyDiscoveredWeakness = false;
    if (isWeaknessHit && !room.weeklyBoss.weaknessDiscovered) {
      room.weeklyBoss.weaknessDiscovered = true;
      room.weeklyBoss.weaknessDiscoveredBy = member.name;
      newlyDiscoveredWeakness = true;
    }

    const hitLabelParts = [safeExercise];
    if (safeMinutes > 0) hitLabelParts.push(`${safeMinutes} 分鐘`);
    if (safeReps > 0) hitLabelParts.push(`${safeReps} 下`);
    if (isWeaknessHit) hitLabelParts.push('💥弱點破防');

    const baseHit = applyBossDamage(
      room,
      {
        memberId: member.id,
        memberName: member.name,
        amount: energyGained + weaknessBonus,
        source: hasPhoto ? 'photo_workout' : 'workout',
        isCrit: hasPhoto || isWeaknessHit,
        label: hitLabelParts.join(' '),
      },
      nowMs
    );

    // 2. Check 30-Minute Dual Sync Combo (⚡ 跨空羈絆合擊)
    const SYNC_COMBO_WINDOW_MS = 30 * 60 * 1000;
    if (!room.recentCombos || typeof room.recentCombos !== 'object') {
      room.recentCombos = {};
    }
    let syncCombo = null;
    let comboHit = null;
    const partnerWorkout = (room.workouts || []).find((w) => {
      if (!w || !w.memberId || w.memberId === member.id) return false;
      const ts = Date.parse(w.createdAt);
      if (!Number.isFinite(ts) || nowMs - ts > SYNC_COMBO_WINDOW_MS || nowMs - ts < 0) return false;
      const pairKey = [member.id, w.memberId].sort().join(':');
      const lastComboMs = Number(room.recentCombos[pairKey]) || 0;
      return nowMs - lastComboMs > SYNC_COMBO_WINDOW_MS;
    });

    if (partnerWorkout) {
      const partnerId = partnerWorkout.memberId;
      const partnerMember = (room.members || []).find((m) => m.id === partnerId) || null;
      const partnerName = partnerMember ? partnerMember.name : partnerWorkout.memberName || '隊友';
      const pairKey = [member.id, partnerId].sort().join(':');
      room.recentCombos[pairKey] = nowMs;

      const bonusDamage = 120;
      const bonusEnergy = 50;
      room.teamEnergy = (Number(room.teamEnergy) || 0) + bonusEnergy;
      comboHit = applyBossDamage(
        room,
        {
          memberId: member.id,
          memberName: member.name,
          amount: bonusDamage,
          source: 'sync_combo',
          isCrit: true,
          label: `⚡ 與 ${partnerName} 跨空羈絆合擊`,
        },
        nowMs
      );

      if (!Array.isArray(room.messages)) room.messages = [];
      room.messages.push({
        id: randomId('msg'),
        memberId: member.id,
        memberName: member.name,
        avatarColor: member.avatarColor || '#38bdf8',
        avatarStyle: sanitizeAvatarStyle(member.avatarStyle),
        text: `⚡ 跨空羈絆合擊！${member.name} 與 ${partnerName} 在 30 分鐘內接力運動，對「${room.weeklyBoss.name}」轟出 +120 連攜暴擊！`,
        replyToMemberId: partnerId,
        replyToName: partnerName,
        createdAt: nowIso,
      });
      if (room.messages.length > 200) room.messages = room.messages.slice(-200);

      syncCombo = {
        partnerId,
        partnerName,
        bonusDamage,
        bonusEnergy,
      };
    }

    const nextUnlocked = computeUnlockedIslands(room.teamEnergy);
    const newlyUnlockedIsland = nextUnlocked > prevUnlocked ? nextUnlocked : null;

    const bossDamage = {
      damage: baseHit.damage + (comboHit ? comboHit.damage : 0),
      isCrit: Boolean(baseHit.isCrit || (comboHit && comboHit.isCrit)),
      bossDefeatedNow: Boolean(baseHit.bossDefeatedNow || (comboHit && comboHit.bossDefeatedNow)),
      remainingHp: comboHit ? comboHit.remainingHp : baseHit.remainingHp,
      bossName: baseHit.bossName,
      weaknessBonus,
      isWeaknessHit,
      newlyDiscoveredWeakness,
    };

    member.streakDays = updateStreak(member.streakDays, member.lastWorkoutAt, nowMs);
    member.lastWorkoutAt = nowIso;
    if (clearStuck !== false) {
      member.isManualStuck = false;
      member.stuckReason = '';
    }

    const workout = {
      id: randomId('wk'),
      memberId: member.id,
      memberName: member.name,
      exercise: safeExercise,
      minutes: safeMinutes,
      reps: safeReps,
      mode: safeMode,
      note: safeNote,
      photoDataUrl: photoCheck.value,
      reactions: {},
      comments: [],
      energyGained,
      luckyBonus,
      isLucky2x,
      cluesGained,
      createdAt: nowIso,
    };

    room.workouts.unshift(workout);
    if (room.workouts.length > 300) room.workouts.length = 300;
    room.updatedAt = nowIso;
    this.persistRoom(room);

    return {
      room: serializeRoom(room, nowMs),
      workout,
      energyGained,
      photoBonus,
      luckyBonus,
      isLucky2x,
      classBonus,
      cluesGained,
      newlyUnlockedIsland,
      bossDamage,
      syncCombo,
    };
  }

  reactToWorkout(code, workoutId, { memberId, emoji, comment }) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const workout = (room.workouts || []).find((w) => w.id === workoutId);
    if (!workout) return { error: 'Workout not found', status: 404 };

    const cleanEmoji = typeof emoji === 'string' ? emoji.trim().slice(0, 8) : '';
    const cleanComment = typeof comment === 'string' ? comment.trim().slice(0, 140) : '';
    if (!cleanEmoji && !cleanComment) {
      return { error: 'emoji or comment is required', status: 400 };
    }

    const member = room.members.find((m) => m.id === memberId) || null;
    const actorId = member ? member.id : String(memberId || 'guest');
    const actorName = member ? member.name : '同伴';
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    if (!workout.reactions || typeof workout.reactions !== 'object') {
      workout.reactions = {};
    }
    if (!Array.isArray(workout.comments)) {
      workout.comments = [];
    }

    if (cleanEmoji) {
      const list = Array.isArray(workout.reactions[cleanEmoji])
        ? [...workout.reactions[cleanEmoji]]
        : [];
      const existingIdx = list.indexOf(actorId);
      if (existingIdx >= 0) {
        list.splice(existingIdx, 1);
      } else {
        list.push(actorId);
      }
      if (list.length > 0) {
        workout.reactions[cleanEmoji] = list;
      } else {
        delete workout.reactions[cleanEmoji];
      }
    }

    let energyBoost = 0;
    let newlyUnlockedIsland = null;
    let bossDamage = null;
    if (cleanComment) {
      workout.comments.push({
        id: randomId('cmt'),
        memberId: actorId,
        memberName: actorName,
        text: cleanComment,
        createdAt: nowIso,
      });
      if (workout.comments.length > 50) {
        workout.comments = workout.comments.slice(-50);
      }
      energyBoost = COMMENT_ENERGY_BOOST;
      const prevUnlocked = computeUnlockedIslands(room.teamEnergy);
      room.teamEnergy = (Number(room.teamEnergy) || 0) + energyBoost;
      const nextUnlocked = computeUnlockedIslands(room.teamEnergy);
      newlyUnlockedIsland = nextUnlocked > prevUnlocked ? nextUnlocked : null;

      bossDamage = applyBossDamage(
        room,
        {
          memberId: actorId,
          memberName: actorName,
          amount: COMMENT_ENERGY_BOOST,
          source: 'comment',
          isCrit: false,
          label: '照片留言助威',
        },
        nowMs
      );
    }

    room.updatedAt = nowIso;
    this.persistRoom(room);

    return {
      room: serializeRoom(room, nowMs),
      workout: normalizeWorkout(workout),
      energyBoost,
      newlyUnlockedIsland,
      bossDamage,
    };
  }

  updateStuck(code, { memberId, isStuck, stuckReason }) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const member = room.members.find((m) => m.id === memberId);
    if (!member) return { error: 'Member not found', status: 404 };

    const stuckFlag = Boolean(isStuck);
    member.isManualStuck = stuckFlag;
    member.stuckReason = stuckFlag ? String(stuckReason || '').trim().slice(0, 120) : '';
    room.updatedAt = new Date().toISOString();
    this.persistRoom(room);

    return { room: serializeRoom(room) };
  }

  sendCheer(code, { fromMemberId, toMemberId, emoji, message }) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const toMember = room.members.find((m) => m.id === toMemberId);
    if (!toMember) return { error: 'Target member not found', status: 404 };

    const fromMember = room.members.find((m) => m.id === fromMemberId) || null;
    const actorId = fromMember ? fromMember.id : String(fromMemberId || 'guest');
    const actorName = fromMember ? fromMember.name : '同伴';
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    const fromStyle = sanitizeAvatarStyle(fromMember ? fromMember.avatarStyle : 'explorer');
    const passive = CLASS_PASSIVES[fromStyle];
    const cheerEnergyExtra = passive?.cheerEnergyExtra || 0;
    const cheerBossExtra = passive?.cheerBossExtra || 0;
    const totalCheerEnergy = CHEER_ENERGY_BOOST + cheerEnergyExtra;
    const totalCheerBossDmg = CHEER_ENERGY_BOOST + cheerBossExtra;
    const classBonus =
      cheerEnergyExtra > 0 || cheerBossExtra > 0
        ? { skillName: passive.name, bonusEnergy: cheerEnergyExtra, bonusPetXp: 0, bonusBossDamage: cheerBossExtra }
        : null;

    const prevUnlocked = computeUnlockedIslands(room.teamEnergy);
    room.teamEnergy = (Number(room.teamEnergy) || 0) + totalCheerEnergy;
    const nextUnlocked = computeUnlockedIslands(room.teamEnergy);
    const newlyUnlockedIsland = nextUnlocked > prevUnlocked ? nextUnlocked : null;
    addUltimateGauge(room, 10);

    const pet = ensureRoomPet(room, nowMs);
    pet.xp = (Number(pet.xp) || 0) + 10;
    pet.lastFedAt = nowIso;

    const bossDamage = applyBossDamage(
      room,
      {
        memberId: actorId,
        memberName: actorName,
        amount: totalCheerBossDmg,
        source: 'cheer',
        isCrit: false,
        label: `鼓勵 ${toMember.name}`,
      },
      nowMs
    );

    const cheer = {
      id: randomId('ch'),
      fromMemberId: actorId,
      fromMemberName: actorName,
      toMemberId: toMember.id,
      toMemberName: toMember.name,
      emoji: String(emoji || '💪').trim().slice(0, 8) || '💪',
      message: String(message || '加油，一起動起來！').trim().slice(0, 120) || '加油，一起動起來！',
      energyBoost: CHEER_ENERGY_BOOST,
      createdAt: nowIso,
    };

    room.cheers.unshift(cheer);
    if (room.cheers.length > 100) room.cheers.length = 100;
    room.updatedAt = nowIso;
    this.persistRoom(room);

    return {
      room: serializeRoom(room, nowMs),
      cheer,
      energyBoost: totalCheerEnergy,
      classBonus,
      newlyUnlockedIsland,
      bossDamage,
    };
  }

  discoverRelic(code, { relicId }) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const cleanRelicId = String(relicId || '').trim().slice(0, 64);
    if (!cleanRelicId) return { error: 'relicId is required', status: 400 };

    const mysteries = ensureRoomMysteries(room);
    if (mysteries.discoveredRelics.includes(cleanRelicId)) {
      return {
        room: serializeRoom(room),
        newlyDiscovered: false,
        energyGained: 0,
        cluesGained: 0,
        newlyUnlockedIsland: null,
      };
    }

    mysteries.discoveredRelics.push(cleanRelicId);
    mysteries.cluesFound += 1;

    const prevUnlocked = computeUnlockedIslands(room.teamEnergy);
    room.teamEnergy = (Number(room.teamEnergy) || 0) + RELIC_ENERGY_BOOST;
    const nextUnlocked = computeUnlockedIslands(room.teamEnergy);
    const newlyUnlockedIsland = nextUnlocked > prevUnlocked ? nextUnlocked : null;

    room.updatedAt = new Date().toISOString();
    this.persistRoom(room);

    return {
      room: serializeRoom(room),
      newlyDiscovered: true,
      energyGained: RELIC_ENERGY_BOOST,
      cluesGained: 1,
      newlyUnlockedIsland,
    };
  }

  createCustomMystery(code, { memberId, title, riddle, clues, answer, story, requiredClues }) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const cleanTitle = String(title || '').trim().slice(0, 40);
    const cleanRiddle = String(riddle || '').trim().slice(0, 240);
    const normalizedAnswer = String(answer || '').trim().replace(/\s+/g, '').toUpperCase().slice(0, 24);
    const rawClues = Array.isArray(clues) ? clues : typeof clues === 'string' ? [clues] : [];
    const cleanClues = rawClues
      .map((c) => String(c || '').trim().slice(0, 140))
      .filter(Boolean)
      .slice(0, 3);

    if (!cleanTitle || !cleanRiddle || !normalizedAnswer || cleanClues.length === 0) {
      return {
        error: 'title, riddle, answer, and at least 1 clue are required',
        status: 400,
      };
    }

    const mysteries = ensureRoomMysteries(room);
    const manualChapters = [...MYSTERY_CHAPTERS, ...room.customMysteries];
    const nextId = manualChapters.reduce((max, c) => Math.max(max, Number(c.id) || 0), 4) + 1;

    const member = room.members.find((m) => m.id === memberId) || null;
    const createdBy = member ? member.name : '熱心隊友';
    const defaultReq = Math.max(1, (Number(mysteries.cluesFound) || 0) + 1);
    const safeRequiredClues =
      requiredClues !== undefined
        ? Math.round(clampNumber(requiredClues, 0, 200, defaultReq))
        : defaultReq;

    const cleanStory =
      String(story || '').trim().slice(0, 240) ||
      `🎉 恭喜解開 ${createdBy} 設計的「${cleanTitle}」！團隊默契再度升級！`;

    const customChapter = {
      id: nextId,
      title: cleanTitle,
      subtitle: `由 ${createdBy} 出題的自訂關卡`,
      requiredClues: safeRequiredClues,
      answer: normalizedAnswer,
      riddle: cleanRiddle,
      clues: cleanClues,
      hint: `提示：答案共 ${normalizedAnswer.length} 個字元，再仔細看看 ${createdBy} 的線索！`,
      story: cleanStory,
      isCustom: true,
      createdBy,
      createdByMemberId: member ? member.id : null,
      createdAt: new Date().toISOString(),
    };

    room.customMysteries.push(customChapter);
    room.updatedAt = customChapter.createdAt;
    this.persistRoom(room);

    const serialized = serializeRoom(room);
    const chapter = serialized.mysteries.chapters.find((c) => c.id === nextId);
    return { room: serialized, chapter };
  }

  solveMystery(code, chapterId, { memberId, answer }) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const id = Number(chapterId);
    const chapter = getAllMysteryChapters(room).find((ch) => ch.id === id);
    if (!chapter) return { error: 'Mystery chapter not found', status: 404 };

    const mysteries = ensureRoomMysteries(room);
    if (mysteries.solvedChapters.includes(chapter.id)) {
      return {
        ok: true,
        correct: true,
        alreadySolved: true,
        room: serializeRoom(room),
        storyUnlocked: chapter.story,
        energyGained: 0,
        newlyUnlockedIsland: null,
        bossDamage: null,
      };
    }

    const normalizedAnswer = String(answer || '').trim().replace(/\s+/g, '').toUpperCase();
    if (normalizedAnswer !== chapter.answer) {
      return {
        ok: true,
        correct: false,
        hint: chapter.hint,
      };
    }

    const nowMs = Date.now();
    mysteries.solvedChapters.push(chapter.id);
    mysteries.solvedChapters.sort((a, b) => a - b);

    const prevUnlocked = computeUnlockedIslands(room.teamEnergy);
    room.teamEnergy = (Number(room.teamEnergy) || 0) + MYSTERY_SOLVE_ENERGY;
    const nextUnlocked = computeUnlockedIslands(room.teamEnergy);
    const newlyUnlockedIsland = nextUnlocked > prevUnlocked ? nextUnlocked : null;

    const solver = room.members.find((m) => m.id === memberId) || room.members[0] || null;
    const bossDamage = applyBossDamage(
      room,
      {
        memberId: solver ? solver.id : String(memberId || 'guest'),
        memberName: solver ? solver.name : '解謎先鋒',
        amount: MYSTERY_SOLVE_ENERGY,
        source: 'mystery',
        isCrit: true,
        label: `破關「${chapter.title}」`,
      },
      nowMs
    );

    room.updatedAt = new Date(nowMs).toISOString();
    this.persistRoom(room);

    return {
      ok: true,
      correct: true,
      alreadySolved: false,
      room: serializeRoom(room, nowMs),
      storyUnlocked: chapter.story,
      energyGained: MYSTERY_SOLVE_ENERGY,
      newlyUnlockedIsland,
      bossDamage,
    };
  }

  deleteWorkout(code, workoutId, { requesterId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };
    ensureRoomAdmin(room);

    const idx = (room.workouts || []).findIndex((w) => w.id === workoutId);
    if (idx < 0) return { error: 'Workout not found', status: 404 };

    const workout = room.workouts[idx];
    const reqId = String(requesterId || '').trim();
    const isOwner = Boolean(reqId && reqId === workout.memberId);
    const isAdmin = Boolean(reqId && room.adminMemberId && reqId === room.adminMemberId);
    if (!isOwner && !isAdmin) {
      return { error: '只有本人或房間管理員可以刪除此紀錄', status: 403 };
    }

    room.workouts.splice(idx, 1);

    const energyToDeduct = Math.max(0, Number(workout.energyGained) || 0);
    room.teamEnergy = Math.max(0, (Number(room.teamEnergy) || 0) - energyToDeduct);

    const mysteries = ensureRoomMysteries(room);
    const cluesToDeduct = Math.max(
      0,
      Number.isFinite(Number(workout.cluesGained))
        ? Number(workout.cluesGained)
        : workout.photoDataUrl
        ? 2
        : 1
    );
    mysteries.cluesFound = Math.max(0, (Number(mysteries.cluesFound) || 0) - cluesToDeduct);

    room.updatedAt = new Date().toISOString();
    this.persistRoom(room);

    return {
      ok: true,
      deletedId: workoutId,
      room: serializeRoom(room),
    };
  }

  reassignWorkout(code, workoutId, { requesterId, targetMemberId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };
    ensureRoomAdmin(room);

    const reqId = String(requesterId || '').trim();
    if (!reqId || reqId !== room.adminMemberId) {
      return { error: '只有房間管理員可以修改打卡歸屬成員', status: 403 };
    }

    const workout = (room.workouts || []).find((w) => w.id === workoutId);
    if (!workout) return { error: 'Workout not found', status: 404 };

    const target = (room.members || []).find((m) => m.id === String(targetMemberId || '').trim());
    if (!target) return { error: 'Target member not found', status: 404 };

    workout.memberId = target.id;
    workout.memberName = target.name;
    if (!target.lastWorkoutAt || Date.parse(workout.createdAt) > Date.parse(target.lastWorkoutAt)) {
      target.lastWorkoutAt = workout.createdAt;
    }
    if (!target.streakDays || target.streakDays < 1) {
      target.streakDays = 1;
    }
    target.isManualStuck = false;

    room.updatedAt = new Date().toISOString();
    this.persistRoom(room);

    return {
      ok: true,
      workoutId: workout.id,
      memberId: target.id,
      memberName: target.name,
      room: serializeRoom(room),
    };
  }

  deleteMember(code, memberId, { requesterId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };
    ensureRoomAdmin(room);

    const idx = (room.members || []).findIndex((m) => m.id === memberId);
    if (idx < 0) return { error: 'Member not found', status: 404 };

    const reqId = String(requesterId || '').trim();
    const isAdmin = Boolean(reqId && room.adminMemberId && reqId === room.adminMemberId);
    if (!isAdmin) {
      return { error: '只有房間管理員可以移除成員', status: 403 };
    }

    if (memberId === room.adminMemberId || room.members.length <= 1) {
      return { error: '無法移除房間管理員或最後一位成員', status: 400 };
    }

    room.members.splice(idx, 1);
    room.updatedAt = new Date().toISOString();
    this.persistRoom(room);

    return {
      ok: true,
      deletedMemberId: memberId,
      room: serializeRoom(room),
    };
  }

  updateMemberStyle(code, memberId, { avatarStyle, avatarColor, avatarGear } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const member = (room.members || []).find((m) => m.id === memberId);
    if (!member) return { error: 'Member not found', status: 404 };

    if (avatarStyle !== undefined) {
      member.avatarStyle = sanitizeAvatarStyle(avatarStyle);
    }
    if (avatarColor && typeof avatarColor === 'string' && avatarColor.trim()) {
      member.avatarColor = avatarColor.trim();
    }
    if (avatarGear !== undefined) {
      const candidateGear = sanitizeAvatarGear(avatarGear, member.avatarGear);
      const unlocked = computeMemberUnlockedLegendaryGear(room, member);
      for (const slot of ['back', 'hand', 'head']) {
        const gearId = candidateGear[slot];
        const rule = LEGENDARY_GEAR_RULES[gearId];
        if (rule && !unlocked.includes(gearId)) {
          return {
            error: `尚未達成「${rule.name}」解鎖條件：${rule.reqText}`,
            status: 400,
          };
        }
      }
      member.avatarGear = candidateGear;
    }

    room.updatedAt = new Date().toISOString();
    this.persistRoom(room);

    const serialized = serializeRoom(room);
    const serializedMember = serialized.members.find((m) => m.id === member.id);
    return { room: serialized, member: serializedMember };
  }

  postChatMessage(code, { memberId, text, replyToMemberId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const cleanText = String(text || '').trim().slice(0, 140);
    if (!cleanText) return { error: 'text is required', status: 400 };

    const member = (room.members || []).find((m) => m.id === memberId) || null;
    const replyTarget = replyToMemberId
      ? (room.members || []).find((m) => m.id === replyToMemberId) || null
      : null;

    const nowIso = new Date().toISOString();
    const chatMessage = {
      id: randomId('msg'),
      memberId: member ? member.id : String(memberId || 'guest'),
      memberName: member ? member.name : '旅人',
      avatarColor: member ? member.avatarColor || '#38bdf8' : '#38bdf8',
      avatarStyle: sanitizeAvatarStyle(member ? member.avatarStyle : 'explorer'),
      text: cleanText,
      replyToMemberId: replyTarget ? replyTarget.id : null,
      replyToName: replyTarget ? replyTarget.name : null,
      createdAt: nowIso,
    };

    if (!Array.isArray(room.messages)) room.messages = [];
    room.messages.push(chatMessage);
    if (room.messages.length > 200) {
      room.messages = room.messages.slice(-200);
    }
    room.updatedAt = nowIso;
    this.persistRoom(room);

    return { room: serializeRoom(room), chatMessage };
  }

  buildFacility(code, facilityId) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const facility = ISLAND_FACILITIES.find((f) => f.id === String(facilityId || '').trim());
    if (!facility) return { error: 'Facility not found', status: 404 };

    if (!Array.isArray(room.builtFacilities)) {
      room.builtFacilities = [];
    }

    if (room.builtFacilities.includes(facility.id)) {
      return {
        ok: true,
        newlyBuilt: false,
        facility,
        room: serializeRoom(room),
      };
    }

    const teamEnergy = Math.max(0, Math.round(Number(room.teamEnergy) || 0));
    if (teamEnergy < facility.unlockEnergy) {
      return {
        error: '團隊能量尚不足，再一起運動打卡吧！',
        status: 400,
      };
    }

    room.builtFacilities.push(facility.id);
    room.updatedAt = new Date().toISOString();
    this.persistRoom(room);

    return {
      ok: true,
      newlyBuilt: true,
      facility,
      room: serializeRoom(room),
    };
  }

  updateIslandTheme(code, { islandTheme } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const safeTheme = sanitizeIslandTheme(islandTheme);
    room.islandTheme = safeTheme;
    room.updatedAt = new Date().toISOString();
    this.persistRoom(room);

    return {
      ok: true,
      islandTheme: safeTheme,
      room: serializeRoom(room),
    };
  }

  claimDailyQuest(code, questId, { memberId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const validIds = ['relay_2', 'photo_1', 'cheer_1', 'golden_chest'];
    const cleanId = String(questId || '').trim();
    if (!validIds.includes(cleanId)) {
      return { error: 'Quest not found', status: 404 };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const workouts = Array.isArray(room.workouts) ? room.workouts.map(normalizeWorkout) : [];
    const cheers = Array.isArray(room.cheers) ? room.cheers : [];
    const status = serializeDailyQuests(room, workouts, cheers, nowMs);

    if (!room.claimedDailyQuests || typeof room.claimedDailyQuests !== 'object') {
      room.claimedDailyQuests = {};
    }
    const dateKey = status.dateKey;
    if (!Array.isArray(room.claimedDailyQuests[dateKey])) {
      room.claimedDailyQuests[dateKey] = [];
    }

    const member = (room.members || []).find((m) => m.id === memberId) || room.members[0] || null;
    const actorId = member ? member.id : String(memberId || 'guest');
    const actorName = member ? member.name : '同伴';

    if (cleanId === 'golden_chest') {
      const rewardText = '+100 能量 ＆ 魔王暴擊 -100 HP';
      if (status.chestClaimed) {
        return { ok: true, alreadyClaimed: true, rewardText, energyGained: 0, room: serializeRoom(room, nowMs) };
      }
      if (!status.allCompleted) {
        return { error: '需先完成今日全部 3 項接力任務才能開啟黃金寶箱！', status: 400 };
      }
      room.claimedDailyQuests[dateKey].push('golden_chest');
      const prevUnlocked = computeUnlockedIslands(room.teamEnergy);
      room.teamEnergy = (Number(room.teamEnergy) || 0) + 100;
      const nextUnlocked = computeUnlockedIslands(room.teamEnergy);
      const newlyUnlockedIsland = nextUnlocked > prevUnlocked ? nextUnlocked : null;
      const bossDamage = applyBossDamage(
        room,
        { memberId: actorId, memberName: actorName, amount: 100, source: 'golden_chest', isCrit: true, label: '開啟每日黃金寶箱' },
        nowMs
      );
      room.updatedAt = nowIso;
      this.persistRoom(room);
      return {
        ok: true,
        alreadyClaimed: false,
        rewardText,
        energyGained: 100,
        newlyUnlockedIsland,
        bossDamage,
        room: serializeRoom(room, nowMs),
      };
    }

    const quest = status.items.find((q) => q.id === cleanId);
    if (quest.claimed) {
      return { ok: true, alreadyClaimed: true, rewardText: quest.rewardText, energyGained: 0, room: serializeRoom(room, nowMs) };
    }
    if (!quest.completed) {
      return { error: '任務尚未達成條件，再加油一下！', status: 400 };
    }

    room.claimedDailyQuests[dateKey].push(cleanId);
    let energyGained = 0;
    let bossDamage = null;

    if (cleanId === 'relay_2') {
      energyGained = 60;
      bossDamage = applyBossDamage(
        room,
        { memberId: actorId, memberName: actorName, amount: 60, source: 'quest', isCrit: false, label: '完成雙人接力打卡' },
        nowMs
      );
    } else if (cleanId === 'photo_1') {
      energyGained = 40;
      const mysteries = ensureRoomMysteries(room);
      mysteries.cluesFound += 1;
    } else if (cleanId === 'cheer_1') {
      energyGained = 30;
      const pet = ensureRoomPet(room, nowMs);
      pet.xp = (Number(pet.xp) || 0) + 25;
      pet.lastFedAt = nowIso;
    }

    const prevUnlocked = computeUnlockedIslands(room.teamEnergy);
    room.teamEnergy = (Number(room.teamEnergy) || 0) + energyGained;
    const nextUnlocked = computeUnlockedIslands(room.teamEnergy);
    const newlyUnlockedIsland = nextUnlocked > prevUnlocked ? nextUnlocked : null;

    room.updatedAt = nowIso;
    this.persistRoom(room);
    return {
      ok: true,
      alreadyClaimed: false,
      rewardText: quest.rewardText,
      energyGained,
      newlyUnlockedIsland,
      bossDamage,
      room: serializeRoom(room, nowMs),
    };
  }

  interactPet(code, { memberId, action, name, species } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const pet = ensureRoomPet(room, nowMs);

    if (action === 'species') {
      const sp = String(species || '').trim().toLowerCase();
      if (!PET_SPECIES_DEFS[sp]) {
        return { error: 'Unsupported pet species', status: 400 };
      }
      pet.species = sp;
      const def = PET_SPECIES_DEFS[sp];
      const member = (room.members || []).find((m) => m.id === memberId) || null;
      if (!Array.isArray(room.messages)) room.messages = [];
      room.messages.push({
        id: randomId('msg'),
        memberId: member ? member.id : String(memberId || 'guest'),
        memberName: member ? member.name : '島嶼旅人',
        memberColor: member ? member.avatarColor : '#fbbf24',
        text: `✨ 召喚了護肝神獸「${def.title}」降臨群島！快去 3D 島上看看！`,
        createdAt: nowIso,
      });
      if (room.messages.length > 200) room.messages = room.messages.slice(-200);
      room.updatedAt = nowIso;
      this.persistRoom(room);
      return {
        ok: true,
        species: sp,
        speciesTitle: def.title,
        message: `✨ 已召喚「${def.title}」降臨群島！`,
        room: serializeRoom(room, nowMs),
      };
    }

    if (action === 'rename') {
      const cleanName = String(name || '').trim().slice(0, 16);
      if (!cleanName) return { error: 'name is required', status: 400 };
      pet.name = cleanName;
      room.updatedAt = nowIso;
      this.persistRoom(room);
      return { ok: true, room: serializeRoom(room, nowMs) };
    }

    if (action === 'pet') {
      const todayKey = getTaipeiDateKey(new Date(nowMs));
      if (!Array.isArray(pet.pettedByDate[todayKey])) {
        pet.pettedByDate[todayKey] = [];
      }
      const actorId = String(memberId || 'guest').trim() || 'guest';
      if (pet.pettedByDate[todayKey].includes(actorId)) {
        return {
          ok: true,
          alreadyPetted: true,
          message: '今天已經摸過守護獸囉，明天再來！',
          room: serializeRoom(room, nowMs),
        };
      }
      pet.pettedByDate[todayKey].push(actorId);
      pet.xp = (Number(pet.xp) || 0) + 15;
      pet.lastFedAt = nowIso;
      room.teamEnergy = (Number(room.teamEnergy) || 0) + 5;
      room.updatedAt = nowIso;
      this.persistRoom(room);
      return {
        ok: true,
        alreadyPetted: false,
        message: '💕 守護獸開心地搖尾巴！+15 經驗 ＆ +5 團隊能量',
        room: serializeRoom(room, nowMs),
      };
    }

    return { error: 'Unsupported pet action', status: 400 };
  }

  drawCampfireFortune(code, { memberId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const nowMs = Date.now();
    const todayKey = getTaipeiDateKey(new Date(nowMs));
    if (room.dailyFortune && room.dailyFortune.dateKey === todayKey) {
      return {
        ok: true,
        alreadyDrawn: true,
        fortune: room.dailyFortune,
        room: serializeRoom(room, nowMs),
      };
    }

    const member = (room.members || []).find((m) => m.id === memberId) || null;
    const drawnBy = member ? member.name : '旅人';
    const exercise = LUCKY_EXERCISES[Math.floor(Math.random() * LUCKY_EXERCISES.length)];
    const fortune = {
      dateKey: todayKey,
      exercise,
      luckyTip: `今日營火幸運運動「${exercise}」：打卡可獲得 2× 雙倍基礎能量！`,
      drawnBy,
    };

    room.dailyFortune = fortune;
    room.updatedAt = new Date(nowMs).toISOString();
    this.persistRoom(room);
    return {
      ok: true,
      alreadyDrawn: false,
      fortune,
      room: serializeRoom(room, nowMs),
    };
  }

  useHotSpring(code, { memberId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const nowMs = Date.now();
    const todayKey = getTaipeiDateKey(new Date(nowMs));
    if (!room.hotspringRestByDate || typeof room.hotspringRestByDate !== 'object') {
      room.hotspringRestByDate = {};
    }
    if (!Array.isArray(room.hotspringRestByDate[todayKey])) {
      room.hotspringRestByDate[todayKey] = [];
    }

    const actorId = String(memberId || 'guest').trim() || 'guest';
    if (room.hotspringRestByDate[todayKey].includes(actorId)) {
      return {
        ok: true,
        alreadyRested: true,
        message: '♨️ 今天已經泡過星空溫泉囉，連勝護盾生效中！',
        room: serializeRoom(room, nowMs),
      };
    }

    room.hotspringRestByDate[todayKey].push(actorId);
    room.teamEnergy = (Number(room.teamEnergy) || 0) + 10;
    const member = (room.members || []).find((m) => m.id === actorId);
    if (member) {
      member.hasStreakShield = true;
    }
    room.updatedAt = new Date(nowMs).toISOString();
    this.persistRoom(room);

    return {
      ok: true,
      alreadyRested: false,
      message: '♨️ 泡完星空溫泉元氣滿滿！+10 能量 ＆ 獲得連勝護盾！',
      room: serializeRoom(room, nowMs),
    };
  }

  logWaterCup(code, { memberId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const { today } = ensureTodayHabits(room, nowMs);
    const actorId = String(memberId || 'guest').trim() || 'guest';
    const currentCups = Math.max(0, Math.floor(Number(today.waterByMember[actorId]) || 0));

    if (currentCups >= 8) {
      return {
        ok: true,
        alreadyMax: true,
        cupsToday: 8,
        reachedGoal: true,
        energyGained: 0,
        room: serializeRoom(room, nowMs),
      };
    }

    const cupsToday = currentCups + 1;
    today.waterByMember[actorId] = cupsToday;
    const reachedGoal = cupsToday === 8;
    const energyGained = 3 + (reachedGoal ? 15 : 0);

    room.teamEnergy = (Number(room.teamEnergy) || 0) + energyGained;
    addUltimateGauge(room, 5);
    if (reachedGoal) {
      const pet = ensureRoomPet(room, nowMs);
      pet.xp = (Number(pet.xp) || 0) + 15;
      pet.lastFedAt = nowIso;
    }
    room.updatedAt = nowIso;
    this.persistRoom(room);

    return {
      ok: true,
      alreadyMax: false,
      cupsToday,
      reachedGoal,
      energyGained,
      room: serializeRoom(room, nowMs),
    };
  }

  claimSleepStamp(code, { memberId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const { today } = ensureTodayHabits(room, nowMs);
    const actorId = String(memberId || 'guest').trim() || 'guest';

    if (today.sleepByMember[actorId]) {
      return {
        ok: true,
        alreadyClaimed: true,
        energyGained: 0,
        room: serializeRoom(room, nowMs),
      };
    }

    today.sleepByMember[actorId] = nowIso;
    room.teamEnergy = (Number(room.teamEnergy) || 0) + 15;
    addUltimateGauge(room, 5);
    const pet = ensureRoomPet(room, nowMs);
    pet.xp = (Number(pet.xp) || 0) + 15;
    pet.lastFedAt = nowIso;
    room.updatedAt = nowIso;
    this.persistRoom(room);

    return {
      ok: true,
      alreadyClaimed: false,
      energyGained: 15,
      room: serializeRoom(room, nowMs),
    };
  }

  claimHolidayGift(code, { memberId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const { today } = ensureTodayHabits(room, nowMs);
    const adv = ensureHolidayAdvent(room);
    const { todayKey, todayGift } = resolveHolidayDayInfo(nowMs);
    const actorId = String(memberId || 'guest').trim() || 'guest';
    const member = (room.members || []).find((m) => m.id === actorId) || null;
    const actorName = member ? member.name : '島嶼旅人';

    const prevMemberDates = Array.isArray(adv.claimedByMember[actorId])
      ? adv.claimedByMember[actorId]
      : [];
    if (today.holidayGiftByMember[actorId] || prevMemberDates.includes(todayKey)) {
      return {
        ok: true,
        alreadyClaimed: true,
        energyGained: 0,
        gift: null,
        milestoneUnlocked: null,
        room: serializeRoom(room, nowMs),
      };
    }

    const picked = todayGift;
    today.holidayGiftByMember[actorId] = nowIso;
    adv.claimedByMember[actorId] = [...new Set([...prevMemberDates, todayKey])];
    const totalDaysClaimed = adv.claimedByMember[actorId].length;

    const prevMilestones = Array.isArray(adv.milestonesClaimed[actorId])
      ? adv.milestonesClaimed[actorId]
      : [];
    let milestoneUnlocked = null;
    for (const ms of HOLIDAY_MILESTONES) {
      if (totalDaysClaimed >= ms.days && !prevMilestones.includes(ms.days)) {
        milestoneUnlocked = ms;
        adv.milestonesClaimed[actorId] = [...prevMilestones, ms.days];
        break;
      }
    }

    const energyGained = picked.energy + (milestoneUnlocked ? milestoneUnlocked.bonusEnergy : 0);
    const ultGain = picked.ultGain + (milestoneUnlocked ? milestoneUnlocked.bonusUlt : 0);
    room.teamEnergy = (Number(room.teamEnergy) || 0) + energyGained;
    addUltimateGauge(room, ultGain);
    const pet = ensureRoomPet(room, nowMs);
    pet.xp = (Number(pet.xp) || 0) + picked.petXp;
    pet.lastFedAt = nowIso;

    ensureWeeklyBoss(room, nowMs);
    let bossDamage = 0;
    if (room.weeklyBoss && !room.weeklyBoss.defeated) {
      bossDamage = picked.bossDamage;
      room.weeklyBoss.totalDamage = (Number(room.weeklyBoss.totalDamage) || 0) + bossDamage;
      if (member) {
        if (!room.weeklyBoss.damageMap) room.weeklyBoss.damageMap = {};
        const prev = room.weeklyBoss.damageMap[member.id] || { name: member.name, color: member.color, damage: 0, hits: 0 };
        prev.damage += bossDamage;
        prev.hits += 1;
        room.weeklyBoss.damageMap[member.id] = prev;
      }
      if (room.weeklyBoss.totalDamage >= room.weeklyBoss.maxHp) {
        room.weeklyBoss.defeated = true;
        room.weeklyBoss.defeatedAt = nowIso;
      }
    }

    if (!Array.isArray(room.messages)) room.messages = [];
    const msSuffix = milestoneUnlocked
      ? ` 🏆 並達成累積 ${milestoneUnlocked.days} 天「${milestoneUnlocked.icon} ${milestoneUnlocked.title}」加碼 +${milestoneUnlocked.bonusEnergy} 能量！`
      : '';
    room.messages.push({
      id: randomId('msg'),
      memberId: member ? member.id : actorId,
      memberName: actorName,
      memberColor: member ? member.color : '#ef4444',
      text: `🎄 [${picked.label}] 拆開聖誕驚喜盒獲得「${picked.icon} ${picked.title}」（+${energyGained} 能量）！${picked.desc}${msSuffix}`,
      createdAt: nowIso,
    });
    if (room.messages.length > 200) {
      room.messages = room.messages.slice(-200);
    }

    room.updatedAt = nowIso;
    this.persistRoom(room);

    return {
      ok: true,
      alreadyClaimed: false,
      energyGained,
      bossDamage,
      totalDaysClaimed,
      milestoneUnlocked,
      gift: picked,
      room: serializeRoom(room, nowMs),
    };
  }

  postNewYearWish(code, { memberId, text } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const cleanText = String(text || '').trim().slice(0, 30);
    if (!cleanText) return { error: '許願內容不可空白', status: 400 };

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const member = (room.members || []).find((m) => m.id === memberId) || null;
    if (!member) return { error: '請先加入房間成為隊友再許願', status: 400 };

    if (!Array.isArray(room.newYearWishes)) room.newYearWishes = [];
    const existingIdx = room.newYearWishes.findIndex((w) => w.memberId === member.id);
    const isFirstWish = existingIdx < 0;
    const wishEntry = {
      id: existingIdx >= 0 ? room.newYearWishes[existingIdx].id : randomId('wish'),
      memberId: member.id,
      memberName: member.name,
      avatarColor: member.avatarColor || '#38bdf8',
      avatarStyle: sanitizeAvatarStyle(member.avatarStyle),
      text: cleanText,
      createdAt: nowIso,
    };

    if (existingIdx >= 0) {
      room.newYearWishes.splice(existingIdx, 1);
    }
    room.newYearWishes.unshift(wishEntry);
    if (room.newYearWishes.length > 30) {
      room.newYearWishes.length = 30;
    }

    let energyGained = 0;
    if (isFirstWish) {
      energyGained = 15;
      room.teamEnergy = (Number(room.teamEnergy) || 0) + energyGained;
      addUltimateGauge(room, 8);
      const pet = ensureRoomPet(room, nowMs);
      pet.xp = (Number(pet.xp) || 0) + 10;
      pet.lastFedAt = nowIso;
    }

    if (!Array.isArray(room.messages)) room.messages = [];
    room.messages.push({
      id: randomId('msg'),
      memberId: member.id,
      memberName: member.name,
      memberColor: member.avatarColor || '#fbbf24',
      text: `🎆 ${member.name} 在 2027 護肝許願牆掛上願望：「${cleanText}」${energyGained > 0 ? `（+${energyGained} 能量）` : ''}`,
      createdAt: nowIso,
    });
    if (room.messages.length > 200) room.messages = room.messages.slice(-200);

    room.updatedAt = nowIso;
    this.persistRoom(room);

    return {
      ok: true,
      isFirstWish,
      energyGained,
      wish: wishEntry,
      room: serializeRoom(room, nowMs),
    };
  }

  tossBottle(code, { memberId, message, isAnonymous = false } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const cleanMessage = String(message || '').trim().slice(0, 120);
    if (!cleanMessage) return { error: 'message is required', status: 400 };

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const member = (room.members || []).find((m) => m.id === memberId) || null;
    const anon = Boolean(isAnonymous);
    const bottle = {
      id: randomId('btl'),
      authorMemberId: member ? member.id : String(memberId || 'guest'),
      authorName: anon ? '神秘島民' : member ? member.name : '旅人',
      isAnonymous: anon,
      message: cleanMessage,
      createdAt: nowIso,
      openedByMemberId: null,
      openedByName: null,
      openedAt: null,
    };

    if (!Array.isArray(room.bottles)) room.bottles = [];
    room.bottles.unshift(bottle);
    if (room.bottles.length > 12) room.bottles.length = 12;

    room.teamEnergy = (Number(room.teamEnergy) || 0) + 5;
    room.updatedAt = nowIso;
    this.persistRoom(room);

    return {
      ok: true,
      bottle,
      energyGained: 5,
      room: serializeRoom(room, nowMs),
    };
  }

  openBottle(code, bottleId, { memberId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    if (!Array.isArray(room.bottles)) room.bottles = [];
    const bottle = room.bottles.find((b) => b.id === bottleId);
    if (!bottle) return { error: 'Bottle not found', status: 404 };

    const nowMs = Date.now();
    if (bottle.openedAt) {
      return {
        ok: true,
        alreadyOpened: true,
        bottle,
        energyGained: 0,
        room: serializeRoom(room, nowMs),
      };
    }

    const nowIso = new Date(nowMs).toISOString();
    const member = (room.members || []).find((m) => m.id === memberId) || null;
    bottle.openedByMemberId = member ? member.id : String(memberId || 'guest');
    bottle.openedByName = member ? member.name : '旅人';
    bottle.openedAt = nowIso;

    room.teamEnergy = (Number(room.teamEnergy) || 0) + 25;
    const pet = ensureRoomPet(room, nowMs);
    pet.xp = (Number(pet.xp) || 0) + 20;
    pet.lastFedAt = nowIso;
    room.updatedAt = nowIso;
    this.persistRoom(room);

    return {
      ok: true,
      alreadyOpened: false,
      bottle,
      energyGained: 25,
      room: serializeRoom(room, nowMs),
    };
  }

  fireTeamUltimate(code, { memberId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };

    const gauge = Math.max(0, Math.round(Number(room.ultimateGauge) || 0));
    if (gauge < 100) {
      return {
        error: '奧義蓄力尚未滿 100%，再一起打卡或打氣集氣吧！',
        status: 400,
      };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const member = (room.members || []).find((m) => m.id === memberId) || room.members[0] || null;
    const actorId = member ? member.id : String(memberId || 'guest');
    const actorName = member ? member.name : '隊長';

    room.ultimateGauge = 0;
    const prevUnlocked = computeUnlockedIslands(room.teamEnergy);
    room.teamEnergy = (Number(room.teamEnergy) || 0) + 40;
    const nextUnlocked = computeUnlockedIslands(room.teamEnergy);
    const newlyUnlockedIsland = nextUnlocked > prevUnlocked ? nextUnlocked : null;

    const bossDamage = applyBossDamage(
      room,
      {
        memberId: actorId,
        memberName: actorName,
        amount: 250,
        source: 'ultimate',
        isCrit: true,
        label: '☄️ 天際流星破',
      },
      nowMs
    );

    if (!Array.isArray(room.messages)) room.messages = [];
    room.messages.push({
      id: randomId('msg'),
      memberId: actorId,
      memberName: actorName,
      avatarColor: member ? member.avatarColor || '#38bdf8' : '#38bdf8',
      avatarStyle: sanitizeAvatarStyle(member ? member.avatarStyle : 'explorer'),
      text: `☄️ ${actorName} 發動全隊終極奧義「天際流星破」！對「${bossDamage.bossName}」轟出 250 毀滅暴擊！`,
      replyToMemberId: null,
      replyToName: null,
      createdAt: nowIso,
    });
    if (room.messages.length > 60) room.messages = room.messages.slice(-60);

    room.updatedAt = nowIso;
    this.persistRoom(room);

    return {
      ok: true,
      damage: 250,
      energyGained: 40,
      newlyUnlockedIsland,
      bossDamage,
      room: serializeRoom(room, nowMs),
    };
  }

  forceLogoutAll(code, { requesterId } = {}) {
    const room = this.getRoom(code);
    if (!room) return { error: 'Room not found', status: 404 };
    ensureRoomAdmin(room);
    const reqId = String(requesterId || '').trim();
    if (!reqId || reqId !== room.adminMemberId) {
      return { error: '只有房間管理員可以執行強制全員登出', status: 403 };
    }
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    room.sessionEpoch = nowMs;
    room.updatedAt = nowIso;
    const clearedOnline = clearRoomPresence(room.code);
    this.persistRoom(room);
    return {
      ok: true,
      sessionEpoch: room.sessionEpoch,
      clearedOnline,
      room: serializeRoom(room, nowMs),
    };
  }
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Skycrest-Lite, If-None-Match');
  res.setHeader('Access-Control-Expose-Headers', 'ETag');
}

function acceptsGzip(req) {
  const enc = String(req?.headers?.['accept-encoding'] || '').toLowerCase();
  return /\bgzip\b/.test(enc);
}

function decodeDataUrlImage(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+)(?:;charset=[^;,]+)?(;base64)?,(.*)$/s);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const isBase64 = Boolean(match[2]);
  const raw = match[3] || '';
  try {
    const buffer = isBase64
      ? Buffer.from(raw, 'base64')
      : Buffer.from(decodeURIComponent(raw), 'utf8');
    return { mime, buffer };
  } catch {
    return null;
  }
}

function stripInlinePhotosFromRoom(roomObj) {
  if (!roomObj || typeof roomObj !== 'object' || !roomObj.code) return roomObj;
  const toPhotoUrl = (wid) =>
    `/api/rooms/${encodeURIComponent(roomObj.code)}/workouts/${encodeURIComponent(wid)}/photo`;
  const nextWorkouts = Array.isArray(roomObj.workouts)
    ? roomObj.workouts.map((w) =>
        w && w.photoDataUrl && String(w.photoDataUrl).startsWith('data:image/')
          ? { ...w, photoDataUrl: toPhotoUrl(w.id) }
          : w
      )
    : roomObj.workouts;
  const nextFeatured =
    roomObj.featuredPhoto &&
    roomObj.featuredPhoto.photoDataUrl &&
    String(roomObj.featuredPhoto.photoDataUrl).startsWith('data:image/')
      ? { ...roomObj.featuredPhoto, photoDataUrl: toPhotoUrl(roomObj.featuredPhoto.workoutId) }
      : roomObj.featuredPhoto;
  return { ...roomObj, workouts: nextWorkouts, featuredPhoto: nextFeatured };
}

function stripInlinePhotosFromPayload(payload) {
  if (!payload || typeof payload !== 'object') return payload;
  if (payload.room && payload.room.code) {
    return { ...payload, room: stripInlinePhotosFromRoom(payload.room) };
  }
  if (payload.code && Array.isArray(payload.workouts)) {
    return stripInlinePhotosFromRoom(payload);
  }
  return payload;
}

function sendJsonBody(res, statusCode, jsonText, extraHeaders = {}, req = null) {
  const rawBuf = Buffer.from(jsonText, 'utf8');
  const useGzip = acceptsGzip(req) && rawBuf.length > 1024;
  const outBuf = useGzip ? zlib.gzipSync(rawBuf, { level: 6 }) : rawBuf;
  setCorsHeaders(res);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': outBuf.length,
    'Cache-Control': 'no-store',
    Vary: 'Accept-Encoding',
    ...extraHeaders,
  };
  if (useGzip) {
    headers['Content-Encoding'] = 'gzip';
  }
  res.writeHead(statusCode, headers);
  res.end(outBuf);
}

function sendJson(res, statusCode, payload, extraHeaders = {}, req = null) {
  sendJsonBody(res, statusCode, JSON.stringify(payload), extraHeaders, req);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(parsed && typeof parsed === 'object' ? parsed : {});
      } catch {
        reject(Object.assign(new Error('Invalid JSON body'), { status: 400 }));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function serveStaticFile(req, res, pathname, rootDir) {
  let relPath = pathname === '/' ? '/index.html' : pathname;
  try {
    relPath = decodeURIComponent(relPath);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (relPath.startsWith('/data/') || relPath === '/data' || relPath.includes('/.')) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  const resolvedRoot = path.resolve(rootDir);
  const filePath = path.resolve(resolvedRoot, `.${relPath}`);

  if (filePath !== resolvedRoot && !filePath.startsWith(resolvedRoot + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const etag = `W/"${stats.size}-${Math.floor(stats.mtimeMs)}"`;
    const isVendor = pathname.startsWith('/src/vendor/');
    const cacheControl = isVendor
      ? 'public, max-age=31536000, immutable'
      : ext === '.html' || ext === '.js' || ext === '.css'
        ? 'no-cache'
        : 'public, max-age=300';
    const compressible = ext === '.html' || ext === '.js' || ext === '.css' || ext === '.json' || ext === '.svg';

    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, {
        ETag: etag,
        'Cache-Control': cacheControl,
        Vary: 'Accept-Encoding',
      });
      res.end();
      return;
    }

    if (req.method === 'HEAD') {
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stats.size,
        ETag: etag,
        'Cache-Control': cacheControl,
        Vary: 'Accept-Encoding',
      });
      res.end();
      return;
    }

    if (compressible && acceptsGzip(req) && stats.size > 1024) {
      fs.readFile(filePath, (readErr, data) => {
        if (readErr) {
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          }
          res.end('Internal Server Error');
          return;
        }
        zlib.gzip(data, { level: 6 }, (gzErr, gzBuf) => {
          if (gzErr) {
            res.writeHead(200, {
              'Content-Type': contentType,
              'Content-Length': data.length,
              ETag: etag,
              'Cache-Control': cacheControl,
            });
            res.end(data);
            return;
          }
          res.writeHead(200, {
            'Content-Type': contentType,
            'Content-Length': gzBuf.length,
            'Content-Encoding': 'gzip',
            ETag: etag,
            'Cache-Control': cacheControl,
            Vary: 'Accept-Encoding',
          });
          res.end(gzBuf);
        });
      });
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      ETag: etag,
      'Cache-Control': cacheControl,
    });

    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Internal Server Error');
    });
    stream.pipe(res);
  });
}

export function createAppServer({
  dataFile,
  rootDir = __dirname,
  supabaseUrl,
  supabaseKey,
} = {}) {
  const hasExplicitDataFile = Boolean(dataFile);
  const resolvedDataFile = dataFile || process.env.DATA_FILE || path.join(__dirname, 'data', 'rooms.json');
  const resolvedSupabaseUrl = hasExplicitDataFile
    ? supabaseUrl || ''
    : supabaseUrl ?? process.env.SUPABASE_URL ?? '';
  const resolvedSupabaseKey = hasExplicitDataFile
    ? supabaseKey || ''
    : supabaseKey ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

  const store = new RoomStore({
    dataFile: resolvedDataFile,
    supabaseUrl: resolvedSupabaseUrl,
    supabaseKey: resolvedSupabaseKey,
  });

  const server = http.createServer(async (req, res) => {
    const method = req.method || 'GET';
    let urlObj;
    try {
      urlObj = new URL(req.url || '/', 'http://localhost');
    } catch {
      sendJson(res, 400, { error: 'Invalid URL' });
      return;
    }

    const pathname = urlObj.pathname;

    if (pathname.startsWith('/api/')) {
      if (method === 'OPTIONS') {
        setCorsHeaders(res);
        res.writeHead(204);
        res.end();
        return;
      }

      const isLiteReq =
        urlObj.searchParams.get('lite') === '1' ||
        req.headers['x-skycrest-lite'] === '1' ||
        (Boolean(req.headers.referer) && urlObj.searchParams.get('full') !== '1');
      const sendApi = (statusCode, payload, extraHeaders = {}) => {
        const out = isLiteReq ? stripInlinePhotosFromPayload(payload) : payload;
        sendJson(res, statusCode, out, extraHeaders, req);
      };

      try {
        await store.ready();

        if (method === 'GET' && pathname === '/api/health') {
          sendApi(200, {
            ok: true,
            storage: store.supabase ? 'supabase+disk' : 'disk',
          });
          return;
        }

        if (method === 'POST' && pathname === '/api/rooms') {
          const body = await readJsonBody(req);
          const result = store.createRoom(body);
          sendApi(201, result);
          return;
        }

        const exportMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/export$/);
        if (method === 'GET' && exportMatch) {
          const code = decodeURIComponent(exportMatch[1]);
          const room = store.getRoom(code);
          if (!room) {
            sendApi(404, { error: 'Room not found', code: code.toUpperCase() });
            return;
          }
          const snapshot = {
            exportedAt: new Date().toISOString(),
            version: 4,
            code: room.code,
            room: serializeRoom(room),
          };
          sendJson(
            res,
            200,
            snapshot,
            {
              'Content-Disposition': `attachment; filename="skycrest-${room.code}.json"`,
            },
            req
          );
          return;
        }

        const workoutPhotoMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/workouts\/([^/]+)\/photo$/);
        if (method === 'GET' && workoutPhotoMatch) {
          const code = decodeURIComponent(workoutPhotoMatch[1]);
          const workoutId = decodeURIComponent(workoutPhotoMatch[2]);
          const room = store.getRoom(code);
          const workout =
            room && Array.isArray(room.workouts)
              ? room.workouts.find((w) => w.id === workoutId)
              : null;
          const decoded = workout ? decodeDataUrlImage(workout.photoDataUrl) : null;
          if (!decoded) {
            sendApi(404, { error: 'Photo not found' });
            return;
          }
          const etag = `"photo-${workoutId}"`;
          setCorsHeaders(res);
          if (req.headers['if-none-match'] === etag) {
            res.writeHead(304, {
              ETag: etag,
              'Cache-Control': 'public, max-age=31536000, immutable',
            });
            res.end();
            return;
          }
          res.writeHead(200, {
            'Content-Type': decoded.mime,
            'Content-Length': decoded.buffer.length,
            ETag: etag,
            'Cache-Control': 'public, max-age=31536000, immutable',
          });
          res.end(decoded.buffer);
          return;
        }

        const roomMatch = pathname.match(/^\/api\/rooms\/([^/]+)$/);
        if (method === 'GET' && roomMatch) {
          const code = decodeURIComponent(roomMatch[1]);
          const room = store.getRoom(code);
          if (!room) {
            sendApi(404, { error: 'Room not found', code: code.toUpperCase() });
            return;
          }
          const activeMemberId = urlObj.searchParams.get('activeMemberId');
          if (activeMemberId) {
            const px = urlObj.searchParams.get('px');
            const py = urlObj.searchParams.get('py');
            const pz = urlObj.searchParams.get('pz');
            const pyaw = urlObj.searchParams.get('pyaw');
            const pglide = urlObj.searchParams.get('pglide');
            const livePos =
              px !== null && py !== null && pz !== null
                ? {
                    x: Number(px),
                    y: Number(py),
                    z: Number(pz),
                    yaw: pyaw !== null ? Number(pyaw) : 0,
                    isGliding: pglide === '1' || pglide === 'true',
                  }
                : null;
            touchPresence(room.code, activeMemberId, livePos);
          }
          const serialized = serializeRoom(room, Date.now(), { inlinePhotos: !isLiteReq });
          const jsonText = JSON.stringify(serialized);
          const etag = `W/"${crypto.createHash('sha1').update(jsonText).digest('base64url').slice(0, 16)}"`;
          setCorsHeaders(res);
          if (req.headers['if-none-match'] === etag) {
            res.writeHead(304, {
              ETag: etag,
              'Cache-Control': 'no-cache',
              Vary: 'Accept-Encoding',
            });
            res.end();
            return;
          }
          sendJsonBody(
            res,
            200,
            jsonText,
            {
              ETag: etag,
              'Cache-Control': 'no-cache',
            },
            req
          );
          return;
        }

        const presenceMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/presence$/);
        if (method === 'POST' && presenceMatch) {
          const code = decodeURIComponent(presenceMatch[1]);
          const room = store.getRoom(code);
          if (!room) {
            sendApi(404, { error: 'Room not found', code: code.toUpperCase() });
            return;
          }
          const body = await readJsonBody(req);
          const memberId = String(body.memberId || '').trim();
          if (!memberId) {
            sendApi(400, { error: 'memberId is required' });
            return;
          }
          touchPresence(room.code, memberId, body);
          sendApi(200, { ok: true });
          return;
        }

        const authLoginMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/auth\/login$/);
        if (method === 'POST' && authLoginMatch) {
          const code = decodeURIComponent(authLoginMatch[1]);
          const body = await readJsonBody(req);
          const result = store.loginMember(code, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const resetPinMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/members\/([^/]+)\/reset-pin$/);
        if (method === 'POST' && resetPinMatch) {
          const code = decodeURIComponent(resetPinMatch[1]);
          const memberId = decodeURIComponent(resetPinMatch[2]);
          const body = await readJsonBody(req);
          const result = store.resetMemberPin(code, memberId, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const forceLogoutMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/force-logout$/);
        if (method === 'POST' && forceLogoutMatch) {
          const code = decodeURIComponent(forceLogoutMatch[1]);
          const body = await readJsonBody(req);
          const result = store.forceLogoutAll(code, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const facilityBuildMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/facilities\/([^/]+)\/build$/);
        if (method === 'POST' && facilityBuildMatch) {
          const code = decodeURIComponent(facilityBuildMatch[1]);
          const facilityId = decodeURIComponent(facilityBuildMatch[2]);
          await readJsonBody(req);
          const result = store.buildFacility(code, facilityId);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const campfireFortuneMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/facilities\/campfire\/fortune$/);
        if (method === 'POST' && campfireFortuneMatch) {
          const code = decodeURIComponent(campfireFortuneMatch[1]);
          const body = await readJsonBody(req);
          const result = store.drawCampfireFortune(code, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const hotspringRestMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/facilities\/hotspring\/rest$/);
        if (method === 'POST' && hotspringRestMatch) {
          const code = decodeURIComponent(hotspringRestMatch[1]);
          const body = await readJsonBody(req);
          const result = store.useHotSpring(code, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const questClaimMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/quests\/([^/]+)\/claim$/);
        if (method === 'POST' && questClaimMatch) {
          const code = decodeURIComponent(questClaimMatch[1]);
          const questId = decodeURIComponent(questClaimMatch[2]);
          const body = await readJsonBody(req);
          const result = store.claimDailyQuest(code, questId, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const bossUltimateMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/boss\/ultimate$/);
        if (method === 'POST' && bossUltimateMatch) {
          const code = decodeURIComponent(bossUltimateMatch[1]);
          const body = await readJsonBody(req);
          const result = store.fireTeamUltimate(code, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const petInteractMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/pet\/interact$/);
        if (method === 'POST' && petInteractMatch) {
          const code = decodeURIComponent(petInteractMatch[1]);
          const body = await readJsonBody(req);
          const result = store.interactPet(code, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const habitWaterMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/habits\/water$/);
        if (method === 'POST' && habitWaterMatch) {
          const code = decodeURIComponent(habitWaterMatch[1]);
          const body = await readJsonBody(req);
          const result = store.logWaterCup(code, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const habitSleepMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/habits\/sleep$/);
        if (method === 'POST' && habitSleepMatch) {
          const code = decodeURIComponent(habitSleepMatch[1]);
          const body = await readJsonBody(req);
          const result = store.claimSleepStamp(code, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const holidayGiftMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/holiday-gift$/);
        if (method === 'POST' && holidayGiftMatch) {
          const code = decodeURIComponent(holidayGiftMatch[1]);
          const body = await readJsonBody(req);
          const result = store.claimHolidayGift(code, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const wishMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/wishes$/);
        if (method === 'POST' && wishMatch) {
          const code = decodeURIComponent(wishMatch[1]);
          const body = await readJsonBody(req);
          const result = store.postNewYearWish(code, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const openBottleMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/bottles\/([^/]+)\/open$/);
        if (method === 'POST' && openBottleMatch) {
          const code = decodeURIComponent(openBottleMatch[1]);
          const bottleId = decodeURIComponent(openBottleMatch[2]);
          const body = await readJsonBody(req);
          const result = store.openBottle(code, bottleId, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const tossBottleMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/bottles$/);
        if (method === 'POST' && tossBottleMatch) {
          const code = decodeURIComponent(tossBottleMatch[1]);
          const body = await readJsonBody(req);
          const result = store.tossBottle(code, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(201, result);
          return;
        }

        const workoutReassignMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/workouts\/([^/]+)\/reassign$/);
        if (method === 'POST' && workoutReassignMatch) {
          const code = decodeURIComponent(workoutReassignMatch[1]);
          const workoutId = decodeURIComponent(workoutReassignMatch[2]);
          const body = await readJsonBody(req);
          const result = store.reassignWorkout(code, workoutId, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const workoutReactMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/workouts\/([^/]+)\/react$/);
        if (method === 'POST' && workoutReactMatch) {
          const code = decodeURIComponent(workoutReactMatch[1]);
          const workoutId = decodeURIComponent(workoutReactMatch[2]);
          const body = await readJsonBody(req);
          const result = store.reactToWorkout(code, workoutId, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const customMysteryMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/mysteries\/custom$/);
        if (method === 'POST' && customMysteryMatch) {
          const code = decodeURIComponent(customMysteryMatch[1]);
          const body = await readJsonBody(req);
          const result = store.createCustomMystery(code, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(201, result);
          return;
        }

        const mysterySolveMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/mysteries\/([^/]+)\/solve$/);
        if (method === 'POST' && mysterySolveMatch) {
          const code = decodeURIComponent(mysterySolveMatch[1]);
          const chapterId = decodeURIComponent(mysterySolveMatch[2]);
          const body = await readJsonBody(req);
          const result = store.solveMystery(code, chapterId, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const deleteWorkoutMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/workouts\/([^/]+)$/);
        if (method === 'DELETE' && deleteWorkoutMatch) {
          const code = decodeURIComponent(deleteWorkoutMatch[1]);
          const workoutId = decodeURIComponent(deleteWorkoutMatch[2]);
          const body = await readJsonBody(req);
          const requesterId = body.requesterId || urlObj.searchParams.get('requesterId') || '';
          const result = store.deleteWorkout(code, workoutId, { requesterId });
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const deleteMemberMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/members\/([^/]+)$/);
        if (method === 'DELETE' && deleteMemberMatch) {
          const code = decodeURIComponent(deleteMemberMatch[1]);
          const memberId = decodeURIComponent(deleteMemberMatch[2]);
          const body = await readJsonBody(req);
          const requesterId = body.requesterId || urlObj.searchParams.get('requesterId') || '';
          const result = store.deleteMember(code, memberId, { requesterId });
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const memberStyleMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/members\/([^/]+)\/style$/);
        if (method === 'POST' && memberStyleMatch) {
          const code = decodeURIComponent(memberStyleMatch[1]);
          const memberId = decodeURIComponent(memberStyleMatch[2]);
          const body = await readJsonBody(req);
          const result = store.updateMemberStyle(code, memberId, body);
          if (result.error) {
            sendApi(result.status || 400, { error: result.error });
            return;
          }
          sendApi(200, result);
          return;
        }

        const actionMatch = pathname.match(/^\/api\/rooms\/([^/]+)\/(join|workouts|stuck|cheers|relics|chat|theme)$/);
        if (method === 'POST' && actionMatch) {
          const code = decodeURIComponent(actionMatch[1]);
          const action = actionMatch[2];
          const body = await readJsonBody(req);

          if (action === 'join') {
            const result = store.joinRoom(code, body);
            if (!result) {
              sendApi(404, { error: 'Room not found', code: code.toUpperCase() });
              return;
            }
            sendApi(200, result);
            return;
          }

          if (action === 'workouts') {
            const result = store.logWorkout(code, body);
            if (result.error) {
              sendApi(result.status || 400, { error: result.error });
              return;
            }
            sendApi(201, result);
            return;
          }

          if (action === 'stuck') {
            const result = store.updateStuck(code, body);
            if (result.error) {
              sendApi(result.status || 400, { error: result.error });
              return;
            }
            sendApi(200, result);
            return;
          }

          if (action === 'cheers') {
            const result = store.sendCheer(code, body);
            if (result.error) {
              sendApi(result.status || 400, { error: result.error });
              return;
            }
            sendApi(201, result);
            return;
          }

          if (action === 'relics') {
            const result = store.discoverRelic(code, body);
            if (result.error) {
              sendApi(result.status || 400, { error: result.error });
              return;
            }
            sendApi(200, result);
            return;
          }

          if (action === 'chat') {
            const result = store.postChatMessage(code, body);
            if (result.error) {
              sendApi(result.status || 400, { error: result.error });
              return;
            }
            sendApi(201, result);
            return;
          }

          if (action === 'theme') {
            const result = store.updateIslandTheme(code, body);
            if (result.error) {
              sendApi(result.status || 400, { error: result.error });
              return;
            }
            sendApi(200, result);
            return;
          }
        }

        sendApi(404, { error: 'API endpoint not found' });
      } catch (err) {
        const status = err && err.status ? err.status : 500;
        sendApi(status, { error: err?.message || 'Internal server error' });
      }
      return;
    }

    if (method === 'GET' || method === 'HEAD') {
      serveStaticFile(req, res, pathname, rootDir);
      return;
    }

    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
  });

  return server;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  const server = createAppServer();
  server.listen(port, host, () => {
    const mode =
      process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
        ? 'Supabase + Disk'
        : 'Local Disk';
    console.log(`Skycrest Fitness Archipelago server running at http://localhost:${port} [${mode}]`);
    console.log(`LAN / Mobile access: http://<your-local-ip>:${port} (bound to ${host})`);
  });
}
