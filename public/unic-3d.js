import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * UNIC Real-Time 3D Engine & Procedural Sculptures
 * - Single shared WebGLRenderer blitting to visible 2D slot canvases (zero multi-context crashes,
 *   zero backdrop-filter-over-WebGL stalls in mobile WebViews).
 * - Software-WebGL guard (SwiftShader/llvmpipe/WARP) with fenceSync afterDraw pacing.
 * - Theme-reactive PBR glass, satin metal, and studio IBL materials synced to active palette.
 * - Smooth damped spring kinematics on pointer hover, drag, and tap impulse.
 */

const BASE_PIXEL_RATIO_CAP = 1.75;
const MAX_CANVAS_DIM = 420;
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

const MODEL_FACTORIES = Object.create(null);
const MATERIAL_PRESET_HOOKS = [];

function detectSoftwareGl() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return { supported: false, software: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    const software = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, software };
  } catch (e) {
    return { supported: false, software: true };
  }
}

function readThemePalette() {
  const root = document.documentElement;
  const styles = window.getComputedStyle(root);
  const parseRgb = (name, fallback) => {
    const raw = (styles.getPropertyValue(name) || '').trim();
    if (!raw) return fallback;
    const parts = raw.split(',').map((v) => Number(v.trim()));
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return fallback;
    return (parts[0] << 16) | (parts[1] << 8) | parts[2];
  };
  const appearance = root.getAttribute('data-effective-appearance') === 'light' ? 'light' : 'dark';
  return {
    appearance,
    design: root.getAttribute('data-design') === 'classic' ? 'classic' : 'v2',
    palette: root.getAttribute('data-palette') || 'bteu',
    accent: parseRgb('--theme-accent-rgb', 0x3d7ee6),
    accentStrong: parseRgb('--theme-accent-strong-rgb', 0x8bb9ff),
    deep: parseRgb('--theme-deep-rgb', 0x0e3080),
    gold: parseRgb('--theme-gold-rgb', 0xf2c24f),
    teal: parseRgb('--theme-teal-rgb', 0x57d6bd),
    text: parseRgb('--theme-text-rgb', 0xf1f5ff),
  };
}

/**
 * Generates a smooth, thick beveled ribbon BufferGeometry along a 3D CatmullRomCurve3.
 */
function createSculptedRibbonGeometry(curve, tubularSegments, width, thickness, twistTurns) {
  const segs = tubularSegments || 72;
  const w = width || 0.24;
  const th = thickness || 0.055;
  const twist = twistTurns || 0;
  const profilePts = 14;

  const frames = curve.computeFrenetFrames(segs, false);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    const pt = curve.getPointAt(u);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const angleTwist = twist * u * Math.PI * 2;
    const cosT = Math.cos(angleTwist);
    const sinT = Math.sin(angleTwist);

    // Taper smoothly near ends when not closed
    const taper = curve.closed ? 1 : (0.55 + 0.45 * Math.sin(u * Math.PI));

    for (let j = 0; j <= profilePts; j += 1) {
      const v = (j / profilePts) * Math.PI * 2;
      // Squircle-like ribbon cross section: wide & gently rounded edges
      const cx = Math.cos(v);
      const cy = Math.sin(v);
      const sx = Math.sign(cx) * Math.pow(Math.abs(cx), 0.7) * (w * 0.5) * taper;
      const sy = Math.sign(cy) * Math.pow(Math.abs(cy), 0.7) * (th * 0.5) * taper;

      const rx = sx * cosT - sy * sinT;
      const ry = sx * sinT + sy * cosT;

      positions.push(
        pt.x + N.x * rx + B.x * ry,
        pt.y + N.y * rx + B.y * ry,
        pt.z + N.z * rx + B.z * ry
      );
      uvs.push(u, j / profilePts);
    }
  }

  const stride = profilePts + 1;
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < profilePts; j += 1) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createMaterialSet(theme, isSoftwareGl) {
  const isLight = theme.appearance === 'light';
  const useTransmission = !isSoftwareGl;

  const primaryGlass = new THREE.MeshPhysicalMaterial({
    color: theme.accent,
    emissive: theme.deep,
    emissiveIntensity: isLight ? 0.14 : 0.28,
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    ior: 1.54,
    reflectivity: 0.9,
    transmission: useTransmission ? 0.42 : 0,
    thickness: 0.85,
    attenuationColor: new THREE.Color(theme.accentStrong),
    attenuationDistance: 1.4,
    transparent: true,
    opacity: useTransmission ? 0.96 : 0.82,
  });

  const crystalGlass = new THREE.MeshPhysicalMaterial({
    color: theme.accentStrong,
    emissive: theme.accent,
    emissiveIntensity: isLight ? 0.12 : 0.22,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.72,
    iridescence: isSoftwareGl ? 0 : 0.45,
    iridescenceIOR: 1.35,
    transmission: useTransmission ? 0.74 : 0,
    thickness: 1.1,
    attenuationColor: new THREE.Color(theme.teal),
    attenuationDistance: 1.2,
    transparent: true,
    opacity: useTransmission ? 0.94 : 0.68,
  });

  const satinMetal = new THREE.MeshPhysicalMaterial({
    color: isLight ? 0xdbe6f8 : 0xdfe9ff,
    emissive: theme.deep,
    emissiveIntensity: 0.12,
    roughness: 0.24,
    metalness: 0.88,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
  });

  const goldAccent = new THREE.MeshPhysicalMaterial({
    color: theme.gold,
    emissive: theme.gold,
    emissiveIntensity: isLight ? 0.12 : 0.26,
    roughness: 0.18,
    metalness: 0.86,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
  });

  const tealGlow = new THREE.MeshPhysicalMaterial({
    color: theme.teal,
    emissive: theme.teal,
    emissiveIntensity: isLight ? 0.22 : 0.48,
    roughness: 0.16,
    metalness: 0.2,
    clearcoat: 0.9,
  });

  const set = { primaryGlass, crystalGlass, satinMetal, goldAccent, tealGlow };
  for (let i = 0; i < MATERIAL_PRESET_HOOKS.length; i += 1) {
    try { MATERIAL_PRESET_HOOKS[i](set, theme, isSoftwareGl); } catch (e) {}
  }
  return set;
}

function updateMaterialSet(set, theme) {
  const isLight = theme.appearance === 'light';
  set.primaryGlass.color.setHex(theme.accent);
  set.primaryGlass.emissive.setHex(theme.deep);
  set.primaryGlass.emissiveIntensity = isLight ? 0.14 : 0.28;
  set.primaryGlass.attenuationColor.setHex(theme.accentStrong);

  set.crystalGlass.color.setHex(theme.accentStrong);
  set.crystalGlass.emissive.setHex(theme.accent);
  set.crystalGlass.emissiveIntensity = isLight ? 0.12 : 0.22;
  set.crystalGlass.attenuationColor.setHex(theme.teal);

  set.satinMetal.color.setHex(isLight ? 0xdbe6f8 : 0xdfe9ff);
  set.satinMetal.emissive.setHex(theme.deep);

  set.goldAccent.color.setHex(theme.gold);
  set.goldAccent.emissive.setHex(theme.gold);
  set.goldAccent.emissiveIntensity = isLight ? 0.12 : 0.26;

  set.tealGlow.color.setHex(theme.teal);
  set.tealGlow.emissive.setHex(theme.teal);
  set.tealGlow.emissiveIntensity = isLight ? 0.22 : 0.48;
}

// ── Procedural Multi-Part 3D Models (3-8 sub-meshes each) ──────────────────

function buildRibbonModel(mats) {
  const root = new THREE.Group();
  const loopPts = [
    new THREE.Vector3(-0.46, 0.56, 0.10),
    new THREE.Vector3(-0.48, 0.04, -0.08),
    new THREE.Vector3(-0.24, -0.48, 0.12),
    new THREE.Vector3(0.08, -0.58, 0.24),
    new THREE.Vector3(0.38, -0.32, 0.04),
    new THREE.Vector3(0.32, 0.06, -0.20),
    new THREE.Vector3(-0.04, 0.14, -0.14),
    new THREE.Vector3(0.08, 0.46, 0.16),
    new THREE.Vector3(0.46, 0.54, 0.08),
  ];
  const curve = new THREE.CatmullRomCurve3(loopPts, false, 'catmullrom', 0.55);

  const ribbonGeo = createSculptedRibbonGeometry(curve, 84, 0.27, 0.072, 0.38);
  const ribbonMesh = new THREE.Mesh(ribbonGeo, mats.primaryGlass);
  root.add(ribbonMesh);

  const spineGeo = new THREE.TubeGeometry(curve, 72, 0.024, 10, false);
  const spineMesh = new THREE.Mesh(spineGeo, mats.satinMetal);
  spineMesh.position.z = 0.025;
  root.add(spineMesh);

  const haloGeo = new THREE.TorusGeometry(0.64, 0.018, 12, 64);
  const haloMesh = new THREE.Mesh(haloGeo, mats.crystalGlass);
  haloMesh.rotation.set(Math.PI * 0.36, -Math.PI * 0.16, 0.2);
  root.add(haloMesh);

  const coreOrb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 24), mats.crystalGlass);
  coreOrb.position.set(0.02, -0.14, 0.02);
  root.add(coreOrb);

  const tracerOrb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 16), mats.tealGlow);
  root.add(tracerOrb);

  root.userData.update = (t, dt, anim) => {
    const pulse = 1 + anim.impulse * 0.08;
    root.scale.setScalar(pulse);
    root.rotation.y = Math.sin(t * 0.75) * 0.34 + anim.spin + anim.tiltX * 0.45;
    root.rotation.x = Math.cos(t * 0.6) * 0.14 + anim.tiltY * 0.35;
    root.position.y = Math.sin(t * 1.15) * 0.05;

    haloMesh.rotation.z = t * 0.35 + anim.spin * 0.6;
    coreOrb.position.y = -0.14 + Math.sin(t * 1.5) * 0.04;

    const u = (t * 0.16 + anim.spin * 0.08) % 1;
    curve.getPointAt(u < 0 ? u + 1 : u, _vec3A);
    tracerOrb.position.copy(_vec3A);
  };
  return root;
}

function buildOrbitModel(mats) {
  const root = new THREE.Group();

  const innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.20, 1), mats.tealGlow);
  root.add(innerCore);

  const glassSphere = new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 32), mats.crystalGlass);
  root.add(glassSphere);

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.042, 18, 72), mats.primaryGlass);
  outerRing.rotation.set(Math.PI * 0.33, 0.24, 0);
  root.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.02, 14, 64), mats.satinMetal);
  innerRing.rotation.set(-Math.PI * 0.28, -0.35, 0.4);
  root.add(innerRing);

  const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.014, 12, 64), mats.goldAccent);
  goldRing.rotation.set(Math.PI * 0.44, -0.18, 0.2);
  root.add(goldRing);

  const satA = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 18), mats.tealGlow);
  const satB = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 16), mats.goldAccent);
  root.add(satA, satB);

  root.userData.update = (t, dt, anim) => {
    root.position.y = Math.sin(t * 1.1) * 0.05;
    root.rotation.y = anim.spin + anim.tiltX * 0.5 + Math.sin(t * 0.5) * 0.22;
    root.rotation.x = anim.tiltY * 0.4 + Math.cos(t * 0.45) * 0.1;

    innerCore.rotation.y = t * 0.8;
    innerCore.rotation.x = t * 0.55;
    innerCore.scale.setScalar(1 + Math.sin(t * 2.2) * 0.07 + anim.impulse * 0.16);

    outerRing.rotation.z = t * 0.42;
    innerRing.rotation.z = -t * 0.68;
    goldRing.rotation.z = t * 0.28;

    const a1 = t * 1.35 + anim.spin;
    satA.position.set(Math.cos(a1) * 0.66, Math.sin(a1) * 0.38, Math.sin(a1) * 0.52);
    const a2 = -t * 0.95 + 1.4;
    satB.position.set(Math.cos(a2) * 0.52, -Math.sin(a2) * 0.34, Math.cos(a2) * 0.38);
  };
  return root;
}

function createRoundedTower(w, d, h, r) {
  const shape = new THREE.Shape();
  const hw = w * 0.5;
  const hd = d * 0.5;
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.028,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI * 0.5);
  return geo;
}

function buildCampusModel(mats) {
  const root = new THREE.Group();

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.78, 0.09, 36),
    mats.satinMetal
  );
  plinth.position.y = -0.46;
  root.add(plinth);

  const plinthRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.016, 12, 56),
    mats.crystalGlass
  );
  plinthRing.rotation.x = Math.PI * 0.5;
  plinthRing.position.y = -0.41;
  root.add(plinthRing);

  const specs = [
    { x: -0.26, z: 0.08, w: 0.28, d: 0.28, h: 0.62, mat: mats.primaryGlass },
    { x: 0.02, z: -0.10, w: 0.32, d: 0.30, h: 0.92, mat: mats.crystalGlass },
    { x: 0.30, z: 0.10, w: 0.26, d: 0.26, h: 0.52, mat: mats.primaryGlass },
    { x: -0.02, z: 0.24, w: 0.38, d: 0.20, h: 0.32, mat: mats.satinMetal },
  ];

  const towers = specs.map((s) => {
    const mesh = new THREE.Mesh(createRoundedTower(s.w, s.d, s.h, 0.055), s.mat);
    mesh.position.set(s.x, -0.41, s.z);
    mesh.userData.baseY = -0.41;
    root.add(mesh);
    return mesh;
  });

  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), mats.goldAccent);
  beacon.position.set(0.02, 0.74, -0.10);
  root.add(beacon);

  const skyArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.015, 12, 56, Math.PI * 1.25),
    mats.tealGlow
  );
  skyArc.rotation.set(Math.PI * 0.34, 0.25, -0.6);
  skyArc.position.y = 0.08;
  root.add(skyArc);

  root.userData.update = (t, dt, anim) => {
    root.rotation.y = -0.35 + Math.sin(t * 0.55) * 0.22 + anim.spin + anim.tiltX * 0.45;
    root.rotation.x = 0.16 + anim.tiltY * 0.28;
    root.position.y = Math.sin(t * 0.95) * 0.035;

    for (let i = 0; i < towers.length; i += 1) {
      towers[i].position.y = towers[i].userData.baseY + Math.sin(t * 1.4 + i * 0.9) * 0.018;
    }
    beacon.rotation.y = t * 1.2;
    beacon.position.y = 0.72 + Math.sin(t * 1.8) * 0.05 + anim.impulse * 0.08;
    skyArc.rotation.z = -0.6 + Math.sin(t * 0.7) * 0.25;
  };
  return root;
}

function buildCrystalModel(mats) {
  const root = new THREE.Group();

  const makeShard = (r, h, mat) => {
    const geo = new THREE.CylinderGeometry(0.02, r, h * 0.45, 6);
    const body = new THREE.CylinderGeometry(r, r * 0.78, h * 0.55, 6);
    const cap = new THREE.CylinderGeometry(r * 0.78, 0.02, h * 0.28, 6);
    const grp = new THREE.Group();
    const top = new THREE.Mesh(geo, mat);
    top.position.y = h * 0.5;
    const mid = new THREE.Mesh(body, mat);
    mid.position.y = 0;
    const bot = new THREE.Mesh(cap, mat);
    bot.position.y = -h * 0.41;
    grp.add(top, mid, bot);
    return grp;
  };

  const mainShard = makeShard(0.24, 0.98, mats.crystalGlass);
  mainShard.rotation.z = -0.08;
  root.add(mainShard);

  const sideA = makeShard(0.14, 0.58, mats.primaryGlass);
  sideA.position.set(-0.28, -0.14, 0.12);
  sideA.rotation.set(0.18, 0.4, 0.36);
  root.add(sideA);

  const sideB = makeShard(0.12, 0.50, mats.goldAccent);
  sideB.position.set(0.26, -0.18, -0.10);
  sideB.rotation.set(-0.14, -0.3, -0.38);
  root.add(sideB);

  const waistRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.016, 12, 60), mats.goldAccent);
  waistRing.rotation.set(Math.PI * 0.38, 0.25, 0.1);
  root.add(waistRing);

  const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), mats.tealGlow);
  root.add(spark);

  root.userData.update = (t, dt, anim) => {
    root.position.y = Math.sin(t * 1.05) * 0.05;
    root.rotation.y = t * 0.32 + anim.spin + anim.tiltX * 0.5;
    root.rotation.x = Math.sin(t * 0.7) * 0.12 + anim.tiltY * 0.35;

    waistRing.rotation.z = -t * 0.5;
    const a = t * 1.4;
    spark.position.set(Math.cos(a) * 0.56, Math.sin(a * 1.5) * 0.18, Math.sin(a) * 0.42);
    spark.rotation.y = t * 2.2;
  };
  return root;
}

function buildFlowModel(mats) {
  const root = new THREE.Group();

  const ptsA = [
    new THREE.Vector3(-0.62, -0.26, 0.18),
    new THREE.Vector3(-0.25, 0.32, -0.14),
    new THREE.Vector3(0.16, -0.22, -0.18),
    new THREE.Vector3(0.60, 0.28, 0.16),
  ];
  const ptsB = [
    new THREE.Vector3(-0.56, 0.22, -0.16),
    new THREE.Vector3(-0.14, -0.28, 0.18),
    new THREE.Vector3(0.28, 0.24, 0.14),
    new THREE.Vector3(0.60, -0.20, -0.16),
  ];

  const curveA = new THREE.CatmullRomCurve3(ptsA);
  const curveB = new THREE.CatmullRomCurve3(ptsB);

  const waveA = new THREE.Mesh(createSculptedRibbonGeometry(curveA, 72, 0.24, 0.052, 0.35), mats.primaryGlass);
  const waveB = new THREE.Mesh(createSculptedRibbonGeometry(curveB, 72, 0.18, 0.042, -0.35), mats.crystalGlass);
  root.add(waveA, waveB);

  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 28, 28), mats.satinMetal);
  pearl.position.set(0.02, 0.02, 0.02);
  root.add(pearl);

  const drops = [];
  for (let i = 0; i < 3; i += 1) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.042 - i * 0.006, 16, 16), i === 1 ? mats.goldAccent : mats.tealGlow);
    root.add(drop);
    drops.push(drop);
  }

  root.userData.update = (t, dt, anim) => {
    root.position.y = Math.sin(t * 1.0) * 0.045;
    root.rotation.y = Math.sin(t * 0.55) * 0.34 + anim.spin + anim.tiltX * 0.45;
    root.rotation.x = Math.cos(t * 0.45) * 0.16 + anim.tiltY * 0.35;

    waveA.rotation.z = Math.sin(t * 0.8) * 0.08;
    waveB.rotation.z = -Math.sin(t * 0.8) * 0.08;
    pearl.position.y = Math.sin(t * 1.6) * 0.06;

    for (let i = 0; i < drops.length; i += 1) {
      const a = t * (0.9 + i * 0.25) + i * 2.1;
      drops[i].position.set(Math.cos(a) * (0.38 + i * 0.1), Math.sin(a * 1.3) * 0.26, Math.sin(a) * 0.28);
    }
  };
  return root;
}

function buildWinterCrystalModel(mats) {
  const root = new THREE.Group();

  const armGeo = createRoundedTower(0.11, 0.08, 0.54, 0.03);
  for (let i = 0; i < 6; i += 1) {
    const arm = new THREE.Mesh(armGeo, i % 2 === 0 ? mats.crystalGlass : mats.primaryGlass);
    const angle = (i / 6) * Math.PI * 2;
    arm.rotation.z = angle;
    arm.position.set(-Math.sin(angle) * 0.04, Math.cos(angle) * 0.04, 0);
    root.add(arm);
  }

  const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.20, 0), mats.tealGlow);
  root.add(centerGem);

  const frostRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.015, 10, 56), mats.satinMetal);
  root.add(frostRing);

  root.userData.update = (t, dt, anim) => {
    root.position.y = Math.sin(t * 1.1) * 0.04;
    root.rotation.z = t * 0.24 + anim.spin * 0.5;
    root.rotation.y = Math.sin(t * 0.7) * 0.36 + anim.tiltX * 0.5;
    root.rotation.x = Math.cos(t * 0.55) * 0.16 + anim.tiltY * 0.35;
    centerGem.rotation.y = -t * 0.9;
    frostRing.rotation.x = Math.sin(t * 0.8) * 0.35;
  };
  return root;
}

function buildSignalModel(mats) {
  const root = new THREE.Group();

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 1), mats.crystalGlass);
  root.add(core);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 20), mats.goldAccent);
  root.add(beacon);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.028, 14, 56), mats.primaryGlass);
  ring1.rotation.set(Math.PI * 0.34, 0.28, 0);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.016, 12, 56), mats.tealGlow);
  ring2.rotation.set(-Math.PI * 0.38, -0.22, 0.3);
  root.add(ring1, ring2);

  const pulseNode = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 16), mats.tealGlow);
  root.add(pulseNode);

  root.userData.update = (t, dt, anim) => {
    root.position.y = Math.sin(t * 1.35) * 0.055;
    root.rotation.y = anim.spin + anim.tiltX * 0.5;
    root.rotation.x = anim.tiltY * 0.4;

    core.rotation.y = t * 0.85;
    core.rotation.z = Math.sin(t * 0.9) * 0.25;
    const s = 1 + Math.sin(t * 2.6) * 0.08 + anim.impulse * 0.18;
    beacon.scale.setScalar(s);

    ring1.rotation.z = t * 0.72;
    ring2.rotation.z = -t * 0.54;
    const a = t * 1.7 + anim.spin;
    pulseNode.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.28, Math.sin(a) * 0.58);
  };
  return root;
}

function registerBuiltins() {
  MODEL_FACTORIES.ribbon = buildRibbonModel;
  MODEL_FACTORIES.orbit = buildOrbitModel;
  MODEL_FACTORIES.campus = buildCampusModel;
  MODEL_FACTORIES.crystal = buildCrystalModel;
  MODEL_FACTORIES.flow = buildFlowModel;
  MODEL_FACTORIES['winter-crystal'] = buildWinterCrystalModel;
  MODEL_FACTORIES.signal = buildSignalModel;
  MODEL_FACTORIES.search = buildOrbitModel;
  MODEL_FACTORIES.chill = buildFlowModel;
  MODEL_FACTORIES.exams = buildCrystalModel;
  MODEL_FACTORIES.calls = buildOrbitModel;
}

registerBuiltins();

// ── Shared Single-WebGLRenderer Stage Controller ───────────────────────────

function createEngine() {
  const probe = detectSoftwareGl();
  if (!probe.supported) {
    return { supported: false, refreshSlots() {}, triggerImpulse() {}, updateTheme() {} };
  }

  const isSoftwareGl = probe.software;
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  camera.position.set(0, 0.04, 3.35);
  camera.lookAt(0, 0, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
  roomEnv.dispose();
  pmrem.dispose();

  const hemiLight = new THREE.HemisphereLight(0xd9e8ff, 0x071022, 0.95);
  const keyLight = new THREE.DirectionalLight(0xfff5e8, 2.25);
  keyLight.position.set(3.2, 4.2, 3.8);
  const rimLight = new THREE.DirectionalLight(0x8bb9ff, 1.9);
  rimLight.position.set(-3.4, 2.0, -2.4);
  const accentLight = new THREE.PointLight(0x57d6bd, 1.45, 9, 1.5);
  accentLight.position.set(2.4, -1.8, 2.6);
  scene.add(hemiLight, keyLight, rimLight, accentLight);

  let theme = readThemePalette();
  const mats = createMaterialSet(theme, isSoftwareGl);

  const slots = new Map();
  const models = new Map();
  const BUFFER_DIM = MAX_CANVAS_DIM;
  renderer.setPixelRatio(1);
  renderer.setSize(BUFFER_DIM, BUFFER_DIM, false);
  renderer.setScissorTest(true);

  let frameId = 0;
  let lastTime = performance.now();
  let disposed = false;

  const reducedMotionQuery = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReduced = Boolean(reducedMotionQuery && reducedMotionQuery.matches);

  function applyThemeToLights() {
    theme = readThemePalette();
    updateMaterialSet(mats, theme);
    const isLight = theme.appearance === 'light';
    hemiLight.color.setHex(isLight ? 0xffffff : 0xd9e8ff);
    hemiLight.groundColor.setHex(theme.deep);
    hemiLight.intensity = isLight ? 1.15 : 0.92;
    rimLight.color.setHex(theme.accentStrong);
    accentLight.color.setHex(theme.teal);
    slots.forEach((slot) => { slot.dirty = true; });
  }

  applyThemeToLights();

  function getOrBuildModel(kind) {
    const key = MODEL_FACTORIES[kind] ? kind : 'orbit';
    if (!models.has(key)) {
      const group = MODEL_FACTORIES[key](mats);
      group.visible = false;
      scene.add(group);
      models.set(key, group);
    }
    return models.get(key);
  }

  function detectSlotKind(el) {
    if (el.dataset.formKind) return el.dataset.formKind;
    if (el.classList.contains('picker-campus-art')) return 'campus';
    if (el.classList.contains('hero-stage-back')) return 'orbit';
    if (el.classList.contains('cal-hero-stage')) return 'orbit';
    if (el.classList.contains('holiday-ornament')) return 'winter-crystal';
    if (el.classList.contains('unic-topbar-mark')) return 'ribbon';
    if (el.classList.contains('sheet-3d-badge')) {
      const img = el.querySelector('img');
      return img && /crystal/i.test(img.getAttribute('src') || '') ? 'crystal' : 'ribbon';
    }
    const img = el.querySelector('img');
    const src = (img && img.getAttribute('src')) || '';
    if (/campus/i.test(src)) return 'campus';
    if (/winter-crystal/i.test(src)) return 'winter-crystal';
    if (/crystal/i.test(src)) return 'crystal';
    if (/flow/i.test(src)) return 'flow';
    if (/orbit/i.test(src)) return 'orbit';
    return 'ribbon';
  }

  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    if (theme.design === 'classic') return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 12 || rect.height < 12) return false;
    if (rect.bottom < -60 || rect.top > window.innerHeight + 60) return false;
    // Skip elements inside hidden screens/modals
    let cur = el;
    while (cur && cur !== document.body) {
      if (cur.hidden) return false;
      cur = cur.parentElement;
    }
    return true;
  }

  function bindSlot(host) {
    if (slots.has(host)) return;
    const kind = detectSlotKind(host);
    const canvas = document.createElement('canvas');
    canvas.className = 'unic-3d-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    // Insert into .sf-rig if this is a spatial-form button so orbit rings/waves layer cleanly
    const targetParent = host.matches('[data-spatial-form]')
      ? (host.querySelector('.sf-rig') || host)
      : host;
    targetParent.appendChild(canvas);

    const slot = {
      host,
      canvas,
      ctx: canvas.getContext('2d'),
      kind,
      anim: {
        spin: 0,
        spinVel: 0,
        impulse: 0,
        tiltX: 0,
        tiltY: 0,
        targetTiltX: 0,
        targetTiltY: 0,
      },
      dirty: true,
      renderedOnce: false,
    };

    const trigger = (strength) => {
      slot.anim.spinVel += strength || 7.5;
      slot.anim.impulse = 1.0;
      slot.dirty = true;
    };

    host.addEventListener('pointermove', (ev) => {
      if (prefersReduced) return;
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      slot.anim.targetTiltX = ((ev.clientX - r.left) / r.width - 0.5) * 1.15;
      slot.anim.targetTiltY = ((ev.clientY - r.top) / r.height - 0.5) * 0.95;
    }, { passive: true });

    host.addEventListener('pointerleave', () => {
      slot.anim.targetTiltX = 0;
      slot.anim.targetTiltY = 0;
    }, { passive: true });

    host.addEventListener('click', () => trigger(8.2));
    slots.set(host, slot);
  }

  const SLOT_SELECTOR = [
    '[data-spatial-form]',
    '.picker-campus-art',
    '.screen-hero-art',
    '.hero-stage-back',
    '.cal-hero-stage',
    '.sheet-3d-badge',
    '.unic-topbar-mark',
    '.holiday-ornament',
  ].join(',');

  function refreshSlots() {
    // Cleanup removed DOM nodes
    slots.forEach((slot, host) => {
      if (!host.isConnected) {
        if (slot.canvas.parentNode) slot.canvas.parentNode.removeChild(slot.canvas);
        slots.delete(host);
      }
    });
    const nodes = document.querySelectorAll(SLOT_SELECTOR);
    for (let i = 0; i < nodes.length; i += 1) {
      bindSlot(nodes[i]);
    }
  }

  function afterDraw(cb) {
    try {
      const gl = renderer.getContext();
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
        return;
      }
    } catch (e) {}
    frameId = window.setTimeout(cb, 80);
  }

  function renderFrame(now) {
    if (disposed) return;
    const dt = Math.min((now - lastTime) * 0.001, 0.05) || 0.016;
    lastTime = now;
    const t = now * 0.001;
    const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, BASE_PIXEL_RATIO_CAP);

    let drewAny = false;

    slots.forEach((slot) => {
      if (!isElementVisible(slot.host)) return;
      if (prefersReduced && slot.renderedOnce && !slot.dirty) return;

      const rect = slot.host.getBoundingClientRect();
      const targetW = Math.min(BUFFER_DIM, Math.max(48, Math.round(rect.width * dpr)));
      const targetH = Math.min(BUFFER_DIM, Math.max(48, Math.round(rect.height * dpr)));

      if (slot.canvas.width !== targetW || slot.canvas.height !== targetH) {
        slot.canvas.width = targetW;
        slot.canvas.height = targetH;
      }

      // Advance spring kinematics
      const a = slot.anim;
      a.spin += a.spinVel * dt;
      a.spinVel = THREE.MathUtils.damp(a.spinVel, 0, 4.8, dt);
      a.impulse = THREE.MathUtils.damp(a.impulse, 0, 5.5, dt);
      a.tiltX = THREE.MathUtils.damp(a.tiltX, a.targetTiltX, 7.5, dt);
      a.tiltY = THREE.MathUtils.damp(a.tiltY, a.targetTiltY, 7.5, dt);

      const model = getOrBuildModel(slot.kind);
      model.visible = true;
      if (typeof model.userData.update === 'function') {
        model.userData.update(t, dt, a);
      }

      renderer.setViewport(0, 0, targetW, targetH);
      renderer.setScissor(0, 0, targetW, targetH);
      camera.aspect = targetW / targetH;
      camera.updateProjectionMatrix();

      renderer.render(scene, camera);
      if (slot.ctx) {
        slot.ctx.clearRect(0, 0, targetW, targetH);
        slot.ctx.drawImage(
          renderer.domElement,
          0,
          BUFFER_DIM - targetH,
          targetW,
          targetH,
          0,
          0,
          targetW,
          targetH
        );
      }
      model.visible = false;

      if (!slot.renderedOnce) {
        slot.renderedOnce = true;
        slot.host.classList.add('is-3d-live');
        if (slot.host.classList.contains('hero-stage-back')) {
          const front = slot.host.parentElement && slot.host.parentElement.querySelector('.hero-stage-front');
          if (front) front.classList.add('is-3d-hidden');
        }
      }
      slot.dirty = false;
      drewAny = true;
    });

    if (isSoftwareGl && drewAny) {
      afterDraw(() => {
        if (!disposed) frameId = window.requestAnimationFrame(renderFrame);
      });
    } else {
      frameId = window.requestAnimationFrame(renderFrame);
    }
  }

  refreshSlots();

  // Observe dynamic DOM updates (empty states, error gates, schedule switches)
  let refreshQueued = false;
  const domObserver = new MutationObserver(() => {
    if (refreshQueued) return;
    refreshQueued = true;
    window.requestAnimationFrame(() => {
      refreshQueued = false;
      refreshSlots();
    });
  });
  domObserver.observe(document.body, { childList: true, subtree: true });

  // Observe live theme / appearance / design changes
  const themeObserver = new MutationObserver(() => {
    applyThemeToLights();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-palette', 'data-effective-appearance', 'data-design', 'style'],
  });

  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', (ev) => {
      prefersReduced = ev.matches;
    });
  }

  frameId = window.requestAnimationFrame(renderFrame);

  return {
    supported: true,
    isSoftwareGl,
    refreshSlots,
    updateTheme: applyThemeToLights,
    triggerImpulse(el, strength) {
      const slot = slots.get(el);
      if (!slot) return;
      slot.anim.spinVel += strength || 8.0;
      slot.anim.impulse = 1.0;
      slot.dirty = true;
    },
    destroy() {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      domObserver.disconnect();
      themeObserver.disconnect();
      renderer.dispose();
    },
  };
}

let engine = null;

function boot() {
  if (engine) return;
  engine = createEngine();
  if (window.Unic3D) {
    window.Unic3D.ready = Boolean(engine && engine.supported);
  }
}

window.Unic3D = {
  ready: false,
  registerModel(kind, factory) {
    if (typeof kind === 'string' && typeof factory === 'function') {
      MODEL_FACTORIES[kind] = factory;
      if (engine) engine.refreshSlots();
    }
  },
  registerMaterialPreset(hook) {
    if (typeof hook === 'function') {
      MATERIAL_PRESET_HOOKS.push(hook);
      if (engine) engine.updateTheme();
    }
  },
  refreshSlots() {
    if (engine) engine.refreshSlots();
  },
  updateTheme() {
    if (engine) engine.updateTheme();
  },
  triggerImpulse(el, strength) {
    if (engine) engine.triggerImpulse(el, strength);
  },
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
