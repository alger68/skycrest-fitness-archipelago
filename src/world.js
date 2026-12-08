import * as THREE from 'three';
import {
  WORLD_RADIUS,
  WATER_LEVEL,
  SKY_ISLANDS,
  CRYSTAL_POSITIONS,
  MYSTERY_GATES,
  getTerrainHeight,
  getIslandUnlockCount,
  getMemberAnchorPosition,
} from './terrain_math.js';

export const SKY_PRESETS = ['daylight', 'sunset', 'starlight'];

const SKY_CONFIGS = {
  daylight: {
    bg: 0x7dd3fc,
    fogColor: 0xbae6fd,
    fogDensity: 0.0042,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x4d7c4f,
    hemiIntensity: 1.05,
    sunColor: 0xfff7e6,
    sunIntensity: 1.45,
    sunPos: [58, 74, 34],
    celestialColor: 0xfff3b0,
    oceanColor: 0x1aa6c8,
    oceanEmissive: 0x072c3c,
    cloudColor: 0xffffff,
    cloudOpacity: 0.92,
    starOpacity: 0,
  },
  sunset: {
    bg: 0xf97316,
    fogColor: 0xfdba74,
    fogDensity: 0.0052,
    hemiSky: 0xffedd5,
    hemiGround: 0x4c2b4f,
    hemiIntensity: 0.9,
    sunColor: 0xff9e5e,
    sunIntensity: 1.55,
    sunPos: [-72, 26, -42],
    celestialColor: 0xff6b35,
    oceanColor: 0x2b4c7e,
    oceanEmissive: 0x2a1428,
    cloudColor: 0xffd6b3,
    cloudOpacity: 0.88,
    starOpacity: 0.25,
  },
  starlight: {
    bg: 0x0b1226,
    fogColor: 0x131d3a,
    fogDensity: 0.0058,
    hemiSky: 0x6366f1,
    hemiGround: 0x111827,
    hemiIntensity: 0.65,
    sunColor: 0xc7d2fe,
    sunIntensity: 0.95,
    sunPos: [44, 66, -48],
    celestialColor: 0xe2e8f0,
    oceanColor: 0x11254a,
    oceanEmissive: 0x061026,
    cloudColor: 0x334155,
    cloudOpacity: 0.62,
    starOpacity: 0.95,
  },
};

// Simple deterministic PRNG for foliage/rock/cloud placement
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function colorForElevation(y, outColor) {
  if (y < -2.2) {
    outColor.setHex(0x16425b);
  } else if (y < 0.25) {
    outColor.setHex(0xc9b48a);
  } else if (y < 1.9) {
    outColor.setHex(0xe8d5a3);
  } else if (y < 5.6) {
    outColor.setHex(0x4ea854);
  } else if (y < 9.2) {
    outColor.setHex(0x3f8f4e);
  } else if (y < 11.8) {
    outColor.setHex(0x6e8b63);
  } else if (y < 14.0) {
    outColor.setHex(0x8b939c);
  } else {
    outColor.setHex(0xedf4fa);
  }
}

export function createWorld(scene) {
  const root = new THREE.Group();
  root.name = 'SkycrestWorld';
  scene.add(root);

  const rand = mulberry32(202607);

  // --- Lights & Sky Elements ---
  const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x4d7c4f, 1.05);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff7e6, 1.45);
  dirLight.position.set(58, 74, 34);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 10;
  dirLight.shadow.camera.far = 220;
  const shadowExtent = 75;
  dirLight.shadow.camera.left = -shadowExtent;
  dirLight.shadow.camera.right = shadowExtent;
  dirLight.shadow.camera.top = shadowExtent;
  dirLight.shadow.camera.bottom = -shadowExtent;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  // Celestial orb (Sun / Moon)
  const celestialMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false });
  const celestialMesh = new THREE.Mesh(new THREE.SphereGeometry(7.5, 16, 16), celestialMat);
  celestialMesh.position.set(58 * 1.8, 74 * 1.4, 34 * 1.8);
  root.add(celestialMesh);

  // Starfield dome
  const starCount = 520;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(0.12 + rand() * 0.88);
    const r = 185 + rand() * 35;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xf8fafc,
    size: 1.5,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const starField = new THREE.Points(starGeo, starMat);
  root.add(starField);

  // --- Main Island Terrain Mesh ---
  const terrainSize = WORLD_RADIUS * 2;
  const terrainSegments = 104;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegments, terrainSegments);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i += 1) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = getTerrainHeight(vx, vz);
    posAttr.setY(i, vy);
    colorForElevation(vy, tmpColor);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // --- Animated Ocean Mesh ---
  const oceanGeo = new THREE.PlaneGeometry(WORLD_RADIUS * 3.4, WORLD_RADIUS * 3.4, 44, 44);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanPosAttr = oceanGeo.attributes.position;
  const oceanBaseCoords = new Float32Array(oceanPosAttr.count * 2);
  for (let i = 0; i < oceanPosAttr.count; i += 1) {
    oceanBaseCoords[i * 2] = oceanPosAttr.getX(i);
    oceanBaseCoords[i * 2 + 1] = oceanPosAttr.getZ(i);
  }
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x1aa6c8,
    emissive: 0x072c3c,
    roughness: 0.28,
    metalness: 0.18,
    transparent: true,
    opacity: 0.84,
    flatShading: true,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = WATER_LEVEL;
  oceanMesh.receiveShadow = true;
  root.add(oceanMesh);

  // --- Instanced Pine Trees & Rocks (low draw calls for mobile 60fps) ---
  const treeSpots = [];
  for (let attempt = 0; attempt < 320 && treeSpots.length < 78; attempt += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = 11 + rand() * 44;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const ty = getTerrainHeight(tx, tz);
    // Keep trees off beaches, peaks, and central member ring
    if (ty < 2.4 || ty > 10.6) continue;
    if (radius > 12.5 && radius < 20.5) continue;
    treeSpots.push({ x: tx, y: ty, z: tz, scale: 0.75 + rand() * 0.65, rot: rand() * Math.PI * 2 });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.4, 6);
  trunkGeo.translate(0, 0.7, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c4f2b, roughness: 0.95, flatShading: true });
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);

  const foliageGeo = new THREE.ConeGeometry(1.15, 3.1, 7);
  foliageGeo.translate(0, 2.55, 0);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d7a47, roughness: 0.85, flatShading: true });
  const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, treeSpots.length);
  foliageInst.castShadow = true;

  const dummy = new THREE.Object3D();
  treeSpots.forEach((spot, i) => {
    dummy.position.set(spot.x, spot.y - 0.15, spot.z);
    dummy.rotation.set(0, spot.rot, 0);
    dummy.scale.setScalar(spot.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    foliageInst.setMatrixAt(i, dummy.matrix);
  });
  root.add(trunkInst, foliageInst);

  // Rocks
  const rockSpots = [];
  for (let attempt = 0; attempt < 180 && rockSpots.length < 40; attempt += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = 8 + rand() * 52;
    const rx = Math.cos(angle) * radius;
    const rz = Math.sin(angle) * radius;
    const ry = getTerrainHeight(rx, rz);
    if (ry < 0.8 || ry > 13.5) continue;
    rockSpots.push({
      x: rx,
      y: ry,
      z: rz,
      sx: 0.55 + rand() * 0.9,
      sy: 0.4 + rand() * 0.65,
      sz: 0.55 + rand() * 0.9,
      rotY: rand() * Math.PI * 2,
    });
  }
  const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x808b96, roughness: 0.92, flatShading: true });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
  rockSpots.forEach((spot, i) => {
    dummy.position.set(spot.x, spot.y + 0.1, spot.z);
    dummy.rotation.set(rand() * 0.4, spot.rotY, rand() * 0.4);
    dummy.scale.set(spot.sx, spot.sy, spot.sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  });
  root.add(rockInst);

  // --- Drifting Low-Poly Clouds ---
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92,
    flatShading: true,
  });
  const puffGeo = new THREE.DodecahedronGeometry(2.6, 0);
  const clouds = [];
  for (let i = 0; i < 14; i += 1) {
    const cloudGroup = new THREE.Group();
    const puffs = 3 + (i % 2);
    for (let p = 0; p < puffs; p += 1) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set((p - (puffs - 1) / 2) * 2.4, (p % 2) * 0.7, (rand() - 0.5) * 1.4);
      const s = 0.75 + (p === 1 ? 0.45 : rand() * 0.25);
      puff.scale.set(s * 1.2, s * 0.75, s);
      cloudGroup.add(puff);
    }
    cloudGroup.position.set(
      (rand() - 0.5) * WORLD_RADIUS * 2.2,
      38 + rand() * 16,
      (rand() - 0.5) * WORLD_RADIUS * 2.2
    );
    root.add(cloudGroup);
    clouds.push({
      group: cloudGroup,
      speed: 1.2 + rand() * 1.6,
      baseY: cloudGroup.position.y,
      phase: rand() * Math.PI * 2,
    });
  }

  // --- 4 Floating Sky Islands ---
  const skyIslandEntries = [];
  const islandColors = [0x38bdf8, 0x34d399, 0xa78bfa, 0xfbbf24];

  SKY_ISLANDS.forEach((island, idx) => {
    const group = new THREE.Group();
    group.position.set(island.x, island.y, island.z);

    // Top deck
    const deckGeo = new THREE.CylinderGeometry(island.radius, island.radius * 0.84, 1.8, 14);
    deckGeo.translate(0, -0.4, 0);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x52b768,
      emissive: 0x0b2a1c,
      roughness: 0.78,
      flatShading: true,
      transparent: true,
      opacity: 1,
    });
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.receiveShadow = true;
    group.add(deckMesh);

    // Underside floating rock cone
    const underGeo = new THREE.ConeGeometry(island.radius * 0.84, island.radius * 0.92, 10);
    underGeo.rotateX(Math.PI);
    underGeo.translate(0, -1.3 - island.radius * 0.46, 0);
    const underMat = new THREE.MeshStandardMaterial({
      color: 0x6b7280,
      roughness: 0.92,
      flatShading: true,
      transparent: true,
      opacity: 1,
    });
    const underMesh = new THREE.Mesh(underGeo, underMat);
    group.add(underMesh);

    // Glowing energy rim ring
    const accentHex = islandColors[idx % islandColors.length];
    const rimGeo = new THREE.TorusGeometry(island.radius * 0.97, 0.24, 8, 28);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.85,
      roughness: 0.3,
      transparent: true,
      opacity: 0.95,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.position.y = 0.55;
    group.add(rimMesh);

    // Beacon light pillar (shown when unlocked)
    const beaconGeo = new THREE.CylinderGeometry(0.45, 1.5, 22, 10, 1, true);
    beaconGeo.translate(0, 11.5, 0);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
    group.add(beaconMesh);

    // Energy bridge ribbon from central island skyward to this sky island
    const startVec = new THREE.Vector3(island.x * 0.32, Math.max(getTerrainHeight(island.x * 0.32, island.z * 0.32) + 1.2, 4), island.z * 0.32);
    const endVec = new THREE.Vector3(island.x, island.y + 0.2, island.z);
    const midVec = startVec.clone().lerp(endVec, 0.5);
    midVec.y += 4.5;
    const bridgeCurve = new THREE.QuadraticBezierCurve3(startVec, midVec, endVec);
    const bridgeGeo = new THREE.TubeGeometry(bridgeCurve, 18, 0.22, 6, false);
    const bridgeMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const bridgeMesh = new THREE.Mesh(bridgeGeo, bridgeMat);
    root.add(bridgeMesh);

    root.add(group);
    skyIslandEntries.push({
      data: island,
      group,
      deckMat,
      underMat,
      rimMat,
      beaconMesh,
      bridgeMesh,
      accentHex,
      unlocked: idx === 0,
      phase: idx * 1.4,
    });
  });

  function applyIslandUnlockState(unlockedCount) {
    skyIslandEntries.forEach((entry, idx) => {
      const isUnlocked = idx < unlockedCount;
      entry.unlocked = isUnlocked;
      if (isUnlocked) {
        entry.deckMat.color.setHex(0x52b768);
        entry.deckMat.emissive.setHex(0x113622);
        entry.deckMat.opacity = 1.0;
        entry.underMat.color.setHex(0x6e7b8b);
        entry.underMat.opacity = 1.0;
        entry.rimMat.color.setHex(entry.accentHex);
        entry.rimMat.emissive.setHex(entry.accentHex);
        entry.rimMat.emissiveIntensity = 0.9;
        entry.rimMat.opacity = 0.95;
        entry.beaconMesh.visible = true;
        entry.bridgeMesh.visible = true;
      } else {
        entry.deckMat.color.setHex(0x64748b);
        entry.deckMat.emissive.setHex(0x0f172a);
        entry.deckMat.opacity = 0.48;
        entry.underMat.color.setHex(0x475569);
        entry.underMat.opacity = 0.42;
        entry.rimMat.color.setHex(0x94a3b8);
        entry.rimMat.emissive.setHex(0x1e293b);
        entry.rimMat.emissiveIntensity = 0.15;
        entry.rimMat.opacity = 0.35;
        entry.beaconMesh.visible = false;
        entry.bridgeMesh.visible = false;
      }
    });
  }
  applyIslandUnlockState(1);

  // --- 8 Rotating Glowing Energy Crystals ---
  const crystalGeo = new THREE.OctahedronGeometry(0.92, 0);
  const crystalRingGeo = new THREE.TorusGeometry(1.15, 0.08, 6, 18);
  const crystalMeshes = [];

  CRYSTAL_POSITIONS.forEach((c, idx) => {
    const color = new THREE.Color(c.color);
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.78,
      roughness: 0.18,
      metalness: 0.25,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(crystalGeo, mat);
    mesh.scale.set(0.75, 1.45, 0.75);
    mesh.position.set(c.x, c.y, c.z);
    mesh.userData = {
      type: 'crystal',
      crystalId: c.id,
      islandId: c.islandId,
      baseY: c.y,
      phase: idx * 0.85,
      collected: false,
    };

    const haloMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(crystalRingGeo, haloMat);
    halo.rotation.x = Math.PI / 2;
    mesh.add(halo);

    root.add(mesh);
    crystalMeshes.push(mesh);
  });

  // --- Adventure Trail Stepping Stones (Camp -> Ch.1 & Ch.2 Mystery Gates) ---
  const trailGroup = new THREE.Group();
  trailGroup.name = 'AdventureTrail';
  root.add(trailGroup);

  const stoneGeo = new THREE.CylinderGeometry(0.95, 1.15, 0.22, 8);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xd6cfc2,
    roughness: 0.85,
    flatShading: true,
  });
  const stoneGlowGeo = new THREE.TorusGeometry(0.72, 0.06, 6, 16);
  stoneGlowGeo.rotateX(Math.PI / 2);
  const trailGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Trail 1: Camp (0, 0) -> Chapter 1 Mystery Gate (5, -20)
  const trailPaths = [
    { start: [0, -2], ctrl: [1.2, -10.5], end: [4.6, -17.8], steps: 7 },
    { start: [-3, -1], ctrl: [-12.5, -5.5], end: [-21.5, -10.8], steps: 6 },
  ];
  const trailLanterns = [];
  const lanternPostGeo = new THREE.CylinderGeometry(0.08, 0.12, 1.35, 6);
  const lanternPostMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.9, flatShading: true });
  const lanternBulbGeo = new THREE.OctahedronGeometry(0.24, 0);
  const lanternBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    flatShading: true,
  });

  trailPaths.forEach((path) => {
    for (let s = 0; s < path.steps; s += 1) {
      const u = (s + 0.5) / path.steps;
      const inv = 1 - u;
      const sx = inv * inv * path.start[0] + 2 * inv * u * path.ctrl[0] + u * u * path.end[0];
      const sz = inv * inv * path.start[1] + 2 * inv * u * path.ctrl[1] + u * u * path.end[1];
      const sy = Math.max(getTerrainHeight(sx, sz), WATER_LEVEL + 0.5);

      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      stone.position.set(sx, sy + 0.06, sz);
      stone.receiveShadow = true;
      trailGroup.add(stone);

      const ring = new THREE.Mesh(stoneGlowGeo, trailGlowMat);
      ring.position.set(sx, sy + 0.2, sz);
      trailGroup.add(ring);

      if (s % 2 === 1) {
        const post = new THREE.Mesh(lanternPostGeo, lanternPostMat);
        post.position.set(sx + 1.35, sy + 0.65, sz);
        trailGroup.add(post);

        const bulb = new THREE.Mesh(lanternBulbGeo, lanternBulbMat);
        bulb.position.set(sx + 1.35, sy + 1.48, sz);
        trailGroup.add(bulb);
        trailLanterns.push({ bulb, baseY: sy + 1.48, phase: s * 1.1 });
      }
    }
  });

  // --- 4 Stylized 3D Mystery Gate Arches / Cipher Pedestals ---
  const mysteryGroupRoot = new THREE.Group();
  mysteryGroupRoot.name = 'MysteryGates';
  root.add(mysteryGroupRoot);

  const gatePedestalGeo = new THREE.CylinderGeometry(2.35, 2.7, 0.45, 10);
  const gatePillarGeo = new THREE.BoxGeometry(0.62, 3.7, 0.62);
  const gateArchGeo = new THREE.TorusGeometry(1.65, 0.32, 6, 16, Math.PI);
  const gateRuneGeo = new THREE.OctahedronGeometry(0.64, 0);
  const gateCipherRingGeo = new THREE.TorusGeometry(1.06, 0.08, 6, 20);
  const gateBeamGeo = new THREE.CylinderGeometry(0.32, 1.15, 24, 10, 1, true);
  gateBeamGeo.translate(0, 12.2, 0);
  const gateHitGeo = new THREE.CylinderGeometry(2.2, 2.2, 4.6, 8);

  const mysteryGateEntries = [];
  const mysteryGateMap = new Map();

  function tagMysteryInteractable(obj, chapterId, name) {
    obj.userData = { type: 'mystery', chapterId, name };
    obj.traverse((child) => {
      child.userData = { type: 'mystery', chapterId, name };
    });
  }

  MYSTERY_GATES.forEach((gate, idx) => {
    const group = new THREE.Group();
    group.position.set(gate.x, gate.y, gate.z);
    group.lookAt(0, gate.y, 0);

    const stoneArchMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      emissive: 0x1e1b4b,
      emissiveIntensity: 0.2,
      roughness: 0.78,
      flatShading: true,
    });

    const pedestal = new THREE.Mesh(gatePedestalGeo, stoneArchMat);
    pedestal.position.y = 0.22;
    pedestal.receiveShadow = true;
    group.add(pedestal);

    const leftPillar = new THREE.Mesh(gatePillarGeo, stoneArchMat);
    leftPillar.position.set(-1.65, 2.05, 0);
    leftPillar.castShadow = true;
    group.add(leftPillar);

    const rightPillar = new THREE.Mesh(gatePillarGeo, stoneArchMat);
    rightPillar.position.set(1.65, 2.05, 0);
    rightPillar.castShadow = true;
    group.add(rightPillar);

    const archTop = new THREE.Mesh(gateArchGeo, stoneArchMat);
    archTop.position.set(0, 3.85, 0);
    archTop.castShadow = true;
    group.add(archTop);

    const runeMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.3,
      flatShading: true,
    });
    const runeCore = new THREE.Mesh(gateRuneGeo, runeMat);
    runeCore.position.set(0, 2.35, 0);
    runeCore.scale.set(0.85, 1.35, 0.85);
    group.add(runeCore);

    const cipherRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const cipherRing = new THREE.Mesh(gateCipherRingGeo, cipherRingMat);
    cipherRing.position.set(0, 2.35, 0);
    group.add(cipherRing);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beamMesh = new THREE.Mesh(gateBeamGeo, beamMat);
    beamMesh.visible = false;
    group.add(beamMesh);

    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const hitMesh = new THREE.Mesh(gateHitGeo, hitMat);
    hitMesh.position.y = 2.3;
    group.add(hitMesh);

    tagMysteryInteractable(group, gate.chapterId, gate.name);
    mysteryGroupRoot.add(group);

    const entry = {
      chapterId: gate.chapterId,
      data: gate,
      group,
      stoneArchMat,
      runeCore,
      runeMat,
      cipherRing,
      cipherRingMat,
      beamMesh,
      beamMat,
      solved: false,
      phase: idx * 1.25,
    };
    mysteryGateEntries.push(entry);
    mysteryGateMap.set(gate.chapterId, entry);
  });

  function applyMysterySolvedState(solvedChapters) {
    const solvedSet = new Set(Array.isArray(solvedChapters) ? solvedChapters.map(Number) : []);
    mysteryGateEntries.forEach((entry) => {
      const isSolved = solvedSet.has(entry.chapterId);
      entry.solved = isSolved;
      if (isSolved) {
        entry.stoneArchMat.color.setHex(0xe2e8f0);
        entry.stoneArchMat.emissive.setHex(0x0ea5e9);
        entry.stoneArchMat.emissiveIntensity = 0.25;
        entry.runeMat.color.setHex(0xfde047);
        entry.runeMat.emissive.setHex(0xfbbf24);
        entry.runeMat.emissiveIntensity = 1.2;
        entry.cipherRingMat.color.setHex(0x22d3ee);
        entry.beamMat.color.setHex(0xfbbf24);
        entry.beamMesh.visible = true;
      } else {
        entry.stoneArchMat.color.setHex(0x475569);
        entry.stoneArchMat.emissive.setHex(0x1e1b4b);
        entry.stoneArchMat.emissiveIntensity = 0.2;
        entry.runeMat.color.setHex(0xa855f7);
        entry.runeMat.emissive.setHex(0x9333ea);
        entry.runeMat.emissiveIntensity = 0.85;
        entry.cipherRingMat.color.setHex(0xf59e0b);
        entry.beamMesh.visible = false;
      }
    });
  }
  applyMysterySolvedState([]);

  // --- Hovering 3D Weekly Boss Monster ---
  const BOSS_BASE_POS = new THREE.Vector3(0, 26, -12);
  const bossGroup = new THREE.Group();
  bossGroup.name = 'WeeklyBoss';
  bossGroup.position.copy(BOSS_BASE_POS);
  root.add(bossGroup);

  const bossBodyGroup = new THREE.Group();
  bossGroup.add(bossBodyGroup);

  const bossCoreMat = new THREE.MeshStandardMaterial({
    color: 0x1e1b4b,
    emissive: 0xa855f7,
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.45,
    flatShading: true,
  });
  const bossCoreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(3.15, 0), bossCoreMat);
  bossBodyGroup.add(bossCoreMesh);

  // Crown spikes for stylized boss silhouette (hidden when purified into trophy crystal)
  const bossSpikesGroup = new THREE.Group();
  const bossSpikeGeo = new THREE.ConeGeometry(0.65, 2.2, 5);
  const bossSpikeMat = new THREE.MeshStandardMaterial({
    color: 0x312e81,
    emissive: 0xa855f7,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    flatShading: true,
  });
  const spikeOffsets = [
    [-1.4, 2.7, 0, 0, 0, 0.35],
    [1.4, 2.7, 0, 0, 0, -0.35],
    [0, 3.1, -1.1, -0.3, 0, 0],
    [0, -2.9, 0, Math.PI, 0, 0],
  ];
  spikeOffsets.forEach(([sx, sy, sz, rx, ry, rz]) => {
    const spike = new THREE.Mesh(bossSpikeGeo, bossSpikeMat);
    spike.position.set(sx, sy, sz);
    spike.rotation.set(rx, ry, rz);
    bossSpikesGroup.add(spike);
  });
  bossBodyGroup.add(bossSpikesGroup);

  // Two menacing glowing eyes
  const bossEyesGroup = new THREE.Group();
  const bossEyeGeo = new THREE.OctahedronGeometry(0.46, 0);
  const bossEyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const leftEye = new THREE.Mesh(bossEyeGeo, bossEyeMat);
  leftEye.position.set(-1.1, 0.45, 2.55);
  leftEye.scale.set(1.25, 0.65, 0.7);
  leftEye.rotation.z = -0.25;
  const rightEye = new THREE.Mesh(bossEyeGeo, bossEyeMat);
  rightEye.position.set(1.1, 0.45, 2.55);
  rightEye.scale.set(1.25, 0.65, 0.7);
  rightEye.rotation.z = 0.25;
  bossEyesGroup.add(leftEye, rightEye);
  bossBodyGroup.add(bossEyesGroup);

  // Two counter-rotating dark-energy rings
  const bossRing1Mat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bossRing1 = new THREE.Mesh(new THREE.TorusGeometry(4.75, 0.22, 8, 28), bossRing1Mat);
  bossRing1.rotation.set(Math.PI * 0.38, 0.25, 0);
  bossGroup.add(bossRing1);

  const bossRing2Mat = new THREE.MeshBasicMaterial({
    color: 0xec4899,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bossRing2 = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.15, 6, 32), bossRing2Mat);
  bossRing2.rotation.set(-Math.PI * 0.32, -0.35, 0.4);
  bossGroup.add(bossRing2);

  // Purified golden victory halo & trophy light column (shown when boss defeated)
  const bossVictoryHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bossVictoryHalo = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.22, 8, 32), bossVictoryHaloMat);
  bossVictoryHalo.rotation.x = Math.PI / 2;
  bossVictoryHalo.position.y = 3.2;
  bossVictoryHalo.visible = false;
  bossGroup.add(bossVictoryHalo);

  // Forgiving invisible tap hitbox for mobile raycasting
  const bossHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(5.6, 10, 10),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  bossGroup.add(bossHitMesh);

  function tagBossInteractable() {
    bossGroup.userData = { type: 'boss' };
    bossGroup.traverse((child) => {
      child.userData = { type: 'boss' };
    });
  }
  tagBossInteractable();

  const bossState = {
    color: new THREE.Color('#a855f7'),
    hpRatio: 1,
    defeated: false,
    hitFlashRemaining: 0,
    hitFlashDuration: 0.45,
    hitIsCrit: false,
  };

  function applyBossVisuals() {
    if (bossState.defeated) {
      bossCoreMat.color.setHex(0xfbbf24);
      bossCoreMat.emissive.setHex(0xfde047);
      bossCoreMat.emissiveIntensity = 1.05;
      bossCoreMesh.scale.set(0.85, 1.35, 0.85);
      bossSpikesGroup.visible = false;
      bossEyesGroup.visible = false;
      bossRing1Mat.color.setHex(0xfde047);
      bossRing1Mat.opacity = 0.72;
      bossRing2Mat.color.setHex(0x38bdf8);
      bossRing2Mat.opacity = 0.55;
      bossVictoryHalo.visible = true;
    } else {
      const auraScale = 0.35 + bossState.hpRatio * 0.75;
      bossCoreMat.color.setHex(0x1e1b4b);
      bossCoreMat.emissive.copy(bossState.color);
      bossCoreMat.emissiveIntensity = 0.45 + bossState.hpRatio * 0.65;
      bossCoreMesh.scale.set(1, 1, 1);
      bossSpikesGroup.visible = true;
      bossSpikeMat.emissive.copy(bossState.color);
      bossSpikeMat.emissiveIntensity = 0.35 + bossState.hpRatio * 0.45;
      bossEyesGroup.visible = true;
      bossRing1Mat.color.copy(bossState.color);
      bossRing1Mat.opacity = 0.35 + auraScale * 0.5;
      bossRing2Mat.color.copy(bossState.color).offsetHSL(0.08, 0.1, 0.1);
      bossRing2Mat.opacity = 0.25 + auraScale * 0.45;
      bossVictoryHalo.visible = false;
    }
  }
  applyBossVisuals();

  // --- 3D Friend Avatars ---
  const avatarGroupRoot = new THREE.Group();
  avatarGroupRoot.name = 'FriendAvatars';
  root.add(avatarGroupRoot);

  const memberAvatarMap = new Map(); // memberId -> entry

  // Shared geometries for stylized low-poly friend avatars
  const avatarPedestalGeo = new THREE.CylinderGeometry(1.05, 1.2, 0.22, 12);
  const avatarBodyGeo = new THREE.CylinderGeometry(0.42, 0.62, 1.35, 8);
  const avatarArmGeo = new THREE.CylinderGeometry(0.12, 0.1, 0.72, 6);
  const avatarHeadGeo = new THREE.DodecahedronGeometry(0.48, 0);
  const avatarBandGeo = new THREE.TorusGeometry(0.44, 0.09, 6, 14);
  const avatarRingGeo = new THREE.TorusGeometry(1.35, 0.1, 8, 24);
  const avatarSosGeo = new THREE.OctahedronGeometry(0.38, 0);
  const avatarHitGeo = new THREE.CylinderGeometry(1.25, 1.25, 3.4, 8);

  function tagInteractable(obj, memberId, memberName) {
    obj.userData = { type: 'member', memberId, memberName };
    obj.traverse((child) => {
      child.userData = { type: 'member', memberId, memberName };
    });
  }

  function createMemberAvatar(member) {
    const group = new THREE.Group();
    const color = new THREE.Color(member.avatarColor || '#38bdf8');

    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.7,
      flatShading: true,
    });
    const pedestal = new THREE.Mesh(avatarPedestalGeo, pedestalMat);
    pedestal.position.y = 0.11;
    group.add(pedestal);

    const bodyGroup = new THREE.Group();
    group.add(bodyGroup);

    const bodyMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.14,
      roughness: 0.55,
      flatShading: true,
    });
    const body = new THREE.Mesh(avatarBodyGeo, bodyMat);
    body.position.y = 0.92;
    body.castShadow = true;
    bodyGroup.add(body);

    const leftArm = new THREE.Mesh(avatarArmGeo, bodyMat);
    leftArm.position.set(-0.56, 1.15, 0);
    leftArm.rotation.z = 0.22;
    bodyGroup.add(leftArm);

    const rightArm = new THREE.Mesh(avatarArmGeo, bodyMat);
    rightArm.position.set(0.56, 1.15, 0);
    rightArm.rotation.z = -0.22;
    bodyGroup.add(rightArm);

    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfde6cd,
      roughness: 0.65,
      flatShading: true,
    });
    const head = new THREE.Mesh(avatarHeadGeo, headMat);
    head.position.y = 1.98;
    head.castShadow = true;
    bodyGroup.add(head);

    const bandMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });
    const band = new THREE.Mesh(avatarBandGeo, bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 2.12;
    bodyGroup.add(band);

    // Status ring around feet/waist
    const statusRingMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const statusRing = new THREE.Mesh(avatarRingGeo, statusRingMat);
    statusRing.rotation.x = Math.PI / 2;
    statusRing.position.y = 0.32;
    group.add(statusRing);

    // Floating SOS beacon diamond (visible when stuck)
    const sosMat = new THREE.MeshStandardMaterial({
      color: 0xff5a5f,
      emissive: 0xff3b30,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      flatShading: true,
    });
    const sosBeacon = new THREE.Mesh(avatarSosGeo, sosMat);
    sosBeacon.position.y = 3.15;
    sosBeacon.scale.set(0.85, 1.35, 0.85);
    sosBeacon.visible = false;
    group.add(sosBeacon);

    // Invisible tap/click hitbox for forgiving mobile raycasting
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const hitMesh = new THREE.Mesh(avatarHitGeo, hitMat);
    hitMesh.position.y = 1.7;
    group.add(hitMesh);

    tagInteractable(group, member.id, member.name || '');

    avatarGroupRoot.add(group);
    return {
      memberId: member.id,
      group,
      bodyGroup,
      leftArm,
      rightArm,
      bodyMat,
      bandMat,
      statusRing,
      statusRingMat,
      sosBeacon,
      isStuck: false,
      baseY: 0,
      phase: Math.random() * Math.PI * 2,
    };
  }

  function syncTeamState(room) {
    if (!room) return;

    // 1. Update sky islands unlocked state
    const unlockedCount = getIslandUnlockCount(room.teamEnergy ?? 0);
    applyIslandUnlockState(unlockedCount);

    // 2. Sync friend avatars
    const members = Array.isArray(room.members) ? room.members : [];
    const activeIds = new Set(members.map((m) => m.id));

    for (const [id, entry] of memberAvatarMap.entries()) {
      if (!activeIds.has(id)) {
        avatarGroupRoot.remove(entry.group);
        memberAvatarMap.delete(id);
      }
    }

    members.forEach((member, idx) => {
      let entry = memberAvatarMap.get(member.id);
      if (!entry) {
        entry = createMemberAvatar(member);
        memberAvatarMap.set(member.id, entry);
      }

      const anchor = getMemberAnchorPosition(idx, members.length);
      entry.group.position.set(anchor.x, anchor.y, anchor.z);
      entry.baseY = anchor.y;

      // Face gently toward the center plaza
      entry.group.lookAt(0, anchor.y, 0);

      // Update color if changed
      if (member.avatarColor) {
        entry.bodyMat.color.set(member.avatarColor);
        entry.bodyMat.emissive.set(member.avatarColor);
        entry.bandMat.color.set(member.avatarColor);
        entry.bandMat.emissive.set(member.avatarColor);
      }

      const stuck = Boolean(member.isStuck || member.autoStuck || member.isManualStuck);
      entry.isStuck = stuck;
      entry.sosBeacon.visible = stuck;

      if (stuck) {
        entry.statusRingMat.color.setHex(0xff5a5f);
      } else {
        entry.statusRingMat.color.setHex(0x34d399);
      }

      tagInteractable(entry.group, member.id, member.name || '');
    });

    // 3. Sync Mystery Gates solved state & discovered relics/crystals
    if (room.mysteries) {
      applyMysterySolvedState(room.mysteries.solvedChapters);

      const discoveredSet = new Set(
        Array.isArray(room.mysteries.discoveredRelics) ? room.mysteries.discoveredRelics : []
      );
      crystalMeshes.forEach((mesh) => {
        if (discoveredSet.has(mesh.userData.crystalId)) {
          mesh.userData.collected = true;
          mesh.visible = false;
        }
      });
    }

    // 4. Sync Hovering 3D Weekly Boss state
    if (room.weeklyBoss) {
      const wb = room.weeklyBoss;
      bossState.color.set(wb.color || '#a855f7');
      const maxHp = Math.max(1, Number(wb.maxHp) || 400);
      const currentHp = Math.max(0, Number(wb.currentHp) || 0);
      bossState.hpRatio = Math.max(0, Math.min(1, currentHp / maxHp));
      bossState.defeated = Boolean(wb.defeated);
      if (bossState.hitFlashRemaining <= 0) {
        applyBossVisuals();
      }
    }
  }

  // --- Cheer Particle Bursts ---
  const particleGeo = new THREE.OctahedronGeometry(0.22, 0);
  const activeBursts = [];

  function triggerCheerBurst(memberId, emojiColor = '#fbbf24') {
    const entry = memberAvatarMap.get(memberId);
    const origin = entry
      ? entry.group.position.clone().add(new THREE.Vector3(0, 1.9, 0))
      : new THREE.Vector3(0, getTerrainHeight(0, 0) + 2.2, 0);

    const primaryColor = new THREE.Color(emojiColor || '#fbbf24');
    const goldColor = new THREE.Color(0xfef08a);
    const particles = [];

    for (let i = 0; i < 16; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? goldColor : primaryColor,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(particleGeo, mat);
      mesh.position.copy(origin);
      const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.35;
      const speed = 1.6 + Math.random() * 2.2;
      root.add(mesh);

      particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * speed,
        vy: 3.2 + Math.random() * 2.8,
        vz: Math.sin(angle) * speed,
        spin: (Math.random() - 0.5) * 6,
      });
    }

    activeBursts.push({
      age: 0,
      duration: 1.75,
      particles,
    });
  }

  // --- Sky Preset Switcher ---
  let activeSkyPreset = 'daylight';

  function setSkyPreset(presetName) {
    const validPreset = SKY_PRESETS.includes(presetName) ? presetName : 'daylight';
    activeSkyPreset = validPreset;
    const cfg = SKY_CONFIGS[validPreset];

    scene.background = new THREE.Color(cfg.bg);
    scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);

    hemiLight.color.setHex(cfg.hemiSky);
    hemiLight.groundColor.setHex(cfg.hemiGround);
    hemiLight.intensity = cfg.hemiIntensity;

    dirLight.color.setHex(cfg.sunColor);
    dirLight.intensity = cfg.sunIntensity;
    dirLight.position.set(cfg.sunPos[0], cfg.sunPos[1], cfg.sunPos[2]);

    celestialMat.color.setHex(cfg.celestialColor);
    celestialMesh.position.set(cfg.sunPos[0] * 1.8, cfg.sunPos[1] * 1.35, cfg.sunPos[2] * 1.8);

    oceanMat.color.setHex(cfg.oceanColor);
    oceanMat.emissive.setHex(cfg.oceanEmissive);

    cloudMat.color.setHex(cfg.cloudColor);
    cloudMat.opacity = cfg.cloudOpacity;

    starMat.opacity = cfg.starOpacity;
    starField.visible = cfg.starOpacity > 0.01;

    return activeSkyPreset;
  }

  // Apply initial preset
  setSkyPreset('daylight');

  // --- Per-frame Animation Update ---
  function update(dt = 0.016, elapsed = 0) {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const t = elapsed || 0;

    // 1. Ocean gentle waves
    const oceanPos = oceanGeo.attributes.position;
    for (let i = 0; i < oceanPos.count; i += 1) {
      const bx = oceanBaseCoords[i * 2];
      const bz = oceanBaseCoords[i * 2 + 1];
      const wave =
        Math.sin(bx * 0.09 + t * 1.35) * 0.24 +
        Math.cos(bz * 0.08 + t * 1.05) * 0.2;
      oceanPos.setY(i, wave);
    }
    oceanPos.needsUpdate = true;

    // 2. Drifting low-poly clouds
    const wrapLimit = WORLD_RADIUS * 1.45;
    for (let i = 0; i < clouds.length; i += 1) {
      const c = clouds[i];
      c.group.position.x += c.speed * safeDt;
      if (c.group.position.x > wrapLimit) {
        c.group.position.x = -wrapLimit;
      }
      c.group.position.y = c.baseY + Math.sin(t * 0.5 + c.phase) * 0.65;
    }

    // 3. Sky islands subtle hover & beacon shimmer
    for (let i = 0; i < skyIslandEntries.length; i += 1) {
      const island = skyIslandEntries[i];
      const bobAmp = island.unlocked ? 0.32 : 0.12;
      island.group.position.y = island.data.y + Math.sin(t * 0.8 + island.phase) * bobAmp;
      if (island.unlocked) {
        island.beaconMesh.material.opacity = 0.16 + Math.sin(t * 2.2 + island.phase) * 0.07;
      }
    }

    // 4. Rotating glowing crystals
    for (let i = 0; i < crystalMeshes.length; i += 1) {
      const mesh = crystalMeshes[i];
      if (!mesh.visible || mesh.userData.collected) continue;
      mesh.rotation.y += safeDt * 1.65;
      mesh.position.y = mesh.userData.baseY + Math.sin(t * 2.4 + mesh.userData.phase) * 0.35;
    }

    // 5. Friend avatars: lively rhythmic workout/jogging bounce when active; slow weary sway + pulsing SOS when stuck
    for (const entry of memberAvatarMap.values()) {
      if (entry.isStuck) {
        entry.bodyGroup.position.y = Math.sin(t * 1.5 + entry.phase) * 0.05;
        entry.bodyGroup.rotation.z = Math.sin(t * 1.3 + entry.phase) * 0.08;
        entry.bodyGroup.rotation.x = 0.08;
        entry.leftArm.rotation.x = 0.15;
        entry.rightArm.rotation.x = 0.15;

        const pulse = 0.5 + 0.5 * Math.sin(t * 5.2 + entry.phase);
        const scale = 0.92 + pulse * 0.38;
        entry.statusRing.scale.set(scale, scale, 1);
        entry.statusRingMat.opacity = 0.45 + pulse * 0.55;
        entry.sosBeacon.position.y = 3.1 + Math.sin(t * 4.5 + entry.phase) * 0.25;
        entry.sosBeacon.rotation.y += safeDt * 3.2;
      } else {
        const jogCycle = t * 5.2 + entry.phase;
        entry.bodyGroup.position.y = Math.abs(Math.sin(jogCycle)) * 0.26;
        entry.bodyGroup.rotation.z = Math.sin(jogCycle) * 0.06;
        entry.bodyGroup.rotation.x = 0.05 + Math.abs(Math.sin(jogCycle)) * 0.04;
        entry.leftArm.rotation.x = Math.sin(jogCycle) * 0.65;
        entry.rightArm.rotation.x = -Math.sin(jogCycle) * 0.65;

        entry.statusRing.scale.set(1, 1, 1);
        entry.statusRing.rotation.z += safeDt * 0.8;
        entry.statusRingMat.opacity = 0.62 + Math.sin(t * 2.0 + entry.phase) * 0.18;
      }
    }

    // 5b. Mystery Gate runes & solved light beams + trail lanterns
    for (let i = 0; i < mysteryGateEntries.length; i += 1) {
      const gate = mysteryGateEntries[i];
      gate.runeCore.rotation.y += safeDt * (gate.solved ? 2.4 : 1.15);
      gate.runeCore.position.y = 2.35 + Math.sin(t * 2.2 + gate.phase) * 0.22;
      gate.cipherRing.rotation.z += safeDt * (gate.solved ? -1.8 : 0.75);
      gate.cipherRing.rotation.x = Math.sin(t * 1.1 + gate.phase) * 0.45;
      if (gate.solved) {
        gate.beamMat.opacity = 0.22 + Math.sin(t * 2.8 + gate.phase) * 0.08;
      } else {
        const runePulse = 0.5 + 0.5 * Math.sin(t * 3.0 + gate.phase);
        gate.runeMat.emissiveIntensity = 0.55 + runePulse * 0.65;
        gate.cipherRingMat.opacity = 0.45 + runePulse * 0.4;
      }
    }

    for (let i = 0; i < trailLanterns.length; i += 1) {
      const l = trailLanterns[i];
      l.bulb.rotation.y += safeDt * 1.2;
      l.bulb.position.y = l.baseY + Math.sin(t * 2.1 + l.phase) * 0.08;
    }

    // 5c. Hovering 3D Weekly Boss bobbing, counter-rotating rings & hit recoil/flash
    const bossBobY = Math.sin(t * 1.35) * (bossState.defeated ? 0.55 : 0.85);
    let shakeX = 0;
    let shakeY = 0;
    let shakeZ = 0;
    if (bossState.hitFlashRemaining > 0) {
      bossState.hitFlashRemaining = Math.max(0, bossState.hitFlashRemaining - safeDt);
      const ratio = bossState.hitFlashRemaining / bossState.hitFlashDuration;
      const amp = (bossState.hitIsCrit ? 1.05 : 0.6) * ratio;
      shakeX = Math.sin(t * 68) * amp;
      shakeY = Math.cos(t * 54) * amp * 0.6;
      shakeZ = Math.sin(t * 49) * amp;

      if (bossState.hitFlashRemaining > 0) {
        const flashHex = bossState.hitIsCrit ? 0xffffff : 0xff4d4f;
        bossCoreMat.emissive.setHex(flashHex);
        bossCoreMat.emissiveIntensity = 1.8 * ratio + 0.5;
        bossRing1Mat.color.setHex(flashHex);
      } else {
        applyBossVisuals();
      }
    }
    bossGroup.position.set(
      BOSS_BASE_POS.x + shakeX,
      BOSS_BASE_POS.y + bossBobY + shakeY,
      BOSS_BASE_POS.z + shakeZ
    );

    if (bossState.defeated) {
      bossBodyGroup.rotation.y += safeDt * 0.55;
      bossRing1.rotation.z += safeDt * 0.45;
      bossRing2.rotation.z -= safeDt * 0.35;
      bossVictoryHalo.rotation.z += safeDt * 0.8;
      bossVictoryHalo.position.y = 3.2 + Math.sin(t * 2.2) * 0.25;
    } else {
      bossBodyGroup.rotation.y = Math.sin(t * 0.55) * 0.32;
      bossRing1.rotation.z += safeDt * (0.75 + bossState.hpRatio * 0.55);
      bossRing1.rotation.x = Math.PI * 0.38 + Math.sin(t * 0.9) * 0.12;
      bossRing2.rotation.z -= safeDt * (0.95 + bossState.hpRatio * 0.65);
      bossRing2.rotation.y += safeDt * 0.35;
    }

    // 6. Active cheer particle bursts
    for (let b = activeBursts.length - 1; b >= 0; b -= 1) {
      const burst = activeBursts[b];
      burst.age += safeDt;
      const progress = burst.age / burst.duration;

      if (progress >= 1) {
        for (const p of burst.particles) {
          root.remove(p.mesh);
          p.mat.dispose();
        }
        activeBursts.splice(b, 1);
        continue;
      }

      for (const p of burst.particles) {
        p.mesh.position.x += p.vx * safeDt;
        p.mesh.position.y += p.vy * safeDt;
        p.mesh.position.z += p.vz * safeDt;
        p.vy -= 1.8 * safeDt;
        p.vx *= 0.97;
        p.vz *= 0.97;
        p.mesh.rotation.y += p.spin * safeDt;
        p.mesh.rotation.x += p.spin * 0.6 * safeDt;
        const s = Math.max(0.01, 1 - progress * 0.7);
        p.mesh.scale.setScalar(s);
        p.mat.opacity = 1 - progress;
      }
    }
  }

  function getCrystalMeshes() {
    return crystalMeshes;
  }

  function getMemberInteractables() {
    return Array.from(memberAvatarMap.values()).map((entry) => entry.group);
  }

  function getMemberPosition(memberId) {
    const entry = memberAvatarMap.get(memberId);
    return entry ? entry.group.position.clone() : null;
  }

  function getMysteryInteractables() {
    return mysteryGateEntries.map((entry) => entry.group);
  }

  function getMysteryPosition(chapterId) {
    const entry = mysteryGateMap.get(Number(chapterId));
    return entry ? entry.group.position.clone() : null;
  }

  function getBossInteractables() {
    return [bossGroup];
  }

  function getBossPosition() {
    return bossGroup.position.clone();
  }

  function triggerBossHit(isCrit = false) {
    bossState.hitFlashRemaining = bossState.hitFlashDuration;
    bossState.hitIsCrit = Boolean(isCrit);

    const origin = bossGroup.position.clone();
    const count = isCrit ? 28 : 16;
    const primary = new THREE.Color(isCrit ? 0xfbbf24 : 0xff4d4f);
    const secondary = new THREE.Color(isCrit ? 0xff3b30 : 0xffffff);
    const particles = [];

    for (let i = 0; i < count; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? primary : secondary,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(particleGeo, mat);
      mesh.position.copy(origin);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = (isCrit ? 5.2 : 3.4) + Math.random() * (isCrit ? 4.8 : 2.8);
      const scale = isCrit ? 1.65 : 1.15;
      mesh.scale.setScalar(scale);
      root.add(mesh);

      particles.push({
        mesh,
        mat,
        vx: Math.sin(phi) * Math.cos(theta) * speed,
        vy: Math.cos(phi) * speed + 1.5,
        vz: Math.sin(phi) * Math.sin(theta) * speed,
        spin: (Math.random() - 0.5) * 9,
      });
    }

    activeBursts.push({
      age: 0,
      duration: isCrit ? 1.5 : 1.1,
      particles,
    });
  }

  function triggerMysteryBurst(chapterId) {
    const entry = mysteryGateMap.get(Number(chapterId));
    if (!entry) return;
    const origin = entry.group.position.clone().add(new THREE.Vector3(0, 2.6, 0));
    const goldColor = new THREE.Color(0xfbbf24);
    const cyanColor = new THREE.Color(0x22d3ee);
    const particles = [];

    for (let i = 0; i < 22; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? goldColor : cyanColor,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(particleGeo, mat);
      mesh.position.copy(origin);
      const angle = (i / 22) * Math.PI * 2 + Math.random() * 0.25;
      const speed = 2.0 + Math.random() * 2.8;
      root.add(mesh);

      particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * speed,
        vy: 4.0 + Math.random() * 3.5,
        vz: Math.sin(angle) * speed,
        spin: (Math.random() - 0.5) * 7,
      });
    }

    activeBursts.push({
      age: 0,
      duration: 2.1,
      particles,
    });
  }

  function getActiveSkyPreset() {
    return activeSkyPreset;
  }

  return {
    setSkyPreset,
    getActiveSkyPreset,
    syncTeamState,
    triggerCheerBurst,
    triggerMysteryBurst,
    getCrystalMeshes,
    getMemberInteractables,
    getMemberPosition,
    getMysteryInteractables,
    getMysteryPosition,
    getBossInteractables,
    getBossPosition,
    triggerBossHit,
    update,
  };
}
