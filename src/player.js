/**
 * Skycrest Fitness Archipelago — Player Physics, Glider Avatar & Camera Controller
 * Supports desktop (WASD/Arrows, Space jump/glide, Shift boost, C camera toggle)
 * and mobile (touch drag orbit/yaw/pitch, pinch zoom, virtual joystick/buttons).
 */

import * as THREE from 'three';
import {
  getTerrainHeight,
  getSurfaceHeight,
  WATER_LEVEL,
  SKY_ISLANDS,
} from './terrain_math.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function isEditableElement(el) {
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable === true
  );
}

/**
 * Finds a safe dry landing spot on the main island for initial spawn.
 */
function findSpawnPosition() {
  const candidates = [
    [0, 10],
    [0, 0],
    [6, 8],
    [-6, 8],
    [0, -10],
    [10, 0],
  ];
  for (const [x, z] of candidates) {
    const h = getTerrainHeight(x, z);
    if (h > WATER_LEVEL + 0.8) {
      return new THREE.Vector3(x, h, z);
    }
  }
  // Spiral fallback
  for (let r = 2; r <= 30; r += 2) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const h = getTerrainHeight(x, z);
      if (h > WATER_LEVEL + 0.8) {
        return new THREE.Vector3(x, h, z);
      }
    }
  }
  return new THREE.Vector3(0, Math.max(getTerrainHeight(0, 0), WATER_LEVEL + 2), 0);
}

/**
 * Builds a stylized low-poly explorer avatar with deployable glider wings & boost trails.
 */
function buildPlayerAvatar() {
  const root = new THREE.Group();
  root.name = 'PlayerAvatar';

  const visual = new THREE.Group();
  root.add(visual);

  const bodyGroup = new THREE.Group();
  visual.add(bodyGroup);

  const tunicMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.45,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.6,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.5,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    roughness: 0.65,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.1,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.15,
    metalness: 0.6,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.7,
  });
  const wingPrimaryMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.15,
    roughness: 0.35,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  const wingAccentMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    emissive: 0xe11d48,
    emissiveIntensity: 0.18,
    roughness: 0.35,
    side: THREE.DoubleSide,
  });

  // Legs
  const legGeo = new THREE.CylinderGeometry(0.12, 0.1, 0.55, 8);
  const leftLeg = new THREE.Mesh(legGeo, bootMat);
  leftLeg.position.set(-0.18, 0.28, 0);
  leftLeg.castShadow = true;
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, bootMat);
  rightLeg.position.set(0.18, 0.28, 0);
  rightLeg.castShadow = true;
  bodyGroup.add(rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.82, 10), tunicMat);
  torso.position.y = 0.92;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Belt
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.365, 0.12, 10), trimMat);
  belt.position.y = 0.68;
  bodyGroup.add(belt);

  // Scarf collar + flowing tail
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.08, 8, 14), scarfMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.32;
  bodyGroup.add(collar);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.55), scarfMat);
  scarfTail.position.set(0, 1.28, -0.35);
  scarfTail.rotation.x = -0.25;
  bodyGroup.add(scarfTail);

  // Head + Helmet + Visor (faces +Z in local space)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), skinMat);
  head.position.y = 1.6;
  head.castShadow = true;
  bodyGroup.add(head);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    helmetMat
  );
  helmet.position.y = 1.62;
  helmet.rotation.x = -0.15;
  bodyGroup.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.14), visorMat);
  visor.position.set(0, 1.62, 0.24);
  bodyGroup.add(visor);

  // Glider Backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.24), bootMat);
  pack.position.set(0, 1.04, -0.32);
  pack.castShadow = true;
  visual.add(pack);

  // Deployable Glider Wings
  const gliderMount = new THREE.Group();
  gliderMount.position.set(0, 1.22, -0.4);
  visual.add(gliderMount);

  const centerSpar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.28), helmetMat);
  gliderMount.add(centerSpar);

  function createWingMesh(sign) {
    const pivot = new THREE.Group();
    pivot.position.set(sign * 0.16, 0, 0);

    const mainPanel = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.05, 0.72), wingPrimaryMat);
    mainPanel.position.set(sign * 0.82, 0, -0.1);
    mainPanel.rotation.y = sign * -0.2;
    mainPanel.castShadow = true;
    pivot.add(mainPanel);

    const tipPanel = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.045, 0.48), wingAccentMat);
    tipPanel.position.set(sign * 1.72, 0.05, -0.26);
    tipPanel.rotation.y = sign * -0.35;
    tipPanel.rotation.z = sign * 0.18;
    pivot.add(tipPanel);

    // Boost trail cone at wingtip
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const trail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.8, 6), trailMat);
    trail.rotation.x = -Math.PI / 2;
    trail.position.set(sign * 1.85, 0.06, -1.25);
    pivot.add(trail);

    return { pivot, trail, trailMat };
  }

  const leftWing = createWingMesh(-1);
  const rightWing = createWingMesh(1);
  gliderMount.add(leftWing.pivot);
  gliderMount.add(rightWing.pivot);

  return {
    root,
    visual,
    bodyGroup,
    leftLeg,
    rightLeg,
    scarfTail,
    leftWing,
    rightWing,
  };
}

export function createPlayerController(scene, camera, domElement, options = {}) {
  const handleCameraHotkey = options.handleCameraHotkey !== false;
  const onCameraModeChange =
    typeof options.onCameraModeChange === 'function' ? options.onCameraModeChange : null;

  const avatar = buildPlayerAvatar();
  scene.add(avatar.root);

  let playerShadow = null;
  let playerShadowMat = null;
  let playerShadowGeo = null;
  let playerShadowTex = null;
  if (typeof document !== 'undefined') {
    const aoCanvas = document.createElement('canvas');
    aoCanvas.width = 64;
    aoCanvas.height = 64;
    const aoCtx = aoCanvas.getContext('2d');
    if (aoCtx) {
      const grad = aoCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
      grad.addColorStop(0, 'rgba(8, 15, 30, 0.56)');
      grad.addColorStop(0.55, 'rgba(8, 15, 30, 0.2)');
      grad.addColorStop(1, 'rgba(8, 15, 30, 0)');
      aoCtx.fillStyle = grad;
      aoCtx.fillRect(0, 0, 64, 64);
      playerShadowTex = new THREE.CanvasTexture(aoCanvas);
      playerShadowGeo = new THREE.PlaneGeometry(1.8, 1.8);
      playerShadowMat = new THREE.MeshBasicMaterial({
        map: playerShadowTex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      playerShadow = new THREE.Mesh(playerShadowGeo, playerShadowMat);
      playerShadow.rotation.x = -Math.PI / 2;
      scene.add(playerShadow);
    }
  }

  // Soft boundary derived from SKY_ISLANDS layout
  let maxIslandExtent = 80;
  if (Array.isArray(SKY_ISLANDS)) {
    for (const isl of SKY_ISLANDS) {
      const dist = Math.hypot(isl.x || 0, isl.z || 0) + (isl.radius || 16);
      if (dist > maxIslandExtent) maxIslandExtent = dist;
    }
  }
  const WORLD_PLAY_RADIUS = Math.max(125, maxIslandExtent + 45);

  // Physics state
  const position = findSpawnPosition();
  const velocity = new THREE.Vector3(0, 0, 0);
  let heading = 0; // radians, 0 = +Z
  let grounded = true;
  let isGliding = false;
  let glideToggled = false;
  let wingDeploy = 0;
  let boostAmount = 0;
  let runCycle = 0;
  let currentBank = 0;
  let currentPitchTilt = 0;

  // Camera state
  let cameraMode = 'follow'; // 'follow' | 'orbit'
  let cameraYaw = Math.PI; // looking from behind (+Z facing, camera at -Z)
  let cameraPitch = 0.34;
  let orbitDistance = 26;
  let followDistance = 13.5;
  let timeSinceManualLook = 10;
  let customFocusTarget = null;
  const currentLookTarget = position.clone().add(new THREE.Vector3(0, 1.6, 0));
  const desiredCamPos = new THREE.Vector3();
  const desiredLookTarget = new THREE.Vector3();

  // Initialize camera smoothly behind spawn
  camera.position.set(
    position.x - Math.sin(cameraYaw) * followDistance,
    position.y + 6.5,
    position.z - Math.cos(cameraYaw) * followDistance
  );
  camera.lookAt(currentLookTarget);

  // Input state
  const keys = new Set();
  let prevSpaceHeld = false;
  let prevVirtualJump = false;
  let pendingJumpPress = false;
  const virtualInput = {
    moveX: 0,
    moveY: 0,
    jump: false,
    boost: false,
    descend: false,
  };

  // Pointer / Touch drag & pinch state
  let isPointerDragging = false;
  let activePointerId = null;
  let dragLastX = 0;
  let dragLastY = 0;
  let dragTotalDist = 0;

  let touchMode = 'none'; // 'none' | 'drag' | 'pinch'
  let touchLastX = 0;
  let touchLastY = 0;
  let touchTotalDist = 0;
  let pinchStartDist = 0;
  let pinchStartOrbitDist = orbitDistance;

  // Constants
  const WALK_SPEED = 11.5;
  const BOOST_WALK_SPEED = 18.0;
  const GLIDE_SPEED = 16.0;
  const BOOST_GLIDE_SPEED = 23.0;
  const JUMP_VELOCITY = 14.5;
  const GRAVITY = 26.0;
  const GLIDE_GRAVITY = 2.0;
  const GLIDE_MAX_FALL = -0.55;
  const GLIDE_CLIMB_SPEED = 8.2;
  const GLIDE_DESCEND_SPEED = -8.0;
  const GLIDE_BOOST_CLIMB = 1.6;
  const MAX_FLIGHT_ALTITUDE = 68;
  const BASE_FOV = camera.fov || 58;

  function setCameraMode(mode) {
    const next = mode === 'orbit' ? 'orbit' : 'follow';
    if (next === 'follow') {
      customFocusTarget = null;
      timeSinceManualLook = 10;
    }
    if (cameraMode !== next) {
      cameraMode = next;
      if (cameraMode === 'orbit') {
        orbitDistance = clamp(orbitDistance, 14, 90);
        cameraPitch = clamp(cameraPitch, 0.18, 1.25);
      } else {
        cameraPitch = clamp(cameraPitch, 0.12, 0.95);
      }
      if (onCameraModeChange) onCameraModeChange(cameraMode);
    }
    return cameraMode;
  }

  function toggleCameraMode() {
    return setCameraMode(cameraMode === 'follow' ? 'orbit' : 'follow');
  }

  function focusOnPosition(vec3) {
    if (!vec3) return;
    customFocusTarget = new THREE.Vector3(vec3.x || 0, (vec3.y || 0) + 1.5, vec3.z || 0);
    setCameraMode('orbit');
    orbitDistance = 20;
    cameraPitch = 0.36;
    timeSinceManualLook = 0;
  }

  function setVirtualInput(input = {}) {
    if (typeof input.moveX === 'number' && Number.isFinite(input.moveX)) {
      virtualInput.moveX = clamp(input.moveX, -1, 1);
    }
    if (typeof input.moveY === 'number' && Number.isFinite(input.moveY)) {
      virtualInput.moveY = clamp(input.moveY, -1, 1);
    }
    if (typeof input.jump === 'boolean') {
      if (input.jump && !virtualInput.jump) {
        pendingJumpPress = true;
      }
      virtualInput.jump = input.jump;
    }
    if (typeof input.boost === 'boolean') {
      virtualInput.boost = input.boost;
    }
    if (typeof input.descend === 'boolean') {
      virtualInput.descend = input.descend;
    }
  }

  // --- Keyboard Listeners ---
  function onKeyDown(e) {
    if (isEditableElement(e.target)) return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) pendingJumpPress = true;
    }

    if (handleCameraHotkey && e.code === 'KeyC' && !e.repeat) {
      toggleCameraMode();
      return;
    }

    keys.add(e.code);
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onWindowBlur() {
    keys.clear();
    isPointerDragging = false;
    activePointerId = null;
    touchMode = 'none';
  }

  // --- Mouse Drag & Wheel on Canvas ---
  function onMouseDown(e) {
    if (e.target !== domElement) return;
    if (e.button !== 0 && e.button !== 2) return;
    isPointerDragging = true;
    activePointerId = 'mouse';
    dragLastX = e.clientX;
    dragLastY = e.clientY;
    dragTotalDist = 0;
  }

  function onMouseMove(e) {
    if (!isPointerDragging || activePointerId !== 'mouse') return;
    const dx = e.clientX - dragLastX;
    const dy = e.clientY - dragLastY;
    dragLastX = e.clientX;
    dragLastY = e.clientY;
    dragTotalDist += Math.hypot(dx, dy);

    if (dragTotalDist > 5) {
      cameraYaw -= dx * 0.0065;
      cameraPitch = clamp(cameraPitch + dy * 0.0055, 0.08, 1.32);
      timeSinceManualLook = 0;
    }
  }

  function onMouseUp() {
    if (activePointerId === 'mouse') {
      isPointerDragging = false;
      activePointerId = null;
    }
  }

  function onWheel(e) {
    if (e.target !== domElement) return;
    e.preventDefault();
    const delta = clamp(e.deltaY, -120, 120) * 0.04;
    if (cameraMode === 'orbit') {
      orbitDistance = clamp(orbitDistance + delta, 10, 95);
    } else {
      followDistance = clamp(followDistance + delta * 0.45, 8, 26);
    }
  }

  // --- Mobile Touch Drag & Pinch on Canvas ---
  function getTouchPairDistance(t1, t2) {
    return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  }

  function onTouchStart(e) {
    if (e.target !== domElement) return;
    const touches = e.targetTouches || e.touches;

    if (touches.length === 1) {
      touchMode = 'drag';
      touchLastX = touches[0].clientX;
      touchLastY = touches[0].clientY;
      touchTotalDist = 0;
    } else if (touches.length >= 2) {
      touchMode = 'pinch';
      pinchStartDist = getTouchPairDistance(touches[0], touches[1]);
      pinchStartOrbitDist = cameraMode === 'orbit' ? orbitDistance : followDistance;
    }
  }

  function onTouchMove(e) {
    if (touchMode === 'none') return;
    const touches = e.targetTouches || e.touches;

    if (touchMode === 'pinch' && touches.length >= 2) {
      e.preventDefault();
      const dist = getTouchPairDistance(touches[0], touches[1]);
      if (pinchStartDist > 10) {
        const scale = pinchStartDist / Math.max(10, dist);
        if (cameraMode === 'orbit') {
          orbitDistance = clamp(pinchStartOrbitDist * scale, 10, 95);
        } else {
          followDistance = clamp(pinchStartOrbitDist * scale, 8, 26);
        }
      }
      return;
    }

    if (touchMode === 'drag' && touches.length === 1) {
      const t = touches[0];
      const dx = t.clientX - touchLastX;
      const dy = t.clientY - touchLastY;
      touchLastX = t.clientX;
      touchLastY = t.clientY;
      touchTotalDist += Math.hypot(dx, dy);

      // Only consume as camera rotation after small threshold so quick taps still select friend avatars
      if (touchTotalDist > 7) {
        e.preventDefault();
        cameraYaw -= dx * 0.0075;
        cameraPitch = clamp(cameraPitch + dy * 0.006, 0.08, 1.32);
        timeSinceManualLook = 0;
      }
    }
  }

  function onTouchEnd(e) {
    const touches = e.targetTouches || e.touches;
    if (touches.length === 0) {
      touchMode = 'none';
    } else if (touches.length === 1) {
      touchMode = 'drag';
      touchLastX = touches[0].clientX;
      touchLastY = touches[0].clientY;
      touchTotalDist = 10; // avoid jumping on pinch-to-drag release
    }
  }

  // Bind listeners
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);

  if (domElement) {
    domElement.addEventListener('mousedown', onMouseDown);
    domElement.addEventListener('wheel', onWheel, { passive: false });
    domElement.addEventListener('touchstart', onTouchStart, { passive: true });
    domElement.addEventListener('touchmove', onTouchMove, { passive: false });
    domElement.addEventListener('touchend', onTouchEnd, { passive: true });
    domElement.addEventListener('touchcancel', onTouchEnd, { passive: true });
  }

  /**
   * Main per-frame physics, avatar animation, and camera update.
   */
  function update(rawDt) {
    const dt = clamp(Number.isFinite(rawDt) ? rawDt : 0.016, 0.001, 0.05);
    timeSinceManualLook += dt;

    // 1. Gather combined desktop + virtual inputs
    let kbX = 0;
    let kbY = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) kbY += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) kbY -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) kbX += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) kbX -= 1;

    const moveX = clamp(kbX + virtualInput.moveX, -1, 1);
    const moveY = clamp(kbY + virtualInput.moveY, -1, 1);
    const moveMag = Math.min(1, Math.hypot(moveX, moveY));

    const spaceHeld = keys.has('Space');
    const spaceJustPressed = spaceHeld && !prevSpaceHeld;
    prevSpaceHeld = spaceHeld;

    const vJumpHeld = virtualInput.jump;
    const vJumpJustPressed = vJumpHeld && !prevVirtualJump;
    prevVirtualJump = vJumpHeld;

    const jumpHeld = spaceHeld || vJumpHeld;
    const jumpJustPressed = spaceJustPressed || vJumpJustPressed || pendingJumpPress;
    pendingJumpPress = false;
    const boostHeld = keys.has('ShiftLeft') || keys.has('ShiftRight') || virtualInput.boost;
    const descendHeld = keys.has('KeyE') || keys.has('ControlLeft') || virtualInput.descend;

    // If player actively moves while focused on a friend, return orbit focus to player
    if (customFocusTarget && (moveMag > 0.15 || jumpJustPressed)) {
      customFocusTarget = null;
    }

    // 2. Jump & Glider state transitions (1-tap instant takeoff & stable hover-glide)
    if (grounded) {
      isGliding = false;
      glideToggled = false;
      if (jumpJustPressed) {
        velocity.y = JUMP_VELOCITY;
        grounded = false;
        // Immediately deploy glider on takeoff so a single tap always flies smoothly
        glideToggled = true;
        isGliding = true;
      }
    } else {
      if (!isGliding && (jumpJustPressed || jumpHeld)) {
        glideToggled = true;
        isGliding = true;
      }
    }

    // 3. Camera-relative horizontal movement
    // Camera forward projected onto XZ plane
    const camForwardX = Math.sin(cameraYaw);
    const camForwardZ = Math.cos(cameraYaw);
    // Screen-right in XZ plane (since camera looks along (sin(yaw), cos(yaw)))
    const camRightX = -Math.cos(cameraYaw);
    const camRightZ = Math.sin(cameraYaw);

    let desiredDirX = camForwardX * moveY + camRightX * moveX;
    let desiredDirZ = camForwardZ * moveY + camRightZ * moveX;
    const dirLen = Math.hypot(desiredDirX, desiredDirZ);

    let turnInput = 0;
    if (dirLen > 0.01) {
      desiredDirX /= dirLen;
      desiredDirZ /= dirLen;
      const targetHeading = Math.atan2(desiredDirX, desiredDirZ);
      let angleDiff = ((targetHeading - heading + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      turnInput = clamp(angleDiff, -1, 1);

      const turnRate = isGliding ? 8.5 : 10.5;
      heading = lerpAngle(heading, targetHeading, 1 - Math.exp(-turnRate * dt));
    }

    const activeBoost = boostHeld && (moveMag > 0.05 || isGliding);
    boostAmount = lerp(boostAmount, activeBoost ? 1 : 0, 1 - Math.exp(-8 * dt));

    if (isGliding) {
      // Direct camera-relative arcade hover-glide:
      // Push stick in any direction to fly directly there; release stick to brake & hover accurately!
      const maxSpeed = boostHeld ? BOOST_GLIDE_SPEED : GLIDE_SPEED;
      let targetVx = 0;
      let targetVz = 0;
      if (dirLen > 0.01) {
        const speed = maxSpeed * Math.max(0.25, moveMag);
        targetVx = desiredDirX * speed;
        targetVz = desiredDirZ * speed;
      } else if (boostHeld) {
        targetVx = Math.sin(heading) * maxSpeed;
        targetVz = Math.cos(heading) * maxSpeed;
      }

      const glideAccel = dirLen > 0.01 || boostHeld ? 6.5 : 5.2;
      velocity.x = lerp(velocity.x, targetVx, 1 - Math.exp(-glideAccel * dt));
      velocity.z = lerp(velocity.z, targetVz, 1 - Math.exp(-glideAccel * dt));

      if (descendHeld) {
        // Smooth controlled descent to land accurately on any island
        velocity.y = lerp(velocity.y, GLIDE_DESCEND_SPEED, 1 - Math.exp(-6.5 * dt));
      } else if (jumpHeld && position.y < MAX_FLIGHT_ALTITUDE) {
        // Hold Climb to rise smoothly up to floating sky islands
        velocity.y = lerp(velocity.y, GLIDE_CLIMB_SPEED, 1 - Math.exp(-5.5 * dt));
      } else if (boostHeld && position.y < MAX_FLIGHT_ALTITUDE) {
        // Boost gives fast forward flight + slight lift
        velocity.y = lerp(velocity.y, GLIDE_BOOST_CLIMB, 1 - Math.exp(-3.5 * dt));
      } else {
        // Ultra-gentle float when hands are off so player never panics or plunges
        velocity.y -= GLIDE_GRAVITY * dt;
        if (velocity.y < GLIDE_MAX_FALL) {
          velocity.y = lerp(velocity.y, GLIDE_MAX_FALL, 1 - Math.exp(-6 * dt));
        }
      }
    } else {
      const topSpeed = boostHeld ? BOOST_WALK_SPEED : WALK_SPEED;
      const targetVx = dirLen > 0.01 ? desiredDirX * topSpeed * moveMag : 0;
      const targetVz = dirLen > 0.01 ? desiredDirZ * topSpeed * moveMag : 0;
      const accel = grounded ? 12.0 : 4.5;

      velocity.x = lerp(velocity.x, targetVx, 1 - Math.exp(-accel * dt));
      velocity.z = lerp(velocity.z, targetVz, 1 - Math.exp(-accel * dt));

      if (!grounded) {
        velocity.y -= GRAVITY * dt;
      }
    }

    // 4. Integrate position
    position.x += velocity.x * dt;
    position.y += velocity.y * dt;
    position.z += velocity.z * dt;

    // Soft archipelago play boundary
    const radialDist = Math.hypot(position.x, position.z);
    if (radialDist > WORLD_PLAY_RADIUS) {
      const scale = WORLD_PLAY_RADIUS / radialDist;
      position.x *= scale;
      position.z *= scale;
    }

    // 5. Terrain & Sky Island Surface Landing + Water Buoyancy
    const surfaceY = getSurfaceHeight(position.x, position.z, position.y + 0.55);

    if (grounded) {
      if (surfaceY > WATER_LEVEL + 0.05 && position.y - surfaceY <= 0.9) {
        position.y = surfaceY;
        velocity.y = 0;
      } else {
        grounded = false;
      }
    } else {
      if (velocity.y <= 0 && surfaceY > WATER_LEVEL + 0.05 && position.y <= surfaceY + 0.12) {
        position.y = surfaceY;
        velocity.y = 0;
        grounded = true;
        isGliding = false;
        glideToggled = false;
      }
    }

    // Water buoyancy / bounce so player never falls forever
    if (position.y <= WATER_LEVEL + 0.15) {
      position.y = WATER_LEVEL + 0.15;
      velocity.y = Math.max(velocity.y, 12.0);
      grounded = false;
    }

    // 6. Update Avatar Transform & Glider Wing Animation
    const horizSpeed = Math.hypot(velocity.x, velocity.z);
    avatar.root.position.copy(position);
    avatar.root.rotation.y = heading;

    if (playerShadow && playerShadowMat) {
      const showShadow = avatar.root.visible && surfaceY > WATER_LEVEL + 0.05;
      playerShadow.visible = showShadow;
      if (showShadow) {
        const heightAbove = Math.max(0, position.y - surfaceY);
        const fade = clamp(1 - heightAbove / 14, 0, 1);
        const shadowScale = lerp(0.55, 1.0, fade);
        playerShadow.position.set(position.x, surfaceY + 0.04, position.z);
        playerShadow.scale.set(shadowScale, shadowScale, 1);
        playerShadowMat.opacity = 0.46 * fade;
      }
    }

    wingDeploy = lerp(wingDeploy, isGliding ? 1 : 0, 1 - Math.exp(-10 * dt));

    // Folded vs Deployed wings
    const wingScaleX = lerp(0.18, 1.0, wingDeploy);
    const wingScaleZ = lerp(0.28, 1.0, wingDeploy);
    const wingFoldY = lerp(1.18, 0.0, wingDeploy);
    const wingDihedral = lerp(-0.35, 0.08, wingDeploy);

    avatar.leftWing.pivot.scale.set(wingScaleX, 1, wingScaleZ);
    avatar.rightWing.pivot.scale.set(wingScaleX, 1, wingScaleZ);
    avatar.leftWing.pivot.rotation.set(0, wingFoldY, -wingDihedral);
    avatar.rightWing.pivot.rotation.set(0, -wingFoldY, wingDihedral);

    // Boost wingtip trails
    const trailOpacity = isGliding ? boostAmount * 0.65 : 0;
    avatar.leftWing.trailMat.opacity = trailOpacity;
    avatar.rightWing.trailMat.opacity = trailOpacity;
    const trailStretch = 0.8 + boostAmount * 0.8;
    avatar.leftWing.trail.scale.set(1, trailStretch, 1);
    avatar.rightWing.trail.scale.set(1, trailStretch, 1);

    // Body banking & pitch tilt
    const targetBank = isGliding ? -turnInput * 0.45 : -turnInput * 0.12;
    const targetPitch = isGliding ? 0.24 - clamp(velocity.y * 0.03, -0.15, 0.2) : 0;
    currentBank = lerp(currentBank, targetBank, 1 - Math.exp(-8 * dt));
    currentPitchTilt = lerp(currentPitchTilt, targetPitch, 1 - Math.exp(-8 * dt));
    avatar.visual.rotation.z = currentBank;
    avatar.visual.rotation.x = currentPitchTilt;

    // Leg & scarf animation
    if (grounded && horizSpeed > 0.4) {
      runCycle += dt * horizSpeed * 0.95;
      avatar.leftLeg.rotation.x = Math.sin(runCycle) * 0.55;
      avatar.rightLeg.rotation.x = -Math.sin(runCycle) * 0.55;
      avatar.visual.position.y = Math.abs(Math.sin(runCycle)) * 0.08;
    } else if (isGliding) {
      avatar.leftLeg.rotation.x = lerp(avatar.leftLeg.rotation.x, -0.45, 1 - Math.exp(-8 * dt));
      avatar.rightLeg.rotation.x = lerp(avatar.rightLeg.rotation.x, -0.35, 1 - Math.exp(-8 * dt));
      avatar.visual.position.y = Math.sin(performance.now() * 0.004) * 0.06;
    } else {
      avatar.leftLeg.rotation.x = lerp(avatar.leftLeg.rotation.x, 0, 1 - Math.exp(-10 * dt));
      avatar.rightLeg.rotation.x = lerp(avatar.rightLeg.rotation.x, 0, 1 - Math.exp(-10 * dt));
      avatar.visual.position.y = lerp(avatar.visual.position.y, 0, 1 - Math.exp(-10 * dt));
    }

    avatar.scarfTail.rotation.x = -0.25 - clamp(horizSpeed * 0.04, 0, 0.75);

    // 7. Camera Update
    if (cameraMode === 'follow') {
      // Only gently align camera behind player when pushing forward (never spiral when steering left/right!)
      if (timeSinceManualLook > 1.4 && horizSpeed > 2.5 && moveY > 0.35) {
        cameraYaw = lerpAngle(cameraYaw, heading, 1 - Math.exp(-1.2 * dt));
      }

      const activeDist = followDistance + (isGliding ? 2.8 : 0) + boostAmount * 1.6;
      const horizDist = Math.cos(cameraPitch) * activeDist;
      const vertDist = Math.sin(cameraPitch) * activeDist + 2.2;

      desiredLookTarget.set(position.x, position.y + 1.8, position.z);
      desiredCamPos.set(
        position.x - Math.sin(cameraYaw) * horizDist,
        position.y + vertDist,
        position.z - Math.cos(cameraYaw) * horizDist
      );

      // Terrain-conforming clearance so chase camera never clips underground or underwater
      const camGround = Math.max(getTerrainHeight(desiredCamPos.x, desiredCamPos.z), WATER_LEVEL);
      if (desiredCamPos.y < camGround + 2.3) {
        desiredCamPos.y = camGround + 2.3;
      }

      const camSmooth = 1 - Math.exp(-7.5 * dt);
      camera.position.lerp(desiredCamPos, camSmooth);
      currentLookTarget.lerp(desiredLookTarget, 1 - Math.exp(-11 * dt));
      camera.lookAt(currentLookTarget);
    } else {
      // Orbit mode: 360-degree orbit around player or focused friend avatar
      if (customFocusTarget) {
        desiredLookTarget.copy(customFocusTarget);
      } else {
        desiredLookTarget.set(position.x, position.y + 1.8, position.z);
      }

      const horizDist = Math.cos(cameraPitch) * orbitDistance;
      const vertDist = Math.sin(cameraPitch) * orbitDistance;

      desiredCamPos.set(
        desiredLookTarget.x - Math.sin(cameraYaw) * horizDist,
        desiredLookTarget.y + vertDist,
        desiredLookTarget.z - Math.cos(cameraYaw) * horizDist
      );

      const camGround = Math.max(getTerrainHeight(desiredCamPos.x, desiredCamPos.z), WATER_LEVEL);
      if (desiredCamPos.y < camGround + 2.5) {
        desiredCamPos.y = camGround + 2.5;
      }

      const camSmooth = 1 - Math.exp(-8.5 * dt);
      camera.position.lerp(desiredCamPos, camSmooth);
      currentLookTarget.lerp(desiredLookTarget, 1 - Math.exp(-8.5 * dt));
      camera.lookAt(currentLookTarget);
    }

    // Subtle speed-boost FOV feel
    const targetFov = BASE_FOV + (isGliding ? 3.5 : 0) + boostAmount * 6.5;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-6 * dt));
      camera.updateProjectionMatrix();
    }

    return {
      position: position.clone(),
      isGliding,
      grounded,
      altitude: Math.max(0, Math.round(position.y - WATER_LEVEL)),
      cameraMode,
      speed: horizSpeed,
    };
  }

  function setBodyVisible(visible) {
    if (avatar.bodyGroup) {
      avatar.bodyGroup.visible = Boolean(visible);
    }
  }

  function dispose() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onWindowBlur);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);

    if (domElement) {
      domElement.removeEventListener('mousedown', onMouseDown);
      domElement.removeEventListener('wheel', onWheel);
      domElement.removeEventListener('touchstart', onTouchStart);
      domElement.removeEventListener('touchmove', onTouchMove);
      domElement.removeEventListener('touchend', onTouchEnd);
      domElement.removeEventListener('touchcancel', onTouchEnd);
    }

    scene.remove(avatar.root);
    if (playerShadow) {
      scene.remove(playerShadow);
      playerShadowGeo?.dispose();
      playerShadowMat?.dispose();
      playerShadowTex?.dispose();
    }
  }

  return {
    update,
    toggleCameraMode,
    setCameraMode,
    setBodyVisible,
    focusOnPosition,
    setVirtualInput,
    getPosition: () => position.clone(),
    mesh: avatar.root,
    dispose,
  };
}
