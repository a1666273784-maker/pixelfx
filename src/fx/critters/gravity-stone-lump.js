// Gravity Stone Lump ("critters/gravity-stone-lump" — 【重力石团小怪物特效】):
// Six sustained, looping/held action states across a 12.0s showcase (`384x200`, 30fps):
// 1. 【待机 Idle (0.00..1.85s)】: Minimalist grey stone sphere with two glowing yellow eyes & natural blinks sits calmly on
//    the ground while its blue-violet core orbits a small circle and tiny pebbles bob in anti-gravity around it.
// 2. 【奇妙小动作 Eco Quirk (1.85..4.75s)】: Gravity suddenly slips — the stone lump drifts higher and higher into the air,
//    panicking and wobbling while its core darts erratically; then drops "THUD!" straight back onto the floor carving a
//    small dent crater, blinks its eyes twice, and settles calmly back into place.
// 3. 【移动 — 石球滚动 Move (4.75..6.75s)】: Rolls continuously forward like a heavy stone boulder (`2` full turns), rotating
//    its surface rock facets while the blue-violet core revolves half a turn per stone rotation, leaving faint gravel scuffs.
// 4. 【普通攻击 Basic Attack (6.75..7.80s)】: Plain, direct short forward roll bump straight into the target with its stone
//    body, knocking loose just a few small stone chips — clean & unadorned with zero flashy extras.
// 5. 【技能攻击 Skill Attack — 重力翻转 (7.80..10.35s)】: The blue-violet core surges upward and expands into a massive
//    spinning gravity vortex; the target & loose pebbles float straight off the ground, frozen helplessly in mid-air; then
//    the vortex violently implodes inward and SLAMS everything down into the floor, blasting out radiating luminous cracks,
//    crescent shockwaves, flying rocks, and stone dust (ZERO projectiles!).
// 6. 【倒地 KO (10.35..12.00s)】: Core flickers out, floating pebbles clatter down, yellow eyes dim dark, sphere cracks into
//    separating stone chunks, and collapses into a grey rubble mound with faint violet afterglow before clearing to 0 px.
import {
  Particles,
  Bits,
  Lights,
  P,
  B,
  Rng,
  fit,
  band,
  clamp,
  smooth,
  seg,
  ease,
  lerp,
  mix,
  rand,
  TAU,
  WHITE,
} from "../../core/index.js";
import { shadow } from "./_lib.js";
import { stone as makeStoneCols, makeCracks, drawCracks, frontCrescent, rock, rockShape, SOOT } from "../impacts/_lib.js";

export const meta = {
  name: "Gravity stone lump",
  desc: "A minimalist grey stone critter with glowing yellow eyes and a blue-violet core floats in panic, rolls forward, headbutts plainly, slams foes with a gravity vortex, and crumbles.",
  tags: ["critter", "monster", "stone", "gravity", "vortex", "slam", "minimal", "one-shot"],
  size: [384, 200],
  origin: [128, 152],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 6-step Blue-Violet Gravity Core & Vortex ramp
    palette: ["#0c0824", "#241862", "#4c36b4", "#7e66f2", "#bba8ff", "#ffffff"],
    // 6-step Grey Stone Sphere ramp (dark outline -> shadow -> body -> lit -> rim)
    stone: ["#16171e", "#343642", "#5c6070", "#868c9e", "#b4bacb", "#dfe4f2"],
    // 5-step Warm Glowing Yellow Eyes ramp
    eye: ["#523004", "#b8780a", "#ffbe22", "#fff07e", "#ffffff"],
    seed: 53,
  },
};

// Safe local canvas bounds (`size: [384, 200]`, `origin: [128, 152]` -> x in [-128..255], y in [-152..47])
const X0 = -124, X1 = 250, Y0 = -148, Y1 = 42;
const cxCl = (v) => clamp(v, X0 + 2, X1 - 2);
const cyCl = (v) => clamp(v, Y0 + 2, Y1 - 2);

// 6-Stage Choreography Timestamps (12.0s = 360 frames at 30 fps)
const T_QUIRK = 1.85;       // 1.85..4.75s : Anti-gravity drift up -> panic wobble -> THUD small dent -> blink
const T_Q_PEAK = 3.45;
const T_Q_THUD = 3.74;
const T_Q_END = 4.75;
const T_MOVE = 4.75;        // 4.75..6.75s : "石球滚动" steady rolling forward (-68 -> -4), 2 turns
const T_ROLL_END = 6.50;
const T_BASIC = 6.75;       // 6.75..7.80s : Plain forward roll bump (+34) + few pebble drops
const T_BASIC_HIT = 7.14;
const T_BASIC_END = 7.80;
const T_SKILL = 7.80;       // 7.80..10.35s : Core rises & blooms -> gravity flip float lock -> reverse implode -> HEAVY SLAM!
const T_VORTEX_ON = 8.08;
const T_FLOAT_LOCK = 8.95;
const T_IMPLODE = 9.08;
const T_POINT = 9.36;
const T_SLAM = 9.52;
const T_KO = 10.35;         // 10.35..12.00s : Core flickers out -> pebbles drop -> eyes dim -> fracture -> crumble & fade to 0
const T_KO_OUT = 10.72;
const T_KO_SPLIT = 11.08;
const T_KO_CRUMBLE = 11.46;
const T_END = meta.duration;

const X_IDLE = -68;
const X_ATK = -4;
const X_TARGET = 82;
const R_STONE = 14.2;

function safeGlow(p, x, y, r, col, a) {
  if (a <= 0.02 || r <= 0.5) return;
  const gx = clamp(x, X0 + r + 1, X1 - r - 1);
  const gy = clamp(y, Y0 + r + 1, Y1 - r - 1);
  p.glow(gx, gy, r, col, a);
}

// Smooth zero-Bayer-noise elliptical/circular ring (`blendPx`)
function drawCleanRing(p, cx, cy, rx, ry, w, col, alpha, maxY = Y1) {
  if (alpha <= 0.03 || rx <= 0.6 || ry <= 0.4) return;
  const xMin = Math.max(X0, cx - rx - w - 1), xMax = Math.min(X1, cx + rx + w + 1);
  const yMin = Math.max(Y0, cy - ry - w - 1), yMax = Math.min(maxY, cy + ry + w + 1);
  if (xMin >= xMax || yMin >= yMax) return;
  p.each(xMin, yMin, xMax, yMax, (lx, ly, sx, sy) => {
    const d = Math.hypot((lx - cx) / rx, (ly - cy) / ry);
    const bandPx = Math.abs(d - 1.0) * Math.min(rx, ry);
    if (bandPx > w * 0.5) return;
    const v = 1 - bandPx / (w * 0.5);
    const c = mix(col, WHITE, clamp(v * 0.55));
    p.blendPx(sx, sy, c, alpha * clamp(0.28 + 0.72 * v));
  });
}

// Smooth upward anti-gravity lifting streamer crescent (`blend`, zero dither noise!)
function drawLiftArc(p, cx, cy, r, angSpan, colCore, colEdge, width, alpha, centerAng = -Math.PI * 0.5, rxScale = 1.0) {
  if (alpha <= 0.03 || r <= 2) return;
  const steps = Math.max(16, Math.ceil(r * 1.4));
  const half = Math.ceil(width * 0.5);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = centerAng + lerp(-angSpan, angSpan, u);
    const px = Math.round(cx + Math.cos(a) * r * rxScale);
    const py = Math.round(cy + Math.sin(a) * r * 0.55);
    if (px < X0 + 2 || px > X1 - 2 || py < Y0 + 2 || py > 1) continue;
    const edgeFade = Math.sin(u * Math.PI);
    for (let oy = -half; oy <= half; oy++) {
      for (let ox = -half; ox <= half; ox++) {
        const bx = px + ox, by = py + oy;
        if (bx < X0 || bx > X1 || by < Y0 || by > 1) continue;
        const d = Math.hypot(ox, oy);
        if (d > half + 0.35) continue;
        const c = d < half * 0.45 ? colCore : colEdge;
        p.blend(bx, by, c, alpha * edgeFade * (1 - d / (half + 0.8)));
      }
    }
  }
}

// Minimalist Gravity Core Orb (clean luminous blue-violet nucleus with smooth halo)
function drawGravityCore(p, x, y, r, pulse, Core, alpha = 1) {
  if (alpha <= 0.03 || r <= 0.4) return;
  const cx = cxCl(x), cy = cyCl(y);
  const ri = Math.ceil(r + 2);
  safeGlow(p, cx, cy, r * 3.4, Core[3], alpha * (0.42 + 0.16 * pulse));
  for (let dy = -ri; dy <= ri; dy++) {
    for (let dx = -ri; dx <= ri; dx++) {
      const px = Math.round(cx + dx), py = Math.round(cy + dy);
      if (px < X0 || px > X1 || py < Y0 || py > Y1) continue;
      const d = Math.hypot(dx, dy) / r;
      if (d > 1.18) continue;
      let col, a;
      if (d < 0.36) {
        col = WHITE;
        a = alpha;
      } else if (d < 0.68) {
        col = Core[4];
        a = alpha * 0.96;
      } else if (d < 0.96) {
        col = Core[3];
        a = alpha * 0.90;
      } else {
        col = Core[1];
        a = alpha * (1 - (d - 0.96) / 0.22);
      }
      if (a >= 0.98) p.px(px, py, col);
      else p.blend(px, py, col, clamp(a, 0, 1));
    }
  }
}

// Massive Spinning Blue-Violet Gravity Vortex (`旋转的重力漩涡`) — clean per-pixel spiral SDF via `blendPx`!
function drawGravityVortex(p, cx, cy, radius, rot, Core, alpha, implodeFlash = 0) {
  if (alpha <= 0.03 || radius <= 2.2) return;
  const ry = radius * 0.64; // Perspective tilt so it looms like a dramatic overhead gravitational well
  const rPad = radius + 6;
  const xMin = Math.max(X0, cx - rPad), xMax = Math.min(X1, cx + rPad);
  const yMin = Math.max(Y0, cy - rPad * 0.72), yMax = Math.min(2, cy + rPad * 0.72);
  if (xMin >= xMax || yMin >= yMax) return;

  safeGlow(p, cx, cy, Math.min(46, radius * 1.45), Core[2], alpha * 0.55);
  safeGlow(p, cx, cy, Math.min(34, radius * 0.95), Core[3], alpha * 0.45);

  p.each(xMin, yMin, xMax, yMax, (lx, ly, sx, sy) => {
    const dx = lx - cx;
    const dy = (ly - cy) / 0.64;
    const dist = Math.hypot(dx, dy);
    const u = dist / radius;
    if (u > 1.05) return;

    const ang = Math.atan2(dy, dx);
    // Black singularity heart + glowing inner photon ring
    if (u < 0.22) {
      const heartA = alpha * smooth(0.22, 0.14, u);
      p.blendPx(sx, sy, implodeFlash > 0.4 ? WHITE : Core[0], heartA);
      return;
    }
    if (u < 0.31) {
      const ringV = 1 - Math.abs(u - 0.265) / 0.045;
      if (ringV > 0) {
        p.blendPx(sx, sy, mix(Core[4], WHITE, clamp(ringV * 0.8 + implodeFlash * 0.5)), alpha * clamp(ringV * 1.15));
      }
      return;
    }

    // 4-arm tightly wound logarithmic spiral arms
    const spiralPhase = ang * 4 + Math.log(Math.max(0.18, u)) * 10.5 - rot * 4;
    const arm = Math.pow(0.5 + 0.5 * Math.cos(spiralPhase), 2.1);
    const env = smooth(0.28, 0.40, u) * (1 - smooth(0.58, 1.03, u));
    const intensity = env * (0.28 + 0.72 * arm);
    if (intensity <= 0.04) return;

    const col = intensity > 0.72 ? WHITE : intensity > 0.50 ? Core[4] : intensity > 0.28 ? Core[3] : Core[2];
    p.blendPx(sx, sy, col, clamp(alpha * intensity * 1.18, 0, 1));
  });
}

// Compute kinematic pose & effect state across all 6 sustained stages
function lumpStateAt(t) {
  let x = X_IDLE;
  let y = 0;
  let rx = R_STONE;
  let ry = R_STONE * 0.94;
  let rollAng = 0;
  let tiltA = 0;
  let wobbleX = 0;
  let coreX = X_IDLE + 19;
  let coreY = -18;
  let coreR = 4.1;
  let coreAlpha = 1;
  let corePulse = 0.5 + 0.5 * Math.sin(t * 5.2);
  let eyeMode = "calm"; // "calm", "panic", "focus", "dim"
  let eyeBlink = 0;
  let eyeGlow = 1;
  let pebbleMode = "idle"; // "idle", "quirk", "none", "ko"
  let crackAmt = 0;
  let splitSep = 0;
  let bodyAlpha = 1;

  if (t < T_QUIRK) {
    // Stage 1: 【待机 Idle (0.00..1.85s)】 Quiet heavy rest + tiny breathing + slow circular core orbit + blinking
    const br = Math.sin((t / T_QUIRK) * TAU * 2.0);
    rx = R_STONE + br * 0.45;
    ry = R_STONE * 0.94 - br * 0.42;
    eyeBlink = (t > 0.55 && t < 0.71) || (t > 1.32 && t < 1.46) ? 1 : 0;
    const cAng = t * 2.1 - 0.5;
    coreX = x + Math.cos(cAng) * 21;
    coreY = -15 + Math.sin(cAng) * 9.5;
    pebbleMode = "idle";
  } else if (t < T_MOVE) {
    // Stage 2: 【奇妙小动作 Eco Quirk (1.85..4.75s)】 Gravity slips -> rises high wobbling frantically -> drops THUD! -> blinks
    if (t < T_Q_PEAK) {
      const u = seg(t, T_QUIRK, T_Q_PEAK);
      const lift = ease.inOutQuad(u);
      y = -lift * 42 + Math.sin(t * 9.5) * 1.6 * u;
      wobbleX = Math.sin(t * 24) * 3.8 * smooth(0.18, 0.95, u);
      tiltA = Math.sin(t * 17) * 0.22 * smooth(0.2, 0.9, u);
      eyeMode = u > 0.16 ? "panic" : "calm";
      // Core goes haywire orbiting wildly around the panicking stone lump!
      const cAng = t * (4.0 + u * 8.5);
      const cRad = 20 + Math.sin(t * 11) * 7 * u;
      coreX = x + wobbleX + Math.cos(cAng) * cRad;
      coreY = y - 14 + Math.sin(cAng * 1.4) * (10 + 7 * u);
      pebbleMode = "quirk";
    } else if (t < T_Q_THUD) {
      const u = ease.inCubic(seg(t, T_Q_PEAK, T_Q_THUD));
      y = lerp(-42, 0, u);
      wobbleX = Math.sin(t * 30) * 1.8 * (1 - u);
      rx = R_STONE * lerp(0.95, 1.0, u);
      ry = R_STONE * lerp(1.06, 0.92, u);
      eyeMode = "panic";
      coreX = x + wobbleX + Math.cos(t * 11) * 21;
      coreY = y - 15 + Math.sin(t * 13) * 8;
      pebbleMode = "quirk";
    } else {
      // Thud squash & recover in small dent -> blink twice -> stay calm!
      const u = seg(t, T_Q_THUD, T_Q_END);
      const sq = Math.exp(-u / 0.16) * Math.cos(u * 18);
      rx = R_STONE * (1 + sq * 0.24);
      ry = R_STONE * (0.94 - sq * 0.22);
      y = 1.8 * (1 - smooth(0.65, 1.0, u)); // Sitting slightly in its fresh small floor dent!
      eyeBlink = (u > 0.28 && u < 0.42) || (u > 0.56 && u < 0.68) ? 1 : 0;
      const cAng = (t - T_Q_THUD) * 2.1 + 1.0;
      coreX = x + Math.cos(cAng) * 21;
      coreY = -15 + Math.sin(cAng) * 9.5;
      pebbleMode = u > 0.35 ? "idle" : "none";
    }
  } else if (t < T_BASIC) {
    // Stage 3: 【移动 — 石球滚动 Move (4.75..6.75s)】 Continuous heavy boulder rolling! Every full turn -> core revolves half a turn!
    const u = ease.inOutQuad(seg(t, T_MOVE, T_ROLL_END));
    x = lerp(X_IDLE, X_ATK, u);
    rollAng = u * TAU * 2.0; // Exact 2 full stone revolutions
    // Vertical micro-bob synchronized with oval rock rolling steps
    const rollBob = Math.abs(Math.sin(rollAng * 2)) * 1.4;
    y = -rollBob;
    rx = R_STONE;
    ry = R_STONE * 0.96;
    // "每滚一圈小核心绕着它转半圈" -> core angle advances exactly 0.5 * rollAng!
    const cAng = 1.0 + (T_Q_END - T_Q_THUD) * 2.1 + rollAng * 0.5;
    coreX = x + Math.cos(cAng) * 21;
    coreY = y - 15 + Math.sin(cAng) * 10;
    pebbleMode = t >= T_ROLL_END ? "idle" : "none";
  } else if (t < T_SKILL) {
    // Stage 4: 【普通攻击 Basic Attack (6.75..7.80s)】 Plain direct forward roll-bump & return — zero flashy extras!
    if (t < T_BASIC_HIT) {
      const u = ease.inQuad(seg(t, T_BASIC, T_BASIC_HIT));
      x = lerp(X_ATK, X_ATK + 38, u);
      rollAng = u * TAU * 0.72;
      rx = R_STONE * (1 + u * 0.06);
      ry = R_STONE * (0.94 - u * 0.04);
    } else if (t < T_BASIC_HIT + 0.14) {
      const u = seg(t, T_BASIC_HIT, T_BASIC_HIT + 0.14);
      x = X_ATK + 38 - u * 4;
      rollAng = 0.72 * TAU;
      const sq = Math.sin(u * Math.PI);
      rx = R_STONE * (1 - sq * 0.16);
      ry = R_STONE * (0.94 + sq * 0.14);
    } else {
      const u = ease.outQuad(seg(t, T_BASIC_HIT + 0.14, T_BASIC_END));
      x = lerp(X_ATK + 34, X_ATK, u);
      rollAng = lerp(0.72 * TAU, 0, u);
    }
    const cAng = t * 1.8 + 0.8;
    coreX = x + Math.cos(cAng) * 20;
    coreY = -15 + Math.sin(cAng) * 9;
    pebbleMode = "idle";
  } else if (t < T_KO) {
    // Stage 5: 【技能攻击 Skill Attack — 重力翻转 (7.80..10.35s)】 Core darts over target & becomes vortex; stone braces heavy!
    x = X_ATK;
    eyeMode = "focus";
    pebbleMode = "none";
    if (t < T_VORTEX_ON) {
      const u = ease.outQuad(seg(t, T_SKILL, T_VORTEX_ON));
      coreX = lerp(X_ATK + 20, X_TARGET, u);
      coreY = lerp(-15, -66, u);
      coreR = lerp(4.1, 7.5, u);
    } else if (t < T_SLAM) {
      // Vortex takes over core visually; lump braces firmly onto the ground!
      coreAlpha = 0;
      const brace = smooth(T_VORTEX_ON, T_VORTEX_ON + 0.25, t) * (1 - smooth(T_SLAM - 0.06, T_SLAM, t));
      rx = R_STONE * (1 + brace * 0.08);
      ry = R_STONE * (0.94 - brace * 0.06);
      if (t >= T_IMPLODE && t < T_SLAM) {
        const su = seg(t, T_IMPLODE, T_SLAM);
        y = -Math.sin(su * Math.PI) * 3.0;
      }
    } else {
      // Post-slam rebound settle & core returns peacefully beside the stone lump
      const u = ease.outQuad(seg(t, T_SLAM, T_KO));
      const sq = Math.exp(-u / 0.14) * Math.cos(u * 16);
      rx = R_STONE * (1 + sq * 0.16);
      ry = R_STONE * (0.94 - sq * 0.14);
      coreAlpha = smooth(0.32, 0.72, u);
      coreX = lerp(X_TARGET, X_ATK + 20, smooth(0.25, 0.85, u));
      coreY = lerp(-36, -15, smooth(0.25, 0.85, u));
    }
  } else {
    // Stage 6: 【倒地 KO (10.35..12.00s)】 Core flickers & dies -> pebbles drop -> eyes dim -> fractures & crumbles!
    x = X_ATK;
    pebbleMode = "ko";
    const cAng = t * 1.4;
    coreX = x + Math.cos(cAng) * 19;
    coreY = -15 + Math.sin(cAng) * 8;
    if (t < T_KO_OUT) {
      const u = seg(t, T_KO, T_KO_OUT);
      // Core sputters/blinks erratically then extinguishes!
      const flick = Math.sin(u * 38) > -0.15 ? (1 - u * 0.5) : 0.15;
      coreAlpha = flick * (1 - smooth(0.75, 1.0, u));
      eyeGlow = 1 - smooth(0.35, 1.0, u);
    } else if (t < T_KO_SPLIT) {
      const u = seg(t, T_KO_OUT, T_KO_SPLIT);
      coreAlpha = 0;
      eyeGlow = 0;
      eyeMode = "dim";
      crackAmt = ease.outQuad(u);
      wobbleX = Math.sin(t * 36) * 0.8 * (1 - u);
    } else if (t < T_KO_CRUMBLE) {
      const u = ease.inQuad(seg(t, T_KO_SPLIT, T_KO_CRUMBLE));
      coreAlpha = 0;
      eyeGlow = 0;
      eyeMode = "dim";
      crackAmt = 1;
      splitSep = u;
      y = u * 2.5;
      bodyAlpha = 1 - smooth(0.65, 1.0, u);
    } else {
      coreAlpha = 0;
      bodyAlpha = 0;
    }
  }

  return {
    x: x + wobbleX,
    y,
    rx,
    ry,
    rollAng,
    tiltA,
    coreX,
    coreY,
    coreR,
    coreAlpha,
    corePulse,
    eyeMode,
    eyeBlink,
    eyeGlow,
    pebbleMode,
    crackAmt,
    splitSep,
    bodyAlpha,
  };
}

// Draw minimalist Grey Round Stone Lump (`灰色圆石球 + 两个发光黄色小眼睛`, optionally splitting into 3 cracked chunks on KO!)
function drawStoneLump(p, st, Stone, Eye, Core) {
  if (st.bodyAlpha <= 0.03) return;
  const cx = st.x;
  const cy = st.y - st.ry * 0.94;
  const totAng = st.rollAng + st.tiltA;
  const ca = Math.cos(totAng), sa = Math.sin(totAng);
  const sep = st.splitSep * 6.5;

  const pad = Math.ceil(Math.max(st.rx, st.ry) + sep + 3);
  const xMin = Math.max(X0, Math.floor(cx - pad));
  const xMax = Math.min(X1, Math.ceil(cx + pad));
  const yMin = Math.max(Y0, Math.floor(cy - pad));
  const yMax = Math.min(2, Math.ceil(cy + pad));

  for (let py = yMin; py <= yMax; py++) {
    for (let px = xMin; px <= xMax; px++) {
      // For KO fracture separation, evaluate 3 split wedges shifting apart slightly
      let dx = px - cx;
      let dy = py - cy;
      if (sep > 0.1) {
        if (dx < -1.5 && dy < 1.5) {
          dx += sep * 0.85;
          dy += sep * 0.35;
        } else if (dx >= 1.5 && dy < 1.5) {
          dx -= sep * 0.90;
          dy += sep * 0.25;
        } else {
          dy -= sep * 0.55;
        }
      }

      // Rotate into stone's rolling local frame
      const lx = dx * ca + dy * sa;
      const ly = -dx * sa + dy * ca;
      const nx = lx / st.rx;
      const ny = ly / st.ry;

      // Subtle authentic pebble unevenness around the perimeter
      const ang = Math.atan2(ny, nx);
      const bump = 1 + 0.035 * Math.cos(ang * 3 + 0.6) + 0.025 * Math.sin(ang * 5 - 1.1);
      const d = Math.hypot(nx, ny) / bump;
      if (d > 1.06) continue;

      // KO internal jagged rocky fracture lines splitting the stone into pieces (`身体裂成几块`)!
      if (st.crackAmt > 0.05) {
        const zig1 = Math.sin(ny * 10.5) * 0.085;
        const zig2 = Math.cos(nx * 11.0) * 0.080;
        const crack1 = Math.abs((nx * 0.85 - ny * 0.35 + zig1)) < 0.055 * st.crackAmt && ny < 0.55;
        const crack2 = Math.abs((nx * 0.35 + ny * 0.82 - 0.14 + zig2)) < 0.050 * st.crackAmt && nx > -0.45;
        if (crack1 || crack2) {
          p.blend(px, py, Stone[0], st.bodyAlpha);
          continue;
        }
      }

      let col;
      if (d > 0.90) {
        col = Stone[0];
      } else {
        // World-space top-left sunlight shading (constant illumination regardless of sphere roll!)
        const wnx = dx / st.rx, wny = dy / st.ry;
        const lightVal = -wnx * 0.55 - wny * 0.72;
        // Minimalist rotating stone edge bevels (subtly communicates boulder roll without polka dots!)
        const facetA = Math.abs(nx + 0.32) < 0.12 && ny > 0.25 && ny < 0.62;
        const facetB = Math.abs(nx - 0.48) < 0.10 && Math.abs(ny + 0.15) < 0.22;
        if (facetA || facetB) {
          col = lightVal > 0.18 ? Stone[3] : Stone[2];
        } else if (lightVal > 0.58 && d < 0.78) {
          col = Stone[5];
        } else if (lightVal > 0.22) {
          col = Stone[4];
        } else if (lightVal > -0.22) {
          col = Stone[3];
        } else {
          col = Stone[2];
        }
      }

      if (st.bodyAlpha >= 0.99) p.px(px, py, col);
      else p.blend(px, py, col, st.bodyAlpha);
    }
  }

  // Two Glowing Yellow Little Eyes (`两个发光的黄色小眼睛`, rolling along front face!)
  const cosRoll = Math.cos(st.rollAng);
  // Keep eyes readable on front face while rolling subtly across rotation
  const eyeVis = st.splitSep > 0.7 ? 0 : clamp((cosRoll + 1.0) * 0.65 + 0.25, 0.25, 1.0);
  if (eyeVis > 0.15) {
    const faceOffX = Math.sin(st.rollAng) * st.rx * 0.42;
    const faceOffY = -Math.sin(st.rollAng) * st.ry * 0.12 + st.splitSep * 2.5;
    const blinkH = st.eyeBlink > 0.5 ? 0.30 : st.eyeMode === "panic" ? 1.25 : st.eyeMode === "focus" ? 0.82 : 1.0;

    for (const side of [-1, 1]) {
      const ex = cxCl(cx + 3.2 + side * 3.6 + faceOffX * 0.45);
      const ey = cyCl(Math.min(-2, cy - 1.5 + faceOffY));
      const ew = st.eyeMode === "panic" ? 2.1 : 1.75;
      const eh = 2.05 * blinkH;

      if (st.eyeGlow > 0.12 && st.eyeBlink < 0.5) {
        safeGlow(p, ex, ey, 6.5, Eye[3], st.eyeGlow * st.bodyAlpha * eyeVis * 0.45);
      }

      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const px = Math.round(ex + dx), py = Math.round(ey + dy);
          if (px < X0 || px > X1 || py < Y0 || py > 1) continue;
          const ed = Math.hypot(dx / ew, dy / Math.max(0.45, eh));
          if (ed > 1.15) continue;
          let ec;
          if (st.eyeBlink > 0.5 || st.eyeGlow <= 0.08) {
            ec = Stone[0];
          } else if (ed < 0.48) {
            ec = mix(Stone[1], Eye[4], st.eyeGlow);
          } else if (ed < 0.88) {
            ec = mix(Stone[1], Eye[2], st.eyeGlow);
          } else {
            ec = Eye[0];
          }
          p.blend(px, py, ec, st.bodyAlpha * eyeVis);
        }
      }
    }
  }
}

export function create(o) {
  const Core = fit(o.palette, 6);
  const Stone = fit(o.stone, 6);
  const Eye = fit(o.eye, 5);
  const stCols = makeStoneCols("#6e7282");
  const R = new Rng(o.seed);
  const floor = () => 0;

  const ps = new Particles({ rng: R, ground: floor, sparks: [WHITE, Core[4], Core[3], Core[2]] });
  const bits = new Bits({ ground: floor });
  const lights = new Lights();

  // Idle floating pebbles (`周围几粒小碎石轻轻悬浮、上下浮动`)
  const floatPebbles = Array.from({ length: 6 }, (_, i) => ({
    ox: [-24, -14, 14, 24, -6, 18][i],
    oy: [-14, -28, -26, -12, -34, -20][i],
    bobPh: i * 1.15,
    sz: i % 2 === 0 ? 2 : 1,
  }));

  // Gravity-reversed target boulders + 18 lifting rocks for Skill Attack!
  const liftRocks = Array.from({ length: 18 }, (_, i) => ({
    x0: X_TARGET + R.range(-34, 34),
    hoverY: -R.range(18, 48),
    driftX: R.range(-6, 6),
    sz: i < 5 ? 3 : i < 12 ? 2 : 1,
    ph: R.range(0, TAU),
  }));

  // Deep radiating floor cracks for Skill Gravity Slam (`砸出一圈碎裂的地面裂纹`), shifted to X_TARGET!
  const rawCracks = makeCracks(R, 12, { len: [18, 48], dive: 0.52, maxY: 18, forks: 0.72, x0: [2, 8] });
  const slamCracks = rawCracks.map((c) => ({
    ...c,
    pts: c.pts.map(([x, y, d]) => [cxCl(x + X_TARGET), clamp(y, 0.5, 19), d]),
    kids: c.kids.map((k) => k.map(([x, y, d]) => [cxCl(x + X_TARGET), clamp(y, 0.5, 19), d])),
  }));

  const gravelTrail = [];
  let t = 0;
  let quirkThudDone = false;
  let basicHitDone = false;
  let skillSlamDone = false;
  let koDropDone = false;
  let koCrumbleDone = false;
  let trailAcc = 0, koMoteAcc = 0, slamDustAcc = 0;

  return {
    update(dt) {
      t += dt;
      const st = lumpStateAt(t);

      // Stage 2 Eco Quirk THUD (`3.74s`): Small dent + puff of grit & dust!
      if (!quirkThudDone && t >= T_Q_THUD) {
        quirkThudDone = true;
        lights.add(X_IDLE, -4, 26, Core[3], 0.35, 0.22);
        for (let i = 0; i < 10; i++) {
          const s = i % 2 ? 1 : -1;
          ps.spawn(P.DUST, X_IDLE + s * R.range(4, 12), -1, s * R.range(18, 52), -R.range(6, 22), R.range(0.28, 0.52), stCols.dust, R.range(1.6, 2.8));
          bits.add({
            kind: B.SHARD,
            x: X_IDLE + s * R.range(2, 8),
            y: -1,
            vx: s * R.range(22, 65),
            vy: -R.range(24, 58),
            g: 1.0,
            drag: 0.4,
            bounce: 0.35,
            life: R.range(0.28, 0.46),
            a: R.range(0, TAU),
            va: R.range(-12, 12),
            s: R.range(1.2, 2.0),
            c: Stone[R.int(2, 4)],
          });
        }
      }

      // Stage 3 Move: Faint stone gravel trace along rolled floor (`留下淡淡的碎石痕迹`)
      if (t >= T_MOVE && t < T_ROLL_END) {
        trailAcc += dt * 36;
        while (trailAcc >= 1) {
          trailAcc -= 1;
          gravelTrail.push({
            x: cxCl(st.x - 4 + R.range(-3, 3)),
            y: R.range(-0.5, 1.5),
            s: R.chance(0.35) ? 2 : 1,
            col: R.chance(0.5) ? Stone[2] : Stone[3],
            age: 0,
            max: 1.45,
          });
        }
      }
      for (let i = gravelTrail.length - 1; i >= 0; i--) {
        gravelTrail[i].age += dt;
        if (gravelTrail[i].age >= gravelTrail[i].max || t >= T_SKILL) gravelTrail.splice(i, 1);
      }

      // Stage 4 Basic Attack (`7.14s`): Plain unadorned stone bump — ONLY ~6 falling stone chips!
      if (!basicHitDone && t >= T_BASIC_HIT) {
        basicHitDone = true;
        for (let i = 0; i < 6; i++) {
          bits.add({
            kind: B.SHARD,
            x: X_ATK + 44 + R.range(-3, 3),
            y: -10 + R.range(-4, 4),
            vx: R.range(10, 44),
            vy: -R.range(14, 38),
            g: 1.0,
            drag: 0.4,
            bounce: 0.3,
            life: R.range(0.28, 0.42),
            a: R.range(0, TAU),
            va: R.range(-10, 10),
            s: R.range(1.2, 1.8),
            c: Stone[R.int(2, 4)],
          });
        }
      }

      // Stage 5 Skill Attack SLAM (`9.52s`): Cataclysmic gravity slam into floor cracks, rocks, dust & sparks!
      if (!skillSlamDone && t >= T_SLAM) {
        skillSlamDone = true;
        lights.add(X_TARGET, -12, 86, Core[4], 0.92, 0.45);
        lights.add(X_TARGET, -4, 54, WHITE, 1.0, 0.16);
        for (let i = 0; i < 36; i++) {
          const low = i < 12, s = R.sign();
          const a = low ? (s > 0 ? -R.range(0.05, 0.5) : Math.PI + R.range(0.05, 0.5)) : -Math.PI * 0.5 + R.range(-1.1, 1.1);
          const sp = low ? R.range(120, 260) : R.range(130, 320);
          ps.spawn(P.SPARK, X_TARGET + R.range(-8, 8), -1, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.18, 0.46), WHITE, 1);
        }
        for (let i = 0; i < 18; i++) {
          const sz = i < 4 ? 4 : R.int(1, 3);
          const a = -Math.PI * 0.5 + R.range(-0.62, 0.62);
          const sp = sz > 3 ? R.range(95, 165) : R.range(130, 290);
          bits.add({
            kind: B.CHUNK,
            x: cxCl(X_TARGET + R.range(-10, 10)),
            y: -2,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            g: 1.0,
            drag: 0.4,
            bounce: 0.36,
            life: Math.min(R.range(0.7, 1.15), T_KO - t + 0.15),
            a: R.range(0, TAU),
            va: R.range(-14, 14),
            s: sz,
            pts: rockShape(R),
          });
        }
        for (let i = 0; i < 56; i++) {
          const u = R.range(-1, 1), a = -Math.PI * 0.5 + u * 0.68, sp = R.range(90, 290) * (1 - 0.3 * Math.abs(u));
          ps.spawn(P.GRIT, cxCl(X_TARGET + u * 8), -1, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.45, 0.95), R.pick([Stone[3], Stone[2], Stone[4]]), R.chance(0.35) ? 2 : 1);
        }
        for (let i = 0; i < 18; i++) {
          const s = R.sign();
          ps.spawn(P.SMOKE, cxCl(X_TARGET + s * R.range(2, 16)), -R.range(2, 8), s * R.range(18, 72), -R.range(16, 68), R.range(0.55, 0.95), stCols.dust, R.range(3.8, 7.5), 0);
        }
      }
      if (t >= T_SLAM && t < T_SLAM + 0.25) {
        slamDustAcc += dt * 72;
        while (slamDustAcc >= 1) {
          slamDustAcc -= 1;
          const s = R.sign();
          ps.spawn(P.DUST, cxCl(X_TARGET + s * R.range(8, 36)), -1, s * R.range(30, 85), -R.range(8, 28), R.range(0.26, 0.48), stCols.dust, R.range(1.6, 2.8));
        }
      }

      // Stage 6 KO: Pebbles drop onto floor (`10.72s`) + stone chunks fracture & crumble (`11.40s`)!
      if (!koDropDone && t >= T_KO_OUT) {
        koDropDone = true;
        for (const fp of floatPebbles) {
          bits.add({
            kind: B.SHARD,
            x: X_ATK + fp.ox,
            y: fp.oy,
            vx: R.range(-14, 14),
            vy: R.range(8, 26),
            g: 1.0,
            drag: 0.35,
            bounce: 0.3,
            life: 0.55,
            a: R.range(0, TAU),
            va: R.range(-8, 8),
            s: fp.sz + 0.5,
            c: Stone[3],
          });
        }
      }
      if (!koCrumbleDone && t >= T_KO_CRUMBLE) {
        koCrumbleDone = true;
        // 4 heavy grey stone chunks separating & bouncing onto floor ("身体裂成几块")
        for (let i = 0; i < 4; i++) {
          const dir = i < 2 ? -1 : 1;
          bits.add({
            kind: B.CHUNK,
            x: X_ATK + dir * R.range(3, 8),
            y: -R.range(6, 14),
            vx: dir * R.range(24, 52),
            vy: -R.range(24, 46),
            g: 1.0,
            drag: 0.35,
            bounce: 0.28,
            life: 0.44,
            a: R.range(0, TAU),
            va: dir * R.range(6, 12),
            s: i % 2 === 0 ? 4.4 : 3.4,
            pts: rockShape(R),
          });
        }
        for (let i = 0; i < 16; i++) {
          const a = -Math.PI * 0.5 + R.range(-1.2, 1.2);
          const sp = R.range(18, 62);
          bits.add({
            kind: B.SHARD,
            x: X_ATK + R.range(-12, 12),
            y: -R.range(3, 12),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            g: 1.0,
            drag: 0.35,
            bounce: 0.25,
            life: 0.42,
            a: R.range(0, TAU),
            va: R.range(-12, 12),
            s: R.range(1.4, 2.2),
            c: Stone[R.int(1, 4)],
          });
        }
      }
      if (t >= T_KO_CRUMBLE && t < T_END - 0.24) {
        koMoteAcc += dt * 60;
        while (koMoteAcc >= 1) {
          koMoteAcc -= 1;
          ps.spawn(
            P.MOTE,
            X_ATK + R.range(-18, 18),
            -R.range(1, 8),
            R.range(-10, 10),
            -R.range(12, 32),
            R.range(0.22, 0.36),
            R.chance(0.45) ? Core[3] : Stone[3],
            R.range(1.0, 1.8),
          );
        }
      }

      ps.update(dt);
      bits.update(dt);
      lights.update(dt);

      if (t >= T_END - 0.08) {
        ps.list.length = 0;
        bits.list.length = 0;
        lights.list.length = 0;
        gravelTrail.length = 0;
      } else {
        cullParticles(ps, X0, Y0, X1, Y1);
        cullBits(bits, X0, Y0, X1, Y1);
      }
    },

    drawBack(p) {
      if (t >= T_END - 0.06) return;
      const st = lumpStateAt(t);

      // 1. Ground Shadow (shrinks and dims cleanly when stone floats up in Eco Quirk!)
      if (st.bodyAlpha > 0.1) {
        const floatScale = clamp(1 - Math.abs(st.y) / 70, 0.35, 1.0);
        shadow(p, st.x, 1, 18 * floatScale, 4 * floatScale);
      }

      // 2. Eco Quirk small floor dent crater (`砸出一个小坑`)
      if (t >= T_Q_THUD && t < T_MOVE + 0.4) {
        const dentFade = 1 - smooth(T_MOVE, T_MOVE + 0.4, t);
        for (let dx = -9; dx <= 9; dx++) {
          const dep = Math.round(2.1 * (1 - (dx / 9) * (dx / 9)));
          for (let dy = 0; dy < dep; dy++) p.blend(cxCl(X_IDLE + dx), dy, SOOT, dentFade * 0.9);
          p.blend(cxCl(X_IDLE + dx), dep, Stone[3], dentFade * 0.7);
        }
      }

      // 3. Move faint gravel roll trail (`留下淡淡的碎石痕迹`)
      for (const gt of gravelTrail) {
        const a = 1 - smooth(0.45, 1.0, gt.age / gt.max);
        p.blend(Math.round(gt.x), Math.round(gt.y), gt.col, a * 0.85);
        if (gt.s > 1 && gt.x + 1 < X1) p.blend(Math.round(gt.x + 1), Math.round(gt.y), Stone[1], a * 0.65);
      }

      // 4. Skill Slam Result: Deep dent crater + glowing cracked stone floor (`砸出一圈碎裂的地面裂纹`)!
      if (t >= T_SLAM && t < T_KO + 0.3) {
        const u = seg(t, T_SLAM, T_KO + 0.3);
        const fade = 1 - smooth(0.62, 1.0, u);
        const heat = Math.pow(clamp(1 - (t - T_SLAM) / 0.72), 1.3);
        const HOT = [WHITE, Core[4], Core[3], Core[2]];

        // Impact crater dish
        for (let dx = -14; dx <= 14; dx++) {
          const q = Math.abs(dx) / 14;
          const dep = Math.round(3.0 * (1 - q * q));
          if (q < 0.84) {
            for (let dy = 0; dy < dep; dy++) p.blend(cxCl(X_TARGET + dx), dy, SOOT, fade);
            p.blend(cxCl(X_TARGET + dx), dep, heat > 0.4 ? Core[4] : Stone[4], fade);
          } else {
            p.blend(cxCl(X_TARGET + dx), -1, Stone[4], fade);
          }
        }
        drawCracks(
          p,
          slamCracks,
          (c) => c.len * ease.outCubic(clamp((t - T_SLAM - c.t0) / 0.10)),
          (d) => heat * clamp(1.2 - d / 40),
          HOT,
          SOOT,
          Stone[4],
          fade,
        );
        // Expanding floor shockwave band
        const ru = clamp((t - T_SLAM) / 0.48);
        if (ru < 0.92) {
          const rr = lerp(10, 74, ease.outCubic(ru));
          band(p, X_TARGET, 0.5, rr, 0.16, Math.max(1.2, 4 * (1 - ru)), ru < 0.5 ? 1 : (0.92 - ru) / 0.42, [Core[2], Core[3], Core[4], WHITE], (g) => Math.sin(g) < 0, t < T_SLAM + 0.08);
        }
      }

      // 5. KO Ground grey rubble pile & faint violet glow fading cleanly to 0
      if (t >= T_KO_CRUMBLE) {
        const pileIn = smooth(T_KO_CRUMBLE, T_KO_CRUMBLE + 0.14, t);
        const pileFade = 1 - smooth(T_KO_CRUMBLE + 0.18, T_END - 0.10, t);
        const a = pileIn * pileFade;
        if (a > 0.03) {
          safeGlow(p, X_ATK, -3, 22, Core[3], a * 0.34);
          for (let px = -16; px <= 16; px++) {
            const h = 4.8 * Math.max(0, 1 - (px / 16) * (px / 16));
            for (let py = Math.floor(-h); py <= 0; py++) {
              const g = rand(px, py, 37);
              const col = g > 0.88 ? Core[3] : g > 0.55 ? Stone[3] : g > 0.25 ? Stone[2] : Stone[1];
              p.blend(cxCl(X_ATK + px), py, col, a * 0.92);
            }
          }
        }
      }

      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 0.06) return;
      const st = lumpStateAt(t);

      // A. Minimalist Grey Stone Sphere + Glowing Yellow Eyes
      drawStoneLump(p, st, Stone, Eye, Core);

      // B. Blue-Violet Core Orb (in stages outside giant Vortex)
      if (st.coreAlpha > 0.02) {
        drawGravityCore(p, st.coreX, st.coreY, st.coreR, st.corePulse, Core, st.coreAlpha);
      }

      // C. Idle & Quirk Floating Pebbles (`周围几粒小碎石轻轻悬浮、上下浮动`)
      if (st.pebbleMode === "idle" || st.pebbleMode === "quirk") {
        const liftOff = st.pebbleMode === "quirk" ? st.y * 0.95 : 0;
        for (const fp of floatPebbles) {
          const jitter = st.pebbleMode === "quirk" ? Math.sin(t * 22 + fp.bobPh) * 3.5 : 0;
          const bob = Math.sin(t * 3.0 + fp.bobPh) * 2.2;
          const px = cxCl(Math.round(st.x + fp.ox + jitter));
          const py = cyCl(Math.round(Math.min(-2, fp.oy + liftOff + bob)));
          p.px(px, py, Stone[3]);
          if (fp.sz > 1 && px + 1 < X1) p.px(px + 1, py, Stone[1]);
        }
      }

      // D. Stage 5 Skill Attack: Gravity Vortex + Reversed-Gravity Float Stasis + Heavy Ground Slam!
      if (t >= T_VORTEX_ON && t < T_KO) {
        // 1) Gravity Vortex Expansion -> Hold -> Violent Reverse Contraction (`核心放大成旋转重力漩涡 -> 反向收缩`)
        if (t < T_SLAM) {
          let vxR = 0, vRot = t * 2.6, vAlpha = 1, implodeFlash = 0;
          if (t < T_VORTEX_ON + 0.28) {
            const u = ease.outBack(seg(t, T_VORTEX_ON, T_VORTEX_ON + 0.28), 1.4);
            vxR = lerp(7, 36, u);
          } else if (t < T_IMPLODE) {
            vxR = 36 + Math.sin(t * 10) * 1.8;
          } else if (t < T_POINT) {
            const u = ease.inCubic(seg(t, T_IMPLODE, T_POINT));
            vxR = lerp(36, 4.5, u);
            vRot = t * 2.6 - u * 9.5; // Reverses rotation violently during contraction!
            implodeFlash = u;
          } else {
            const u = seg(t, T_POINT, T_SLAM);
            vxR = lerp(4.5, 1.8, u);
            implodeFlash = 1.0;
          }
          drawGravityVortex(p, X_TARGET, -66, vxR, vRot, Core, vAlpha, implodeFlash);

          // Anti-gravity upward lift ribbons pulling from ground -> floating target
          if (t < T_IMPLODE) {
            const pullFade = smooth(T_VORTEX_ON, T_VORTEX_ON + 0.2, t) * (1 - smooth(T_IMPLODE - 0.14, T_IMPLODE, t));
            for (let w = 0; w < 3; w++) {
              const ph = (t * 2.2 + w / 3) % 1;
              const arcY = lerp(-2, -50, ph);
              const arcR = lerp(32, 18, ph);
              drawLiftArc(p, X_TARGET, arcY, arcR, 0.72, WHITE, Core[3], 2.2, Math.sin(ph * Math.PI) * 0.65 * pullFade);
            }
          } else if (t >= T_POINT) {
            // Sudden crushing downward gravity streaks accelerating everything into the floor!
            const dropU = seg(t, T_POINT, T_SLAM);
            for (let s = -2; s <= 2; s++) {
              const sx = cxCl(X_TARGET + s * 11);
              const sy0 = -64 + dropU * 26;
              const sy1 = Math.min(-2, sy0 + 28);
              for (let py = Math.round(sy0); py <= Math.round(sy1); py++) {
                const v = (py - sy0) / Math.max(1, sy1 - sy0);
                p.blend(sx, py, v > 0.7 ? WHITE : Core[4], v * 0.85);
              }
            }
          }
        }

        // 2) Floating Immobilized Target & Anti-Gravity Rocks -> Violent Slam Down (`先飘起悬停无法动弹 -> 重重砸回地面`)!
        if (t < T_SLAM) {
          let riseK;
          if (t < T_FLOAT_LOCK) {
            riseK = ease.outCubic(seg(t, T_VORTEX_ON, T_FLOAT_LOCK));
          } else if (t < T_POINT) {
            riseK = 1.0;
          } else {
            // Sudden crushing slam fall!
            riseK = 1 - ease.inQuad(seg(t, T_POINT, T_SLAM));
          }

          const tgtY = -10 - riseK * 22 + (t >= T_FLOAT_LOCK && t < T_POINT ? Math.sin(t * 62) * 1.1 : 0);
          const tgtX = X_TARGET + (t >= T_FLOAT_LOCK && t < T_POINT ? Math.sin(t * 74) * 1.2 : 0);

          // Target boulder sphere + purple gravity stasis lock rings holding it immobile in mid-air!
          if (riseK > 0.15) {
            const lockAlpha = smooth(0.15, 0.45, riseK);
            drawCleanRing(p, tgtX, tgtY, 13, 13, 2.0, Core[4], 0.85 * lockAlpha, 1);
            drawCleanRing(p, tgtX, tgtY, 17, 17, 1.4, Core[3], 0.65 * lockAlpha, 1);
          }
          p.circle(cxCl(tgtX), cyCl(tgtY), 7.2, Stone[0]);
          p.circle(cxCl(tgtX - 0.6), cyCl(tgtY - 0.6), 5.6, Stone[2]);
          p.circle(cxCl(tgtX - 1.5), cyCl(tgtY - 1.5), 3.2, Stone[4]);

          // 18 surrounding loose rocks floating upward off the ground and smashing down!
          for (const lr of liftRocks) {
            const rx = cxCl(lr.x0 + lr.driftX * riseK);
            const ry = cyCl(Math.min(-1, lerp(-1.5, lr.hoverY, riseK)));
            p.circle(rx, ry, lr.sz * 0.65 + 0.5, Stone[3]);
            if (lr.sz >= 2) p.px(cxCl(rx - 1), cyCl(ry - 1), Stone[4]);
          }
        } else {
          // 3) Ground Slam Impact Flash, Front Shock Crests, & Tumbling Boulders!
          const su = seg(t, T_SLAM, T_KO);
          const flash = Math.exp(-su / 0.08);
          if (flash > 0.04) {
            safeGlow(p, X_TARGET, -6, 48, Core[4], flash * 0.85);
            drawCleanRing(p, X_TARGET, -2, lerp(8, 72, su * 2.4), lerp(3, 18, su * 2.4), 3.4, WHITE, flash, 1);
          }
          const cu = clamp((t - T_SLAM - 0.02) / 0.48);
          if (t >= T_SLAM + 0.02 && cu < 1) {
            const fr = lerp(10, 72, ease.outCubic(cu));
            const h = 5 + 22 * Math.pow(1 - cu, 0.78);
            const w = 1.6 + 4.0 * Math.pow(1 - cu, 0.9);
            const k = cu < 0.68 ? 1 : (1 - cu) / 0.32;
            const cols = cu < 0.25 ? [WHITE, Core[4], Core[3]] : [Core[4], Core[3], stCols.lip];
            for (const dir of [-1, 1]) {
              frontCrescent(p, cxCl(X_TARGET + dir * fr), dir, h, w, cols, k);
            }
          }
          // Front ring half over crater
          const ru = clamp((t - T_SLAM) / 0.48);
          if (ru < 0.92) {
            const rr = lerp(10, 74, ease.outCubic(ru));
            band(p, X_TARGET, 0.5, rr, 0.16, Math.max(1.2, 4 * (1 - ru)), ru < 0.5 ? 1 : (0.92 - ru) / 0.42, [Core[2], Core[3], Core[4], WHITE], (g) => Math.sin(g) >= 0, t < T_SLAM + 0.08);
          }
        }
      }

      for (const b of bits.list) {
        if (b.kind === B.CHUNK) rock(p, b, stCols);
      }
      bits.draw(p);
      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}

function cullParticles(ps, x0, y0, x1, y1) {
  const L = ps.list;
  for (let i = L.length - 1; i >= 0; i--) {
    const q = L[i];
    if (q.y >= 0) {
      q.y = -0.1;
      q.vy = -Math.abs(q.vy) * 0.35;
    }
    if (q.x < x0 - 2 || q.x > x1 + 2 || q.y < y0 - 2 || q.y > y1 + 2) L.splice(i, 1);
  }
}

function cullBits(bits, x0, y0, x1, y1) {
  const L = bits.list;
  for (let i = L.length - 1; i >= 0; i--) {
    const q = L[i];
    if (q.x < x0 - 2 || q.x > x1 + 2 || q.y < y0 - 2 || q.y > y1 + 2) L.splice(i, 1);
  }
}
