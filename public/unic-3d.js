import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * UNIC Real-Time 3D Engine & Bespoke Liquid Glass Sculptures
 * - Single shared WebGLRenderer blitting cleanly to visible 2D slot canvases.
 * - Faithful 3D procedural replicas of all 8 custom Liquid Glass studio models:
 *   1. UNIC U-Crest (ribbon)        5. Cut Crystal Cluster (crystal/exams)
 *   2. Orbital Sphere (orbit)       6. Kinetic Glass Waves (flow/chill)
 *   3. Chronometer (calls)          7. Snowflake Crystal (winter-crystal)
 *   4. Glass Campus (campus)        8. Prism Magnifier Lens (search) + Signal Beacon
 * - Parallel-transport Bishop frames, seamless LatheGeometry facets, anisotropic brushed metals.
 * - Software-WebGL guard (SwiftShader/llvmpipe/WARP) with fenceSync afterDraw pacing.
 */

const BASE_PIXEL_RATIO_CAP = 1.75;
const MAX_CANVAS_DIM = 420;
const _vec3A = new THREE.Vector3();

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

// ── Procedural Geometry Builders ────────────────────────────────────────────

/**
 * Rotation-minimizing Bishop (parallel-transport) frames along smooth 3D curves.
 * Eliminates Frenet 180-degree twisting at inflection points.
 */
function computeBishopFrames(curve, segments) {
  const tangents = [];
  const normals = [];
  const binormals = [];
  const pts = [];

  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments;
    pts.push(curve.getPointAt(u));
    tangents.push(curve.getTangentAt(u).normalize());
  }

  const t0 = tangents[0];
  const ref = Math.abs(t0.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const n0 = new THREE.Vector3().crossVectors(t0, ref).normalize();
  const b0 = new THREE.Vector3().crossVectors(t0, n0).normalize();
  normals.push(n0);
  binormals.push(b0);

  const axis = new THREE.Vector3();
  const q = new THREE.Quaternion();

  for (let i = 1; i <= segments; i += 1) {
    const prevT = tangents[i - 1];
    const currT = tangents[i];
    const prevN = normals[i - 1].clone();
    axis.crossVectors(prevT, currT);
    const len = axis.length();
    if (len > 1e-6) {
      axis.divideScalar(len);
      const angle = Math.acos(Math.max(-1, Math.min(1, prevT.dot(currT))));
      q.setFromAxisAngle(axis, angle);
      prevN.applyQuaternion(q);
    }
    prevN.addScaledVector(currT, -prevN.dot(currT)).normalize();
    const currB = new THREE.Vector3().crossVectors(currT, prevN).normalize();
    normals.push(prevN);
    binormals.push(currB);
  }

  return { pts, tangents, normals, binormals };
}

/**
 * Generates an organic tapered S-wave glass ribbon with optional width modulation and normal offset.
 */
function createSmoothRibbonGeometry(curve, tubularSegments, width, thickness, widthFn, normalOffset) {
  const segs = tubularSegments || 72;
  const wBase = width || 0.20;
  const thBase = thickness || 0.056;
  const nOff = normalOffset || 0;
  const profilePts = 16;

  const { pts, normals, binormals } = computeBishopFrames(curve, segs);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    const pt = pts[i];
    const N = normals[i];
    const B = binormals[i];

    const endDist = Math.min(u, 1 - u);
    const endRatio = Math.min(1, endDist / 0.14);
    const tipTaper = curve.closed ? 1 : (0.14 + 0.86 * Math.sin(endRatio * Math.PI * 0.5));
    const waveMod = typeof widthFn === 'function' ? widthFn(u) : 1;
    const curW = wBase * tipTaper * waveMod;
    const curTh = thBase * (0.28 + 0.72 * tipTaper);

    const cxCenter = pt.x + N.x * nOff;
    const cyCenter = pt.y + N.y * nOff;
    const czCenter = pt.z + N.z * nOff;

    for (let j = 0; j <= profilePts; j += 1) {
      const v = (j / profilePts) * Math.PI * 2;
      const cx = Math.cos(v);
      const cy = Math.sin(v);
      const sx = Math.sign(cx) * Math.pow(Math.abs(cx), 0.76) * (curW * 0.5);
      const sy = Math.sign(cy) * Math.pow(Math.abs(cy), 0.76) * (curTh * 0.5);

      positions.push(
        cxCenter + N.x * sx + B.x * sy,
        cyCenter + N.y * sx + B.y * sy,
        czCenter + N.z * sx + B.z * sy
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

  if (!curve.closed) {
    const startCenterIdx = positions.length / 3;
    positions.push(pts[0].x + normals[0].x * nOff, pts[0].y + normals[0].y * nOff, pts[0].z + normals[0].z * nOff);
    uvs.push(0, 0.5);
    for (let j = 0; j < profilePts; j += 1) {
      indices.push(startCenterIdx, j + 1, j);
    }

    const endCenterIdx = positions.length / 3;
    const lastOffset = segs * stride;
    positions.push(pts[segs].x + normals[segs].x * nOff, pts[segs].y + normals[segs].y * nOff, pts[segs].z + normals[segs].z * nOff);
    uvs.push(1, 0.5);
    for (let j = 0; j < profilePts; j += 1) {
      indices.push(endCenterIdx, lastOffset + j, lastOffset + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Seamless single-piece faceted crystal prism using LatheGeometry (zero internal caps).
 */
function createSeamlessCrystalGeometry(radius, height, sides) {
  const r = radius || 0.18;
  const h = height || 0.86;
  const profile = [
    new THREE.Vector2(0.0, -h * 0.50),
    new THREE.Vector2(r * 0.88, -h * 0.28),
    new THREE.Vector2(r, 0.0),
    new THREE.Vector2(r * 0.94, h * 0.28),
    new THREE.Vector2(0.0, h * 0.50),
  ];
  const geo = new THREE.LatheGeometry(profile, sides || 6);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth symmetric U-shaped arch with rounded caps for the UNIC U-crest.
 */
function createUCShape(outerR, innerR, legTopY, cy) {
  const midR = (outerR + innerR) * 0.5;
  const capR = (outerR - innerR) * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(outerR, legTopY);
  shape.lineTo(outerR, cy);
  shape.absarc(0, cy, outerR, 0, Math.PI, true);
  shape.lineTo(-outerR, legTopY);
  shape.absarc(-midR, legTopY, capR, Math.PI, 0, true);
  shape.lineTo(-innerR, cy);
  shape.absarc(0, cy, innerR, Math.PI, 0, false);
  shape.lineTo(innerR, legTopY);
  shape.absarc(midR, legTopY, capR, Math.PI, 0, true);
  return shape;
}

/**
 * Clean beveled hollow metallic ring collar using LatheGeometry (rotated onto XY plane).
 */
function createBeveledRingCollarGeometry(innerR, outerR, depth, bevel) {
  const b = bevel || 0.012;
  const hd = depth * 0.5;
  const profile = [
    new THREE.Vector2(innerR + b, -hd),
    new THREE.Vector2(outerR - b, -hd),
    new THREE.Vector2(outerR, -hd + b),
    new THREE.Vector2(outerR, hd - b),
    new THREE.Vector2(outerR - b, hd),
    new THREE.Vector2(innerR + b, hd),
    new THREE.Vector2(innerR, hd - b),
    new THREE.Vector2(innerR, -hd + b),
    new THREE.Vector2(innerR + b, -hd),
  ];
  const geo = new THREE.LatheGeometry(profile, 64);
  geo.rotateX(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function createRoundedPlateGeometry(w, d, h, r) {
  const shape = new THREE.Shape();
  const hw = w * 0.5;
  const hd = d * 0.5;
  const rad = Math.min(r, hw * 0.9, hd * 0.9);
  shape.moveTo(-hw + rad, -hd);
  shape.lineTo(hw - rad, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + rad);
  shape.lineTo(hw, hd - rad);
  shape.quadraticCurveTo(hw, hd, hw - rad, hd);
  shape.lineTo(-hw + rad, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - rad);
  shape.lineTo(-hw, -hd + rad);
  shape.quadraticCurveTo(-hw, -hd, -hw + rad, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: Math.min(0.020, h * 0.22),
    bevelSize: Math.min(0.018, rad * 0.45),
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.rotateX(-Math.PI * 0.5);
  return geo;
}

// ── Physical Material Palette (Optical Sapphire, Champagne Gold, Platinum) ─

function blendHexColors(hexA, hexB, ratio) {
  const cA = new THREE.Color(hexA);
  const cB = new THREE.Color(hexB);
  return cA.lerp(cB, ratio);
}

function createMaterialSet(theme, isSoftwareGl) {
  const isLight = theme.appearance === 'light';
  const useTransmission = !isSoftwareGl;

  const sapphireGlass = new THREE.MeshPhysicalMaterial({
    color: blendHexColors(theme.accent, 0x2a76f0, 0.35),
    emissive: theme.deep,
    emissiveIntensity: isLight ? 0.14 : 0.24,
    roughness: 0.05,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.58,
    reflectivity: 0.95,
    transmission: useTransmission ? 0.76 : 0,
    thickness: 0.90,
    attenuationColor: new THREE.Color(theme.accentStrong),
    attenuationDistance: 1.15,
    transparent: true,
    opacity: useTransmission ? 0.96 : 0.78,
  });

  const clearGlass = new THREE.MeshPhysicalMaterial({
    color: blendHexColors(theme.accentStrong, 0xe8f3ff, 0.52),
    emissive: theme.accent,
    emissiveIntensity: isLight ? 0.10 : 0.16,
    roughness: 0.04,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.66,
    iridescence: isSoftwareGl ? 0 : 0.38,
    iridescenceIOR: 1.33,
    transmission: useTransmission ? 0.86 : 0,
    thickness: 0.95,
    attenuationColor: new THREE.Color(theme.accentStrong),
    attenuationDistance: 1.45,
    transparent: true,
    opacity: useTransmission ? 0.94 : 0.68,
  });

  const facetedCrystal = clearGlass.clone();
  facetedCrystal.color = blendHexColors(theme.accentStrong, 0x4ca2ff, 0.5);
  facetedCrystal.flatShading = true;
  facetedCrystal.ior = 1.85;
  facetedCrystal.needsUpdate = true;

  const goldCrystal = new THREE.MeshPhysicalMaterial({
    color: 0xf4dfb8,
    emissive: 0x8a6124,
    emissiveIntensity: isLight ? 0.12 : 0.22,
    roughness: 0.08,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    ior: 1.72,
    transmission: useTransmission ? 0.70 : 0,
    thickness: 0.85,
    attenuationColor: new THREE.Color(0xdca75e),
    attenuationDistance: 1.0,
    flatShading: true,
    transparent: true,
    opacity: useTransmission ? 0.95 : 0.82,
  });

  const platinumMetal = new THREE.MeshPhysicalMaterial({
    color: isLight ? 0xd8e3f4 : 0xe3ecfa,
    emissive: theme.deep,
    emissiveIntensity: isLight ? 0.05 : 0.09,
    roughness: 0.22,
    metalness: 0.92,
    anisotropy: 0.78,
    anisotropyRotation: 0.35,
    clearcoat: 0.45,
    clearcoatRoughness: 0.14,
  });

  const champagneGold = new THREE.MeshPhysicalMaterial({
    color: blendHexColors(0xe8cd9e, theme.gold, 0.22),
    emissive: 0x7a5722,
    emissiveIntensity: isLight ? 0.09 : 0.16,
    roughness: 0.19,
    metalness: 0.90,
    anisotropy: 0.76,
    anisotropyRotation: 0.25,
    clearcoat: 0.65,
    clearcoatRoughness: 0.10,
  });

  const pearlMetal = new THREE.MeshPhysicalMaterial({
    color: 0xdce8ff,
    emissive: theme.accent,
    emissiveIntensity: isLight ? 0.14 : 0.20,
    roughness: 0.13,
    metalness: 0.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    iridescence: isSoftwareGl ? 0 : 0.45,
    iridescenceIOR: 1.32,
  });

  const cyanCore = new THREE.MeshPhysicalMaterial({
    color: blendHexColors(theme.teal, 0x5be8ff, 0.55),
    emissive: blendHexColors(theme.teal, 0x3adfff, 0.60),
    emissiveIntensity: isLight ? 0.52 : 0.92,
    roughness: 0.10,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const frostOrb = new THREE.MeshPhysicalMaterial({
    color: 0xdbe9ff,
    emissive: theme.accentStrong,
    emissiveIntensity: isLight ? 0.14 : 0.20,
    roughness: 0.24,
    metalness: 0.06,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    transmission: useTransmission ? 0.55 : 0,
    thickness: 0.72,
    attenuationColor: new THREE.Color(theme.accentStrong),
    attenuationDistance: 1.0,
    transparent: true,
    opacity: useTransmission ? 0.94 : 0.82,
  });

  const set = {
    sapphireGlass,
    clearGlass,
    facetedCrystal,
    goldCrystal,
    platinumMetal,
    champagneGold,
    pearlMetal,
    cyanCore,
    frostOrb,
    // Legacy aliases preserved for external hooks
    primaryGlass: sapphireGlass,
    crystalGlass: clearGlass,
    satinMetal: platinumMetal,
    goldAccent: champagneGold,
    tealGlow: cyanCore,
  };

  for (let i = 0; i < MATERIAL_PRESET_HOOKS.length; i += 1) {
    try { MATERIAL_PRESET_HOOKS[i](set, theme, isSoftwareGl); } catch (e) {}
  }
  return set;
}

function updateMaterialSet(set, theme) {
  const isLight = theme.appearance === 'light';

  set.sapphireGlass.color.copy(blendHexColors(theme.accent, 0x2a76f0, 0.35));
  set.sapphireGlass.emissive.setHex(theme.deep);
  set.sapphireGlass.emissiveIntensity = isLight ? 0.14 : 0.24;
  set.sapphireGlass.attenuationColor.setHex(theme.accentStrong);

  set.clearGlass.color.copy(blendHexColors(theme.accentStrong, 0xe8f3ff, 0.52));
  set.clearGlass.emissive.setHex(theme.accent);
  set.clearGlass.emissiveIntensity = isLight ? 0.10 : 0.16;
  set.clearGlass.attenuationColor.setHex(theme.accentStrong);

  set.facetedCrystal.color.copy(blendHexColors(theme.accentStrong, 0x4ca2ff, 0.5));
  set.facetedCrystal.emissive.setHex(theme.accent);
  set.facetedCrystal.emissiveIntensity = isLight ? 0.12 : 0.18;

  set.platinumMetal.color.setHex(isLight ? 0xd8e3f4 : 0xe3ecfa);
  set.platinumMetal.emissive.setHex(theme.deep);

  set.champagneGold.color.copy(blendHexColors(0xe8cd9e, theme.gold, 0.22));

  set.pearlMetal.emissive.setHex(theme.accent);

  set.cyanCore.color.copy(blendHexColors(theme.teal, 0x5be8ff, 0.55));
  set.cyanCore.emissive.copy(blendHexColors(theme.teal, 0x3adfff, 0.60));
  set.cyanCore.emissiveIntensity = isLight ? 0.52 : 0.92;

  set.frostOrb.emissive.setHex(theme.accentStrong);
  set.frostOrb.attenuationColor.setHex(theme.accentStrong);
}

// ── Exact Bespoke 3D Replicas of the 8 Liquid Glass Studio Models ────────────

/** 1. UNIC U-Crest Ribbon (Matches reference Image 7) */
function buildRibbonModel(mats) {
  const root = new THREE.Group();

  // Thick optical sapphire-clear glass U frame
  const outerShape = createUCShape(0.45, 0.23, 0.29, -0.04);
  const glassGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.19,
    bevelEnabled: true,
    bevelThickness: 0.040,
    bevelSize: 0.036,
    bevelSegments: 4,
    curveSegments: 28,
  });
  glassGeo.translate(0, 0, -0.095);
  const glassU = new THREE.Mesh(glassGeo, mats.clearGlass);
  root.add(glassU);

  // Recessed brushed champagne-gold inner U-ribbon laminated along the front & channel
  const goldShape = createUCShape(0.39, 0.25, 0.275, -0.04);
  const goldGeo = new THREE.ExtrudeGeometry(goldShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.016,
    bevelSegments: 3,
    curveSegments: 28,
  });
  goldGeo.translate(0, 0, -0.035);
  const goldU = new THREE.Mesh(goldGeo, mats.champagneGold);
  root.add(goldU);

  // Inner blue sapphire core strip subtly glowing inside the glass bend
  const innerSapphire = new THREE.Mesh(
    new THREE.ExtrudeGeometry(createUCShape(0.415, 0.34, 0.26, -0.04), {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 24,
    }),
    mats.sapphireGlass
  );
  innerSapphire.position.z = -0.075;
  root.add(innerSapphire);

  // Floating frosted optical glass sphere inside the U cavity
  const centerOrb = new THREE.Mesh(new THREE.SphereGeometry(0.155, 32, 32), mats.frostOrb);
  centerOrb.position.set(0, 0.09, 0.02);
  const innerGlow = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), mats.cyanCore);
  centerOrb.add(innerGlow);
  root.add(centerOrb);

  // Ultra-slim slanted cyan optical glass halo ring + orbiting glowing cyan pearl
  const haloGroup = new THREE.Group();
  haloGroup.rotation.set(1.26, 0.20, 0.34);
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.014, 14, 72), mats.clearGlass);
  const cyanPearl = new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 16), mats.cyanCore);
  cyanPearl.position.set(0.60, 0, 0);
  haloGroup.add(haloRing, cyanPearl);
  root.add(haloGroup);

  root.userData.update = (t, dt, anim) => {
    const pulse = 1 + anim.impulse * 0.07;
    root.scale.setScalar(pulse);
    root.position.y = Math.sin(t * 1.05) * 0.032;
    root.rotation.y = -0.34 + Math.sin(t * 0.65) * 0.24 + anim.spin + anim.tiltX * 0.45;
    root.rotation.x = 0.14 + Math.cos(t * 0.55) * 0.10 + anim.tiltY * 0.32;

    centerOrb.position.y = 0.09 + Math.sin(t * 1.5) * 0.028;
    haloGroup.rotation.z = 0.34 + t * 0.45 + anim.spin * 0.35;
  };
  return root;
}

/** 2. Planetary Gyroscope Sphere (Matches reference Image 6) */
function buildOrbitModel(mats) {
  const root = new THREE.Group();

  // Outer clear crystal orb
  const crystalOrb = new THREE.Mesh(new THREE.SphereGeometry(0.325, 36, 36), mats.clearGlass);
  root.add(crystalOrb);

  // Layered frosted wave ribbons swirling inside the glass orb
  const swirlKnot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.145, 0.044, 72, 16, 2, 3),
    mats.sapphireGlass
  );
  swirlKnot.scale.set(1.16, 0.80, 0.92);
  swirlKnot.rotation.set(0.4, 0.6, 0.2);
  root.add(swirlKnot);

  const nebulaCore = new THREE.Mesh(new THREE.SphereGeometry(0.092, 20, 20), mats.cyanCore);
  nebulaCore.position.set(0.02, -0.04, 0.04);
  root.add(nebulaCore);

  // Primary translucent sapphire-cyan ring + glowing cyan bead on lower-left
  const cyanGroup = new THREE.Group();
  cyanGroup.rotation.set(Math.PI * 0.36, 0.38, -0.18);
  const cyanRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.020, 16, 72), mats.sapphireGlass);
  const cyanSat = new THREE.Mesh(new THREE.SphereGeometry(0.044, 18, 18), mats.cyanCore);
  cyanSat.position.set(-0.56 * Math.cos(0.45), -0.56 * Math.sin(0.45), 0);
  cyanGroup.add(cyanRing, cyanSat);
  root.add(cyanGroup);

  // Secondary champagne-gold-to-platinum slim track + champagne gold satellite on upper-right
  const goldGroup = new THREE.Group();
  goldGroup.rotation.set(Math.PI * 0.42, -0.34, 0.26);
  const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.015, 14, 72), mats.champagneGold);
  const goldSat = new THREE.Mesh(new THREE.SphereGeometry(0.044, 18, 18), mats.champagneGold);
  goldSat.position.set(0.51 * Math.cos(0.35), 0.51 * Math.sin(0.35), 0);
  goldGroup.add(goldRing, goldSat);
  root.add(goldGroup);

  root.userData.update = (t, dt, anim) => {
    root.position.y = Math.sin(t * 1.0) * 0.036;
    root.rotation.y = anim.spin + anim.tiltX * 0.5 + Math.sin(t * 0.48) * 0.20;
    root.rotation.x = anim.tiltY * 0.38 + Math.cos(t * 0.42) * 0.09;

    swirlKnot.rotation.y = t * 0.45;
    swirlKnot.rotation.z = Math.sin(t * 0.7) * 0.25;
    nebulaCore.scale.setScalar(1 + Math.sin(t * 2.0) * 0.08 + anim.impulse * 0.14);

    cyanGroup.rotation.z = -0.18 + t * 0.52;
    goldGroup.rotation.z = 0.26 - t * 0.68;
  };
  return root;
}

/** 3. Spatial Glass Chronometer (Matches reference Image 5) */
function buildCallsModel(mats) {
  const root = new THREE.Group();

  // Domed translucent sapphire lens body
  const lensProfile = [
    new THREE.Vector2(0.0, -0.075),
    new THREE.Vector2(0.40, -0.072),
    new THREE.Vector2(0.485, -0.038),
    new THREE.Vector2(0.495, 0.025),
    new THREE.Vector2(0.45, 0.080),
    new THREE.Vector2(0.28, 0.122),
    new THREE.Vector2(0.0, 0.136),
  ];
  const lensGeo = new THREE.LatheGeometry(lensProfile, 64);
  lensGeo.rotateX(Math.PI * 0.5);
  lensGeo.computeVertexNormals();
  const lensBody = new THREE.Mesh(lensGeo, mats.sapphireGlass);
  root.add(lensBody);

  // Subtle internal curved glow disc inside the sapphire watch crystal
  const innerDisc = new THREE.Mesh(new THREE.SphereGeometry(0.37, 32, 24), mats.clearGlass);
  innerDisc.scale.set(1, 1, 0.14);
  innerDisc.position.z = -0.015;
  root.add(innerDisc);

  // Brushed platinum metallic outer bezel band wrapping the watch perimeter
  const bezelGeo = createBeveledRingCollarGeometry(0.468, 0.515, 0.096, 0.014);
  const bezelBand = new THREE.Mesh(bezelGeo, mats.platinumMetal);
  root.add(bezelBand);

  // Four cardinal capsule hour markers (12 & 9 cyan-mint, 3 & 6 champagne gold)
  const pipPositions = [
    { x: 0, y: 0.34, rot: 0, mat: mats.cyanCore },
    { x: 0.34, y: 0, rot: Math.PI * 0.5, mat: mats.champagneGold },
    { x: 0, y: -0.34, rot: 0, mat: mats.champagneGold },
    { x: -0.34, y: 0, rot: Math.PI * 0.5, mat: mats.cyanCore },
  ];
  for (let i = 0; i < pipPositions.length; i += 1) {
    const p = pipPositions[i];
    const pip = new THREE.Mesh(new THREE.CapsuleGeometry(0.020, 0.062, 8, 14), p.mat);
    pip.position.set(p.x, p.y, 0.048);
    pip.rotation.z = p.rot;
    root.add(pip);
  }

  // Center brushed gold hub & 10:10 champagne-gold capsule hands
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.038, 24), mats.champagneGold);
  hub.rotation.x = Math.PI * 0.5;
  hub.position.z = 0.072;
  root.add(hub);

  const makeHand = (len, radius) => {
    const grp = new THREE.Group();
    const pill = new THREE.Mesh(new THREE.CapsuleGeometry(radius, len, 8, 14), mats.champagneGold);
    pill.scale.z = 0.55;
    pill.position.y = len * 0.5 + 0.015;
    grp.add(pill);
    return grp;
  };

  const hourHand = makeHand(0.185, 0.022);
  hourHand.position.z = 0.066;
  const minuteHand = makeHand(0.285, 0.019);
  minuteHand.position.z = 0.082;
  root.add(hourHand, minuteHand);

  // Floating champagne gold chime sphere above 12 o'clock
  const chimeOrb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 20, 20), mats.champagneGold);
  chimeOrb.position.set(0, 0.61, 0);
  root.add(chimeOrb);

  root.userData.update = (t, dt, anim) => {
    root.position.y = Math.sin(t * 1.05) * 0.032;
    root.rotation.y = -0.24 + Math.sin(t * 0.58) * 0.22 + anim.spin + anim.tiltX * 0.45;
    root.rotation.x = 0.14 + anim.tiltY * 0.32;

    // 10:10 iconic pose with gentle living sweep
    hourHand.rotation.z = 1.02 - t * 0.08;
    minuteHand.rotation.z = -0.96 - t * 0.36 - anim.spin * 1.2;
    chimeOrb.position.y = 0.61 + Math.sin(t * 1.8) * 0.025 + anim.impulse * 0.05;
  };
  return root;
}

/** 4. Architectural Glass Campus Pavilion (Matches reference Image 1) */
function buildCampusModel(mats) {
  const root = new THREE.Group();

  // Stepped circular brushed platinum plinth anchored cleanly at bottom
  const plinthBase = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.60, 0.064, 48), mats.platinumMetal);
  plinthBase.position.y = -0.34;
  const plinthDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.54, 0.026, 48), mats.platinumMetal);
  plinthDeck.position.y = -0.296;
  const plinthGlowRim = new THREE.Mesh(new THREE.TorusGeometry(0.585, 0.015, 12, 64), mats.sapphireGlass);
  plinthGlowRim.rotation.x = Math.PI * 0.5;
  plinthGlowRim.position.y = -0.352;
  root.add(plinthBase, plinthDeck, plinthGlowRim);

  const deckTop = -0.283;

  // Central Cylindrical Glass Rotunda Atrium
  const rotundaH = 0.56;
  const rotundaGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.198, rotundaH, 36), mats.sapphireGlass);
  rotundaGlass.position.set(0, deckTop + rotundaH * 0.5, -0.02);
  root.add(rotundaGlass);

  const rotundaCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.214, 0.214, 0.044, 36), mats.platinumMetal);
  rotundaCrown.position.set(0, deckTop + rotundaH + 0.01, -0.02);
  root.add(rotundaCrown);

  // Inner warm champagne-gold atrium ceiling halo inside glass rotunda
  const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.011, 10, 40), mats.champagneGold);
  innerHalo.rotation.x = Math.PI * 0.5;
  innerHalo.position.set(0, deckTop + rotundaH - 0.11, -0.02);
  root.add(innerHalo);

  // Crisp vertical platinum curtain-wall mullions around the front rotunda arc
  const mullionGeo = new THREE.CylinderGeometry(0.007, 0.007, rotundaH - 0.02, 8);
  for (let i = -3; i <= 3; i += 1) {
    const a = i * 0.34;
    const rib = new THREE.Mesh(mullionGeo, mats.platinumMetal);
    rib.position.set(Math.sin(a) * 0.201, deckTop + rotundaH * 0.5, -0.02 + Math.cos(a) * 0.201);
    root.add(rib);
  }

  // Champagne-gold front portal entrance & semicircular podium steps
  const steps = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.155, 0.024, 24), mats.platinumMetal);
  steps.position.set(0, deckTop + 0.012, 0.16);
  const portal = new THREE.Mesh(createRoundedPlateGeometry(0.18, 0.08, 0.145, 0.02), mats.champagneGold);
  portal.position.set(0, deckTop + 0.01, 0.185);
  const portalDoor = new THREE.Mesh(createRoundedPlateGeometry(0.12, 0.04, 0.11, 0.012), mats.clearGlass);
  portalDoor.position.set(0, deckTop + 0.012, 0.205);
  root.add(steps, portal, portalDoor);

  // Stepped Asymmetric Glass Campus Wings + Platinum Spandrel Bands
  const wingSpecs = [
    { x: -0.26, z: -0.03, w: 0.23, d: 0.22, h: 0.38, mat: mats.sapphireGlass },
    { x: -0.35, z: 0.02, w: 0.14, d: 0.18, h: 0.23, mat: mats.clearGlass },
    { x: 0.26, z: -0.05, w: 0.23, d: 0.22, h: 0.45, mat: mats.sapphireGlass },
    { x: 0.36, z: 0.01, w: 0.13, d: 0.17, h: 0.26, mat: mats.clearGlass },
  ];
  const wings = wingSpecs.map((s) => {
    const grp = new THREE.Group();
    const glassBox = new THREE.Mesh(createRoundedPlateGeometry(s.w, s.d, s.h, 0.025), s.mat);
    const roofTrim = new THREE.Mesh(createRoundedPlateGeometry(s.w + 0.016, s.d + 0.016, 0.022, 0.025), mats.platinumMetal);
    roofTrim.position.y = s.h - 0.008;
    const midBand = new THREE.Mesh(createRoundedPlateGeometry(s.w + 0.012, s.d + 0.012, 0.016, 0.025), mats.platinumMetal);
    midBand.position.y = s.h * 0.52;
    grp.add(glassBox, roofTrim, midBand);
    grp.position.set(s.x, deckTop, s.z);
    grp.userData.baseY = deckTop;
    root.add(grp);
    return grp;
  });

  // Miniature translucent frosted glass bubble trees on courtyard lawns
  const treeCoords = [
    { x: -0.43, z: 0.15, r: 0.040 },
    { x: -0.34, z: 0.21, r: 0.033 },
    { x: 0.35, z: 0.20, r: 0.042 },
    { x: 0.44, z: 0.12, r: 0.034 },
  ];
  for (let i = 0; i < treeCoords.length; i += 1) {
    const tc = treeCoords[i];
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.04, 8), mats.platinumMetal);
    stem.position.set(tc.x, deckTop + 0.02, tc.z);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(tc.r, 16, 16), mats.frostOrb);
    crown.position.set(tc.x, deckTop + 0.042 + tc.r * 0.72, tc.z);
    root.add(stem, crown);
  }

  // Floating champagne-gold octahedral diamond spire centered above rotunda
  const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), mats.goldCrystal);
  spire.scale.set(0.75, 1.48, 0.75);
  spire.position.set(0, 0.46, -0.02);
  root.add(spire);

  // Sweeping glowing cyan glass orbital halo around the campus
  const skyHalo = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.015, 12, 72), mats.clearGlass);
  skyHalo.rotation.set(Math.PI * 0.40, 0.24, 0.18);
  skyHalo.position.y = 0.01;
  root.add(skyHalo);

  root.userData.update = (t, dt, anim) => {
    root.rotation.y = -0.28 + Math.sin(t * 0.48) * 0.22 + anim.spin + anim.tiltX * 0.42;
    root.rotation.x = 0.14 + anim.tiltY * 0.26;
    root.position.y = Math.sin(t * 0.92) * 0.028;

    const lift = anim.impulse * 0.04;
    for (let i = 0; i < wings.length; i += 1) {
      const wave = (Math.sin(t * 1.3 + i * 0.8) + 1) * 0.5;
      wings[i].position.y = wings[i].userData.baseY + wave * 0.008 + lift * 0.3;
    }
    spire.rotation.y = t * 1.1;
    spire.position.y = 0.46 + Math.sin(t * 1.7) * 0.032 + anim.impulse * 0.06;
    skyHalo.rotation.z = 0.18 + Math.sin(t * 0.55) * 0.14;
  };
  return root;
}

/** 5. 3-Shard Cut Crystal Cluster (Matches reference Image 4) */
function buildCrystalModel(mats) {
  const root = new THREE.Group();

  // Tall center hexagonal sapphire prism
  const mainShard = new THREE.Mesh(createSeamlessCrystalGeometry(0.185, 0.92, 6), mats.facetedCrystal);
  mainShard.rotation.z = 0.01;
  root.add(mainShard);

  // Glowing bright cyan-mint star core inside center prism
  const coreOrb = new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 18), mats.cyanCore);
  coreOrb.position.set(0, -0.02, 0);
  root.add(coreOrb);

  // Left secondary translucent icy-sapphire hexagonal shard
  const leftShard = new THREE.Mesh(createSeamlessCrystalGeometry(0.14, 0.56, 6), mats.facetedCrystal);
  leftShard.position.set(-0.20, -0.14, 0.08);
  leftShard.rotation.set(0.12, 0.35, 0.28);
  root.add(leftShard);

  // Right warm faceted champagne-gold crystal shard
  const rightShard = new THREE.Mesh(createSeamlessCrystalGeometry(0.115, 0.46, 6), mats.goldCrystal);
  rightShard.position.set(0.21, -0.15, -0.05);
  rightShard.rotation.set(-0.10, -0.25, -0.28);
  root.add(rightShard);

  // Slim brushed champagne-gold tilted orbital ring + 4-point diamond spark
  const ringGroup = new THREE.Group();
  ringGroup.rotation.set(1.26, -0.30, 0.12);
  const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.013, 12, 64), mats.champagneGold);
  const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.050, 0), mats.pearlMetal);
  spark.scale.set(0.75, 1.35, 0.75);
  spark.position.set(0.52, 0, 0);
  ringGroup.add(goldRing, spark);
  root.add(ringGroup);

  root.userData.update = (t, dt, anim) => {
    root.position.y = Math.sin(t * 1.0) * 0.036;
    root.rotation.y = t * 0.34 + anim.spin + anim.tiltX * 0.5;
    root.rotation.x = Math.sin(t * 0.62) * 0.09 + anim.tiltY * 0.35;

    coreOrb.scale.setScalar(1 + Math.sin(t * 2.2) * 0.10 + anim.impulse * 0.18);
    ringGroup.rotation.z = -t * 0.55;
    spark.rotation.y = t * 1.8;
  };
  return root;
}

/** 6. Parallel Kinetic Glass Waves & Satin Pearl (Matches reference Image 2) */
function buildFlowModel(mats) {
  const root = new THREE.Group();

  // Upper iridescent optical wave crest arching left-low to right-high
  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.54, -0.05, 0.08),
    new THREE.Vector3(-0.22, -0.04, 0.10),
    new THREE.Vector3(0.20, 0.34, 0.05),
    new THREE.Vector3(0.52, 0.14, 0.01),
  ]);
  const upperMod = (u) => 0.65 + 0.55 * Math.sin(Math.pow(u, 0.8) * Math.PI);
  const upperGlass = new THREE.Mesh(
    createSmoothRibbonGeometry(upperCurve, 64, 0.21, 0.056, upperMod, 0),
    mats.sapphireGlass
  );
  const upperPlatinumTrim = new THREE.Mesh(
    createSmoothRibbonGeometry(upperCurve, 64, 0.038, 0.030, upperMod, -0.075),
    mats.platinumMetal
  );
  root.add(upperGlass, upperPlatinumTrim);

  // Lower mirrored optical wave trough sweeping down & back up-right
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.52, -0.14, -0.02),
    new THREE.Vector3(-0.22, -0.32, 0.05),
    new THREE.Vector3(0.24, -0.02, 0.08),
    new THREE.Vector3(0.54, 0.04, -0.04),
  ]);
  const lowerMod = (u) => 0.65 + 0.55 * Math.sin(Math.pow(1 - u, 0.8) * Math.PI);
  const lowerGlass = new THREE.Mesh(
    createSmoothRibbonGeometry(lowerCurve, 64, 0.21, 0.056, lowerMod, 0),
    mats.sapphireGlass
  );
  const lowerGoldTrim = new THREE.Mesh(
    createSmoothRibbonGeometry(lowerCurve, 64, 0.038, 0.030, lowerMod, 0.075),
    mats.champagneGold
  );
  root.add(lowerGlass, lowerGoldTrim);

  // Central lustrous satin-silver pearl floating between the twin glass waves
  const centerPearl = new THREE.Mesh(new THREE.SphereGeometry(0.20, 32, 32), mats.pearlMetal);
  centerPearl.position.set(0, 0.01, 0.02);
  root.add(centerPearl);

  // Cyan glass bead riding top wave & champagne gold bead nestled along lower wave
  const cyanBead = new THREE.Mesh(new THREE.SphereGeometry(0.054, 18, 18), mats.cyanCore);
  const goldBead = new THREE.Mesh(new THREE.SphereGeometry(0.052, 18, 18), mats.champagneGold);
  root.add(cyanBead, goldBead);

  root.userData.update = (t, dt, anim) => {
    root.position.y = Math.sin(t * 0.95) * 0.034;
    root.rotation.y = Math.sin(t * 0.50) * 0.24 + anim.spin + anim.tiltX * 0.45;
    root.rotation.x = Math.cos(t * 0.44) * 0.10 + anim.tiltY * 0.34;

    centerPearl.position.y = 0.01 + Math.sin(t * 1.45) * 0.028;
    centerPearl.scale.setScalar(1 + anim.impulse * 0.10);

    // Smooth gentle oscillation along upper & lower wave surfaces
    const uCyan = 0.32 + Math.sin(t * 0.85) * 0.14;
    upperCurve.getPointAt(uCyan, _vec3A);
    cyanBead.position.set(_vec3A.x, _vec3A.y + 0.068, _vec3A.z + 0.04);

    const uGold = 0.68 - Math.sin(t * 0.85) * 0.14;
    lowerCurve.getPointAt(uGold, _vec3A);
    goldBead.position.set(_vec3A.x, _vec3A.y - 0.072, _vec3A.z + 0.04);
  };
  return root;
}

/** 7. 6-Point Branching Ice Snowflake Crystal (Matches reference Image 3) */
function buildWinterCrystalModel(mats) {
  const root = new THREE.Group();

  // Central brushed platinum hexagonal frame housing faceted cyan core gem
  const hexBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.085, 6), mats.platinumMetal);
  hexBezel.rotation.x = Math.PI * 0.5;
  hexBezel.rotation.y = Math.PI / 6;
  const centerGem = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.11, 6), mats.cyanCore);
  centerGem.rotation.x = Math.PI * 0.5;
  centerGem.rotation.y = Math.PI / 6;
  const gemCapFront = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.125, 0.032, 6), mats.cyanCore);
  gemCapFront.rotation.x = Math.PI * 0.5;
  gemCapFront.rotation.y = Math.PI / 6;
  gemCapFront.position.z = 0.070;
  root.add(hexBezel, centerGem, gemCapFront);

  // 6 symmetric crystal arms with paired chevron V-branches
  const spineGeo = createSeamlessCrystalGeometry(0.054, 0.42, 6);
  const branchGeo = createSeamlessCrystalGeometry(0.038, 0.21, 6);

  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.rotation.z = a;

    const spine = new THREE.Mesh(spineGeo, mats.facetedCrystal);
    spine.position.set(0, 0.34, 0);
    arm.add(spine);

    const branchL = new THREE.Mesh(branchGeo, mats.facetedCrystal);
    branchL.position.set(-0.088, 0.32, 0);
    branchL.rotation.z = 0.88;

    const branchR = new THREE.Mesh(branchGeo, mats.facetedCrystal);
    branchR.position.set(0.088, 0.32, 0);
    branchR.rotation.z = -0.88;

    arm.add(branchL, branchR);
    root.add(arm);
  }

  // Tilted brushed champagne-gold halo ring encircling the snowflake
  const goldHalo = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.014, 12, 64), mats.champagneGold);
  goldHalo.rotation.set(1.16, -0.34, 0.24);
  root.add(goldHalo);

  root.userData.update = (t, dt, anim) => {
    root.position.y = Math.sin(t * 1.05) * 0.032;
    root.rotation.z = t * 0.22 + anim.spin * 0.45;
    root.rotation.y = Math.sin(t * 0.62) * 0.28 + anim.tiltX * 0.45;
    root.rotation.x = Math.cos(t * 0.52) * 0.14 + anim.tiltY * 0.32;
    goldHalo.rotation.z = 0.24 + Math.sin(t * 0.7) * 0.22;
  };
  return root;
}

/** 8. Spatial Prism Magnifier Lens (Matches reference Image 8) */
function buildSearchModel(mats) {
  const root = new THREE.Group();

  // Centered optical magnifier sub-assembly shifted up-left so handle balances cleanly
  const mag = new THREE.Group();
  mag.position.set(-0.10, 0.12, 0);

  // Chunky brushed platinum outer lens bezel + recessed inner gold lip
  const bezel = new THREE.Mesh(createBeveledRingCollarGeometry(0.295, 0.365, 0.115, 0.016), mats.platinumMetal);
  const innerRim = new THREE.Mesh(createBeveledRingCollarGeometry(0.286, 0.305, 0.075, 0.008), mats.champagneGold);
  mag.add(bezel, innerRim);

  // Biconvex optical clear glass lens
  const lensGlass = new THREE.Mesh(new THREE.SphereGeometry(0.305, 36, 26), mats.clearGlass);
  lensGlass.scale.set(1, 1, 0.30);
  mag.add(lensGlass);

  // Glowing wireframe + solid faceted cyan octahedron prism inside lens glass
  const prismOctGeo = new THREE.OctahedronGeometry(0.145, 0);
  const prismCore = new THREE.Mesh(prismOctGeo, mats.cyanCore);
  const prismEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(prismOctGeo),
    new THREE.LineBasicMaterial({ color: 0xb5ffff, transparent: true, opacity: 0.85 })
  );
  prismCore.add(prismEdges);
  mag.add(prismCore);

  // Stepped champagne-gold ferrule collar + glossy sapphire glass capsule handle at -45 deg
  const handleArm = new THREE.Group();
  handleArm.rotation.z = -Math.PI * 0.75; // +Y points down-right at -45°

  const collarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.044, 24), mats.champagneGold);
  collarBase.position.y = 0.385;
  const collarRing = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.032, 24), mats.champagneGold);
  collarRing.position.y = 0.422;

  const glassHandle = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.25, 12, 24), mats.sapphireGlass);
  glassHandle.position.y = 0.60;
  const handleFilament = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.21, 8, 12), mats.cyanCore);
  handleFilament.position.y = 0.60;

  handleArm.add(collarBase, collarRing, glassHandle, handleFilament);
  mag.add(handleArm);
  root.add(mag);

  // Slanted cyan glass halo ring wrapping lens & collar + champagne-gold satellite bead
  const haloGroup = new THREE.Group();
  haloGroup.rotation.set(1.24, -0.32, 0.20);
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.013, 12, 72), mats.clearGlass);
  const goldBead = new THREE.Mesh(new THREE.SphereGeometry(0.042, 18, 18), mats.champagneGold);
  goldBead.position.set(0.56, 0, 0);
  haloGroup.add(haloRing, goldBead);
  root.add(haloGroup);

  root.userData.update = (t, dt, anim) => {
    root.position.y = Math.sin(t * 1.05) * 0.034;
    root.rotation.y = -0.22 + Math.sin(t * 0.56) * 0.24 + anim.spin + anim.tiltX * 0.46;
    root.rotation.x = 0.12 + anim.tiltY * 0.32;

    prismCore.rotation.y = t * 0.95;
    prismCore.scale.setScalar(1 + anim.impulse * 0.16);
    haloGroup.rotation.z = 0.20 + t * 0.42;
  };
  return root;
}

/** 9. Spatial Beacon (Connection / Error Gate, matched to the 8-model Platinum + Gold + Sapphire palette) */
function buildSignalModel(mats) {
  const root = new THREE.Group();

  const crystalCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.facetedCrystal);
  root.add(crystalCore);

  const goldCore = new THREE.Mesh(new THREE.SphereGeometry(0.105, 22, 22), mats.champagneGold);
  root.add(goldCore);

  const ring1Group = new THREE.Group();
  ring1Group.rotation.set(Math.PI * 0.34, 0.28, 0);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.020, 14, 60), mats.platinumMetal);
  ring1Group.add(ring1);
  root.add(ring1Group);

  const ring2Group = new THREE.Group();
  ring2Group.rotation.set(-Math.PI * 0.38, -0.24, 0.30);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.015, 12, 64), mats.clearGlass);
  const beaconNode = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 16), mats.cyanCore);
  beaconNode.position.set(0.56, 0, 0);
  ring2Group.add(ring2, beaconNode);
  root.add(ring2Group);

  root.userData.update = (t, dt, anim) => {
    root.position.y = Math.sin(t * 1.25) * 0.04;
    root.rotation.y = anim.spin + anim.tiltX * 0.48;
    root.rotation.x = anim.tiltY * 0.36;

    crystalCore.rotation.y = t * 0.72;
    goldCore.scale.setScalar(1 + Math.sin(t * 2.2) * 0.08 + anim.impulse * 0.16);
    ring1Group.rotation.z = t * 0.62;
    ring2Group.rotation.z = -t * 0.80;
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
  MODEL_FACTORIES.search = buildSearchModel;
  MODEL_FACTORIES.chill = buildFlowModel;
  MODEL_FACTORIES.exams = buildCrystalModel;
  MODEL_FACTORIES.calls = buildCallsModel;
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
  renderer.toneMappingExposure = 1.18;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  camera.position.set(0, 0.02, 3.15);
  camera.lookAt(0, 0, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
  roomEnv.dispose();
  pmrem.dispose();

  const hemiLight = new THREE.HemisphereLight(0xdcebff, 0x091326, 1.02);
  const keyLight = new THREE.DirectionalLight(0xfff4e2, 2.35);
  keyLight.position.set(3.2, 4.2, 3.8);
  const rimLight = new THREE.DirectionalLight(0x8bc2ff, 2.05);
  rimLight.position.set(-3.4, 2.2, -2.4);
  const accentLight = new THREE.PointLight(0x57e6ff, 1.55, 9, 1.5);
  accentLight.position.set(2.4, -1.8, 2.6);
  scene.add(hemiLight, keyLight, rimLight, accentLight);

  let theme = readThemePalette();
  const mats = createMaterialSet(theme, isSoftwareGl);

  const slots = new Map();
  const models = new Map();
  const BUFFER_DIM = MAX_CANVAS_DIM;
  renderer.setPixelRatio(1);
  renderer.setSize(BUFFER_DIM, BUFFER_DIM, false);
  renderer.setScissorTest(false);
  renderer.autoClear = false;

  let frameId = 0;
  let lastTime = performance.now();
  let disposed = false;

  const reducedMotionQuery = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReduced = Boolean(reducedMotionQuery && reducedMotionQuery.matches);

  function applyThemeToLights() {
    theme = readThemePalette();
    updateMaterialSet(mats, theme);
    const isLight = theme.appearance === 'light';
    hemiLight.color.setHex(isLight ? 0xffffff : 0xdcebff);
    hemiLight.groundColor.setHex(theme.deep);
    hemiLight.intensity = isLight ? 1.18 : 1.0;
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
    if (
      el.classList.contains('unic-topbar-mark') ||
      el.classList.contains('unic-brand-3d-slot') ||
      el.classList.contains('unic-footer-3d-slot')
    ) return 'ribbon';
    if (el.classList.contains('calls-hero-art')) return 'calls';
    if (el.classList.contains('exams-hero-art')) return 'exams';
    if (el.classList.contains('week-hero-art') || el.classList.contains('feedback-hero-art')) return 'flow';
    if (el.classList.contains('profile-hero-art')) return 'ribbon';
    if (el.classList.contains('sheet-3d-badge')) {
      const img = el.querySelector('img');
      return img && /crystal/i.test(img.getAttribute('src') || '') ? 'exams' : 'ribbon';
    }
    const img = el.querySelector('img');
    const src = (img && img.getAttribute('src')) || '';
    if (/campus/i.test(src)) return 'campus';
    if (/winter-crystal/i.test(src)) return 'winter-crystal';
    if (/crystal/i.test(src)) return 'exams';
    if (/flow/i.test(src)) return 'flow';
    if (/orbit/i.test(src)) return 'orbit';
    return 'ribbon';
  }

  function detectSlotFraming(el) {
    if (
      el.classList.contains('unic-topbar-mark') ||
      el.classList.contains('unic-brand-3d-slot') ||
      el.classList.contains('unic-footer-3d-slot') ||
      el.classList.contains('holiday-ornament') ||
      el.classList.contains('sheet-3d-badge')
    ) {
      return { z: 2.38 };
    }
    if (el.classList.contains('picker-campus-art')) return { z: 3.12 };
    if (el.classList.contains('cal-hero-stage')) return { z: 3.30 };
    if (el.classList.contains('hero-stage-back')) return { z: 3.10 };
    if (el.matches('[data-spatial-form]')) return { z: 2.95 };
    return { z: 3.02 };
  }

  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    if (theme.design === 'classic') return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 12 || rect.height < 12) return false;
    if (rect.bottom < -60 || rect.top > window.innerHeight + 60) return false;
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
    const framing = detectSlotFraming(host);
    const canvas = document.createElement('canvas');
    canvas.className = 'unic-3d-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const targetParent = host.matches('[data-spatial-form]')
      ? (host.querySelector('.sf-rig') || host)
      : host;
    targetParent.appendChild(canvas);

    const slot = {
      host,
      canvas,
      ctx: canvas.getContext('2d'),
      kind,
      framing,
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
    '.unic-brand-3d-slot',
    '.unic-footer-3d-slot',
    '.holiday-ornament',
  ].join(',');

  function refreshSlots() {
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

      const aspect = targetW / targetH;
      camera.position.z = aspect < 1 ? slot.framing.z / aspect : slot.framing.z;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      renderer.setViewport(0, 0, targetW, targetH);
      renderer.clear();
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

  let refreshQueued = false;
  const domObserver = new MutationObserver(() => {
    if (refreshQueued) return;
    refreshQueued = true;
    window.requestAnimationFrame(() => {
      refreshQueued = false;
      refreshSlots();
    });
  });
  domObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });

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
