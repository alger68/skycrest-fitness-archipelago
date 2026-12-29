import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  createAppServer,
  WEEKLY_BOSSES,
  getIsoWeekKey,
  AVATAR_STYLES,
  ISLAND_FACILITIES,
  ISLAND_THEMES,
  AVATAR_BACK_GEAR,
  AVATAR_HAND_GEAR,
  AVATAR_HEAD_GEAR,
  LEGENDARY_GEAR_RULES,
  CLASS_PASSIVES,
  AUTO_MYSTERY_POOL,
  WEEKLY_AWARD_DEFS,
} from '../server.mjs';

async function startIsolatedServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skycrest-api-test-'));
  const dataFile = path.join(tmpDir, 'rooms.json');
  const server = createAppServer({ dataFile });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    dataFile,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

async function jsonRequest(baseUrl, urlPath, options = {}) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await res.json();
  return { status: res.status, body, headers: res.headers };
}

test('Skycrest REST API end-to-end room lifecycle', async (t) => {
  const ctx = await startIsolatedServer();
  t.after(async () => {
    await ctx.close();
  });

  // 1. GET /api/rooms/DEMO01 (pre-seeded demo room)
  await t.test('GET /api/rooms/DEMO01 returns pre-seeded room with stuck teammate', async () => {
    const { status, body } = await jsonRequest(ctx.baseUrl, '/api/rooms/DEMO01');
    assert.equal(status, 200);
    assert.equal(body.code, 'DEMO01');
    assert.ok(Array.isArray(body.members) && body.members.length >= 3);
    assert.ok(Array.isArray(body.workouts) && body.workouts.length > 0);
    assert.ok(Array.isArray(body.cheers) && body.cheers.length > 0);
    assert.ok(typeof body.teamEnergy === 'number' && body.teamEnergy >= 0);
    assert.ok(body.unlockedIslands >= 1 && body.unlockedIslands <= 4);

    const stuckMembers = body.members.filter((m) => m.isStuck || m.autoStuck || m.isManualStuck);
    assert.ok(stuckMembers.length >= 1, 'DEMO01 should include at least one stuck teammate');

    const photoWorkouts = body.workouts.filter((w) => typeof w.photoDataUrl === 'string' && w.photoDataUrl.startsWith('data:image/'));
    assert.ok(photoWorkouts.length >= 2, 'DEMO01 should include at least 2 seeded photo workouts');
    assert.ok(body.mysteries && body.mysteries.cluesFound >= 2, 'DEMO01 should start with >= 2 cluesFound');
    assert.ok(body.mysteries.chapters.length >= 4, 'Should expose 4 core mystery chapters plus any 3-day auto-timed chapters');
    for (const ch of body.mysteries.chapters) {
      assert.equal('answer' in ch, false, `Unsolved chapter ${ch.id} must not leak raw answer`);
    }

    assert.ok(body.weeklyBoss, 'DEMO01 should include weeklyBoss');
    assert.equal(body.weeklyBoss.weekKey, getIsoWeekKey());
    assert.equal(body.weeklyBoss.maxHp, 750);
    assert.ok(body.weeklyBoss.currentHp < body.weeklyBoss.maxHp, 'DEMO01 boss should have seeded partial damage');
    assert.ok(Array.isArray(body.weeklyBoss.damageByMember) && body.weeklyBoss.damageByMember.length >= 2);
    assert.ok(Array.isArray(body.weeklyBoss.history), 'DEMO01 weeklyBoss should expose history array');

    // v5: Room admin & workout weekKey / availableWeeks on DEMO01
    assert.equal(body.adminMemberId, body.members[0].id, 'DEMO01 should default adminMemberId to first member');
    assert.equal(body.members[0].isAdmin, true, 'DEMO01 admin member should have isAdmin: true');
    assert.equal(body.members[1].isAdmin, false, 'Non-admin DEMO01 member should have isAdmin: false');
    assert.ok(Array.isArray(body.availableWeeks) && body.availableWeeks.includes(getIsoWeekKey()), 'DEMO01 should expose availableWeeks including current week');
    for (const w of body.workouts) {
      assert.match(w.weekKey, /^\d{4}-W\d{2}$/, `Workout ${w.id} should have ISO weekKey`);
    }

    // v7: Seeded avatarStyles & island chat messages on DEMO01
    assert.deepEqual(AVATAR_STYLES, ['explorer', 'runner', 'yogi', 'lifter', 'cat', 'knight']);
    assert.equal(body.members.find((m) => m.name === '阿明')?.avatarStyle, 'runner');
    assert.equal(body.members.find((m) => m.name === '小美')?.avatarStyle, 'yogi');
    assert.equal(body.members.find((m) => m.name === '阿豪')?.avatarStyle, 'cat');
    assert.ok(Array.isArray(body.messages) && body.messages.length >= 3, 'DEMO01 should include >= 3 seeded chat messages');

    // v9: Seeded facilities & personal achievement badges on DEMO01
    assert.equal(ISLAND_FACILITIES.length, 5, 'Should export 5 ISLAND_FACILITIES');
    assert.ok(body.facilities && Array.isArray(body.facilities.builtIds) && body.facilities.builtIds.includes('campfire'));
    assert.equal(body.facilities.items.length, 5);
    const ming = body.members.find((m) => m.name === '阿明');
    assert.ok(Array.isArray(ming.badges), 'Member should expose badges array');
    assert.ok(ming.badges.some((b) => b.id === 'captain'), 'DEMO01 admin 阿明 should have captain badge');
    assert.ok(ming.badges.some((b) => b.id === 'mvp'), 'DEMO01 top damage dealer 阿明 should have mvp badge');

    // v10 + v16: Island theme default on DEMO01 (incl. christmas)
    assert.deepEqual(ISLAND_THEMES, ['emerald', 'sakura', 'glacier', 'oasis', 'christmas', 'newyear']);
    assert.equal(body.islandTheme, 'emerald', 'DEMO01 should default islandTheme to emerald');

    // v11: Daily Quests & Guardian Spirit Pet on DEMO01
    assert.ok(body.dailyQuests && Array.isArray(body.dailyQuests.items) && body.dailyQuests.items.length === 3);
    assert.ok(body.guardianPet && body.guardianPet.stage === 2, 'DEMO01 guardianPet should start at Stage 2');
    assert.equal(body.guardianPet.stageTitle, '🦊 元氣小狐');

    // v13 + v14 + v16 + v17: Seeded avatarGear on DEMO01 & exported gear lists (incl. legendary + christmas + new year)
    assert.deepEqual(AVATAR_BACK_GEAR, ['none', 'angel_wings', 'royal_cape', 'cyber_wings', 'sakura_aura', 'phoenix_wings', 'gift_sack', 'snowflake_aura', 'firework_cape']);
    assert.deepEqual(AVATAR_HAND_GEAR, ['none', 'star_staff', 'sun_blade', 'gold_dumbbells', 'lantern', 'golden_drumstick', 'candy_cane', 'sparkler_wand']);
    assert.deepEqual(AVATAR_HEAD_GEAR, ['default', 'gold_crown', 'star_halo', 'flower_wreath', 'cyber_visor', 'star_tiara', 'santa_hat', 'sunrise_crown']);
    assert.ok(LEGENDARY_GEAR_RULES && LEGENDARY_GEAR_RULES.phoenix_wings && LEGENDARY_GEAR_RULES.golden_drumstick && LEGENDARY_GEAR_RULES.star_tiara);
    for (const m of body.members) {
      assert.ok(m.avatarGear && AVATAR_BACK_GEAR.includes(m.avatarGear.back));
      assert.ok(AVATAR_HAND_GEAR.includes(m.avatarGear.hand));
      assert.ok(AVATAR_HEAD_GEAR.includes(m.avatarGear.head));
      assert.ok(Array.isArray(m.unlockedLegendaryGear));
    }
    assert.deepEqual(ming.avatarGear, { back: 'cyber_wings', hand: 'sun_blade', head: 'cyber_visor', glider: 'sun_gold' });
    assert.ok(body.unopenedBottleCount >= 1, 'DEMO01 should include >= 1 unopened starter bottle');
    assert.ok(body.todayHabits && typeof body.todayHabits.teamWaterTotal === 'number');

    // v15: Class passives, Ultimate Gauge, Pet Branch, Featured Top-Liked Photo on DEMO01
    assert.ok(CLASS_PASSIVES && CLASS_PASSIVES.runner && CLASS_PASSIVES.knight);
    assert.equal(body.ultimateGauge, 80, 'DEMO01 should start with ultimateGauge 80');
    assert.ok(['thunder_fox', 'jade_deer', 'golden_lion'].includes(body.guardianPet.branch));
    assert.ok(typeof body.guardianPet.branchTitle === 'string' && body.guardianPet.branchTitle.length > 0);
    assert.ok(body.featuredPhoto && body.featuredPhoto.workoutId && body.featuredPhoto.photoDataUrl);
  });

  // 2. POST /api/rooms (create a new room)
  let roomCode;
  let founderId;
  let teammateId;

  await t.test('POST /api/rooms creates a new room and founder member', async () => {
    const { status, body } = await jsonRequest(ctx.baseUrl, '/api/rooms', {
      method: 'POST',
      body: JSON.stringify({
        roomName: '測試天際健身團',
        memberName: '小杰',
        avatarColor: '#38bdf8',
        avatarStyle: 'knight',
        weeklyGoalMins: 150,
      }),
    });

    assert.equal(status, 201);
    assert.ok(body.room && body.room.code);
    assert.equal(body.room.name, '測試天際健身團');
    assert.equal(body.room.teamEnergy, 0);
    assert.equal(body.room.unlockedIslands, 1);
    assert.ok(body.member && body.member.id);
    assert.equal(body.member.name, '小杰');
    assert.equal(body.member.avatarStyle, 'knight', 'POST /api/rooms should persist founder avatarStyle');
    assert.equal(body.room.members[0].avatarStyle, 'knight');
    assert.equal(body.room.adminMemberId, body.member.id, 'Room founder should be adminMemberId');
    assert.equal(body.room.members[0].isAdmin, true, 'Founder member should have isAdmin: true');
    assert.ok(Array.isArray(body.room.availableWeeks) && body.room.availableWeeks.includes(getIsoWeekKey()));

    roomCode = body.room.code;
    founderId = body.member.id;
  });

  // 3. POST /api/rooms/:code/join
  await t.test('POST /api/rooms/:code/join adds a teammate to the room', async () => {
    const { status, body } = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/join`, {
      method: 'POST',
      body: JSON.stringify({
        memberName: '安安',
        avatarColor: '#f472b6',
        avatarStyle: 'yogi',
        weeklyGoalMins: 120,
      }),
    });

    assert.equal(status, 200);
    assert.equal(body.room.members.length, 2);
    assert.equal(body.member.name, '安安');
    assert.equal(body.member.avatarStyle, 'yogi', 'POST /api/rooms/:code/join should persist avatarStyle');
    teammateId = body.member.id;
  });

  // 4. POST /api/rooms/:code/workouts (energy increase + island unlock)
  await t.test('POST /api/rooms/:code/workouts increases team energy and unlocks island 2', async () => {
    const { status, body } = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/workouts`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: founderId,
        exercise: '跑步',
        minutes: 20,
        reps: 0,
        mode: 'quick',
        note: '河濱慢跑 20 分鐘',
      }),
    });

    assert.equal(status, 201);
    assert.ok(body.energyGained >= 150, `Expected >= 150 energy for 20 mins, got ${body.energyGained}`);
    assert.equal(body.room.teamEnergy, body.energyGained);
    assert.equal(body.room.unlockedIslands, 2, '200 energy should unlock sky island #2 (>= 150)');
    assert.equal(body.newlyUnlockedIsland, 2);
    assert.equal(body.workout.exercise, '跑步');
  });

  // 5. POST /api/rooms/:code/stuck (toggle stuck + verify visible in room state)
  await t.test('POST /api/rooms/:code/stuck toggles stuck status and persists in GET room state', async () => {
    const reason = '今天加班太累，想偷懶';
    const setRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/stuck`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: teammateId,
        isStuck: true,
        stuckReason: reason,
      }),
    });

    assert.equal(setRes.status, 200);
    const stuckMember = setRes.body.room.members.find((m) => m.id === teammateId);
    assert.ok(stuckMember);
    assert.equal(stuckMember.isManualStuck, true);
    assert.equal(stuckMember.isStuck, true);
    assert.equal(stuckMember.stuckReason, reason);

    // Verify GET /api/rooms/:code reflects stuck status
    const getRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    assert.equal(getRes.status, 200);
    const fetchedMember = getRes.body.members.find((m) => m.id === teammateId);
    assert.equal(fetchedMember.isStuck, true);
    assert.equal(fetchedMember.stuckReason, reason);
  });

  // 6. POST /api/rooms/:code/cheers (cheer recorded + morale energy boost)
  await t.test('POST /api/rooms/:code/cheers records cheer and boosts team energy', async () => {
    const beforeRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    const energyBefore = beforeRes.body.teamEnergy;

    const cheerRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/cheers`, {
      method: 'POST',
      body: JSON.stringify({
        fromMemberId: founderId,
        toMemberId: teammateId,
        emoji: '💪',
        message: '伸展五分鐘也算贏！',
      }),
    });

    assert.equal(cheerRes.status, 201);
    assert.ok(cheerRes.body.cheer);
    assert.equal(cheerRes.body.cheer.fromMemberId, founderId);
    assert.equal(cheerRes.body.cheer.toMemberId, teammateId);
    assert.equal(cheerRes.body.cheer.emoji, '💪');
    assert.equal(cheerRes.body.room.teamEnergy, energyBefore + 15, 'Knight cheer should add +5 base + 10 class passive energy');
    assert.equal(cheerRes.body.classBonus?.skillName, '護肝誓言');
    assert.ok(cheerRes.body.room.cheers.some((c) => c.id === cheerRes.body.cheer.id));
  });

  // 7. POST /api/rooms/:code/workouts with photoDataUrl (+25 bonus energy, +2 clues, returned in GET)
  await t.test('POST /api/rooms/:code/workouts with photoDataUrl awards +25 bonus energy and +2 clues', async () => {
    const beforeRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    const energyBefore = beforeRes.body.teamEnergy;
    const cluesBefore = beforeRes.body.mysteries.cluesFound;

    const samplePhoto = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#34d399"/></svg>').toString('base64')}`;
    const res = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/workouts`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: founderId,
        exercise: '深蹲',
        minutes: 10,
        reps: 20,
        mode: 'quick',
        note: '拍照打卡驗證',
        photoDataUrl: samplePhoto,
      }),
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.photoBonus, 25);
    assert.equal(res.body.cluesGained, 2);
    assert.equal(res.body.energyGained, 10 * 10 + 20 * 0.5 + 25);
    assert.equal(res.body.room.teamEnergy, energyBefore + res.body.energyGained);
    assert.equal(res.body.room.mysteries.cluesFound, cluesBefore + 2);
    assert.equal(res.body.workout.photoDataUrl, samplePhoto);

    const getRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    const persisted = getRes.body.workouts.find((w) => w.id === res.body.workout.id);
    assert.ok(persisted);
    assert.equal(persisted.photoDataUrl, samplePhoto);
  });

  // 8. POST /api/rooms/:code/relics (idempotent discovery)
  await t.test('POST /api/rooms/:code/relics is idempotent and grants +1 clue and +10 energy once', async () => {
    const beforeRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    const energyBefore = beforeRes.body.teamEnergy;
    const cluesBefore = beforeRes.body.mysteries.cluesFound;

    const first = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/relics`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId, relicId: 'crystal-1' }),
    });
    assert.equal(first.status, 200);
    assert.equal(first.body.newlyDiscovered, true);
    assert.equal(first.body.energyGained, 10);
    assert.equal(first.body.cluesGained, 1);
    assert.equal(first.body.room.teamEnergy, energyBefore + 10);
    assert.equal(first.body.room.mysteries.cluesFound, cluesBefore + 1);
    assert.ok(first.body.room.mysteries.discoveredRelics.includes('crystal-1'));

    const second = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/relics`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId, relicId: 'crystal-1' }),
    });
    assert.equal(second.status, 200);
    assert.equal(second.body.newlyDiscovered, false);
    assert.equal(second.body.energyGained, 0);
    assert.equal(second.body.cluesGained, 0);
    assert.equal(second.body.room.teamEnergy, energyBefore + 10);
    assert.equal(second.body.room.mysteries.cluesFound, cluesBefore + 1);
  });

  // 9. POST /api/rooms/:code/mysteries/1/solve (wrong hint vs correct 0600 +80 energy)
  await t.test('POST /api/rooms/:code/mysteries/1/solve returns hint on wrong answer and +80 energy on 0600', async () => {
    const beforeRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    const energyBefore = beforeRes.body.teamEnergy;

    const wrongRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/mysteries/1/solve`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId, answer: '9999' }),
    });
    assert.equal(wrongRes.status, 200);
    assert.equal(wrongRes.body.ok, true);
    assert.equal(wrongRes.body.correct, false);
    assert.ok(typeof wrongRes.body.hint === 'string' && wrongRes.body.hint.length > 0);

    const rightRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/mysteries/1/solve`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId, answer: ' 0600 ' }),
    });
    assert.equal(rightRes.status, 200);
    assert.equal(rightRes.body.ok, true);
    assert.equal(rightRes.body.correct, true);
    assert.equal(rightRes.body.energyGained, 80);
    assert.ok(typeof rightRes.body.storyUnlocked === 'string' && rightRes.body.storyUnlocked.length > 0);
    assert.equal(rightRes.body.room.teamEnergy, energyBefore + 80);
    assert.ok(rightRes.body.room.mysteries.solvedChapters.includes(1));
  });

  // 10. POST /api/rooms/:code/workouts/:workoutId/react (emoji reaction + comment + energy boost)
  await t.test('POST /api/rooms/:code/workouts/:workoutId/react toggles emoji, persists comment, and adds +2 energy', async () => {
    const beforeRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    const energyBefore = beforeRes.body.teamEnergy;
    const targetWorkout = beforeRes.body.workouts[0];
    assert.ok(targetWorkout && targetWorkout.id);

    const reactRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/workouts/${targetWorkout.id}/react`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: teammateId,
        emoji: '🔥',
        comment: '超猛！這張打卡照太帥了！',
      }),
    });

    assert.equal(reactRes.status, 200);
    assert.equal(reactRes.body.energyBoost, 2);
    assert.equal(reactRes.body.room.teamEnergy, energyBefore + 2);
    assert.ok(Array.isArray(reactRes.body.workout.reactions['🔥']));
    assert.ok(reactRes.body.workout.reactions['🔥'].includes(teammateId));
    assert.ok(reactRes.body.workout.comments.some((c) => c.text === '超猛！這張打卡照太帥了！' && c.memberId === teammateId));

    // Verify persisted in GET room state
    const getRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    const persisted = getRes.body.workouts.find((w) => w.id === targetWorkout.id);
    assert.ok(persisted.reactions['🔥'].includes(teammateId));
    assert.ok(persisted.comments.some((c) => c.text === '超猛！這張打卡照太帥了！'));
  });

  // 11. POST /api/rooms/:code/mysteries/custom + solve chapter 5
  await t.test('POST /api/rooms/:code/mysteries/custom creates chapter 5 without leaking answer, and /mysteries/5/solve unlocks it', async () => {
    const createRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/mysteries/custom`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: founderId,
        title: '測試自訂關卡',
        riddle: '我們每週目標是幾天運動？請輸入四位數 0007',
        clues: ['提示一：一週有七天', '提示二：前面補三個零'],
        answer: '0007',
        story: '恭喜解開自訂好友謎題！',
        requiredClues: 1,
      }),
    });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.chapter.id, 5);
    assert.equal(createRes.body.chapter.isCustom, true);
    assert.equal('answer' in createRes.body.chapter, false, 'Custom chapter response must not leak raw answer');

    const getRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    const ch5 = getRes.body.mysteries.chapters.find((c) => c.id === 5);
    assert.ok(ch5, 'Chapter 5 should appear in room.mysteries.chapters');
    assert.equal('answer' in ch5, false, 'Unsolved custom chapter must not leak raw answer in GET');

    const energyBefore = getRes.body.teamEnergy;
    const solveRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/mysteries/5/solve`, {
      method: 'POST',
      body: JSON.stringify({ memberId: teammateId, answer: '0007' }),
    });

    assert.equal(solveRes.status, 200);
    assert.equal(solveRes.body.ok, true);
    assert.equal(solveRes.body.correct, true);
    assert.equal(solveRes.body.energyGained, 80);
    assert.equal(solveRes.body.storyUnlocked, '恭喜解開自訂好友謎題！');
    assert.equal(solveRes.body.room.teamEnergy, energyBefore + 80);
    assert.ok(solveRes.body.room.mysteries.solvedChapters.includes(5));
  });

  // 12. GET /api/rooms/:code/export
  await t.test('GET /api/rooms/:code/export returns full JSON room snapshot', async () => {
    const { status, body } = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/export`);
    assert.equal(status, 200);
    assert.equal(body.code, roomCode);
    assert.ok(body.exportedAt);
    assert.ok(body.room && body.room.code === roomCode);
    assert.ok(Array.isArray(body.room.members) && body.room.members.length === 2);
  });

  // 13. Weekly Boss Raid: photo workout crit damage + defeat when HP reaches 0
  await t.test('Weekly Boss takes crit damage from photo workouts, tracks damageByMember, and marks defeated at 0 HP', async () => {
    const createRes = await jsonRequest(ctx.baseUrl, '/api/rooms', {
      method: 'POST',
      body: JSON.stringify({
        roomName: '魔王討伐小隊',
        memberName: '勇者阿凱',
        avatarColor: '#f59e0b',
        weeklyGoalMins: 150,
      }),
    });
    assert.equal(createRes.status, 201);
    const bossRoomCode = createRes.body.room.code;
    const heroId = createRes.body.member.id;

    assert.ok(createRes.body.room.weeklyBoss);
    assert.equal(createRes.body.room.weeklyBoss.weekKey, getIsoWeekKey());
    assert.equal(createRes.body.room.weeklyBoss.maxHp, 400);
    assert.equal(createRes.body.room.weeklyBoss.currentHp, 400);
    assert.equal(createRes.body.room.weeklyBoss.defeated, false);
    assert.ok(Array.isArray(createRes.body.room.weeklyBoss.damageByMember));
    assert.ok(Array.isArray(createRes.body.room.weeklyBoss.history));

    const samplePhoto = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#f59e0b"/></svg>').toString('base64')}`;

    // First photo workout: 20 mins + 25 photo bonus = 225 crit damage (use non-weakness exercise)
    const hit1 = await jsonRequest(ctx.baseUrl, `/api/rooms/${bossRoomCode}/workouts`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: heroId,
        exercise: '開合跳',
        minutes: 20,
        reps: 0,
        mode: 'quick',
        photoDataUrl: samplePhoto,
      }),
    });
    assert.equal(hit1.status, 201);
    assert.ok(hit1.body.bossDamage);
    assert.equal(hit1.body.bossDamage.damage, 225);
    assert.equal(hit1.body.bossDamage.isCrit, true);
    assert.equal(hit1.body.bossDamage.bossDefeatedNow, false);
    assert.equal(hit1.body.room.weeklyBoss.currentHp, 175);
    assert.equal(hit1.body.room.weeklyBoss.defeated, false);
    const heroDmg = hit1.body.room.weeklyBoss.damageByMember.find((d) => d.memberId === heroId);
    assert.ok(heroDmg && heroDmg.damage === 225 && heroDmg.hits === 1);

    // Second photo workout: 20 mins + 25 = 225 crit damage -> defeats boss!
    const hit2 = await jsonRequest(ctx.baseUrl, `/api/rooms/${bossRoomCode}/workouts`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: heroId,
        exercise: '重訓',
        minutes: 20,
        reps: 0,
        mode: 'quick',
        photoDataUrl: samplePhoto,
      }),
    });
    assert.equal(hit2.status, 201);
    assert.equal(hit2.body.bossDamage.isCrit, true);
    assert.equal(hit2.body.bossDamage.bossDefeatedNow, true);
    assert.equal(hit2.body.room.weeklyBoss.currentHp, 0);
    assert.equal(hit2.body.room.weeklyBoss.defeated, true);
    assert.ok(hit2.body.room.weeklyBoss.defeatedAt);
  });

  // 14. Weekly Boss rollover archives previous week into history and spawns fresh boss
  await t.test('Weekly Boss auto-rollover archives previous week into history when weekKey changes', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skycrest-rollover-test-'));
    const dataFile = path.join(tmpDir, 'rooms.json');
    const oldBoss = WEEKLY_BOSSES[0];
    fs.writeFileSync(
      dataFile,
      JSON.stringify({
        rooms: {
          OLDWK1: {
            code: 'OLDWK1',
            name: '跨週測試團',
            createdAt: '2020-01-01T00:00:00.000Z',
            teamEnergy: 500,
            members: [
              {
                id: 'mem_old',
                name: '阿舊',
                avatarColor: '#38bdf8',
                weeklyGoalMins: 120,
                streakDays: 3,
                isManualStuck: false,
                stuckReason: '',
                lastWorkoutAt: '2020-01-02T00:00:00.000Z',
                joinedAt: '2020-01-01T00:00:00.000Z',
              },
            ],
            workouts: [],
            cheers: [],
            weeklyBoss: {
              weekKey: '2020-W01',
              id: oldBoss.id,
              name: oldBoss.name,
              maxHp: 400,
              totalDamage: 420,
              defeated: true,
              defeatedAt: '2020-01-05T10:00:00.000Z',
              damageMap: { mem_old: { memberId: 'mem_old', memberName: '阿舊', damage: 420, hits: 3 } },
              recentHits: [],
            },
            bossHistory: [],
          },
        },
      }),
      'utf8'
    );

    const server = createAppServer({ dataFile });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    try {
      const { status, body } = await jsonRequest(`http://127.0.0.1:${port}`, '/api/rooms/OLDWK1');
      assert.equal(status, 200);
      assert.equal(body.weeklyBoss.weekKey, getIsoWeekKey(), 'Should roll over to current ISO week');
      assert.equal(body.weeklyBoss.totalDamage, 0, 'Fresh week boss should start at 0 totalDamage');
      assert.equal(body.weeklyBoss.currentHp, body.weeklyBoss.maxHp, 'Fresh week boss should start at full HP');
      assert.equal(body.weeklyBoss.defeated, false);
      assert.ok(Array.isArray(body.weeklyBoss.history) && body.weeklyBoss.history.length === 1);
      assert.equal(body.weeklyBoss.history[0].weekKey, '2020-W01');
      assert.equal(body.weeklyBoss.history[0].defeated, true);
      assert.equal(body.weeklyBoss.history[0].mvpName, '阿舊');
    } finally {
      await new Promise((resolve) => server.close(resolve));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  // 15. v5: Delete Workout / Photo (auth: 403 non-owner non-admin, 200 owner/admin, incl. mode:'camera', deducts energy)
  await t.test('DELETE /api/rooms/:code/workouts/:workoutId enforces owner/admin auth, deletes camera workouts, and deducts energy', async () => {
    // Join a 3rd member to test non-owner non-admin 403
    const join3 = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/join`, {
      method: 'POST',
      body: JSON.stringify({
        memberName: '路人丙',
        avatarColor: '#a78bfa',
        weeklyGoalMins: 90,
      }),
    });
    assert.equal(join3.status, 200);
    const thirdId = join3.body.member.id;
    const thirdMember = join3.body.room.members.find((m) => m.id === thirdId);
    assert.equal(thirdMember.isAdmin, false);

    // Teammate logs a camera workout
    const camRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/workouts`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: teammateId,
        exercise: '深蹲',
        minutes: 10,
        reps: 30,
        mode: 'camera',
        note: '鏡頭自動計數測試',
      }),
    });
    assert.equal(camRes.status, 201);
    const camWorkoutId = camRes.body.workout.id;
    const camEnergy = camRes.body.energyGained;
    assert.match(camRes.body.room.workouts[0].weekKey, /^\d{4}-W\d{2}$/);
    const energyAfterCam = camRes.body.room.teamEnergy;

    // Non-owner, non-admin (thirdId) -> 403
    const forbidRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/workouts/${camWorkoutId}`, {
      method: 'DELETE',
      body: JSON.stringify({ requesterId: thirdId }),
    });
    assert.equal(forbidRes.status, 403);

    // Author (teammateId) -> 200, removes camera workout and deducts energy
    const ownDel = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/workouts/${camWorkoutId}`, {
      method: 'DELETE',
      body: JSON.stringify({ requesterId: teammateId }),
    });
    assert.equal(ownDel.status, 200);
    assert.equal(ownDel.body.ok, true);
    assert.equal(ownDel.body.deletedId, camWorkoutId);
    assert.equal(ownDel.body.room.workouts.some((w) => w.id === camWorkoutId), false);
    assert.equal(ownDel.body.room.teamEnergy, Math.max(0, energyAfterCam - camEnergy));

    // Teammate logs another workout; Admin (founderId) deletes it -> 200
    const wk2 = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/workouts`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: teammateId,
        exercise: '開合跳',
        minutes: 5,
        reps: 20,
        mode: 'quick',
      }),
    });
    assert.equal(wk2.status, 201);
    const wk2Id = wk2.body.workout.id;
    const energyBeforeAdminDel = wk2.body.room.teamEnergy;

    const adminDel = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/workouts/${wk2Id}?requesterId=${founderId}`, {
      method: 'DELETE',
    });
    assert.equal(adminDel.status, 200);
    assert.equal(adminDel.body.ok, true);
    assert.equal(adminDel.body.deletedId, wk2Id);
    assert.equal(adminDel.body.room.workouts.some((w) => w.id === wk2Id), false);
    assert.equal(adminDel.body.room.teamEnergy, Math.max(0, energyBeforeAdminDel - wk2.body.energyGained));

    // 16. v5: Delete Member (auth: 403 non-admin, 400 self-delete, 200 admin removes another member)
    const nonAdminMemberDel = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/members/${thirdId}`, {
      method: 'DELETE',
      body: JSON.stringify({ requesterId: teammateId }),
    });
    assert.equal(nonAdminMemberDel.status, 403);

    const selfAdminDel = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/members/${founderId}`, {
      method: 'DELETE',
      body: JSON.stringify({ requesterId: founderId }),
    });
    assert.equal(selfAdminDel.status, 400);

    const adminMemberDel = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/members/${thirdId}`, {
      method: 'DELETE',
      body: JSON.stringify({ requesterId: founderId }),
    });
    assert.equal(adminMemberDel.status, 200);
    assert.equal(adminMemberDel.body.ok, true);
    assert.equal(adminMemberDel.body.deletedMemberId, thirdId);
    assert.equal(adminMemberDel.body.room.members.some((m) => m.id === thirdId), false);
  });

  // 17. v7: Member avatarStyle update + Island Chat (with replyToMemberId)
  await t.test('POST /api/rooms/:code/members/:memberId/style and POST /api/rooms/:code/chat persist and return in GET', async () => {
    const styleRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/members/${founderId}/style`, {
      method: 'POST',
      body: JSON.stringify({ avatarStyle: 'cat', avatarColor: '#f59e0b' }),
    });
    assert.equal(styleRes.status, 200);
    assert.equal(styleRes.body.member.avatarStyle, 'cat');
    assert.equal(styleRes.body.member.avatarColor, '#f59e0b');
    const updatedFounder = styleRes.body.room.members.find((m) => m.id === founderId);
    assert.equal(updatedFounder.avatarStyle, 'cat');

    const chatRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/chat`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: founderId,
        text: '一起去浮空島打爆本週魔王！',
        replyToMemberId: teammateId,
      }),
    });
    assert.equal(chatRes.status, 201);
    assert.ok(chatRes.body.chatMessage && chatRes.body.chatMessage.id);
    assert.equal(chatRes.body.chatMessage.memberId, founderId);
    assert.equal(chatRes.body.chatMessage.avatarStyle, 'cat');
    assert.equal(chatRes.body.chatMessage.text, '一起去浮空島打爆本週魔王！');
    assert.equal(chatRes.body.chatMessage.replyToMemberId, teammateId);
    assert.equal(chatRes.body.chatMessage.replyToName, '安安');

    const getRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    assert.equal(getRes.status, 200);
    assert.equal(getRes.body.members.find((m) => m.id === founderId).avatarStyle, 'cat');
    assert.ok(
      getRes.body.messages.some(
        (m) => m.id === chatRes.body.chatMessage.id && m.replyToMemberId === teammateId && m.replyToName === '安安'
      ),
      'GET /api/rooms/:code should include persisted chat message with reply metadata'
    );
  });

  // 18. v9: Live Co-Presence livePos + Co-Built Island Facilities + Personal Badges
  await t.test('v9 livePos presence, facility build gating/idempotency, and member badges work end-to-end', async () => {
    // 1) Live presence via GET query params
    const presRes = await jsonRequest(
      ctx.baseUrl,
      `/api/rooms/${roomCode}?activeMemberId=${founderId}&px=5&py=2&pz=-3&pyaw=1.2&pglide=0`
    );
    assert.equal(presRes.status, 200);
    const liveFounder = presRes.body.members.find((m) => m.id === founderId);
    assert.equal(liveFounder.isOnline, true);
    assert.ok(liveFounder.livePos, 'Online member with query coords should return livePos');
    assert.equal(liveFounder.livePos.x, 5);
    assert.equal(liveFounder.livePos.y, 2);
    assert.equal(liveFounder.livePos.z, -3);
    assert.equal(liveFounder.livePos.yaw, 1.2);
    assert.equal(liveFounder.livePos.isGliding, false);

    // Verify founder badges include captain & mvp (founder dealt workout damage earlier)
    assert.ok(Array.isArray(liveFounder.badges));
    assert.ok(liveFounder.badges.some((b) => b.id === 'captain'), 'Founder should earn captain badge');
    assert.ok(liveFounder.badges.some((b) => b.id === 'mvp'), 'Top damage founder should earn mvp badge');

    // 2) Facility build gating (ferris needs 950 energy -> 400 when teamEnergy < 950)
    assert.ok(presRes.body.teamEnergy < 950, 'Test room should have < 950 energy before ferris test');
    const lowRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/facilities/ferris/build`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId }),
    });
    assert.equal(lowRes.status, 400);

    // 3) Facility build success (campfire needs 100 energy -> 200 newlyBuilt: true)
    const build1 = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/facilities/campfire/build`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId }),
    });
    assert.equal(build1.status, 200);
    assert.equal(build1.body.ok, true);
    assert.equal(build1.body.newlyBuilt, true);
    assert.equal(build1.body.facility.id, 'campfire');
    assert.ok(build1.body.room.facilities.builtIds.includes('campfire'));

    // 4) Facility build idempotency (second build -> 200 newlyBuilt: false)
    const build2 = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/facilities/campfire/build`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId }),
    });
    assert.equal(build2.status, 200);
    assert.equal(build2.body.ok, true);
    assert.equal(build2.body.newlyBuilt, false);
  });

  // 19. v10: 4 Selectable Island Themes (default emerald + POST /api/rooms/:code/theme persistence)
  await t.test('POST /api/rooms/:code/theme switches islandTheme across sakura, glacier, oasis and persists in GET', async () => {
    const initial = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    assert.equal(initial.status, 200);
    assert.equal(initial.body.islandTheme, 'emerald', 'New room should default islandTheme to emerald');

    for (const nextTheme of ['sakura', 'glacier', 'oasis']) {
      const res = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/theme`, {
        method: 'POST',
        body: JSON.stringify({ islandTheme: nextTheme, memberId: founderId }),
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.ok, true);
      assert.equal(res.body.islandTheme, nextTheme);
      assert.equal(res.body.room.islandTheme, nextTheme);
    }

    const persisted = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    assert.equal(persisted.status, 200);
    assert.equal(persisted.body.islandTheme, 'oasis', 'Last selected islandTheme should persist in GET');
  });

  // 20. v11: Daily Quests claim (idempotent), Guardian Pet interact (pet + rename), Campfire 2x Fortune, Hot Spring Shield
  await t.test('v11 daily quests claim, guardian pet interact, campfire 2x fortune, and hotspring shield work end-to-end', async () => {
    const before = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    assert.equal(before.status, 200);
    assert.ok(before.body.dailyQuests && before.body.dailyQuests.items.length === 3);
    assert.ok(before.body.guardianPet && typeof before.body.guardianPet.xp === 'number');

    // 1) Daily Quest claim: photo_1 was completed earlier in this room -> claim idempotently (+40 energy)
    const energyBeforeClaim = before.body.teamEnergy;
    const claim1 = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/quests/photo_1/claim`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId }),
    });
    assert.equal(claim1.status, 200);
    assert.equal(claim1.body.ok, true);
    assert.equal(claim1.body.alreadyClaimed, false);
    assert.equal(claim1.body.energyGained, 40);
    assert.equal(claim1.body.room.teamEnergy, energyBeforeClaim + 40);

    const claim2 = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/quests/photo_1/claim`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId }),
    });
    assert.equal(claim2.status, 200);
    assert.equal(claim2.body.alreadyClaimed, true);
    assert.equal(claim2.body.energyGained, 0);

    // 2) Guardian Pet interact: pet (+15 XP, +5 energy once/day) + rename
    const xpBeforePet = claim2.body.room.guardianPet.xp;
    const energyBeforePet = claim2.body.room.teamEnergy;
    const pet1 = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/pet/interact`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId, action: 'pet' }),
    });
    assert.equal(pet1.status, 200);
    assert.equal(pet1.body.ok, true);
    assert.equal(pet1.body.alreadyPetted, false);
    assert.equal(pet1.body.room.guardianPet.xp, xpBeforePet + 15);
    assert.equal(pet1.body.room.teamEnergy, energyBeforePet + 5);

    const pet2 = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/pet/interact`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId, action: 'pet' }),
    });
    assert.equal(pet2.status, 200);
    assert.equal(pet2.body.alreadyPetted, true);

    const renameRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/pet/interact`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId, action: 'rename', name: '橘子護肝狐' }),
    });
    assert.equal(renameRes.status, 200);
    assert.equal(renameRes.body.room.guardianPet.name, '橘子護肝狐');

    // 3) Campfire Fortune -> draw lucky exercise + verify 2x base energy bonus on matching workout
    const fortuneRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/facilities/campfire/fortune`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId }),
    });
    assert.equal(fortuneRes.status, 200);
    assert.equal(fortuneRes.body.ok, true);
    assert.ok(fortuneRes.body.fortune && fortuneRes.body.fortune.exercise);
    const luckyEx = fortuneRes.body.fortune.exercise;

    const luckyWk = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/workouts`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: founderId,
        exercise: luckyEx,
        minutes: 10,
        reps: 0,
        mode: 'quick',
      }),
    });
    assert.equal(luckyWk.status, 201);
    assert.equal(luckyWk.body.isLucky2x, true);
    assert.equal(luckyWk.body.luckyBonus, 100, '10 mins base energy (100) should be doubled (+100 luckyBonus)');
    assert.equal(luckyWk.body.energyGained, 200);

    // 4) Hot Spring Streak Shield (+10 energy once/day + hasStreakShield)
    const energyBeforeSpring = luckyWk.body.room.teamEnergy;
    const springRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/facilities/hotspring/rest`, {
      method: 'POST',
      body: JSON.stringify({ memberId: founderId }),
    });
    assert.equal(springRes.status, 200);
    assert.equal(springRes.body.ok, true);
    assert.equal(springRes.body.alreadyRested, false);
    assert.equal(springRes.body.room.teamEnergy, energyBeforeSpring + 10);
    assert.equal(springRes.body.room.members.find((m) => m.id === founderId).hasStreakShield, true);
  });

  // 21. v12: Hidden Boss Weakness (1.5x Armor Break) + 30-Min Dual Sync Combo
  await t.test('v12 secret boss weakness is hidden until discovered (+50% dmg) and 30-min dual sync combo triggers +120 dmg + chat', async () => {
    const createRes = await jsonRequest(ctx.baseUrl, '/api/rooms', {
      method: 'POST',
      body: JSON.stringify({
        roomName: '羈絆破防測試團',
        memberName: '阿強',
        avatarColor: '#38bdf8',
        weeklyGoalMins: 150,
      }),
    });
    assert.equal(createRes.status, 201);
    const v12Code = createRes.body.room.code;
    const memberAId = createRes.body.member.id;

    // Secret weakness must NOT leak before discovery
    assert.equal(createRes.body.room.weeklyBoss.weaknessDiscovered, false);
    assert.equal(createRes.body.room.weeklyBoss.weaknessExercise, null);

    const bossDef = WEEKLY_BOSSES.find((b) => b.id === createRes.body.room.weeklyBoss.id);
    assert.ok(bossDef && bossDef.weaknessExercise, 'WEEKLY_BOSSES entry should define weaknessExercise');

    // Join Member B
    const joinRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${v12Code}/join`, {
      method: 'POST',
      body: JSON.stringify({
        memberName: '小琳',
        avatarColor: '#f472b6',
        weeklyGoalMins: 120,
      }),
    });
    assert.equal(joinRes.status, 200);
    const memberBId = joinRes.body.member.id;

    // Member A hits boss with its secret weakness exercise (10 mins = 100 base -> +50 weaknessBonus)
    const hitA = await jsonRequest(ctx.baseUrl, `/api/rooms/${v12Code}/workouts`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: memberAId,
        exercise: bossDef.weaknessExercise,
        minutes: 10,
        reps: 0,
        mode: 'quick',
      }),
    });
    assert.equal(hitA.status, 201);
    assert.equal(hitA.body.bossDamage.isWeaknessHit, true);
    assert.equal(hitA.body.bossDamage.newlyDiscoveredWeakness, true);
    assert.ok(hitA.body.bossDamage.weaknessBonus > 0, 'Weakness hit should award > 0 weaknessBonus');
    assert.equal(hitA.body.room.weeklyBoss.weaknessDiscovered, true);
    assert.equal(hitA.body.room.weeklyBoss.weaknessExercise, bossDef.weaknessExercise);
    assert.equal(hitA.body.room.weeklyBoss.weaknessDiscoveredBy, '阿強');

    // Subsequent GET reveals the discovered weaknessExercise
    const getAfter = await jsonRequest(ctx.baseUrl, `/api/rooms/${v12Code}`);
    assert.equal(getAfter.status, 200);
    assert.equal(getAfter.body.weeklyBoss.weaknessDiscovered, true);
    assert.equal(getAfter.body.weeklyBoss.weaknessExercise, bossDef.weaknessExercise);

    // Member B logs a workout right after (within 30 mins) -> triggers Dual Sync Combo (+120 boss dmg, +50 energy, chat msg)
    const hitB = await jsonRequest(ctx.baseUrl, `/api/rooms/${v12Code}/workouts`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: memberBId,
        exercise: '健走',
        minutes: 10,
        reps: 0,
        mode: 'quick',
      }),
    });
    assert.equal(hitB.status, 201);
    assert.ok(hitB.body.syncCombo, 'Second teammate workout within 30 mins should trigger syncCombo');
    assert.equal(hitB.body.syncCombo.partnerId, memberAId);
    assert.equal(hitB.body.syncCombo.partnerName, '阿強');
    assert.equal(hitB.body.syncCombo.bonusDamage, 120);
    assert.equal(hitB.body.syncCombo.bonusEnergy, 50);
    assert.ok(
      hitB.body.room.messages.some((m) => typeof m.text === 'string' && m.text.includes('跨空羈絆合擊')),
      'Dual Sync Combo should append a celebratory combo announcement to room.messages'
    );
  });

  // 22. v13: Mix-and-Match 3D Character Gear (update, partial merge, invalid sanitization, persistence)
  await t.test('v13 POST /api/rooms/:code/members/:memberId/style updates avatarGear, sanitizes invalid values, and persists', async () => {
    const res1 = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/members/${founderId}/style`, {
      method: 'POST',
      body: JSON.stringify({
        avatarGear: { back: 'angel_wings', hand: 'star_staff', head: 'gold_crown' },
      }),
    });
    assert.equal(res1.status, 200);
    assert.deepEqual(res1.body.member.avatarGear, {
      back: 'angel_wings',
      hand: 'star_staff',
      head: 'gold_crown',
      glider: 'sun_gold',
    });

    // Partial update + invalid value sanitization + glider skin switch
    const res2 = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}/members/${founderId}/style`, {
      method: 'POST',
      body: JSON.stringify({
        avatarGear: { hand: 'sun_blade', head: 'not_a_real_hat', glider: 'phoenix_flame' },
      }),
    });
    assert.equal(res2.status, 200);
    assert.deepEqual(res2.body.member.avatarGear, {
      back: 'angel_wings',
      hand: 'sun_blade',
      head: 'default',
      glider: 'phoenix_flame',
    });

    const getRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${roomCode}`);
    assert.equal(getRes.status, 200);
    assert.deepEqual(getRes.body.members.find((m) => m.id === founderId).avatarGear, {
      back: 'angel_wings',
      hand: 'sun_blade',
      head: 'default',
      glider: 'phoenix_flame',
    });
  });

  // 23. v14: Legendary Gear Unlock Gating + Water/Sleep Liver Habits + Beach Drift Bottles
  await t.test('v14 legendary gear gating, water/sleep habits, and beach drift bottles work end-to-end', async () => {
    // Fresh room so legendary gear starts locked (weeklyMinutes = 0, streakDays = 0)
    const createRes = await jsonRequest(ctx.baseUrl, '/api/rooms', {
      method: 'POST',
      body: JSON.stringify({
        roomName: '傳說護肝測試團',
        memberName: '小羽',
        avatarColor: '#34d399',
        weeklyGoalMins: 120,
      }),
    });
    assert.equal(createRes.status, 201);
    const v14Code = createRes.body.room.code;
    const mId = createRes.body.member.id;

    // 1) Locked legendary gear -> 400
    const lockedRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${v14Code}/members/${mId}/style`, {
      method: 'POST',
      body: JSON.stringify({ avatarGear: { back: 'phoenix_wings' } }),
    });
    assert.equal(lockedRes.status, 400);

    // Log 60 mins workout -> unlocks phoenix_wings (weeklyMinutes >= 60)
    const wk60 = await jsonRequest(ctx.baseUrl, `/api/rooms/${v14Code}/workouts`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: mId,
        exercise: '健走',
        minutes: 60,
        reps: 0,
        mode: 'quick',
      }),
    });
    assert.equal(wk60.status, 201);
    assert.ok(wk60.body.room.members[0].unlockedLegendaryGear.includes('phoenix_wings'));

    // Now equipping phoenix_wings -> 200 & persists
    const unlockRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${v14Code}/members/${mId}/style`, {
      method: 'POST',
      body: JSON.stringify({ avatarGear: { back: 'phoenix_wings' } }),
    });
    assert.equal(unlockRes.status, 200);
    assert.equal(unlockRes.body.member.avatarGear.back, 'phoenix_wings');

    // 2) Water habit (8 cups: +3 each, +15 bonus on 8th cup -> 18 on cup #8, then alreadyMax)
    let energyTrack = unlockRes.body.room.teamEnergy;
    for (let cup = 1; cup <= 8; cup += 1) {
      const wRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${v14Code}/habits/water`, {
        method: 'POST',
        body: JSON.stringify({ memberId: mId }),
      });
      assert.equal(wRes.status, 200);
      assert.equal(wRes.body.cupsToday, cup);
      const expectedGain = cup === 8 ? 18 : 3;
      assert.equal(wRes.body.energyGained, expectedGain);
      assert.equal(wRes.body.reachedGoal, cup === 8);
      energyTrack += expectedGain;
      assert.equal(wRes.body.room.teamEnergy, energyTrack);
    }
    const wMax = await jsonRequest(ctx.baseUrl, `/api/rooms/${v14Code}/habits/water`, {
      method: 'POST',
      body: JSON.stringify({ memberId: mId }),
    });
    assert.equal(wMax.status, 200);
    assert.equal(wMax.body.alreadyMax, true);
    assert.equal(wMax.body.energyGained, 0);

    // 3) Sleep habit (+15 energy once/day, idempotent)
    const s1 = await jsonRequest(ctx.baseUrl, `/api/rooms/${v14Code}/habits/sleep`, {
      method: 'POST',
      body: JSON.stringify({ memberId: mId }),
    });
    assert.equal(s1.status, 200);
    assert.equal(s1.body.alreadyClaimed, false);
    assert.equal(s1.body.energyGained, 15);
    energyTrack += 15;
    assert.equal(s1.body.room.teamEnergy, energyTrack);

    const s2 = await jsonRequest(ctx.baseUrl, `/api/rooms/${v14Code}/habits/sleep`, {
      method: 'POST',
      body: JSON.stringify({ memberId: mId }),
    });
    assert.equal(s2.status, 200);
    assert.equal(s2.body.alreadyClaimed, true);
    assert.equal(s2.body.energyGained, 0);

    // 4) Beach Drift Bottles: toss (+5 energy) + open (+25 energy, idempotent)
    const tossRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${v14Code}/bottles`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: mId,
        message: '撿到這瓶的人，今天一起喝水 2000cc！',
        isAnonymous: true,
      }),
    });
    assert.equal(tossRes.status, 201);
    assert.equal(tossRes.body.energyGained, 5);
    assert.ok(tossRes.body.bottle && tossRes.body.bottle.id);
    energyTrack += 5;
    assert.equal(tossRes.body.room.teamEnergy, energyTrack);

    const bottleId = tossRes.body.bottle.id;
    const open1 = await jsonRequest(ctx.baseUrl, `/api/rooms/${v14Code}/bottles/${bottleId}/open`, {
      method: 'POST',
      body: JSON.stringify({ memberId: mId }),
    });
    assert.equal(open1.status, 200);
    assert.equal(open1.body.alreadyOpened, false);
    assert.equal(open1.body.energyGained, 25);
    energyTrack += 25;
    assert.equal(open1.body.room.teamEnergy, energyTrack);

    const open2 = await jsonRequest(ctx.baseUrl, `/api/rooms/${v14Code}/bottles/${bottleId}/open`, {
      method: 'POST',
      body: JSON.stringify({ memberId: mId }),
    });
    assert.equal(open2.status, 200);
    assert.equal(open2.body.alreadyOpened, true);
    assert.equal(open2.body.energyGained, 0);
  });

  // 24. v15: Class Passives (runner +20%), Ultimate Gauge & Meteor Strike, Pet Branch, Featured Photo
  await t.test('v15 runner passive (+20%), ultimateGauge 400->200 meteor strike, pet branch, and featuredPhoto work end-to-end', async () => {
    const createRes = await jsonRequest(ctx.baseUrl, '/api/rooms', {
      method: 'POST',
      body: JSON.stringify({
        roomName: '奧義流星測試團',
        memberName: '疾風阿傑',
        avatarColor: '#38bdf8',
        avatarStyle: 'runner',
        weeklyGoalMins: 150,
      }),
    });
    assert.equal(createRes.status, 201);
    const v15Code = createRes.body.room.code;
    const runnerId = createRes.body.member.id;
    assert.equal(createRes.body.room.ultimateGauge, 0);

    // 1) Runner logs 跑步 (10 mins = 100 base + 20% = 120 energy)
    const run1 = await jsonRequest(ctx.baseUrl, `/api/rooms/${v15Code}/workouts`, {
      method: 'POST',
      body: JSON.stringify({
        memberId: runnerId,
        exercise: '跑步',
        minutes: 10,
        reps: 0,
        mode: 'quick',
      }),
    });
    assert.equal(run1.status, 201);
    assert.equal(run1.body.energyGained, 120);
    assert.ok(run1.body.classBonus && run1.body.classBonus.skillName === '疾風加速');
    assert.equal(run1.body.classBonus.bonusEnergy, 20);
    assert.equal(run1.body.room.ultimateGauge, 20);
    assert.equal(run1.body.room.guardianPet.branch, 'thunder_fox');

    // 2) Firing ultimate when gauge < 100 -> 400
    const tooEarly = await jsonRequest(ctx.baseUrl, `/api/rooms/${v15Code}/boss/ultimate`, {
      method: 'POST',
      body: JSON.stringify({ memberId: runnerId }),
    });
    assert.equal(tooEarly.status, 400);

    // 3) Charge gauge to 100 via photo workouts (+30 each x 3 -> 20 + 90 capped at 100) & verify featuredPhoto
    const samplePhoto = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#38bdf8"/></svg>').toString('base64')}`;
    let lastWk = null;
    for (let i = 0; i < 3; i += 1) {
      lastWk = await jsonRequest(ctx.baseUrl, `/api/rooms/${v15Code}/workouts`, {
        method: 'POST',
        body: JSON.stringify({
          memberId: runnerId,
          exercise: '跑步',
          minutes: 5,
          reps: 0,
          mode: 'quick',
          photoDataUrl: samplePhoto,
        }),
      });
      assert.equal(lastWk.status, 201);
    }
    assert.equal(lastWk.body.room.ultimateGauge, 100);
    assert.ok(lastWk.body.room.featuredPhoto && lastWk.body.room.featuredPhoto.photoDataUrl === samplePhoto);

    // 4) Fire Team Ultimate Meteor Strike -> 200, damage: 250, gauge reset to 0, chat announcement
    const ultRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${v15Code}/boss/ultimate`, {
      method: 'POST',
      body: JSON.stringify({ memberId: runnerId }),
    });
    assert.equal(ultRes.status, 200);
    assert.equal(ultRes.body.ok, true);
    assert.equal(ultRes.body.damage, 250);
    assert.equal(ultRes.body.energyGained, 40);
    assert.equal(ultRes.body.room.ultimateGauge, 0);
    assert.ok(
      ultRes.body.room.messages.some((m) => typeof m.text === 'string' && m.text.includes('天際流星破')),
      'Ultimate strike should append a chat announcement'
    );
  });

  // 25. v16: Christmas Holiday Special Edition (theme, free Santa gear, daily gift box)
  await t.test('v16 Christmas edition supports christmas theme, santa gear set, and daily holiday gift claim', async () => {
    const createRes = await jsonRequest(ctx.baseUrl, '/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ roomName: '聖誕測試房', memberName: '聖誕水果', avatarStyle: 'explorer' }),
    });
    assert.equal(createRes.status, 201);
    const xmasCode = createRes.body.room.code;
    const memberId = createRes.body.member.id;

    // Switch to christmas theme
    const themeRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${xmasCode}/theme`, {
      method: 'POST',
      body: JSON.stringify({ islandTheme: 'christmas', memberId }),
    });
    assert.equal(themeRes.status, 200);
    assert.equal(themeRes.body.islandTheme, 'christmas');

    // Equip Christmas limited gear (free holiday unlock)
    const gearRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${xmasCode}/members/${memberId}/style`, {
      method: 'POST',
      body: JSON.stringify({
        avatarStyle: 'explorer',
        avatarGear: { head: 'santa_hat', back: 'gift_sack', hand: 'candy_cane' },
      }),
    });
    assert.equal(gearRes.status, 200);
    assert.deepEqual(gearRes.body.member.avatarGear, {
      head: 'santa_hat',
      back: 'gift_sack',
      hand: 'candy_cane',
      glider: 'sun_gold',
    });

    // Claim daily Christmas gift box
    const gift1 = await jsonRequest(ctx.baseUrl, `/api/rooms/${xmasCode}/holiday-gift`, {
      method: 'POST',
      body: JSON.stringify({ memberId }),
    });
    assert.equal(gift1.status, 200);
    assert.equal(gift1.body.ok, true);
    assert.equal(gift1.body.alreadyClaimed, false);
    assert.ok(gift1.body.energyGained >= 15, 'Advent gift should award >= 15 energy');
    assert.ok(gift1.body.gift && gift1.body.gift.title);
    assert.equal(gift1.body.room.todayHabits.teamHolidayGiftCount, 1);
    assert.ok(gift1.body.room.holidayAdvent, 'Room should expose holidayAdvent calendar');
    assert.equal(gift1.body.room.holidayAdvent.calendar.length, 27);
    assert.equal(gift1.body.room.holidayAdvent.claimedByMember[memberId].length, 1);
    assert.ok(gift1.body.room.holidayAdvent.totalTeamGifts >= 1);

    // Equip snowflake_aura back gear
    const auraRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${xmasCode}/members/${memberId}/style`, {
      method: 'POST',
      body: JSON.stringify({
        avatarStyle: 'explorer',
        avatarGear: { head: 'santa_hat', back: 'snowflake_aura', hand: 'candy_cane' },
      }),
    });
    assert.equal(auraRes.status, 200);
    assert.equal(auraRes.body.member.avatarGear.back, 'snowflake_aura');

    // Duplicate claim same day returns alreadyClaimed: true
    const gift2 = await jsonRequest(ctx.baseUrl, `/api/rooms/${xmasCode}/holiday-gift`, {
      method: 'POST',
      body: JSON.stringify({ memberId }),
    });
    assert.equal(gift2.status, 200);
    assert.equal(gift2.body.alreadyClaimed, true);
    assert.equal(gift2.body.energyGained, 0);
  });

  // 26. v17: New Year 8-day calendar, New Year gear, 2027 Wish Wall & New Year bosses
  await t.test('v17 New Year edition supports new year gear, 2027 wish wall, and 8-day New Year calendar', async () => {
    const createRes = await jsonRequest(ctx.baseUrl, '/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ roomName: '跨年煙火房', memberName: '跨年水果', avatarStyle: 'knight' }),
    });
    assert.equal(createRes.status, 201);
    const nyCode = createRes.body.room.code;
    const memberId = createRes.body.member.id;

    // Equip New Year 3-piece gear set
    const gearRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${nyCode}/members/${memberId}/style`, {
      method: 'POST',
      body: JSON.stringify({
        avatarStyle: 'knight',
        avatarGear: { back: 'firework_cape', hand: 'sparkler_wand', head: 'sunrise_crown' },
      }),
    });
    assert.equal(gearRes.status, 200);
    assert.deepEqual(gearRes.body.member.avatarGear, {
      back: 'firework_cape',
      hand: 'sparkler_wand',
      head: 'sunrise_crown',
      glider: 'sun_gold',
    });

    // Post first 2027 wish (+15 energy)
    const wish1 = await jsonRequest(ctx.baseUrl, `/api/rooms/${nyCode}/wishes`, {
      method: 'POST',
      body: JSON.stringify({ memberId, text: '2027 準時下班天天跑步！' }),
    });
    assert.equal(wish1.status, 200);
    assert.equal(wish1.body.ok, true);
    assert.equal(wish1.body.isFirstWish, true);
    assert.equal(wish1.body.energyGained, 15);
    assert.equal(wish1.body.room.newYearWishes.length, 1);
    assert.equal(wish1.body.room.newYearWishes[0].text, '2027 準時下班天天跑步！');

    // Update wish (idempotent energy = 0)
    const wish2 = await jsonRequest(ctx.baseUrl, `/api/rooms/${nyCode}/wishes`, {
      method: 'POST',
      body: JSON.stringify({ memberId, text: '希望明年老闆少開會！' }),
    });
    assert.equal(wish2.status, 200);
    assert.equal(wish2.body.isFirstWish, false);
    assert.equal(wish2.body.energyGained, 0);
    assert.equal(wish2.body.room.newYearWishes.length, 1);
    assert.equal(wish2.body.room.newYearWishes[0].text, '希望明年老闆少開會！');

    // Verify 12/31 & 01/01 grand days exist in calendar
    const cal = wish2.body.room.holidayAdvent.calendar;
    assert.ok(cal.some((d) => d.md === '12-31' && d.tier === 'grand'));
    assert.ok(cal.some((d) => d.md === '01-01' && d.tier === 'grand'));
    assert.ok(cal.some((d) => d.md === '01-05'));
  });

  // 27. Track 3: All bosses have 3-stage taunts & AUTO_MYSTERY_POOL expanded to 14 unique 4-digit puzzles
  await t.test('Track 3 all WEEKLY_BOSSES have lowHpTaunt/defeatedLine and AUTO_MYSTERY_POOL has 14+ unique 4-digit answers', async () => {
    assert.ok(WEEKLY_BOSSES.length >= 9);
    for (const boss of WEEKLY_BOSSES) {
      assert.ok(boss.taunt && boss.taunt.length >= 8, `${boss.id} should have taunt`);
      assert.ok(boss.lowHpTaunt && boss.lowHpTaunt.length >= 8, `${boss.id} should have lowHpTaunt`);
      assert.ok(boss.defeatedLine && boss.defeatedLine.length >= 8, `${boss.id} should have defeatedLine`);
    }

    assert.ok(AUTO_MYSTERY_POOL.length >= 14, `Expected >= 14 rotating mysteries, got ${AUTO_MYSTERY_POOL.length}`);
    const seenAnswers = new Set();
    for (const q of AUTO_MYSTERY_POOL) {
      assert.match(q.answer, /^\d{4}$/, `${q.title} answer must be 4 digits`);
      assert.equal(seenAnswers.has(q.answer), false, `Duplicate answer ${q.answer}`);
      seenAnswers.add(q.answer);
      assert.ok(Array.isArray(q.clues) && q.clues.length === 2 && q.clues[0] && q.clues[1], `${q.title} should have 2 clues`);
    }
  });

  // 28. v18: Weekly Guard Liver Awards Ceremony (7 categories + DEMO01 + habit awards)
  await t.test('v18 WEEKLY_AWARD_DEFS and computeWeeklyAwards expose winners for workouts, boss, water, and sleep', async () => {
    assert.equal(WEEKLY_AWARD_DEFS.length, 7);

    // Log water & sleep habits for founderId in DEMO01 or a dedicated room to verify water_king + early_bird
    const createRes = await jsonRequest(ctx.baseUrl, '/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ roomName: '頒獎測試團', memberName: '小肝王', avatarStyle: 'knight' }),
    });
    assert.equal(createRes.status, 201);
    const awCode = createRes.body.room.code;
    const awMemberId = createRes.body.member.id;

    await jsonRequest(ctx.baseUrl, `/api/rooms/${awCode}/workouts`, {
      method: 'POST',
      body: JSON.stringify({ memberId: awMemberId, exercise: '跑步', minutes: 20, reps: 0, mode: 'quick' }),
    });
    await jsonRequest(ctx.baseUrl, `/api/rooms/${awCode}/habits/water`, {
      method: 'POST',
      body: JSON.stringify({ memberId: awMemberId }),
    });
    const sleepAfter = await jsonRequest(ctx.baseUrl, `/api/rooms/${awCode}/habits/sleep`, {
      method: 'POST',
      body: JSON.stringify({ memberId: awMemberId }),
    });

    const awards = sleepAfter.body.room.weeklyAwards;
    assert.ok(Array.isArray(awards) && awards.length >= 4, 'Should award mvp_slayer, iron_liver, water_king, early_bird');
    for (const id of ['mvp_slayer', 'iron_liver', 'water_king', 'early_bird']) {
      const found = awards.find((a) => a.id === id);
      assert.ok(found, `Expected award ${id}`);
      assert.equal(found.winnerId, awMemberId);
      assert.equal(found.winnerName, '小肝王');
      assert.ok(found.title && found.quote && found.metricText);
    }

    // Check DEMO01 exposes streak_hero & cheer_angel too
    const demoRes = await jsonRequest(ctx.baseUrl, '/api/rooms/DEMO01');
    assert.equal(demoRes.status, 200);
    assert.ok(demoRes.body.weeklyAwards.length >= 4);
  });

  // 29. Bandwidth optimization: lite mode strips inline base64 photos, /photo endpoint serves immutable image, ETag 304, and gzip
  await t.test('lite mode, photo endpoint, ETag 304, and gzip compression reduce room polling bandwidth', async () => {
    const tinyPngDataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const createRes = await jsonRequest(ctx.baseUrl, '/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ roomName: '省流量測試房', memberName: '隊長', avatarStyle: 'explorer' }),
    });
    assert.equal(createRes.status, 201);
    const code = createRes.body.room.code;
    const memberId = createRes.body.member.id;

    const wkRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${code}/workouts`, {
      method: 'POST',
      body: JSON.stringify({
        memberId,
        exercise: '跑步',
        minutes: 15,
        reps: 0,
        mode: 'quick',
        photoDataUrl: tinyPngDataUrl,
      }),
    });
    assert.equal(wkRes.status, 201);
    const wid = wkRes.body.workout.id;

    // 1) Lite mode replaces data:image/ base64 with /api/rooms/:code/workouts/:id/photo
    const liteRes = await fetch(`${ctx.baseUrl}/api/rooms/${code}?lite=1`, {
      headers: { 'Accept-Encoding': 'gzip' },
    });
    assert.equal(liteRes.status, 200);
    const etag = liteRes.headers.get('etag');
    assert.ok(etag, 'GET room should include ETag header');
    const liteBody = await liteRes.json();
    const expectedPhotoPath = `/api/rooms/${code}/workouts/${wid}/photo`;
    const foundWk = liteBody.workouts.find((w) => w.id === wid);
    assert.equal(foundWk.photoDataUrl, expectedPhotoPath);
    assert.equal(liteBody.featuredPhoto.photoDataUrl, expectedPhotoPath);

    // 2) Repeat request with If-None-Match returns 304 (0 bytes)
    const notModRes = await fetch(`${ctx.baseUrl}/api/rooms/${code}?lite=1`, {
      headers: { 'If-None-Match': etag },
    });
    assert.equal(notModRes.status, 304);

    // 3) Dedicated /photo endpoint returns binary image with immutable cache header
    const photoRes = await fetch(`${ctx.baseUrl}${expectedPhotoPath}`);
    assert.equal(photoRes.status, 200);
    assert.equal(photoRes.headers.get('content-type'), 'image/png');
    assert.ok(String(photoRes.headers.get('cache-control')).includes('immutable'));
    const photoBuf = Buffer.from(await photoRes.arrayBuffer());
    assert.ok(photoBuf.length > 20);
  });

  // 30. Admin force-logout all clears presence and bumps sessionEpoch
  await t.test('POST /api/rooms/:code/force-logout enforces admin auth, clears online presence, and bumps sessionEpoch', async () => {
    const createRes = await jsonRequest(ctx.baseUrl, '/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ roomName: '登出測試房', memberName: '管理員', avatarStyle: 'explorer' }),
    });
    assert.equal(createRes.status, 201);
    const code = createRes.body.room.code;
    const adminId = createRes.body.member.id;

    const joinRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${code}/join`, {
      method: 'POST',
      body: JSON.stringify({ memberName: '掛網隊友', avatarStyle: 'runner' }),
    });
    assert.equal(joinRes.status, 200);
    const guestId = joinRes.body.member.id;

    // Mark guest online
    await jsonRequest(ctx.baseUrl, `/api/rooms/${code}?activeMemberId=${encodeURIComponent(guestId)}`);

    // Non-admin cannot force logout
    const forbidden = await jsonRequest(ctx.baseUrl, `/api/rooms/${code}/force-logout`, {
      method: 'POST',
      body: JSON.stringify({ requesterId: guestId }),
    });
    assert.equal(forbidden.status, 403);

    // Admin force logout succeeds, bumps sessionEpoch, and clears online presence
    const okRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${code}/force-logout`, {
      method: 'POST',
      body: JSON.stringify({ requesterId: adminId }),
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.ok, true);
    assert.ok(okRes.body.sessionEpoch > 0);
    const guestAfter = okRes.body.room.members.find((m) => m.id === guestId);
    assert.equal(guestAfter.isOnline, false);
  });

  // 31. Per-member 4-digit PIN lock + admin reset-pin + admin workout reassign
  await t.test('Member 4-digit PIN login prevents account hijacking, admin can reset PIN and reassign workouts', async () => {
    const createRes = await jsonRequest(ctx.baseUrl, '/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ roomName: '帳號保護測試房', memberName: '房主', avatarStyle: 'explorer' }),
    });
    const code = createRes.body.room.code;
    const adminId = createRes.body.member.id;

    const joinRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${code}/join`, {
      method: 'POST',
      body: JSON.stringify({ memberName: '阿冠', avatarStyle: 'runner', pin: '2468' }),
    });
    assert.equal(joinRes.status, 200);
    const guestId = joinRes.body.member.id;
    assert.equal(joinRes.body.member.hasPin, true);
    assert.equal(joinRes.body.member.pinHash, undefined, 'pinHash must never be leaked');

    // Wrong PIN -> 401
    const badLogin = await jsonRequest(ctx.baseUrl, `/api/rooms/${code}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ memberId: guestId, pin: '0000' }),
    });
    assert.equal(badLogin.status, 401);

    // Correct PIN -> 200
    const goodLogin = await jsonRequest(ctx.baseUrl, `/api/rooms/${code}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ memberId: guestId, pin: '2468' }),
    });
    assert.equal(goodLogin.status, 200);
    assert.equal(goodLogin.body.ok, true);

    // Admin resets guest PIN
    const resetRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${code}/members/${guestId}/reset-pin`, {
      method: 'POST',
      body: JSON.stringify({ requesterId: adminId }),
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.body.room.members.find((m) => m.id === guestId).hasPin, false);

    // Admin logs a workout then reassigns it to guest
    const wkRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${code}/workouts`, {
      method: 'POST',
      body: JSON.stringify({ memberId: adminId, exercise: '跑步', minutes: 60, reps: 0, mode: 'quick' }),
    });
    const wid = wkRes.body.workout.id;
    const reassignRes = await jsonRequest(ctx.baseUrl, `/api/rooms/${code}/workouts/${wid}/reassign`, {
      method: 'POST',
      body: JSON.stringify({ requesterId: adminId, targetMemberId: guestId }),
    });
    assert.equal(reassignRes.status, 200);
    assert.equal(reassignRes.body.memberName, '阿冠');
    const updatedWk = reassignRes.body.room.workouts.find((w) => w.id === wid);
    assert.equal(updatedWk.memberId, guestId);
    assert.equal(updatedWk.memberName, '阿冠');
  });
});
