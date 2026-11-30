// Sundial gear spirit critter (`critters/sundial-gear-spirit` — 星晷齿轮灵小怪物):
// 1. Idle (0.00..2.25s): Three nested openwork engraved & toothed gold armillary rings rotate across 3 axes around a deep swirling miniature cosmic nebula continuously raining golden stardust.
// 2. Eco Quirk (2.25..5.45s): Rings click & abruptly reverse counter-clockwise with translucent golden time-reversal afterimages & rewind arcs while stardust lifts back upward, pause motionless for 1 full second, then resume clockwise.
// 3. Move (5.45..7.45s): All outer gold rings snap co-planar with rotating wheel spokes into a blazing golden chariot wheel carrying the nebula hub fast across the floor, branding spaced glowing Roman-numeral clock medallions along its wake.
// 4. Attack & Starburst Hit (7.45..10.05s): Rings surge ahead & align into a 3-lens magnifying array as the central nebula collapses into a blinding white miniature sun, detonating a 360-degree golden starburst shockwave & tapered light-lances through the lenses that shatter `+68` into faceted cosmic star-shards.
// 5. KO (10.05..12.00s): Rings jam throwing sparks & fracture inch-by-inch into heavy beveled metal fragments, while the nebula collapses inward to a pinpoint star and shatters like glass into vanishing cosmic dust cleanly by 12.00s.
// Builds on ./astrolabe-eye.js, ./starlight-slime.js, ../holy/sunburst.js, ../arcane/chrono-gears.js, and ../moves/starfall-collapse.js
// (adapted from Sprite Fusion's open-source VFX, MIT License, Copyright (c) 2026 Hugo Duprez).
import {
  Particles,
  Bits,
  Lights,
  P,
  B,
  Rng,
  fit,
  flare,
  sparkle,
  clamp,
  smooth,
  seg,
  ease,
  lerp,
  tileFbm,
  TAU,
  WHITE,
} from "../../core/index.js";
import { shadow } from "./_lib.js";

export const meta = {
  name: "Sundial gear spirit",
  desc: "Three engraved gold armillary rings orbit a dusty nebula, reverse with golden afterimages, roll stamping Roman dials, focus a miniature sun starburst, then fracture and shatter.",
  tags: ["critter", "monster", "sundial", "armillary", "nebula", "starburst", "gold", "one-shot"],
  size: [320, 184],
  origin: [120, 140],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 8-step Sacred Armillary Gold & Sunburst Lance ramp
    palette: ["#241204", "#542a08", "#965010", "#d4841c", "#ffbe38", "#ffe778", "#fff9cc", "#ffffff"],
    // 6-step Deep Cosmic Nebula Void, Violet & Astral Cyan ramp
    nebula: ["#08061c", "#1a1044", "#441e88", "#883ee0", "#58c8ff", "#d4f6ff"],
    // 5-step Blazing Solar Core & Hot Sparks ramp
    solar: ["#781e06", "#d85012", "#ff9624", "#ffe458", "#ffffff"],
    seed: 37,
  },
};

const T_QUIRK = 2.25;
const T_REV = 2.42;
const T_PAUSE = 4.08;
const T_RESUME = 5.08;
const T_MOVE = 5.45;
const T_WHEEL = 5.72;
const T_BRAKE = 7.22;
const T_ATK = 7.45;
const T_LENS = 7.72;
const T_DET = 8.00;
const T_HIT = 8.05;
const T_POST = 9.55;
const T_KO = 10.05;
const T_RING_SNAP = 10.42;
const T_PINPOINT = 10.82;
const T_SHATTER = 11.12;
const T_END = meta.duration;

const X_IDLE = -68;
const CY_IDLE = -34;
const X_ATK = -14;
const CY_ATK = -36;
const X_HIT = 68;

const RING_R = [15.5, 20.6, 26.2];
const RING_W = [2.1, 2.4, 2.7];
const R_NEB_BASE = 11.2;

// Crisp Roman numerals (`XII`, `I`, `II`, `III`) rendered cleanly on stamped ground medallions
const ROMAN_STAMPS = [
  ["#.#.#####", ".#....#..", "#.#.#####"], // XII
  ["###", ".#.", "###"],                   // I
  ["#####", ".#.#.", "#####"],               // II
  ["#######", ".#.#.#.", "#######"],         // III
];

const LX = -0.54, LY = -0.66, LZ = 0.52;
const HX = -0.30, HY = -0.40, HZ = 0.87;

function basisFromEuler(rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const u1x = cy, u1y = sx * sy, u1z = cx * sy;
  const v1x = 0, v1y = cx, v1z = -sx;
  const n1x = -sy, n1y = sx * cy, n1z = cx * cy;
  return {
    U: [cz * u1x - sz * u1y, sz * u1x + cz * u1y, u1z],
    V: [-sz * v1y, cz * v1y, v1z],
    N: [cz * n1x - sz * n1y, sz * n1x + cz * n1y, n1z],
  };
}

function lerpAngle(a, b, u) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * u;
}

function clockPhaseAt(t) {
  if (t < T_QUIRK) return t * 1.15;
  if (t < T_REV) return T_QUIRK * 1.15;
  if (t < T_PAUSE) return T_QUIRK * 1.15 - (t - T_REV) * 2.55;
  if (t < T_RESUME) return T_QUIRK * 1.15 - (T_PAUSE - T_REV) * 2.55;
  return T_QUIRK * 1.15 - (T_PAUSE - T_REV) * 2.55 + (t - T_RESUME) * 1.25;
}

function spiritStateAt(t) {
  let x = X_IDLE;
  let cy = CY_IDLE;
  let nebR = R_NEB_BASE;
  let nebSpin = clockPhaseAt(Math.min(t, T_MOVE)) * 2.2;
  let sunHot = 0;
  let reverseK = 0;
  let pauseK = 0;
  let wheelMode = 0;
  let wheelSpin = 0;
  let lensMode = 0;
  let crackK = 0;
  let ringGone = false;
  let nebGone = false;

  const tau = clockPhaseAt(t);
  const baseAngles = [
    [0.52 + tau * 1.10, 0.45 + Math.sin(tau * 0.9) * 0.28, -0.30, tau * 1.4],
    [-0.58 + Math.cos(tau * 0.8) * 0.25, -0.40 + tau * 0.95, 0.48, -tau * 1.1 + 1.0],
    [0.44 + Math.sin(tau * 0.7) * 0.35, -0.52 + Math.cos(tau * 0.85) * 0.32, 0.22 + tau * 0.65, tau * 0.85 + 2.1],
  ];

  const rings = [0, 1, 2].map((i) => ({
    cx: x,
    cy,
    r: RING_R[i],
    w: RING_W[i],
    rx: baseAngles[i][0],
    ry: baseAngles[i][1],
    rz: baseAngles[i][2],
    spin: baseAngles[i][3],
    degrees: [20, 28, 36][i],
    hasTeeth: i === 2,
    crackK: 0,
    lensGlow: 0,
  }));

  if (t < T_QUIRK) {
    cy = CY_IDLE + Math.sin(t * TAU * 0.55) * 2.6;
    nebR = R_NEB_BASE + Math.sin(t * TAU * 1.1) * 0.5;
  } else if (t < T_MOVE) {
    const clickJolt = (t < T_REV ? Math.sin(seg(t, T_QUIRK, T_REV) * Math.PI) : 0) +
                      (t >= T_RESUME && t < T_RESUME + 0.16 ? Math.sin(seg(t, T_RESUME, T_RESUME + 0.16) * Math.PI) : 0);
    cy = CY_IDLE + Math.sin(t * TAU * 0.45) * 1.6 - clickJolt * 2.5;
    if (t >= T_REV && t < T_PAUSE) {
      reverseK = smooth(T_REV, T_REV + 0.15, t) * (1 - smooth(T_PAUSE - 0.12, T_PAUSE, t));
    }
    if (t >= T_PAUSE && t < T_RESUME) {
      pauseK = smooth(T_PAUSE, T_PAUSE + 0.1, t) * (1 - smooth(T_RESUME - 0.1, T_RESUME, t));
    }
    nebR = R_NEB_BASE + clickJolt * 0.9;
  } else if (t < T_ATK) {
    const mergeU = ease.outBack(seg(t, T_MOVE, T_WHEEL), 1.45);
    wheelMode = clamp(mergeU);
    if (t < T_WHEEL) {
      x = X_IDLE;
      cy = lerp(CY_IDLE, -RING_R[2], ease.inOutCubic(seg(t, T_MOVE, T_WHEEL)));
    } else if (t < T_BRAKE) {
      const u = seg(t, T_WHEEL, T_BRAKE);
      const glide = ease.inOutQuad(u);
      x = lerp(X_IDLE, X_ATK, glide);
      cy = -RING_R[2] - Math.abs(Math.sin(u * Math.PI * 10)) * 0.7;
      nebSpin += u * 26.0;
    } else {
      const u = seg(t, T_BRAKE, T_ATK);
      x = X_ATK;
      cy = lerp(-RING_R[2], CY_ATK, ease.outBack(u, 1.5));
      wheelMode = 1 - smooth(0, 1, u);
    }

    wheelSpin = t >= T_WHEEL ? seg(Math.min(t, T_BRAKE), T_WHEEL, T_BRAKE) * TAU * 4.5 : 0;
    const wheelRadii = [13.5, 19.8, 26.2];
    for (let i = 0; i < 3; i++) {
      rings[i].cx = x;
      rings[i].cy = cy;
      rings[i].r = lerp(RING_R[i], wheelRadii[i], wheelMode);
      rings[i].rx = lerpAngle(baseAngles[i][0], 0, wheelMode);
      rings[i].ry = lerpAngle(baseAngles[i][1], 0, wheelMode);
      rings[i].rz = lerpAngle(baseAngles[i][2], 0, wheelMode);
      rings[i].spin = baseAngles[i][3] + wheelSpin * (i === 1 ? 1.15 : 1.0);
    }
  } else if (t < T_KO) {
    x = X_ATK;
    cy = CY_ATK;
    const uAlign = ease.outBack(seg(t, T_ATK, T_LENS), 1.5);
    const postReturn = t >= T_POST ? ease.inOutCubic(seg(t, T_POST, T_KO)) : 0;
    lensMode = clamp(uAlign) * (1 - postReturn);

    if (t < T_DET) {
      const colU = ease.inCubic(seg(t, T_ATK + 0.08, T_DET));
      nebR = lerp(R_NEB_BASE, 4.0, colU);
      sunHot = colU;
      nebSpin += colU * 14.0;
    } else if (t < T_POST) {
      const dAge = t - T_DET;
      sunHot = Math.exp(-dAge * 1.8);
      nebR = lerp(4.2, R_NEB_BASE, ease.outBack(clamp(dAge / 0.9), 1.3));
      x = X_ATK - 4.5 * Math.exp(-dAge * 5.0) * Math.sin(Math.min(1, dAge / 0.14) * Math.PI);
    } else {
      nebR = R_NEB_BASE + Math.sin(t * 4) * 0.4;
    }

    const lensOffsets = [6, 20, 34];
    const lensRadii = [19.5, 16.5, 13.5];
    for (let i = 0; i < 3; i++) {
      rings[i].cx = lerp(x, X_ATK + lensOffsets[i], lensMode);
      rings[i].cy = cy;
      rings[i].r = lerp(RING_R[i], lensRadii[i], lensMode);
      rings[i].rx = lerpAngle(baseAngles[i][0], 0.14, lensMode);
      rings[i].ry = lerpAngle(baseAngles[i][1], 1.18, lensMode);
      rings[i].rz = lerpAngle(baseAngles[i][2], 0, lensMode);
      rings[i].spin = baseAngles[i][3] + (t - T_ATK) * (i % 2 ? -3.5 : 3.5) * lensMode;
      rings[i].lensGlow = lensMode * (0.4 + 0.6 * sunHot);
    }
  } else {
    x = X_ATK;
    cy = CY_ATK;
    if (t < T_RING_SNAP) {
      const u = seg(t, T_KO, T_RING_SNAP);
      x += Math.sin(t * 125) * 1.9 * u;
      cy += Math.cos(t * 110) * 1.4 * u;
      crackK = smooth(0.18, 0.95, u);
      for (let i = 0; i < 3; i++) {
        rings[i].cx = x;
        rings[i].cy = cy;
        rings[i].crackK = clamp(crackK * (1.2 - i * 0.12));
      }
      nebR = lerp(R_NEB_BASE, R_NEB_BASE * 0.72, u);
    } else {
      ringGone = true;
      if (t < T_SHATTER) {
        const u = seg(t, T_RING_SNAP, T_PINPOINT);
        nebR = t < T_PINPOINT ? lerp(R_NEB_BASE * 0.72, 1.5, ease.inCubic(u)) : 1.5 + Math.sin(t * 90) * 0.3;
        sunHot = clamp(0.4 + 0.6 * u);
      } else {
        nebGone = true;
      }
    }
  }

  for (let i = 0; i < 3; i++) {
    if (t >= T_MOVE && t < T_ATK) continue;
    if (t >= T_ATK && t < T_KO) continue;
    rings[i].cx = x;
    rings[i].cy = cy;
  }

  return { x, cy, nebR, nebSpin, sunHot, reverseK, pauseK, wheelMode, wheelSpin, lensMode, crackK, ringGone, nebGone, rings };
}

// Draw 3D openwork degree-marked & gear-toothed gold armillary ring (`half = -1` behind, `+1` front)
function drawArmillaryRing(p, ring, G, N, S, t, half, zBuf, idx, alpha = 1.0, ghostTint = false) {
  if (alpha <= 0.02) return;
  const { U, V, N: Norm } = basisFromEuler(ring.rx, ring.ry, ring.rz);
  const R = ring.r;
  const halfH = ring.w * 0.5;
  const steps = Math.max(76, Math.ceil(R * TAU * 1.8));
  const sheenAng = t * (idx === 1 ? -2.4 : 2.1) + idx * 1.9;

  for (let j = 0; j < steps; j++) {
    const th = (j / steps) * TAU;
    const ct = Math.cos(th), st = Math.sin(th);
    const nrx = ct * U[0] + st * V[0];
    const nry = ct * U[1] + st * V[1];
    const nrz = ct * U[2] + st * V[2];
    const zC = R * nrz;
    if (half < 0 && zC >= 0) continue;
    if (half > 0 && zC < 0) continue;

    const relAng = ((th - ring.spin) % TAU + TAU) % TAU;
    if (ring.crackK > 0.30) {
      let gap = false;
      for (let b = 0; b < 5; b++) {
        const ba = (b * TAU) / 5 + 0.3 + idx * 0.22;
        if (Math.abs(Math.atan2(Math.sin(relAng - ba), Math.cos(relAng - ba))) < 0.11 * ring.crackK) {
          gap = true;
          break;
        }
      }
      if (gap) continue;
    }

    const gearBump = ring.hasTeeth && Math.cos(relAng * 18) > 0.25 ? 1.35 : 0;
    const cx = ring.cx + (R + gearBump * 0.65) * nrx;
    const cy = ring.cy + (R + gearBump * 0.65) * nry;
    const diff = nrx * LX + nry * LY + nrz * LZ;
    const spec = Math.pow(Math.max(0, nrx * HX + nry * HY + nrz * HZ), 15);
    const chase = Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(th - sheenAng), Math.cos(th - sheenAng))) / 0.34);
    const depthFade = zC < 0 ? 0.78 : 1.0;

    const degStep = TAU / ring.degrees;
    const nearTick = Math.abs(((relAng % degStep) + degStep) % degStep - degStep * 0.5) > degStep * 0.36;

    for (let h = -halfH; h <= halfH + 0.01; h += 0.65) {
      const px = Math.round(cx + h * Norm[0]);
      const py = Math.round(cy + h * Norm[1]);
      const pz = zC + h * Norm[2];
      const zKey = (py + 256) * 1024 + (px + 256);
      if (alpha > 0.85) {
        const pzPrev = zBuf.get(zKey);
        if (pzPrev !== undefined && pzPrev > pz + 0.35) continue;
        zBuf.set(zKey, pz);
      }

      const isEdge = Math.abs(h) > halfH - 0.5;
      let I = (0.46 + 0.36 * diff + 0.50 * spec + 0.34 * chase) * depthFade;
      if (isEdge) I -= 0.22;
      if ((nearTick || gearBump > 0) && !isEdge) I += 0.18;

      let col;
      if (ghostTint) col = I > 0.6 ? G[5] : G[4];
      else if ((spec > 0.82 || chase > 0.85) && !isEdge && pz >= -1) col = WHITE;
      else if (I > 0.86) col = G[6];
      else if (I > 0.66) col = G[5];
      else if (I > 0.46) col = G[4];
      else if (I > 0.30) col = G[3];
      else if (I > 0.16) col = G[2];
      else col = G[1];

      p.blend(px, py, col, alpha);
    }

    if (!ghostTint && alpha > 0.9 && nrz > -0.35 && diff < 0.18) {
      p.blend(Math.round(cx + (halfH + 0.7) * Norm[0]), Math.round(cy + (halfH + 0.7) * Norm[1] + 0.5), G[0], 0.9);
    }
  }

  // Magnifying Array optical lens glow when aligned in Stage 4!
  if (!ghostTint && half > 0 && ring.lensGlow > 0.15) {
    for (let dy = -R * 0.82; dy <= R * 0.82; dy += 1) {
      for (let dx = -R * 0.45; dx <= R * 0.45; dx += 1) {
        const u = Math.hypot(dx / (R * 0.38), dy / (R * 0.82));
        if (u < 1.0) {
          p.blend(ring.cx + dx, ring.cy + dy, u < 0.45 ? WHITE : N[4], (1 - u) * 0.26 * ring.lensGlow);
        }
      }
    }
    p.glow(ring.cx, ring.cy, R * 1.15, S[3], 0.24 * ring.lensGlow);
  }
}

// Tapered Razor-Sharp `sunburst.js` Golden Light Ray (`金色光线破空感`)!
function drawTaperedSunRay(p, x0, y0, a, rStart, L, w0, G, alpha) {
  if (alpha <= 0.03) return;
  const ca = Math.cos(a), sa = Math.sin(a);
  const nx = -sa, ny = ca;
  const steps = Math.ceil(L * 1.3);
  for (let s = 0; s <= steps; s++) {
    const u = s / Math.max(1, steps);
    const dist = rStart + u * L;
    const px = x0 + ca * dist;
    const py = y0 + sa * dist;
    const w = w0 * (1 - u * 0.88);
    const aSeg = (u < 0.70 ? 1 : (1 - u) / 0.30) * alpha;
    for (let q = -w; q <= w; q += 0.65) {
      const col = Math.abs(q) < 0.45 ? (u < 0.45 ? WHITE : G[6]) : u < 0.35 ? G[5] : G[4];
      p.blend(px + nx * q, py + ny * q, col, aSeg);
    }
  }
  p.glow(x0 + ca * (rStart + L * 0.5), y0 + sa * (rStart + L * 0.5), 7, G[5], 0.20 * alpha);
}

// Draw the swirling miniature cosmic nebula core (`微缩璀璨星云`) or collapsed white sun!
function drawNebulaCore(p, st, N, S, G, t, seed) {
  if (st.nebGone) return;
  const cx = st.x;
  const cy = st.cy;
  const R = st.nebR;
  if (R < 0.8) return;

  const minX = Math.floor(cx - R - 1);
  const maxX = Math.ceil(cx + R + 1);
  const minY = Math.floor(cy - R - 1);
  const maxY = Math.ceil(cy + R + 1);

  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const dx = px - cx, dy = py - cy;
      const r = Math.hypot(dx, dy);
      if (r > R) continue;
      const nr = r / R;

      if (st.sunHot > 0.65) {
        const col = nr < 0.45 ? WHITE : nr < 0.72 ? S[3] : nr < 0.90 ? S[2] : S[1];
        p.blend(px, py, col, (1 - nr * nr * 0.25) * 0.98);
        continue;
      }

      const ang = Math.atan2(dy, dx);
      const spiral = ang - st.nebSpin - nr * 3.8;
      const arm = 0.5 + 0.5 * Math.cos(spiral * 2);
      const fbm = tileFbm(dx * 0.22 + st.nebSpin * 0.3, dy * 0.22, 0, 0, seed + 13, 2);
      const dens = (arm * 0.6 + fbm * 0.5) * (1 - nr * 0.62);

      let col;
      if (nr < 0.22) col = st.sunHot > 0.2 ? WHITE : N[5];
      else if (dens > 0.62) col = Math.cos(spiral) > 0 ? N[4] : N[3];
      else if (dens > 0.38) col = Math.cos(spiral) > 0 ? N[3] : N[2];
      else if (nr < 0.82) col = N[1];
      else col = N[0];

      const alpha = (1 - Math.pow(nr, 2.2) * 0.35) * 0.94;
      p.blend(px, py, col, alpha);
    }
  }

  if (st.sunHot < 0.7 && R > 4) {
    for (let s = 0; s < 8; s++) {
      const a = st.nebSpin * (s % 2 ? 0.6 : -0.5) + (s / 8) * TAU;
      const rr = R * (0.28 + ((s * 37) % 10) * 0.05);
      const sx = cx + Math.cos(a) * rr;
      const sy = cy + Math.sin(a) * rr;
      const tw = 0.5 + 0.5 * Math.sin(t * 8 + s * 2.1);
      if (tw > 0.35) p.blend(sx, sy, tw > 0.72 ? WHITE : s % 2 ? N[5] : G[5], tw);
    }
  }

  // Sharp pinpoint sparkle when collapsed in KO right before glass shatter!
  if (R <= 2.4 && st.sunHot > 0.6) {
    sparkle(p, cx, cy, 4.5, WHITE, N[4], 0.90);
  }

  p.glow(cx, cy, R * 1.9 + 6, st.sunHot > 0.5 ? WHITE : N[3], 0.40 + 0.40 * st.sunHot);
  p.glow(cx, cy, R * 1.2 + 3, st.sunHot > 0.5 ? S[3] : N[4], 0.32 + 0.32 * st.sunHot);
}

// Draw spaced, individually crisp glowing Roman-numeral clock floor medallion (`发光的罗马数字时钟印记`)!
function drawRomanMedallion(p, stamp, G, alpha) {
  if (alpha <= 0.03) return;
  const cx = stamp.x;
  const cy = 0.5;
  const rx = 8.2, ry = 3.0;

  // Dark bronze grounding plate so Roman numerals read distinctly against dark brick!
  for (let py = Math.floor(-ry); py <= Math.ceil(ry + 1); py++) {
    for (let px = Math.floor(cx - rx); px <= Math.ceil(cx + rx); px++) {
      if (Math.hypot((px - cx) / rx, (py - cy) / ry) <= 0.95) {
        p.blend(px, py, G[0], 0.68 * alpha);
      }
    }
  }

  const steps = 36;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU;
    p.blend(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, i % 3 === 0 ? WHITE : G[5], alpha * 0.92);
  }

  const glyph = ROMAN_STAMPS[stamp.idx % ROMAN_STAMPS.length];
  const gw = glyph[0].length;
  const ox = Math.round(cx - gw * 0.5);
  const oy = -1;
  for (let r = 0; r < glyph.length; r++) {
    for (let c = 0; c < gw; c++) {
      if (glyph[r][c] === "#") {
        p.blend(ox + c, oy + r * 0.85, WHITE, alpha);
      }
    }
  }
  p.glow(cx, 0, 12, G[4], 0.35 * alpha);
}

// Crisp faceted 4-point Cosmic Star Crystal Shard (`星辰碎片炸裂`)
function drawStarCrystalShard(p, x, y, r, rot, col, alpha) {
  if (alpha <= 0.03) return;
  for (let i = 0; i < 4; i++) {
    const a = rot + (i * Math.PI) / 2;
    const len = i % 2 === 0 ? r * 1.4 : r * 0.9;
    p.line(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, (u) => (u < 0.45 ? WHITE : col), alpha);
  }
  p.disc(x, y, Math.max(1.2, r * 0.38), WHITE, alpha * 0.92);
  p.glow(x, y, r * 2.2, col, 0.35 * alpha);
}

function drawSdfRing(p, cx, cy, r, sy, width, col, alpha, X0, X1, Y0, Y1) {
  if (r < 1 || alpha <= 0.02) return;
  const ry = Math.max(1.5, r * sy);
  const minX = Math.max(X0, Math.floor(cx - r - width - 1));
  const maxX = Math.min(X1, Math.ceil(cx + r + width + 1));
  const minY = Math.max(Y0, Math.floor(cy - ry - width - 1));
  const maxY = Math.min(Y1, Math.ceil(cy + ry + width + 1));
  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const nx = (px - cx) / r;
      const ny = (py - cy) / ry;
      const ell = Math.hypot(nx, ny);
      if (ell < 0.01) continue;
      const grad = Math.hypot(nx / r, ny / ry) / ell;
      const dPx = Math.abs(ell - 1.0) / Math.max(1e-4, grad);
      if (dPx < width) {
        p.blend(px, py, col, alpha * (1 - dPx / width));
      }
    }
  }
}

export function create(o) {
  const G = fit(o.palette, 8);
  const N = fit(o.nebula, 6);
  const S = fit(o.solar, 5);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const [CW, CH] = meta.size;
  const [OX, OY] = meta.origin;
  const X0 = -OX + 4, X1 = CW - OX - 4, Y0 = -OY + 4, Y1 = CH - OY - 4;

  const ps = new Particles({
    rng: R,
    ground: floor,
    sparks: [WHITE, G[6], G[5], S[3], G[3]],
    haze: N[4],
  });
  const bits = new Bits({ ground: floor });
  const lights = new Lights();
  const zBuf = new Map();

  const revGhosts = [];
  const romanStamps = [];
  let lastStampX = -999;

  // Stage 4 Attack: 18 starburst sunlight lances — both 360-degree sunburst rays (`sunburst.js`) & piercing lens beams!
  const sunRays = Array.from({ length: 18 }, (_, i) => {
    const forwardBias = i < 8;
    const a = forwardBias
      ? -0.45 + (i / 7) * 0.90 + R.range(-0.04, 0.04)
      : (i / 10) * TAU + R.range(-0.1, 0.1);
    return {
      a,
      forward: forwardBias,
      speed: forwardBias ? R.range(240, 320) : R.range(150, 230),
      len: forwardBias ? R.range(26, 44) : R.range(18, 32),
      thick: i % 2 === 0 ? 1.8 : 1.1,
      delay: (i % 4) * 0.02,
    };
  });

  // Faceted Cosmic Star-Shards (`命中的星辰碎片炸裂结果特效`) exploding out of X_HIT = +68!
  const hitStarShards = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * TAU + R.range(-0.16, 0.16);
    const sp = R.range(38, 118);
    return {
      x: X_HIT,
      y: -28,
      vx: Math.cos(a) * sp * 1.15,
      vy: Math.sin(a) * sp * 0.72 - 22,
      r: R.range(2.6, 4.8),
      rot: R.range(0, TAU),
      vrot: R.sign() * R.range(5, 11),
      col: i % 3 === 0 ? G[5] : i % 3 === 1 ? N[4] : N[5],
      bounces: 0,
    };
  });

  const brokenArcs = [];

  let t = 0;
  let dustAcc = 0;
  let revGhostAcc = 0;
  let rollAcc = 0;
  let clickDone = false;
  let resumeDone = false;
  let detDone = false;
  let hitDone = false;
  let koJamAcc = 0;
  let ringSnapDone = false;
  let glassShatterDone = false;

  return {
    update(dt) {
      t += dt;
      const st = spiritStateAt(t);

      // 1. IDLE & POST-RESUME: Shimmering cascade of golden stardust rain (`不断洒落下金色的星尘粒子`)!
      if ((t < T_QUIRK || (t >= T_RESUME && t < T_MOVE) || (t >= T_POST && t < T_KO)) && !st.nebGone) {
        dustAcc += dt * 36;
        while (dustAcc >= 1) {
          dustAcc -= 1;
          ps.spawn(
            R.chance(0.50) ? P.STAR : P.MOTE,
            st.x + R.range(-11, 11),
            st.cy + R.range(-6, 8),
            R.range(-8, 8),
            R.range(16, 38),
            R.range(0.55, 1.05),
            R.pick([WHITE, G[6], G[5], N[4]]),
            R.range(0.9, 1.7)
          );
        }
      }

      // 2. ECO QUIRK: Click -> Counter-clockwise ghost trails & upward-rewinding stardust -> 1s pause -> Resume CW!
      if (!clickDone && t >= T_QUIRK + 0.04) {
        clickDone = true;
        lights.add(X_IDLE, CY_IDLE, 40, G[5], 0.74, 0.24);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU;
          ps.spawn(P.SPARK, X_IDLE + Math.cos(a) * 18, CY_IDLE + Math.sin(a) * 18, Math.cos(a) * 58, Math.sin(a) * 58, 0.24);
        }
      }
      if (t >= T_REV && t < T_PAUSE) {
        revGhostAcc += dt * 11;
        if (revGhostAcc >= 1) {
          revGhostAcc -= 1;
          revGhosts.push({ rings: st.rings.map((rg) => ({ ...rg })), age: 0, max: 0.48 });
        }
        if (R.chance(28 * dt)) {
          ps.spawn(
            P.MOTE,
            X_IDLE + R.range(-20, 20),
            -R.range(2, 16),
            R.range(-5, 5),
            -R.range(22, 48),
            R.range(0.45, 0.75),
            R.pick([G[6], G[5], WHITE]),
            1.2
          );
        }
      }
      if (!resumeDone && t >= T_RESUME) {
        resumeDone = true;
        lights.add(X_IDLE, CY_IDLE, 36, G[5], 0.68, 0.22);
      }
      for (let i = revGhosts.length - 1; i >= 0; i--) {
        revGhosts[i].age += dt;
        if (revGhosts[i].age >= revGhosts[i].max) revGhosts.splice(i, 1);
      }

      // 3. MOVE: Spaced glowing Roman-numeral clock medallions (`18 px` clean spacing!) along y = 0!
      if (t >= T_WHEEL && t < T_BRAKE) {
        if (st.x - lastStampX >= 17.5) {
          lastStampX = st.x;
          romanStamps.push({
            x: st.x,
            idx: romanStamps.length,
            age: 0,
            max: 1.95,
          });
        }
        rollAcc += dt * 46;
        while (rollAcc >= 1) {
          rollAcc -= 1;
          ps.spawn(P.SPARK, st.x - 4, -1, -R.range(50, 105), -R.range(16, 48), R.range(0.18, 0.34));
          if (R.chance(0.5)) {
            ps.spawn(P.MOTE, st.x - 8, R.range(-32, -4), -R.range(28, 70), R.range(-10, 10), 0.38, G[6], 1.2);
          }
        }
      }
      for (let i = romanStamps.length - 1; i >= 0; i--) {
        romanStamps[i].age += dt;
        if (romanStamps[i].age >= romanStamps[i].max) romanStamps.splice(i, 1);
      }

      // 4. ATTACK: Inward collapse motes -> Golden Starburst Detonation -> Star-Shard Impact at +68!
      if (t >= T_ATK && t < T_DET) {
        if (R.chance(58 * dt)) {
          const a = R.range(0, TAU), dist = R.range(20, 44);
          const sx = X_ATK + Math.cos(a) * dist;
          const sy = CY_ATK + Math.sin(a) * dist;
          ps.spawn(P.STREAK, sx, sy, (X_ATK - sx) * 5.2, (CY_ATK - sy) * 5.2, 0.22, R.pick([WHITE, G[5], N[4]]), 1);
        }
      }

      if (!detDone && t >= T_DET) {
        detDone = true;
        lights.add(X_ATK + 24, CY_ATK, 78, WHITE, 0.98, 0.24);
        lights.add(X_ATK + 24, CY_ATK, 98, G[5], 0.94, 0.78);
        for (let i = 0; i < 46; i++) {
          const a = R.range(0, TAU);
          const sp = R.range(80, 235);
          ps.spawn(P.SPARK, X_ATK + 20, CY_ATK, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.24, 0.58));
        }
      }

      if (!hitDone && t >= T_HIT) {
        hitDone = true;
        lights.add(X_HIT, -28, 82, G[5], 0.96, 0.75);
        lights.add(X_HIT, -28, 58, N[4], 0.90, 0.85);
        lights.add(X_HIT, -28, 34, WHITE, 0.95, 0.18);

        for (let i = 0; i < 44; i++) {
          const a = R.range(0, TAU);
          const sp = R.range(48, 178);
          bits.add({
            kind: B.SHARD,
            x: X_HIT + R.range(-4, 4),
            y: -28 + R.range(-4, 4),
            vx: Math.cos(a) * sp * 1.15,
            vy: Math.sin(a) * sp * 0.8 - R.range(30, 85),
            g: 0.75,
            drag: 0.42,
            bounce: 0.34,
            life: R.range(0.75, 1.38),
            a: R.range(0, TAU),
            va: R.range(-20, 20),
            s: R.range(1.8, 3.8),
            c: R.pick([WHITE, G[6], N[4], N[5]]),
          });
        }
        for (let i = 0; i < 30; i++) {
          const a = R.range(0, TAU);
          const sp = R.range(36, 132);
          ps.spawn(P.STAR, X_HIT, -28, Math.cos(a) * sp, Math.sin(a) * sp - 12, R.range(0.45, 0.95), R.pick([WHITE, G[6], N[4], N[5]]), R.range(1.2, 2.4));
        }
      }

      if (t >= T_HIT && t < T_KO) {
        for (const hs of hitStarShards) {
          hs.vy += 320 * dt;
          hs.x = clamp(hs.x + hs.vx * dt, X0 + 8, X1 - 8);
          hs.y += hs.vy * dt;
          hs.rot += hs.vrot * dt;
          if (hs.y >= -2) {
            hs.y = -2;
            if (Math.abs(hs.vy) > 20 && hs.bounces < 3) {
              hs.bounces++;
              hs.vy = -hs.vy * 0.45;
              hs.vx *= 0.65;
              hs.vrot *= 0.6;
            } else {
              hs.vy = 0;
              hs.vx *= Math.max(0, 1 - 6 * dt);
              hs.vrot *= Math.max(0, 1 - 6 * dt);
            }
          }
        }
      }

      // 5. KO: Jam sparks -> 15 heavy beveled broken metal chunks -> pinpoint glass shatter!
      if (t >= T_KO && t < T_RING_SNAP) {
        koJamAcc += dt * 44;
        while (koJamAcc >= 1) {
          koJamAcc -= 1;
          const a = R.range(0, TAU);
          ps.spawn(P.SPARK, X_ATK + Math.cos(a) * 19, CY_ATK + Math.sin(a) * 19, Math.cos(a) * R.range(42, 115), Math.sin(a) * R.range(30, 95), R.range(0.18, 0.36));
        }
      }

      if (!ringSnapDone && t >= T_RING_SNAP) {
        ringSnapDone = true;
        lights.add(X_ATK, CY_ATK, 54, G[5], 0.88, 0.24);
        for (let m = 0; m < 3; m++) {
          const rM = RING_R[m];
          for (let s = 0; s < 5; s++) {
            const ang = (s / 5) * TAU + m * 0.4;
            const dx = Math.cos(ang) * rM;
            const dy = Math.sin(ang) * rM;
            brokenArcs.push({
              x: X_ATK + dx,
              y: CY_ATK + dy * 0.72,
              vx: clamp(dx * 2.2 + R.range(-24, 24), -75, 75),
              vy: dy * 1.2 - R.range(10, 48),
              rot: ang,
              vrot: R.sign() * R.range(5, 11),
              r: rM * 0.46,
              span: 1.05,
              bounces: 0,
            });
          }
        }
        for (let i = 0; i < 24; i++) {
          const a = R.range(0, TAU);
          ps.spawn(P.SPARK, X_ATK, CY_ATK, Math.cos(a) * R.range(55, 145), Math.sin(a) * R.range(45, 125), 0.30);
        }
      }

      if (!glassShatterDone && t >= T_SHATTER) {
        glassShatterDone = true;
        lights.add(X_ATK, CY_ATK, 70, N[4], 0.96, 0.48);
        lights.add(X_ATK, CY_ATK, 44, WHITE, 0.95, 0.18);
        for (let i = 0; i < 42; i++) {
          const a = R.range(0, TAU);
          const sp = R.range(34, 132);
          bits.add({
            kind: B.SHARD,
            x: X_ATK,
            y: CY_ATK,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp * 0.75 - R.range(18, 56),
            g: 0.68,
            drag: 0.48,
            bounce: 0.25,
            life: R.range(0.45, 0.80),
            a: R.range(0, TAU),
            va: R.range(-20, 20),
            s: R.range(1.6, 3.2),
            c: R.pick([WHITE, N[5], N[4], N[3]]),
          });
        }
        for (let i = 0; i < 30; i++) {
          const a = R.range(0, TAU);
          const sp = R.range(18, 86);
          ps.spawn(P.STAR, X_ATK, CY_ATK, Math.cos(a) * sp, Math.sin(a) * sp - 14, R.range(0.35, 0.72), R.pick([WHITE, N[5], N[4]]), R.range(1.0, 2.0));
        }
      }

      for (const ba of brokenArcs) {
        ba.vy += 480 * dt;
        ba.x = clamp(ba.x + ba.vx * dt, X0 + 10, X1 - 10);
        ba.y += ba.vy * dt;
        ba.rot += ba.vrot * dt;
        if (ba.y >= -1.5) {
          ba.y = -1.5;
          if (Math.abs(ba.vy) > 25 && ba.bounces < 3) {
            ba.bounces++;
            ba.vy = -ba.vy * 0.42;
            ba.vx *= 0.68;
            ba.vrot *= 0.62;
          } else {
            ba.vy = 0;
            ba.vx *= Math.max(0, 1 - 7 * dt);
            ba.vrot *= Math.max(0, 1 - 7 * dt);
          }
        }
      }

      bits.update(dt);
      for (let i = bits.list.length - 1; i >= 0; i--) {
        if (t > T_END - 0.14 || bits.list[i].x < X0 + 6 || bits.list[i].x > X1 - 6) bits.list.splice(i, 1);
      }
      ps.update(dt);
      if (t >= T_END - 0.08) ps.list.length = 0;
      cullParticles(ps, X0, Y0, X1, Y1);
      lights.update(dt);
    },

    drawBack(p) {
      if (t >= T_END - 0.02) return;
      const st = spiritStateAt(t);

      if (!st.nebGone) {
        shadow(p, st.x, 1, 16, 2.5, G[0], 0.52);
        p.glow(st.x, 0, 22, st.sunHot > 0.5 ? S[3] : N[3], 0.22);
      }

      // Stage 2 Quirk: Translucent golden time-reversal ring afterimages + counter-clockwise time-rewind ribbons!
      for (const gh of revGhosts) {
        const a = (1 - gh.age / gh.max) * 0.48;
        for (let i = 0; i < 3; i++) {
          drawArmillaryRing(p, gh.rings[i], G, N, S, t, 0, zBuf, i, a, true);
        }
      }
      if (st.reverseK > 0.05) {
        for (let k = 0; k < 2; k++) {
          const arcBase = -t * 5.2 + k * Math.PI;
          for (let s = 0; s < 16; s++) {
            const u = s / 16;
            const a = arcBase + u * 1.1;
            const r = 30.5 + k * 2.5;
            p.blend(st.x + Math.cos(a) * r, st.cy + Math.sin(a) * r, u < 0.25 ? WHITE : G[5], (1 - u) * 0.72 * st.reverseK);
          }
        }
      }

      // Stage 3 Move: Distinct spaced glowing Roman-numeral clock medallions (`17.5px` apart)!
      const stampFadeAll = 1 - smooth(T_KO, T_RING_SNAP + 0.2, t);
      for (const rs of romanStamps) {
        const a = (1 - smooth(0.50, 1.0, rs.age / rs.max)) * 0.94 * stampFadeAll;
        drawRomanMedallion(p, rs, G, a);
      }

      if (!st.ringGone) {
        zBuf.clear();
        for (let i = 2; i >= 0; i--) {
          drawArmillaryRing(p, st.rings[i], G, N, S, t, -1, zBuf, i, 1.0, false);
        }
      }

      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 0.02) return;
      const st = spiritStateAt(t);

      // 1. Central swirling cosmic nebula core (or collapsed white sun / KO pinpoint!)
      drawNebulaCore(p, st, N, S, G, t, o.seed);

      // 2. Rotating Chariot Wheel Spokes connecting the 3 rings during Stage 3 Move!
      if (st.wheelMode > 0.25 && !st.ringGone) {
        for (let s = 0; s < 6; s++) {
          const a = st.wheelSpin + (s / 6) * TAU;
          const x0 = st.x + Math.cos(a) * (st.nebR + 1);
          const y0 = st.cy + Math.sin(a) * (st.nebR + 1);
          const x1 = st.x + Math.cos(a) * 25.5;
          const y1 = st.cy + Math.sin(a) * 25.5;
          p.line(x0, y0, x1, y1, G[5], 0.92 * st.wheelMode);
          p.line(x0, y0 + 1, x1, y1 + 1, G[2], 0.72 * st.wheelMode);
        }
      }

      // 3. Front halves (`z >= 0`) of the 3 openwork gold armillary rings
      if (!st.ringGone) {
        zBuf.clear();
        for (let i = 0; i < 3; i++) {
          drawArmillaryRing(p, st.rings[i], G, N, S, t, 1, zBuf, i, 1.0, false);
        }
      }

      // 4. Stage 4 Attack: Tapered `sunburst.js` Golden Rays (`金色光线破空感`) + Focused Magnifier Beam + Starburst Shockwave!
      if (t >= T_DET && t < T_KO) {
        const q = t - T_DET;
        if (q < 0.36) {
          const fk = 1 - q / 0.36;
          flare(p, X_ATK + 24, CY_ATK, 52 * fk, fk * 0.96, [S[2], G[4], G[6], WHITE]);
        }

        // Focused high-energy golden starburst beam threading through the 3 magnifying lenses straight to X_HIT (`8.00..8.34s`)!
        if (q < 0.34) {
          const bk = 1 - q / 0.34;
          p.beam(X_ATK + 4, CY_ATK, X_HIT, -28, 3.8 * bk + 1.0, (u) => (u > 0.6 || bk > 0.65 ? WHITE : G[5]), 0.95 * bk);
          p.glowLine(X_ATK + 4, CY_ATK, X_HIT, -28, 12, G[5], 0.36 * bk);
        }

        // Expanding devastating golden starburst shockwave rings!
        if (q < 0.78) {
          const su = q / 0.78;
          const rWave = 14 + 114 * ease.outCubic(su);
          const wf = (1 - su) * 0.96;
          drawSdfRing(p, X_ATK + 24, CY_ATK, rWave, 0.85, 2.8, su < 0.25 ? WHITE : G[5], wf, X0, X1, Y0, Y1);
          drawSdfRing(p, X_ATK + 24, CY_ATK, rWave * 0.76, 0.85, 1.5, G[4], wf * 0.72, X0, X1, Y0, Y1);
        }

        // Tapered golden sunlight rays (`sunburst.js` style) slicing radially & forward across air!
        for (const sr of sunRays) {
          const rAge = q - sr.delay;
          if (rAge < 0 || rAge > 0.48) continue;
          const ru = rAge / 0.48;
          const x0 = X_ATK + 24;
          const y0 = CY_ATK;
          const dist = 10 + rAge * sr.speed;
          if (x0 + Math.cos(sr.a) * dist > X1 - 6 || y0 + Math.sin(sr.a) * dist < Y0 + 6 || y0 + Math.sin(sr.a) * dist > Y1 - 6) continue;
          const aRay = (1 - smooth(0.45, 1.0, ru)) * 0.96;
          drawTaperedSunRay(p, x0, y0, sr.a, Math.max(8, dist - sr.len), sr.len, sr.thick * 1.4, G, aRay);
        }
      }

      // 5. Stage 4 Impact: Faceted Cosmic Star-Crystal Shards (`命中的星辰碎片炸裂结果特效`) at `+68`!
      if (t >= T_HIT && t < T_KO) {
        const dtH = t - T_HIT;
        if (dtH < 0.40) {
          const fk = 1 - dtH / 0.40;
          flare(p, X_HIT, -28, 46 * fk, fk * 0.95, [N[3], G[5], WHITE]);
        }
        if (dtH < 0.82) {
          const hu = dtH / 0.82;
          drawSdfRing(p, X_HIT, -28, 12 + 48 * ease.outCubic(hu), 1.0, 2.2, hu < 0.25 ? WHITE : N[4], (1 - hu) * 0.94, X0, X1, Y0, Y1);
          drawSdfRing(p, X_HIT, 0.5, 10 + 50 * ease.outCubic(hu), 0.24, 1.8, G[5], (1 - hu) * 0.88, X0, X1, Y0, Y1);
        }
        const shardFade = 1 - smooth(0.85, 1.45, dtH);
        if (shardFade > 0.03) {
          for (const hs of hitStarShards) {
            drawStarCrystalShard(p, hs.x, hs.y, hs.r, hs.rot, hs.col, shardFade * 0.96);
          }
        }
      }

      // 6. Stage 5 KO: Heavy Beveled Golden Metal Ring Chunks + Pinpoint Glass Shatter!
      const koFade = 1 - smooth(T_END - 0.55, T_END - 0.08, t);
      if (koFade > 0.02) {
        for (const ba of brokenArcs) {
          const n = 18;
          for (let i = 0; i <= n; i++) {
            const a = ba.rot - ba.span * 0.5 + (i / n) * ba.span;
            const px = ba.x + Math.cos(a) * ba.r;
            const py = ba.y + Math.sin(a) * ba.r * 0.6;
            p.blend(px, py + 1.3, G[0], koFade * 0.90);
            p.blend(px, py - 0.8, i % 4 === 0 ? WHITE : G[5], koFade * 0.96);
            p.blend(px, py, i % 3 === 0 ? G[5] : G[4], koFade * 0.96);
          }
        }
      }

      if (t >= T_SHATTER && t < T_SHATTER + 0.26) {
        const sk = 1 - (t - T_SHATTER) / 0.26;
        flare(p, X_ATK, CY_ATK, 38 * sk, sk * 0.96, [N[3], N[5], WHITE]);
        drawSdfRing(p, X_ATK, CY_ATK, 6 + 34 * (1 - sk), 1.0, 2.0, N[5], sk * 0.92, X0, X1, Y0, Y1);
      }

      for (const b of bits.list) {
        const bf = clamp(b.life / 0.35) * (t > T_END - 0.5 ? koFade : 1);
        p.disc(b.x, b.y, b.s * 0.72, b.c || N[4], bf);
        p.blend(Math.round(b.x), Math.round(b.y), WHITE, bf * 0.90);
      }

      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}

function cullParticles(ps, x0, y0, x1, y1) {
  const L = ps.list;
  for (let i = L.length - 1; i >= 0; i--) {
    const q = L[i];
    const r = (q.size || 2) * 1.8 + 4;
    if (q.x - r < x0 || q.x + r > x1 || q.y - r < y0 || q.y + r > y1) {
      L.splice(i, 1);
    }
  }
}
