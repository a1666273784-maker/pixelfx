// Void embroidery needle critter (`critters/void-embroidery-needle` — 虚空绣花针小怪物):
// 1. Idle (0.00..2.20s): A giant hovering mithril needle with an active rotating crimson cyclops eye in its eye-aperture and a windless undulating neon-crimson energy thread trailing behind.
// 2. Eco Quirk (2.20..5.60s): The needle fluidly curves its slender tip overhead along an anchored spine arc to scratch its crimson eye gently, springs straight, then weaves its rear red thread into a glowing crimson bowknot and snaps it undone.
// 3. Move (5.60..8.20s): "Sewing the Earth" — true tangential needle-axis dive path: vaults high, dives tip-first into soil, burrows horizontally underground, and bursts back out with its red thread pulling through each puncture hole and cinching into glowing X-seams across y = 0.
// 4. Attack (8.20..10.95s): Crimson eye surges as the needle executes supersonic Z-pattern air-pierces leaving red-white aurora slash trails, tightens its thread into a 3D geometric cutting web, then detonates in a monumental blood-crimson burst.
// 5. KO (10.95..13.00s): Glowing cracks fracture the mithril shaft and snap it cleanly into three clattering pieces while the neon-red thread loses tension and scatters into floating crimson fluff motes vanishing cleanly by 13.00s.
// Builds on ./eyeball.js, ../moves/flurry-cross-slash.js, ../shadow/crimson-vortex.js, and ../melee/sword-slash.js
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
  clamp,
  smooth,
  seg,
  ease,
  lerp,
  TAU,
  WHITE,
} from "../../core/index.js";
import { shadow } from "./_lib.js";

export const meta = {
  name: "Void embroidery needle",
  desc: "A giant mithril needle with a crimson eye bends to scratch its eye and tie a thread bow, sews glowing X-seams across the floor, weaves a 3D Z-pierce web blast, then snaps in three.",
  tags: ["critter", "monster", "needle", "thread", "eye", "crimson", "mithril", "one-shot"],
  size: [320, 184],
  origin: [148, 140],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 7-step Cool Mirror-Polished Mithril Steel ramp
    palette: ["#0b0e18", "#1f273c", "#42537a", "#6e88b8", "#a8c6f0", "#dceeff", "#ffffff"],
    // 7-step Neon Void-Crimson & Blood-Energy Thread/Eye ramp
    crimson: ["#1c0208", "#500612", "#940c20", "#dc1834", "#ff465c", "#ff98a8", "#ffffff"],
    seed: 53,
  },
};

const T_QUIRK = 1.70;
const T_SCRATCH_END = 3.50;
const T_BOW_TIE = 4.48;
const T_BOW_YANK = 4.82;
const T_MOVE = 5.05;
const T_ATK = 7.55;
const T_ZPIERCE0 = 7.75;
const T_WEB_LOCK = 8.37;
const T_WEB_DET = 8.97;
const T_KO = 10.15;
const T_SNAP = 10.53;
const T_END = meta.duration;

const X_IDLE = -66;
const Y_IDLE = -34;
const X_ATK = 16;
const Y_ATK = -46;

const NEEDLE_LEN = 40;
const MOVE_SAMPLES = 18;

const Z_VERTS = [
  [-60, -86], [86, -94], [-68, -22], [92, -46],
  [-50, -104], [68, -14], [-74, -56], [96, -78],
  [-32, -12], [50, -106], [-64, -96], [82, -18],
  [2, -62],   [16, -46],
];

const WEB_EDGES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12],
  [0, 2], [1, 3], [0, 6], [4, 7], [2, 8], [5, 11], [6, 10], [7, 11], [3, 9], [8, 12], [1, 9], [5, 12],
];

// Anchored integral-angle spline for the needle (`s` in [-1..1]):
// At `bend = 0`, exact straight line centered at `(cx, cy)`.
// As `bend` increases, the eye-end (`s = -0.62`, `u = 0.19`) remains smoothly anchored in space
// while curvature concentrates along the slender mid/tip shaft (`u > 0.22`) so the needle tip bends
// gracefully up and overhead like a supple silver fencing foil to touch the eye rim!
function sampleNeedleSpine(cx, cy, baseAng, bend, s) {
  if (Math.abs(bend) < 0.002) {
    const d = s * (NEEDLE_LEN * 0.5);
    return {
      x: cx + Math.cos(baseAng) * d,
      y: cy + Math.sin(baseAng) * d,
      tx: Math.cos(baseAng),
      ty: Math.sin(baseAng),
    };
  }
  const N = 28;
  const uTarget = clamp((s + 1) * 0.5, 0, 1);
  const eyeU = 0.19;
  const ds = NEEDLE_LEN / N;
  const thetaAt = (u) => {
    const w = Math.max(0, u - 0.18) / 0.82;
    return baseAng + bend * Math.pow(w, 1.32);
  };

  // Integrate from u = 0 to u = 1 with origin at needle eye (u = eyeU) positioned cleanly at straight-pose eye
  const ptsX = new Float64Array(N + 1);
  const ptsY = new Float64Array(N + 1);
  for (let i = 1; i <= N; i++) {
    const uMid = (i - 0.5) / N;
    const th = thetaAt(uMid);
    ptsX[i] = ptsX[i - 1] + Math.cos(th) * ds;
    ptsY[i] = ptsY[i - 1] + Math.sin(th) * ds;
  }
  // Anchor eye (`u = eyeU`) to stay exactly where the straight eye sits (`(cx, cy) - 0.62*(L/2)`)
  const eyeIdx = eyeU * N;
  const i0 = Math.floor(eyeIdx), ef = eyeIdx - i0;
  const curEyeX = lerp(ptsX[i0], ptsX[Math.min(N, i0 + 1)], ef);
  const curEyeY = lerp(ptsY[i0], ptsY[Math.min(N, i0 + 1)], ef);
  const anchorEyeX = cx + Math.cos(baseAng) * (-0.62 * NEEDLE_LEN * 0.5);
  const anchorEyeY = cy + Math.sin(baseAng) * (-0.62 * NEEDLE_LEN * 0.5);

  const shiftX = anchorEyeX - curEyeX;
  const shiftY = anchorEyeY - curEyeY;

  const tIdx = uTarget * N;
  const k0 = Math.min(N - 1, Math.floor(tIdx)), kf = tIdx - k0;
  const th = thetaAt(uTarget);
  return {
    x: lerp(ptsX[k0], ptsX[k0 + 1], kf) + shiftX,
    y: lerp(ptsY[k0], ptsY[k0 + 1], kf) + shiftY,
    tx: Math.cos(th),
    ty: Math.sin(th),
  };
}

// Smooth sweeping "Sewing the Earth" trajectory (`u` in [0..1]):
// Starts cleanly near X_IDLE (-76) and sweeps 122px forward to +46 across 2.5 wide 48px stitches,
// vaulting majestically high to y = -38 and cleanly plunging/burrowing to y = +14 underground.
function moveCoursePos(u) {
  const uc = clamp(u, 0, 1);
  const x = lerp(-76, 46, uc);
  const entry = smooth(0.0, 0.10, uc);
  const exit = smooth(0.86, 1.0, uc);
  const phi = uc * TAU * 2.5 + 0.08;
  const waveY = -12.0 - Math.cos(phi) * 26.0;
  let y = lerp(Y_IDLE, waveY, entry);
  y = lerp(y, -28, exit);
  return [x, y];
}

function moveCoursePose(u) {
  const eps = 0.008;
  const [x0, y0] = moveCoursePos(Math.max(0, u - eps));
  const [x1, y1] = moveCoursePos(Math.min(1, u + eps));
  const [x, y] = moveCoursePos(u);
  const ang = Math.atan2(y1 - y0, x1 - x0);
  return { x, y, ang };
}

function needleStateAt(t) {
  let x = X_IDLE;
  let cy = Y_IDLE;
  let ang = -0.34;
  let bend = 0;
  let eyeLook = [0, 0];
  let eyeBlink = 0;
  let eyeRage = 0;
  let bowAlpha = 0;
  let bowPull = 0;
  let crackK = 0;
  let snapped = false;
  let hiddenNeedle = false;
  let zProgress = -1;
  let webTight = 0;

  if (t < T_QUIRK) {
    const u = t / T_QUIRK;
    // Complete full integer cycles (`sin(TAU * k) = 0`) so end of Idle matches next frame seamlessly!
    cy = Y_IDLE + Math.sin(u * TAU * 1.5) * 2.5;
    ang = -0.34 + Math.sin(u * TAU * 1.0) * 0.08;
    const lookIdx = Math.floor(t * 1.8) % 3;
    eyeLook = lookIdx === 0 ? [1.6, -0.4] : lookIdx === 1 ? [-1.5, 0.5] : [0.2, -1.1];
    if (t > 1.32 && t < 1.48) eyeBlink = Math.sin(((t - 1.32) / 0.16) * Math.PI);
  } else if (t < T_MOVE) {
    if (t < T_SCRATCH_END) {
      // Smooth fluid bend-scratch (`1.80s`):
      // 0.00..0.18: gentle anticipation nod & eye squint
      // 0.16..0.46: supple elastic foil-bend overhead (`bend: 0 -> -4.35 rad`, ~16 frames!)
      // 0.46..0.76: slow adorable back-and-forth eye itch rub
      // 0.76..1.00: graceful springy uncoil with light tail whip back to horizontal
      const u = seg(t, T_QUIRK, T_SCRATCH_END);
      const flexUp = ease.inOutCubic(smooth(0.12, 0.45, u));
      const flexBack = ease.inOutCubic(smooth(0.72, 0.98, u));
      const flexAmt = flexUp * (1 - flexBack);
      const rub = Math.sin((u - 0.44) * Math.PI * 6.5) * smooth(0.42, 0.50, u) * (1 - smooth(0.70, 0.78, u));
      const springOvershoot = Math.sin((u - 0.92) * Math.PI * 3.0) * 0.25 * smooth(0.90, 0.96, u) * (1 - smooth(0.96, 1.0, u));

      bend = -4.25 * flexAmt + 0.18 * rub + springOvershoot;
      const settleDown = smooth(0, 0.20, u) * (1 - smooth(0.84, 1.0, u));
      ang = -0.34 - 0.26 * settleDown;
      cy = Y_IDLE + 2.0 * settleDown - 3.5 * flexAmt + rub * 1.2;
      eyeBlink = 0.55 * flexAmt;
      eyeLook = [lerp(0.2, 1.4, flexAmt), -0.5 * flexAmt];
    } else if (t < T_BOW_TIE) {
      const u = seg(t, T_SCRATCH_END, T_BOW_TIE);
      const env = Math.sin(u * Math.PI);
      const orbitA = u * TAU * 1.5;
      x = X_IDLE + Math.cos(orbitA) * 14 * env;
      cy = Y_IDLE + Math.sin(orbitA) * 11 * env;
      ang = -0.34 + orbitA * env * 0.45;
      bowAlpha = smooth(0.28, 0.72, u);
      eyeLook = [-1.4, 0.6];
    } else if (t < T_BOW_YANK) {
      const u = seg(t, T_BOW_TIE, T_BOW_YANK);
      const pullCurve = Math.sin(u * Math.PI);
      x = X_IDLE + pullCurve * 20;
      cy = Y_IDLE - pullCurve * 3;
      ang = lerp(-0.34, 0.02, pullCurve);
      bowAlpha = 1 - smooth(0.32, 0.72, u);
      bowPull = smooth(0.12, 0.78, u);
    } else {
      const u = seg(t, T_BOW_YANK, T_MOVE);
      // Smooth turn-ready lift heading cleanly toward Move start tangent!
      const enterP = moveCoursePose(0);
      x = lerp(X_IDLE, enterP.x, ease.inOutCubic(u));
      cy = lerp(Y_IDLE, enterP.y, ease.inOutCubic(u));
      ang = lerp(-0.34, enterP.ang, ease.inOutCubic(u));
    }
  } else if (t < T_ATK) {
    const u = seg(t, T_MOVE, T_ATK);
    const mp = moveCoursePose(u);
    x = mp.x;
    cy = mp.y;
    ang = mp.ang;
    eyeLook = [1.5, Math.sin(u * TAU * 2.75) * 1.2];
  } else if (t < T_KO) {
    const moveEnd = moveCoursePose(1.0);
    if (t < T_ZPIERCE0) {
      const u = seg(t, T_ATK, T_ZPIERCE0);
      x = lerp(moveEnd.x, Z_VERTS[0][0], ease.inOutCubic(u));
      cy = lerp(moveEnd.y, Z_VERTS[0][1], ease.inOutCubic(u));
      ang = lerp(moveEnd.ang, 0.15, ease.inOutCubic(u));
      eyeRage = smooth(0, 1, u);
    } else if (t < T_WEB_LOCK) {
      const zu = seg(t, T_ZPIERCE0, T_WEB_LOCK);
      const scaled = zu * (Z_VERTS.length - 1);
      const idx = Math.min(Z_VERTS.length - 2, Math.floor(scaled));
      const f = scaled - idx;
      const p0 = Z_VERTS[idx], p1 = Z_VERTS[idx + 1];
      x = lerp(p0[0], p1[0], f);
      cy = lerp(p0[1], p1[1], f);
      ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      eyeRage = 1.0;
      zProgress = scaled;
    } else if (t < T_WEB_DET) {
      x = X_ATK + 2;
      cy = Y_ATK;
      ang = -0.36 + Math.sin(t * 32) * 0.05;
      eyeRage = 1.0;
      zProgress = Z_VERTS.length - 1;
      webTight = smooth(T_WEB_LOCK, T_WEB_DET, t);
    } else {
      const dAge = t - T_WEB_DET;
      const rec = Math.exp(-dAge * 3.5);
      x = X_ATK - 16 * Math.sin(clamp(dAge / 0.35) * Math.PI * 0.5) * (1 - smooth(0.4, 1.1, dAge));
      cy = Y_ATK + 4 + 3 * Math.sin(t * 3.5);
      ang = -0.35 - 0.3 * rec;
      eyeRage = rec;
    }
  } else {
    x = X_ATK;
    cy = Y_ATK + 10;
    ang = -0.28;
    if (t < T_SNAP) {
      const ku = seg(t, T_KO, T_SNAP);
      x += Math.sin(t * 115) * 2.0 * ku;
      cy += Math.cos(t * 95) * 1.5 * ku;
      crackK = smooth(0.08, 0.96, ku);
      eyeRage = 0.6 * (1 - ku);
    } else {
      snapped = true;
      hiddenNeedle = true;
    }
  }

  return { x, cy, ang, bend, eyeLook, eyeBlink, eyeRage, bowAlpha, bowPull, crackK, snapped, hiddenNeedle, zProgress, webTight };
}

function drawMithrilNeedle(p, st, Mt, Cr, X0, X1, Y0, Y1) {
  if (st.hiddenNeedle) return;

  const samples = 52;
  const spine = [];
  for (let i = 0; i <= samples; i++) {
    const s = -1 + (i / samples) * 2;
    const pt = sampleNeedleSpine(st.x, st.cy, st.ang, st.bend, s);
    let r;
    if (s < -0.78) r = lerp(1.0, 4.4, ease.outCubic((s + 1.0) / 0.22));
    else if (s < -0.45) r = 4.4;
    else {
      const tipU = (s + 0.45) / 1.45;
      r = lerp(4.0, 0.45, Math.pow(tipU, 0.78));
    }
    spine.push({ ...pt, s, r });
  }

  for (let i = 0; i < spine.length; i++) {
    const sp = spine[i];
    if (sp.y > 0.8) continue;
    const nx = -sp.ty, ny = sp.tx;
    const isSocket = sp.s > -0.82 && sp.s < -0.42;

    for (let q = -sp.r - 0.8; q <= sp.r + 0.8; q += 0.55) {
      const px = Math.round(sp.x + nx * q);
      const py = Math.round(sp.y + ny * q);
      if (py > 0 || px < X0 || px > X1 || py < Y0 || py > Y1) continue;

      const edge = Math.abs(q) > sp.r - 0.45;
      if (isSocket && Math.abs(q) < 2.4 && Math.abs(sp.s + 0.62) < 0.13) continue;

      if (st.crackK > 0.05) {
        const nearBreak1 = Math.abs(sp.s + 0.24) < 0.055 * st.crackK;
        const nearBreak2 = Math.abs(sp.s - 0.34) < 0.055 * st.crackK;
        if (nearBreak1 || nearBreak2) {
          p.px(px, py, st.crackK > 0.55 ? WHITE : Cr[4]);
          continue;
        }
      }

      if (edge) {
        p.px(px, py, Mt[0]);
      } else {
        const litDir = -(nx * 0.55 + ny * 0.75);
        const sideU = (q / Math.max(0.5, sp.r)) * (litDir >= 0 ? 1 : -1);
        let col;
        if (sideU > 0.42 || Math.abs(q) < 0.55) col = sp.s > 0.55 ? WHITE : Mt[5];
        else if (sideU > 0.0) col = Mt[4];
        else if (sideU > -0.45) col = Mt[3];
        else col = Mt[2];
        p.px(px, py, col);
      }
    }
  }

  const eyePos = sampleNeedleSpine(st.x, st.cy, st.ang, st.bend, -0.62);
  if (eyePos.y <= 0.8 && eyePos.x >= X0 && eyePos.x <= X1) {
    const er = 3.1;
    const minX = Math.max(X0, Math.floor(eyePos.x - er - 1)), maxX = Math.min(X1, Math.ceil(eyePos.x + er + 1));
    const minY = Math.max(Y0, Math.floor(eyePos.y - er - 1)), maxY = Math.min(0, Math.ceil(eyePos.y + er + 1));
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = px - eyePos.x, dy = py - eyePos.y;
        const d = Math.hypot(dx, dy);
        if (d > er) continue;
        if (st.eyeBlink > 0.3 && Math.abs(dy) > er * (1 - st.eyeBlink * 0.85)) {
          p.px(px, py, Mt[1]);
          continue;
        }
        const ix = dx - st.eyeLook[0] * 0.55;
        const iy = dy - st.eyeLook[1] * 0.55;
        const ir = Math.hypot(ix, iy);
        let col;
        if (Math.abs(ix) < 0.65 && Math.abs(iy) < 1.65) {
          col = st.eyeRage > 0.7 ? WHITE : Cr[0];
        } else if (ir < 1.8) {
          col = st.eyeRage > 0.4 ? Cr[5] : Cr[4];
        } else if (d < er - 0.6) {
          col = Cr[3];
        } else {
          col = Cr[1];
        }
        p.px(px, py, col);
      }
    }
    if (st.eyeBlink < 0.4) {
      p.px(Math.round(eyePos.x - 1), Math.round(eyePos.y - 1), WHITE);
    }
    p.glow(eyePos.x, eyePos.y, 13 + 8 * st.eyeRage, Cr[4], 0.55 + 0.45 * st.eyeRage);
  }

  const tipPos = spine[spine.length - 1];
  if (tipPos.y <= 0.4 && tipPos.x >= X0 + 4 && tipPos.x <= X1 - 4) {
    p.glow(tipPos.x, tipPos.y, 8, st.eyeRage > 0.5 ? Cr[4] : Mt[5], 0.35 + 0.35 * st.eyeRage);
  }
}

function drawEnergyThread(p, st, pts, Cr, alpha, X0, X1, Y0, Y1, clipAboveGround = false) {
  if (alpha <= 0.02 || pts.length < 2) return;
  for (let i = 1; i < pts.length; i++) {
    let ax = clamp(pts[i - 1][0], X0 + 4, X1 - 4), ay = clamp(pts[i - 1][1], Y0 + 4, Y1 - 4);
    let bx = clamp(pts[i][0], X0 + 4, X1 - 4), by = clamp(pts[i][1], Y0 + 4, Y1 - 4);
    if (clipAboveGround && ay > 0.5 && by > 0.5) continue;
    if (clipAboveGround) {
      ay = Math.min(ay, 0.5);
      by = Math.min(by, 0.5);
    }
    const u = i / pts.length;
    const fadeTail = 1 - smooth(0.68, 1.0, u);
    const segA = alpha * fadeTail;
    if (segA <= 0.03) continue;
    p.glowLine(ax, ay, bx, by, 5, Cr[3], 0.25 * segA);
    p.line(ax, ay, bx, by, u < 0.25 ? Cr[5] : Cr[4], segA);
  }

  if (st.bowAlpha > 0.04) {
    const knot = pts[Math.min(pts.length - 1, 7)] || [st.x - 18, st.cy + 6];
    const kx = clamp(knot[0], X0 + 16, X1 - 16), ky = clamp(knot[1], Y0 + 12, -10);
    const scaleLoop = 7.4 + st.bowPull * 4.0;
    for (let side = -1; side <= 1; side += 2) {
      for (let k = 0; k <= 20; k++) {
        const a = (k / 20) * TAU;
        const lx = kx + side * (3.2 + Math.cos(a) * scaleLoop * 0.58);
        const ly = ky + Math.sin(a) * scaleLoop * 0.44 - 1.5;
        p.blend(lx, ly, side < 0 && k < 7 ? WHITE : Cr[4], st.bowAlpha * 0.96);
        p.blend(lx, ly + 0.8, Cr[3], st.bowAlpha * 0.80);
      }
      p.line(kx, ky, kx + side * 5.2, ky + 7.5, Cr[4], st.bowAlpha * 0.94);
    }
    p.disc(kx, ky, 2.0, WHITE, st.bowAlpha * 0.96);
    p.glow(kx, ky, 15, Cr[4], 0.60 * st.bowAlpha);
  }
}

function drawCrossStitch(p, cx, Cr, alpha) {
  if (alpha <= 0.03) return;
  const rx = 6.8, ry = 2.6;
  p.line(cx - rx, -ry + 0.9, cx + rx, ry + 0.9, Cr[0], alpha * 0.85);
  p.line(cx - rx, ry + 0.9, cx + rx, -ry + 0.9, Cr[0], alpha * 0.85);
  p.line(cx - rx, -ry, cx + rx, ry, Cr[4], alpha);
  p.line(cx - rx, ry, cx + rx, -ry, Cr[4], alpha);
  p.blend(cx, 0, WHITE, alpha);
  p.glow(cx, 0, 12, Cr[3], 0.45 * alpha);
}

function drawCrimsonSpike(p, cx, cy, a, r0, r1, w0, Cr, alpha, X0, X1, Y0, Y1) {
  if (alpha <= 0.03 || r1 <= r0 + 3) return;
  const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
  const tipX = clamp(cx + ca * r1, X0 + 2, X1 - 2);
  const tipY = clamp(cy + sa * r1, Y0 + 2, Y1 - 2);
  const bx = clamp(cx + ca * r0, X0 + 2, X1 - 2);
  const by = clamp(cy + sa * r0, Y0 + 2, Y1 - 2);
  p.tri(
    clamp(bx + nx * w0, X0 + 2, X1 - 2), clamp(by + ny * w0, Y0 + 2, Y1 - 2),
    clamp(bx - nx * w0, X0 + 2, X1 - 2), clamp(by - ny * w0, Y0 + 2, Y1 - 2),
    tipX, tipY, Cr[3], alpha
  );
  p.line(bx, by, tipX, tipY, WHITE, alpha * 0.94);
}

function drawSdfRing(p, cx, cy, r, sy, thick, col, alpha, X0, X1, Y0, Y1) {
  if (r < 1.5 || alpha <= 0.02) return;
  const ry = Math.max(1.5, r * sy);
  const minX = Math.max(X0, Math.floor(cx - r - thick - 1));
  const maxX = Math.min(X1, Math.ceil(cx + r + thick + 1));
  const minY = Math.max(Y0, Math.floor(cy - ry - thick - 1));
  const maxY = Math.min(Y1, Math.ceil(cy + ry + thick + 1));
  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const nx = (px - cx) / r, ny = (py - cy) / ry;
      const ell = Math.hypot(nx, ny);
      if (ell < 0.02) continue;
      const grad = Math.hypot(nx / r, ny / ry) / ell;
      const dPx = Math.abs(ell - 1.0) / Math.max(1e-4, grad);
      if (dPx < thick) p.blend(px, py, col, alpha * (1 - dPx / thick));
    }
  }
}

export function create(o) {
  const Mt = fit(o.palette, 7);
  const Cr = fit(o.crimson, 7);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const [CW, CH] = meta.size;
  const [OX, OY] = meta.origin;
  const X0 = -OX + 4, X1 = CW - OX - 4, Y0 = -OY + 4, Y1 = CH - OY - 4;

  const ps = new Particles({
    rng: R,
    ground: floor,
    sparks: [WHITE, Cr[5], Cr[4], Cr[3]],
    haze: Cr[3],
  });
  const bits = new Bits({ ground: floor });
  const lights = new Lights();

  const threadPts = Array.from({ length: MOVE_SAMPLES }, (_, i) => [
    clamp(X_IDLE - 18 - i * 2.0, X0 + 6, X1 - 6),
    Y_IDLE + 7 + Math.sin(i * 0.45) * 4.5,
  ]);
  const floorStitches = [];
  let lastStitchX = -105;

  const brokenPieces = [];
  const fluffMotes = [];

  let t = 0;
  let scratchSparkAcc = 0;
  let bowPopDone = false;
  let prevNeedleAbove = true;
  let atkFlareDone = false;
  let lastZVertex = -1;
  let webLockDone = false;
  let webDetDone = false;
  let snapDone = false;
  let koCrackAcc = 0;

  const webVert = (idx, tight) => {
    const [vx, vy] = Z_VERTS[idx];
    return [lerp(vx, X_ATK, tight * 0.14), lerp(vy, Y_ATK, tight * 0.14)];
  };

  return {
    update(dt) {
      t += dt;
      const st = needleStateAt(t);

      // Update tail thread:
      // During Move (`T_MOVE..T_ATK`), connect the needle tail smoothly back to the latest earth-stitch hole
      // along a graceful diagonal silk tension curve (never kinking stiffly above air)!
      if (!st.snapped) {
        const tail = sampleNeedleSpine(st.x, st.cy, st.ang, st.bend, -0.96);
        if (t >= T_MOVE && t < T_ATK) {
          const prevStitch = floorStitches.length > 0
            ? floorStitches[floorStitches.length - 1].x
            : clamp(tail.x - 32, X0 + 16, X1 - 16);
          const anchorX = Math.min(prevStitch, tail.x - 20);
          const anchorY = -0.5;
          const tailVisY = Math.min(tail.y, 0);
          for (let i = 0; i < threadPts.length; i++) {
            const u = i / (threadPts.length - 1);
            const px = lerp(tail.x, anchorX, u);
            const arcLift = tail.y < -2 ? Math.sin(u * Math.PI) * 6.0 * clamp(-tail.y / 32) : 0;
            const py = lerp(tailVisY, anchorY, Math.pow(u, 0.78)) - arcLift;
            threadPts[i][0] = clamp(px, X0 + 6, X1 - 6);
            threadPts[i][1] = clamp(py, Y0 + 6, 0.5);
          }
        } else {
          threadPts[0][0] = clamp(tail.x, X0 + 6, X1 - 6);
          threadPts[0][1] = clamp(tail.y, Y0 + 8, 0);
          for (let i = 1; i < threadPts.length; i++) {
            const prev = threadPts[i - 1];
            const cur = threadPts[i];
            const waveY = Math.sin(t * 5.2 - i * 0.55) * 38 * dt;
            const waveX = Math.cos(t * 3.8 - i * 0.48) * 12 * dt;
            const tx = clamp(prev[0] - Math.cos(st.ang) * 1.9 + waveX, X0 + 8, X1 - 8);
            const ty = clamp(prev[1] - Math.sin(st.ang) * 1.9 + waveY, Y0 + 8, -1.0);
            cur[0] = lerp(cur[0], tx, Math.min(1, dt * 15));
            cur[1] = lerp(cur[1], ty, Math.min(1, dt * 15));
          }
        }
      }

      if (t < T_QUIRK && R.chance(14 * dt)) {
        const pt = threadPts[R.int(2, threadPts.length - 1)];
        ps.spawn(P.MOTE, pt[0], pt[1], R.range(-10, 6), R.range(-14, 10), 0.48, R.pick([Cr[4], Cr[5]]), 0.9);
      }

      if (t >= T_QUIRK + 0.72 && t < T_SCRATCH_END - 0.42) {
        scratchSparkAcc += dt * 14;
        while (scratchSparkAcc >= 1) {
          scratchSparkAcc -= 1;
          const ep = sampleNeedleSpine(st.x, st.cy, st.ang, st.bend, -0.62);
          ps.spawn(P.STAR, ep.x + R.range(-3, 3), ep.y + R.range(-3, 3), R.range(-20, 20), -R.range(8, 28), 0.34, R.pick([WHITE, Cr[5]]), 0.95);
        }
      }
      if (!bowPopDone && t >= T_BOW_TIE + 0.14) {
        bowPopDone = true;
        const knot = threadPts[7];
        lights.add(knot[0], knot[1], 36, Cr[4], 0.88, 0.22);
        for (let i = 0; i < 16; i++) {
          const a = R.range(0, TAU);
          ps.spawn(P.SPARK, knot[0], knot[1], Math.cos(a) * R.range(38, 105), Math.sin(a) * R.range(38, 105), 0.28);
        }
      }

      // Move: Ground Entry/Exit Puncture Sparks + Crimson X-Seam Stitches
      if (t >= T_MOVE && t < T_ATK) {
        const tipNow = sampleNeedleSpine(st.x, st.cy, st.ang, st.bend, 0.95);
        const nowAbove = tipNow.y <= 0;
        if (nowAbove !== prevNeedleAbove) {
          prevNeedleAbove = nowAbove;
          lights.add(tipNow.x, -1, 26, Cr[4], 0.78, 0.20);
          for (let k = 0; k < 12; k++) {
            ps.spawn(P.SPARK, tipNow.x, -1, R.range(-55, 55), -R.range(30, 88), 0.26);
          }
        }
        // Leave glowing X cross-stitches cleanly behind the tail along y = 0
        const stitchX = st.x - 16;
        if (stitchX - lastStitchX >= 17.5 && stitchX >= X0 + 20) {
          lastStitchX = stitchX;
          floorStitches.push({ x: stitchX, age: 0, max: 3.4 });
        }
      }
      for (let i = floorStitches.length - 1; i >= 0; i--) {
        floorStitches[i].age += dt;
        if (floorStitches[i].age >= floorStitches[i].max) floorStitches.splice(i, 1);
      }

      if (!atkFlareDone && t >= T_ATK + 0.08) {
        atkFlareDone = true;
        lights.add(st.x, st.cy, 44, Cr[4], 0.92, 0.20);
      }

      if (t >= T_ZPIERCE0 && t < T_WEB_LOCK) {
        const vIdx = Math.floor(st.zProgress);
        if (vIdx > lastZVertex && vIdx < Z_VERTS.length) {
          lastZVertex = vIdx;
          const [vx, vy] = Z_VERTS[vIdx];
          lights.add(vx, vy, 34, Cr[4], 0.85, 0.22);
          for (let k = 0; k < 8; k++) {
            const a = R.range(0, TAU);
            ps.spawn(P.SPARK, vx, vy, Math.cos(a) * R.range(50, 145), Math.sin(a) * R.range(50, 145), 0.22);
          }
        }
      }

      if (!webLockDone && t >= T_WEB_LOCK) {
        webLockDone = true;
        lights.add(X_ATK, Y_ATK, 78, Cr[3], 0.82, 0.45);
      }

      if (!webDetDone && t >= T_WEB_DET) {
        webDetDone = true;
        lights.add(X_ATK, Y_ATK, 128, Cr[4], 1.0, 0.78);
        lights.add(X_ATK, Y_ATK, 68, WHITE, 0.98, 0.22);
        lights.add(X_ATK, -2, 85, Cr[3], 0.82, 0.78);

        for (const [vx, vy] of Z_VERTS) {
          for (let k = 0; k < 8; k++) {
            const a = R.range(0, TAU), sp = R.range(50, 195);
            ps.spawn(k % 2 ? P.SPARK : P.STAR, vx, vy, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.35, 0.85), R.pick([WHITE, Cr[5], Cr[4], Cr[3]]), R.range(1.2, 2.3));
          }
        }
        for (let i = 0; i < 42; i++) {
          const a = R.range(0, TAU), sp = R.range(60, 200);
          bits.add({
            kind: B.SHARD, x: X_ATK + R.range(-20, 20), y: Y_ATK + R.range(-20, 20),
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 35,
            g: 0.72, drag: 0.40, bounce: 0.32, life: R.range(0.58, 1.02),
            a: R.range(0, TAU), va: R.range(-18, 18), s: R.range(1.9, 3.8), c: R.pick([WHITE, Cr[5], Cr[4], Cr[3]]),
          });
        }
      }

      if (t >= T_KO && t < T_SNAP) {
        koCrackAcc += dt * 32;
        while (koCrackAcc >= 1) {
          koCrackAcc -= 1;
          ps.spawn(P.SPARK, st.x + R.range(-10, 10), st.cy + R.range(-10, 10), R.range(-65, 65), R.range(-65, 45), 0.22);
        }
      }

      if (!snapDone && t >= T_SNAP) {
        snapDone = true;
        lights.add(st.x, st.cy, 62, Cr[4], 0.92, 0.35);
        lights.add(st.x, st.cy, 36, WHITE, 0.95, 0.14);

        const specs = [
          { s: -0.62, len: 13, isEye: true, vx: -28, vy: -32, vrot: -4.2 },
          { s: 0.05,  len: 13, isEye: false, vx: 6, vy: -52, vrot: 6.5 },
          { s: 0.68,  len: 12, isTip: true, vx: 34, vy: -24, vrot: 5.1 },
        ];
        for (const sp of specs) {
          const pSeg = sampleNeedleSpine(st.x, st.cy, st.ang, st.bend, sp.s);
          brokenPieces.push({
            x: pSeg.x,
            y: pSeg.y,
            vx: sp.vx,
            vy: sp.vy,
            rot: st.ang,
            vrot: sp.vrot,
            len: sp.len,
            isEye: !!sp.isEye,
            isTip: !!sp.isTip,
            bounces: 0,
          });
        }

        for (let i = 0; i < 80; i++) {
          const pt = threadPts[i % threadPts.length];
          const a = R.range(0, TAU);
          const sp = R.range(16, 102);
          fluffMotes.push({
            x: clamp(pt[0] + R.range(-16, 12), X0 + 10, X1 - 10),
            y: clamp(pt[1] + R.range(-12, 12), Y0 + 10, -2),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp * 0.7 - R.range(8, 36),
            r: R.range(1.4, 2.7),
            col: R.pick([Cr[5], Cr[4], Cr[3]]),
            age: 0,
            max: R.range(0.80, 1.48),
            ph: R.range(0, TAU),
          });
        }
      }

      for (const bp of brokenPieces) {
        bp.vy += 420 * dt;
        bp.x = clamp(bp.x + bp.vx * dt, X0 + 12, X1 - 12);
        bp.y += bp.vy * dt;
        bp.rot += bp.vrot * dt;
        if (bp.y >= -2) {
          bp.y = -2;
          if (Math.abs(bp.vy) > 25 && bp.bounces < 2) {
            bp.bounces++;
            bp.vy = -bp.vy * 0.36;
            bp.vx *= 0.65;
            bp.vrot *= 0.55;
          } else {
            bp.vy = 0;
            bp.vx *= Math.max(0, 1 - 7 * dt);
            bp.vrot *= Math.max(0, 1 - 9 * dt);
            bp.rot = lerp(bp.rot, Math.round(bp.rot / Math.PI) * Math.PI, Math.min(1, dt * 8));
          }
        }
      }

      for (let i = fluffMotes.length - 1; i >= 0; i--) {
        const fm = fluffMotes[i];
        fm.age += dt;
        fm.vx *= Math.max(0, 1 - 2.4 * dt);
        fm.vy = fm.vy * Math.max(0, 1 - 2.2 * dt) - 10 * dt;
        fm.x = clamp(fm.x + fm.vx * dt + Math.sin(t * 7 + fm.ph) * 14 * dt, X0 + 6, X1 - 6);
        fm.y = clamp(fm.y + fm.vy * dt, Y0 + 6, -1);
        if (fm.age >= fm.max || t >= T_END - 0.08) fluffMotes.splice(i, 1);
      }

      bits.update(dt);
      for (let i = bits.list.length - 1; i >= 0; i--) {
        if (t > T_END - 0.16 || bits.list[i].x < X0 + 6 || bits.list[i].x > X1 - 6) bits.list.splice(i, 1);
      }
      ps.update(dt);
      if (t >= T_END - 0.08) ps.list.length = 0;
      cullParticles(ps, X0, Y0, X1, Y1);
      lights.update(dt);
    },

    drawBack(p) {
      if (t >= T_END - 0.02) return;
      const st = needleStateAt(t);

      if (!st.hiddenNeedle) {
        shadow(p, st.x, 1, 14, 2.2, Mt[0], st.cy > 0 ? 0.25 : 0.48);
        p.glow(st.x, Math.min(0, st.cy), 18, Cr[3], 0.20 + 0.18 * st.eyeRage);
      }

      const koStitchFade = 1 - smooth(T_SNAP, T_END - 0.35, t);
      for (const fs of floorStitches) {
        const a = (1 - smooth(0.55, 1.0, fs.age / fs.max)) * 0.96 * koStitchFade;
        drawCrossStitch(p, fs.x, Cr, a);
      }

      // Ground puncture glow ring while burrowing underground during Move
      if (t >= T_MOVE && t < T_ATK && st.cy > -6) {
        const px = clamp(st.x, X0 + 12, X1 - 12);
        p.disc(px, 0, 4.2, Cr[1], 0.72);
        p.glow(px, 0, 14, Cr[4], 0.45);
      }

      if (t >= T_ZPIERCE0 && t < T_WEB_DET) {
        const webAlpha = t < T_WEB_LOCK ? 0.72 : (1.0 - smooth(T_WEB_DET - 0.1, T_WEB_DET, t)) * 0.88;
        for (let i = 0; i < WEB_EDGES.length; i++) {
          if (i % 2 === 1) continue;
          const [ia, ib] = WEB_EDGES[i];
          if (ia <= st.zProgress && ib <= st.zProgress) {
            const [ax, ay] = webVert(ia, st.webTight), [bx, by] = webVert(ib, st.webTight);
            p.line(ax, ay, bx, by, Cr[2], webAlpha * 0.78);
          }
        }
      }

      if (!st.snapped) {
        drawEnergyThread(p, st, threadPts, Cr, 0.96, X0, X1, Y0, Y1, t >= T_MOVE && t < T_ATK);
      }

      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 0.02) return;
      const st = needleStateAt(t);

      drawMithrilNeedle(p, st, Mt, Cr, X0, X1, Y0, Y1);

      if (t >= T_ZPIERCE0 && t < T_WEB_DET) {
        const isLocked = t >= T_WEB_LOCK;
        const maxSeg = Math.min(Z_VERTS.length - 1, Math.ceil(st.zProgress));
        for (let i = 1; i <= maxSeg; i++) {
          const segAge = st.zProgress - (i - 1);
          const auroraFade = isLocked ? Math.max(0, 1 - (t - T_WEB_LOCK) * 3.0) : clamp(1.3 - segAge * 0.25);
          const [ax, ay] = webVert(i - 1, st.webTight), [bx, by] = webVert(i, st.webTight);
          const curEndX = i <= st.zProgress ? bx : lerp(ax, bx, st.zProgress - (i - 1));
          const curEndY = i <= st.zProgress ? by : lerp(ay, by, st.zProgress - (i - 1));

          p.line(ax, ay, curEndX, curEndY, isLocked && Math.sin(t * 50 + i) > 0.3 ? Cr[5] : Cr[4], 0.92);
          p.glowLine(ax, ay, curEndX, curEndY, 6, Cr[3], 0.32);

          if (auroraFade > 0.05) {
            p.beam(ax, ay, curEndX, curEndY, 2.4 * auroraFade + 0.5, (u) => (u > 0.55 || auroraFade > 0.65 ? WHITE : Cr[4]), auroraFade * 0.98);
            p.glowLine(ax, ay, curEndX, curEndY, 10, Cr[4], auroraFade * 0.45);
          }
        }

        for (let i = 1; i < WEB_EDGES.length; i += 2) {
          const [ia, ib] = WEB_EDGES[i];
          if (ia <= st.zProgress && ib <= st.zProgress) {
            const [ax, ay] = webVert(ia, st.webTight), [bx, by] = webVert(ib, st.webTight);
            const tensionPulse = isLocked && (Math.floor(t * 28 + i) % 3 === 0);
            p.line(ax, ay, bx, by, tensionPulse ? WHITE : Cr[4], 0.94);
            p.glowLine(ax, ay, bx, by, 5, Cr[3], 0.32);
          }
        }
      }

      if (t >= T_WEB_DET && t < T_KO) {
        const q = t - T_WEB_DET;
        if (q < 0.38) {
          const fk = 1 - q / 0.38;
          flare(p, X_ATK, Y_ATK, 72 * fk, fk * 0.98, [Cr[2], Cr[4], WHITE]);
        }
        if (q < 0.72) {
          const du = q / 0.72;
          const rDome = 16 + 72 * ease.outCubic(du);
          const wf = (1 - du) * 0.98;
          if (q < 0.42) {
            p.disc(X_ATK, Y_ATK, rDome * 0.52, Cr[1], (1 - q / 0.42) * 0.75);
          }
          drawSdfRing(p, X_ATK, Y_ATK, rDome, 0.88, 3.4, q < 0.18 ? WHITE : Cr[4], wf, X0, X1, Y0, Y1);
          drawSdfRing(p, X_ATK, Y_ATK, rDome * 0.68, 0.88, 2.2, Cr[5], wf * 0.86, X0, X1, Y0, Y1);
          drawSdfRing(p, X_ATK, 0.5, 18 + 80 * ease.outCubic(du), 0.22, 2.4, Cr[4], wf * 0.92, X0, X1, Y0, Y1);

          for (let s = 0; s < 16; s++) {
            const a = (s / 16) * TAU + 0.12;
            const r0 = 12 + 38 * ease.outCubic(du);
            const r1 = r0 + (s % 2 ? 22 : 34) * (1 - du * 0.50);
            drawCrimsonSpike(p, X_ATK, Y_ATK, a, r0, r1, 4.0 * (1 - du), Cr, wf, X0, X1, Y0, Y1);
          }
          if (q < 0.45) {
            const cf = 1 - q / 0.45;
            p.beam(X_ATK - 42, Y_ATK - 28, X_ATK + 42, Y_ATK + 28, 2.6 * cf, WHITE, cf * 0.92);
            p.beam(X_ATK + 42, Y_ATK - 28, X_ATK - 42, Y_ATK + 28, 2.6 * cf, WHITE, cf * 0.92);
          }
        }
      }

      const koFade = 1 - smooth(T_END - 0.55, T_END - 0.06, t);
      if (koFade > 0.02) {
        for (const bp of brokenPieces) {
          const ca = Math.cos(bp.rot), sa = Math.sin(bp.rot);
          const half = bp.len * 0.5;
          const x0 = bp.x - ca * half, y0 = bp.y - sa * half;
          const x1 = bp.x + ca * half, y1 = bp.y + sa * half;
          p.beam(x0, y0, x1, y1, bp.isTip ? 1.4 : 2.5, (u) => (u < 0.45 ? Mt[5] : Mt[3]), koFade * 0.96);
          p.line(x0, y0 + 1, x1, y1 + 1, Mt[0], koFade * 0.85);
          if (bp.isEye) {
            p.disc(bp.x, bp.y, 2.4, Cr[2], koFade * 0.90);
            p.blend(bp.x, bp.y, Cr[4], koFade * 0.85);
          }
        }
      }

      for (const fm of fluffMotes) {
        const u = fm.age / fm.max;
        const fa = (1 - smooth(0.45, 1.0, u)) * 0.92;
        if (fa <= 0.03) continue;
        p.disc(fm.x, fm.y, fm.r, fm.col, fa * 0.55);
        p.blend(fm.x + Math.cos(fm.ph) * 1.4, fm.y + Math.sin(fm.ph) * 1.4, Cr[4], fa * 0.72);
        p.blend(fm.x - Math.cos(fm.ph) * 1.4, fm.y - Math.sin(fm.ph) * 1.4, Cr[3], fa * 0.65);
        p.blend(Math.round(fm.x), Math.round(fm.y), WHITE, fa * 0.86);
        p.glow(fm.x, fm.y, 7, Cr[4], 0.34 * fa);
      }

      if (t >= T_SNAP && t < T_SNAP + 0.25) {
        const sk = 1 - (t - T_SNAP) / 0.25;
        flare(p, X_ATK, Y_ATK + 10, 36 * sk, sk * 0.95, [Cr[3], Cr[4], WHITE]);
      }

      for (const b of bits.list) {
        const bf = clamp(b.life / 0.25) * (t > T_KO ? koFade : 1);
        p.disc(b.x, b.y, b.s * 0.72, b.c || Cr[4], bf);
        p.blend(Math.round(b.x), Math.round(b.y), WHITE, bf * 0.85);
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
