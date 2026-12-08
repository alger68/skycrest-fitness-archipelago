// Pure deterministic terrain & archipelago math (zero browser / Three.js dependencies)

export const WORLD_RADIUS = 120;
export const WATER_LEVEL = 0;

export const SKY_ISLANDS = [
  { id: 1, name: '晨光起點島', x: 28, y: 15, z: -20, radius: 11, unlockEnergy: 0 },
  { id: 2, name: '疾風鍛鍊島', x: -34, y: 21, z: -24, radius: 12, unlockEnergy: 150 },
  { id: 3, name: '星輝耐力島', x: -26, y: 27, z: 32, radius: 12.5, unlockEnergy: 400 },
  { id: 4, name: '天際巔峰島', x: 32, y: 33, z: 28, radius: 14, unlockEnergy: 800 },
];

// Deterministic 2D hash in [0, 1]
function hash2D(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

// Smooth 2D value noise in [-1, 1]
function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;

  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  const ab = a + (b - a) * ux;
  const cd = c + (d - c) * ux;
  const val = ab + (cd - ab) * uz;
  return val * 2 - 1;
}

// Multi-octave fractal Brownian motion in roughly [-1, 1]
function fbm2D(x, z, octaves = 4) {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;

  for (let i = 0; i < octaves; i += 1) {
    value += amplitude * valueNoise2D(x * frequency, z * frequency);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return value / norm;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Smooth deterministic multi-octave island heightfield:
 * - Central archipelago with rolling hills, scenic ridges, gentle beaches
 * - Two smaller coastal islets
 * - Underwater seabed beyond the shoreline
 */
export function getTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);

  // Organic coastline modulation
  const coastNoise = fbm2D(x * 0.022 + 4.3, z * 0.022 - 2.1, 3);
  const effectiveDist = dist + coastNoise * 9.5;

  // Main island radial dome (radius ~54)
  const mainMask = 1 - smoothstep(10, 56, effectiveDist);
  const beachShelf = 1 - smoothstep(38, 58, effectiveDist);

  // Secondary scenic islets for archipelago silhouette
  const islet1Dist = Math.hypot(x - 54, z + 18);
  const islet1 = (1 - smoothstep(3, 19, islet1Dist)) * 6.8;

  const islet2Dist = Math.hypot(x + 50, z - 22);
  const islet2 = (1 - smoothstep(3, 18, islet2Dist)) * 6.2;

  // Multi-octave rolling hills & ridges
  const hills = fbm2D(x * 0.035, z * 0.035, 4);
  const ridgeRaw = 1 - Math.abs(fbm2D(x * 0.055 + 11.7, z * 0.055 - 8.4, 3));
  const ridges = ridgeRaw * ridgeRaw;

  // Gentle central highland plateau around origin so spawn & friend plaza feel welcoming
  const centralMeadow = (1 - smoothstep(0, 24, dist)) * 3.8;

  // Combine land elevation
  const landHeight =
    mainMask * (9.2 + hills * 4.6 + ridges * 4.4) +
    beachShelf * 1.4 +
    centralMeadow +
    islet1 +
    islet2;

  // Underwater seabed depth smoothly drops off outside the archipelago
  const seabed = -6.2 + fbm2D(x * 0.03 - 5.2, z * 0.03 + 7.1, 2) * 1.5;

  const total = seabed + landHeight * 1.15;
  return Number(total.toFixed(4));
}

/**
 * Computes the deck height of a specific sky island at (x, z), or null if outside its radius.
 */
export function getSkyIslandDeckHeight(island, x, z) {
  const dist = Math.hypot(x - island.x, z - island.z);
  if (dist > island.radius) return null;
  const t = dist / island.radius;
  const gentleDome = Math.max(0, (1 - t * t) * 0.85);
  return Number((island.y + gentleDome).toFixed(4));
}

/**
 * Returns the walkable / landable surface height at (x, z), accounting for
 * both the main island terrain AND the 4 sky islands when currentY is above
 * or near a sky island deck.
 */
export function getSurfaceHeight(x, z, currentY = Infinity) {
  let surfaceY = getTerrainHeight(x, z);

  for (const island of SKY_ISLANDS) {
    const deckY = getSkyIslandDeckHeight(island, x, z);
    if (deckY !== null && currentY >= deckY - 2.0) {
      if (deckY > surfaceY) {
        surfaceY = deckY;
      }
    }
  }

  return surfaceY;
}

/**
 * Returns unlocked sky island count (1..4) based on teamEnergy thresholds (0, 150, 400, 800).
 */
export function getIslandUnlockCount(teamEnergy = 0) {
  const energy = Number.isFinite(teamEnergy) ? teamEnergy : 0;
  let unlocked = 0;
  for (const island of SKY_ISLANDS) {
    if (energy >= island.unlockEnergy) {
      unlocked += 1;
    }
  }
  return Math.max(1, Math.min(SKY_ISLANDS.length, unlocked));
}

/**
 * Deterministic scenic anchor position on the main island for a friend's 3D avatar.
 * Always guaranteed to stand cleanly on dry land above WATER_LEVEL.
 */
export function getMemberAnchorPosition(index = 0, total = 1) {
  const safeTotal = Math.max(1, Math.floor(total));
  const safeIndex = Math.max(0, Math.floor(index));

  // Distribute teammates in a scenic arc around the central plaza
  const baseAngle = -Math.PI * 0.35 + (safeIndex / safeTotal) * Math.PI * 2;
  let radius = safeTotal <= 4 ? 14.5 + (safeIndex % 2) * 3.5 : 16 + (safeIndex % 3) * 3.2;

  let x = Math.cos(baseAngle) * radius;
  let z = Math.sin(baseAngle) * radius;
  let y = getTerrainHeight(x, z);

  // Pull inward if a spot ever falls near/below water
  while (y <= WATER_LEVEL + 0.8 && radius > 2) {
    radius -= 2.5;
    x = Math.cos(baseAngle) * radius;
    z = Math.sin(baseAngle) * radius;
    y = getTerrainHeight(x, z);
  }

  return {
    x: Number(x.toFixed(3)),
    y: Number(Math.max(y, WATER_LEVEL + 0.8).toFixed(3)),
    z: Number(z.toFixed(3)),
  };
}

// 8 glowing energy crystals: 4 across scenic main-island spots + 1 perched on each of the 4 sky islands
const MAIN_CRYSTAL_SEEDS = [
  { id: 'crystal-1', x: 16, z: 14, islandId: 0, color: '#38bdf8' },
  { id: 'crystal-2', x: -18, z: 12, islandId: 0, color: '#34d399' },
  { id: 'crystal-3', x: -15, z: -18, islandId: 0, color: '#fbbf24' },
  { id: 'crystal-4', x: 20, z: -15, islandId: 0, color: '#f472b6' },
];

const SKY_CRYSTAL_COLORS = ['#2dd4bf', '#a78bfa', '#fb7185', '#facc15'];

export const CRYSTAL_POSITIONS = [
  ...MAIN_CRYSTAL_SEEDS.map((seed) => {
    const groundY = Math.max(getTerrainHeight(seed.x, seed.z), WATER_LEVEL + 1.2);
    return {
      id: seed.id,
      x: seed.x,
      y: Number((groundY + 2.1).toFixed(3)),
      z: seed.z,
      islandId: seed.islandId,
      color: seed.color,
    };
  }),
  ...SKY_ISLANDS.map((island, idx) => ({
    id: `crystal-${idx + 5}`,
    x: island.x,
    y: Number((island.y + 2.6).toFixed(3)),
    z: island.z,
    islandId: island.id,
    color: SKY_CRYSTAL_COLORS[idx % SKY_CRYSTAL_COLORS.length],
  })),
];

// 4 Mystery Gate Arches / Cipher Pedestals (2 on main island trailheads + 2 on upper sky islands)
export const MYSTERY_GATES = [
  {
    chapterId: 1,
    name: '晨曦之門',
    x: 5,
    y: Number(Math.max(getTerrainHeight(5, -20), WATER_LEVEL + 1.0).toFixed(3)),
    z: -20,
    islandId: 0,
  },
  {
    chapterId: 2,
    name: '燃脂吊橋',
    x: -24,
    y: Number(Math.max(getTerrainHeight(-24, -12), WATER_LEVEL + 1.0).toFixed(3)),
    z: -12,
    islandId: 0,
  },
  {
    chapterId: 3,
    name: '星塵山巔',
    x: SKY_ISLANDS[2].x + 5,
    y: Number((SKY_ISLANDS[2].y + 0.5).toFixed(3)),
    z: SKY_ISLANDS[2].z - 4,
    islandId: 3,
  },
  {
    chapterId: 4,
    name: '天際聖殿',
    x: SKY_ISLANDS[3].x - 5,
    y: Number((SKY_ISLANDS[3].y + 0.5).toFixed(3)),
    z: SKY_ISLANDS[3].z - 4,
    islandId: 4,
  },
];

