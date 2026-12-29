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
export const ISLAND_THEMES = ['emerald', 'sakura', 'glacier', 'oasis', 'christmas', 'newyear'];

const THEME_CONFIGS = {
  emerald: {
    terrain: [0x1b4d69, 0xd9caa6, 0xf0e2c0, 0x63b366, 0x4b995b, 0x7ca673, 0x8b8ca3, 0xf3f7fc],
    skyIslandDeck: 0x52b768,
    skyIslandEmissive: 0x113622,
    pineFoliage: 0x358852,
    treeCanopy: null, // uses full emerald->gold vitality progression
    oceanShallow: 0x3ad5d0,
    oceanDeep: 0x16689e,
    motesA: 0xfde68a,
    motesB: 0x67e8f9,
  },
  sakura: {
    terrain: [0x1d4e5f, 0xe5d5c8, 0xf5e6df, 0x78ba7e, 0x9ec488, 0xf4b5cd, 0x9c8ca8, 0xfdebf3],
    skyIslandDeck: 0xf4a8c5,
    skyIslandEmissive: 0x4a1932,
    pineFoliage: 0xf472b6,
    treeCanopy: [0xec4899, 0xf9a8d4, 0xfde68a],
    treeEmissive: [0x500724, 0x831843, 0x9d174d],
    oceanShallow: 0x5eead4,
    oceanDeep: 0x1d5e72,
    motesA: 0xf9a8d4,
    motesB: 0xfbcfe8,
  },
  glacier: {
    terrain: [0x0f2a47, 0x9cbcd9, 0xd6ecfa, 0xe6f4fd, 0xcfe7f8, 0xb4d4f0, 0x7a9cc6, 0xffffff],
    skyIslandDeck: 0xdbeafe,
    skyIslandEmissive: 0x1e3a5f,
    pineFoliage: 0x7dd3fc,
    treeCanopy: [0x38bdf8, 0xbae6fd, 0xf0f9ff],
    treeEmissive: [0x0c4a6e, 0x0369a1, 0x38bdf8],
    oceanShallow: 0x38bdf8,
    oceanDeep: 0x0c2d5e,
    motesA: 0xffffff,
    motesB: 0xbae6fd,
  },
  oasis: {
    terrain: [0x145364, 0xd9b578, 0xf5d598, 0xebb868, 0xdba052, 0xc98448, 0xa85d3d, 0xf3d9a8],
    skyIslandDeck: 0xeab366,
    skyIslandEmissive: 0x4d2b10,
    pineFoliage: 0x6b9e4b,
    treeCanopy: [0x65a30d, 0xeab308, 0xfde047],
    treeEmissive: [0x365314, 0x713f12, 0xa16207],
    oceanShallow: 0x2dd4bf,
    oceanDeep: 0x0f766e,
    motesA: 0xfcd34d,
    motesB: 0xfdba74,
  },
  christmas: {
    terrain: [0x0f2c4c, 0xdbeafe, 0xf8fafc, 0xf1f5f9, 0xe2eef8, 0xcbdcf0, 0x94b8db, 0xffffff],
    skyIslandDeck: 0xf8fafc,
    skyIslandEmissive: 0x1e3a5f,
    pineFoliage: 0x15803d,
    treeCanopy: [0x15803d, 0x16a34a, 0xfef08a],
    treeEmissive: [0x064e3b, 0x14532d, 0x854d0e],
    oceanShallow: 0x38bdf8,
    oceanDeep: 0x0f2557,
    motesA: 0xfde047,
    motesB: 0xfca5a5,
  },
  newyear: {
    terrain: [0x1e1b4b, 0x7c2d12, 0xfde68a, 0x312e81, 0x4338ca, 0x6d28d9, 0xc2410c, 0xfef08a],
    skyIslandDeck: 0xfbbf24,
    skyIslandEmissive: 0x78350f,
    pineFoliage: 0xb91c1c,
    treeCanopy: [0xdc2626, 0xf59e0b, 0xfef08a],
    treeEmissive: [0x7f1d1d, 0x92400e, 0xd97706],
    oceanShallow: 0xf59e0b,
    oceanDeep: 0x1e1b4b,
    motesA: 0xfde047,
    motesB: 0xfb7185,
  },
};

const SKY_CONFIGS = {
  daylight: {
    bg: 0x6ec6f5,
    skyTop: 0x2b7de9,
    skyMid: 0x6ec6f5,
    skyHorizon: 0xdff6ff,
    sunGlow: 0xfff5cc,
    sunGlowStrength: 0.95,
    auroraStrength: 0.0,
    fogColor: 0xcceaf8,
    fogDensity: 0.0052,
    hemiSky: 0xdbeeff,
    hemiGround: 0x3b6347,
    hemiIntensity: 0.58,
    sunColor: 0xfff2d6,
    sunIntensity: 2.05,
    sunPos: [48, 56, 38],
    rimColor: 0x93c5fd,
    rimIntensity: 0.72,
    celestialColor: 0xfff6c4,
    oceanShallow: 0x3ad5d0,
    oceanDeep: 0x16689e,
    oceanReflect: 0xc2ecff,
    oceanFoam: 0xf4fcff,
    cloudColor: 0xffffff,
    cloudOpacity: 0.92,
    starOpacity: 0,
    moteOpacity: 0.62,
  },
  sunset: {
    bg: 0xe6846e,
    skyTop: 0x1e1b4b,
    skyMid: 0xb0537a,
    skyHorizon: 0xffba86,
    sunGlow: 0xffd099,
    sunGlowStrength: 1.15,
    auroraStrength: 0.0,
    fogColor: 0xe8a07a,
    fogDensity: 0.0058,
    hemiSky: 0xffd1b3,
    hemiGround: 0x593c66,
    hemiIntensity: 0.60,
    sunColor: 0xff9a56,
    sunIntensity: 2.15,
    sunPos: [-72, 24, -42],
    rimColor: 0xa5b4fc,
    rimIntensity: 0.78,
    celestialColor: 0xff7b42,
    oceanShallow: 0x7c6fa8,
    oceanDeep: 0x233863,
    oceanReflect: 0xffbd91,
    oceanFoam: 0xffe7d1,
    cloudColor: 0xffd6ba,
    cloudOpacity: 0.88,
    starOpacity: 0.28,
    moteOpacity: 0.82,
  },
  starlight: {
    bg: 0x0b162e,
    skyTop: 0x060b1e,
    skyMid: 0x132247,
    skyHorizon: 0x1d4d6b,
    sunGlow: 0xdbeafe,
    sunGlowStrength: 0.72,
    auroraStrength: 0.48,
    fogColor: 0x162b4a,
    fogDensity: 0.0062,
    hemiSky: 0x7c8cf8,
    hemiGround: 0x0b1324,
    hemiIntensity: 0.44,
    sunColor: 0xc7d2fe,
    sunIntensity: 1.35,
    sunPos: [44, 66, -48],
    rimColor: 0x2dd4bf,
    rimIntensity: 0.85,
    celestialColor: 0xe2e8f0,
    oceanShallow: 0x1e6078,
    oceanDeep: 0x0b1a36,
    oceanReflect: 0x2a5b7c,
    oceanFoam: 0x99e6f0,
    cloudColor: 0x3b4d6b,
    cloudOpacity: 0.62,
    starOpacity: 0.96,
    moteOpacity: 0.95,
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

// Cohesive painterly YARETA terrain palette (theme-aware across emerald / sakura / glacier / oasis)
function colorForElevation(y, outColor, themeName = 'emerald') {
  const pal = (THEME_CONFIGS[themeName] || THEME_CONFIGS.emerald).terrain;
  if (y < -2.2) {
    outColor.setHex(pal[0]);
  } else if (y < 0.25) {
    outColor.setHex(pal[1]);
  } else if (y < 1.95) {
    outColor.setHex(pal[2]);
  } else if (y < 5.6) {
    outColor.setHex(pal[3]);
  } else if (y < 9.2) {
    outColor.setHex(pal[4]);
  } else if (y < 11.8) {
    outColor.setHex(pal[5]);
  } else if (y < 14.0) {
    outColor.setHex(pal[6]);
  } else {
    outColor.setHex(pal[7]);
  }
}

export function createWorld(scene) {
  const root = new THREE.Group();
  root.name = 'SkycrestWorld';
  scene.add(root);

  const rand = mulberry32(202607);

  // --- Lights & Painterly Sky Dome ---
  const hemiLight = new THREE.HemisphereLight(0xdbeeff, 0x3b6347, 0.58);
  scene.add(hemiLight);

  const activeSunOffset = new THREE.Vector3(48, 56, 38);
  const dirLight = new THREE.DirectionalLight(0xfff2d6, 2.05);
  dirLight.position.copy(activeSunOffset);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 8;
  dirLight.shadow.camera.far = 180;
  const shadowExtent = 28;
  dirLight.shadow.camera.left = -shadowExtent;
  dirLight.shadow.camera.right = shadowExtent;
  dirLight.shadow.camera.top = shadowExtent;
  dirLight.shadow.camera.bottom = -shadowExtent;
  dirLight.shadow.bias = -0.0003;
  dirLight.shadow.normalBias = 0.035;
  scene.add(dirLight);
  scene.add(dirLight.target);

  // Subtle painter's rim fill light (shadow-free for mobile performance)
  const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.72);
  rimLight.position.set(-48, 34, -52);
  scene.add(rimLight);

  // Procedural radial textures for grounded contact AO shadows & soft glowing particles
  let contactShadowTex = null;
  let softParticleTex = null;
  if (typeof document !== 'undefined') {
    const aoCanvas = document.createElement('canvas');
    aoCanvas.width = 64;
    aoCanvas.height = 64;
    const aoCtx = aoCanvas.getContext('2d');
    if (aoCtx) {
      const grad = aoCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
      grad.addColorStop(0, 'rgba(8, 15, 30, 0.62)');
      grad.addColorStop(0.55, 'rgba(8, 15, 30, 0.24)');
      grad.addColorStop(1, 'rgba(8, 15, 30, 0)');
      aoCtx.fillStyle = grad;
      aoCtx.fillRect(0, 0, 64, 64);
      contactShadowTex = new THREE.CanvasTexture(aoCanvas);
    }

    const pCanvas = document.createElement('canvas');
    pCanvas.width = 64;
    pCanvas.height = 64;
    const pCtx = pCanvas.getContext('2d');
    if (pCtx) {
      const grad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.42, 'rgba(255, 255, 255, 0.5)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pCtx.fillStyle = grad;
      pCtx.fillRect(0, 0, 64, 64);
      softParticleTex = new THREE.CanvasTexture(pCanvas);
    }
  }

  // Shared Fresnel rim uniform for characters (Sky: Children of the Light look)
  const avatarRimUniforms = {
    uRimColor: { value: new THREE.Color(0x93c5fd) },
    uRimStrength: { value: 0.92 },
  };

  function applyFresnelRim(mat, strengthScale = 1.0) {
    mat.customProgramCacheKey = () => `skycrest_fresnel_rim_${strengthScale.toFixed(2)}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = avatarRimUniforms.uRimColor;
      shader.uniforms.uRimStrength = avatarRimUniforms.uRimStrength;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 uRimColor;\nuniform float uRimStrength;'
        )
        .replace(
          '#include <tonemapping_fragment>',
          `float fresnelRim = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.5);\noutgoingLight += uRimColor * (fresnelRim * uRimStrength * ${strengthScale.toFixed(2)});\n#include <tonemapping_fragment>`
        );
    };
    return mat;
  }

  // Custom GLSL Painterly Sky Dome (zenith -> horizon gradient + sun halo + starlight aurora)
  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x2b7de9) },
      uMidColor: { value: new THREE.Color(0x6ec6f5) },
      uHorizonColor: { value: new THREE.Color(0xdff6ff) },
      uSunDir: { value: new THREE.Vector3(58, 72, 34).normalize() },
      uSunGlowColor: { value: new THREE.Color(0xfff5cc) },
      uSunGlowStrength: { value: 0.95 },
      uAuroraStrength: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunGlowColor;
      uniform float uSunGlowStrength;
      uniform float uAuroraStrength;
      uniform float uTime;
      varying vec3 vWorldDir;
      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.85, h));

        float haze = pow(1.0 - h, 5.0);
        col = mix(col, uHorizonColor, haze * 0.45);

        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        float glow = pow(sunAmt, 7.0) * 0.32 + pow(sunAmt, 56.0) * 0.58;
        col += uSunGlowColor * glow * uSunGlowStrength;

        if (uAuroraStrength > 0.01) {
          float band = smoothstep(0.10, 0.28, dir.y) * (1.0 - smoothstep(0.32, 0.62, dir.y));
          float wave = sin(dir.x * 5.0 + uTime * 0.28) * 0.5 + 0.5;
          float wave2 = cos(dir.z * 4.2 - uTime * 0.22 + dir.x * 2.5) * 0.5 + 0.5;
          vec3 auroraCol = mix(vec3(0.12, 0.84, 0.76), vec3(0.55, 0.36, 0.96), wave2);
          col += auroraCol * band * wave * uAuroraStrength * 0.48;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20), skyDomeMat);
  root.add(skyDome);

  // Celestial orb (Sun / Moon)
  const celestialMat = new THREE.MeshBasicMaterial({ color: 0xfff6c4, fog: false });
  const celestialMesh = new THREE.Mesh(new THREE.SphereGeometry(7.5, 16, 16), celestialMat);
  celestialMesh.position.set(58 * 1.8, 72 * 1.4, 34 * 1.8);
  root.add(celestialMesh);

  // Starfield dome
  const starCount = 560;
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
    size: 2.1,
    map: softParticleTex || null,
    alphaTest: 0.01,
    blending: THREE.AdditiveBlending,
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
    roughness: 0.86,
    metalness: 0.03,
    flatShading: true,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // --- Mirror-Sheen Reflective Ocean & Shoreline Foam (GPU ShaderMaterial) ---
  const oceanGeo = new THREE.PlaneGeometry(WORLD_RADIUS * 3.4, WORLD_RADIUS * 3.4, 64, 64);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanPosAttr = oceanGeo.attributes.position;
  const oceanTerrainHeights = new Float32Array(oceanPosAttr.count);
  for (let i = 0; i < oceanPosAttr.count; i += 1) {
    const ox = oceanPosAttr.getX(i);
    const oz = oceanPosAttr.getZ(i);
    oceanTerrainHeights[i] = getTerrainHeight(ox, oz);
  }
  oceanGeo.setAttribute('aTerrainHeight', new THREE.BufferAttribute(oceanTerrainHeights, 1));

  const oceanMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0.0 },
      uShallowColor: { value: new THREE.Color(0x3ad5d0) },
      uDeepColor: { value: new THREE.Color(0x16689e) },
      uSkyReflectColor: { value: new THREE.Color(0xc2ecff) },
      uSunDir: { value: new THREE.Vector3(58, 72, 34).normalize() },
      uSunColor: { value: new THREE.Color(0xfff5e0) },
      uFoamColor: { value: new THREE.Color(0xf4fcff) },
      uFogColor: { value: new THREE.Color(0xd4f1fc) },
      uFogDensity: { value: 0.0036 },
    },
    vertexShader: `
      attribute float aTerrainHeight;
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vTerrainHeight;
      void main() {
        vec3 pos = position;
        float w1 = sin(pos.x * 0.085 + uTime * 1.25) * 0.22;
        float w2 = cos(pos.z * 0.075 + uTime * 0.95) * 0.18;
        float w3 = sin((pos.x + pos.z) * 0.055 - uTime * 0.7) * 0.10;
        pos.y += w1 + w2 + w3;
        vTerrainHeight = aTerrainHeight;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSkyReflectColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uFoamColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying float vTerrainHeight;
      void main() {
        float nx = cos(vWorldPos.x * 0.18 + uTime * 1.4) * 0.07 + cos(vWorldPos.z * 0.26 - uTime * 1.1) * 0.04;
        float nz = sin(vWorldPos.z * 0.17 + uTime * 1.15) * 0.07 + sin(vWorldPos.x * 0.23 + uTime * 0.9) * 0.04;
        vec3 N = normalize(vec3(-nx, 1.0, -nz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        float depth = max(0.0, -vTerrainHeight);
        float depthFactor = smoothstep(0.0, 5.2, depth);
        vec3 waterCol = mix(uShallowColor, uDeepColor, depthFactor);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);
        waterCol = mix(waterCol, uSkyReflectColor, clamp(fresnel * 0.72 + 0.12, 0.0, 0.86));

        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 72.0) * 0.85 + pow(max(dot(N, H), 0.0), 16.0) * 0.18;
        waterCol += uSunColor * spec;

        float foamWave = sin(depth * 7.5 - uTime * 2.4 + vWorldPos.x * 0.25) * 0.5 + 0.5;
        float shoreline = (1.0 - smoothstep(0.0, 1.25, depth)) * (0.55 + foamWave * 0.45);
        waterCol = mix(waterCol, uFoamColor, clamp(shoreline * 0.78, 0.0, 0.85));

        float camDist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
        waterCol = mix(waterCol, uFogColor, clamp(fogFactor, 0.0, 1.0));

        float alpha = mix(0.76, 0.96, clamp(depthFactor + fresnel * 0.4, 0.0, 1.0));
        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = WATER_LEVEL;
  root.add(oceanMesh);

  // --- Centerpiece Landmark: 巨樹遺跡 (Giant Ancient Tree Ruins) ---
  const TREE_SITE = { x: 25, z: -3 };
  const treeSiteY = Math.max(getTerrainHeight(TREE_SITE.x, TREE_SITE.z), WATER_LEVEL + 2.0);
  const ancientTreeGroup = new THREE.Group();
  ancientTreeGroup.name = 'AncientWorldTreeRuins';
  ancientTreeGroup.position.set(TREE_SITE.x, treeSiteY, TREE_SITE.z);
  root.add(ancientTreeGroup);

  const ruinStoneMat = new THREE.MeshStandardMaterial({
    color: 0xb8c0cc,
    roughness: 0.88,
    flatShading: true,
  });
  const altarBase = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 7.6, 0.7, 16), ruinStoneMat);
  altarBase.position.y = 0.2;
  altarBase.receiveShadow = true;
  ancientTreeGroup.add(altarBase);

  const altarRuneRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const altarRuneRing = new THREE.Mesh(new THREE.TorusGeometry(6.1, 0.11, 8, 36), altarRuneRingMat);
  altarRuneRing.rotation.x = Math.PI / 2;
  altarRuneRing.position.y = 0.6;
  ancientTreeGroup.add(altarRuneRing);

  // 5 Ancient Rune Stone Pillars framing the World Tree altar
  const altarPillarGeo = new THREE.BoxGeometry(0.72, 3.6, 0.72);
  const altarGlyphGeo = new THREE.OctahedronGeometry(0.32, 0);
  const altarGlyphMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.0,
    roughness: 0.2,
    flatShading: true,
  });
  const ancientTreeGlyphs = [];
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2 + 0.3;
    const px = Math.cos(angle) * 5.6;
    const pz = Math.sin(angle) * 5.6;
    const pillar = new THREE.Mesh(altarPillarGeo, ruinStoneMat);
    pillar.position.set(px, 2.0 + (i % 2) * 0.45, pz);
    pillar.rotation.y = -angle;
    pillar.castShadow = true;
    ancientTreeGroup.add(pillar);

    const glyph = new THREE.Mesh(altarGlyphGeo, altarGlyphMat);
    glyph.position.set(px, 4.35 + (i % 2) * 0.45, pz);
    ancientTreeGroup.add(glyph);
    ancientTreeGlyphs.push({ mesh: glyph, baseY: glyph.position.y, phase: i * 1.2 });
  }

  // Gnarled tapered trunk, sweeping roots & boughs
  const ancientBarkMat = new THREE.MeshStandardMaterial({
    color: 0x6f4e37,
    roughness: 0.92,
    flatShading: true,
  });
  const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.35, 10.5, 9), ancientBarkMat);
  mainTrunk.position.y = 5.4;
  mainTrunk.castShadow = true;
  ancientTreeGroup.add(mainTrunk);

  const rootGeo = new THREE.CylinderGeometry(0.42, 0.92, 5.2, 6);
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.15;
    const rMesh = new THREE.Mesh(rootGeo, ancientBarkMat);
    rMesh.position.set(Math.cos(a) * 2.2, 1.35, Math.sin(a) * 2.2);
    rMesh.rotation.z = -Math.cos(a) * 0.72;
    rMesh.rotation.x = Math.sin(a) * 0.72;
    ancientTreeGroup.add(rMesh);
  }

  const boughGeo = new THREE.CylinderGeometry(0.32, 0.72, 5.4, 6);
  const boughConfigs = [
    [1.9, 9.8, 1.1, 0.45, 0, -0.58],
    [-2.0, 9.6, 0.8, 0.35, 0, 0.62],
    [0.4, 10.2, -2.0, -0.58, 0, -0.15],
    [-0.8, 10.5, 1.8, 0.55, 0, 0.25],
  ];
  boughConfigs.forEach(([bx, by, bz, rx, ry, rz]) => {
    const bough = new THREE.Mesh(boughGeo, ancientBarkMat);
    bough.position.set(bx, by, bz);
    bough.rotation.set(rx, ry, rz);
    ancientTreeGroup.add(bough);
  });

  // Layered sunlit emerald / sage / warm-gold foliage canopies
  const canopyGeo = new THREE.IcosahedronGeometry(3.2, 1);
  const canopyPalette = [
    new THREE.MeshStandardMaterial({ color: 0x3aa35c, emissive: 0x0f3b22, emissiveIntensity: 0.24, roughness: 0.78, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x62c271, emissive: 0x1c4f2b, emissiveIntensity: 0.22, roughness: 0.76, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0xa2de74, emissive: 0x3b591e, emissiveIntensity: 0.26, roughness: 0.72, flatShading: true }),
  ];
  const canopySpecs = [
    [0, 13.8, 0, 1.45, 0.72, 1.45, 0],
    [3.8, 11.8, 2.0, 1.15, 0.58, 1.15, 1],
    [-4.0, 11.6, 1.6, 1.18, 0.56, 1.12, 0],
    [0.8, 12.2, -3.8, 1.2, 0.6, 1.15, 1],
    [-2.4, 12.6, -2.6, 1.0, 0.54, 1.0, 2],
    [2.6, 14.6, -1.2, 0.92, 0.52, 0.92, 2],
    [-1.4, 15.1, 1.1, 0.88, 0.52, 0.88, 2],
    [0, 16.0, 0, 0.78, 0.48, 0.78, 2],
  ];
  canopySpecs.forEach(([cx, cy, cz, sx, sy, sz, matIdx]) => {
    const puff = new THREE.Mesh(canopyGeo, canopyPalette[matIdx]);
    puff.position.set(cx, cy, cz);
    puff.scale.set(sx, sy, sz);
    puff.castShadow = true;
    ancientTreeGroup.add(puff);
  });

  // Delicate glowing light vines hanging beneath the Ancient World Tree canopy
  const vineGeo = new THREE.CylinderGeometry(0.04, 0.02, 4.2, 4);
  const vineMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const r = 2.6 + (i % 2) * 1.4;
    const vine = new THREE.Mesh(vineGeo, vineMat);
    vine.position.set(Math.cos(a) * r, 9.2 + (i % 3) * 0.4, Math.sin(a) * r);
    ancientTreeGroup.add(vine);
  }

  // Drifting falling golden leaf / blossom petal particles around Giant Tree (Stages 3 & 4)
  const petalCount = 64;
  const petalPositions = new Float32Array(petalCount * 3);
  const petalPhases = new Float32Array(petalCount);
  for (let i = 0; i < petalCount; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 1.6 + rand() * 6.8;
    petalPositions[i * 3] = Math.cos(a) * r;
    petalPositions[i * 3 + 1] = 2.0 + rand() * 13.0;
    petalPositions[i * 3 + 2] = Math.sin(a) * r;
    petalPhases[i] = rand() * Math.PI * 2;
  }
  const treePetalsGeo = new THREE.BufferGeometry();
  treePetalsGeo.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
  treePetalsGeo.setAttribute('aPhase', new THREE.BufferAttribute(petalPhases, 1));

  const treePetalsMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.0 },
      uColorA: { value: new THREE.Color(0xfde047) },
      uColorB: { value: new THREE.Color(0xf9a8d4) },
    },
    vertexShader: `
      attribute float aPhase;
      uniform float uTime;
      varying float vMix;
      varying float vFade;
      void main() {
        vec3 pos = position;
        float cycle = mod(pos.y - uTime * 0.85 + aPhase * 3.0, 12.5);
        pos.y = 1.5 + cycle;
        pos.x += sin(uTime * 1.1 + aPhase * 2.0) * 1.25;
        pos.z += cos(uTime * 0.95 + aPhase * 1.7) * 1.25;
        vMix = 0.5 + 0.5 * sin(aPhase * 5.0);
        vFade = smoothstep(0.0, 1.8, cycle) * (1.0 - smoothstep(10.5, 12.5, cycle));
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp(260.0 / max(-mvPos.z, 1.0), 3.5, 13.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying float vMix;
      varying float vFade;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv * vec2(1.0, 1.35));
        if (d > 0.5) discard;
        float alpha = smoothstep(0.5, 0.08, d) * uOpacity * vFade;
        vec3 col = mix(uColorA, uColorB, vMix);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const treePetalsPoints = new THREE.Points(treePetalsGeo, treePetalsMat);
  treePetalsPoints.visible = false;
  ancientTreeGroup.add(treePetalsPoints);

  const TREE_VITALITY_STAGES = {
    1: {
      canopy: [0x2d6e4e, 0x3f8860, 0x5da874],
      emissive: [0x091f16, 0x0e2a1e, 0x163826],
      emissiveInt: 0.16,
      ringColor: 0x38bdf8,
      ringOpacity: 0.44,
      glyphColor: 0x38bdf8,
      glyphInt: 0.65,
      vineColor: 0xbae6fd,
      vineOpacity: 0.28,
      petalsVisible: false,
      petalOpacity: 0.0,
    },
    2: {
      canopy: [0x3aa35c, 0x62c271, 0xa2de74],
      emissive: [0x0f3b22, 0x1c4f2b, 0x3b591e],
      emissiveInt: 0.25,
      ringColor: 0x2dd4bf,
      ringOpacity: 0.68,
      glyphColor: 0x22d3ee,
      glyphInt: 0.95,
      vineColor: 0xfde68a,
      vineOpacity: 0.5,
      petalsVisible: false,
      petalOpacity: 0.0,
    },
    3: {
      canopy: [0x45b865, 0x86d96c, 0xf6d565],
      emissive: [0x1c5228, 0x3c6922, 0x7a5c14],
      emissiveInt: 0.36,
      ringColor: 0xfbbf24,
      ringOpacity: 0.85,
      glyphColor: 0xfde047,
      glyphInt: 1.25,
      vineColor: 0xfde047,
      vineOpacity: 0.75,
      petalsVisible: true,
      petalOpacity: 0.62,
      petalColA: 0xfde047,
      petalColB: 0xf9a8d4,
    },
    4: {
      canopy: [0x6fd975, 0xf5cf5b, 0xfff099],
      emissive: [0x2f6b2e, 0x8f6b14, 0xb88618],
      emissiveInt: 0.52,
      ringColor: 0xfef08a,
      ringOpacity: 1.0,
      glyphColor: 0xfef08a,
      glyphInt: 1.65,
      vineColor: 0xfef9c3,
      vineOpacity: 0.95,
      petalsVisible: true,
      petalOpacity: 0.95,
      petalColA: 0xfef08a,
      petalColB: 0x67e8f9,
    },
  };

  let activeIslandTheme = 'emerald';
  let currentTreeStage = 1;
  let currentUnlockedCount = 1;

  function applyTreeVitalityStage(stageNum) {
    currentTreeStage = stageNum;
    const s = TREE_VITALITY_STAGES[stageNum] || TREE_VITALITY_STAGES[1];
    const themeCfg = THEME_CONFIGS[activeIslandTheme] || THEME_CONFIGS.emerald;
    const canopyHexes = themeCfg.treeCanopy || s.canopy;
    const emissiveHexes = themeCfg.treeEmissive || s.emissive;
    for (let i = 0; i < 3; i += 1) {
      canopyPalette[i].color.setHex(canopyHexes[i]);
      canopyPalette[i].emissive.setHex(emissiveHexes[i]);
      canopyPalette[i].emissiveIntensity = s.emissiveInt;
    }
    altarRuneRingMat.color.setHex(s.ringColor);
    altarRuneRingMat.opacity = s.ringOpacity;
    altarGlyphMat.color.setHex(s.glyphColor);
    altarGlyphMat.emissive.setHex(s.glyphColor);
    altarGlyphMat.emissiveIntensity = s.glyphInt;
    vineMat.color.setHex(s.vineColor);
    vineMat.opacity = s.vineOpacity;
    treePetalsPoints.visible = s.petalsVisible;
    treePetalsMat.uniforms.uOpacity.value = s.petalOpacity;
    if (s.petalColA) treePetalsMat.uniforms.uColorA.value.setHex(s.petalColA);
    if (s.petalColB) treePetalsMat.uniforms.uColorB.value.setHex(s.petalColB);
  }
  applyTreeVitalityStage(1);

  // --- 5 Clickable Ancient Lore Tablets (古代護肝石碑, loreId 1..5) ---
  const loreGroupRoot = new THREE.Group();
  loreGroupRoot.name = 'AncientLoreTablets';
  root.add(loreGroupRoot);

  const LORE_SPOTS = [
    { loreId: 1, name: '巨樹祭壇石碑', x: 18.5, z: -5.5 },
    { loreId: 2, name: '鏡面湖畔石碑', x: 32, z: 17 },
    { loreId: 3, name: '斷崖遠眺石碑', x: -20, z: 20 },
    { loreId: 4, name: '冒險步道石碑', x: 3.5, z: -11.5 },
    { loreId: 5, name: '星光稜線石碑', x: -12, z: -23 },
  ];

  const loreBaseGeo = new THREE.CylinderGeometry(0.95, 1.15, 0.32, 8);
  const loreSlabGeo = new THREE.BoxGeometry(1.18, 2.45, 0.36);
  const loreCapGeo = new THREE.ConeGeometry(0.82, 0.55, 4);
  const loreRuneFaceGeo = new THREE.PlaneGeometry(0.76, 1.5);
  const loreOrbGeo = new THREE.OctahedronGeometry(0.28, 0);
  const loreHitGeo = new THREE.CylinderGeometry(1.45, 1.45, 3.4, 8);

  const loreTabletEntries = [];
  const loreTabletMap = new Map();

  function tagLoreInteractable(obj, loreId, name) {
    obj.userData = { type: 'lore', loreId, name };
    obj.traverse((child) => {
      child.userData = { type: 'lore', loreId, name };
    });
  }

  LORE_SPOTS.forEach((spot, idx) => {
    const sy = Math.max(getTerrainHeight(spot.x, spot.z), WATER_LEVEL + 0.6);
    const group = new THREE.Group();
    group.position.set(spot.x, sy, spot.z);
    group.lookAt(0, sy, 0);

    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      emissive: 0x0f172a,
      emissiveIntensity: 0.2,
      roughness: 0.82,
      flatShading: true,
    });
    const base = new THREE.Mesh(loreBaseGeo, slabMat);
    base.position.y = 0.16;
    base.receiveShadow = true;
    group.add(base);

    const slab = new THREE.Mesh(loreSlabGeo, slabMat);
    slab.position.y = 1.48;
    slab.castShadow = true;
    group.add(slab);

    const cap = new THREE.Mesh(loreCapGeo, slabMat);
    cap.position.y = 2.95;
    cap.rotation.y = Math.PI / 4;
    group.add(cap);

    const runeFaceMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const runeFront = new THREE.Mesh(loreRuneFaceGeo, runeFaceMat);
    runeFront.position.set(0, 1.52, 0.2);
    const runeBack = new THREE.Mesh(loreRuneFaceGeo, runeFaceMat);
    runeBack.position.set(0, 1.52, -0.2);
    group.add(runeFront, runeBack);

    const orbMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      flatShading: true,
    });
    const orb = new THREE.Mesh(loreOrbGeo, orbMat);
    orb.position.y = 3.65;
    group.add(orb);

    const hitMesh = new THREE.Mesh(
      loreHitGeo,
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hitMesh.position.y = 1.8;
    group.add(hitMesh);

    tagLoreInteractable(group, spot.loreId, spot.name);
    loreGroupRoot.add(group);

    const entry = {
      loreId: spot.loreId,
      group,
      slabMat,
      runeFaceMat,
      orb,
      orbMat,
      discovered: false,
      phase: idx * 1.3,
    };
    loreTabletEntries.push(entry);
    loreTabletMap.set(spot.loreId, entry);
  });

  function applyLoreDiscoveredState(discoveredRelics) {
    const discoveredSet = new Set(Array.isArray(discoveredRelics) ? discoveredRelics : []);
    loreTabletEntries.forEach((entry) => {
      const isDiscovered = discoveredSet.has(`lore_${entry.loreId}`);
      entry.discovered = isDiscovered;
      if (isDiscovered) {
        entry.slabMat.color.setHex(0xcbd5e1);
        entry.slabMat.emissive.setHex(0x78350f);
        entry.slabMat.emissiveIntensity = 0.25;
        entry.runeFaceMat.color.setHex(0xfde047);
        entry.orbMat.color.setHex(0xfbbf24);
        entry.orbMat.emissive.setHex(0xfde047);
        entry.orbMat.emissiveIntensity = 1.35;
      } else {
        entry.slabMat.color.setHex(0x64748b);
        entry.slabMat.emissive.setHex(0x0f172a);
        entry.slabMat.emissiveIntensity = 0.2;
        entry.runeFaceMat.color.setHex(0x38bdf8);
        entry.orbMat.color.setHex(0x38bdf8);
        entry.orbMat.emissive.setHex(0x22d3ee);
        entry.orbMat.emissiveIntensity = 0.95;
      }
    });
  }
  applyLoreDiscoveredState([]);

  // --- Instanced Pine Trees, Rocks, Wildflowers & Ancient Ruin Obelisks (low draw calls) ---
  const treeSpots = [];
  for (let attempt = 0; attempt < 340 && treeSpots.length < 74; attempt += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = 11 + rand() * 44;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const ty = getTerrainHeight(tx, tz);
    // Keep trees off beaches, peaks, central member ring, and Ancient World Tree clearing
    if (ty < 2.4 || ty > 10.6) continue;
    if (radius > 12.5 && radius < 20.5) continue;
    if (Math.hypot(tx - TREE_SITE.x, tz - TREE_SITE.z) < 11.5) continue;
    treeSpots.push({ x: tx, y: ty, z: tz, scale: 0.75 + rand() * 0.65, rot: rand() * Math.PI * 2 });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.4, 6);
  trunkGeo.translate(0, 0.7, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5434, roughness: 0.95, flatShading: true });
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);

  const foliageGeo = new THREE.ConeGeometry(1.15, 3.1, 7);
  foliageGeo.translate(0, 2.55, 0);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x358852, roughness: 0.84, flatShading: true });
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
    if (Math.hypot(rx - TREE_SITE.x, rz - TREE_SITE.z) < 9.5) continue;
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
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x898f9e, roughness: 0.92, flatShading: true });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
  rockSpots.forEach((spot, i) => {
    dummy.position.set(spot.x, spot.y + 0.1, spot.z);
    dummy.rotation.set(rand() * 0.4, spot.rotY, rand() * 0.4);
    dummy.scale.set(spot.sx, spot.sy, spot.sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  });
  root.add(rockInst);

  // Wildflower & Grass Tufts (1 InstancedMesh with painterly per-instance blossom colors)
  const flowerSpots = [];
  for (let attempt = 0; attempt < 320 && flowerSpots.length < 110; attempt += 1) {
    const angle = rand() * Math.PI * 2;
    const radius = 5 + rand() * 38;
    const fx = Math.cos(angle) * radius;
    const fz = Math.sin(angle) * radius;
    const fy = getTerrainHeight(fx, fz);
    if (fy < 2.2 || fy > 10.5) continue;
    flowerSpots.push({ x: fx, y: fy, z: fz, scale: 0.6 + rand() * 0.65, rot: rand() * Math.PI * 2 });
  }
  const flowerGeo = new THREE.ConeGeometry(0.32, 0.55, 5);
  flowerGeo.translate(0, 0.25, 0);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.75,
    flatShading: true,
  });
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerSpots.length);
  const flowerColors = [0xfde047, 0xf9a8d4, 0x7dd3fc, 0xfef9c3, 0xa7f3d0];
  const flowerColorTmp = new THREE.Color();
  flowerSpots.forEach((spot, i) => {
    dummy.position.set(spot.x, spot.y, spot.z);
    dummy.rotation.set(0, spot.rot, 0);
    dummy.scale.setScalar(spot.scale);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(i, dummy.matrix);
    flowerColorTmp.setHex(flowerColors[i % flowerColors.length]);
    flowerInst.setColorAt(i, flowerColorTmp);
  });
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  root.add(flowerInst);

  // Scenic Ancient Ruin Obelisks along ridges (1 InstancedMesh)
  const obeliskCoords = [
    [-16, 22],
    [14, 24],
    [-32, 10],
    [34, 14],
    [-12, -26],
    [22, -24],
  ];
  const obeliskGeo = new THREE.CylinderGeometry(0.35, 0.72, 4.4, 5);
  obeliskGeo.translate(0, 2.0, 0);
  const obeliskInst = new THREE.InstancedMesh(obeliskGeo, ruinStoneMat, obeliskCoords.length);
  obeliskCoords.forEach(([ox, oz], i) => {
    const oy = Math.max(getTerrainHeight(ox, oz), WATER_LEVEL + 0.6);
    dummy.position.set(ox, oy - 0.2, oz);
    dummy.rotation.set((i % 2 === 0 ? 1 : -1) * 0.08, i * 1.1, 0.05);
    dummy.scale.set(1, 0.85 + (i % 3) * 0.2, 1);
    dummy.updateMatrix();
    obeliskInst.setMatrixAt(i, dummy.matrix);
  });
  root.add(obeliskInst);

  // --- Drifting Ambient Light Motes (Golden/Cyan Fireflies & Floating Spores) ---
  const moteCount = 140;
  const motePositions = new Float32Array(moteCount * 3);
  const motePhases = new Float32Array(moteCount);
  const moteColors = new Float32Array(moteCount * 3);
  const moteColA = new THREE.Color(0xfde68a);
  const moteColB = new THREE.Color(0x67e8f9);
  for (let i = 0; i < moteCount; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 3 + rand() * 44;
    const mx = Math.cos(a) * r;
    const mz = Math.sin(a) * r;
    const my = Math.max(getTerrainHeight(mx, mz), WATER_LEVEL + 0.8) + 1.0 + rand() * 13.0;
    motePositions[i * 3] = mx;
    motePositions[i * 3 + 1] = my;
    motePositions[i * 3 + 2] = mz;
    motePhases[i] = rand() * Math.PI * 2;
    const c = i % 3 === 0 ? moteColB : moteColA;
    moteColors[i * 3] = c.r;
    moteColors[i * 3 + 1] = c.g;
    moteColors[i * 3 + 2] = c.b;
  }
  const motesGeo = new THREE.BufferGeometry();
  motesGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  motesGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhases, 1));
  motesGeo.setAttribute('aColor', new THREE.BufferAttribute(moteColors, 3));

  const motesMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.65 },
    },
    vertexShader: `
      attribute float aPhase;
      attribute vec3 aColor;
      uniform float uTime;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec3 pos = position;
        pos.y += mod(uTime * 0.45 + aPhase * 2.0, 8.0) - 4.0;
        pos.x += sin(uTime * 0.65 + aPhase) * 1.1;
        pos.z += cos(uTime * 0.55 + aPhase * 1.3) * 1.1;
        vColor = aColor;
        vTwinkle = 0.5 + 0.5 * sin(uTime * 2.4 + aPhase * 3.0);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp(240.0 / max(-mvPosition.z, 1.0), 3.0, 12.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(vColor, glow * uOpacity * (0.45 + vTwinkle * 0.55));
      }
    `,
  });
  const ambientMotes = new THREE.Points(motesGeo, motesMat);
  root.add(ambientMotes);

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

    // Updraft wind ribbons softly swirling around unlocked Sky Islands
    const windRibbonGroup = new THREE.Group();
    const windMat = new THREE.MeshBasicMaterial({
      color: 0xe0f7ff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ribbon1 = new THREE.Mesh(
      new THREE.TorusGeometry(island.radius * 1.18, 0.11, 5, 24, Math.PI * 0.72),
      windMat
    );
    ribbon1.rotation.set(Math.PI * 0.46, 0, 0);
    ribbon1.position.y = 1.6;
    const ribbon2 = new THREE.Mesh(
      new THREE.TorusGeometry(island.radius * 1.26, 0.08, 5, 24, Math.PI * 0.62),
      windMat
    );
    ribbon2.rotation.set(Math.PI * 0.54, 0, Math.PI);
    ribbon2.position.y = 3.2;
    windRibbonGroup.add(ribbon1, ribbon2);
    group.add(windRibbonGroup);

    // --- Rich Unique 3D Landmarks for Each of the 4 Sky Islands ---
    const landmarkGroup = new THREE.Group();
    const islandAnim = {};
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.82, flatShading: true });
    const stoneWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65, flatShading: true });
    const islandGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.65,
      flatShading: true,
    });

    if (island.id === 1) {
      // Island 1: 晨光起點島 — Rotating White Windmill Tower + Japanese Wooden Pavilion + Trees
      const wmBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.85, 6.2, 8), stoneWhiteMat);
      wmBase.position.set(-3.2, 3.5, -2.0);
      const wmRoof = new THREE.Mesh(
        new THREE.ConeGeometry(1.5, 2.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6, flatShading: true })
      );
      wmRoof.position.set(-3.2, 7.6, -2.0);
      const bladesPivot = new THREE.Group();
      bladesPivot.position.set(-3.2, 5.8, -0.65);
      const sailMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55, side: THREE.DoubleSide });
      for (let b = 0; b < 4; b += 1) {
        const arm = new THREE.Group();
        arm.rotation.z = (b / 4) * Math.PI * 2;
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 0.12), woodMat);
        spar.position.y = 1.8;
        const sail = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.8, 0.06), sailMat);
        sail.position.set(0.45, 2.0, 0.05);
        arm.add(spar, sail);
        bladesPivot.add(arm);
      }
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), islandGoldMat);
      bladesPivot.add(hub);
      landmarkGroup.add(wmBase, wmRoof, bladesPivot);
      islandAnim.windmillBlades = bladesPivot;

      // Cozy Wooden Pavilion with warm glowing lantern
      const pav = new THREE.Group();
      pav.position.set(3.2, 0.5, 2.2);
      const pavFloor = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.35, 6), woodMat);
      pav.add(pavFloor);
      for (let p = 0; p < 4; p += 1) {
        const a = (p / 4) * Math.PI * 2 + Math.PI / 4;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.1, 6), woodMat);
        post.position.set(Math.cos(a) * 1.9, 1.65, Math.sin(a) * 1.9);
        pav.add(post);
      }
      const pavRoof = new THREE.Mesh(
        new THREE.ConeGeometry(3.3, 1.7, 6),
        new THREE.MeshStandardMaterial({ color: 0x3b6654, roughness: 0.72, flatShading: true })
      );
      pavRoof.position.y = 3.85;
      const pavLantern = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      pavLantern.position.y = 2.5;
      pav.add(pavRoof, pavLantern);
      landmarkGroup.add(pav);

      // Decorative Pine Trees
      const miniTreeMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8, flatShading: true });
      [[-5.2, 3.6], [4.8, -3.5], [0.5, -5.4]].forEach(([tx, tz]) => {
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.4, 6), woodMat);
        tr.position.set(tx, 1.1, tz);
        const fo = new THREE.Mesh(new THREE.ConeGeometry(1.35, 3.2, 7), miniTreeMat);
        fo.position.set(tx, 3.0, tz);
        landmarkGroup.add(tr, fo);
      });
    } else if (island.id === 2) {
      // Island 2: 疾風鍛鍊島 — Sky Running Track + 3 Spinning Wind Boost Rings + Start Arch
      const trackMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.75, flatShading: true });
      const trackRing = new THREE.Mesh(new THREE.RingGeometry(6.8, 9.5, 28), trackMat);
      trackRing.rotation.x = -Math.PI / 2;
      trackRing.position.y = 0.56;
      const laneLine = new THREE.Mesh(
        new THREE.RingGeometry(8.05, 8.22, 28),
        new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
      );
      laneLine.rotation.x = -Math.PI / 2;
      laneLine.position.y = 0.58;
      landmarkGroup.add(trackRing, laneLine);

      // Start / Finish Gate Arch
      const archL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.4, 0.42), stoneWhiteMat);
      archL.position.set(6.8, 2.6, 0);
      const archR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.4, 0.42), stoneWhiteMat);
      archR.position.set(9.5, 2.6, 0);
      const archTop = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.65, 0.55),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x047857, emissiveIntensity: 0.45, flatShading: true })
      );
      archTop.position.set(8.15, 4.75, 0);
      landmarkGroup.add(archL, archR, archTop);

      // 3 Floating Wind Boost Rings around the track
      const boostRingMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      islandAnim.boostRings = [];
      for (let r = 0; r < 3; r += 1) {
        const a = (r / 3) * Math.PI * 2 + 0.7;
        const bRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.14, 6, 20), boostRingMat);
        bRing.position.set(Math.cos(a) * 8.15, 3.0, Math.sin(a) * 8.15);
        bRing.rotation.y = -a;
        landmarkGroup.add(bRing);
        islandAnim.boostRings.push(bRing);
      }

      // Central Energy Kettlebell / Dumbbell Monument
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.5, 10), stoneWhiteMat);
      ped.position.y = 0.7;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.6, 8), islandGoldMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.y = 2.4;
      const plateGeo = new THREE.CylinderGeometry(1.05, 1.05, 0.45, 10);
      plateGeo.rotateZ(Math.PI / 2);
      const plL = new THREE.Mesh(plateGeo, islandGoldMat);
      plL.position.set(-1.55, 2.4, 0);
      const plR = new THREE.Mesh(plateGeo, islandGoldMat);
      plR.position.set(1.55, 2.4, 0);
      landmarkGroup.add(ped, bar, plL, plR);
    } else if (island.id === 3) {
      // Island 3: 星輝耐力島 — Celestial Astrolabe Observatory + 6 Starlight Pillars + Floating Crystals
      const obsBase = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 0.9, 12), stoneWhiteMat);
      obsBase.position.y = 0.85;
      landmarkGroup.add(obsBase);

      const astroGroup = new THREE.Group();
      astroGroup.position.set(0, 5.8, 0);
      const ringMatA = new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x7e22ce, emissiveIntensity: 0.7, metalness: 0.6, roughness: 0.25 });
      const ringMatB = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xb45309, emissiveIntensity: 0.65, metalness: 0.7, roughness: 0.2 });
      const astroRing1 = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.14, 8, 28), ringMatA);
      const astroRing2 = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.12, 8, 24), ringMatB);
      astroRing2.rotation.x = Math.PI / 3;
      const astroRing3 = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.1, 8, 20), ringMatA);
      astroRing3.rotation.y = Math.PI / 3;
      const astroCore = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.05, 0),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
      );
      astroGroup.add(astroRing1, astroRing2, astroRing3, astroCore);
      landmarkGroup.add(astroGroup);
      islandAnim.astroRings = [astroRing1, astroRing2, astroRing3, astroCore];

      // 6 Surrounding Starlight Pillars with hovering crystals
      for (let p = 0; p < 6; p += 1) {
        const a = (p / 6) * Math.PI * 2;
        const px = Math.cos(a) * 8.2;
        const pz = Math.sin(a) * 8.2;
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 4.2, 6), stoneWhiteMat);
        pil.position.set(px, 2.5, pz);
        const cap = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.55, 0),
          new THREE.MeshBasicMaterial({ color: p % 2 === 0 ? 0xc084fc : 0x38bdf8 })
        );
        cap.position.set(px, 5.2, pz);
        landmarkGroup.add(pil, cap);
      }
    } else if (island.id === 4) {
      // Island 4: 天際巔峰島 — Grand Golden Sky Temple + Crown Star + Twin Eternal Torches
      const step1 = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.8, 0.6, 12), stoneWhiteMat);
      step1.position.y = 0.7;
      const step2 = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.4, 0.6, 12), stoneWhiteMat);
      step2.position.y = 1.3;
      landmarkGroup.add(step1, step2);

      // 6 Marble Temple Columns
      for (let c = 0; c < 6; c += 1) {
        const a = (c / 6) * Math.PI * 2;
        const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 6.2, 8), stoneWhiteMat);
        colMesh.position.set(Math.cos(a) * 5.6, 4.6, Math.sin(a) * 5.6);
        landmarkGroup.add(colMesh);
      }

      // Golden Dome Roof + Rotating Crown Star
      const roofRing = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.45, 8, 18), islandGoldMat);
      roofRing.rotation.x = Math.PI / 2;
      roofRing.position.y = 7.75;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(5.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        islandGoldMat
      );
      dome.position.y = 7.75;
      const crownStar = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.45, 0),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      crownStar.position.y = 14.8;
      landmarkGroup.add(roofRing, dome, crownStar);
      islandAnim.crownStar = crownStar;

      // Twin Eternal Golden Torches at entrance
      islandAnim.torches = [];
      [-4.2, 4.2].forEach((tx) => {
        const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.45, 2.4, 8), islandGoldMat);
        brazier.position.set(tx, 1.8, 8.8);
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.65, 1.8, 6),
          new THREE.MeshBasicMaterial({ color: 0xf97316 })
        );
        flame.position.set(tx, 3.6, 8.8);
        landmarkGroup.add(brazier, flame);
        islandAnim.torches.push(flame);
      });
    }

    group.add(landmarkGroup);
    group.userData = { type: 'sky_island', islandId: island.id };
    group.traverse((ch) => {
      ch.userData = { type: 'sky_island', islandId: island.id };
    });

    root.add(group);
    skyIslandEntries.push({
      data: island,
      group,
      landmarkGroup,
      islandAnim,
      deckMat,
      underMat,
      rimMat,
      beaconMesh,
      bridgeMesh,
      windRibbonGroup,
      accentHex,
      unlocked: idx === 0,
      phase: idx * 1.4,
    });
  });

  function applyIslandUnlockState(unlockedCount) {
    currentUnlockedCount = unlockedCount;
    const themeCfg = THEME_CONFIGS[activeIslandTheme] || THEME_CONFIGS.emerald;
    skyIslandEntries.forEach((entry, idx) => {
      const isUnlocked = idx < unlockedCount;
      entry.unlocked = isUnlocked;
      if (isUnlocked) {
        entry.deckMat.color.setHex(themeCfg.skyIslandDeck);
        entry.deckMat.emissive.setHex(themeCfg.skyIslandEmissive);
        entry.deckMat.opacity = 1.0;
        entry.underMat.color.setHex(0x6e7b8b);
        entry.underMat.opacity = 1.0;
        entry.rimMat.color.setHex(entry.accentHex);
        entry.rimMat.emissive.setHex(entry.accentHex);
        entry.rimMat.emissiveIntensity = 0.9;
        entry.rimMat.opacity = 0.95;
        entry.beaconMesh.visible = true;
        entry.bridgeMesh.visible = true;
        entry.windRibbonGroup.visible = true;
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
        entry.windRibbonGroup.visible = false;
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

  // --- Epic Multi-Part 3D Raid Boss (Armored Core, Crystal Heart, 6 Energy Wings, Crown, 3 Shield Satellites, Triple Magic Circles, 60 Aura Sparks) ---
  const BOSS_BASE_POS = new THREE.Vector3(0, 27, -14);
  const bossGroup = new THREE.Group();
  bossGroup.name = 'WeeklyBoss';
  bossGroup.position.copy(BOSS_BASE_POS);
  bossGroup.scale.setScalar(1.35);
  root.add(bossGroup);

  const bossBodyGroup = new THREE.Group();
  bossGroup.add(bossBodyGroup);

  // Glowing inner crystal heart
  const bossHeartMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xa855f7,
    emissiveIntensity: 1.35,
    roughness: 0.15,
    metalness: 0.2,
    flatShading: true,
  });
  const bossHeartMesh = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), bossHeartMat);
  bossBodyGroup.add(bossHeartMesh);

  // Dark metallic faceted armored outer core shell
  const bossCoreMat = new THREE.MeshStandardMaterial({
    color: 0x17153b,
    emissive: 0xa855f7,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.65,
    transparent: true,
    opacity: 0.86,
    flatShading: true,
  });
  const bossCoreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(2.95, 0), bossCoreMat);
  bossBodyGroup.add(bossCoreMesh);

  // Floating Royal Crown / Horns
  const bossSpikesGroup = new THREE.Group();
  const bossCrownMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.6,
    roughness: 0.28,
    metalness: 0.72,
    flatShading: true,
  });
  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.16, 6, 16), bossCrownMat);
  crownRing.rotation.x = Math.PI / 2;
  crownRing.position.y = 3.55;
  bossSpikesGroup.add(crownRing);

  const bossSpikeGeo = new THREE.ConeGeometry(0.55, 2.35, 5);
  const bossSpikeMat = new THREE.MeshStandardMaterial({
    color: 0x312e81,
    emissive: 0xa855f7,
    emissiveIntensity: 0.65,
    roughness: 0.3,
    metalness: 0.5,
    flatShading: true,
  });
  const spikeOffsets = [
    [-1.75, 3.35, 0.2, 0, 0, 0.42],
    [1.75, 3.35, 0.2, 0, 0, -0.42],
    [0, 4.15, -0.5, -0.22, 0, 0],
    [0, -3.15, 0, Math.PI, 0, 0],
  ];
  spikeOffsets.forEach(([sx, sy, sz, rx, ry, rz]) => {
    const spike = new THREE.Mesh(bossSpikeGeo, bossSpikeMat);
    spike.position.set(sx, sy, sz);
    spike.rotation.set(rx, ry, rz);
    bossSpikesGroup.add(spike);
  });
  bossBodyGroup.add(bossSpikesGroup);

  // 6 Articulated Glowing Energy Wings (3 left, 3 right)
  const bossWingsGroup = new THREE.Group();
  const bossWingMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.76,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bossWings = [];
  const wingSpecs = [
    { side: -1, y: 1.55, len: 5.4, wid: 1.25, baseZ: 0.35 },
    { side: -1, y: 0.25, len: 4.6, wid: 1.05, baseZ: 0.05 },
    { side: -1, y: -1.05, len: 3.6, wid: 0.85, baseZ: -0.25 },
    { side: 1, y: 1.55, len: 5.4, wid: 1.25, baseZ: -0.35 },
    { side: 1, y: 0.25, len: 4.6, wid: 1.05, baseZ: -0.05 },
    { side: 1, y: -1.05, len: 3.6, wid: 0.85, baseZ: 0.25 },
  ];
  wingSpecs.forEach((ws, idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(ws.side * 2.55, ws.y, -0.6);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(ws.wid * 0.55, ws.len, 4), bossWingMat);
    blade.rotation.z = ws.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    blade.scale.set(1, 1, 0.22);
    blade.position.x = ws.side * (ws.len * 0.52);
    pivot.add(blade);
    bossWingsGroup.add(pivot);
    bossWings.push({ pivot, side: ws.side, baseZ: ws.baseZ, phase: idx * 0.6 });
  });
  bossBodyGroup.add(bossWingsGroup);

  // 3 Orbiting Rune Shield Satellites
  const bossSatellitesGroup = new THREE.Group();
  const bossSatMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0xa855f7,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.5,
    flatShading: true,
  });
  const bossSatellites = [];
  for (let i = 0; i < 3; i += 1) {
    const sat = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), bossSatMat);
    sat.scale.set(0.85, 1.35, 0.35);
    bossSatellitesGroup.add(sat);
    bossSatellites.push({ mesh: sat, angleOffset: (i / 3) * Math.PI * 2 });
  }
  bossGroup.add(bossSatellitesGroup);

  // Two menacing glowing eyes
  const bossEyesGroup = new THREE.Group();
  const bossEyeGeo = new THREE.OctahedronGeometry(0.46, 0);
  const bossEyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const leftEye = new THREE.Mesh(bossEyeGeo, bossEyeMat);
  leftEye.position.set(-1.05, 0.48, 2.55);
  leftEye.scale.set(1.3, 0.62, 0.7);
  leftEye.rotation.z = -0.28;
  const rightEye = new THREE.Mesh(bossEyeGeo, bossEyeMat);
  rightEye.position.set(1.05, 0.48, 2.55);
  rightEye.scale.set(1.3, 0.62, 0.7);
  rightEye.rotation.z = 0.28;
  bossEyesGroup.add(leftEye, rightEye);
  bossBodyGroup.add(bossEyesGroup);

  // Triple Concentric Magic Circle Rings (outer sacred, mid tilted, fast inner)
  const bossRing1Mat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bossRing1 = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.2, 8, 32), bossRing1Mat);
  bossRing1.rotation.set(Math.PI * 0.38, 0.25, 0);
  bossGroup.add(bossRing1);

  const bossRing2Mat = new THREE.MeshBasicMaterial({
    color: 0xec4899,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bossRing2 = new THREE.Mesh(new THREE.TorusGeometry(6.6, 0.14, 6, 36), bossRing2Mat);
  bossRing2.rotation.set(-Math.PI * 0.32, -0.35, 0.4);
  bossGroup.add(bossRing2);

  const bossRing3Mat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bossRing3 = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.12, 6, 28), bossRing3Mat);
  bossRing3.rotation.set(Math.PI * 0.5, 0.4, 0.2);
  bossGroup.add(bossRing3);

  // 60 Orbiting Boss Aura Spark Particles (THREE.Points)
  const bossAuraCount = 60;
  const bossAuraPos = new Float32Array(bossAuraCount * 3);
  for (let i = 0; i < bossAuraCount; i += 1) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const r = 4.2 + rand() * 3.2;
    bossAuraPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    bossAuraPos[i * 3 + 1] = r * Math.cos(phi);
    bossAuraPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const bossAuraGeo = new THREE.BufferGeometry();
  bossAuraGeo.setAttribute('position', new THREE.BufferAttribute(bossAuraPos, 3));
  const bossAuraMat = new THREE.PointsMaterial({
    color: 0xe879f9,
    size: 0.85,
    map: softParticleTex || null,
    alphaTest: 0.01,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bossAuraPoints = new THREE.Points(bossAuraGeo, bossAuraMat);
  bossGroup.add(bossAuraPoints);

  // Purified golden victory halo (shown when boss defeated)
  const bossVictoryHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bossVictoryHalo = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.24, 8, 32), bossVictoryHaloMat);
  bossVictoryHalo.rotation.x = Math.PI / 2;
  bossVictoryHalo.position.y = 3.5;
  bossVictoryHalo.visible = false;
  bossGroup.add(bossVictoryHalo);

  // Gorgeous Translucent 3D Cross-Island Victory Rainbow Arc (revealed when Boss is defeated!)
  const victoryRainbow = new THREE.Group();
  victoryRainbow.name = 'VictoryRainbow';
  victoryRainbow.position.set(0, WATER_LEVEL + 1.5, -6);
  const rainbowHexes = [0xf87171, 0xfb923c, 0xfde047, 0x4ade80, 0x38bdf8, 0xa78bfa];
  rainbowHexes.forEach((hex, idx) => {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(56 - idx * 1.15, 0.62, 6, 48, Math.PI),
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    victoryRainbow.add(arc);
  });
  victoryRainbow.visible = false;
  root.add(victoryRainbow);

  // Active expanding shockwave rings & 3D sync combo lightning beams
  const activeShockwaves = [];
  const activeComboBeams = [];
  const shockwaveGeo = new THREE.TorusGeometry(1.0, 0.14, 8, 32);

  // Forgiving invisible tap hitbox for mobile raycasting
  const bossHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(6.2, 10, 10),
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
    hitFlashDuration: 0.5,
    hitIsCrit: false,
  };

  function applyBossVisuals() {
    const enraged = !bossState.defeated && bossState.hpRatio < 0.5;
    if (bossState.defeated) {
      bossCoreMat.color.setHex(0xfbbf24);
      bossCoreMat.emissive.setHex(0xfde047);
      bossCoreMat.emissiveIntensity = 1.05;
      bossCoreMesh.scale.set(0.82, 1.32, 0.82);
      bossHeartMat.color.setHex(0xfef9c3);
      bossHeartMat.emissive.setHex(0xfde047);
      bossHeartMat.emissiveIntensity = 1.4;
      bossSpikesGroup.visible = false;
      bossEyesGroup.visible = false;
      bossSatellitesGroup.visible = false;
      bossWingMat.color.setHex(0xfde047);
      bossWingMat.opacity = 0.58;
      bossRing1Mat.color.setHex(0xfde047);
      bossRing1Mat.opacity = 0.72;
      bossRing2Mat.color.setHex(0x38bdf8);
      bossRing2Mat.opacity = 0.55;
      bossRing3Mat.color.setHex(0xfef9c3);
      bossRing3Mat.opacity = 0.65;
      bossAuraMat.color.setHex(0xfde047);
      bossVictoryHalo.visible = true;
      victoryRainbow.visible = true;
    } else {
      const auraScale = 0.35 + bossState.hpRatio * 0.75;
      bossCoreMat.color.setHex(0x17153b);
      bossCoreMat.emissive.copy(bossState.color);
      bossCoreMat.emissiveIntensity = enraged ? 0.95 : 0.45 + bossState.hpRatio * 0.55;
      bossCoreMesh.scale.set(1, 1, 1);
      bossHeartMat.color.setHex(enraged ? 0xff4d4f : 0xfde047);
      bossHeartMat.emissive.setHex(enraged ? 0xff2d20 : bossState.color.getHex());
      bossHeartMat.emissiveIntensity = enraged ? 1.85 : 1.15;
      bossSpikesGroup.visible = true;
      bossSpikeMat.emissive.copy(bossState.color);
      bossSpikeMat.emissiveIntensity = enraged ? 0.95 : 0.45;
      bossEyesGroup.visible = true;
      bossSatellitesGroup.visible = true;
      bossSatMat.emissive.setHex(enraged ? 0xff4d4f : bossState.color.getHex());
      bossWingMat.color.setHex(enraged ? 0xff5a5f : bossState.color.getHex());
      bossWingMat.opacity = enraged ? 0.9 : 0.72;
      bossRing1Mat.color.copy(bossState.color);
      bossRing1Mat.opacity = 0.4 + auraScale * 0.48;
      bossRing2Mat.color.copy(bossState.color).offsetHSL(0.08, 0.1, 0.1);
      bossRing2Mat.opacity = 0.3 + auraScale * 0.42;
      bossRing3Mat.color.setHex(enraged ? 0xff4d4f : 0xfde047);
      bossRing3Mat.opacity = enraged ? 0.85 : 0.52;
      bossAuraMat.color.setHex(enraged ? 0xfb7185 : bossState.color.getHex());
      bossVictoryHalo.visible = false;
      victoryRainbow.visible = false;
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
  const avatarHitGeo = new THREE.CylinderGeometry(1.5, 1.5, 4.6, 8);
  const avatarEyeGeo = new THREE.SphereGeometry(0.065, 6, 6);
  const avatarEyeMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const avatarBeamGeo = new THREE.CylinderGeometry(0.28, 0.72, 11, 10, 1, true);

  function createAvatarBadgeTexture(member, isStuck) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 58;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const accent = isStuck ? '#ff5a5f' : (member.avatarColor || '#34d399');
    const r = 24;
    const w = canvas.width - 8;
    const h = canvas.height - 8;
    const x = 4;
    const y = 4;

    // Compact frosted single-line pill background
    ctx.fillStyle = isStuck ? 'rgba(69, 10, 15, 0.84)' : 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 2.5;
    ctx.strokeStyle = accent;
    ctx.stroke();

    // Compact colored presence dot (replaces oversized duplicate initial circle)
    const cx = 26;
    const cy = 29;
    ctx.fillStyle = member.isOnline ? '#22c55e' : (member.avatarColor || '#38bdf8');
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    const nameStr = String(member.name || '同伴');
    const crown = member.isAdmin ? '👑' : '';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`${crown}${nameStr.slice(0, 6)}`, 44, 30);

    // Right-aligned compact streak / status pill text
    ctx.textAlign = 'right';
    ctx.font = 'bold 18px sans-serif';
    if (isStuck) {
      ctx.fillStyle = '#fca5a5';
      ctx.fillText('⚠️ 求救', canvas.width - 18, 30);
    } else {
      const streak = member.streakDays || 0;
      const mins = member.weeklyMinutes || 0;
      ctx.fillStyle = streak > 0 ? '#fde68a' : '#6ee7b7';
      ctx.fillText(streak > 0 ? `🔥${streak}天 · ${mins}分` : `✨${mins}分`, canvas.width - 18, 30);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  const VALID_AVATAR_STYLES = ['explorer', 'runner', 'yogi', 'lifter', 'cat', 'knight'];
  const VALID_BACK_GEAR = ['none', 'angel_wings', 'royal_cape', 'cyber_wings', 'sakura_aura', 'phoenix_wings', 'gift_sack', 'snowflake_aura', 'firework_cape'];
  const VALID_HAND_GEAR = ['none', 'star_staff', 'sun_blade', 'gold_dumbbells', 'lantern', 'golden_drumstick', 'candy_cane', 'sparkler_wand'];
  const VALID_HEAD_GEAR = ['default', 'gold_crown', 'star_halo', 'flower_wreath', 'cyber_visor', 'star_tiara', 'santa_hat', 'sunrise_crown'];

  function normalizeAvatarGear(gear) {
    const g = gear && typeof gear === 'object' ? gear : {};
    return {
      back: VALID_BACK_GEAR.includes(g.back) ? g.back : 'none',
      hand: VALID_HAND_GEAR.includes(g.hand) ? g.hand : 'none',
      head: VALID_HEAD_GEAR.includes(g.head) ? g.head : 'default',
    };
  }

  function createChatBubbleTexture(text) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const cleanText = String(text || '').trim().slice(0, 64);
    const r = 28;
    const x = 14;
    const y = 10;
    const w = canvas.width - 28;
    const h = 116;

    // Crisp cream-white comic speech bubble with pointer tail
    ctx.fillStyle = 'rgba(255, 253, 245, 0.97)';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(canvas.width / 2 + 18, y + h);
    ctx.lineTo(canvas.width / 2, y + h + 22);
    ctx.lineTo(canvas.width / 2 - 18, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wrap text cleanly into up to 2 lines (CJK-friendly)
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxWidth = w - 48;
    const lines = [];
    let current = '';
    for (const ch of cleanText) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
        if (lines.length === 1) continue;
        break;
      } else {
        current = test;
      }
    }
    if (current && lines.length < 2) {
      lines.push(current);
    }
    if (lines.length === 2 && lines.join('').length < cleanText.length) {
      lines[1] = `${lines[1].slice(0, -1)}…`;
    }

    if (lines.length === 1) {
      ctx.fillText(lines[0], canvas.width / 2, y + h / 2 + 2);
    } else if (lines.length >= 2) {
      ctx.fillText(lines[0], canvas.width / 2, y + h / 2 - 17);
      ctx.fillText(lines[1], canvas.width / 2, y + h / 2 + 19);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function tagInteractable(obj, memberId, memberName) {
    obj.userData = { type: 'member', memberId, memberName };
    obj.traverse((child) => {
      child.userData = { type: 'member', memberId, memberName };
    });
  }

  function createMemberAvatar(member) {
    const group = new THREE.Group();
    const color = new THREE.Color(member.avatarColor || '#38bdf8');
    const avatarStyle = VALID_AVATAR_STYLES.includes(member.avatarStyle)
      ? member.avatarStyle
      : 'explorer';
    const avatarGear = normalizeAvatarGear(member.avatarGear);
    const appearanceKey = `${avatarStyle}|${avatarGear.back}|${avatarGear.hand}|${avatarGear.head}`;
    const styleExtras = {};

    if (contactShadowTex) {
      const contactShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 2.2),
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        })
      );
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.y = 0.03;
      group.add(contactShadow);
    }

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

    const bodyMat = applyFresnelRim(
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.14,
        roughness: 0.55,
        flatShading: true,
      }),
      1.0
    );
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

    const headMat = applyFresnelRim(
      new THREE.MeshStandardMaterial({
        color: 0xfde6cd,
        roughness: 0.65,
        flatShading: true,
      }),
      0.65
    );
    const head = new THREE.Mesh(avatarHeadGeo, headMat);
    head.position.y = 1.98;
    head.castShadow = true;
    bodyGroup.add(head);

    const leftEye = new THREE.Mesh(avatarEyeGeo, avatarEyeMat);
    leftEye.position.set(-0.16, 2.02, 0.42);
    bodyGroup.add(leftEye);

    const rightEye = new THREE.Mesh(avatarEyeGeo, avatarEyeMat);
    rightEye.position.set(0.16, 2.02, 0.42);
    bodyGroup.add(rightEye);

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

    // --- Upgraded RPG Hero Base Clothing (Pauldrons, Chest Crystal Emblem, Waist Sash, Boots) ---
    const goldMat = applyFresnelRim(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.65,
        flatShading: true,
      }),
      0.8
    );
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x3b2f2f,
      roughness: 0.72,
      metalness: 0.25,
      flatShading: true,
    });

    const pauldronGeo = new THREE.SphereGeometry(0.22, 7, 7);
    const leftPauldron = new THREE.Mesh(pauldronGeo, goldMat);
    leftPauldron.position.set(-0.56, 1.48, 0);
    leftPauldron.scale.set(1.15, 0.75, 1.05);
    const rightPauldron = new THREE.Mesh(pauldronGeo, goldMat);
    rightPauldron.position.set(0.56, 1.48, 0);
    rightPauldron.scale.set(1.15, 0.75, 1.05);
    bodyGroup.add(leftPauldron, rightPauldron);

    const chestCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.15, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.95,
        roughness: 0.2,
        flatShading: true,
      })
    );
    chestCrystal.position.set(0, 1.18, 0.48);
    chestCrystal.scale.set(0.9, 1.25, 0.55);
    bodyGroup.add(chestCrystal);

    const waistSash = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.08, 6, 14), goldMat);
    waistSash.rotation.x = Math.PI / 2;
    waistSash.position.y = 0.72;
    bodyGroup.add(waistSash);

    const bootGeo = new THREE.CylinderGeometry(0.15, 0.19, 0.32, 7);
    const leftBoot = new THREE.Mesh(bootGeo, bootMat);
    leftBoot.position.set(-0.22, 0.24, 0.06);
    const rightBoot = new THREE.Mesh(bootGeo, bootMat);
    rightBoot.position.set(0.22, 0.24, 0.06);
    const bootTrimGeo = new THREE.TorusGeometry(0.16, 0.035, 5, 10);
    bootTrimGeo.rotateX(Math.PI / 2);
    const leftBootTrim = new THREE.Mesh(bootTrimGeo, goldMat);
    leftBootTrim.position.set(-0.22, 0.38, 0.06);
    const rightBootTrim = new THREE.Mesh(bootTrimGeo, goldMat);
    rightBootTrim.position.set(0.22, 0.38, 0.06);
    bodyGroup.add(leftBoot, rightBoot, leftBootTrim, rightBootTrim);

    // --- 6 Distinct 3D Character Style Silhouettes & Accessories ---

    if (avatarStyle === 'explorer') {
      // Wide-brim adventurer hat + 3D hiking backpack + neckerchief scarf
      const hatMat = new THREE.MeshStandardMaterial({ color: 0xc89b6c, roughness: 0.85, flatShading: true });
      const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.88, 0.08, 12), hatMat);
      hatBrim.position.y = 2.34;
      bodyGroup.add(hatBrim);
      const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.5, 0.42, 10), hatMat);
      hatCrown.position.y = 2.58;
      bodyGroup.add(hatCrown);

      const packMat = new THREE.MeshStandardMaterial({ color: 0x7c5338, roughness: 0.85, flatShading: true });
      const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.85, 0.36), packMat);
      backpack.position.set(0, 1.06, -0.52);
      bodyGroup.add(backpack);
      const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.78, 8), goldMat);
      bedroll.rotation.z = Math.PI / 2;
      bedroll.position.set(0, 1.54, -0.52);
      bodyGroup.add(bedroll);

      const scarfMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7, flatShading: true });
      const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.1, 6, 12), scarfMat);
      scarfRing.rotation.x = Math.PI / 2;
      scarfRing.position.y = 1.56;
      bodyGroup.add(scarfRing);
      const scarfTail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 4), scarfMat);
      scarfTail.rotation.x = Math.PI;
      scarfTail.position.set(0, 1.32, 0.42);
      bodyGroup.add(scarfTail);
    } else if (avatarStyle === 'runner') {
      // Sleek sport visor + flowing wind cape
      const visorMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        flatShading: true,
      });
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.42), visorMat);
      visor.position.set(0, 2.24, 0.36);
      visor.rotation.x = 0.18;
      bodyGroup.add(visor);

      const capeMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.25,
        roughness: 0.5,
        side: THREE.DoubleSide,
        flatShading: true,
      });
      const capePivot = new THREE.Group();
      capePivot.position.set(0, 1.48, -0.38);
      const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.15), capeMat);
      cape.position.set(0, -0.55, -0.12);
      cape.rotation.x = 0.32;
      capePivot.add(cape);
      bodyGroup.add(capePivot);
      styleExtras.cape = capePivot;
    } else if (avatarStyle === 'yogi') {
      // Golden floating lotus halo behind head + 3 orbiting glowing meditation orbs
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.06, 8, 24), goldMat);
      halo.position.set(0, 2.08, -0.34);
      bodyGroup.add(halo);
      styleExtras.yogiHalo = halo;

      const orbGroup = new THREE.Group();
      orbGroup.position.set(0, 1.55, 0);
      const orbColors = [0x38bdf8, 0xfde047, 0xf472b6];
      const orbGeo = new THREE.OctahedronGeometry(0.16, 0);
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2;
        const orbMat = new THREE.MeshBasicMaterial({ color: orbColors[i] });
        const orb = new THREE.Mesh(orbGeo, orbMat);
        orb.position.set(Math.cos(a) * 1.12, 0, Math.sin(a) * 1.12);
        orbGroup.add(orb);
      }
      bodyGroup.add(orbGroup);
      styleExtras.yogiOrbs = orbGroup;
    } else if (avatarStyle === 'lifter') {
      // Broader athletic shoulders + golden championship belt + 2 dumbbells in hands
      body.scale.set(1.26, 1.02, 1.14);
      leftArm.position.x = -0.7;
      rightArm.position.x = 0.7;

      const shoulderGeo = new THREE.SphereGeometry(0.25, 8, 8);
      const leftShoulder = new THREE.Mesh(shoulderGeo, bodyMat);
      leftShoulder.position.set(-0.62, 1.46, 0);
      const rightShoulder = new THREE.Mesh(shoulderGeo, bodyMat);
      rightShoulder.position.set(0.62, 1.46, 0);
      bodyGroup.add(leftShoulder, rightShoulder);

      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.68, 0.22, 10), goldMat);
      belt.position.y = 0.76;
      bodyGroup.add(belt);

      const barMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.25 });
      const plateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, flatShading: true });
      const makeDumbbell = () => {
        const db = new THREE.Group();
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.62, 6), barMat);
        bar.rotation.z = Math.PI / 2;
        db.add(bar);
        const plateGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.11, 8);
        plateGeo.rotateZ(Math.PI / 2);
        const p1 = new THREE.Mesh(plateGeo, plateMat);
        p1.position.x = -0.24;
        const p2 = new THREE.Mesh(plateGeo, plateMat);
        p2.position.x = 0.24;
        db.add(p1, p2);
        return db;
      };
      const leftDb = makeDumbbell();
      leftDb.position.set(0, -0.38, 0.16);
      leftArm.add(leftDb);
      const rightDb = makeDumbbell();
      rightDb.position.set(0, -0.38, 0.16);
      rightArm.add(rightDb);
    } else if (avatarStyle === 'cat') {
      // Cute pointed cat ears + golden collar bell + wagging 3D tail
      const earGeo = new THREE.ConeGeometry(0.2, 0.44, 4);
      const innerEarMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.7, flatShading: true });
      const innerEarGeo = new THREE.ConeGeometry(0.11, 0.28, 4);

      const leftEar = new THREE.Mesh(earGeo, bodyMat);
      leftEar.position.set(-0.28, 2.48, 0.02);
      leftEar.rotation.z = 0.24;
      const leftInner = new THREE.Mesh(innerEarGeo, innerEarMat);
      leftInner.position.set(0, -0.02, 0.08);
      leftEar.add(leftInner);

      const rightEar = new THREE.Mesh(earGeo, bodyMat);
      rightEar.position.set(0.28, 2.48, 0.02);
      rightEar.rotation.z = -0.24;
      const rightInner = new THREE.Mesh(innerEarGeo, innerEarMat);
      rightInner.position.set(0, -0.02, 0.08);
      rightEar.add(rightInner);
      bodyGroup.add(leftEar, rightEar);

      const collarMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 6, 14), collarMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 1.56;
      bodyGroup.add(collar);

      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), goldMat);
      bell.position.set(0, 1.48, 0.39);
      bodyGroup.add(bell);

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.65, -0.5);
      const tailMesh = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 6, 12, Math.PI * 0.9), bodyMat);
      tailMesh.rotation.y = Math.PI / 2;
      tailMesh.position.set(0, 0.25, -0.35);
      tailPivot.add(tailMesh);
      bodyGroup.add(tailPivot);
      styleExtras.catTail = tailPivot;
    } else if (avatarStyle === 'knight') {
      // Crested fantasy knight helmet + glowing cyan/gold shield + heroic cape
      const steelMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.32,
        metalness: 0.72,
        flatShading: true,
      });
      const helmet = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.62, 8), steelMat);
      helmet.position.y = 2.15;
      bodyGroup.add(helmet);

      const visorSlit = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.11, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee })
      );
      visorSlit.position.set(0, 2.04, 0.48);
      bodyGroup.add(visorSlit);

      const plumeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.35, flatShading: true });
      const plume = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.76), plumeMat);
      plume.position.set(0, 2.62, -0.05);
      bodyGroup.add(plume);

      const shieldGroup = new THREE.Group();
      shieldGroup.position.set(-0.24, -0.08, 0.26);
      shieldGroup.rotation.y = -0.35;
      const shieldBody = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.36, 0.12, 6), goldMat);
      shieldBody.rotation.x = Math.PI / 2;
      const shieldCore = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      shieldCore.position.z = 0.08;
      shieldGroup.add(shieldBody, shieldCore);
      leftArm.add(shieldGroup);

      const capePivot = new THREE.Group();
      capePivot.position.set(0, 1.5, -0.4);
      const cape = new THREE.Mesh(
        new THREE.PlaneGeometry(0.98, 1.25),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6, side: THREE.DoubleSide, flatShading: true })
      );
      cape.position.set(0, -0.6, -0.1);
      cape.rotation.x = 0.22;
      capePivot.add(cape);
      bodyGroup.add(capePivot);
      styleExtras.cape = capePivot;
    }

    // --- Mix-and-Match 3D Back Gear (angel_wings, royal_cape, cyber_wings, sakura_aura) ---
    if (avatarGear.back === 'angel_wings') {
      const wingMat = applyFresnelRim(
        new THREE.MeshStandardMaterial({
          color: 0xf1f5f9,
          emissive: 0xfef08a,
          emissiveIntensity: 0.18,
          roughness: 0.42,
          metalness: 0.08,
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide,
          flatShading: true,
        }),
        0.75
      );
      const wingGoldMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.26,
        roughness: 0.34,
        metalness: 0.35,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        flatShading: true,
      });
      const makeAngelWing = (side) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.25, 1.32, -0.45);
        const upper = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.85, 4), wingMat);
        upper.rotation.z = side > 0 ? -Math.PI * 0.38 : Math.PI * 0.38;
        upper.scale.set(1, 1, 0.18);
        upper.position.set(side * 0.78, 0.35, -0.15);
        const lower = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.35, 4), wingGoldMat);
        lower.rotation.z = side > 0 ? -Math.PI * 0.56 : Math.PI * 0.56;
        lower.scale.set(1, 1, 0.16);
        lower.position.set(side * 0.62, -0.15, -0.18);
        pivot.add(upper, lower);
        bodyGroup.add(pivot);
        return pivot;
      };
      styleExtras.backWings = [makeAngelWing(-1), makeAngelWing(1)];
    } else if (avatarGear.back === 'royal_cape') {
      const rCapePivot = new THREE.Group();
      rCapePivot.position.set(0, 1.54, -0.44);
      const rCape = new THREE.Mesh(
        new THREE.PlaneGeometry(1.22, 1.48),
        new THREE.MeshStandardMaterial({
          color: 0xb91c1c,
          emissive: 0x450a0a,
          emissiveIntensity: 0.25,
          roughness: 0.55,
          side: THREE.DoubleSide,
          flatShading: true,
        })
      );
      rCape.position.set(0, -0.72, -0.12);
      rCape.rotation.x = 0.22;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.12, 0.04), goldMat);
      trim.position.set(0, -1.42, -0.26);
      const claspL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), goldMat);
      claspL.position.set(-0.46, -0.02, 0.06);
      const claspR = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), goldMat);
      claspR.position.set(0.46, -0.02, 0.06);
      rCapePivot.add(rCape, trim, claspL, claspR);
      bodyGroup.add(rCapePivot);
      styleExtras.gearCape = rCapePivot;
    } else if (avatarGear.back === 'cyber_wings') {
      const cyanBladeMat = applyFresnelRim(
        new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.36,
          roughness: 0.25,
          metalness: 0.35,
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
          flatShading: true,
        }),
        0.8
      );
      const magBladeMat = new THREE.MeshStandardMaterial({
        color: 0xf0abfc,
        emissive: 0xa21caf,
        emissiveIntensity: 0.32,
        roughness: 0.25,
        metalness: 0.35,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        flatShading: true,
      });
      const makeCyberWing = (side) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.28, 1.35, -0.48);
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 0.06), cyanBladeMat);
        b1.position.set(side * 0.88, 0.42, -0.12);
        b1.rotation.z = side * 0.38;
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.18, 0.06), magBladeMat);
        b2.position.set(side * 0.72, 0.02, -0.14);
        b2.rotation.z = side * 0.12;
        const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.06), cyanBladeMat);
        b3.position.set(side * 0.56, -0.34, -0.16);
        b3.rotation.z = -side * 0.16;
        pivot.add(b1, b2, b3);
        bodyGroup.add(pivot);
        return pivot;
      };
      styleExtras.backWings = [makeCyberWing(-1), makeCyberWing(1)];
    } else if (avatarGear.back === 'sakura_aura') {
      const auraGroup = new THREE.Group();
      auraGroup.position.set(0, 1.35, -0.52);
      const auraRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.06, 6, 24),
        new THREE.MeshBasicMaterial({
          color: 0xf9a8d4,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      auraGroup.add(auraRing);
      const petalGeo = new THREE.OctahedronGeometry(0.16, 0);
      const petalMat = new THREE.MeshBasicMaterial({ color: 0xfbcfe8 });
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const pt = new THREE.Mesh(petalGeo, petalMat);
        pt.position.set(Math.cos(a) * 1.22, Math.sin(a) * 1.22, 0.05);
        auraGroup.add(pt);
      }
      bodyGroup.add(auraGroup);
      styleExtras.backAura = auraGroup;
    } else if (avatarGear.back === 'phoenix_wings') {
      // Legendary Blazing Phoenix Wings (3 fiery crimson-orange-gold feather layers per wing)
      const crimsonWingMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const orangeWingMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const goldTipMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const makePhoenixWing = (side) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.28, 1.38, -0.48);
        const topFeather = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.35, 4), crimsonWingMat);
        topFeather.rotation.z = side > 0 ? -Math.PI * 0.34 : Math.PI * 0.34;
        topFeather.scale.set(1, 1, 0.2);
        topFeather.position.set(side * 1.0, 0.56, -0.14);
        const midFeather = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.95, 4), orangeWingMat);
        midFeather.rotation.z = side > 0 ? -Math.PI * 0.48 : Math.PI * 0.48;
        midFeather.scale.set(1, 1, 0.18);
        midFeather.position.set(side * 0.86, 0.08, -0.18);
        const tipFeather = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.48, 4), goldTipMat);
        tipFeather.rotation.z = side > 0 ? -Math.PI * 0.62 : Math.PI * 0.62;
        tipFeather.scale.set(1, 1, 0.16);
        tipFeather.position.set(side * 0.68, -0.35, -0.2);
        pivot.add(topFeather, midFeather, tipFeather);
        bodyGroup.add(pivot);
        return pivot;
      };
      styleExtras.backWings = [makePhoenixWing(-1), makePhoenixWing(1)];
    } else if (avatarGear.back === 'gift_sack') {
      // Christmas Holiday Santa Gift Sack overflowing with wrapped presents
      const sackGroup = new THREE.Group();
      sackGroup.position.set(0, 1.15, -0.58);
      const sackMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0x450a0a,
        emissiveIntensity: 0.25,
        roughness: 0.65,
        flatShading: true,
      });
      const sackBody = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 1), sackMat);
      sackBody.scale.set(1.05, 1.18, 0.85);
      const sackNeck = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 6, 12), goldMat);
      sackNeck.rotation.x = Math.PI / 2;
      sackNeck.position.y = 0.52;
      const boxGreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.32, 0.32),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45, flatShading: true })
      );
      boxGreen.position.set(-0.18, 0.72, -0.04);
      boxGreen.rotation.z = 0.22;
      const boxGold = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.26, 0.26),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.35, roughness: 0.35, flatShading: true })
      );
      boxGold.position.set(0.18, 0.68, 0.02);
      boxGold.rotation.z = -0.25;
      sackGroup.add(sackBody, sackNeck, boxGreen, boxGold);
      bodyGroup.add(sackGroup);
    } else if (avatarGear.back === 'snowflake_aura') {
      // Christmas Aurora Snowflake Halo behind avatar (glowing ice-blue & gold rings + 6 crystals)
      const snowAuraGroup = new THREE.Group();
      snowAuraGroup.position.set(0, 1.4, -0.52);
      const outerIceRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.24, 0.055, 6, 24),
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const innerGoldRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.86, 0.04, 6, 18),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      snowAuraGroup.add(outerIceRing, innerGoldRing);
      const flakeGeo = new THREE.OctahedronGeometry(0.18, 0);
      const flakeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const fl = new THREE.Mesh(flakeGeo, flakeMat);
        fl.scale.set(0.85, 1.35, 0.45);
        fl.rotation.z = a;
        fl.position.set(Math.cos(a) * 1.24, Math.sin(a) * 1.24, 0.06);
        snowAuraGroup.add(fl);
      }
      bodyGroup.add(snowAuraGroup);
      styleExtras.backAura = snowAuraGroup;
    } else if (avatarGear.back === 'firework_cape') {
      // v17 New Year Midnight Firework Cape with rising gold/crimson/cyan embers
      const fwCapePivot = new THREE.Group();
      fwCapePivot.position.set(0, 1.54, -0.44);
      const fwCape = new THREE.Mesh(
        new THREE.PlaneGeometry(1.24, 1.5),
        applyFresnelRim(
          new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            emissive: 0x1e1b4b,
            emissiveIntensity: 0.35,
            roughness: 0.45,
            side: THREE.DoubleSide,
            flatShading: true,
          }),
          0.95
        )
      );
      fwCape.position.set(0, -0.72, -0.12);
      fwCape.rotation.x = 0.22;
      const fwHem = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.045, 6, 16, Math.PI),
        goldMat
      );
      fwHem.position.set(0, -1.42, -0.26);
      fwHem.rotation.z = Math.PI;
      fwCapePivot.add(fwCape, fwHem);

      const emberColors = [0xfbbf24, 0xf43f5e, 0x38bdf8, 0xa855f7];
      const emberGeo = new THREE.SphereGeometry(0.065, 6, 6);
      const embers = [];
      for (let i = 0; i < 10; i += 1) {
        const em = new THREE.Mesh(
          emberGeo,
          new THREE.MeshBasicMaterial({ color: emberColors[i % emberColors.length] })
        );
        const ex = (i % 5 - 2) * 0.22;
        em.position.set(ex, -1.25 + (i % 3) * 0.35, -0.22);
        fwCapePivot.add(em);
        embers.push({ mesh: em, baseX: ex, phase: i * 0.63 });
      }
      bodyGroup.add(fwCapePivot);
      styleExtras.gearCape = fwCapePivot;
      styleExtras.fireworkCapeEmbers = embers;
    }

    // --- Mix-and-Match 3D Hand Gear (star_staff, sun_blade, gold_dumbbells, lantern) ---
    if (avatarGear.hand === 'star_staff') {
      const staffGroup = new THREE.Group();
      staffGroup.position.set(0.14, -0.12, 0.22);
      staffGroup.rotation.x = 0.25;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.35, 7), goldMat);
      shaft.position.y = 0.45;
      const starCrystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x67e8f9,
          emissiveIntensity: 1.25,
          roughness: 0.15,
          flatShading: true,
        })
      );
      starCrystal.position.y = 1.78;
      const staffHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.38, 0.04, 6, 16),
        new THREE.MeshBasicMaterial({ color: 0xfde047 })
      );
      staffHalo.position.y = 1.78;
      staffGroup.add(shaft, starCrystal, staffHalo);
      rightArm.add(staffGroup);
      styleExtras.staffCrystal = starCrystal;
    } else if (avatarGear.hand === 'sun_blade') {
      const swordGroup = new THREE.Group();
      swordGroup.position.set(0.14, -0.14, 0.24);
      swordGroup.rotation.x = 0.25;
      swordGroup.rotation.z = -0.14;
      styleExtras.hasSunBlade = true;
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 6), goldMat);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.14), goldMat);
      guard.position.y = 0.22;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 1.62, 0.06),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xfbbf24,
          emissiveIntensity: 0.85,
          roughness: 0.2,
          metalness: 0.5,
          flatShading: true,
        })
      );
      blade.position.y = 1.05;
      const edgeGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 1.5, 0.08),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      edgeGlow.position.y = 1.05;
      swordGroup.add(hilt, guard, blade, edgeGlow);
      rightArm.add(swordGroup);
    } else if (avatarGear.hand === 'gold_dumbbells') {
      const makeGoldDb = () => {
        const db = new THREE.Group();
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.66, 6), goldMat);
        bar.rotation.z = Math.PI / 2;
        const pGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 8);
        pGeo.rotateZ(Math.PI / 2);
        const p1 = new THREE.Mesh(pGeo, goldMat);
        p1.position.x = -0.25;
        const p2 = new THREE.Mesh(pGeo, goldMat);
        p2.position.x = 0.25;
        db.add(bar, p1, p2);
        return db;
      };
      const gDbL = makeGoldDb();
      gDbL.position.set(0, -0.38, 0.18);
      leftArm.add(gDbL);
      const gDbR = makeGoldDb();
      gDbR.position.set(0, -0.38, 0.18);
      rightArm.add(gDbR);
    } else if (avatarGear.hand === 'lantern') {
      const lanGroup = new THREE.Group();
      lanGroup.position.set(0.14, -0.15, 0.24);
      lanGroup.rotation.x = 0.2;
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.055, 1.95, 6),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })
      );
      pole.position.y = 0.4;
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.42), goldMat);
      hook.position.set(0, 1.38, 0.18);
      const lanternCrystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.26, 0),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.35,
          roughness: 0.15,
        })
      );
      lanternCrystal.position.set(0, 1.05, 0.34);
      lanGroup.add(pole, hook, lanternCrystal);
      rightArm.add(lanGroup);
    } else if (avatarGear.hand === 'golden_drumstick') {
      // Legendary Golden Roast Drumstick Scepter crowned with a tiny rotating star halo
      const drumGroup = new THREE.Group();
      drumGroup.position.set(0.14, -0.14, 0.26);
      drumGroup.rotation.x = 0.35;
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.6, flatShading: true });
      const boneShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.72, 6), boneMat);
      boneShaft.position.y = 0.18;
      const knobL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), boneMat);
      knobL.position.set(-0.07, -0.18, 0);
      const knobR = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), boneMat);
      knobR.position.set(0.07, -0.18, 0);
      const roastMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        emissive: 0xb45309,
        emissiveIntensity: 0.42,
        roughness: 0.32,
        metalness: 0.35,
        flatShading: true,
      });
      const meat = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), roastMat);
      meat.scale.set(0.95, 1.38, 0.95);
      meat.position.y = 0.88;
      const drumHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.045, 6, 16),
        new THREE.MeshBasicMaterial({ color: 0xfde047 })
      );
      drumHalo.rotation.x = Math.PI / 2;
      drumHalo.position.y = 1.48;
      drumGroup.add(boneShaft, knobL, knobR, meat, drumHalo);
      rightArm.add(drumGroup);
      styleExtras.staffCrystal = drumHalo;
    } else if (avatarGear.hand === 'candy_cane') {
      // Christmas Holiday Giant Glowing Candy Cane Staff
      const caneGroup = new THREE.Group();
      caneGroup.position.set(0.14, -0.14, 0.24);
      caneGroup.rotation.x = 0.24;
      const redCaneMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x991b1b,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        flatShading: true,
      });
      const whiteCaneMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xe2e8f0,
        emissiveIntensity: 0.25,
        roughness: 0.25,
        flatShading: true,
      });
      for (let s = 0; s < 6; s += 1) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.075, 0.34, 8),
          s % 2 === 0 ? redCaneMat : whiteCaneMat
        );
        seg.position.y = -0.25 + s * 0.34;
        caneGroup.add(seg);
      }
      const hookArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.075, 8, 16, Math.PI),
        redCaneMat
      );
      hookArc.position.set(0, 1.62, 0.24);
      hookArc.rotation.y = Math.PI / 2;
      const bow = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), goldMat);
      bow.position.set(0, 1.38, 0.08);
      caneGroup.add(hookArc, bow);
      rightArm.add(caneGroup);
    } else if (avatarGear.hand === 'sparkler_wand') {
      // v17 2027 Wish Sparkler Wand (golden rod + glowing core + halo + orbiting sparks)
      const spGroup = new THREE.Group();
      spGroup.position.set(0.14, -0.12, 0.24);
      spGroup.rotation.x = 0.24;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.85, 8), goldMat);
      rod.position.y = 0.52;
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xfde047,
          emissiveIntensity: 1.35,
          roughness: 0.15,
        })
      );
      core.position.y = 1.54;
      const outerHalo = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 10, 10),
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      outerHalo.position.y = 1.54;
      const sparkOrbit = new THREE.Group();
      sparkOrbit.position.y = 1.54;
      const spDotGeo = new THREE.SphereGeometry(0.06, 6, 6);
      const spColors = [0xfde047, 0xf472b6, 0x38bdf8, 0xffffff];
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2;
        const dot = new THREE.Mesh(spDotGeo, new THREE.MeshBasicMaterial({ color: spColors[i] }));
        dot.position.set(Math.cos(a) * 0.42, (i % 2 === 0 ? 1 : -1) * 0.12, Math.sin(a) * 0.42);
        sparkOrbit.add(dot);
      }
      spGroup.add(rod, core, outerHalo, sparkOrbit);
      rightArm.add(spGroup);
      styleExtras.sparklerOrbit = sparkOrbit;
    }

    // --- Mix-and-Match 3D Head Gear (gold_crown, star_halo, flower_wreath, cyber_visor) ---
    if (avatarGear.head === 'gold_crown') {
      const crownGroup = new THREE.Group();
      crownGroup.position.y = 2.48;
      const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.18, 10), goldMat);
      crownGroup.add(baseRing);
      const pointGeo = new THREE.ConeGeometry(0.1, 0.28, 4);
      const gemColors = [0xef4444, 0x10b981, 0x38bdf8, 0xef4444, 0x10b981];
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        const pt = new THREE.Mesh(pointGeo, goldMat);
        pt.position.set(Math.cos(a) * 0.35, 0.2, Math.sin(a) * 0.35);
        crownGroup.add(pt);
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.075, 0),
          new THREE.MeshBasicMaterial({ color: gemColors[i] })
        );
        gem.position.set(Math.cos(a) * 0.41, 0.02, Math.sin(a) * 0.41);
        crownGroup.add(gem);
      }
      bodyGroup.add(crownGroup);
    } else if (avatarGear.head === 'star_halo') {
      const hRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.56, 0.055, 8, 24),
        new THREE.MeshBasicMaterial({
          color: 0xfde047,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      hRing.rotation.x = Math.PI / 2;
      hRing.position.y = 2.78;
      bodyGroup.add(hRing);
      styleExtras.headHalo = hRing;
    } else if (avatarGear.head === 'flower_wreath') {
      const wreathGroup = new THREE.Group();
      wreathGroup.position.y = 2.34;
      const vineRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.47, 0.055, 6, 16),
        new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.7 })
      );
      vineRing.rotation.x = Math.PI / 2;
      wreathGroup.add(vineRing);
      const fCols = [0xf472b6, 0xfde047, 0x7dd3fc, 0xfb7185, 0xfef9c3, 0xc084fc];
      const fGeo = new THREE.OctahedronGeometry(0.11, 0);
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const fl = new THREE.Mesh(fGeo, new THREE.MeshBasicMaterial({ color: fCols[i] }));
        fl.position.set(Math.cos(a) * 0.48, 0.06, Math.sin(a) * 0.48);
        wreathGroup.add(fl);
      }
      bodyGroup.add(wreathGroup);
    } else if (avatarGear.head === 'cyber_visor') {
      const cVisor = new THREE.Mesh(
        new THREE.BoxGeometry(0.82, 0.22, 0.36),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      cVisor.position.set(0, 2.05, 0.38);
      bodyGroup.add(cVisor);
    } else if (avatarGear.head === 'star_tiara') {
      // Legendary Radiant Golden Star-Crest Tiara studded with glowing cyan starlight gems
      const tiaraGroup = new THREE.Group();
      tiaraGroup.position.y = 2.44;
      const tiaraArc = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 6, 18, Math.PI * 1.15), goldMat);
      tiaraArc.rotation.x = Math.PI / 2;
      tiaraArc.rotation.z = -Math.PI * 0.075;
      tiaraGroup.add(tiaraArc);

      const starCrest = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.22, 0),
        new THREE.MeshStandardMaterial({
          color: 0x67e8f9,
          emissive: 0x22d3ee,
          emissiveIntensity: 1.35,
          roughness: 0.15,
          flatShading: true,
        })
      );
      starCrest.position.set(0, 0.22, 0.44);
      starCrest.scale.set(0.85, 1.3, 0.55);
      tiaraGroup.add(starCrest);

      const sideGemGeo = new THREE.OctahedronGeometry(0.11, 0);
      const sideGemMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      const gemL = new THREE.Mesh(sideGemGeo, sideGemMat);
      gemL.position.set(-0.28, 0.12, 0.36);
      const gemR = new THREE.Mesh(sideGemGeo, sideGemMat);
      gemR.position.set(0.28, 0.12, 0.36);
      tiaraGroup.add(gemL, gemR);
      bodyGroup.add(tiaraGroup);
    } else if (avatarGear.head === 'santa_hat') {
      // Christmas Holiday Classic Red & White Santa Hat with Fluffy Pom-Pom
      const santaGroup = new THREE.Group();
      santaGroup.position.y = 2.34;
      const furMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe2e8f0, emissiveIntensity: 0.2, roughness: 0.85, flatShading: true });
      const hatRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.3, roughness: 0.65, flatShading: true });
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.13, 8, 16), furMat);
      brim.rotation.x = Math.PI / 2;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.92, 10), hatRedMat);
      cone.position.set(0, 0.45, -0.06);
      cone.rotation.x = -0.26;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), furMat);
      pom.position.set(0, 0.9, -0.22);
      santaGroup.add(brim, cone, pom);
      bodyGroup.add(santaGroup);
    } else if (avatarGear.head === 'sunrise_crown') {
      // v17 New Year Sunrise Crown (floating golden torus ring + 5 sunrays + glowing sunrise orb)
      const sunCrown = new THREE.Group();
      sunCrown.position.y = 2.66;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 8, 18), goldMat);
      ring.rotation.x = Math.PI / 2;
      sunCrown.add(ring);
      const rayGeo = new THREE.ConeGeometry(0.08, 0.34, 5);
      for (let i = 0; i < 5; i += 1) {
        const a = ((i - 2) / 4) * Math.PI * 0.72;
        const ray = new THREE.Mesh(rayGeo, goldMat);
        ray.position.set(Math.sin(a) * 0.44, 0.22, Math.cos(a) * 0.38);
        ray.rotation.z = -Math.sin(a) * 0.35;
        sunCrown.add(ray);
      }
      const sunCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0xffedd5,
          emissive: 0xf97316,
          emissiveIntensity: 1.4,
          roughness: 0.2,
        })
      );
      sunCore.position.set(0, 0.26, 0.32);
      sunCrown.add(sunCore);
      bodyGroup.add(sunCrown);
      styleExtras.sunriseCrown = sunCrown;
    }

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

    // Tall translucent SOS light pillar so stuck friends are spotted across the island
    const sosBeamMat = new THREE.MeshBasicMaterial({
      color: 0xff5a5f,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sosBeam = new THREE.Mesh(avatarBeamGeo, sosBeamMat);
    sosBeam.position.y = 5.5;
    sosBeam.visible = false;
    group.add(sosBeam);

    // Floating 3D billboard nameplate sprite above avatar head (anti-overlap sleek proportions)
    const initTex = createAvatarBadgeTexture(member, false);
    const labelMat = new THREE.SpriteMaterial({
      map: initTex,
      transparent: true,
      depthTest: true,
    });
    const labelSprite = new THREE.Sprite(labelMat);
    labelSprite.position.set(0, 3.32, 0);
    labelSprite.scale.set(2.15, 0.36, 1);
    labelSprite.renderOrder = 10;
    group.add(labelSprite);

    // Floating 3D comic speech bubble sprite above nameplate (shown via showChatBubble)
    const chatMat = new THREE.SpriteMaterial({
      transparent: true,
      opacity: 0,
      depthTest: true,
    });
    const chatSprite = new THREE.Sprite(chatMat);
    chatSprite.position.set(0, 4.35, 0);
    chatSprite.scale.set(4.1, 1.24, 1);
    chatSprite.visible = false;
    chatSprite.renderOrder = 12;
    group.add(chatSprite);

    // Make friend avatars prominent and easy to spot on the 3D island
    group.scale.setScalar(1.45);

    // Invisible tap/click hitbox for forgiving mobile raycasting
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const hitMesh = new THREE.Mesh(avatarHitGeo, hitMat);
    hitMesh.position.y = 2.2;
    group.add(hitMesh);

    tagInteractable(group, member.id, member.name || '');

    avatarGroupRoot.add(group);
    return {
      memberId: member.id,
      avatarStyle,
      appearanceKey,
      styleExtras,
      group,
      bodyGroup,
      pedestal,
      leftArm,
      rightArm,
      bodyMat,
      bandMat,
      statusRing,
      statusRingMat,
      sosBeacon,
      sosBeam,
      labelSprite,
      labelMat,
      labelKey: '',
      chatSprite,
      chatMat,
      chatRemaining: 0,
      chatDuration: 18,
      celebrateTimer: 0,
      liveTarget: null,
      isStuck: false,
      baseY: 0,
      phase: Math.random() * Math.PI * 2,
    };
  }

  // --- 5 Co-Built 3D Island Landmarks (campfire, calisthenics, sakura, hotspring, ferris) ---
  const facilitiesRoot = new THREE.Group();
  facilitiesRoot.name = 'CoBuiltFacilities';
  root.add(facilitiesRoot);

  const facilityMap = new Map();
  const facilityAnim = {
    campfireFlames: [],
    campfireSparks: [],
    sakuraPetals: [],
    steamPuffs: [],
    ferrisWheel: null,
    ferrisGondolas: [],
  };

  // 1. Campfire at (-14, y, 10)
  {
    const fx = -14;
    const fz = 10;
    const fy = Math.max(getTerrainHeight(fx, fz), WATER_LEVEL + 0.6);
    const g = new THREE.Group();
    g.position.set(fx, fy, fz);

    const ringStoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9, flatShading: true });
    const ringStoneGeo = new THREE.DodecahedronGeometry(0.42, 0);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(ringStoneGeo, ringStoneMat);
      st.position.set(Math.cos(a) * 1.25, 0.2, Math.sin(a) * 1.25);
      st.scale.set(1.1, 0.75, 1.0);
      g.add(st);
    }

    const logMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.92, flatShading: true });
    const logGeo = new THREE.CylinderGeometry(0.16, 0.18, 1.8, 6);
    for (let i = 0; i < 3; i += 1) {
      const log = new THREE.Mesh(logGeo, logMat);
      log.position.y = 0.25;
      log.rotation.z = Math.PI / 2 - 0.25;
      log.rotation.y = (i / 3) * Math.PI;
      g.add(log);
    }

    const outerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.68, 1.85, 6),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 })
    );
    outerFlame.position.y = 1.05;
    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 1.25, 5),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 })
    );
    innerFlame.position.y = 0.85;
    g.add(outerFlame, innerFlame);
    facilityAnim.campfireFlames.push(outerFlame, innerFlame);

    const fireLight = new THREE.PointLight(0xff8c42, 2.2, 18);
    fireLight.position.set(0, 1.8, 0);
    g.add(fireLight);

    // 3 wooden log benches
    const benchGeo = new THREE.CylinderGeometry(0.28, 0.28, 2.2, 7);
    benchGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const bench = new THREE.Mesh(benchGeo, logMat);
      bench.position.set(Math.cos(a) * 3.1, 0.35, Math.sin(a) * 3.1);
      bench.rotation.y = -a + Math.PI / 2;
      bench.castShadow = true;
      g.add(bench);
    }

    // Rising ember sparks
    const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 6; i += 1) {
      const sp = new THREE.Mesh(sparkGeo, sparkMat);
      sp.position.set((rand() - 0.5) * 0.9, 1.0 + i * 0.45, (rand() - 0.5) * 0.9);
      g.add(sp);
      facilityAnim.campfireSparks.push({ mesh: sp, phase: i * 1.1 });
    }

    g.visible = false;
    facilitiesRoot.add(g);
    facilityMap.set('campfire', g);
  }

  // 2. Calisthenics Park at (12, y, 15)
  {
    const fx = 12;
    const fz = 15;
    const fy = Math.max(getTerrainHeight(fx, fz), WATER_LEVEL + 0.6);
    const g = new THREE.Group();
    g.position.set(fx, fy, fz);

    const matMesh = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 0.16, 4.4),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 })
    );
    matMesh.position.y = 0.08;
    matMesh.receiveShadow = true;
    g.add(matMesh);

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.3 });
    const accentBarMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.4, roughness: 0.35 });

    // Pull-up bar frame
    const postGeo = new THREE.CylinderGeometry(0.1, 0.1, 3.2, 8);
    const pLeft = new THREE.Mesh(postGeo, steelMat);
    pLeft.position.set(-1.8, 1.6, -0.8);
    const pRight = new THREE.Mesh(postGeo, steelMat);
    pRight.position.set(0.6, 1.6, -0.8);
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8), accentBarMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(-0.6, 3.1, -0.8);
    g.add(pLeft, pRight, topBar);

    // Parallel dip bars
    const dipPostGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.5, 8);
    const dipRailGeo = new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8);
    dipRailGeo.rotateX(Math.PI / 2);
    for (const dx of [1.5, 2.4]) {
      const dp1 = new THREE.Mesh(dipPostGeo, steelMat);
      dp1.position.set(dx, 0.75, -0.4);
      const dp2 = new THREE.Mesh(dipPostGeo, steelMat);
      dp2.position.set(dx, 0.75, 1.4);
      const rail = new THREE.Mesh(dipRailGeo, accentBarMat);
      rail.position.set(dx, 1.5, 0.5);
      g.add(dp1, dp2, rail);
    }

    g.visible = false;
    facilitiesRoot.add(g);
    facilityMap.set('calisthenics', g);
  }

  // 3. Sakura Grove at (-18, y, -12)
  {
    const fx = -18;
    const fz = -12;
    const fy = Math.max(getTerrainHeight(fx, fz), WATER_LEVEL + 0.6);
    const g = new THREE.Group();
    g.position.set(fx, fy, fz);

    const sakuraBarkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d31, roughness: 0.9, flatShading: true });
    const sakuraPinkA = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, emissive: 0x831843, emissiveIntensity: 0.16, roughness: 0.75, flatShading: true });
    const sakuraPinkB = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, emissive: 0x9d174d, emissiveIntensity: 0.14, roughness: 0.75, flatShading: true });

    const treeOffsets = [
      [0, 0, 1.15],
      [-3.4, 2.2, 0.92],
      [3.2, 1.9, 0.98],
      [-2.5, -2.9, 0.88],
      [2.8, -2.5, 1.02],
    ];
    const sTrunkGeo = new THREE.CylinderGeometry(0.22, 0.42, 3.2, 7);
    const sCanopyGeo = new THREE.DodecahedronGeometry(1.75, 0);

    treeOffsets.forEach(([ox, oz, sc], idx) => {
      const localY = Math.max(getTerrainHeight(fx + ox, fz + oz), WATER_LEVEL + 0.5) - fy;
      const tGroup = new THREE.Group();
      tGroup.position.set(ox, localY, oz);
      tGroup.scale.setScalar(sc);

      const trunk = new THREE.Mesh(sTrunkGeo, sakuraBarkMat);
      trunk.position.y = 1.55;
      trunk.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.08;
      trunk.castShadow = true;
      tGroup.add(trunk);

      const c1 = new THREE.Mesh(sCanopyGeo, sakuraPinkA);
      c1.position.set(0, 3.4, 0);
      c1.scale.set(1.25, 0.72, 1.25);
      const c2 = new THREE.Mesh(sCanopyGeo, sakuraPinkB);
      c2.position.set(0.95, 2.95, 0.6);
      c2.scale.set(0.85, 0.62, 0.85);
      const c3 = new THREE.Mesh(sCanopyGeo, sakuraPinkB);
      c3.position.set(-0.9, 3.05, -0.5);
      c3.scale.set(0.8, 0.58, 0.8);
      tGroup.add(c1, c2, c3);
      g.add(tGroup);
    });

    // Gently drifting pink petals
    const sPetalGeo = new THREE.OctahedronGeometry(0.12, 0);
    const sPetalMat = new THREE.MeshBasicMaterial({ color: 0xfbcfe8, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 16; i += 1) {
      const p = new THREE.Mesh(sPetalGeo, sPetalMat);
      const bx = (rand() - 0.5) * 7.5;
      const bz = (rand() - 0.5) * 6.5;
      p.position.set(bx, 1.0 + rand() * 3.5, bz);
      g.add(p);
      facilityAnim.sakuraPetals.push({ mesh: p, bx, bz, phase: i * 0.75 });
    }

    g.visible = false;
    facilitiesRoot.add(g);
    facilityMap.set('sakura', g);
  }

  // 4. Starlight Hot Spring at (22, y, -16)
  {
    const fx = 22;
    const fz = -16;
    const fy = Math.max(getTerrainHeight(fx, fz), WATER_LEVEL + 0.6);
    const g = new THREE.Group();
    g.position.set(fx, fy, fz);

    const rimRockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, flatShading: true });
    const rimRockGeo = new THREE.DodecahedronGeometry(0.75, 0);
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const rk = new THREE.Mesh(rimRockGeo, rimRockMat);
      rk.position.set(Math.cos(a) * 2.85, 0.35, Math.sin(a) * 2.55);
      rk.scale.set(1.25, 0.72, 1.1);
      g.add(rk);
    }

    const poolWater = new THREE.Mesh(
      new THREE.CylinderGeometry(2.7, 2.7, 0.25, 16),
      new THREE.MeshStandardMaterial({
        color: 0x2dd4bf,
        emissive: 0x0d9488,
        emissiveIntensity: 0.55,
        roughness: 0.18,
        transparent: true,
        opacity: 0.88,
      })
    );
    poolWater.position.y = 0.28;
    g.add(poolWater);

    // Wooden lantern beside the pool
    const lanternPost = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 2.1, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
    );
    lanternPost.position.set(3.2, 1.05, 1.2);
    const lanternGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.48, 0.45),
      new THREE.MeshBasicMaterial({ color: 0xfde68a })
    );
    lanternGlow.position.set(3.2, 2.2, 1.2);
    g.add(lanternPost, lanternGlow);

    // Rising soft white steam puffs
    const steamGeo = new THREE.DodecahedronGeometry(0.52, 0);
    for (let i = 0; i < 6; i += 1) {
      const sMat = new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      });
      const puff = new THREE.Mesh(steamGeo, sMat);
      const sx = (rand() - 0.5) * 2.6;
      const sz = (rand() - 0.5) * 2.2;
      puff.position.set(sx, 0.8 + i * 0.5, sz);
      g.add(puff);
      facilityAnim.steamPuffs.push({ mesh: puff, mat: sMat, sx, sz, phase: i * 1.15 });
    }

    g.visible = false;
    facilitiesRoot.add(g);
    facilityMap.set('hotspring', g);
  }

  // 5. Sky-Crest Aurora Ferris Wheel at (-26, y, 4)
  {
    const fx = -26;
    const fz = 4;
    const fy = Math.max(getTerrainHeight(fx, fz), WATER_LEVEL + 0.6);
    const g = new THREE.Group();
    g.position.set(fx, fy, fz);
    g.lookAt(0, fy, 0);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.55, roughness: 0.35 });
    const legGeo = new THREE.CylinderGeometry(0.18, 0.28, 8.6, 6);
    const legConfigs = [
      [-2.1, 4.0, -0.9, 0, 0, -0.26],
      [2.1, 4.0, -0.9, 0, 0, 0.26],
      [-2.1, 4.0, 0.9, 0, 0, -0.26],
      [2.1, 4.0, 0.9, 0, 0, 0.26],
    ];
    legConfigs.forEach(([lx, ly, lz, rx, ry, rz]) => {
      const leg = new THREE.Mesh(legGeo, frameMat);
      leg.position.set(lx, ly, lz);
      leg.rotation.set(rx, ry, rz);
      g.add(leg);
    });

    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, 7.8, 0);
    g.add(wheelGroup);
    facilityAnim.ferrisWheel = wheelGroup;

    const wheelRadius = 5.8;
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    });
    const frontRim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.16, 8, 28), rimMat);
    frontRim.position.z = 0.55;
    const backRim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.16, 8, 28), rimMat);
    backRim.position.z = -0.55;
    wheelGroup.add(frontRim, backRim);

    const spokeGeo = new THREE.CylinderGeometry(0.06, 0.06, wheelRadius * 2, 5);
    const gondolaColors = [0xf472b6, 0xfbbf24, 0x38bdf8, 0x34d399, 0xa78bfa, 0xfb7185, 0x2dd4bf, 0xfacc15];
    const gondolaGeo = new THREE.BoxGeometry(0.95, 1.05, 0.85);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      if (i < 4) {
        const spoke = new THREE.Mesh(spokeGeo, frameMat);
        spoke.rotation.z = a;
        wheelGroup.add(spoke);
      }
      const cabin = new THREE.Mesh(
        gondolaGeo,
        new THREE.MeshStandardMaterial({
          color: gondolaColors[i % gondolaColors.length],
          emissive: gondolaColors[i % gondolaColors.length],
          emissiveIntensity: 0.45,
          roughness: 0.35,
          flatShading: true,
        })
      );
      cabin.position.set(Math.cos(a) * wheelRadius, Math.sin(a) * wheelRadius, 0);
      wheelGroup.add(cabin);
      facilityAnim.ferrisGondolas.push(cabin);
    }

    g.visible = false;
    facilitiesRoot.add(g);
    facilityMap.set('ferris', g);
  }

  // Tag all 5 Co-Built Facilities for mobile-friendly 3D raycasting
  const facilityHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const facilityHitConfigs = {
    campfire: [3.2, 2.8],
    calisthenics: [3.4, 3.6],
    sakura: [4.2, 4.4],
    hotspring: [3.4, 2.8],
    ferris: [4.8, 12.0],
  };
  for (const [fId, fGroup] of facilityMap.entries()) {
    const [hr, hh] = facilityHitConfigs[fId] || [3.2, 3.2];
    const hitMesh = new THREE.Mesh(new THREE.CylinderGeometry(hr, hr, hh, 8), facilityHitMat);
    hitMesh.position.y = hh * 0.5;
    fGroup.add(hitMesh);
    fGroup.userData = { type: 'facility', facilityId: fId };
    fGroup.traverse((child) => {
      child.userData = { type: 'facility', facilityId: fId };
    });
  }

  function syncFacilities(builtIds) {
    const builtSet = new Set(Array.isArray(builtIds) ? builtIds : []);
    for (const [id, group] of facilityMap.entries()) {
      group.visible = builtSet.has(id);
    }
  }

  // --- 4-Stage Evolving 3D Guardian Spirit Pet (guardianPetGroup) ---
  const PET_CENTER = { x: 6.5, z: 7.5 };
  const petBaseY = Math.max(getTerrainHeight(PET_CENTER.x, PET_CENTER.z), WATER_LEVEL + 0.8);
  const guardianPetGroup = new THREE.Group();
  guardianPetGroup.name = 'GuardianSpiritPet';
  guardianPetGroup.position.set(PET_CENTER.x, petBaseY, PET_CENTER.z);
  root.add(guardianPetGroup);

  const petModelRoot = new THREE.Group();
  guardianPetGroup.add(petModelRoot);

  const petAnim = {
    egg: null,
    foxTail: null,
    spiritRing: null,
    spiritTails: [],
    guardianWings: [],
    guardianOrbs: null,
  };

  // Stage 1: Glowing speckled emerald-gold 3D Egg in a mossy nest
  const petStage1 = new THREE.Group();
  {
    const nestMat = new THREE.MeshStandardMaterial({ color: 0x4d7c4f, roughness: 0.92, flatShading: true });
    const nest = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.28, 7, 14), nestMat);
    nest.rotation.x = Math.PI / 2;
    nest.position.y = 0.22;
    petStage1.add(nest);

    const eggGroup = new THREE.Group();
    eggGroup.position.y = 0.85;
    const eggMat = new THREE.MeshStandardMaterial({
      color: 0xa7f3d0,
      emissive: 0x10b981,
      emissiveIntensity: 0.48,
      roughness: 0.28,
      flatShading: true,
    });
    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 10), eggMat);
    egg.scale.set(0.84, 1.18, 0.84);
    egg.castShadow = true;
    eggGroup.add(egg);

    const spotMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const spotRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 16), spotMat);
    spotRing.rotation.set(Math.PI / 2 + 0.25, 0.2, 0);
    eggGroup.add(spotRing);

    petStage1.add(eggGroup);
    petAnim.egg = eggGroup;
  }

  // Helper to build a stylized low-poly Fox body (reused for Stage 2 & Stage 3)
  function buildFoxModel({ bodyHex, emissiveHex, bellyHex, earTipHex, scale, isSpirit }) {
    const fg = new THREE.Group();
    fg.scale.setScalar(scale);

    const coatMat = new THREE.MeshStandardMaterial({
      color: bodyHex,
      emissive: emissiveHex,
      emissiveIntensity: isSpirit ? 0.42 : 0.14,
      roughness: 0.55,
      flatShading: true,
    });
    const creamMat = new THREE.MeshStandardMaterial({ color: bellyHex, roughness: 0.65, flatShading: true });
    const tipMat = new THREE.MeshStandardMaterial({ color: earTipHex, roughness: 0.5, flatShading: true });
    const eyeMat = new THREE.MeshBasicMaterial({ color: isSpirit ? 0x22d3ee : 0x0f172a });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.68, 1.25), coatMat);
    torso.position.y = 0.68;
    torso.castShadow = true;
    fg.add(torso);

    const belly = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.95), creamMat);
    belly.position.set(0, 0.52, 0.14);
    fg.add(belly);

    // 4 paws
    const pawGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.42, 6);
    [[-0.28, 0.21, 0.42], [0.28, 0.21, 0.42], [-0.28, 0.21, -0.42], [0.28, 0.21, -0.42]].forEach(([px, py, pz]) => {
      const paw = new THREE.Mesh(pawGeo, tipMat);
      paw.position.set(px, py, pz);
      fg.add(paw);
    });

    // Head + snout + bright eyes + 2 pointed ears
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), coatMat);
    head.position.set(0, 1.18, 0.62);
    head.castShadow = true;
    fg.add(head);

    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 5), creamMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 1.08, 1.02);
    fg.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
    nose.position.set(0, 1.09, 1.22);
    fg.add(nose);

    const eyeGeo = new THREE.SphereGeometry(0.075, 6, 6);
    const eL = new THREE.Mesh(eyeGeo, eyeMat);
    eL.position.set(-0.2, 1.24, 0.96);
    const eR = new THREE.Mesh(eyeGeo, eyeMat);
    eR.position.set(0.2, 1.24, 0.96);
    fg.add(eL, eR);

    const earGeo = new THREE.ConeGeometry(0.17, 0.46, 4);
    const earL = new THREE.Mesh(earGeo, coatMat);
    earL.position.set(-0.26, 1.62, 0.56);
    earL.rotation.z = 0.22;
    const earR = new THREE.Mesh(earGeo, coatMat);
    earR.position.set(0.26, 1.62, 0.56);
    earR.rotation.z = -0.22;
    fg.add(earL, earR);

    // Fluffy tail(s)
    const makeTail = (yawOffset) => {
      const tp = new THREE.Group();
      tp.position.set(0, 0.78, -0.62);
      tp.rotation.y = yawOffset;
      const tailBody = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.05, 6), coatMat);
      tailBody.rotation.x = -Math.PI * 0.34;
      tailBody.position.set(0, 0.28, -0.38);
      const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 6), creamMat);
      tailTip.rotation.x = -Math.PI * 0.34;
      tailTip.position.set(0, 0.52, -0.74);
      tp.add(tailBody, tailTip);
      fg.add(tp);
      return tp;
    };

    if (!isSpirit) {
      petAnim.foxTail = makeTail(0);
    } else {
      petAnim.spiritTails.push(makeTail(-0.32), makeTail(0.32));
      // Glowing cyan/gold mane + orbiting star ring
      const mane = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.14, 6, 14),
        new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0x22d3ee, emissiveIntensity: 0.65, flatShading: true })
      );
      mane.rotation.x = Math.PI / 2;
      mane.position.set(0, 1.02, 0.42);
      fg.add(mane);

      const starRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.05, 6, 24),
        new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 })
      );
      starRing.rotation.x = Math.PI / 2 - 0.25;
      starRing.position.y = 1.25;
      fg.add(starRing);
      petAnim.spiritRing = starRing;
      petAnim.stage3CoatMat = coatMat;
      petAnim.stage3ManeMat = mane.material;
      petAnim.stage3RingMat = starRing.material;
    }

    return fg;
  }

  // Stage 2: Adorable Fox Cub
  const petStage2 = buildFoxModel({
    bodyHex: 0xf97316,
    emissiveHex: 0x9a3412,
    bellyHex: 0xfff7ed,
    earTipHex: 0x431407,
    scale: 1.05,
    isSpirit: false,
  });

  // Stage 3: Awakened Emerald Spirit Fox
  const petStage3 = buildFoxModel({
    bodyHex: 0x10b981,
    emissiveHex: 0x059669,
    bellyHex: 0xecfdf5,
    earTipHex: 0x22d3ee,
    scale: 1.28,
    isSpirit: true,
  });

  // --- 5 High-Craft 3D Mythical Guardian Beast Models (Switchable at Stage 2-4!) ---
  const petSpeciesModels = {};
  const speciesAnims = { foxTails: [], dragonSegs: [], phoenixWings: [], tigerTail: null, qilinRing: null };

  // Shared Cute Glossy Eye & Nose Helper
  const petEyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const petShineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const petNoseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25 });
  const petGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.6,
    flatShading: true,
  });

  function addCuteEyes(parent, xOff, yPos, zPos, r = 0.1) {
    [-xOff, xOff].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), petEyeMat);
      eye.position.set(ex, yPos, zPos);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(r * 0.36, 6, 6), petShineMat);
      shine.position.set(ex + (ex > 0 ? -r * 0.25 : r * 0.25), yPos + r * 0.28, zPos + r * 0.78);
      parent.add(eye, shine);
    });
  }

  // 1) 🦊 九尾星狐 (Nine-Tail Starlight Fox — unmistakable pointed snout, fluffy white chest, big ears, 5 fanned tails!)
  {
    const g = new THREE.Group();
    const furMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x9a3412, emissiveIntensity: 0.28, roughness: 0.6, flatShading: true });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef3c7, emissiveIntensity: 0.2, roughness: 0.65, flatShading: true });
    const innerEarMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.7 });

    // Body + fluffy white chest ruff
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 10), furMat);
    body.scale.set(0.88, 0.82, 1.38);
    body.position.set(0, 0.92, 0);
    const ruff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), whiteMat);
    ruff.scale.set(1.05, 0.95, 0.82);
    ruff.position.set(0, 1.15, 0.62);
    g.add(body, ruff);

    // 4 nimble legs with dark-tipped paws
    const legGeo = new THREE.CylinderGeometry(0.12, 0.09, 0.68, 6);
    [[-0.36, 0.56], [0.36, 0.56], [-0.36, -0.52], [0.36, -0.52]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, furMat);
      leg.position.set(lx, 0.36, lz);
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), whiteMat);
      paw.position.set(lx, 0.08, lz + 0.04);
      g.add(leg, paw);
    });

    // Fox Head + White Cheeks + Pointed Snout + Black Nose + Big Pointy Ears
    const head = new THREE.Group();
    head.position.set(0, 1.62, 0.86);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.52, 10, 10), furMat);
    cranium.scale.set(1.08, 0.92, 1.0);
    const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), whiteMat);
    cheekL.position.set(-0.34, -0.1, 0.22);
    const cheekR = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), whiteMat);
    cheekR.position.set(0.34, -0.1, 0.22);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 8), whiteMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.06, 0.62);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), petNoseMat);
    nose.position.set(0, -0.04, 0.95);
    addCuteEyes(head, 0.24, 0.1, 0.44, 0.095);

    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 5), furMat);
      ear.position.set(side * 0.32, 0.6, -0.04);
      ear.rotation.z = -side * 0.26;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.45, 5), innerEarMat);
      inner.position.set(0, -0.04, 0.09);
      ear.add(inner);
      head.add(ear);
    });
    head.add(cranium, cheekL, cheekR, snout, nose);
    g.add(head);

    // 5 Fanned Fluffy Tails with glowing white tips
    for (let tIdx = 0; tIdx < 5; tIdx += 1) {
      const spread = (tIdx - 2) * 0.34;
      const tPivot = new THREE.Group();
      tPivot.position.set(0, 1.05, -0.82);
      tPivot.rotation.y = spread;
      tPivot.rotation.x = 0.35 + Math.abs(tIdx - 2) * 0.08;
      const tailMain = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.35, 7), furMat);
      tailMain.position.set(0, 0.55, -0.35);
      tailMain.rotation.x = -0.55;
      const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), whiteMat);
      tailTip.position.set(0, 1.08, -0.68);
      tPivot.add(tailMain, tailTip);
      g.add(tPivot);
      speciesAnims.foxTails.push({ pivot: tPivot, baseY: spread, phase: tIdx * 0.6 });
    }
    petSpeciesModels.nine_tail_fox = g;
  }

  // 2) 🐉 東方青龍 (Azure Eastern Dragon — serpentine emerald segments, golden antlers & whiskers, floating pearl!)
  {
    const g = new THREE.Group();
    const dragonMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x047857, emissiveIntensity: 0.42, roughness: 0.35, flatShading: true });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xca8a04, emissiveIntensity: 0.35, roughness: 0.4 });
    const segSizes = [0.58, 0.52, 0.46, 0.38, 0.3];
    for (let s = 0; s < segSizes.length; s += 1) {
      const seg = new THREE.Group();
      const sphere = new THREE.Mesh(new THREE.DodecahedronGeometry(segSizes[s], 1), dragonMat);
      const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 4), petGoldMat);
      ridge.position.y = segSizes[s] + 0.14;
      const under = new THREE.Mesh(new THREE.SphereGeometry(segSizes[s] * 0.75, 6, 6), bellyMat);
      under.position.y = -segSizes[s] * 0.32;
      seg.add(sphere, ridge, under);
      seg.position.set(0, 1.35 + Math.sin(s * 0.9) * 0.25, 0.55 - s * 0.68);
      g.add(seg);
      speciesAnims.dragonSegs.push({ mesh: seg, idx: s });
    }
    // Majestic Dragon Head
    const dHead = new THREE.Group();
    dHead.position.set(0, 1.85, 1.15);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.85), dragonMat);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.65), dragonMat);
    snout.position.set(0, -0.06, 0.68);
    const eyeGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    [-0.28, 0.28].forEach((ex) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), eyeGlowMat);
      e.position.set(ex, 0.14, 0.42);
      dHead.add(e);
    });
    // Twin Golden Horns + Whiskers
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.88, 5), petGoldMat);
      horn.position.set(side * 0.28, 0.58, -0.15);
      horn.rotation.set(-0.45, 0, -side * 0.35);
      const whisk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.95, 5), petGoldMat);
      whisk.position.set(side * 0.48, -0.08, 0.78);
      whisk.rotation.z = side * 1.15;
      dHead.add(horn, whisk);
    });
    const pearl = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 1),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    pearl.position.set(0, 0.25, 1.55);
    dHead.add(skull, snout, pearl);
    g.add(dHead);
    petSpeciesModels.azure_dragon = g;
  }

  // 3) 🔥 烈焰朱雀 (Blazing Phoenix — crimson/gold crest, curved golden beak, layered flapping fire wings, 3 long tail plumes!)
  {
    const g = new THREE.Group();
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.45, roughness: 0.38, flatShading: true });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.55, roughness: 0.35, flatShading: true });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 10), redMat);
    body.scale.set(0.9, 1.0, 1.32);
    body.position.set(0, 1.45, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.85, 8), redMat);
    neck.position.set(0, 2.02, 0.52);
    neck.rotation.x = 0.25;
    const head = new THREE.Group();
    head.position.set(0, 2.48, 0.68);
    const hMesh = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), redMat);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 5), petGoldMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.02, 0.44);
    addCuteEyes(head, 0.2, 0.06, 0.28, 0.075);
    for (let c = 0; c < 3; c += 1) {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.62, 4), c === 1 ? petGoldMat : orangeMat);
      crest.position.set((c - 1) * 0.14, 0.42, -0.15);
      crest.rotation.x = -0.55;
      head.add(crest);
    }
    head.add(hMesh, beak);
    g.add(body, neck, head);

    // Layered Flapping Fire Wings
    [-1, 1].forEach((side) => {
      const wPivot = new THREE.Group();
      wPivot.position.set(side * 0.52, 1.62, 0.05);
      const wTop = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 4), redMat);
      wTop.rotation.z = side > 0 ? -Math.PI * 0.45 : Math.PI * 0.45;
      wTop.scale.set(1, 1, 0.2);
      wTop.position.set(side * 1.0, 0.25, 0);
      const wMid = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.75, 4), orangeMat);
      wMid.rotation.z = side > 0 ? -Math.PI * 0.58 : Math.PI * 0.58;
      wMid.scale.set(1, 1, 0.18);
      wMid.position.set(side * 0.85, -0.15, -0.1);
      const wTip = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.35, 4), petGoldMat);
      wTip.rotation.z = side > 0 ? -Math.PI * 0.7 : Math.PI * 0.7;
      wTip.scale.set(1, 1, 0.15);
      wTip.position.set(side * 0.65, -0.45, -0.18);
      wPivot.add(wTop, wMid, wTip);
      g.add(wPivot);
      speciesAnims.phoenixWings.push({ pivot: wPivot, side });
    });

    // 3 Long Flowing Tail Plumes
    [-0.32, 0, 0.32].forEach((ang, ti) => {
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.95, 5), ti === 1 ? petGoldMat : orangeMat);
      plume.position.set(ang * 1.2, 1.25, -1.35);
      plume.rotation.x = -1.2;
      plume.rotation.z = -ang;
      g.add(plume);
    });
    petSpeciesModels.phoenix = g;
  }

  // 4) 🐯 聖光白虎 (Sacred White Tiger — snowy white body, dark stripes, round ears, strong paws, swaying tiger tail!)
  {
    const g = new THREE.Group();
    const wFur = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x94a3b8, emissiveIntensity: 0.18, roughness: 0.55, flatShading: true });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
    const pinkNose = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.45 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.92, 1.65), wFur);
    body.position.set(0, 1.0, 0);
    g.add(body);
    // Bold dark tiger stripes across back
    [-0.45, 0, 0.45].forEach((sz) => {
      const st = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.42, 0.16), stripeMat);
      st.position.set(0, 1.28, sz);
      g.add(st);
    });
    // 4 Sturdy Paws
    [[-0.42, 0.58], [0.42, 0.58], [-0.42, -0.58], [0.42, -0.58]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.72, 7), wFur);
      leg.position.set(lx, 0.38, lz);
      g.add(leg);
    });
    // Tiger Head + Round Ears + Cheek Tufts + Pink Nose
    const head = new THREE.Group();
    head.position.set(0, 1.62, 0.96);
    const hBox = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 10), wFur);
    hBox.scale.set(1.12, 0.96, 0.95);
    const muz = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), wFur);
    muz.position.set(0, -0.14, 0.46);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), pinkNose);
    nose.position.set(0, -0.06, 0.72);
    const wangMark = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.08), stripeMat);
    wangMark.position.set(0, 0.34, 0.52);
    addCuteEyes(head, 0.25, 0.12, 0.48, 0.095);
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), wFur);
      ear.position.set(side * 0.44, 0.48, -0.05);
      const earIn = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), pinkNose);
      earIn.position.set(side * 0.44, 0.48, 0.06);
      head.add(ear, earIn);
    });
    head.add(hBox, muz, nose, wangMark);
    g.add(head);

    const tTail = new THREE.Group();
    tTail.position.set(0, 1.05, -0.82);
    const tailBar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.25, 7), wFur);
    tailBar.rotation.x = -0.85;
    tailBar.position.set(0, 0.35, -0.45);
    const tailEnd = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 7), stripeMat);
    tailEnd.position.set(0, 0.75, -0.92);
    tTail.add(tailBar, tailEnd);
    g.add(tTail);
    speciesAnims.tigerTail = tTail;
    petSpeciesModels.white_tiger = g;
  }

  // 5) 🦌 翡翠神鹿 (Jade Celestial Stag / Qilin — graceful emerald-white stag, branching golden antlers, floating star halo!)
  {
    const g = new THREE.Group();
    const jadeMat = new THREE.MeshStandardMaterial({ color: 0xa7f3d0, emissive: 0x059669, emissiveIntensity: 0.38, roughness: 0.35, flatShading: true });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 10), jadeMat);
    body.scale.set(0.85, 0.88, 1.48);
    body.position.set(0, 1.25, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.95, 8), jadeMat);
    neck.position.set(0, 1.92, 0.65);
    neck.rotation.x = 0.28;
    [[-0.32, 0.58], [0.32, 0.58], [-0.32, -0.58], [0.32, -0.58]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 1.05, 6), jadeMat);
      leg.position.set(lx, 0.52, lz);
      g.add(leg);
    });
    const head = new THREE.Group();
    head.position.set(0, 2.42, 0.88);
    const hMesh = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), jadeMat);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 7), jadeMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.05, 0.45);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 7), petGoldMat);
    nose.position.set(0, -0.04, 0.7);
    addCuteEyes(head, 0.22, 0.08, 0.3, 0.08);
    // Branching Golden Antlers
    [-1, 1].forEach((side) => {
      const mainAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.05, 6), petGoldMat);
      mainAnt.position.set(side * 0.28, 0.65, -0.05);
      mainAnt.rotation.z = -side * 0.42;
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.52, 5), petGoldMat);
      branch.position.set(side * 0.42, 0.82, 0.12);
      branch.rotation.set(0.4, 0, -side * 0.15);
      head.add(mainAnt, branch);
    });
    head.add(hMesh, snout, nose);
    const qRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.055, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    qRing.position.set(0, 1.85, -0.45);
    g.add(body, neck, head, qRing);
    speciesAnims.qilinRing = qRing;
    petSpeciesModels.jade_qilin = g;
  }

  Object.values(petSpeciesModels).forEach((m) => {
    m.visible = false;
    petModelRoot.add(m);
  });

  // Stage 4 legacy orb halo (kept for majestic Stage 4 aura around any chosen beast!)
  const petStage4 = new THREE.Group();
  {
    const orbGroup = new THREE.Group();
    orbGroup.position.y = 1.95;
    const starOrbGeo = new THREE.OctahedronGeometry(0.2, 0);
    const starOrbColors = [0xfde047, 0x38bdf8, 0xf472b6, 0x34d399];
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      const orb = new THREE.Mesh(starOrbGeo, new THREE.MeshBasicMaterial({ color: starOrbColors[i] }));
      orb.position.set(Math.cos(a) * 2.15, Math.sin(a * 2) * 0.35, Math.sin(a) * 2.15);
      orbGroup.add(orb);
    }
    petStage4.add(orbGroup);
    petAnim.guardianOrbs = orbGroup;
  }

  const petStages = { 1: petStage1, 2: petStage2, 3: petStage3, 4: petStage4 };
  Object.values(petStages).forEach((st) => {
    st.visible = false;
    petModelRoot.add(st);
  });
  petSpeciesModels.nine_tail_fox.visible = true;

  // Floating 3D mini-nameplate above the Guardian Pet
  function createPetBadgeTexture(pet) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 420;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const r = 24;
    const x = 6;
    const y = 6;
    const w = canvas.width - 12;
    const h = canvas.height - 12;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = pet.mood === 'sleepy' ? '#94a3b8' : '#34d399';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 26px sans-serif';
    const titleStr = `${pet.stageTitle || '🦊 元氣小狐'} · ${pet.name || '小肝守護狐'}`;
    ctx.fillText(titleStr.slice(0, 18), canvas.width / 2, 38);

    ctx.font = 'bold 21px sans-serif';
    if (pet.mood === 'sleepy') {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('💤 餓到打瞌睡（點我撫摸）', canvas.width / 2, 76);
    } else if (pet.mood === 'hungry') {
      ctx.fillStyle = '#fdba74';
      ctx.fillText('🍽️ 肚子咕嚕叫 · 運動餵我！', canvas.width / 2, 76);
    } else {
      ctx.fillStyle = '#6ee7b7';
      ctx.fillText(`✨ XP ${pet.xp ?? 0} · 點我互動`, canvas.width / 2, 76);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  const petLabelMat = new THREE.SpriteMaterial({
    map: createPetBadgeTexture({ name: '小肝守護狐', stageTitle: '🦊 元氣小狐', xp: 180, mood: 'happy' }),
    transparent: true,
    depthTest: true,
  });
  const petLabelSprite = new THREE.Sprite(petLabelMat);
  petLabelSprite.position.set(0, 3.15, 0);
  petLabelSprite.scale.set(3.25, 0.88, 1);
  petLabelSprite.renderOrder = 11;
  guardianPetGroup.add(petLabelSprite);

  // Forgiving invisible tap hitbox for mobile raycasting
  const petHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.15, 8, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  petHitMesh.position.y = 1.4;
  guardianPetGroup.add(petHitMesh);

  guardianPetGroup.userData = { type: 'pet' };
  guardianPetGroup.traverse((child) => {
    child.userData = { type: 'pet' };
  });

  const petState = {
    stage: 2,
    mood: 'happy',
    labelKey: '',
    happyTimer: 0,
  };

  function applyPetBranchVisuals(branch) {
    const b = branch || 'thunder_fox';
    if (b === 'jade_deer') {
      if (petAnim.stage3CoatMat) {
        petAnim.stage3CoatMat.color.setHex(0x10b981);
        petAnim.stage3CoatMat.emissive.setHex(0x059669);
      }
      if (petAnim.stage3ManeMat) {
        petAnim.stage3ManeMat.color.setHex(0x6ee7b7);
        petAnim.stage3ManeMat.emissive.setHex(0x34d399);
      }
      if (petAnim.stage3RingMat) petAnim.stage3RingMat.color.setHex(0x34d399);
      if (petAnim.stage4BodyMat) {
        petAnim.stage4BodyMat.color.setHex(0xd1fae5);
        petAnim.stage4BodyMat.emissive.setHex(0x10b981);
      }
      if (petAnim.stage4WingMat) petAnim.stage4WingMat.color.setHex(0x6ee7b7);
      if (petAnim.stage4AntlerMat) {
        petAnim.stage4AntlerMat.color.setHex(0x34d399);
        petAnim.stage4AntlerMat.emissive.setHex(0x10b981);
      }
    } else if (b === 'golden_lion') {
      if (petAnim.stage3CoatMat) {
        petAnim.stage3CoatMat.color.setHex(0xf59e0b);
        petAnim.stage3CoatMat.emissive.setHex(0xd97706);
      }
      if (petAnim.stage3ManeMat) {
        petAnim.stage3ManeMat.color.setHex(0xfde047);
        petAnim.stage3ManeMat.emissive.setHex(0xf59e0b);
      }
      if (petAnim.stage3RingMat) petAnim.stage3RingMat.color.setHex(0xfbbf24);
      if (petAnim.stage4BodyMat) {
        petAnim.stage4BodyMat.color.setHex(0xfef3c7);
        petAnim.stage4BodyMat.emissive.setHex(0xf59e0b);
      }
      if (petAnim.stage4WingMat) petAnim.stage4WingMat.color.setHex(0xfde047);
      if (petAnim.stage4AntlerMat) {
        petAnim.stage4AntlerMat.color.setHex(0xfbbf24);
        petAnim.stage4AntlerMat.emissive.setHex(0xd97706);
      }
    } else {
      // thunder_fox: electric cyan-gold lightning aura
      if (petAnim.stage3CoatMat) {
        petAnim.stage3CoatMat.color.setHex(0x0ea5e9);
        petAnim.stage3CoatMat.emissive.setHex(0x0284c7);
      }
      if (petAnim.stage3ManeMat) {
        petAnim.stage3ManeMat.color.setHex(0xfde047);
        petAnim.stage3ManeMat.emissive.setHex(0x38bdf8);
      }
      if (petAnim.stage3RingMat) petAnim.stage3RingMat.color.setHex(0x38bdf8);
      if (petAnim.stage4BodyMat) {
        petAnim.stage4BodyMat.color.setHex(0xe0f2fe);
        petAnim.stage4BodyMat.emissive.setHex(0x38bdf8);
      }
      if (petAnim.stage4WingMat) petAnim.stage4WingMat.color.setHex(0x67e8f9);
      if (petAnim.stage4AntlerMat) {
        petAnim.stage4AntlerMat.color.setHex(0xfde047);
        petAnim.stage4AntlerMat.emissive.setHex(0x38bdf8);
      }
    }
  }

  function syncGuardianPet(pet) {
    if (!pet) return;
    const nextStage = Math.max(1, Math.min(4, Number(pet.stage) || 1));
    const speciesKey = petSpeciesModels[pet.species] ? pet.species : 'nine_tail_fox';
    petState.stage = nextStage;
    petState.species = speciesKey;
    petState.mood = pet.mood || 'happy';

    // Stage 1: egg; Stage 2..4: show chosen high-craft Mythical Beast scaled up + Stage 4 orbiting stars
    petStage1.visible = nextStage === 1;
    petStage2.visible = false;
    petStage3.visible = false;
    petStage4.visible = nextStage === 4;

    const beastScale = nextStage === 4 ? 1.32 : nextStage === 3 ? 1.15 : 1.0;
    Object.entries(petSpeciesModels).forEach(([spKey, grp]) => {
      grp.visible = nextStage >= 2 && spKey === speciesKey;
      grp.scale.setScalar(beastScale);
    });

    petLabelSprite.position.y = nextStage === 4 ? 4.35 : nextStage === 3 ? 3.85 : 3.35;
    applyPetBranchVisuals(pet.branch);

    const badgePet = {
      ...pet,
      stageTitle: nextStage >= 2 && pet.speciesTitle ? pet.speciesTitle : pet.stageTitle,
    };
    const key = `${pet.name}|${badgePet.stageTitle}|${pet.xp}|${pet.mood}|${speciesKey}`;
    if (petState.labelKey !== key) {
      const nextTex = createPetBadgeTexture(badgePet);
      if (nextTex) {
        if (petLabelMat.map) petLabelMat.map.dispose();
        petLabelMat.map = nextTex;
        petLabelMat.needsUpdate = true;
        petState.labelKey = key;
      }
    }
  }

  // --- 3D Glowing Beach Drift Bottle (driftBottleGroup) ---
  const BOTTLE_BASE_POS = new THREE.Vector3(-10, WATER_LEVEL + 0.35, 19);
  const driftBottleGroup = new THREE.Group();
  driftBottleGroup.name = 'BeachDriftBottle';
  driftBottleGroup.position.copy(BOTTLE_BASE_POS);
  driftBottleGroup.visible = false;
  root.add(driftBottleGroup);

  const bottleVisual = new THREE.Group();
  bottleVisual.rotation.set(0.32, 0.4, -0.45);
  driftBottleGroup.add(bottleVisual);

  const bottleGlassMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.15,
    transparent: true,
    opacity: 0.78,
  });
  const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 1.35, 10), bottleGlassMat);
  const bottleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 0.55, 8), bottleGlassMat);
  bottleNeck.position.y = 0.92;
  const bottleCork = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.14, 0.28, 8),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })
  );
  bottleCork.position.y = 1.24;
  const bottleScroll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.88, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.35 })
  );
  bottleVisual.add(bottleBody, bottleNeck, bottleCork, bottleScroll);

  const bottleSparkleRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.08, 6, 22),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  bottleSparkleRing.rotation.x = Math.PI / 2;
  bottleSparkleRing.position.y = 0.45;
  driftBottleGroup.add(bottleSparkleRing);

  const bottleHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 8, 8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  bottleHitMesh.position.y = 0.6;
  driftBottleGroup.add(bottleHitMesh);

  driftBottleGroup.userData = { type: 'bottle' };
  driftBottleGroup.traverse((child) => {
    child.userData = { type: 'bottle' };
  });

  // --- 3D Wooden Honor Photo Billboard (photoBillboardGroup) ---
  const BILLBOARD_POS = new THREE.Vector3(-6.5, Math.max(getTerrainHeight(-6.5, 8.5), WATER_LEVEL + 0.8), 8.5);
  const photoBillboardGroup = new THREE.Group();
  photoBillboardGroup.name = 'HonorPhotoBillboard';
  photoBillboardGroup.position.copy(BILLBOARD_POS);
  photoBillboardGroup.lookAt(0, BILLBOARD_POS.y, 0);
  root.add(photoBillboardGroup);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4f2b, roughness: 0.88, flatShading: true });
  const frameGoldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35, metalness: 0.55 });
  const bPostGeo = new THREE.CylinderGeometry(0.14, 0.18, 4.4, 7);
  const bPostL = new THREE.Mesh(bPostGeo, woodMat);
  bPostL.position.set(-2.05, 2.2, 0);
  const bPostR = new THREE.Mesh(bPostGeo, woodMat);
  bPostR.position.set(2.05, 2.2, 0);
  const bTopBeam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 0.3), woodMat);
  bTopBeam.position.set(0, 4.25, 0);
  const bBackBoard = new THREE.Mesh(new THREE.BoxGeometry(3.85, 2.95, 0.16), woodMat);
  bBackBoard.position.set(0, 2.55, -0.06);
  photoBillboardGroup.add(bPostL, bPostR, bTopBeam, bBackBoard);

  // Warm glowing lantern bulbs atop both easel posts
  const bLanternMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const bLanL = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), bLanternMat);
  bLanL.position.set(-2.05, 4.55, 0);
  const bLanR = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), bLanternMat);
  bLanR.position.set(2.05, 4.55, 0);
  const bCrownStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), frameGoldMat);
  bCrownStar.position.set(0, 4.6, 0);
  photoBillboardGroup.add(bLanL, bLanR, bCrownStar);

  function createBillboardPlaceholderTexture() {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 384;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createLinearGradient(0, 0, 512, 384);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#1e3a5f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 384);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 488, 360);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 38px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('📸 團隊榮譽打卡牆', 256, 170);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '24px sans-serif';
    ctx.fillText('上傳運動實拍照，登上島嶼大螢幕！', 256, 226);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  const billboardScreenMat = new THREE.MeshBasicMaterial({
    map: createBillboardPlaceholderTexture(),
    side: THREE.DoubleSide,
  });
  const billboardScreen = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.7), billboardScreenMat);
  billboardScreen.position.set(0, 2.55, 0.06);
  photoBillboardGroup.add(billboardScreen);

  const billboardHitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 4.6, 1.8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  billboardHitMesh.position.set(0, 2.4, 0);
  photoBillboardGroup.add(billboardHitMesh);

  photoBillboardGroup.userData = { type: 'billboard' };
  photoBillboardGroup.traverse((child) => {
    child.userData = { type: 'billboard' };
  });

  // --- Christmas Holiday Special Edition 3D Scene (Snowfall, Star Tree, Clickable Gifts, Flying Santa Sleigh, Snowman) ---
  const christmasDecorGroup = new THREE.Group();
  christmasDecorGroup.name = 'ChristmasHolidayDecor';
  christmasDecorGroup.visible = false;
  root.add(christmasDecorGroup);

  // 1) Giant Tree Star Topper & Twinkling Holiday Ornaments
  const xmasTreeOverlay = new THREE.Group();
  xmasTreeOverlay.position.set(TREE_SITE.x, treeSiteY, TREE_SITE.z);
  christmasDecorGroup.add(xmasTreeOverlay);

  const starTopMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.15,
    metalness: 0.6,
    flatShading: true,
  });
  const xmasTreeStar = new THREE.Group();
  xmasTreeStar.position.set(0, 18.6, 0);
  const starOctA = new THREE.Mesh(new THREE.OctahedronGeometry(1.45, 0), starTopMat);
  starOctA.scale.set(1, 1.35, 0.45);
  const starOctB = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), starTopMat);
  starOctB.rotation.z = Math.PI / 4;
  starOctB.scale.set(1.2, 1.2, 0.4);
  const starHaloRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.1, 8, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  xmasTreeStar.add(starOctA, starOctB, starHaloRing);
  xmasTreeOverlay.add(xmasTreeStar);

  const ornamentColors = [0xef4444, 0xfde047, 0x22c55e, 0x38bdf8, 0xf472b6, 0xf97316];
  const ornamentGeo = new THREE.SphereGeometry(0.48, 8, 8);
  const xmasOrnaments = [];
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2 * 2;
    const h = 10.6 + (i / 18) * 5.6;
    const rad = 5.4 - (i / 18) * 2.4;
    const oMat = new THREE.MeshStandardMaterial({
      color: ornamentColors[i % ornamentColors.length],
      emissive: ornamentColors[i % ornamentColors.length],
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const orb = new THREE.Mesh(ornamentGeo, oMat);
    orb.position.set(Math.cos(a) * rad, h, Math.sin(a) * rad);
    xmasTreeOverlay.add(orb);
    xmasOrnaments.push({ mesh: orb, mat: oMat, phase: i * 0.65 });
  }

  // 2) Clickable Daily Christmas Gift Boxes beneath the Giant Tree
  const HOLIDAY_GIFT_POS = new THREE.Vector3(TREE_SITE.x - 4.2, treeSiteY + 0.55, TREE_SITE.z + 4.4);
  const holidayGiftGroup = new THREE.Group();
  holidayGiftGroup.name = 'ChristmasGiftBox';
  holidayGiftGroup.position.copy(HOLIDAY_GIFT_POS);
  christmasDecorGroup.add(holidayGiftGroup);

  const giftRibbonMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.5,
  });
  const makeGiftBox = (size, boxColor, x, z, rotY) => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      new THREE.MeshStandardMaterial({ color: boxColor, roughness: 0.42, flatShading: true })
    );
    box.position.y = size * 0.5;
    box.castShadow = true;
    const ribA = new THREE.Mesh(new THREE.BoxGeometry(size * 1.05, size * 1.04, size * 0.2), giftRibbonMat);
    ribA.position.y = size * 0.5;
    const ribB = new THREE.Mesh(new THREE.BoxGeometry(size * 0.2, size * 1.04, size * 1.05), giftRibbonMat);
    ribB.position.y = size * 0.5;
    const bow = new THREE.Mesh(new THREE.TorusGeometry(size * 0.22, size * 0.06, 6, 12), giftRibbonMat);
    bow.position.y = size + size * 0.1;
    g.add(box, ribA, ribB, bow);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return g;
  };
  holidayGiftGroup.add(
    makeGiftBox(1.55, 0xdc2626, 0, 0, 0.25),
    makeGiftBox(1.15, 0x16a34a, 1.35, 0.45, -0.35),
    makeGiftBox(0.95, 0x2563eb, -1.15, 0.65, 0.5)
  );
  const giftHaloRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.25, 0.09, 6, 28),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  giftHaloRing.rotation.x = Math.PI / 2;
  giftHaloRing.position.y = 0.25;
  holidayGiftGroup.add(giftHaloRing);
  const giftHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  giftHitMesh.position.y = 1.0;
  holidayGiftGroup.add(giftHitMesh);
  holidayGiftGroup.userData = { type: 'holiday_gift' };
  holidayGiftGroup.traverse((child) => {
    child.userData = { type: 'holiday_gift' };
  });

  // 3) Cheerful 3D Snowman & Candy Canes near Main Plaza
  const snowmanX = -10;
  const snowmanZ = 14;
  const snowmanY = Math.max(getTerrainHeight(snowmanX, snowmanZ), WATER_LEVEL + 0.8);
  const snowmanGroup = new THREE.Group();
  snowmanGroup.position.set(snowmanX, snowmanY, snowmanZ);
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8, flatShading: true });
  const smBase = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 10), snowMat);
  smBase.position.y = 0.95;
  const smMid = new THREE.Mesh(new THREE.SphereGeometry(0.82, 10, 10), snowMat);
  smMid.position.y = 2.35;
  const smHead = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 10), snowMat);
  smHead.position.y = 3.45;
  const smScarf = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.14, 6, 14),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 })
  );
  smScarf.rotation.x = Math.PI / 2;
  smScarf.position.y = 2.98;
  const smNose = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.55, 6),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 })
  );
  smNose.rotation.x = Math.PI / 2;
  smNose.position.set(0, 3.45, 0.62);
  const smHatBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.68, 0.1, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
  );
  smHatBrim.position.y = 3.96;
  const smHatTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.45, 0.65, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
  );
  smHatTop.position.y = 4.32;
  snowmanGroup.add(smBase, smMid, smHead, smScarf, smNose, smHatBrim, smHatTop);
  christmasDecorGroup.add(snowmanGroup);

  // 4) Flying 3D Santa Sleigh & Glowing Reindeer Orbiting the Archipelago
  const santaSleighGroup = new THREE.Group();
  const sleighRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.45,
    roughness: 0.4,
    flatShading: true,
  });
  const sleighGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xb45309,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.7,
  });
  const sleighBody = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 3.8), sleighRedMat);
  const runnerL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 4.8), sleighGoldMat);
  runnerL.position.set(-1.15, -0.82, 0.2);
  const runnerR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 4.8), sleighGoldMat);
  runnerR.position.set(1.15, -0.82, 0.2);
  const santaBag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 }));
  santaBag.position.set(0, 0.85, -0.75);
  const santaBody = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 8), sleighRedMat);
  santaBody.position.set(0, 1.05, 0.65);
  const santaHead = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffedd5 }));
  santaHead.position.set(0, 1.85, 0.65);
  const deerMat = new THREE.MeshStandardMaterial({ color: 0x92400e, emissive: 0x451a03, emissiveIntensity: 0.35, flatShading: true });
  const deerBody = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 1.85), deerMat);
  deerBody.position.set(0, 0.1, 4.2);
  const deerHead = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.75), deerMat);
  deerHead.position.set(0, 0.82, 5.15);
  const rudolphNose = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2244 })
  );
  rudolphNose.position.set(0, 0.82, 5.62);
  santaSleighGroup.add(sleighBody, runnerL, runnerR, santaBag, santaBody, santaHead, deerBody, deerHead, rudolphNose);
  santaSleighGroup.scale.setScalar(1.35);
  christmasDecorGroup.add(santaSleighGroup);

  // 5) Gentle 3D Falling Snowfall Particle System (420 snowflakes)
  const SNOW_COUNT = 420;
  const snowPositions = new Float32Array(SNOW_COUNT * 3);
  const snowSpeeds = new Float32Array(SNOW_COUNT);
  const snowPhases = new Float32Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i += 1) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 140;
    snowPositions[i * 3 + 1] = Math.random() * 68;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 140;
    snowSpeeds[i] = 2.6 + Math.random() * 3.4;
    snowPhases[i] = Math.random() * Math.PI * 2;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  const snowMatPoints = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.5,
    map: softParticleTex || null,
    alphaTest: 0.01,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMatPoints);
  christmasDecorGroup.add(snowPoints);

  // --- 2027 New Year Celebration 3D Decor (Floating Sky Lanterns + Golden Crown Rings + Auto Fireworks) ---
  const newYearDecorGroup = new THREE.Group();
  newYearDecorGroup.name = 'NewYear2027Decor';
  newYearDecorGroup.visible = false;
  root.add(newYearDecorGroup);

  const nyLanterns = [];
  const nyLanternGeo = new THREE.CylinderGeometry(0.42, 0.28, 0.72, 8);
  const nyLanternGlowGeo = new THREE.SphereGeometry(0.2, 8, 6);
  const nyLanternColors = [0xfef08a, 0xfb923c, 0xf43f5e, 0xfbbf24];
  for (let i = 0; i < 26; i += 1) {
    const lGroup = new THREE.Group();
    const cHex = nyLanternColors[i % nyLanternColors.length];
    const lMat = new THREE.MeshStandardMaterial({
      color: cHex,
      emissive: cHex,
      emissiveIntensity: 0.75,
      roughness: 0.3,
      transparent: true,
      opacity: 0.92,
    });
    const body = new THREE.Mesh(nyLanternGeo, lMat);
    lGroup.add(body);
    const flame = new THREE.Mesh(
      nyLanternGlowGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    flame.position.y = -0.22;
    lGroup.add(flame);

    const ang = (i / 26) * Math.PI * 2 + (i % 3) * 0.25;
    const rad = 12 + (i % 5) * 9.5;
    const startY = 8 + (i * 2.3) % 44;
    lGroup.position.set(Math.cos(ang) * rad, startY, Math.sin(ang) * rad);
    newYearDecorGroup.add(lGroup);
    nyLanterns.push({
      group: lGroup,
      baseX: Math.cos(ang) * rad,
      baseZ: Math.sin(ang) * rad,
      speed: 1.15 + (i % 4) * 0.35,
      phase: i * 0.7,
    });
  }

  // Golden 2027 Celebration Halo Rings above Giant Ancient Tree
  const nyHaloGroup = new THREE.Group();
  nyHaloGroup.position.set(0, getTerrainHeight(0, 0) + 18.8, 0);
  const nyRingMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.65,
  });
  const nyRingA = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.14, 10, 32), nyRingMat);
  nyRingA.rotation.x = Math.PI / 2;
  nyHaloGroup.add(nyRingA);
  const nyRingB = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.1, 10, 28), nyRingMat);
  nyRingB.rotation.x = Math.PI / 2.6;
  nyHaloGroup.add(nyRingB);
  const nyStarCore = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), nyRingMat);
  nyHaloGroup.add(nyStarCore);
  newYearDecorGroup.add(nyHaloGroup);

  let nyFireworkCooldown = 2.0;

  let featuredPhotoKey = '';

  function syncFeaturedBillboard(featured) {
    if (!featured || !featured.photoDataUrl) return;
    const key = `${featured.workoutId}|${featured.likesCount}|${featured.photoDataUrl.slice(0, 48)}`;
    if (key === featuredPhotoKey) return;
    featuredPhotoKey = key;
    if (typeof Image === 'undefined' || typeof document === 'undefined') return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 384;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      // Cover-fit image cleanly
      const scale = Math.max(canvas.width / Math.max(1, img.width), canvas.height / Math.max(1, img.height));
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
      // Warm bottom honor caption bar
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(0, 326, 512, 58);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`🏆 ${String(featured.memberName || '同伴').slice(0, 10)} · ${featured.exercise || '運動'}`, 16, 362);
      ctx.fillStyle = '#f9a8d4';
      ctx.textAlign = 'right';
      ctx.fillText(`❤️ ${featured.likesCount || 0}`, 496, 362);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      if (billboardScreenMat.map) billboardScreenMat.map.dispose();
      billboardScreenMat.map = tex;
      billboardScreenMat.needsUpdate = true;
    };
    img.src = featured.photoDataUrl;
  }

  // --- Miracle Weather: 3 Animated Shooting Stars + Dynamic Damage Numbers / Meteors / Fireworks ---
  const shootingStars = [];
  const shootingStarGeo = new THREE.ConeGeometry(0.16, 8.5, 5);
  shootingStarGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 3; i += 1) {
    const sMat = new THREE.MeshBasicMaterial({
      color: i === 1 ? 0x67e8f9 : 0xfef08a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const sMesh = new THREE.Mesh(shootingStarGeo, sMat);
    sMesh.visible = false;
    root.add(sMesh);
    shootingStars.push({
      mesh: sMesh,
      mat: sMat,
      cooldown: 1.5 + i * 3.2,
      age: 0,
      duration: 1.4,
      start: new THREE.Vector3(),
      vel: new THREE.Vector3(),
    });
  }

  const activeDamageNumbers = [];
  const activeMeteors = [];
  const scheduledFireworks = [];

  let activeDrivenMemberId = null;

  const shownChatIds = new Set();

  function showChatBubble(memberId, text, durationSec = 18) {
    const entry = memberAvatarMap.get(memberId);
    if (!entry || !entry.chatSprite || !text) return;
    const tex = createChatBubbleTexture(text);
    if (!tex) return;
    if (entry.chatMat.map) entry.chatMat.map.dispose();
    entry.chatMat.map = tex;
    entry.chatMat.opacity = 1;
    entry.chatMat.needsUpdate = true;
    entry.chatSprite.visible = true;
    entry.chatDuration = Math.max(2, Number(durationSec) || 18);
    entry.chatRemaining = entry.chatDuration;
  }

  function syncTeamState(room) {
    if (!room) return;

    // 1. Update sky islands unlocked state & Living Giant Ancient Tree vitality stage (1..4)
    const teamEnergy = Number(room.teamEnergy ?? 0);
    const unlockedCount = getIslandUnlockCount(teamEnergy);
    applyIslandUnlockState(unlockedCount);

    let treeStage = 1;
    if (teamEnergy >= 800 || Boolean(room.weeklyBoss?.defeated)) {
      treeStage = 4;
    } else if (teamEnergy >= 400) {
      treeStage = 3;
    } else if (teamEnergy >= 150) {
      treeStage = 2;
    }
    applyTreeVitalityStage(treeStage);

    // 2. Sync friend avatars
    const members = Array.isArray(room.members) ? room.members : [];
    const activeIds = new Set(members.map((m) => m.id));

    for (const [id, entry] of memberAvatarMap.entries()) {
      if (!activeIds.has(id)) {
        if (entry.labelMat?.map) entry.labelMat.map.dispose();
        if (entry.chatMat?.map) entry.chatMat.map.dispose();
        avatarGroupRoot.remove(entry.group);
        memberAvatarMap.delete(id);
      }
    }

    members.forEach((member, idx) => {
      const nextStyle = VALID_AVATAR_STYLES.includes(member.avatarStyle)
        ? member.avatarStyle
        : 'explorer';
      const nextGear = normalizeAvatarGear(member.avatarGear);
      const nextAppearanceKey = `${nextStyle}|${nextGear.back}|${nextGear.hand}|${nextGear.head}`;
      let entry = memberAvatarMap.get(member.id);
      if (entry && entry.appearanceKey !== nextAppearanceKey) {
        if (entry.labelMat?.map) entry.labelMat.map.dispose();
        if (entry.chatMat?.map) entry.chatMat.map.dispose();
        avatarGroupRoot.remove(entry.group);
        memberAvatarMap.delete(member.id);
        entry = null;
      }
      let wasNew = false;
      if (!entry) {
        entry = createMemberAvatar(member);
        memberAvatarMap.set(member.id, entry);
        wasNew = true;
      }

      const anchor = getMemberAnchorPosition(idx, members.length);
      const hasLivePos =
        Boolean(member.isOnline) &&
        member.livePos &&
        Number.isFinite(Number(member.livePos.x)) &&
        Number.isFinite(Number(member.livePos.z));

      if (member.id === activeDrivenMemberId) {
        entry.liveTarget = null;
      } else if (hasLivePos) {
        const lx = Number(member.livePos.x);
        const lz = Number(member.livePos.z);
        const ly = Number.isFinite(Number(member.livePos.y))
          ? Number(member.livePos.y)
          : Math.max(getTerrainHeight(lx, lz), WATER_LEVEL + 0.2);
        const lyaw = Number.isFinite(Number(member.livePos.yaw)) ? Number(member.livePos.yaw) : 0;
        entry.liveTarget = { x: lx, y: ly, z: lz, yaw: lyaw };
        if (wasNew) {
          entry.group.position.set(lx, ly, lz);
          entry.group.rotation.y = lyaw;
        }
        entry.baseY = ly;
      } else {
        entry.liveTarget = null;
        entry.group.position.set(anchor.x, anchor.y, anchor.z);
        entry.baseY = anchor.y;
        // Face gently toward the center plaza
        entry.group.lookAt(0, anchor.y, 0);
      }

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
      if (entry.sosBeam) entry.sosBeam.visible = stuck;

      if (stuck) {
        entry.statusRingMat.color.setHex(0xff5a5f);
      } else {
        entry.statusRingMat.color.setHex(0x34d399);
      }

      const nextLabelKey = `${member.name}|${member.avatarColor}|${member.isAdmin}|${Boolean(member.isOnline)}|${stuck}|${member.streakDays}|${member.weeklyMinutes}`;
      if (entry.labelKey !== nextLabelKey && entry.labelMat) {
        const nextTex = createAvatarBadgeTexture(member, stuck);
        if (nextTex) {
          if (entry.labelMat.map) entry.labelMat.map.dispose();
          entry.labelMat.map = nextTex;
          entry.labelMat.needsUpdate = true;
          entry.labelKey = nextLabelKey;
        }
      }

      tagInteractable(entry.group, member.id, member.name || '');
    });

    // 3. Sync Mystery Gates solved state, discovered relics/crystals & Ancient Lore Tablets
    if (room.mysteries) {
      applyMysterySolvedState(room.mysteries.solvedChapters);
      applyLoreDiscoveredState(room.mysteries.discoveredRelics);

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

    // 4b. Sync 5 Co-Built 3D Island Facilities
    if (room.facilities && Array.isArray(room.facilities.builtIds)) {
      syncFacilities(room.facilities.builtIds);
    } else if (Array.isArray(room.builtFacilities)) {
      syncFacilities(room.builtFacilities);
    }

    // 4c. Sync 4-Biome Island Theme if changed
    if (room.islandTheme && room.islandTheme !== activeIslandTheme) {
      setIslandTheme(room.islandTheme);
    }

    // 4d. Sync 4-Stage Evolving Guardian Spirit Pet
    if (room.guardianPet) {
      syncGuardianPet(room.guardianPet);
    }

    // 4e. Sync 3D Beach Drift Bottle visibility
    driftBottleGroup.visible = Number(room.unopenedBottleCount || 0) > 0;

    // 4f. Sync 3D Wooden Honor Photo Billboard
    if (room.featuredPhoto) {
      syncFeaturedBillboard(room.featuredPhoto);
    }

    // 5. Auto-pop 3D speech bubbles for brand-new chat messages within the last 2 minutes
    if (Array.isArray(room.messages)) {
      const nowMs = Date.now();
      for (const msg of room.messages) {
        if (!msg || !msg.id || shownChatIds.has(msg.id)) continue;
        shownChatIds.add(msg.id);
        const ts = Date.parse(msg.createdAt || '');
        if (!Number.isNaN(ts) && nowMs - ts <= 120000) {
          showChatBubble(msg.memberId, msg.text);
        }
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

  function applyOceanThemeColors() {
    const skyCfg = SKY_CONFIGS[activeSkyPreset] || SKY_CONFIGS.daylight;
    const themeCfg = THEME_CONFIGS[activeIslandTheme] || THEME_CONFIGS.emerald;
    const shallow = new THREE.Color(themeCfg.oceanShallow);
    const deep = new THREE.Color(themeCfg.oceanDeep);
    if (activeSkyPreset === 'sunset') {
      shallow.lerp(new THREE.Color(skyCfg.oceanShallow), 0.35);
      deep.lerp(new THREE.Color(skyCfg.oceanDeep), 0.35);
    } else if (activeSkyPreset === 'starlight') {
      shallow.lerp(new THREE.Color(skyCfg.oceanShallow), 0.45);
      deep.lerp(new THREE.Color(skyCfg.oceanDeep), 0.45);
    }
    oceanMat.uniforms.uShallowColor.value.copy(shallow);
    oceanMat.uniforms.uDeepColor.value.copy(deep);
  }

  function setIslandTheme(themeName) {
    const validTheme = ISLAND_THEMES.includes(themeName) ? themeName : 'emerald';
    activeIslandTheme = validTheme;
    const cfg = THEME_CONFIGS[validTheme];

    // 1. Dynamically recolor main island terrain vertices
    const tPos = terrainGeo.attributes.position;
    const tCol = terrainGeo.attributes.color;
    const cTmp = new THREE.Color();
    for (let i = 0; i < tPos.count; i += 1) {
      colorForElevation(tPos.getY(i), cTmp, validTheme);
      tCol.setXYZ(i, cTmp.r, cTmp.g, cTmp.b);
    }
    tCol.needsUpdate = true;

    // 2. Recolor pine tree foliage
    foliageMat.color.setHex(cfg.pineFoliage);

    // 3. Recolor unlocked sky island tops & Giant Ancient Tree canopy
    applyIslandUnlockState(currentUnlockedCount);
    applyTreeVitalityStage(currentTreeStage);

    // 4. Blend ocean shallow/deep colors harmoniously with active sky preset
    applyOceanThemeColors();

    // 5. Recolor drifting ambient light motes
    const mAttr = motesGeo.attributes.aColor;
    const mA = new THREE.Color(cfg.motesA);
    const mB = new THREE.Color(cfg.motesB);
    for (let i = 0; i < mAttr.count; i += 1) {
      const mc = i % 3 === 0 ? mB : mA;
      mAttr.setXYZ(i, mc.r, mc.g, mc.b);
    }
    mAttr.needsUpdate = true;

    // 6. Toggle Holiday 3D decorations (Christmas snow/sleigh vs 2027 New Year lanterns/fireworks)
    christmasDecorGroup.visible = validTheme === 'christmas';
    newYearDecorGroup.visible = validTheme === 'newyear';

    return activeIslandTheme;
  }

  function getActiveIslandTheme() {
    return activeIslandTheme;
  }

  let ecoMode = false;

  function setEcoMode(enabled) {
    ecoMode = Boolean(enabled);
    const cfg = SKY_CONFIGS[activeSkyPreset] || SKY_CONFIGS.daylight;
    motesMat.uniforms.uOpacity.value = cfg.moteOpacity * (ecoMode ? 0.35 : 1);
    if (snowPoints) snowPoints.visible = !ecoMode;
    return ecoMode;
  }

  function setSkyPreset(presetName) {
    const validPreset = SKY_PRESETS.includes(presetName) ? presetName : 'daylight';
    activeSkyPreset = validPreset;
    const cfg = SKY_CONFIGS[validPreset];

    scene.background = new THREE.Color(cfg.bg);
    scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);

    hemiLight.color.setHex(cfg.hemiSky);
    hemiLight.groundColor.setHex(cfg.hemiGround);
    hemiLight.intensity = cfg.hemiIntensity;

    activeSunOffset.set(cfg.sunPos[0], cfg.sunPos[1], cfg.sunPos[2]);
    dirLight.color.setHex(cfg.sunColor);
    dirLight.intensity = cfg.sunIntensity;
    dirLight.position.copy(dirLight.target.position).add(activeSunOffset);

    rimLight.color.setHex(cfg.rimColor);
    rimLight.intensity = cfg.rimIntensity;
    avatarRimUniforms.uRimColor.value.setHex(cfg.rimColor);

    const sunDirNorm = new THREE.Vector3(cfg.sunPos[0], cfg.sunPos[1], cfg.sunPos[2]).normalize();
    skyDomeMat.uniforms.uTopColor.value.setHex(cfg.skyTop);
    skyDomeMat.uniforms.uMidColor.value.setHex(cfg.skyMid);
    skyDomeMat.uniforms.uHorizonColor.value.setHex(cfg.skyHorizon);
    skyDomeMat.uniforms.uSunDir.value.copy(sunDirNorm);
    skyDomeMat.uniforms.uSunGlowColor.value.setHex(cfg.sunGlow);
    skyDomeMat.uniforms.uSunGlowStrength.value = cfg.sunGlowStrength;
    skyDomeMat.uniforms.uAuroraStrength.value = cfg.auroraStrength;

    celestialMat.color.setHex(cfg.celestialColor);
    celestialMesh.position.set(cfg.sunPos[0] * 1.8, cfg.sunPos[1] * 1.35, cfg.sunPos[2] * 1.8);

    applyOceanThemeColors();
    oceanMat.uniforms.uSkyReflectColor.value.setHex(cfg.oceanReflect);
    oceanMat.uniforms.uSunDir.value.copy(sunDirNorm);
    oceanMat.uniforms.uSunColor.value.setHex(cfg.sunColor);
    oceanMat.uniforms.uFoamColor.value.setHex(cfg.oceanFoam);
    oceanMat.uniforms.uFogColor.value.setHex(cfg.fogColor);
    oceanMat.uniforms.uFogDensity.value = cfg.fogDensity;

    cloudMat.color.setHex(cfg.cloudColor);
    cloudMat.opacity = cfg.cloudOpacity;

    starMat.opacity = cfg.starOpacity;
    starField.visible = cfg.starOpacity > 0.01;

    motesMat.uniforms.uOpacity.value = cfg.moteOpacity * (ecoMode ? 0.35 : 1);

    return activeSkyPreset;
  }

  // Apply initial preset
  setSkyPreset('daylight');

  // --- Per-frame Animation Update ---
  function update(dt = 0.016, elapsed = 0) {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const t = elapsed || 0;

    // 1. GPU Painterly Sky Dome, Mirror-Sheen Ocean, Ambient Motes, Ancient Tree & Lore Tablets
    skyDomeMat.uniforms.uTime.value = t;
    oceanMat.uniforms.uTime.value = t;
    motesMat.uniforms.uTime.value = t;
    if (treePetalsPoints.visible) {
      treePetalsMat.uniforms.uTime.value = t;
    }
    altarRuneRing.rotation.z += safeDt * 0.25;
    for (let i = 0; i < ancientTreeGlyphs.length; i += 1) {
      const g = ancientTreeGlyphs[i];
      g.mesh.rotation.y += safeDt * 1.35;
      g.mesh.position.y = g.baseY + Math.sin(t * 2.0 + g.phase) * 0.16;
    }
    for (let i = 0; i < loreTabletEntries.length; i += 1) {
      const lt = loreTabletEntries[i];
      lt.orb.rotation.y += safeDt * (lt.discovered ? 2.2 : 1.3);
      lt.orb.position.y = 3.65 + Math.sin(t * 2.3 + lt.phase) * 0.18;
      lt.runeFaceMat.opacity = (lt.discovered ? 0.72 : 0.48) + Math.sin(t * 2.6 + lt.phase) * 0.22;
    }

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

    // 3. Sky islands subtle hover, beacon shimmer & updraft wind ribbons
    for (let i = 0; i < skyIslandEntries.length; i += 1) {
      const island = skyIslandEntries[i];
      const bobAmp = island.unlocked ? 0.32 : 0.12;
      island.group.position.y = island.data.y + Math.sin(t * 0.8 + island.phase) * bobAmp;
      if (island.unlocked) {
        island.beaconMesh.material.opacity = 0.16 + Math.sin(t * 2.2 + island.phase) * 0.07;
        island.windRibbonGroup.rotation.y += safeDt * 0.85;
      }
      if (island.islandAnim?.windmillBlades) {
        island.islandAnim.windmillBlades.rotation.z -= safeDt * 1.15;
      }
      if (island.islandAnim?.boostRings) {
        island.islandAnim.boostRings.forEach((br, bi) => {
          br.rotation.z += safeDt * (1.8 + bi * 0.35);
        });
      }
      if (island.islandAnim?.astroRings) {
        const [r1, r2, r3, core] = island.islandAnim.astroRings;
        r1.rotation.y += safeDt * 0.65;
        r2.rotation.x += safeDt * 0.9;
        r3.rotation.z += safeDt * 1.15;
        core.rotation.y -= safeDt * 1.4;
      }
      if (island.islandAnim?.crownStar) {
        island.islandAnim.crownStar.rotation.y += safeDt * 1.25;
        island.islandAnim.crownStar.position.y = 14.8 + Math.sin(t * 2.4) * 0.45;
      }
      if (island.islandAnim?.torches) {
        island.islandAnim.torches.forEach((fl, fi) => {
          fl.scale.set(1, 0.88 + Math.sin(t * 8.5 + fi * 2.1) * 0.22, 1);
        });
      }
    }

    // 4. Rotating glowing crystals
    for (let i = 0; i < crystalMeshes.length; i += 1) {
      const mesh = crystalMeshes[i];
      if (!mesh.visible || mesh.userData.collected) continue;
      mesh.rotation.y += safeDt * 1.65;
      mesh.position.y = mesh.userData.baseY + Math.sin(t * 2.4 + mesh.userData.phase) * 0.35;
    }

    // 5. Friend avatars: smooth live walking, celebration jump emote, distinct styles, stuck sway & speech bubbles
    for (const entry of memberAvatarMap.values()) {
      let isWalkingLive = false;
      if (entry.liveTarget && entry.memberId !== activeDrivenMemberId) {
        const dx = entry.liveTarget.x - entry.group.position.x;
        const dy = entry.liveTarget.y - entry.group.position.y;
        const dz = entry.liveTarget.z - entry.group.position.z;
        const distSq = dx * dx + dz * dz;
        const lerpAmt = Math.min(1, safeDt * 5.2);
        entry.group.position.x += dx * lerpAmt;
        entry.group.position.y += dy * lerpAmt;
        entry.group.position.z += dz * lerpAmt;
        let angleDiff = ((entry.liveTarget.yaw - entry.group.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        entry.group.rotation.y += angleDiff * Math.min(1, safeDt * 7.0);
        isWalkingLive = distSq > 0.02;
      }

      if (entry.isGliding) {
        // Realistic horizontal prone hang-glider flight pose (head forward +Z, feet trailing -Z)
        const glideFloat = Math.sin(t * 3.4 + entry.phase) * 0.06;
        entry.bodyGroup.position.set(0, 1.05 + glideFloat, -0.82);
        entry.bodyGroup.rotation.x = 1.18 + (entry.glidePitch || 0) * 0.45;
        entry.bodyGroup.rotation.y = 0;
        entry.bodyGroup.rotation.z = entry.glideBank || 0;
        if (entry.leftArm) {
          entry.leftArm.rotation.x = -2.15;
          entry.leftArm.rotation.z = 0.28;
        }
        if (entry.rightArm) {
          entry.rightArm.rotation.x = -2.15;
          entry.rightArm.rotation.z = -0.28;
        }
      } else if (entry.celebrateTimer > 0) {
        entry.celebrateTimer = Math.max(0, entry.celebrateTimer - safeDt);
        const p = 1 - entry.celebrateTimer / 1.5;
        entry.bodyGroup.position.y = Math.abs(Math.sin(p * Math.PI * 2)) * 1.15;
        entry.bodyGroup.rotation.y = p * Math.PI * 2;
        entry.bodyGroup.rotation.z = 0;
        entry.bodyGroup.rotation.x = 0;
        entry.leftArm.rotation.z = 2.65;
        entry.rightArm.rotation.z = -2.65;
        entry.leftArm.rotation.x = 0;
        entry.rightArm.rotation.x = 0;
        if (entry.celebrateTimer === 0) {
          entry.bodyGroup.rotation.y = 0;
          entry.leftArm.rotation.z = 0.22;
          entry.rightArm.rotation.z = -0.22;
        }
      } else if (entry.isStuck && !isWalkingLive) {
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
        if (isWalkingLive) {
          const walkCycle = t * 8.2 + entry.phase;
          entry.bodyGroup.position.y = Math.abs(Math.sin(walkCycle)) * 0.32;
          entry.bodyGroup.rotation.z = Math.sin(walkCycle) * 0.08;
          entry.bodyGroup.rotation.x = 0.14;
          entry.leftArm.rotation.x = Math.sin(walkCycle) * 0.9;
          entry.rightArm.rotation.x = -Math.sin(walkCycle) * 0.9;
        } else if (entry.avatarStyle === 'yogi') {
          entry.bodyGroup.position.y = 0.35 + Math.sin(t * 2.2 + entry.phase) * 0.18;
          entry.bodyGroup.rotation.z = Math.sin(t * 1.2 + entry.phase) * 0.04;
          entry.bodyGroup.rotation.x = 0;
          entry.leftArm.rotation.x = -0.35 + Math.sin(t * 2.0 + entry.phase) * 0.12;
          entry.rightArm.rotation.x = -0.35 + Math.sin(t * 2.0 + entry.phase) * 0.12;
        } else if (entry.avatarStyle === 'runner') {
          const runCycle = t * 6.8 + entry.phase;
          entry.bodyGroup.position.y = Math.abs(Math.sin(runCycle)) * 0.3;
          entry.bodyGroup.rotation.z = Math.sin(runCycle) * 0.07;
          entry.bodyGroup.rotation.x = 0.16 + Math.abs(Math.sin(runCycle)) * 0.05;
          entry.leftArm.rotation.x = Math.sin(runCycle) * 0.85;
          entry.rightArm.rotation.x = entry.styleExtras?.hasSunBlade
            ? -0.45 - Math.sin(runCycle) * 0.16
            : -Math.sin(runCycle) * 0.85;
        } else {
          const jogCycle = t * 5.2 + entry.phase;
          entry.bodyGroup.position.y = Math.abs(Math.sin(jogCycle)) * 0.26;
          entry.bodyGroup.rotation.z = Math.sin(jogCycle) * 0.06;
          entry.bodyGroup.rotation.x = 0.05 + Math.abs(Math.sin(jogCycle)) * 0.04;
          entry.leftArm.rotation.x = Math.sin(jogCycle) * 0.65;
          entry.rightArm.rotation.x = entry.styleExtras?.hasSunBlade
            ? -0.35 - Math.sin(jogCycle) * 0.16
            : -Math.sin(jogCycle) * 0.65;
        }

        entry.statusRing.scale.set(1, 1, 1);
        entry.statusRing.rotation.z += safeDt * 0.8;
        entry.statusRingMat.opacity = 0.62 + Math.sin(t * 2.0 + entry.phase) * 0.18;
      }

      // Style-specific living accessory animations
      if (entry.styleExtras?.catTail) {
        entry.styleExtras.catTail.rotation.y = Math.sin(t * 4.5 + entry.phase) * 0.45;
      }
      if (entry.styleExtras?.yogiOrbs) {
        entry.styleExtras.yogiOrbs.rotation.y += safeDt * 1.45;
        entry.styleExtras.yogiOrbs.position.y = 1.55 + Math.sin(t * 2.4 + entry.phase) * 0.12;
      }
      if (entry.styleExtras?.cape) {
        entry.styleExtras.cape.rotation.x = Math.sin(t * 5.0 + entry.phase) * 0.16;
      }
      if (entry.styleExtras?.gearCape) {
        entry.styleExtras.gearCape.rotation.x = Math.sin(t * 4.4 + entry.phase) * 0.14;
      }
      if (entry.styleExtras?.backWings) {
        const wFlap = Math.sin(t * 4.2 + entry.phase) * 0.28;
        entry.styleExtras.backWings[0].rotation.y = -0.22 + wFlap;
        entry.styleExtras.backWings[1].rotation.y = 0.22 - wFlap;
      }
      if (entry.styleExtras?.backAura) {
        entry.styleExtras.backAura.rotation.z += safeDt * 1.1;
      }
      if (entry.styleExtras?.staffCrystal) {
        entry.styleExtras.staffCrystal.rotation.y += safeDt * 2.4;
      }
      if (entry.styleExtras?.headHalo) {
        entry.styleExtras.headHalo.rotation.z += safeDt * 1.4;
        entry.styleExtras.headHalo.position.y = 2.78 + Math.sin(t * 2.4 + entry.phase) * 0.08;
      }
      if (entry.styleExtras?.sunriseCrown) {
        entry.styleExtras.sunriseCrown.position.y = 2.66 + Math.sin(t * 2.6 + entry.phase) * 0.08;
        entry.styleExtras.sunriseCrown.rotation.y = Math.sin(t * 1.1 + entry.phase) * 0.14;
      }
      if (entry.styleExtras?.sparklerOrbit) {
        entry.styleExtras.sparklerOrbit.rotation.y += safeDt * 3.8;
      }
      if (entry.styleExtras?.fireworkCapeEmbers) {
        entry.styleExtras.fireworkCapeEmbers.forEach((em) => {
          const cyc = (t * 0.9 + em.phase) % 1.4;
          em.mesh.position.y = -1.4 + cyc * 0.9;
          em.mesh.position.x = em.baseX + Math.sin(t * 3 + em.phase) * 0.06;
          const s = 0.65 + Math.sin(t * 6 + em.phase) * 0.35;
          em.mesh.scale.setScalar(s);
        });
      }

      // Floating 3D chat speech bubble fade & auto-hide
      if (entry.chatRemaining > 0 && entry.chatSprite) {
        entry.chatRemaining = Math.max(0, entry.chatRemaining - safeDt);
        entry.chatSprite.position.y = 5.05 + Math.sin(t * 2.6 + entry.phase) * 0.08;
        if (entry.chatRemaining <= 0) {
          entry.chatSprite.visible = false;
          entry.chatMat.opacity = 0;
        } else if (entry.chatRemaining < 1.2) {
          entry.chatMat.opacity = entry.chatRemaining / 1.2;
        }
      }
    }

    // 5a. Animate visible Co-Built Island Landmarks
    if (facilityMap.get('campfire')?.visible) {
      facilityAnim.campfireFlames.forEach((fl, idx) => {
        const flick = 0.86 + Math.sin(t * 11 + idx * 2.1) * 0.18;
        fl.scale.set(0.95 + Math.cos(t * 9 + idx) * 0.08, flick, 0.95 + Math.sin(t * 8 + idx) * 0.08);
      });
      facilityAnim.campfireSparks.forEach((sp) => {
        const cyc = (t * 1.15 + sp.phase) % 2.8;
        sp.mesh.position.y = 0.9 + cyc * 1.2;
        sp.mesh.position.x = Math.sin(t * 2.5 + sp.phase) * 0.45;
        sp.mesh.position.z = Math.cos(t * 2.2 + sp.phase) * 0.45;
      });
    }
    if (facilityMap.get('sakura')?.visible) {
      facilityAnim.sakuraPetals.forEach((p) => {
        const cyc = 3.8 - ((t * 0.55 + p.phase) % 3.5);
        p.mesh.position.y = 0.4 + cyc;
        p.mesh.position.x = p.bx + Math.sin(t * 1.3 + p.phase) * 0.65;
        p.mesh.position.z = p.bz + Math.cos(t * 1.1 + p.phase) * 0.65;
        p.mesh.rotation.y += safeDt * 1.8;
      });
    }
    if (facilityMap.get('hotspring')?.visible) {
      facilityAnim.steamPuffs.forEach((st) => {
        const cyc = (t * 0.45 + st.phase) % 2.4;
        const norm = cyc / 2.4;
        st.mesh.position.y = 0.6 + cyc * 1.1;
        st.mesh.position.x = st.sx + Math.sin(t * 0.9 + st.phase) * 0.3;
        st.mesh.scale.setScalar(0.65 + norm * 0.9);
        st.mat.opacity = Math.sin(norm * Math.PI) * 0.34;
      });
    }
    if (facilityMap.get('ferris')?.visible && facilityAnim.ferrisWheel) {
      facilityAnim.ferrisWheel.rotation.z += safeDt * 0.24;
      const counterRot = -facilityAnim.ferrisWheel.rotation.z;
      facilityAnim.ferrisGondolas.forEach((cab) => {
        cab.rotation.z = counterRot;
      });
    }

    // 5a-2. Animate 4-Stage Guardian Spirit Pet roaming, wagging, flapping & joyful heart-jump
    if (petState.happyTimer > 0) {
      petState.happyTimer = Math.max(0, petState.happyTimer - safeDt);
      const hp = 1 - petState.happyTimer / 1.6;
      petModelRoot.position.y = Math.abs(Math.sin(hp * Math.PI * 3)) * 1.15;
      petModelRoot.rotation.y = hp * Math.PI * 2;
    } else if (petState.stage === 1) {
      petModelRoot.position.y = 0;
      petModelRoot.rotation.y = 0;
      if (petAnim.egg) {
        petAnim.egg.rotation.z = Math.sin(t * 2.6) * 0.14;
      }
    } else {
      // Gentle playful figure-8 roaming around central plaza
      const roamSpeed = petState.mood === 'sleepy' ? 0.18 : 0.42;
      const rt = t * roamSpeed;
      const px = PET_CENTER.x + Math.sin(rt) * 2.4;
      const pz = PET_CENTER.z + Math.sin(rt * 2) * 1.45;
      const py = Math.max(getTerrainHeight(px, pz), WATER_LEVEL + 0.6);
      const vx = Math.cos(rt) * 2.4 * roamSpeed;
      const vz = Math.cos(rt * 2) * 2.9 * roamSpeed;
      guardianPetGroup.position.set(px, py, pz);
      petModelRoot.rotation.y = Math.atan2(vx, vz);
      petModelRoot.position.y =
        petState.stage === 4
          ? 0.45 + Math.sin(t * 2.8) * 0.25
          : Math.abs(Math.sin(t * (petState.mood === 'sleepy' ? 2.0 : 5.4))) * 0.24;
    }

    if (petState.stage >= 2) {
      if (petState.species === 'nine_tail_fox') {
        speciesAnims.foxTails.forEach((ft) => {
          ft.pivot.rotation.y = ft.baseY + Math.sin(t * 4.8 + ft.phase) * 0.24;
        });
      } else if (petState.species === 'azure_dragon') {
        speciesAnims.dragonSegs.forEach((ds) => {
          ds.mesh.position.x = Math.sin(t * 3.6 - ds.idx * 0.75) * 0.24;
          ds.mesh.position.y = 1.45 + Math.cos(t * 3.0 - ds.idx * 0.75) * 0.18;
        });
      } else if (petState.species === 'phoenix') {
        const flap = Math.sin(t * 5.2) * 0.42;
        speciesAnims.phoenixWings.forEach((pw) => {
          pw.pivot.rotation.z = pw.side > 0 ? flap : -flap;
        });
      } else if (petState.species === 'white_tiger' && speciesAnims.tigerTail) {
        speciesAnims.tigerTail.rotation.y = Math.sin(t * 4.4) * 0.45;
      } else if (petState.species === 'jade_qilin' && speciesAnims.qilinRing) {
        speciesAnims.qilinRing.rotation.z += safeDt * 1.1;
      }
    }
    if (petState.stage === 4 && petAnim.guardianOrbs) {
      petAnim.guardianOrbs.rotation.y += safeDt * 1.6;
    }

    // 5a-3. Animate Beach Drift Bottle bobbing on shoreline
    if (driftBottleGroup.visible) {
      driftBottleGroup.position.y = BOTTLE_BASE_POS.y + Math.sin(t * 2.1) * 0.22;
      bottleVisual.rotation.z = -0.45 + Math.sin(t * 1.6) * 0.16;
      bottleVisual.rotation.y += safeDt * 0.55;
      bottleSparkleRing.rotation.z += safeDt * 1.4;
      bottleSparkleRing.scale.setScalar(0.92 + Math.sin(t * 3.0) * 0.12);
    }

    // 5a-3b. Animate Christmas Holiday Scene (Snowfall, Star Topper, Ornaments, Gift Box, Santa Sleigh)
    if (christmasDecorGroup.visible) {
      xmasTreeStar.rotation.y += safeDt * 1.1;
      starHaloRing.scale.setScalar(0.92 + Math.sin(t * 2.8) * 0.14);
      for (let i = 0; i < xmasOrnaments.length; i += 1) {
        const o = xmasOrnaments[i];
        o.mat.emissiveIntensity = 0.55 + (Math.sin(t * 3.2 + o.phase) * 0.5 + 0.5) * 1.15;
      }
      giftHaloRing.rotation.z += safeDt * 1.2;
      giftHaloRing.scale.setScalar(0.94 + Math.sin(t * 2.6) * 0.1);
      holidayGiftGroup.position.y = HOLIDAY_GIFT_POS.y + Math.sin(t * 2.2) * 0.12;

      const sleighAngle = t * 0.24;
      const sRad = 48;
      const sx = Math.cos(sleighAngle) * sRad;
      const sz = Math.sin(sleighAngle) * sRad;
      const sy = 33 + Math.sin(t * 1.2) * 2.8;
      santaSleighGroup.position.set(sx, sy, sz);
      santaSleighGroup.rotation.y = -sleighAngle;
      santaSleighGroup.rotation.z = Math.sin(t * 1.6) * 0.08;

      const sPos = snowGeo.attributes.position;
      for (let i = 0; i < SNOW_COUNT; i += 1) {
        let syPos = sPos.getY(i) - snowSpeeds[i] * safeDt;
        const sxPos = sPos.getX(i) + Math.sin(t * 0.9 + snowPhases[i]) * safeDt * 1.3;
        const szPos = sPos.getZ(i) + Math.cos(t * 0.7 + snowPhases[i]) * safeDt * 1.1;
        if (syPos < WATER_LEVEL - 1) {
          syPos = 66 + Math.random() * 6;
        }
        sPos.setXYZ(i, sxPos, syPos, szPos);
      }
      sPos.needsUpdate = true;
    }

    // 5a-3c. Animate 2027 New Year Celebration Scene (Sky Lanterns, Golden Halo, Periodic Fireworks)
    if (newYearDecorGroup.visible) {
      nyRingA.rotation.z += safeDt * 0.45;
      nyRingB.rotation.y -= safeDt * 0.65;
      nyStarCore.rotation.y += safeDt * 1.4;
      nyStarCore.scale.setScalar(0.92 + Math.sin(t * 3.0) * 0.14);
      for (let i = 0; i < nyLanterns.length; i += 1) {
        const lan = nyLanterns[i];
        lan.group.position.y += lan.speed * safeDt;
        lan.group.position.x = lan.baseX + Math.sin(t * 0.7 + lan.phase) * 1.4;
        lan.group.position.z = lan.baseZ + Math.cos(t * 0.6 + lan.phase) * 1.4;
        lan.group.rotation.y += safeDt * 0.4;
        if (lan.group.position.y > 58) {
          lan.group.position.y = 6 + Math.random() * 4;
        }
      }
      if (!ecoMode) {
        nyFireworkCooldown -= safeDt;
        if (nyFireworkCooldown <= 0) {
          nyFireworkCooldown = 4.6;
          triggerFireworks(2);
        }
      }
    }

    // 5a-4. Miracle Weather: Shooting Stars (starlight preset or boss defeated)
    const showShootingStars = activeSkyPreset === 'starlight' || bossState.defeated;
    for (let i = 0; i < shootingStars.length; i += 1) {
      const ss = shootingStars[i];
      if (!showShootingStars) {
        ss.mesh.visible = false;
        continue;
      }
      if (ss.cooldown > 0) {
        ss.cooldown -= safeDt;
        ss.mesh.visible = false;
        if (ss.cooldown <= 0) {
          ss.age = 0;
          ss.duration = 1.1 + Math.random() * 0.7;
          ss.start.set((Math.random() - 0.5) * 140, 68 + Math.random() * 26, -65 - Math.random() * 60);
          ss.vel.set(-38 - Math.random() * 24, -16 - Math.random() * 10, 12 + Math.random() * 14);
          ss.mesh.position.copy(ss.start);
          ss.mesh.lookAt(ss.start.clone().add(ss.vel));
          ss.mesh.visible = true;
        }
      } else {
        ss.age += safeDt;
        const p = ss.age / ss.duration;
        if (p >= 1) {
          ss.mesh.visible = false;
          ss.cooldown = 3.5 + Math.random() * 5.0;
        } else {
          ss.mesh.position.addScaledVector(ss.vel, safeDt);
          ss.mat.opacity = Math.sin(p * Math.PI) * 0.9;
        }
      }
    }

    // 5a-5. Floating 3D Boss Damage Numbers
    for (let i = activeDamageNumbers.length - 1; i >= 0; i -= 1) {
      const dn = activeDamageNumbers[i];
      dn.age += safeDt;
      const p = dn.age / dn.duration;
      if (p >= 1) {
        root.remove(dn.sprite);
        if (dn.mat.map) dn.mat.map.dispose();
        dn.mat.dispose();
        activeDamageNumbers.splice(i, 1);
      } else {
        dn.sprite.position.y += dn.vy * safeDt;
        dn.vy *= 0.96;
        const pop = p < 0.16 ? 0.45 + (p / 0.16) * 0.85 : 1.3 - Math.min(0.3, (p - 0.16) * 0.45);
        dn.sprite.scale.set(dn.baseScaleX * pop, dn.baseScaleY * pop, 1);
        dn.mat.opacity = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;
      }
    }

    // 5a-6. Active Meteor Ultimate Strikes
    for (let i = activeMeteors.length - 1; i >= 0; i -= 1) {
      const m = activeMeteors[i];
      m.age += safeDt;
      const p = Math.min(1, m.age / m.duration);
      m.group.position.lerpVectors(m.start, m.target, p * p);
      m.group.rotation.y += safeDt * 6;
      if (p >= 1) {
        root.remove(m.group);
        m.group.traverse((c) => {
          if (c.geometry) c.geometry.dispose();
          if (c.material) c.material.dispose();
        });
        activeMeteors.splice(i, 1);
        // Massive explosion impact
        triggerBossHit(true, true);
        spawnBossDamageNumber(250, 'ultimate');
        const impactParticles = [];
        const impactOrigin = bossGroup.position.clone();
        for (let k = 0; k < 45; k += 1) {
          const mat = new THREE.MeshBasicMaterial({
            color: k % 3 === 0 ? 0xfef08a : k % 3 === 1 ? 0xf97316 : 0xef4444,
            transparent: true,
            opacity: 1,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const pm = new THREE.Mesh(particleGeo, mat);
          pm.position.copy(impactOrigin);
          pm.scale.setScalar(2.1);
          const th = Math.random() * Math.PI * 2;
          const ph = Math.acos(2 * Math.random() - 1);
          const sp = 7.5 + Math.random() * 7.5;
          root.add(pm);
          impactParticles.push({
            mesh: pm,
            mat,
            vx: Math.sin(ph) * Math.cos(th) * sp,
            vy: Math.cos(ph) * sp + 2.5,
            vz: Math.sin(ph) * Math.sin(th) * sp,
            spin: (Math.random() - 0.5) * 10,
          });
        }
        activeBursts.push({ age: 0, duration: 1.9, particles: impactParticles });
        triggerFireworks();
      }
    }

    // 5a-7. Scheduled 3D Sky Fireworks
    for (let i = scheduledFireworks.length - 1; i >= 0; i -= 1) {
      const fw = scheduledFireworks[i];
      fw.delay -= safeDt;
      if (fw.delay <= 0) {
        scheduledFireworks.splice(i, 1);
        const fwParticles = [];
        const c1 = new THREE.Color(fw.colorA);
        const c2 = new THREE.Color(fw.colorB);
        for (let k = 0; k < 24; k += 1) {
          const mat = new THREE.MeshBasicMaterial({
            color: k % 2 === 0 ? c1 : c2,
            transparent: true,
            opacity: 1,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const pm = new THREE.Mesh(particleGeo, mat);
          pm.position.copy(fw.origin);
          pm.scale.setScalar(1.45);
          const th = (k / 24) * Math.PI * 2 + Math.random() * 0.2;
          const ph = Math.acos(2 * Math.random() - 1);
          const sp = 5.0 + Math.random() * 4.5;
          root.add(pm);
          fwParticles.push({
            mesh: pm,
            mat,
            vx: Math.sin(ph) * Math.cos(th) * sp,
            vy: Math.cos(ph) * sp + 1.5,
            vz: Math.sin(ph) * Math.sin(th) * sp,
            spin: (Math.random() - 0.5) * 8,
          });
        }
        activeBursts.push({ age: 0, duration: 1.85, particles: fwParticles });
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

    // 5c. Epic Multi-Part 3D Raid Boss animation, HP Enrage Mode, Shockwaves & Combo Beams
    const enraged = !bossState.defeated && bossState.hpRatio < 0.5;
    const bossBobY = Math.sin(t * (enraged ? 2.1 : 1.35)) * (bossState.defeated ? 0.55 : 0.95);
    let shakeX = 0;
    let shakeY = 0;
    let shakeZ = 0;
    if (bossState.hitFlashRemaining > 0) {
      bossState.hitFlashRemaining = Math.max(0, bossState.hitFlashRemaining - safeDt);
      const ratio = bossState.hitFlashRemaining / bossState.hitFlashDuration;
      const amp = (bossState.hitIsCrit ? 1.35 : 0.75) * ratio;
      shakeX = Math.sin(t * 72) * amp;
      shakeY = Math.cos(t * 58) * amp * 0.65;
      shakeZ = Math.sin(t * 52) * amp;

      if (bossState.hitFlashRemaining > 0) {
        const flashHex = bossState.hitIsCrit ? 0xffffff : 0xff4d4f;
        bossCoreMat.emissive.setHex(flashHex);
        bossCoreMat.emissiveIntensity = 2.0 * ratio + 0.6;
        bossHeartMat.emissive.setHex(flashHex);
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

    const heartPulse = 1.0 + Math.sin(t * (enraged ? 7.5 : 3.2)) * (enraged ? 0.16 : 0.08);
    bossHeartMesh.scale.setScalar(heartPulse);
    bossHeartMesh.rotation.y -= safeDt * (enraged ? 2.6 : 1.1);
    bossAuraPoints.rotation.y += safeDt * (enraged ? 0.95 : 0.42);
    bossAuraPoints.rotation.x = Math.sin(t * 0.4) * 0.25;

    // 6 Articulated Energy Wings flapping (flaring wider when enraged)
    const wingFlapSpeed = bossState.defeated ? 1.6 : enraged ? 5.2 : 2.8;
    const wingAmp = bossState.defeated ? 0.16 : enraged ? 0.42 : 0.26;
    const wingFlare = enraged ? 0.28 : 0;
    for (let i = 0; i < bossWings.length; i += 1) {
      const w = bossWings[i];
      w.pivot.rotation.y = w.side * (0.28 + wingFlare + Math.sin(t * wingFlapSpeed + w.phase) * wingAmp);
      w.pivot.rotation.z = w.baseZ + w.side * Math.cos(t * wingFlapSpeed + w.phase) * 0.12;
    }

    if (bossState.defeated) {
      bossBodyGroup.rotation.y += safeDt * 0.55;
      bossRing1.rotation.z += safeDt * 0.45;
      bossRing2.rotation.z -= safeDt * 0.35;
      bossRing3.rotation.z += safeDt * 0.65;
      bossVictoryHalo.rotation.z += safeDt * 0.85;
      bossVictoryHalo.position.y = 3.5 + Math.sin(t * 2.2) * 0.25;
    } else {
      const spinMul = enraged ? 1.9 : 1.0;
      bossBodyGroup.rotation.y = Math.sin(t * 0.55) * 0.32;
      bossRing1.rotation.z += safeDt * (0.75 + bossState.hpRatio * 0.55) * spinMul;
      bossRing1.rotation.x = Math.PI * 0.38 + Math.sin(t * 0.9) * 0.12;
      bossRing2.rotation.z -= safeDt * (0.95 + bossState.hpRatio * 0.65) * spinMul;
      bossRing2.rotation.y += safeDt * 0.35 * spinMul;
      bossRing3.rotation.z += safeDt * 1.65 * spinMul;
      bossRing3.rotation.y -= safeDt * 0.8 * spinMul;

      // 3 Orbiting Rune Shield Satellites
      const satSpeed = enraged ? 2.4 : 1.25;
      for (let i = 0; i < bossSatellites.length; i += 1) {
        const sat = bossSatellites[i];
        const a = t * satSpeed + sat.angleOffset;
        sat.mesh.position.set(Math.cos(a) * 5.6, Math.sin(a * 1.5) * 2.0, Math.sin(a) * 5.6);
        sat.mesh.lookAt(0, 0, 0);
      }
    }

    // Expanding shockwave rings on Boss hit
    for (let i = activeShockwaves.length - 1; i >= 0; i -= 1) {
      const sw = activeShockwaves[i];
      sw.age += safeDt;
      const p = sw.age / sw.duration;
      if (p >= 1) {
        root.remove(sw.mesh);
        sw.mat.dispose();
        activeShockwaves.splice(i, 1);
      } else {
        const sc = 1.5 + p * sw.maxRadius;
        sw.mesh.scale.setScalar(sc);
        sw.mat.opacity = (1 - p) * 0.9;
      }
    }

    // 3D Sync Combo Lightning Beams
    for (let i = activeComboBeams.length - 1; i >= 0; i -= 1) {
      const cb = activeComboBeams[i];
      cb.age += safeDt;
      const p = cb.age / cb.duration;
      if (p >= 1) {
        for (const m of cb.meshes) {
          root.remove(m);
          m.geometry.dispose();
          m.material.dispose();
        }
        activeComboBeams.splice(i, 1);
      } else {
        const flicker = 0.72 + Math.sin(t * 42) * 0.28;
        const fade = p > 0.7 ? (1 - p) / 0.3 : 1;
        for (const m of cb.meshes) {
          m.material.opacity = fade * flicker * 0.92;
        }
      }
    }

    if (wishOrbEntries.length > 0) {
      if (wishAscendTimer > 0) {
        wishAscendTimer = Math.max(0, wishAscendTimer - safeDt);
      }
      const ascendLift = wishAscendTimer > 0 ? Math.sin((1 - wishAscendTimer / 2.8) * Math.PI) * 16 : 0;
      for (let i = 0; i < wishOrbEntries.length; i += 1) {
        const o = wishOrbEntries[i];
        const ang = o.angle + t * (0.28 + (i % 3) * 0.06);
        o.mesh.position.x = Math.cos(ang) * o.radius;
        o.mesh.position.z = Math.sin(ang) * o.radius;
        o.mesh.position.y = o.baseY + ascendLift + Math.sin(t * 2.1 + o.phase) * 0.45;
      }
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

  function getLoreInteractables() {
    return loreTabletEntries.map((entry) => entry.group);
  }

  function getLorePosition(loreId) {
    const entry = loreTabletMap.get(Number(loreId));
    return entry ? entry.group.position.clone() : null;
  }

  function triggerBossHit(isCrit = false, isCombo = false) {
    bossState.hitFlashRemaining = bossState.hitFlashDuration;
    bossState.hitIsCrit = Boolean(isCrit || isCombo);

    const origin = bossGroup.position.clone();

    // Expanding glowing shockwave torus ring around the Boss
    const swMat = new THREE.MeshBasicMaterial({
      color: isCombo ? 0xfde047 : isCrit ? 0xfbbf24 : 0xff4d4f,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const swMesh = new THREE.Mesh(shockwaveGeo, swMat);
    swMesh.position.copy(origin);
    swMesh.rotation.set(Math.PI * 0.35, Math.random() * Math.PI, 0);
    root.add(swMesh);
    activeShockwaves.push({
      mesh: swMesh,
      mat: swMat,
      age: 0,
      duration: isCombo ? 0.95 : 0.72,
      maxRadius: isCombo ? 16 : isCrit ? 12.5 : 8.5,
    });

    const count = isCombo ? 34 : isCrit ? 28 : 18;
    const primary = new THREE.Color(isCombo ? 0xfde047 : isCrit ? 0xfbbf24 : 0xff4d4f);
    const secondary = new THREE.Color(isCombo ? 0x38bdf8 : isCrit ? 0xff3b30 : 0xffffff);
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
      const speed = (isCrit || isCombo ? 5.6 : 3.6) + Math.random() * (isCrit || isCombo ? 5.2 : 3.0);
      const scale = isCombo ? 1.9 : isCrit ? 1.65 : 1.15;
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
      duration: isCombo ? 1.75 : isCrit ? 1.5 : 1.1,
      particles,
    });
  }

  function triggerComboBeam(memberIdA, memberIdB) {
    const posA =
      getMemberPosition(memberIdA)?.add(new THREE.Vector3(0, 2.2, 0)) ||
      new THREE.Vector3(-8, getTerrainHeight(-8, 6) + 2.2, 6);
    const posB =
      getMemberPosition(memberIdB)?.add(new THREE.Vector3(0, 2.2, 0)) ||
      new THREE.Vector3(8, getTerrainHeight(8, 6) + 2.2, 6);
    const mid = posA.clone().lerp(posB, 0.5);
    mid.y += 4.5;
    const bossPos = bossGroup.position.clone();

    const linkCurve = new THREE.QuadraticBezierCurve3(posA, mid, posB);
    const strikeMid = mid.clone().lerp(bossPos, 0.5);
    strikeMid.x += (Math.random() - 0.5) * 4;
    const strikeCurve = new THREE.QuadraticBezierCurve3(mid, strikeMid, bossPos);

    const makeBeamMesh = (curve, radius, colorHex) => {
      const geo = new THREE.TubeGeometry(curve, 22, radius, 6, false);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      root.add(mesh);
      return mesh;
    };

    const meshes = [
      makeBeamMesh(linkCurve, 0.34, 0xfde047),
      makeBeamMesh(linkCurve, 0.16, 0xffffff),
      makeBeamMesh(strikeCurve, 0.55, 0xfbbf24),
      makeBeamMesh(strikeCurve, 0.24, 0x38bdf8),
    ];

    activeComboBeams.push({
      age: 0,
      duration: 2.2,
      meshes,
    });

    triggerBossHit(true, true);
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

  function setActiveMemberPose(memberId, pos, yaw = 0, isGliding = false, bank = 0, pitch = 0) {
    if (!memberId || !pos) return false;
    activeDrivenMemberId = memberId;
    dirLight.target.position.set(pos.x, pos.y, pos.z);
    dirLight.position.set(
      pos.x + activeSunOffset.x,
      pos.y + activeSunOffset.y,
      pos.z + activeSunOffset.z
    );
    dirLight.target.updateMatrixWorld();
    const entry = memberAvatarMap.get(memberId);
    if (!entry) return false;
    entry.group.visible = true;
    entry.group.position.set(pos.x, pos.y, pos.z);
    entry.baseY = pos.y;
    entry.group.rotation.y = yaw;
    entry.isGliding = Boolean(isGliding);
    entry.glideBank = Number.isFinite(bank) ? bank : 0;
    entry.glidePitch = Number.isFinite(pitch) ? pitch : 0;
    if (entry.pedestal) entry.pedestal.visible = !isGliding;
    if (entry.statusRing) entry.statusRing.visible = !isGliding;
    if (!isGliding && entry.bodyGroup) {
      entry.bodyGroup.position.set(0, 0, 0);
      entry.bodyGroup.rotation.x = 0;
      entry.bodyGroup.rotation.z = 0;
    }
    return true;
  }

  function triggerAvatarCelebrate(memberId) {
    const entry = memberAvatarMap.get(memberId);
    if (!entry) return;
    entry.celebrateTimer = 1.5;
  }

  function getFacilityPosition(facilityId) {
    const group = facilityMap.get(facilityId);
    return group ? group.position.clone() : null;
  }

  function getFacilityInteractables() {
    return Array.from(facilityMap.values()).filter((g) => g.visible);
  }

  function getPetInteractables() {
    return [guardianPetGroup];
  }

  function getPetPosition() {
    return guardianPetGroup.position.clone();
  }

  function getBottleInteractables() {
    return driftBottleGroup.visible ? [driftBottleGroup] : [];
  }

  function getBottlePosition() {
    return driftBottleGroup.position.clone();
  }

  function getBillboardInteractables() {
    return [photoBillboardGroup];
  }

  function getBillboardPosition() {
    return photoBillboardGroup.position.clone();
  }

  function getHolidayGiftInteractables() {
    return christmasDecorGroup.visible ? [holidayGiftGroup] : [];
  }

  function getHolidayGiftPosition() {
    return holidayGiftGroup.position.clone();
  }

  function getSkyIslandInteractables() {
    return skyIslandEntries.map((e) => e.group);
  }

  function getSkyIslandPosition(islandId) {
    const found = skyIslandEntries.find((e) => e.data.id === Number(islandId));
    if (!found) return null;
    return new THREE.Vector3(found.group.position.x, found.group.position.y + 4.5, found.group.position.z);
  }

  function spawnBossDamageNumber(amount, kind = 'normal') {
    if (typeof document === 'undefined') return;
    const dmg = Math.max(1, Math.round(Number(amount) || 0));
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const styles = {
      normal: { label: `-${dmg}`, fill: '#fef9c3', stroke: '#0f172a', glow: '#fbbf24', sx: 9.5, sy: 3.0 },
      crit: { label: `-${dmg} CRIT!`, fill: '#fde047', stroke: '#7c2d12', glow: '#f97316', sx: 11.5, sy: 3.6 },
      weakness: { label: `-${dmg} 破防!`, fill: '#67e8f9', stroke: '#0c4a6e', glow: '#22d3ee', sx: 12.2, sy: 3.8 },
      combo: { label: `-${dmg} ⚡合擊!`, fill: '#fef08a', stroke: '#1e3a8a', glow: '#38bdf8', sx: 12.8, sy: 4.0 },
      ultimate: { label: `-${dmg} ☄️ 奧義!`, fill: '#fde047', stroke: '#7f1d1d', glow: '#ef4444', sx: 14.2, sy: 4.4 },
    };
    const st = styles[kind] || styles.normal;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 72px sans-serif';
    ctx.shadowColor = st.glow;
    ctx.shadowBlur = 22;
    ctx.lineWidth = 12;
    ctx.strokeStyle = st.stroke;
    ctx.strokeText(st.label, 256, 84);
    ctx.fillStyle = st.fill;
    ctx.fillText(st.label, 256, 84);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(bossGroup.position).add(new THREE.Vector3((Math.random() - 0.5) * 5.5, 4.5, 1.5));
    sprite.scale.set(st.sx * 0.45, st.sy * 0.45, 1);
    sprite.renderOrder = 20;
    root.add(sprite);

    activeDamageNumbers.push({
      sprite,
      mat,
      age: 0,
      duration: 1.9,
      vy: 6.2,
      baseScaleX: st.sx,
      baseScaleY: st.sy,
    });
  }

  function triggerFireworks() {
    const spots = [
      { pos: new THREE.Vector3(25, 42, -3), delay: 0.05, colorA: 0xfde047, colorB: 0xf472b6 },
      { pos: new THREE.Vector3(0, 46, -4), delay: 0.55, colorA: 0x38bdf8, colorB: 0xfef08a },
      { pos: new THREE.Vector3(-18, 42, -14), delay: 1.15, colorA: 0x34d399, colorB: 0xa78bfa },
      { pos: new THREE.Vector3(12, 44, 16), delay: 1.75, colorA: 0xfb7185, colorB: 0xfbbf24 },
    ];
    spots.forEach((s) => {
      scheduledFireworks.push({
        origin: s.pos,
        delay: s.delay,
        colorA: s.colorA,
        colorB: s.colorB,
      });
    });
  }

  function triggerMeteorUltimate() {
    const start = new THREE.Vector3(18, 65, -35);
    const target = bossGroup.position.clone();
    const mGroup = new THREE.Group();
    mGroup.position.copy(start);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.8, 1),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(3.6, 12, 12),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(3.1, 14, 10),
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    tail.position.set(0, 7.5, 0);
    mGroup.add(core, aura, tail);
    mGroup.lookAt(target);
    root.add(mGroup);

    activeMeteors.push({
      group: mGroup,
      start,
      target,
      age: 0,
      duration: 0.65,
    });
  }

  function triggerPetHeartBurst() {
    petState.happyTimer = 1.6;
    const origin = guardianPetGroup.position.clone().add(new THREE.Vector3(0, 1.8, 0));
    const pinkColor = new THREE.Color(0xf472b6);
    const goldColor = new THREE.Color(0xfde047);
    const particles = [];

    for (let i = 0; i < 18; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? goldColor : pinkColor,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(particleGeo, mat);
      mesh.position.copy(origin);
      const angle = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
      const speed = 1.5 + Math.random() * 2.2;
      root.add(mesh);

      particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * speed,
        vy: 3.4 + Math.random() * 2.6,
        vz: Math.sin(angle) * speed,
        spin: (Math.random() - 0.5) * 7,
      });
    }

    activeBursts.push({
      age: 0,
      duration: 1.7,
      particles,
    });
  }

  // --- v17 2027 Floating Wish Orbs around Giant Tree ---
  const wishOrbsGroup = new THREE.Group();
  wishOrbsGroup.name = 'NewYearWishOrbs';
  root.add(wishOrbsGroup);
  const wishOrbEntries = [];
  let wishAscendTimer = 0;

  function syncNewYearWishes(wishes = []) {
    while (wishOrbsGroup.children.length > 0) {
      const child = wishOrbsGroup.children[0];
      wishOrbsGroup.remove(child);
      child.geometry?.dispose?.();
      child.material?.dispose?.();
    }
    wishOrbEntries.length = 0;
    const list = Array.isArray(wishes) ? wishes.slice(0, 16) : [];
    const orbGeo = new THREE.SphereGeometry(0.42, 10, 10);
    const orbPalette = [0xfde047, 0x38bdf8, 0xf472b6, 0x34d399, 0xfb923c];
    list.forEach((w, idx) => {
      const colHex = orbPalette[idx % orbPalette.length];
      const orbMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(w.avatarColor || colHex),
        emissiveIntensity: 1.15,
        roughness: 0.2,
      });
      const mesh = new THREE.Mesh(orbGeo, orbMat);
      const angle = (idx / Math.max(1, list.length)) * Math.PI * 2;
      const radius = 6.8 + (idx % 3) * 1.4;
      const baseY = 6.2 + (idx % 4) * 1.1;
      mesh.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
      wishOrbsGroup.add(mesh);
      wishOrbEntries.push({
        mesh,
        angle,
        radius,
        baseY,
        phase: idx * 0.9,
      });
    });
  }

  function launchWishFireworks() {
    wishAscendTimer = 2.8;
    triggerFireworks();
    scheduledFireworks.push({
      pos: new THREE.Vector3(0, 48, 0),
      delay: 0.9,
      colorA: 0xfde047,
      colorB: 0x38bdf8,
    });
  }

  function getActiveSkyPreset() {
    return activeSkyPreset;
  }

  return {
    setSkyPreset,
    setEcoMode,
    getActiveSkyPreset,
    setIslandTheme,
    getActiveIslandTheme,
    syncTeamState,
    setActiveMemberPose,
    triggerCheerBurst,
    triggerMysteryBurst,
    triggerAvatarCelebrate,
    triggerPetHeartBurst,
    getCrystalMeshes,
    getMemberInteractables,
    getMemberPosition,
    getMysteryInteractables,
    getMysteryPosition,
    getBossInteractables,
    getBossPosition,
    getLoreInteractables,
    getLorePosition,
    getFacilityPosition,
    getFacilityInteractables,
    getPetInteractables,
    getPetPosition,
    getBottleInteractables,
    getBottlePosition,
    getBillboardInteractables,
    getBillboardPosition,
    getHolidayGiftInteractables,
    getHolidayGiftPosition,
    getSkyIslandInteractables,
    getSkyIslandPosition,
    spawnBossDamageNumber,
    triggerMeteorUltimate,
    triggerFireworks,
    syncNewYearWishes,
    launchWishFireworks,
    triggerBossHit,
    triggerComboBeam,
    showChatBubble,
    update,
  };
}
