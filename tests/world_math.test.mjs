import test from 'node:test';
import assert from 'node:assert/strict';

import {
  WORLD_RADIUS,
  WATER_LEVEL,
  SKY_ISLANDS,
  CRYSTAL_POSITIONS,
  getTerrainHeight,
  getSkyIslandDeckHeight,
  getSurfaceHeight,
  getIslandUnlockCount,
  getMemberAnchorPosition,
} from '../src/terrain_math.js';

test('constants are valid and match archipelago specification', () => {
  assert.equal(typeof WORLD_RADIUS, 'number');
  assert.ok(WORLD_RADIUS > 0);
  assert.equal(typeof WATER_LEVEL, 'number');

  assert.equal(SKY_ISLANDS.length, 4, 'Should define exactly 4 sky islands');
  const thresholds = SKY_ISLANDS.map((island) => island.unlockEnergy);
  assert.deepEqual(thresholds, [0, 150, 400, 800]);

  for (const island of SKY_ISLANDS) {
    assert.equal(typeof island.id, 'number');
    assert.equal(typeof island.name, 'string');
    assert.ok(island.name.length > 0);
    assert.ok(Number.isFinite(island.x));
    assert.ok(Number.isFinite(island.y) && island.y > WATER_LEVEL);
    assert.ok(Number.isFinite(island.z));
    assert.ok(Number.isFinite(island.radius) && island.radius > 0);
  }

  assert.equal(CRYSTAL_POSITIONS.length, 8, 'Should define exactly 8 glowing crystals');
  const crystalIds = new Set();
  for (const crystal of CRYSTAL_POSITIONS) {
    assert.ok(!crystalIds.has(crystal.id), `Duplicate crystal id: ${crystal.id}`);
    crystalIds.add(crystal.id);
    assert.ok(Number.isFinite(crystal.x));
    assert.ok(Number.isFinite(crystal.y) && crystal.y > WATER_LEVEL);
    assert.ok(Number.isFinite(crystal.z));
    assert.equal(typeof crystal.color, 'string');
  }
});

test('getTerrainHeight is deterministic, rises on main island, and drops underwater far out', () => {
  const sampleCoords = [
    [0, 0],
    [12.5, -8.3],
    [-24, 17],
    [95, 95],
  ];

  for (const [x, z] of sampleCoords) {
    const h1 = getTerrainHeight(x, z);
    const h2 = getTerrainHeight(x, z);
    assert.equal(h1, h2, `Terrain height must be deterministic at (${x}, ${z})`);
    assert.ok(Number.isFinite(h1));
  }

  const centerHeight = getTerrainHeight(0, 0);
  assert.ok(centerHeight > WATER_LEVEL + 2, `Center height (${centerHeight}) should be dry highland above WATER_LEVEL`);

  const oceanHeight = getTerrainHeight(110, 110);
  assert.ok(oceanHeight < WATER_LEVEL, `Far outer height (${oceanHeight}) should be underwater seabed`);
});

test('getSurfaceHeight supports landing on sky islands when above or near deck, and terrain underneath', () => {
  for (const island of SKY_ISLANDS) {
    const deckY = getSkyIslandDeckHeight(island, island.x, island.z);
    assert.ok(deckY !== null && deckY >= island.y, `Deck height should exist at center of island ${island.id}`);

    // Approaching from above: should land on sky island deck
    const surfaceFromAbove = getSurfaceHeight(island.x, island.z, deckY + 10);
    assert.equal(surfaceFromAbove, deckY, `Player above island ${island.id} should land on deck`);

    // Default Infinity should also resolve to sky island deck
    const surfaceDefault = getSurfaceHeight(island.x, island.z);
    assert.equal(surfaceDefault, deckY);

    // Passing far underneath sky island: should resolve to terrain height below
    const terrainBelow = getTerrainHeight(island.x, island.z);
    if (terrainBelow < deckY - 3) {
      const surfaceBelow = getSurfaceHeight(island.x, island.z, terrainBelow + 1);
      assert.equal(surfaceBelow, terrainBelow, `Player beneath island ${island.id} should stay on ground terrain`);
    }
  }
});

test('getIslandUnlockCount matches thresholds 0, 150, 400, 800', () => {
  assert.equal(getIslandUnlockCount(-50), 1);
  assert.equal(getIslandUnlockCount(0), 1);
  assert.equal(getIslandUnlockCount(149), 1);
  assert.equal(getIslandUnlockCount(150), 2);
  assert.equal(getIslandUnlockCount(399), 2);
  assert.equal(getIslandUnlockCount(400), 3);
  assert.equal(getIslandUnlockCount(799), 3);
  assert.equal(getIslandUnlockCount(800), 4);
  assert.equal(getIslandUnlockCount(5000), 4);
});

test('getMemberAnchorPosition is deterministic and always above WATER_LEVEL', () => {
  for (const total of [1, 3, 5, 8]) {
    for (let i = 0; i < total; i += 1) {
      const pos1 = getMemberAnchorPosition(i, total);
      const pos2 = getMemberAnchorPosition(i, total);
      assert.deepEqual(pos1, pos2, `Anchor position (${i}/${total}) must be deterministic`);
      assert.ok(Number.isFinite(pos1.x));
      assert.ok(Number.isFinite(pos1.z));
      assert.ok(pos1.y > WATER_LEVEL, `Member anchor y (${pos1.y}) must be above WATER_LEVEL (${WATER_LEVEL})`);
    }
  }
});
