// Anxious pocketwatch critter (`critters/anxious-pocketwatch` — 焦虑发条怀表小怪物):
// 1. Idle (0.00..2.25s): Floating brass-gear ring framing a glowing eerie-blue watch dial; golden hands tick step-by-step emitting crisp blue time ripples.
// 2. Eco Quirk (2.25..5.25s): Realizes it is late -> hands spin wildly clockwise, twin brass alarm bells pop out ringing furiously, white steam billows everywhere as it spins anxiously in place.
// 3. Move (5.25..7.35s): Stands upright like a unicycle rolling rapidly along the ground, stamping luminous rotating golden gear afterimages along its wake.
// 4. Attack & Stasis Hit (7.35..10.10s): Brakes facing forward, rings a chime, fires colossal golden hour & minute hand spears with golden slipstreams + double-banded space-warping time-stop ripple -> gears explode outward then freeze mid-air in crystalline stasis at +66 before resuming & dropping.
// 5. KO (10.10..12.00s): Mainspring snaps loudly, popping high-arcing bent coiled brass springs & showering tiny gears everywhere as dial glass shatters into rising blue light and dissolves cleanly.
// Builds on ../arcane/time-stop.js, ../arcane/chrono-gears.js, ../status/slowed.js, and ../moves/sword-array-ward.js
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
  TAU,
  WHITE,
} from "../../core/index.js";
import { shadow } from "./_lib.js";

export const meta = {
  name: "Anxious pocketwatch",
  desc: "A brass-geared blue-dial pocketwatch ticks, panics with bells and steam, unicycle-rolls stamping gold gears, fires time-stopping hands, and snaps in blue light.",
  tags: ["critter", "monster", "clock", "pocketwatch", "gear", "time", "gold", "one-shot"],
  size: [320, 184],
  origin: [120, 144],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 8-step Brass / Watchmaker Imperial Gold ramp
    palette: ["#221104", "#4e2a09", "#8c5112", "#c8821d", "#f5bc32", "#ffe578", "#fff8cc", "#ffffff"],
    // 7-step Eerie-Blue Glowing Watch Dial & Glass Shard ramp
    dial: ["#051024", "#0c2856", "#16509c", "#2884dc", "#5cd0ff", "#c4f7ff", "#ffffff"],
    // 5-step Crisp White-Silver Panic Steam ramp
    steam: ["#768ca8", "#a4b8d2", "#ccdcf0", "#ecf4ff", "#ffffff"],
    // 6-step Space-Time Distortion Ripple & Stasis Halo ramp
    chrono: ["#180c36", "#3a1a7a", "#6e34c4", "#a468f8", "#74ebff", "#ffffff"],
    seed: 29,
  },
};

const T_QUIRK = 2.25;
const T_PANIC = 2.55;
const T_QUIRK_END = 5.05;
const T_MOVE = 5.25;
const T_BRAKE = 7.05;
const T_ATK = 7.35;
const T_FIRE = 7.62;
const T_HIT = 7.88;
const T_STASIS_LOCK = 8.12;   // Dramatic 0.24s radial gear-shatter expansion BEFORE time freezes dead!
const T_FREEZE_END = 9.52;    // Time resumes & frozen debris falls!
const T_KO = 10.10;
const T_SNAP = 10.28;
const T_SHATTER = 10.65;
const T_END = meta.duration;

const X_IDLE = -68;
const Y_IDLE = -28;
const X_ATK = -14;
const X_HIT = 66;
const R_OUT = 19.2;
const R_DIAL = 13.8;

const IDLE_TICKS = [0.28, 0.72, 1.16, 1.60, 2.04];

function watchStateAt(t) {
  let x = X_IDLE;
  let cy = Y_IDLE;
  let gearRot = 0;
  let hourAng = -Math.PI * 0.5 + 0.75;
  let minAng = -Math.PI * 0.5;
  let bellPop = 0;
  let bellShake = 0;
  let spinX = 1.0;
  let lean = 0;
  let dialHot = 0;
  let tickFlash = 0;
  let crackK = 0;
  let glassGone = false;
  let rimTip = 0;
  let fade = 1;

  if (t < T_QUIRK) {
    // Stage 1: 【待机 Idle】 Levitating gently; hands step cleanly tick-by-tick
    cy = Y_IDLE + Math.sin(t * TAU * 0.65) * 2.4;
    gearRot = t * 0.35;
    let steps = 0;
    for (const tk of IDLE_TICKS) {
      if (t >= tk) {
        const u = clamp((t - tk) / 0.08);
        steps += ease.outBack(u, 2.4);
        if (t - tk < 0.28) tickFlash = Math.max(tickFlash, 1 - (t - tk) / 0.28);
      }
    }
    minAng = -Math.PI * 0.5 + steps * (TAU / 12);
    hourAng = -Math.PI * 0.5 + 0.75 + steps * (TAU / 144);
  } else if (t < T_MOVE) {
    // Stage 2: 【生态小动作 Eco Quirk】 Realizes it's late -> wild CW spin, alarm bells pop & vibrate, steam jets, spinning in place!
    const u = seg(t, T_QUIRK, T_MOVE);
    const jolt = t < T_PANIC ? Math.sin(seg(t, T_QUIRK, T_PANIC) * Math.PI) * 5.5 : 0;
    const panicLoop = smooth(T_PANIC - 0.10, T_PANIC + 0.15, t) * (1 - smooth(T_QUIRK_END, T_MOVE - 0.04, t));
    bellPop = ease.outBack(seg(t, T_QUIRK + 0.04, T_PANIC), 1.7) * (1 - smooth(T_QUIRK_END + 0.02, T_MOVE - 0.02, t));
    bellShake = panicLoop;
    dialHot = panicLoop * 0.32;

    const franticPhase = (t - T_QUIRK) * 14.0;
    const baseCY = t < T_QUIRK_END ? Y_IDLE : lerp(Y_IDLE, -R_OUT, ease.inQuad(seg(t, T_QUIRK_END, T_MOVE)));
    cy = baseCY - jolt - Math.abs(Math.sin(franticPhase)) * 3.8 * panicLoop;
    x = X_IDLE + Math.sin((t - T_QUIRK) * 7.2) * 8.5 * panicLoop;

    const spinCycle = Math.cos((t - T_PANIC) * 9.8);
    spinX = lerp(1.0, Math.abs(spinCycle) * 0.78 + 0.22, panicLoop);
    lean = Math.sin(franticPhase * 0.7) * 0.14 * panicLoop;

    const spinAng = (t - T_QUIRK) * 38.0 * panicLoop;
    minAng = -Math.PI * 0.5 + (5 * TAU) / 12 + spinAng;
    hourAng = -Math.PI * 0.5 + 0.75 + spinAng * 0.28;
    gearRot = T_QUIRK * 0.35 + (t - T_QUIRK) * 6.5 * panicLoop;

    if (u > 0.92) spinX = lerp(spinX, 1.0, (u - 0.92) / 0.08);
  } else if (t < T_ATK) {
    // Stage 3: 【移动 Move】 Upright unicycle dash (`cy = -R_OUT`), rolling fast forward!
    if (t < T_BRAKE) {
      const u = seg(t, T_MOVE, T_BRAKE);
      const rollEase = ease.inOutQuad(u);
      x = lerp(X_IDLE, X_ATK + 4, rollEase);
      const speedK = Math.sin(u * Math.PI);
      cy = -R_OUT - Math.abs(Math.sin(u * Math.PI * 8)) * 0.8;
      gearRot = 16.5 + rollEase * TAU * 4.5;
      lean = 0.24 * speedK;
      minAng = -Math.PI * 0.5 + gearRot * 1.4;
      hourAng = -Math.PI * 0.5 + 0.75 + gearRot * 0.35;
      dialHot = 0.24 * speedK;
    } else {
      const u = seg(t, T_BRAKE, T_ATK);
      const k = ease.outBack(u, 1.9);
      x = lerp(X_ATK + 4, X_ATK, k);
      cy = lerp(-R_OUT, -24, ease.outCubic(u));
      lean = lerp(-0.22, 0, ease.outCubic(u));
      gearRot = 16.5 + TAU * 4.5;
      minAng = -Math.PI * 0.5 + gearRot * 1.4;
      hourAng = -Math.PI * 0.5 + 0.75 + gearRot * 0.35;
    }
  } else if (t < T_KO) {
    // Stage 4: 【攻击 Attack & Stasis Hit】 Locks facing right -> fires colossal golden clock hands & time-stop wave -> calms
    x = X_ATK;
    cy = -24;
    if (t < T_FIRE) {
      const u = seg(t, T_ATK, T_FIRE);
      dialHot = 0.35 + 0.55 * u;
      x -= 3.2 * ease.outQuad(u);
      lean = -0.14 * u;
      gearRot = 16.5 + TAU * 4.5 - u * 0.8;
      minAng = -Math.PI * 0.5 + u * TAU;
      hourAng = 0;
    } else {
      const age = t - T_FIRE;
      const recoil = age < 0.14 ? ease.outCubic(age / 0.14) : 1 - ease.outCubic(clamp((age - 0.14) / 0.55));
      x = X_ATK - 4.8 * recoil;
      lean = -0.18 * recoil;
      dialHot = 0.85 * (1 - smooth(0.25, 1.2, age));
      gearRot = 16.5 + TAU * 4.5 + age * 1.2;
      const reForm = smooth(0.65, 1.35, age);
      minAng = -Math.PI * 0.5 + age * 2.2 * reForm;
      hourAng = 0.3 * reForm;
    }
  } else {
    // Stage 5: 【倒地 KO】 Mainspring snaps -> springs & tiny gears shower out -> blue glass shatters & dissolves cleanly!
    x = X_ATK;
    if (t < T_SNAP) {
      const u = seg(t, T_KO, T_SNAP);
      x += Math.sin(t * 115) * 2.2;
      cy = -24 + Math.cos(t * 95) * 1.4;
      dialHot = 0.55 * (1 - u);
      crackK = u * 0.35;
      gearRot = 19.0 + Math.sin(t * 70) * 0.2;
    } else if (t < T_SHATTER) {
      const u = seg(t, T_SNAP, T_SHATTER);
      cy = lerp(-24, -18.5, ease.inQuad(u)) + Math.sin(t * 90) * 0.8 * (1 - u);
      crackK = 0.35 + 0.65 * ease.outQuad(u);
      rimTip = u * 0.45;
      gearRot = 19.0;
    } else {
      glassGone = true;
      const u = seg(t, T_SHATTER, T_END);
      cy = lerp(-18.5, -12, ease.outBounce(clamp(u * 2.2)));
      rimTip = lerp(0.45, 1.15, ease.outQuad(clamp(u * 1.6)));
      fade = 1 - smooth(T_END - 0.60, T_END - 0.08, t);
      gearRot = 19.0;
    }
  }

  return { x, cy, gearRot, hourAng, minAng, bellPop, bellShake, spinX, lean, dialHot, tickFlash, crackK, glassGone, rimTip, fade };
}

// Draw crisp brass pocketwatch gear-ring + glowing eerie-blue watch dial + golden hands + twin alarm bells
function drawPocketWatch(p, st, G, D, t, seed) {
  if (st.fade <= 0.02) return;
  const cx = st.x;
  const cy = st.cy;
  const sx = st.spinX;
  const rOut = R_OUT;
  const rIn = R_DIAL;
  const a = st.fade;

  // 1. Twin Brass Alarm Bells & Clapper Hammer (`头顶弹出一对小铜铃`) in Stage 2 Quirk
  if (st.bellPop > 0.04) {
    const pop = st.bellPop;
    const vib = Math.sin(t * 58) * 2.1 * st.bellShake;
    for (const side of [-1, 1]) {
      const bx = cx + side * 12.5 * sx + vib * 0.5;
      const by = cy - rOut * 0.86 - 5.5 * pop + Math.abs(vib) * 0.4;
      const bRot = side * 0.48 + Math.sin(t * 58 + side) * 0.24 * st.bellShake;
      p.line(cx + side * 8 * sx, cy - rOut * 0.65, bx, by, G[3], a);
      p.disc(bx, by, 4.6 * pop, G[4], a);
      p.disc(bx - 1, by - 1, 2.3 * pop, G[6], a);
      p.line(bx - Math.cos(bRot) * 4.4, by - Math.sin(bRot) * 4.4, bx + Math.cos(bRot) * 4.4, by + Math.sin(bRot) * 4.4, G[0], a);
      p.blend(bx - 1.2, by - 1.4, WHITE, 0.9 * a);
      if (st.bellShake > 0.3) {
        const wave = ((t * 10 + (side > 0 ? 0.5 : 0)) % 1);
        const wx = bx + side * (5.5 + wave * 7.5);
        const wy = by - 1;
        for (let dy = -3; dy <= 3; dy++) {
          const arcX = wx + side * (1.2 - 0.14 * dy * dy);
          p.blend(arcX, wy + dy, wave < 0.4 ? WHITE : G[5], (1 - wave) * 0.90 * a);
        }
      }
    }
    const hx = cx + vib;
    const hy = cy - rOut - 7.8 * pop;
    p.line(cx, cy - rOut, hx, hy, G[2], a);
    p.disc(hx, hy, 1.9 * pop, G[6], a);
  }

  // Top brass pocketwatch winding crown knob + loop bow
  const crownTilt = st.rimTip * 0.7;
  const kx = cx + Math.sin(crownTilt) * (rOut + 3.5);
  const ky = cy - Math.cos(crownTilt) * (rOut + 2.5);
  p.disc(kx, ky, 3.0, G[3], a);
  p.disc(kx - 0.6, ky - 0.6, 1.6, G[6], a);
  if (st.rimTip < 0.5) {
    const rxBow = 4.6 * sx, ryBow = 3.2;
    const stepsB = 24;
    for (let i = 0; i < stepsB; i++) {
      const ang = (i / stepsB) * TAU;
      const px = kx + Math.cos(ang) * rxBow;
      const py = ky - 3.0 + Math.sin(ang) * ryBow;
      if (py < ky) p.blend(px, py, Math.sin(ang) < -0.3 ? G[6] : G[4], a);
    }
  }

  // 2. Outer Scalloped Brass Gear Ring + Deep Sapphire-Cyan Glowing Dial Face
  const minX = Math.floor(cx - rOut - 4);
  const maxX = Math.ceil(cx + rOut + 4);
  const minY = Math.floor(cy - rOut - 4);
  const maxY = Math.ceil(cy + rOut + 4);
  const nTeeth = 16;

  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const dx = (px - cx) / Math.max(0.22, sx);
      const dy = py - cy;
      const r = Math.hypot(dx, dy);
      if (r > rOut + 2.2) continue;

      const ang = Math.atan2(dy, dx);
      const relAng = ang - st.gearRot;
      const tooth = Math.cos(relAng * nTeeth) > 0.16 ? 2.1 : 0.0;
      const outerBoundary = rOut - 1.2 + tooth;

      if (r <= outerBoundary && r >= rIn - 0.4) {
        if (st.glassGone && Math.sin(ang * 5 + seed) > 0.62) continue;
        const lit = -0.55 * (dx / rOut) - 0.72 * (dy / rOut);
        const edge = r > outerBoundary - 1.05 || r < rIn + 0.6;
        let col;
        if (edge) col = lit > 0.2 ? G[2] : G[0];
        else if (lit > 0.56) col = G[6];
        else if (lit > 0.24) col = G[5];
        else if (lit > -0.10) col = G[4];
        else if (lit > -0.42) col = G[3];
        else col = G[2];
        p.blend(px, py, col, a);
      } else if (!st.glassGone && r < rIn - 0.4) {
        // Keep deep luminous sapphire-blue contrast so spinning golden hands ALWAYS pop sharply!
        const uR = r / rIn;
        const lit = -0.5 * (dx / rIn) - 0.65 * (dy / rIn);
        let col;
        if (uR > 0.86) col = D[1];
        else if (st.dialHot > 0.65 && uR < 0.38) col = D[4];
        else if (lit > 0.45) col = D[3];
        else if (lit > -0.10) col = D[2];
        else col = D[1];
        if (Math.abs((dx + dy * 0.7) + 4.8) < 1.1 && dy < 2) col = D[4];
        p.blend(px, py, col, a);
      }
    }
  }

  // 3. Dial Ticks, Crisp Dark-Outlined Golden Hands, & Glass Cracks
  if (!st.glassGone) {
    for (let i = 0; i < 12; i++) {
      const th = (i / 12) * TAU - Math.PI * 0.5;
      const isQ = i % 3 === 0;
      const r0 = rIn - (isQ ? 3.5 : 2.2);
      const r1 = rIn - 1.1;
      p.line(cx + Math.cos(th) * r0 * sx, cy + Math.sin(th) * r0, cx + Math.cos(th) * r1 * sx, cy + Math.sin(th) * r1, isQ ? WHITE : D[4], 0.92 * a);
    }

    const handsVisible = t < T_FIRE || t >= T_FIRE + 0.58;
    if (handsVisible) {
      const hFade = t >= T_FIRE ? smooth(T_FIRE + 0.58, T_FIRE + 1.15, t) : 1;
      // Crisp 1px dark rim under golden hands so they read boldly even over panicked blue dial!
      const hx = cx + Math.cos(st.hourAng) * (rIn * 0.54) * sx;
      const hy = cy + Math.sin(st.hourAng) * (rIn * 0.54);
      p.line(cx, cy + 1, hx, hy + 1, G[0], 0.85 * a * hFade);
      p.beam(cx, cy, hx, hy, 2.4, G[5], 0.98 * a * hFade);

      const mx = cx + Math.cos(st.minAng) * (rIn - 2.1) * sx;
      const my = cy + Math.sin(st.minAng) * (rIn - 2.1);
      p.line(cx, cy + 1, mx, my + 1, G[0], 0.85 * a * hFade);
      p.line(cx, cy, mx, my, (u) => (u > 0.65 || st.tickFlash > 0.4 ? WHITE : G[6]), 0.98 * a * hFade);
      if (st.tickFlash > 0.2) p.glow(mx, my, 6, G[6], 0.55 * st.tickFlash);

      // Sweeping golden blur fan when spinning frantically clockwise in Eco Quirk!
      if (st.bellShake > 0.25) {
        for (let s = 1; s <= 6; s++) {
          const sa = st.minAng - s * 0.28;
          p.line(cx, cy, cx + Math.cos(sa) * (rIn - 2.4) * sx, cy + Math.sin(sa) * (rIn - 2.4), s <= 2 ? G[6] : G[4], (1 - s / 7) * 0.80 * st.bellShake);
        }
      }
    }

    p.disc(cx, cy, 2.0, G[6], a);
    p.blend(cx, cy, WHITE, a);

    if (st.crackK > 0.05) {
      for (let c = 0; c < 6; c++) {
        const ca = (c / 6) * TAU + 0.3;
        const len = (rIn - 1) * st.crackK;
        const midA = ca + (c % 2 ? 0.22 : -0.22);
        const mx = cx + Math.cos(midA) * len * 0.5 * sx;
        const my = cy + Math.sin(midA) * len * 0.5;
        const ex = cx + Math.cos(ca) * len * sx;
        const ey = cy + Math.sin(ca) * len;
        p.line(cx, cy, mx, my, WHITE, 0.95);
        p.line(mx, my, ex, ey, D[5], 0.95);
      }
    }

    p.glow(cx, cy, rOut * 1.45, st.dialHot > 0.5 ? D[4] : D[3], (0.28 + 0.24 * st.dialHot + 0.22 * st.tickFlash) * a);
  }
}

// Draw a crisp luminous spinning brass gear (`r = 2.6..13 px`)
function drawMiniGear(p, x, y, r, rot, teeth, G, alpha, glowBright = false) {
  if (alpha <= 0.03) return;
  const i0 = Math.floor(x - r - 2), i1 = Math.ceil(x + r + 2);
  const j0 = Math.floor(y - r - 2), j1 = Math.ceil(y + r + 2);
  for (let py = j0; py <= j1; py++) {
    for (let px = i0; px <= i1; px++) {
      const dx = px - x, dy = py - y;
      const d = Math.hypot(dx, dy);
      if (d > r + 1.5 || d < r * 0.34) continue;
      const ang = Math.atan2(dy, dx) - rot;
      const edge = r - 0.6 + (Math.cos(ang * teeth) > 0.15 ? 1.4 : 0);
      if (d <= edge) {
        const lit = -dx * 0.6 - dy * 0.7;
        const col = glowBright
          ? (lit > 0 ? WHITE : d > r - 0.9 ? G[6] : G[5])
          : (lit > 0 ? G[6] : d > r - 0.8 ? G[5] : G[4]);
        p.blend(px, py, col, alpha);
      }
    }
  }
}

// Draw a giant sculpted golden Hour/Minute Clock-Hand Spear (`巨大锋利的金色时针与分针`) + blazing slipstream!
function drawClockHandSpear(p, x, y, ang, len, thick, isHour, G, trailAlpha) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const nx = -sa, ny = ca;
  const tipX = x + ca * len * 0.55;
  const tipY = y + sa * len * 0.55;
  const tailX = x - ca * len * 0.45;
  const tailY = y - sa * len * 0.45;

  if (trailAlpha > 0.05) {
    const wakeX = tailX - ca * (30 * trailAlpha);
    const wakeY = tailY - sa * (30 * trailAlpha);
    p.line(wakeX, wakeY, tailX, tailY, (u) => (u > 0.55 ? WHITE : u > 0.2 ? G[5] : G[4]), (u) => u * 0.96 * trailAlpha);
    p.line(wakeX + nx * 1.6, wakeY + ny * 1.6, tailX + nx * 1.3, tailY + ny * 1.3, G[5], 0.72 * trailAlpha);
    p.line(wakeX - nx * 1.6, wakeY - ny * 1.6, tailX - nx * 1.3, tailY - ny * 1.3, G[5], 0.72 * trailAlpha);
  }

  p.disc(tailX + ca * 2.8, tailY + sa * 2.8, 2.5, G[5], 0.98);
  p.blend(tailX + ca * 2.8, tailY + sa * 2.8, G[1], 0.98);

  const steps = Math.ceil(len * 1.4);
  for (let s = 0; s <= steps; s++) {
    const u = s / steps;
    const px = lerp(tailX, tipX, u);
    const py = lerp(tailY, tipY, u);
    const spade = isHour && u > 0.56 && u < 0.80 ? Math.sin(((u - 0.56) / 0.24) * Math.PI) * 2.6 : 0;
    const w = thick * (1 - u * 0.82) + spade;
    for (let q = -w; q <= w; q += 0.65) {
      const col = u > 0.80 || q < -w * 0.35 ? WHITE : q < 0.25 ? G[5] : G[3];
      p.blend(px + nx * q, py + ny * q, col, 0.98);
    }
  }
  p.glow(tipX, tipY, 9, G[5], 0.55);
}

// Draw a lively coiled helical brass spring (`弯曲的弹簧`) with crisp dark shadow edge!
function drawWatchSpring(p, sp, G, alpha) {
  if (alpha <= 0.03) return;
  const ca = Math.cos(sp.a), sa = Math.sin(sp.a);
  const nx = -sa, ny = ca;
  const pts = 24;
  let lx = null, ly = null;
  for (let i = 0; i <= pts; i++) {
    const u = i / pts;
    const bend = Math.sin(u * Math.PI) * 4.2;
    const coil = Math.sin(u * Math.PI * 6.0 + sp.wob) * 2.9;
    const px = sp.x + ca * (u - 0.5) * sp.len + nx * (bend + coil);
    const py = sp.y + sa * (u - 0.5) * sp.len + ny * (bend + coil);
    if (lx !== null) {
      p.line(lx, ly + 1.1, px, py + 1.1, G[0], 0.88 * alpha);
      p.line(lx, ly, px, py, i % 3 === 0 ? WHITE : G[5], 0.98 * alpha);
    }
    lx = px;
    ly = py;
  }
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
  const D = fit(o.dial, 7);
  const ST = fit(o.steam, 5);
  const CH = fit(o.chrono, 6);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const [CW, CH_SIZE] = meta.size;
  const [OX, OY] = meta.origin;
  const X0 = -OX + 4, X1 = CW - OX - 4, Y0 = -OY + 4, Y1 = CH_SIZE - OY - 4;

  const ps = new Particles({
    rng: R,
    ground: floor,
    sparks: [WHITE, G[6], G[5], G[4], G[3]],
    haze: D[4],
  });
  const bits = new Bits({ ground: floor });
  const lights = new Lights();

  const timeRipples = [];
  let idleTickIdx = 0;

  const gearStamps = [];
  let lastStampX = -999;

  // Stage 4 Attack: 5 colossal Hour & Minute Clock-Hand Spears fanning into a wide crisp formation (`24..30 px`)!
  const spears = [
    { dy0: -10, dyHit: -36, speed: 325, delay: 0.00, len: 26, thick: 1.8, isHour: true },
    { dy0: -3, dyHit: -22, speed: 350, delay: 0.02, len: 30, thick: 1.3, isHour: false },
    { dy0: 5, dyHit: -8, speed: 335, delay: 0.04, len: 25, thick: 1.9, isHour: true },
    { dy0: -13, dyHit: -42, speed: 315, delay: 0.06, len: 28, thick: 1.2, isHour: false },
    { dy0: 8, dyHit: -26, speed: 342, delay: 0.07, len: 24, thick: 1.6, isHour: false },
  ];

  // Exploding Brass Gears & Time Shards (`命中时齿轮炸裂`) that expand radially (`0.24s`) and LOCK FROZEN mid-air at `r = 16..38 px`!
  const burstGears = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * TAU + R.range(-0.14, 0.14);
    const speed = R.range(72, 165);
    return {
      x: X_HIT,
      y: -22,
      vx: Math.cos(a) * speed * 1.15,
      vy: Math.sin(a) * speed * 0.78 - 12,
      r: R.range(3.2, 5.8),
      rot: R.range(0, TAU),
      vrot: R.sign() * R.range(10, 20),
      teeth: R.pick([6, 8]),
      isShard: i % 4 === 0,
      fallen: false,
    };
  });

  const koSprings = [];
  const koTinyGears = [];

  let t = 0;
  let panicTriggered = false;
  let fireTriggered = false;
  let hitTriggered = false;
  let stasisLockTriggered = false;
  let freezeEndTriggered = false;
  let snapTriggered = false;
  let shatterTriggered = false;
  let steamAcc = 0;
  let rollDustAcc = 0;
  let koDustAcc = 0;

  return {
    update(dt) {
      t += dt;
      const st = watchStateAt(t);

      // 1. IDLE: Emit double-band eerie-blue time ripple + crisp tick spark on every tick!
      while (idleTickIdx < IDLE_TICKS.length && t >= IDLE_TICKS[idleTickIdx]) {
        idleTickIdx++;
        timeRipples.push({ x: st.x, y: st.cy, age: 0, max: 0.56 });
        lights.add(st.x, st.cy, 26, D[4], 0.48, 0.16);
      }
      for (let i = timeRipples.length - 1; i >= 0; i--) {
        timeRipples[i].age += dt;
        if (timeRipples[i].age >= timeRipples[i].max) timeRipples.splice(i, 1);
      }

      // 2. ECO QUIRK: Panic flash + rich white billowing panic steam jets + alarm sparks!
      if (!panicTriggered && t >= T_QUIRK + 0.02) {
        panicTriggered = true;
        lights.add(X_IDLE, Y_IDLE, 42, D[5], 0.72, 0.22);
      }
      if (t >= T_PANIC && t < T_QUIRK_END) {
        steamAcc += dt * 52;
        while (steamAcc >= 1) {
          steamAcc -= 1;
          const side = R.sign();
          ps.spawn(
            P.DUST,
            st.x + side * R.range(10, 17),
            st.cy + R.range(-12, 4),
            side * R.range(24, 58),
            -R.range(26, 56),
            R.range(0.36, 0.64),
            R.pick([WHITE, ST[4], ST[3]]),
            R.range(2.6, 4.4)
          );
          if (R.chance(0.45)) {
            ps.spawn(
              P.VAPOUR,
              st.x + side * R.range(6, 15),
              st.cy - R.range(6, 16),
              side * R.range(16, 38),
              -R.range(30, 62),
              R.range(0.42, 0.72),
              ST[4],
              R.range(2.8, 4.6)
            );
          }
          if (R.chance(0.32)) {
            ps.spawn(P.STAR, st.x + R.range(-14, 14), st.cy - R.range(14, 26), R.range(-25, 25), -R.range(18, 42), 0.35, G[5], 1.2);
          }
        }
      }

      // 3. MOVE: Stamp glowing, sparkling rotating golden gear afterimages along ground & wake!
      if (t >= T_MOVE && t < T_BRAKE) {
        if (st.x - lastStampX >= 9.0) {
          lastStampX = st.x;
          gearStamps.push({
            x: st.x,
            y: st.cy,
            floorX: st.x,
            rot: st.gearRot,
            spinDir: gearStamps.length % 2 ? -1 : 1,
            age: 0,
            max: 0.96,
          });
        }
        rollDustAcc += dt * 42;
        while (rollDustAcc >= 1) {
          rollDustAcc -= 1;
          ps.spawn(P.SPARK, st.x - 4, -1, -R.range(50, 105), -R.range(16, 52), R.range(0.18, 0.32));
          if (R.chance(0.55)) {
            ps.spawn(P.MOTE, st.x - 8, R.range(-28, -4), -R.range(32, 72), R.range(-8, 8), R.range(0.30, 0.50), G[6], 1.2);
          }
        }
      }
      for (let i = gearStamps.length - 1; i >= 0; i--) {
        gearStamps[i].age += dt;
        gearStamps[i].rot += gearStamps[i].spinDir * 5.6 * dt;
        if (gearStamps[i].age >= gearStamps[i].max) gearStamps.splice(i, 1);
      }

      // 4. ATTACK: Chime Fire -> Radial Gear Explosion (`7.88..8.12s`) -> Frozen Time Stasis (`8.12..9.52s`) -> Resume!
      if (!fireTriggered && t >= T_FIRE) {
        fireTriggered = true;
        lights.add(X_ATK, -24, 58, G[5], 0.92, 0.32);
        lights.add(X_ATK, -24, 44, CH[4], 0.82, 0.25);
        for (let i = 0; i < 20; i++) {
          const a = R.range(-0.55, 0.55);
          const sp = R.range(75, 185);
          ps.spawn(P.SPARK, X_ATK + 10, -24 + R.range(-8, 8), Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.18, 0.36));
        }
      }

      if (!hitTriggered && t >= T_HIT) {
        hitTriggered = true;
        lights.add(X_HIT, -22, 68, G[5], 0.96, 0.40);
        lights.add(X_HIT, -22, 54, CH[4], 0.92, 0.95);
        lights.add(X_HIT, -20, 34, WHITE, 0.94, 0.16);
        for (let i = 0; i < 34; i++) {
          const a = R.range(0, TAU);
          const sp = R.range(52, 165);
          ps.spawn(P.SPARK, X_HIT, -22, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.24, 0.56));
        }
      }

      if (!stasisLockTriggered && t >= T_STASIS_LOCK) {
        stasisLockTriggered = true;
        lights.add(X_HIT, -22, 60, WHITE, 0.85, 0.14);
        lights.add(X_HIT, -22, 50, CH[4], 0.85, 1.35);
      }

      // Step exploding burst gears ONLY during `T_HIT..T_STASIS_LOCK` (FREEZE DEAD during `T_STASIS_LOCK..T_FREEZE_END`!) and after `T_FREEZE_END`!
      if (t >= T_HIT && t < T_KO) {
        const isFrozen = t >= T_STASIS_LOCK && t < T_FREEZE_END;
        if (!isFrozen) {
          for (const fg of burstGears) {
            if (t >= T_FREEZE_END) fg.vy += 420 * dt;
            fg.x = clamp(fg.x + fg.vx * dt, X0 + 8, X1 - 8);
            fg.y += fg.vy * dt;
            fg.rot += fg.vrot * dt;
            if (fg.y >= -1.5) {
              fg.y = -1.5;
              fg.vy = -fg.vy * 0.35;
              fg.vx *= 0.65;
              fg.vrot *= 0.6;
            }
          }
        }
      }

      if (!freezeEndTriggered && t >= T_FREEZE_END) {
        freezeEndTriggered = true;
        lights.add(X_HIT, -22, 44, D[5], 0.68, 0.24);
        for (const fg of burstGears) {
          ps.spawn(P.MOTE, fg.x, fg.y, fg.vx * 0.25, 25, 0.35, fg.isShard ? D[5] : G[5], 1.1);
        }
      }

      // 5. KO: Mainspring snap -> 4 high-arcing coiled springs + 22 flying tiny gears -> glass shatter into blue light!
      if (!snapTriggered && t >= T_SNAP) {
        snapTriggered = true;
        lights.add(X_ATK, -24, 50, G[6], 0.88, 0.22);
        for (let i = 0; i < 16; i++) {
          const a = R.range(0, TAU);
          ps.spawn(P.SPARK, X_ATK, -22, Math.cos(a) * R.range(45, 125), Math.sin(a) * R.range(35, 115), R.range(0.18, 0.38));
        }
        // High-arcing coiled brass springs popping visibly above the watch & bouncing left/right!
        const springDirs = [-1, 1, -0.55, 0.65];
        for (let i = 0; i < 4; i++) {
          koSprings.push({
            x: X_ATK + springDirs[i] * 5,
            y: -28,
            vx: springDirs[i] * R.range(32, 54),
            vy: -R.range(122, 162),
            a: R.range(-0.6, 0.6),
            va: springDirs[i] * R.range(6, 12),
            wob: R.range(0, TAU),
            len: R.range(16, 21),
            bounces: 0,
            age: 0,
          });
        }
        for (let i = 0; i < 22; i++) {
          const a = -Math.PI * 0.5 + R.range(-1.35, 1.35);
          const sp = R.range(45, 142);
          koTinyGears.push({
            x: X_ATK + R.range(-6, 6),
            y: -22 + R.range(-5, 5),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - R.range(12, 46),
            r: R.range(2.2, 4.4),
            rot: R.range(0, TAU),
            vrot: R.sign() * R.range(8, 18),
            teeth: R.pick([6, 8]),
            bounces: 0,
          });
        }
      }

      if (!shatterTriggered && t >= T_SHATTER) {
        shatterTriggered = true;
        lights.add(X_ATK, -18, 58, D[4], 0.92, 0.55);
        for (let i = 0; i < 46; i++) {
          const a = R.range(0, TAU);
          const sp = R.range(38, 128);
          bits.add({
            kind: B.SHARD,
            x: X_ATK + R.range(-6, 6),
            y: -18 + R.range(-6, 6),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp * 0.7 - R.range(24, 68),
            g: 0.72,
            drag: 0.45,
            bounce: 0.30,
            life: R.range(0.55, 1.05),
            a: R.range(0, TAU),
            va: R.range(-18, 18),
            s: R.range(1.8, 3.6),
            c: R.pick([WHITE, D[5], D[4], D[3]]),
          });
        }
        for (let i = 0; i < 36; i++) {
          const a = R.range(0, TAU);
          const sp = R.range(16, 72);
          ps.spawn(
            i % 2 ? P.STAR : P.MOTE,
            X_ATK + R.range(-8, 8),
            -18 + R.range(-8, 8),
            Math.cos(a) * sp,
            Math.sin(a) * sp - R.range(20, 48),
            R.range(0.45, 0.98),
            R.pick([WHITE, D[5], D[4]]),
            R.range(1.1, 2.1)
          );
        }
      }

      for (const sp of koSprings) {
        sp.age += dt;
        sp.vy += 420 * dt;
        sp.x = clamp(sp.x + sp.vx * dt, X0 + 12, X1 - 12);
        sp.y += sp.vy * dt;
        sp.a += sp.va * dt;
        if (sp.y >= -2.5) {
          sp.y = -2.5;
          if (Math.abs(sp.vy) > 25 && sp.bounces < 3) {
            sp.bounces++;
            sp.vy = -sp.vy * 0.48;
            sp.vx *= 0.65;
            sp.va *= 0.55;
          } else {
            sp.vy = 0;
            sp.vx *= Math.max(0, 1 - 6 * dt);
            sp.va *= Math.max(0, 1 - 8 * dt);
          }
        }
      }
      for (const tg of koTinyGears) {
        tg.vy += 460 * dt;
        tg.x = clamp(tg.x + tg.vx * dt, X0 + 8, X1 - 8);
        tg.y += tg.vy * dt;
        tg.rot += tg.vrot * dt;
        if (tg.y >= -1.5) {
          tg.y = -1.5;
          if (Math.abs(tg.vy) > 22 && tg.bounces < 3) {
            tg.bounces++;
            tg.vy = -tg.vy * 0.42;
            tg.vx *= 0.68;
            tg.vrot *= 0.65;
          } else {
            tg.vy = 0;
            tg.vx *= Math.max(0, 1 - 7 * dt);
            tg.vrot *= Math.max(0, 1 - 7 * dt);
          }
        }
      }

      if (t >= T_SHATTER && t < T_END - 0.25) {
        koDustAcc += dt * 36;
        while (koDustAcc >= 1) {
          koDustAcc -= 1;
          ps.spawn(
            P.MOTE,
            X_ATK + R.range(-16, 16),
            -R.range(2, 18),
            R.range(-12, 12),
            -R.range(18, 44),
            R.range(0.24, 0.45),
            R.pick([D[5], D[4], WHITE]),
            1.1
          );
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
      const st = watchStateAt(t);

      if (st.fade > 0.03) {
        shadow(p, st.x, 1, Math.round(14 * st.spinX + 4), 2.5, G[0], 0.52 * st.fade);
        p.glow(st.x, 0, 18, st.glassGone ? D[4] : D[3], 0.20 * st.fade);
      }

      // Stage 1 Idle: Double concentric eerie-blue time ripples
      for (const tr of timeRipples) {
        const u = tr.age / tr.max;
        const r = R_OUT + 19 * ease.outCubic(u);
        drawSdfRing(p, tr.x, tr.y, r, 1.0, 1.5, u < 0.25 ? D[5] : D[4], (1 - u) * 0.85, X0, X1, Y0, Y1);
        drawSdfRing(p, tr.x, tr.y, r * 0.84, 1.0, 1.0, D[3], (1 - u) * 0.45, X0, X1, Y0, Y1);
      }

      // Stage 3 Move: Gleaming hollow golden rotating gear afterimages & bright floor gear stamps!
      const stampFadeAll = 1 - smooth(T_KO, T_SHATTER, t);
      for (const gs of gearStamps) {
        const u = gs.age / gs.max;
        const a = Math.pow(1 - u, 1.1) * 0.92 * stampFadeAll;
        if (a <= 0.03) continue;
        // Hollow openwork spinning golden ring afterimage (clear dark center -> luminous gold teeth rim!)
        drawSdfRing(p, gs.x, gs.y, 12.0, 1.0, 1.5, G[5], a * 0.72, X0, X1, Y0, Y1);
        for (let tTooth = 0; tTooth < 10; tTooth++) {
          const ta = gs.rot + (tTooth / 10) * TAU;
          p.blend(gs.x + Math.cos(ta) * 13.0, gs.y + Math.sin(ta) * 13.0, tTooth % 2 ? WHITE : G[6], a * 0.85);
        }
        // Bright golden floor gear imprint along y = 0
        drawSdfRing(p, gs.floorX, 0.5, 9.5, 0.26, 1.6, G[6], a * 0.94, X0, X1, Y0, Y1);
        for (let tTooth = 0; tTooth < 8; tTooth++) {
          const ta = gs.rot + (tTooth / 8) * TAU;
          p.blend(gs.floorX + Math.cos(ta) * 10.2, 0.5 + Math.sin(ta) * 2.6, WHITE, a * 0.92);
        }
        if (Math.sin(t * 22 + gs.floorX) > 0.35) {
          sparkle(p, gs.floorX, -2, 3.2 * a, WHITE, G[5], 0.55 * a);
        }
        p.glow(gs.floorX, 0, 12, G[5], 0.32 * a);
      }

      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 0.02) return;
      const st = watchStateAt(t);

      // 1. Central Brass-Geared Eerie-Blue Pocketwatch Body
      drawPocketWatch(p, st, G, D, t, o.seed);

      // 2. Stage 4 Attack: Bold Double-Banded Warping Time-Stop Ripple + Giant Piercing Clock-Hand Spears!
      if (t >= T_FIRE && t < T_KO) {
        const q = t - T_FIRE;
        if (q < 0.55) {
          const chimeU = q / 0.55;
          drawSdfRing(p, X_ATK, -24, 16 + 44 * ease.outCubic(chimeU), 1.0, 1.8, chimeU < 0.2 ? WHITE : G[5], (1 - chimeU) * 0.90, X0, X1, Y0, Y1);
        }
        // Bold silky integer-pixel SDF double-banded space-warping distortion wavefront (`扭曲空间的时停波纹`, ZERO subpixel beading!)
        if (q < 0.95) {
          const wu = q / 0.95;
          const rr = 14 + 115 * ease.outCubic(wu);
          const waveFade = (1 - wu) * 0.96;
          const cxW = X_ATK + 26, cyW = -22;
          const minX = Math.max(X0, Math.floor(cxW - rr - 6));
          const maxX = Math.min(X1, Math.ceil(cxW + rr + 6));
          const minY = Math.max(Y0, Math.floor(cyW - rr * 0.72 - 6));
          const maxY = Math.min(Y1, Math.ceil(cyW + rr * 0.72 + 6));
          for (let py = minY; py <= maxY; py++) {
            const dy = (py - cyW) / 0.72;
            for (let px = minX; px <= maxX; px++) {
              const dx = px - cxW;
              const rEll = Math.hypot(dx, dy);
              if (rEll < rr - 8 || rEll > rr + 7) continue;
              const th = Math.atan2(dy, dx);
              const warpR = rr + Math.sin(th * 7 - t * 16) * 3.4 * (1 - wu * 0.4);
              const dOut = Math.abs(rEll - warpR);
              const dIn = Math.abs(rEll - (warpR - 2.6));
              if (dOut < 1.35) {
                p.blend(px, py, dOut < 0.65 ? WHITE : CH[4], waveFade * (1 - dOut / 1.35));
              } else if (dIn < 1.45) {
                p.blend(px, py, CH[3], waveFade * 0.72 * (1 - dIn / 1.45));
              }
            }
          }
          p.glow(cxW, cyW, rr * 0.45, CH[3], 0.30 * waveFade);
        }

        // 5 Colossal Piercing Golden Clock-Hand Spears (`数根巨大锋利的金色时针与分针`) + Golden Slipstreams!
        for (const sp of spears) {
          const age = q - sp.delay;
          if (age < 0) continue;
          const sx0 = X_ATK + 12;
          const sy0 = -24 + sp.dy0;
          const dx = X_HIT - sx0;
          const dy = sp.dyHit - sy0;
          const dist = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          const travel = Math.min(dist, age * sp.speed);
          const px = sx0 + (dx / dist) * travel;
          const py = sy0 + (dy / dist) * travel;

          if (travel < dist) {
            drawClockHandSpear(p, px, py, ang, sp.len, sp.thick, sp.isHour, G, 1.0);
          } else if (t < T_FREEZE_END + 0.32) {
            const fFade = t >= T_FREEZE_END ? 1 - smooth(T_FREEZE_END, T_FREEZE_END + 0.32, t) : 1;
            const vib = t >= T_STASIS_LOCK && t < T_FREEZE_END ? Math.sin(t * 70 + sp.delay * 50) * 0.32 : 0;
            if (fFade > 0.05) {
              drawClockHandSpear(p, X_HIT + vib, sp.dyHit, ang, sp.len, sp.thick, sp.isHour, G, 0.25 * fFade);
            }
          }
        }
      }

      // 3. Stage 4 Impact: Wide Radial Gear Explosion (`7.88..8.12s`) -> Crisp Time-Freeze Stasis (`8.12..9.52s`)!
      if (t >= T_HIT && t < T_FREEZE_END + 0.45) {
        const dtH = t - T_HIT;
        if (dtH < 0.24) {
          const fk = 1 - dtH / 0.24;
          flare(p, X_HIT, -22, 36 * fk, fk * 0.94, [CH[3], G[4], G[6], WHITE]);
        }

        // Stasis crystalline halo snaps crisp at `T_STASIS_LOCK` (`8.12s`)!
        const stasisAlpha = smooth(T_STASIS_LOCK - 0.04, T_STASIS_LOCK + 0.04, t) * (1 - smooth(T_FREEZE_END - 0.04, T_FREEZE_END + 0.40, t));
        if (stasisAlpha > 0.03) {
          const rDome = 36 + Math.sin(dtH * 18) * 0.4;
          p.disc(X_HIT, -22, rDome, CH[2], 0.20 * stasisAlpha);
          drawSdfRing(p, X_HIT, -22, rDome, 1.0, 1.6, CH[4], 0.90 * stasisAlpha, X0, X1, Y0, Y1);
          drawSdfRing(p, X_HIT, -22, rDome * 0.62, 1.0, 1.2, D[5], 0.58 * stasisAlpha, X0, X1, Y0, Y1);
          for (let n = 0; n < 12; n++) {
            const na = (n / 12) * TAU;
            p.blend(X_HIT + Math.cos(na) * (rDome - 3.5), -22 + Math.sin(na) * (rDome - 3.5), WHITE, 0.85 * stasisAlpha);
          }
          // Brief white snap flash right at `T_STASIS_LOCK`!
          if (t < T_STASIS_LOCK + 0.12) {
            const lk = 1 - (t - T_STASIS_LOCK) / 0.12;
            drawSdfRing(p, X_HIT, -22, rDome + 10 * (1 - lk), 1.0, 2.2, WHITE, lk * 0.95, X0, X1, Y0, Y1);
          }
          p.glow(X_HIT, -22, 44, CH[4], 0.36 * stasisAlpha);
        }

        // Shattered Brass Gears & Shards (`命中时齿轮炸裂` -> wide radial blast then frozen cleanly across r=16..38!)
        const gearAlpha = 1 - smooth(T_FREEZE_END + 0.05, T_FREEZE_END + 0.42, t);
        if (gearAlpha > 0.03) {
          const isFrozen = t >= T_STASIS_LOCK && t < T_FREEZE_END;
          for (const fg of burstGears) {
            const jx = isFrozen ? Math.sin(t * 50 + fg.rot) * 0.25 : 0;
            const jy = isFrozen ? Math.cos(t * 45 + fg.rot) * 0.25 : 0;
            if (fg.isShard) {
              p.disc(fg.x + jx, fg.y + jy, 2.2, D[5], 0.94 * gearAlpha);
              p.blend(fg.x + jx, fg.y + jy, WHITE, gearAlpha);
            } else {
              drawMiniGear(p, fg.x + jx, fg.y + jy, fg.r, fg.rot, fg.teeth, G, 0.95 * gearAlpha, isFrozen);
            }
          }
        }
      }

      // 4. Stage 5 KO: High-arcing Coiled Brass Watch-Springs + Tiny Flying Gears Shower + Blue Shatter Light!
      const koFade = 1 - smooth(T_END - 0.55, T_END - 0.06, t);
      if (koFade > 0.02) {
        for (const sp of koSprings) {
          drawWatchSpring(p, sp, G, koFade);
        }
        for (const tg of koTinyGears) {
          drawMiniGear(p, tg.x, tg.y, tg.r, tg.rot, tg.teeth, G, 0.95 * koFade, false);
        }
      }

      for (const b of bits.list) {
        const bf = clamp(b.life / 0.35) * st.fade;
        p.disc(b.x, b.y, b.s * 0.72, b.c || D[5], bf);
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
