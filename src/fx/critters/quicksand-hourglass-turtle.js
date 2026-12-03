// Quicksand Hourglass Turtle (`critters/quicksand-hourglass-turtle` — 流沙沙漏龟小怪物特效):
// 1. Idle (0.00..1.95s): Plump golden-brown tortoise with domed scuted carapace, seamless S-curved wrinkled neck,
//    beaked tortoise head with warm cheek blotches, and four chunky clawed elephantine legs carrying an ornate curved-rib
//    translucent glowing hourglass larger than its body; single golden sand grains drip down the waist while its heavy
//    eyelids nod drowsily in sync with the falling sand amid floating time dust.
// 2. Eco Quirk (1.95..5.05s): Suddenly "clacks" its hourglass shell upside down -> sand flows UPWARD, the tortoise walks
//    several clumsy steps backward, and fallen golden leaves fly upward off the ground onto an autumn branch -> flips
//    back upright -> freezes wide-eyed & startled ("!") -> slowly shakes its head and nods off again.
// 3. Move (5.05..7.05s): "Hourglass Tread" gait — four seamless pudgy clawed legs churn rapidly in a tank-tread ellipse
//    underneath the domed carapace while sand cascades inside, driving the turtle steadily forward and leaving a pair of
//    shimmering golden sand tread tracks behind it.
// 4. Basic Attack (7.05..8.05s): Plain, direct, unadorned — braces on all four legs, smoothly extends its curved neck
//    straight forward, opens its sculpted tortoise beak to snap once at the target, and withdraws cleanly with only a
//    tiny splash of golden sand specks.
// 5. Skill Attack (8.05..10.45s): Retracts head, tail, and legs cleanly inside the shadowed carapace openings -> hourglass
//    spins rapidly churning golden sand charge -> locks horizontally as a sandstorm Gatling barrel firing spinning golden
//    quicksand rounds, crescent time-sand blades, and silky golden sand-stream air-slice lines; hits slow mid-air inside
//    a golden time-dilation stasis ring before erupting into dense sandstorm shatter bursts.
// 6. KO (10.45..12.00s): Hourglass cracks ("咔嚓") and drains completely empty -> holds motionless inside shell -> topples
//    rigidly onto its side -> glass shatters into crystal shards -> body & shell collapse into a fine golden sand mound
//    blown smoothly away by the wind until empty at 12.00s.
// Builds on ./twin-reverse-hourglass.js, ./quicksand-mimic.js, ./thunder-pinecone-squirrel.js, ./anxious-pocketwatch.js,
// and ../nature/_lib.js (adapted from Sprite Fusion's open-source pixel-art VFX, MIT License, Copyright (c) 2026 Hugo Duprez).
import {
  Particles,
  Bits,
  Lights,
  P,
  B,
  Rng,
  fit,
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
import { drawLeaf } from "../nature/_lib.js";

export const meta = {
  name: "Quicksand hourglass turtle",
  desc: "Sleepy tortoise with a glowing hourglass shell reverses time, sand-treads forward, bites plainly, blasts stasis sandstorms, then turns to blown sand.",
  tags: ["critter", "monster", "turtle", "hourglass", "sand", "time", "sandstorm", "gold", "one-shot"],
  size: [384, 200],
  origin: [128, 152],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 8-step Imperial Golden Quicksand, Time Dust & Sandstorm Blast ramp
    palette: ["#2a1404", "#62320a", "#a25a14", "#dc8c1e", "#f7c238", "#ffe87a", "#fff7cc", "#ffffff"],
    // 6-step Golden-Brown Plump Tortoise Body, Carved Domed Scutes & Warm Plastron ramp
    turtle: ["#1d0f06", "#4c2a12", "#844e22", "#bd7d3a", "#e4ae62", "#f9dba0"],
    // 6-step Clear Luminous Hourglass Crystal-Glass ramp
    glass: ["#101d2e", "#223f5e", "#42779e", "#82c9eb", "#cef3ff", "#ffffff"],
    // 4-step Golden-Amber Autumn Leaves for Eco Quirk time-reversal
    leaf: ["#381a06", "#8c4412", "#de8a22", "#ffd65c"],
    seed: 27,
  },
};

// Stage choreography across 12.00s (360 frames @ 30fps)
const T_QUIRK = 1.95;        // Stage 1 Idle: 0.00..1.95s
const T_Q_FLIP1 = 2.25;      // Stage 2A Quirk: clack-flips hourglass upside down!
const T_Q_REV_END = 3.75;    // Stage 2B Quirk: sand flows UP, tortoise walks backward, leaves fly back onto branch!
const T_Q_FLIP2 = 4.05;      // Stage 2C Quirk: flips hourglass back upright!
const T_Q_STUN_END = 4.50;   // Stage 2D Quirk: freezes wide-eyed & startled ("!")!
const T_MOVE = 5.05;         // Stage 2E Quirk: slow head shake -> drops back to sleep -> Move!
const T_TREAD_START = 5.12;  // Stage 3 Move: "Hourglass Tread" fast-paddling clawed tank gait (-92 -> -8)
const T_TREAD_END = 6.92;
const T_BASIC = 7.05;        // Stage 4 Basic Attack: plain, unadorned forward neck stretch & tortoise beak chomp!
const T_BITE_PEAK = 7.46;
const T_BASIC_END = 8.05;    // Stage 5 Skill Attack: tucks inside shell + wild spinning hourglass charge!
const T_SKILL_FIRE = 8.62;   // Sandstorm Gatling barrage + time-stasis hover -> dense sandstorm bursts!
const T_SKILL_END = 9.86;
const T_KO = 10.45;          // Stage 6 KO: shell cracks & drains sand -> immobile -> stiff side topple -> shatter -> sand wind-dissolve!
const T_KO_STILL = 10.85;
const T_KO_TOPPLE = 11.16;
const T_KO_SHATTER = 11.26;
const T_KO_DISSOLVE = 11.42;
const T_END = meta.duration;

const X_IDLE = -62;
const X_REV = -92;
const X_MID = -8;
const X_ATK = 10;
const X_BITE = 46;

const HG_H = 31.0;          // Oversized translucent glowing hourglass towering naturally from domed bronze collar
const HG_W_BULB = 13.0;     // Half-width of upper & lower curved glass bulbs
const HG_WAIST = 2.6;       // Narrow pinched sand waist

const [CW, CH] = meta.size;
const [OX, OY] = meta.origin;
const X0 = -OX + 4, X1 = CW - OX - 4, Y0 = -OY + 4, Y1 = CH - OY - 4;
const cxCl = (x) => clamp(x, X0 + 2, X1 - 2);
const cyCl = (y) => clamp(y, Y0 + 2, Y1 - 2);
const safeGlow = (p, x, y, r, col, k) => {
  const maxR = Math.min(r, x - X0 + 2, X1 - x + 2, y - Y0 + 2, (CH - OY) - y - 2);
  if (maxR > 2 && k > 0.01) p.glow(x, y, Math.min(r, Math.max(4, maxR)), col, k);
};

// Distance to quadratic Bezier curve with interpolated radius (used for seamless wrinkled tortoise neck!)
function neckCurveSDF(px, py, p0x, p0y, pcx, pcy, p1x, p1y, r0, r1) {
  let minD = 999, bestU = 0, bestRad = r0;
  let bestDx = 0, bestDy = 0;
  for (let i = 0; i <= 14; i++) {
    const u = i / 14, m = 1 - u;
    const ax = m * m * p0x + 2 * m * u * pcx + u * u * p1x;
    const ay = m * m * p0y + 2 * m * u * pcy + u * u * p1y;
    const rad = lerp(r0, r1, u);
    const dx = px - ax, dy = py - ay;
    const nd = Math.hypot(dx, dy) / Math.max(0.6, rad);
    if (nd < minD) {
      minD = nd;
      bestU = u;
      bestRad = rad;
      bestDx = dx;
      bestDy = dy;
    }
  }
  return { d: minD, u: bestU, rad: bestRad, dx: bestDx, dy: bestDy };
}

// Smooth shaded capsule primitive (for cute tapered tail & articulated jaw)
function drawShadedCapsule(p, x0, y0, r0, x1, y1, r1, cDark, cMid, cLit, cOut, minY = Y0, maxY = 0) {
  const minX = Math.max(X0, Math.floor(Math.min(x0 - r0, x1 - r1) - 2));
  const maxX = Math.min(X1, Math.ceil(Math.max(x0 + r0, x1 + r1) + 2));
  const topY = Math.max(minY, Math.floor(Math.min(y0 - r0, y1 - r1) - 2));
  const botY = Math.min(maxY, Math.ceil(Math.max(y0 + r0, y1 + r1) + 2));
  const vx = x1 - x0, vy = y1 - y0, l2 = vx * vx + vy * vy || 1;
  for (let py = topY; py <= botY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const u = clamp(((px - x0) * vx + (py - y0) * vy) / l2, 0, 1);
      const ax = x0 + vx * u, ay = y0 + vy * u;
      const rad = lerp(r0, r1, u);
      const dx = px - ax, dy = py - ay;
      const d = Math.hypot(dx, dy) / Math.max(0.5, rad);
      if (d > 1.28) continue;
      if (d > 0.90) {
        p.px(px, py, cOut);
      } else {
        const shade = (-dx * 0.55 - dy * 0.85) / Math.max(1, rad);
        p.px(px, py, shade > 0.25 ? cLit : shade < -0.25 ? cDark : cMid);
      }
    }
  }
}

// Smooth translucent golden sand-stream / air-slice laser via `blendPx` — ZERO Bayer checkerboard noise!
function drawCleanSandStream(p, x0, y0, x1, y1, colCore, colEdge, width, alpha = 1) {
  if (alpha <= 0.03) return;
  const r = width * 0.5, dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-9;
  p.each(
    Math.min(x0, x1) - r - 1,
    Math.min(y0, y1) - r - 1,
    Math.max(x0, x1) + r + 1,
    Math.max(y0, y1) + r + 1,
    (lx, ly, sx, sy) => {
      const u = clamp(((lx - x0) * dx + (ly - y0) * dy) / L2);
      const d = Math.hypot(x0 + dx * u - lx, y0 + dy * u - ly);
      if (d > r) return;
      const v = d / r;
      const c = v < 0.34 ? colCore : mix(colEdge, colCore, clamp(1 - (v - 0.34) / 0.66) * 0.85);
      const a = alpha * (v < 0.40 ? 0.98 : Math.pow(1 - (v - 0.40) / 0.60, 1.2) * 0.88);
      p.blendPx(sx, sy, c, a);
    },
  );
}

// Clean translucent ring shockwave via `blendPx` (time-stasis halo & sandstorm blast ring, zero Bayer black static!)
function drawCleanRing(p, cx, cy, r, w, col, alpha) {
  if (alpha <= 0.03 || r <= 0.5) return;
  const r0 = Math.max(0, r - w);
  p.each(cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1, (lx, ly, sx, sy) => {
    const d = Math.hypot(lx - cx, ly - cy);
    if (d > r || d < r0) return;
    const v = 1 - Math.abs((d - (r0 + w * 0.5)) / (w * 0.5));
    const c = mix(col, WHITE, clamp(v * 0.6));
    p.blendPx(sx, sy, c, alpha * clamp(0.32 + 0.68 * v));
  });
}

// Razor crescent golden time-sand blade (`时间沙刃弹`) drawn cleanly via smooth SDF blendPx!
function drawSandBlade(p, cx, cy, rad, ang, pal, alpha = 1) {
  if (alpha <= 0.05) return;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  p.each(cx - rad - 2, cy - rad - 2, cx + rad + 2, cy + rad + 2, (lx, ly, sx, sy) => {
    const dx = lx - cx, dy = ly - cy;
    const u = dx * ca + dy * sa;
    const v = -dx * sa + dy * ca;
    const dOut = Math.hypot(u, v);
    const dCut = Math.hypot(u + rad * 0.42, v);
    if (dOut > rad || dCut < rad * 0.78 || u < -rad * 0.15) return;
    const edge = Math.min(rad - dOut, dCut - rad * 0.78);
    const c = edge > 1.1 ? WHITE : edge > 0.45 ? pal[5] : pal[4];
    p.blendPx(sx, sy, c, alpha);
  });
  safeGlow(p, cx, cy, rad * 1.9, pal[4], 0.42 * alpha);
}

// Spinning golden quicksand sphere projectile (`旋转金色流沙弹`)
function drawSandBullet(p, cx, cy, rad, spinAng, pal, frozenK = 0, alpha = 1) {
  if (alpha <= 0.05) return;
  p.each(cx - rad - 1, cy - rad - 1, cx + rad + 1, cy + rad + 1, (lx, ly, sx, sy) => {
    const dx = lx - cx, dy = ly - cy;
    const d = Math.hypot(dx, dy) / rad;
    if (d > 1.05) return;
    const th = Math.atan2(dy, dx) + spinAng;
    const swirl = 0.5 + 0.5 * Math.sin(th * 2 + d * 4);
    const c = d < 0.42 ? WHITE : frozenK > 0.4 ? (swirl > 0.45 ? pal[6] : pal[5]) : swirl > 0.45 ? pal[5] : pal[3];
    p.blendPx(sx, sy, c, alpha * (1 - Math.max(0, d - 0.85) * 3));
  });
  if (frozenK > 0.35) {
    drawCleanRing(p, cx, cy, rad + 2.4, 1.1, pal[6], 0.75 * frozenK * alpha);
  }
  safeGlow(p, cx, cy, rad * 2.4, pal[4], 0.44 * alpha);
}

// Hourglass half-width profile along normalized axis s in [-1..+1] (0 = narrow pinched waist!)
function hgProfile(s) {
  const a = Math.abs(s);
  if (a > 1) return 0;
  return HG_WAIST + (HG_W_BULB - HG_WAIST) * Math.sin(Math.pow(a, 0.68) * Math.PI * 0.72);
}

// Ornate Curved-Rib Oversized Translucent Glowing Hourglass (`弧形雕花青铜骨架 + 通透流沙水晶沙漏`)!
function drawHourglassShell(p, cx, cy, hgAng, topFill, botFill, streamMode, spinPhase, crackK, Pal, Tur, Gl, t, alpha = 1) {
  if (alpha <= 0.04) return;
  const halfH = HG_H * 0.5;
  const cosA = Math.cos(hgAng), sinA = Math.sin(hgAng);
  const spinX = 0.74 + 0.26 * Math.abs(Math.cos(spinPhase));
  const toW = (lx, ly) => [cx + lx * cosA - ly * sinA, cy + lx * sinA + ly * cosA];

  safeGlow(p, cx, cy, 26, Pal[4], 0.36 * alpha);

  const boundR = halfH + HG_W_BULB + 8;
  const bx0 = Math.max(X0, Math.floor(cx - boundR));
  const bx1 = Math.min(X1, Math.ceil(cx + boundR));
  const by0 = Math.max(Y0, Math.floor(cy - boundR));
  const by1 = Math.min(Y1, Math.ceil(cy + boundR));

  for (let py = by0; py <= by1; py++) {
    for (let px = bx0; px <= bx1; px++) {
      const dx = px - cx, dy = py - cy;
      const lx = dx * cosA + dy * sinA;
      const ly = -dx * sinA + dy * cosA;
      const s = ly / halfH;
      const ax = Math.abs(lx) / spinX;

      // 1. Rounded Domed Bronze Crown Cap (`s in [-1.20..-0.92]`) & Curved Cradle Ring Base (`s in [0.92..1.18]`)!
      const capCurveTop = -0.94 - 0.24 * Math.sqrt(Math.max(0, 1 - Math.pow(ax / (HG_W_BULB + 2.5), 2)));
      const capCurveBot = 0.94 + 0.20 * Math.sqrt(Math.max(0, 1 - Math.pow(ax / (HG_W_BULB + 2.5), 2)));
      const onTopCap = s >= capCurveTop && s <= -0.92 && ax <= HG_W_BULB + 2.4;
      const onBotCap = s >= 0.92 && s <= capCurveBot && ax <= HG_W_BULB + 2.4;
      const onTopKnob = s >= capCurveTop - 0.12 && s < capCurveTop + 0.02 && ax <= 2.6;

      // Graceful hourglass-hugging curved side bronze ribs (follows waist contour so silhouette looks organic, NEVER boxy!)
      const ribTarget = (hgProfile(s) + 1.8) * spinX;
      const onCurvedRib = Math.abs(s) <= 0.96 && Math.abs(Math.abs(lx) - ribTarget) <= 0.95;

      if (onTopCap || onBotCap || onTopKnob || onCurvedRib) {
        const isRivet = (onTopCap || onBotCap) && Math.abs(Math.abs(lx) - 7.5) < 1.0 && Math.abs(Math.abs(s) - 1.04) < 0.06;
        const isDarkRim = onCurvedRib
          ? Math.abs(Math.abs(lx) - ribTarget) > 0.62
          : onTopKnob
            ? ax > 1.7 || s < capCurveTop - 0.09
            : s < capCurveTop + 0.05 || s > capCurveBot - 0.05 || ax > HG_W_BULB + 1.75;
        const colCap = isRivet ? WHITE : isDarkRim ? Tur[0] : lx < -2 ? Tur[5] : lx < 4 ? Tur[4] : Tur[2];
        p.blend(px, py, colCap, alpha);
        continue;
      }

      if (Math.abs(s) > 0.94) continue;

      // 2. Curved Crystal Glass Bulbs & Golden Quicksand Interior
      const wBulb = hgProfile(s) * spinX;
      if (ax > wBulb + 1.25) continue;

      const edgeD = wBulb - ax;
      const isOuterOutline = edgeD < 0.04;
      const isGlassRim = edgeD >= 0.04 && edgeD < 1.28;

      if (crackK > 0.05 && edgeD >= 0.04) {
        const crackU = -0.55 + crackK * 1.38;
        if (s < crackU) {
          // Crisp jagged glass fracture bolt (`清晰的 Y 形咔嚓玻璃裂纹`) instead of dotted high-frequency dots!
          const segS = Math.floor((s + 1) * 4);
          const zig = (segS % 2 === 0 ? 1 : -1) * ((s + 1) * 4 - segS - 0.5) * 3.4;
          const mainCrackX = zig + Math.sin(s * 5.2) * 1.6;
          const branchCrackX = mainCrackX + (s > -0.1 ? (s + 0.1) * 9.5 : 0);
          if (Math.abs(lx - mainCrackX) < 0.85 || (s > -0.1 && Math.abs(lx - branchCrackX) < 0.72)) {
            p.blend(px, py, Tur[0], alpha);
            continue;
          }
        }
      }

      let inSand = false;
      let sandHot = false;
      const nX = lx / Math.max(1, wBulb);

      if (s < -0.04 && topFill > 0.02) {
        const funnel = (1 - Math.abs(nX)) * 0.15 * (streamMode === 1 ? 1 : 0);
        const surfS = -0.04 - topFill * 0.86 + funnel;
        if (s >= surfS) {
          inSand = true;
          sandHot = Math.abs(s - surfS) < 0.07 || Math.abs(nX) < 0.28;
        }
      } else if (s > 0.04 && botFill > 0.02) {
        const peak = Math.max(0, 1 - Math.abs(nX) * 1.15) * 0.19;
        const surfS = 0.94 - botFill * 0.82 - peak;
        if (s >= surfS) {
          inSand = true;
          sandHot = s - surfS < 0.08 || Math.abs(nX) < 0.22;
        }
      }

      if (streamMode !== 0 && !inSand) {
        const streamW = streamMode === 2 ? 1.9 : 1.0;
        if (ax <= streamW && Math.abs(s) <= 0.86) {
          const dir = streamMode === -1 ? -1 : 1;
          const grainPhase = (ly * 0.55 - t * dir * (streamMode === 2 ? 32 : 12)) % 2.4;
          if (streamMode === 2 || Math.abs(grainPhase) < 1.25) {
            inSand = true;
            sandHot = true;
          }
        }
      }

      if (isOuterOutline) {
        p.blend(px, py, Gl[0], alpha * 0.95);
      } else if (isGlassRim) {
        p.blend(px, py, lx < 0 ? Gl[4] : Gl[3], alpha * 0.96);
      } else if (inSand) {
        const shimmer = rand(Math.floor(lx + t * (streamMode === 2 ? 22 : 4)), Math.floor(ly), 19);
        const colSand = sandHot ? (shimmer > 0.65 ? WHITE : Pal[5]) : shimmer > 0.72 ? Pal[5] : shimmer > 0.3 ? Pal[4] : Pal[3];
        p.blend(px, py, colSand, alpha * 0.96);
      } else {
        const onSpec = Math.abs(lx + wBulb * 0.48) < 1.25 && Math.abs(s) > 0.14;
        const colGlass = onSpec ? WHITE : lx < 0 ? Gl[3] : Gl[1];
        const aGlass = onSpec ? 0.82 : 0.30;
        p.blend(px, py, colGlass, alpha * aGlass);
      }
    }
  }

  const [hx, hy] = toW(-HG_W_BULB * 0.52, -halfH * 0.52);
  p.dot(cxCl(hx), cyCl(hy), WHITE, alpha * 0.88);
}

// Compute turtle pose & hourglass state at time `t`
function turtleStateAt(t) {
  let x = X_IDLE, y = 0;
  let hgAng = 0;
  let hgSpin = 0;
  let hgLiftY = 0;
  let topFill = 0.78, botFill = 0.26;
  let streamMode = 1;
  let headExtend = 0;
  let headNod = 0;
  let headShake = 0;
  let jawOpen = 0;
  let retractK = 0;
  let walkPhase = 0;
  let legMode = "idle";
  let eyeMode = "sleepy";
  let timeDustK = 1.0;
  let crackK = 0;
  let koTopple = 0;
  let sandPileK = 0;
  let windErodeK = 0;
  let shellVisible = true;
  let bodyVisible = true;
  let tilt = 0;

  if (t < T_QUIRK) {
    const u = t / T_QUIRK;
    topFill = lerp(0.84, 0.58, u);
    botFill = lerp(0.22, 0.48, u);
    streamMode = 1;
    const beat = (t * 1.15) % 1;
    headNod = beat < 0.78 ? smooth(0, 0.78, beat) * 3.8 : (1 - smooth(0.78, 1.0, beat)) * 3.8;
    y = -Math.sin(u * TAU * 1.5) * 0.45;
    eyeMode = "sleepy";
    timeDustK = 1.0;
  } else if (t < T_MOVE) {
    if (t < T_Q_FLIP1) {
      const u = seg(t, T_QUIRK, T_Q_FLIP1);
      hgAng = Math.PI * ease.outBack(u, 1.25);
      hgLiftY = -Math.sin(u * Math.PI) * 6.0;
      topFill = 0.58;
      botFill = 0.48;
      streamMode = 0;
      eyeMode = "stun";
      timeDustK = 0.9;
    } else if (t < T_Q_REV_END) {
      const u = seg(t, T_Q_FLIP1, T_Q_REV_END);
      hgAng = Math.PI;
      topFill = lerp(0.42, 0.84, u);
      botFill = lerp(0.58, 0.16, u);
      streamMode = -1;
      x = lerp(X_IDLE, X_REV, smooth(0.05, 0.92, u));
      walkPhase = -u * TAU * 3.8;
      legMode = "rev";
      y = -Math.abs(Math.sin(walkPhase)) * 1.3;
      tilt = -0.04;
      eyeMode = "stun";
      timeDustK = 1.25;
    } else if (t < T_Q_FLIP2) {
      const u = seg(t, T_Q_REV_END, T_Q_FLIP2);
      x = X_REV;
      hgAng = lerp(Math.PI, TAU, ease.outBack(u, 1.2));
      hgLiftY = -Math.sin(u * Math.PI) * 5.5;
      topFill = 0.84;
      botFill = 0.16;
      streamMode = 0;
      eyeMode = "stun";
    } else if (t < T_Q_STUN_END) {
      x = X_REV;
      hgAng = 0;
      topFill = 0.82;
      botFill = 0.18;
      streamMode = 1;
      eyeMode = "stun";
    } else {
      const u = seg(t, T_Q_STUN_END, T_MOVE);
      x = X_REV;
      headShake = Math.sin(u * TAU * 2.2) * (1 - smooth(0.65, 1.0, u)) * 2.8;
      headNod = smooth(0.55, 1.0, u) * 2.2;
      eyeMode = u > 0.58 ? "sleepy" : "dizzy";
    }
  } else if (t < T_BASIC) {
    const startX = X_REV;
    if (t < T_TREAD_START) {
      x = startX;
      eyeMode = "focus";
      streamMode = 2;
    } else if (t < T_TREAD_END) {
      const u = seg(t, T_TREAD_START, T_TREAD_END);
      x = lerp(startX, X_MID, smooth(0.02, 0.98, u));
      walkPhase = u * TAU * 10.0;
      legMode = "tread";
      y = -Math.abs(Math.sin(walkPhase * 2)) * 1.0;
      tilt = 0.055;
      hgAng = 0.07;
      topFill = lerp(0.86, 0.44, u);
      botFill = lerp(0.14, 0.56, u);
      streamMode = 2;
      eyeMode = "focus";
      timeDustK = 0.9;
    } else {
      const u = seg(t, T_TREAD_END, T_BASIC);
      x = X_MID;
      tilt = 0.055 * (1 - u);
      hgAng = 0.07 * (1 - u);
      streamMode = 1;
      eyeMode = "sleepy";
    }
  } else if (t < T_BASIC_END) {
    const u = seg(t, T_BASIC, T_BASIC_END);
    x = lerp(X_MID, X_ATK, ease.outQuad(clamp(u / 0.25)));
    if (u < 0.24) {
      const bu = u / 0.24;
      headExtend = -bu * 2.0;
      tilt = -0.05 * bu;
      eyeMode = "focus";
    } else if (u < 0.42) {
      const su = (u - 0.24) / 0.18;
      headExtend = lerp(-2.0, 17.5, ease.outCubic(su));
      jawOpen = smooth(0.1, 0.92, su);
      tilt = 0.07 * su;
      eyeMode = "focus";
    } else if (u < 0.54) {
      const cu = (u - 0.42) / 0.12;
      headExtend = lerp(17.5, 14.5, cu);
      jawOpen = 1 - smooth(0, 0.55, cu);
      tilt = 0.07 * (1 - cu * 0.4);
      eyeMode = "focus";
    } else {
      const ru = (u - 0.54) / 0.46;
      headExtend = lerp(14.5, 0, ease.inOutQuad(ru));
      tilt = 0.04 * (1 - ru);
      eyeMode = ru > 0.65 ? "sleepy" : "focus";
    }
    topFill = 0.50;
    botFill = 0.50;
    streamMode = 1;
  } else if (t < T_KO) {
    x = X_ATK;
    if (t < T_SKILL_FIRE) {
      const u = seg(t, T_BASIC_END, T_SKILL_FIRE);
      retractK = smooth(0.04, 0.44, u);
      legMode = retractK > 0.6 ? "retract" : "idle";
      hgLiftY = -ease.outBack(clamp(u / 0.6), 1.2) * 3.0;
      hgAng = Math.PI * 0.5 * smooth(0.32, 0.96, u);
      hgSpin = u * TAU * 7.5;
      topFill = 0.92;
      botFill = 0.92;
      streamMode = 2;
      timeDustK = 1.6;
      eyeMode = "closed";
    } else if (t < T_SKILL_END) {
      const u = seg(t, T_SKILL_FIRE, T_SKILL_END);
      retractK = 1.0;
      legMode = "retract";
      x = X_ATK - 2.5 + Math.sin(t * 64) * 1.4;
      hgLiftY = -3.0 + Math.cos(t * 48) * 0.8;
      hgAng = Math.PI * 0.5;
      hgSpin = t * 28.0;
      topFill = 0.86;
      botFill = lerp(0.90, 0.25, u);
      streamMode = 2;
      timeDustK = 1.8;
      eyeMode = "closed";
    } else {
      const u = seg(t, T_SKILL_END, T_KO);
      retractK = 1 - smooth(0.35, 0.95, u);
      legMode = retractK > 0.5 ? "retract" : "idle";
      hgLiftY = -3.0 * (1 - u);
      hgAng = lerp(Math.PI * 0.5, 0, ease.inOutQuad(u));
      topFill = 0.50;
      botFill = 0.50;
      streamMode = 1;
      eyeMode = "sleepy";
    }
  } else {
    x = X_ATK;
    timeDustK = 0.2;
    if (t < T_KO_STILL) {
      const u = seg(t, T_KO, T_KO_STILL);
      retractK = smooth(0, 0.28, u);
      legMode = "retract";
      crackK = smooth(0.02, 0.45, u);
      topFill = Math.max(0, 0.55 * (1 - u * 1.45));
      botFill = Math.max(0, 0.50 * (1 - u * 1.15));
      streamMode = topFill > 0.02 || botFill > 0.02 ? 2 : 0;
      sandPileK = smooth(0.15, 0.95, u) * 0.45;
      eyeMode = "closed";
    } else if (t < T_KO_TOPPLE) {
      const u = seg(t, T_KO_STILL, T_KO_TOPPLE);
      retractK = 1.0;
      legMode = "retract";
      crackK = 1.0;
      topFill = 0;
      botFill = 0;
      streamMode = 0;
      koTopple = ease.inQuad(smooth(0.32, 1.0, u));
      sandPileK = 0.45;
      eyeMode = "closed";
    } else if (t < T_KO_SHATTER) {
      retractK = 1.0;
      legMode = "retract";
      crackK = 1.0;
      topFill = 0;
      botFill = 0;
      streamMode = 0;
      koTopple = 1.0;
      sandPileK = 0.50;
      eyeMode = "closed";
    } else if (t < T_KO_DISSOLVE) {
      const u = seg(t, T_KO_SHATTER, T_KO_DISSOLVE);
      retractK = 1.0;
      legMode = "retract";
      shellVisible = false;
      bodyVisible = u < 0.45;
      koTopple = 1.0;
      sandPileK = lerp(0.55, 1.0, u);
    } else {
      const u = seg(t, T_KO_DISSOLVE, T_END - 0.06);
      shellVisible = false;
      bodyVisible = false;
      sandPileK = 1.0 - smooth(0.15, 0.98, u);
      windErodeK = u;
    }
  }

  return {
    x, y, tilt, hgAng, hgSpin, hgLiftY, topFill, botFill, streamMode,
    headExtend, headNod, headShake, jawOpen, retractK,
    walkPhase, legMode, eyeMode, timeDustK,
    crackK, koTopple, sandPileK, windErodeK, shellVisible, bodyVisible,
  };
}

// Seamless Pudgy Tortoise Elephant-Leg SDF (`无缝圆润大象腿 + 圆弧脚趾瓣 + 腿斑点`)!
// Eliminates double-capsule dark joint seams so every leg reads as one plump, organic tortoise limb!
function drawTortoiseLeg(p, toW, toL, hipX, hipY, walkPhase, legMode, retractK, Tur, nearSide) {
  if (retractK > 0.85) return;
  const rK = 1 - retractK;
  const stepping = legMode === "tread" || legMode === "rev";
  const stepX = stepping ? Math.sin(walkPhase) * (nearSide ? 6.2 : 5.0) : 0;
  const liftY = stepping ? Math.max(0, -Math.cos(walkPhase)) * (nearSide ? 4.4 : 3.4) : 0;
  const pullUp = retractK * 4.8;

  const fx = (hipX + stepX) * rK;
  const fy = Math.min(0, -1.0 - liftY - pullUp);
  const hx = hipX * rK;
  const hy = hipY * rK;

  const cDark = nearSide ? Tur[2] : Tur[1];
  const cMid = nearSide ? Tur[3] : Tur[2];
  const cLit = nearSide ? Tur[4] : Tur[3];

  const corners = [toW(hx - 6, hy - 5), toW(fx + 7, fy + 3), toW(fx - 6, fy + 3), toW(hx + 6, hy - 5)];
  const xMin = Math.max(X0, Math.floor(Math.min(...corners.map((c) => c[0])) - 2));
  const xMax = Math.min(X1, Math.ceil(Math.max(...corners.map((c) => c[0])) + 2));
  const yMin = Math.max(Y0, Math.floor(Math.min(...corners.map((c) => c[1])) - 2));
  const yMax = Math.min(0, Math.ceil(Math.max(...corners.map((c) => c[1])) + 1));

  // Single unified SDF from hip -> ankle -> flat padded tortoise sole -> 2 subtle ivory toe bumps!
  const midX = lerp(hx, fx, 0.55);
  const midY = lerp(hy, fy, 0.55);
  for (let py = yMin; py <= yMax; py++) {
    for (let px = xMin; px <= xMax; px++) {
      const [lx, ly] = toL(px, py);

      // 1) Main continuous pear-shaped column SDF (widens smoothly toward planted foot!)
      let minNd = 999, bestDx = 0, bestDy = 0, bestU = 0;
      for (let i = 0; i <= 6; i++) {
        const u = i / 6, m = 1 - u;
        const ax = m * m * hx + 2 * m * u * midX + u * u * fx;
        const ay = m * m * hy + 2 * m * u * midY + u * u * fy;
        const rad = lerp(3.4, 4.0, u) * rK;
        const dx = lx - ax, dy = ly - ay;
        const nd = Math.hypot(dx, dy) / Math.max(0.5, rad);
        if (nd < minNd) {
          minNd = nd;
          bestDx = dx;
          bestDy = dy;
          bestU = u;
        }
      }
      // 2) Flat broad elephantine sole (`ly` flat near `fy` extending forward for toe support)
      const soleD = Math.hypot((lx - (fx + 1.0 * rK)) / (4.4 * rK), (ly - (fy - 0.8 * rK)) / (1.8 * rK));
      const d = Math.min(minNd, soleD);
      if (d > 1.24 || ly > fy + 0.6) continue;

      if (d > 0.88) {
        p.px(px, py, Tur[0]);
      } else {
        const isLegSpot = bestU > 0.25 && bestU < 0.72 && Math.hypot(bestDx - 0.8 * rK, bestDy) < 1.15 * rK;
        const shade = (-bestDx * 0.55 - bestDy * 0.75) / 3.2;
        p.px(px, py, isLegSpot ? Tur[5] : shade > 0.22 ? cLit : shade < -0.25 ? cDark : cMid);
      }
    }
  }

  // Two clean little rounded ivory toenail claws peeking off the front toe rim!
  if (rK > 0.5) {
    for (let c = 0; c < 2; c++) {
      const [cxC, cyC] = toW(fx + (4.2 + c * 1.1) * rK, fy - 0.3 - c * 0.9);
      if (cyC <= 0.4) {
        p.circle(cxCl(cxC), cyCl(cyC), 1.3 * rK, Tur[0]);
        p.px(Math.round(cxCl(cxC)), Math.round(cyCl(cyC)), nearSide ? WHITE : Tur[5]);
      }
    }
  }
}

// Draw Sculpted Domed Tortoise Body + Hexagonal-Scute Dome Shell + Seamless S-Neck + Articulated Head + Curved Hourglass!
function drawHourglassTurtle(p, st, t, Pal, Tur, Gl) {
  // 1. KO Ground Sand Mound (`一堆缓缓流散的金色细沙`) eroding smoothly rightward in wind!
  if (st.sandPileK > 0.02) {
    const moundW = 28 * (1 - st.windErodeK * 0.42);
    const moundH = 11.5 * st.sandPileK;
    const shiftX = st.windErodeK * 14;
    const mx0 = Math.max(X0, Math.floor(st.x - moundW + shiftX));
    const mx1 = Math.min(X1, Math.ceil(st.x + moundW + shiftX));
    const my0 = Math.max(Y0, Math.floor(-moundH - 2));
    for (let py = my0; py <= 1; py++) {
      for (let px = mx0; px <= mx1; px++) {
        const u = (px - (st.x + shiftX)) / Math.max(2, moundW);
        if (Math.abs(u) > 1) continue;
        if (u < -1 + st.windErodeK * 1.45) continue;
        const crestY = -moundH * Math.pow(Math.max(0, 1 - u * u), 1.35);
        if (py < crestY) continue;
        const g = rand(px, py, 31);
        const col = py - crestY < 1.3 ? (g > 0.48 ? Pal[5] : Pal[4]) : g > 0.6 ? Pal[4] : Pal[3];
        p.blend(px, py, col, clamp((1 - st.windErodeK * 0.8) * (py > 0 ? 0.55 : 0.96)));
      }
    }
  }

  if (!st.bodyVisible && !st.shellVisible) return;

  const rollA = st.koTopple * 1.44 + st.tilt;
  const cxBody = st.x;
  const cyBody = st.y - (st.koTopple > 0 ? lerp(0, 10, st.koTopple) : 0);
  const cosR = Math.cos(rollA), sinR = Math.sin(rollA);
  const toW = (lx, ly) => [cxBody + lx * cosR - ly * sinR, cyBody + lx * sinR + ly * cosR];
  const toL = (wx, wy) => {
    const dx = wx - cxBody, dy = wy - cyBody;
    return [dx * cosR + dy * sinR, -dx * sinR + dy * cosR];
  };

  if (st.bodyVisible) {
    const phA = st.walkPhase;
    const phB = st.walkPhase + Math.PI;

    // 2. Far-Side Left Back & Left Front Legs (seamless pudgy depth layer behind belly!)
    drawTortoiseLeg(p, toW, toL, -9.8, -6.5, phB, st.legMode, st.retractK, Tur, false);
    drawTortoiseLeg(p, toW, toL, 9.2, -6.5, phA, st.legMode, st.retractK, Tur, false);

    // 3. Cute Tapered Tortoise Tail (`圆锥形俏皮小龟尾`)
    if (st.retractK < 0.72) {
      const rK = 1 - st.retractK;
      const tailWag = st.legMode === "tread" || st.legMode === "rev" ? Math.sin(st.walkPhase * 1.2) * 1.4 : Math.sin(t * 3.0) * 0.6;
      const [tx0, ty0] = toW(-15.5 * rK, -8.8);
      const [tx1, ty1] = toW(-22.5 * rK, -7.8 + tailWag);
      drawShadedCapsule(p, tx0, ty0, 2.8 * rK, tx1, ty1, 0.9 * rK, Tur[2], Tur[3], Tur[4], Tur[0], Y0, -1);
    }

    // 4. Sculpted Warm Ivory Plastron + Smooth Domed Tortoise Carapace (`圆拱半球龟甲 + 斜纹盾片 + 青铜月牙托`)!
    const bCorners = [toW(-23, -25), toW(23, -25), toW(-23, 2), toW(23, 2)];
    const bx0 = Math.max(X0, Math.floor(Math.min(...bCorners.map((c) => c[0])) - 2));
    const bx1 = Math.min(X1, Math.ceil(Math.max(...bCorners.map((c) => c[0])) + 2));
    const by0 = Math.max(Y0, Math.floor(Math.min(...bCorners.map((c) => c[1])) - 2));
    const by1 = Math.min(0, Math.ceil(Math.max(...bCorners.map((c) => c[1])) + 2));

    for (let py = by0; py <= by1; py++) {
      for (let px = bx0; px <= bx1; px++) {
        const [lx, ly] = toL(px, py);

        // A) Plastron Belly (`y in [-8.5..-3.5]`)
        const dPlast = Math.hypot(lx / 16.5, (ly + 6.0) / 3.0);
        if (dPlast <= 1.14 && ly > -8.6) {
          if (dPlast > 0.88) {
            p.px(px, py, Tur[0]);
          } else {
            const seam = Math.abs((lx + 2) % 7) < 0.65 || Math.abs(ly + 6.1) < 0.35;
            p.px(px, py, seam ? Tur[2] : ly < -5.8 ? Tur[5] : Tur[4]);
          }
          continue;
        }

        // B) Truly Round Domed Tortoise Shell (`y in [-22.5..-7.5]`, graceful elliptic dome — ZERO boxy bricks!)
        const dDome = Math.hypot(lx / 19.8, (ly + 7.5) / 14.8);
        const onFlaredSkirt = Math.abs(lx) <= 20.6 && ly >= -11.4 && ly <= -7.3;
        if (dDome > 1.06 && !onFlaredSkirt) continue;
        if (ly > -7.3) continue;

        // Carved dark front/back shell archways where head & legs tuck cleanly inside (`前后黑色甲腔缩口`)
        const inFrontPocket = lx > 12.2 && ly > -11.8 && Math.hypot((lx - 16.2) / 4.2, (ly + 8.0) / 3.8) < 1.0;
        const inBackPocket = lx < -13.0 && ly > -11.2 && Math.hypot((lx + 16.2) / 3.4, (ly + 7.8) / 3.4) < 1.0;
        if (inFrontPocket || inBackPocket) {
          p.px(px, py, Tur[0]);
          continue;
        }

        // Outer black outline tracing dome silhouette & flared marginal skirt
        const skirtDist = onFlaredSkirt ? Math.min(20.6 - Math.abs(lx), -7.3 - ly) : 99;
        const domeEdgeDist = (1.06 - dDome) * 15.0;
        const edgeDist = Math.min(skirtDist, onFlaredSkirt && ly < -9.5 ? 99 : domeEdgeDist, dDome > 0.96 && !onFlaredSkirt ? 0.5 : 99);
        if (edgeDist < 1.2) {
          p.px(px, py, Tur[0]);
          continue;
        }

        // Crescent bronze cradle ring recessed naturally into upper shell dome (`嵌在龟背顶部的弧形青铜托座`)
        const cradleDist = Math.hypot(lx / 12.5, (ly + 20.5) / 3.0);
        if (cradleDist <= 1.08 && ly < -18.0) {
          const isRivet = Math.abs(Math.abs(lx) - 8.0) < 1.0 && Math.abs(ly + 19.8) < 0.9;
          p.px(px, py, isRivet ? WHITE : cradleDist > 0.85 ? Tur[0] : lx < 0 ? Tur[5] : Tur[3]);
          continue;
        }

        // Natural tortoise dome shading + curved radial scute grooves (`龟甲曲面放射状甲片与边缘裙甲`)!
        const isSkirtRim = ly > -11.2;
        const radialAngle = Math.atan2(-(ly + 7.5), lx);
        const radialGroove = !isSkirtRim && (
          Math.abs(Math.sin(radialAngle * 3.0)) < 0.085 ||
          Math.abs(dDome - 0.62) < 0.045
        );
        const rimGroove = isSkirtRim && (Math.abs(ly + 11.1) < 0.55 || Math.abs(((lx + 21) % 6.8) - 3.4) < 0.52);

        if (radialGroove || rimGroove) {
          p.px(px, py, Tur[1]);
        } else {
          // Each individual scute plate gets rich warm curved shading!
          const plateGlow = Math.abs(Math.sin(radialAngle * 3.0)) * 0.25;
          const highlight = -lx * 0.048 - (ly + 14) * 0.12 + plateGlow;
          p.px(px, py, isSkirtRim
            ? (highlight > 0.22 ? Tur[4] : Tur[3])
            : (highlight > 0.42 ? Tur[5] : highlight > -0.05 ? Tur[4] : Tur[2]));
        }
      }
    }

    // 5. Seamless S-Curved Tortoise Neck (`连续光滑无断环长颈`) + Sculpted Head & Jaw + Expressive Eyes!
    if (st.retractK < 0.92) {
      const rK = 1 - st.retractK;
      const hxLocal = (16.8 + st.headExtend) * rK;
      const hyLocal = -10.8 + st.headNod * rK + st.headShake * 0.25;
      const neckReach = st.headExtend > 4 ? 0.15 : 1.0;

      const p0x = 11.8 * rK, p0y = -9.6;
      const pcx = lerp(11.8, hxLocal, 0.52) * rK, pcy = lerp(-9.6, hyLocal, 0.4) + 2.4 * neckReach;
      const p1x = hxLocal + 1.4 * rK, p1y = hyLocal + 0.6;

      // Single unified Bezier SDF pass for the whole neck — ZERO segmented black sausage rings!
      const nxMin = Math.max(X0, Math.floor(cxBody + Math.min(p0x, p1x) - 10));
      const nxMax = Math.min(X1, Math.ceil(cxBody + Math.max(p0x, p1x) + 10));
      const nyMin = Math.max(Y0, Math.floor(cyBody + Math.min(p0y, pcy, p1y) - 10));
      const nyMax = Math.min(-1, Math.ceil(cyBody + Math.max(p0y, pcy, p1y) + 10));

      for (let py = nyMin; py <= nyMax; py++) {
        for (let px = nxMin; px <= nxMax; px++) {
          const [lx, ly] = toL(px, py);
          const s = neckCurveSDF(lx, ly, p0x, p0y, pcx, pcy, p1x, p1y, 3.6 * rK, 3.0 * rK);
          if (s.d > 1.26) continue;
          if (s.d > 0.90) {
            p.px(px, py, Tur[0]);
          } else {
            // Soft subtle skin-fold creases on the underside + warm scale freckles on top!
            const crease = s.dy > 0.2 && Math.sin(s.u * Math.PI * 5.0) > 0.86;
            const freckle = s.dy < -0.5 && s.u > 0.25 && s.u < 0.78 && Math.cos(s.u * Math.PI * 3.5) > 0.88;
            const shade = (-s.dx * 0.45 - s.dy * 0.88) / Math.max(1, s.rad);
            p.px(px, py, crease ? Tur[2] : freckle ? Tur[2] : shade > 0.25 ? Tur[4] : Tur[3]);
          }
        }
      }

      // 5B: Sculpted Plump Tortoise Head (`饱满圆润小龟首 + 微弯鸟喙上颌 + 腮斑`)
      const headScale = rK;
      const headCx = hxLocal + 3.4 * headScale;
      const headCy = hyLocal - 0.9;
      const hb0 = toW(headCx - 8, headCy - 8);
      const hb1 = toW(headCx + 9, headCy + 7);
      const hxMin = Math.max(X0, Math.floor(Math.min(hb0[0], hb1[0]) - 2));
      const hxMax = Math.min(X1, Math.ceil(Math.max(hb0[0], hb1[0]) + 2));
      const hyMin = Math.max(Y0, Math.floor(Math.min(hb0[1], hb1[1]) - 2));
      const hyMax = Math.min(-1, Math.ceil(Math.max(hb0[1], hb1[1]) + 2));

      for (let py = hyMin; py <= hyMax; py++) {
        for (let px = hxMin; px <= hxMax; px++) {
          const [lx, ly] = toL(px, py);
          const dx = (lx - headCx) / (7.0 * headScale);
          const dy = (ly - headCy) / (5.4 * headScale);
          // Smooth hooked tortoise beak tip on right edge!
          const snoutBoost = dx > 0.22 && dy > -0.25 && dy < 0.55 ? 0.18 : 0;
          const d = Math.hypot(dx, dy) - snoutBoost;
          if (d > 1.12) continue;

          // Clean dark open mouth gap during Basic Attack chomp
          const mouthOpenY = dy - 0.26 + dx * 0.10;
          if (st.jawOpen > 0.12 && dx > 0.08 && mouthOpenY > -0.08 * st.jawOpen && mouthOpenY < 0.45 * st.jawOpen) {
            p.px(px, py, Tur[0]);
            continue;
          }

          if (d > 0.88) {
            p.px(px, py, Tur[0]);
          } else {
            const onCheek = Math.hypot(dx - 0.05, dy - 0.36) < 0.34;
            const onHeadScute = dx < -0.1 && dy < -0.36;
            const colHead = onCheek ? Pal[4] : onHeadScute ? Tur[3] : (-dx - dy > 0.35 ? Tur[5] : Tur[4]);
            p.px(px, py, colHead);
          }
        }
      }

      // 5C: Articulated Lower Tortoise Jaw (snaps cleanly open during Basic Attack chomp!)
      if (st.jawOpen > 0.10) {
        const jawAng = st.jawOpen * 0.55;
        const [jx0, jy0] = toW(headCx + 0.6, headCy + 2.7);
        const [jx1, jy1] = toW(headCx + 5.8 * Math.cos(jawAng), headCy + 2.9 + 5.0 * Math.sin(jawAng));
        drawShadedCapsule(p, jx0, jy0, 2.3, jx1, jy1, 1.6, Tur[2], Tur[3], Tur[4], Tur[0], Y0, -1);
        p.dot(cxCl(jx1), cyCl(jy1 - 0.5), WHITE, 0.85);
      } else {
        const [mx0, my0] = toW(headCx + 2.5 * headScale, headCy + 1.9);
        const [mx1, my1] = toW(headCx + 6.9 * headScale, headCy + 1.5);
        p.line(cxCl(mx0), cyCl(my0), cxCl(mx1), cyCl(my1), Tur[1]);
      }

      // 5D: Expressive Tortoise Eye (`sleepy` droopy lid + nod wink, `stun` crisp wide white, `dizzy`, `focus`)
      const [ex, ey] = toW(headCx + 2.4 * headScale, headCy - 1.3 + st.headShake * 0.3);
      if (ey < -1 && headScale > 0.45) {
        const exR = Math.round(ex), eyR = Math.round(ey);
        if (st.eyeMode === "sleepy") {
          const completelyShut = st.headNod > 2.6;
          p.circle(cxCl(ex), cyCl(ey), 2.3, Tur[0]);
          if (completelyShut) {
            p.circle(cxCl(ex), cyCl(ey), 1.6, Tur[3]);
            p.line(ex - 2, ey + 0.5, ex + 2, ey + 0.5, Tur[0]);
          } else {
            p.circle(cxCl(ex), cyCl(ey), 1.6, Tur[4]);
            p.px(exR, eyR + 1, Tur[0]);
            p.line(ex - 2, ey - 0.3, ex + 2, ey - 0.3, Tur[0]);
          }
        } else if (st.eyeMode === "stun") {
          p.circle(cxCl(ex), cyCl(ey), 2.8, Tur[0]);
          p.circle(cxCl(ex), cyCl(ey), 2.0, WHITE);
          p.px(exR + 1, eyR, Tur[0]);
          p.px(exR, eyR - 1, WHITE);
        } else if (st.eyeMode === "dizzy") {
          p.circle(cxCl(ex), cyCl(ey), 2.3, Tur[0]);
          p.circle(cxCl(ex), cyCl(ey), 1.6, Tur[5]);
          p.line(ex - 1.5, ey - 1.5, ex + 1.5, ey + 1.5, Tur[0]);
        } else if (st.eyeMode === "focus") {
          p.circle(cxCl(ex), cyCl(ey), 2.3, Tur[0]);
          p.circle(cxCl(ex), cyCl(ey), 1.5, WHITE);
          p.px(exR + 1, eyR, Tur[0]);
          p.line(ex - 2.3, ey - 2.2, ex + 2.3, ey - 1.2, Tur[0]);
        }
      }

      // 5E: Crisp 4x4 pixel `"z"` (Idle sleep) or crisp outlined `"!"` (Eco Quirk stun)
      if (st.eyeMode === "sleepy" && st.headNod > 1.7 && t < T_QUIRK) {
        const zx = Math.round(cxCl(ex + 6)), zy = Math.round(cyCl(ey - 8 - (t % 0.8) * 5));
        for (const [dxZ, dyZ] of [[0,0],[1,0],[2,0],[3,0],[2,1],[1,2],[0,3],[1,3],[2,3],[3,3]]) {
          p.px(zx + dxZ, zy + dyZ, Pal[5]);
        }
      } else if (t >= T_Q_FLIP2 && t < T_Q_STUN_END) {
        const bx = cxCl(ex + 6.5), by = cyCl(ey - 8.5);
        p.line(bx, by - 3.5, bx, by, WHITE);
        p.px(Math.round(bx), Math.round(by + 2), Pal[5]);
      }
    }

    // 6. Near-Side Right Back & Right Front Legs (seamless pudgy elephantine paws + crisp 2 ivory claws!)
    drawTortoiseLeg(p, toW, toL, -10.5, -5.8, phA, st.legMode, st.retractK, Tur, true);
    drawTortoiseLeg(p, toW, toL, 9.6, -5.8, phB, st.legMode, st.retractK, Tur, true);
  }

  // 7. Oversized Curved-Rib Translucent Glowing Hourglass (`弧形雕花青铜骨架 + 通透流沙水晶沙漏`) seated snugly on dome!
  if (st.shellVisible) {
    const [sx, sy] = toW(-0.6, -37.2 + st.hgLiftY);
    drawHourglassShell(
      p,
      cxCl(sx),
      cyCl(sy),
      st.hgAng + rollA,
      st.topFill,
      st.botFill,
      st.streamMode,
      st.hgSpin,
      st.crackK,
      Pal,
      Tur,
      Gl,
      t,
      1.0,
    );
  }
}

export function create(o) {
  const Pal = fit(o.palette, 8);
  const Tur = fit(o.turtle, 6);
  const Gl = fit(o.glass, 6);
  const Lf = fit(o.leaf, 4);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const ps = new Particles({ rng: R, ground: floor });
  const bits = new Bits({ ground: floor });
  const lights = new Lights();

  // Stage 2B Eco Quirk: 9 fallen golden-amber leaves reverse-flying UPWARD off the ground back onto an autumn branch!
  const treeBranch = [X_IDLE - 26, -74];
  const revLeaves = Array.from({ length: 9 }, (_, i) => ({
    t0: T_Q_FLIP1 + (i / 9) * 0.42,
    t1: T_Q_REV_END - 0.12 - ((8 - i) / 9) * 0.25,
    startX: X_IDLE + R.range(-28, 22),
    startY: -R.range(0.5, 4),
    ctrlX: X_IDLE - R.range(4, 24),
    ctrlY: -R.range(42, 66),
    endX: treeBranch[0] + R.range(-8, 12),
    endY: treeBranch[1] + R.range(-4, 6),
    len: R.range(5.5, 7.5),
    wid: R.range(2.2, 2.9),
    spin0: R.range(0, TAU),
  }));

  // Stage 5 Skill Attack: Gatling Barrage of 20 Spinning Quicksand Bullets & 14 Crescent Time-Sand Blades!
  const gatBullets = Array.from({ length: 20 }, (_, i) => {
    const t0 = lerp(T_SKILL_FIRE, T_SKILL_END - 0.36, i / 19);
    const flyDur = R.range(0.16, 0.24);
    const stasisDur = 0.24;
    const tHit = t0 + flyDur;
    const tBoom = tHit + stasisDur;
    return {
      t0,
      tHit,
      tBoom,
      sx: X_ATK + 20,
      sy: -38 + R.range(-9, 9),
      hx: R.range(160, 226),
      hy: R.range(-54, -10),
      rad: R.range(2.6, 3.8),
      isBlade: i % 3 === 0,
    };
  });

  // 14 Crisp Crescent Time-Sand Blades (`时间沙刃弹幕`)!
  const sandBlades = Array.from({ length: 14 }, (_, i) => {
    const t0 = lerp(T_SKILL_FIRE + 0.04, T_SKILL_END - 0.30, i / 13);
    const flyDur = R.range(0.14, 0.22);
    return {
      t0,
      tHit: t0 + flyDur + 0.18,
      sx: X_ATK + 20,
      sy: -38 + R.range(-8, 8),
      hx: R.range(164, 226),
      hy: R.range(-54, -8),
      rad: R.range(5.2, 7.2),
      ang: R.range(-0.32, 0.32),
    };
  });

  // Golden Sandstream Air-Slice Lines (`金色沙流破空线`)!
  const streams = Array.from({ length: 12 }, (_, i) => {
    const t0 = lerp(T_SKILL_FIRE, T_SKILL_END - 0.18, i / 11);
    return {
      t0,
      tEnd: t0 + 0.34,
      sx: X_ATK + 20,
      sy: -38 + ((i % 5) - 2) * 3.5,
      ex: R.range(168, 228),
      ey: -38 + R.range(-22, 22),
    };
  });

  const treadTracks = [];
  const blasts = [];
  const bulletBoomed = new Uint8Array(gatBullets.length);
  const bladeBoomed = new Uint8Array(sandBlades.length);

  let t = 0;
  let flip1Popped = false, flip2Popped = false;
  let biteSplashed = false;
  let crackPopped = false, koShattered = false;
  let treadAcc = 0, dustAcc = 0, leakAcc = 0, windSandAcc = 0;

  return {
    update(dt) {
      t += dt;
      const st = turtleStateAt(t);

      if (t < T_KO_SHATTER && st.timeDustK > 0.05) {
        dustAcc += dt * 11 * st.timeDustK;
        while (dustAcc >= 1) {
          dustAcc -= 1;
          ps.spawn(
            P.MOTE,
            st.x + R.range(-30, 30),
            -R.range(4, 54),
            R.range(-6, 6),
            t >= T_Q_FLIP1 && t < T_Q_REV_END ? -R.range(14, 28) : -R.range(4, 14),
            R.range(0.45, 0.78),
            Pal[R.int(4, 6)],
            R.range(0.9, 1.5),
          );
        }
      }

      if (!flip1Popped && t >= T_QUIRK + 0.12) {
        flip1Popped = true;
        ps.spawn(P.STAR, st.x, -38, 0, -10, 0.22, WHITE, 1.4);
      }
      if (!flip2Popped && t >= T_Q_REV_END + 0.12) {
        flip2Popped = true;
        ps.spawn(P.STAR, st.x, -38, 0, -10, 0.22, WHITE, 1.4);
      }

      if (st.legMode === "tread") {
        treadAcc += dt * 58;
        while (treadAcc >= 1) {
          treadAcc -= 1;
          for (const ty of [-1.4, 0.8]) {
            treadTracks.push({
              x: cxCl(st.x - 14 + R.range(-2, 2)),
              y: ty,
              col: R.chance(0.45) ? Pal[5] : Pal[4],
              age: 0,
              max: R.range(0.85, 1.35),
            });
          }
        }
      }
      for (let i = treadTracks.length - 1; i >= 0; i--) {
        treadTracks[i].age += dt;
        if (treadTracks[i].age >= treadTracks[i].max || t >= T_SKILL_FIRE) treadTracks.splice(i, 1);
      }

      if (!biteSplashed && t >= T_BITE_PEAK) {
        biteSplashed = true;
        for (let i = 0; i < 5; i++) {
          bits.add({
            kind: B.SHARD,
            x: X_BITE - 4 + R.range(-2, 3),
            y: -10 + R.range(-2, 2),
            vx: R.range(16, 48),
            vy: -R.range(16, 40),
            g: 0.9,
            drag: 0.5,
            bounce: 0.25,
            life: R.range(0.24, 0.38),
            a: R.range(0, TAU),
            va: R.range(-10, 10),
            s: R.range(0.9, 1.3),
            c: Pal[R.int(4, 5)],
          });
        }
      }

      for (let i = 0; i < gatBullets.length; i++) {
        const gb = gatBullets[i];
        if (!bulletBoomed[i] && t >= gb.tBoom) {
          bulletBoomed[i] = 1;
          lights.add(gb.hx, gb.hy, 38, Pal[4], 0.85, 0.24);
          blasts.push({ x: gb.hx, y: gb.hy, rMax: 22, col: Pal[5], age: 0, max: 0.30 });
          ps.spawn(P.STAR, gb.hx, gb.hy, 0, -4, 0.20, WHITE, 1.5);
          for (let k = 0; k < 7; k++) {
            const a = R.range(0, TAU), sp = R.range(48, 136);
            bits.add({
              kind: B.SHARD,
              x: gb.hx,
              y: gb.hy,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp - 14,
              g: 0.65,
              drag: 0.45,
              bounce: 0.32,
              life: R.range(0.24, 0.42),
              a: R.range(0, TAU),
              va: R.range(-16, 16),
              s: R.range(1.2, 2.1),
              c: k % 2 ? Pal[5] : WHITE,
            });
          }
        }
      }
      for (let i = 0; i < sandBlades.length; i++) {
        const sb = sandBlades[i];
        if (!bladeBoomed[i] && t >= sb.tHit) {
          bladeBoomed[i] = 1;
          lights.add(sb.hx, sb.hy, 34, Pal[5], 0.72, 0.22);
          blasts.push({ x: sb.hx, y: sb.hy, rMax: 18, col: Pal[4], age: 0, max: 0.26 });
        }
      }
      for (let i = blasts.length - 1; i >= 0; i--) {
        blasts[i].age += dt;
        if (blasts[i].age >= blasts[i].max || t >= T_KO) blasts.splice(i, 1);
      }

      if (!crackPopped && t >= T_KO + 0.04) {
        crackPopped = true;
        ps.spawn(P.STAR, X_ATK, -34, 0, -8, 0.18, WHITE, 1.4);
      }
      if (t >= T_KO + 0.06 && t < T_KO_STILL) {
        leakAcc += dt * 75;
        while (leakAcc >= 1) {
          leakAcc -= 1;
          ps.spawn(
            P.MOTE,
            X_ATK + R.range(-5, 5),
            -R.range(4, 20),
            R.range(-22, 22),
            R.range(20, 54),
            0.26,
            Pal[R.int(4, 5)],
            1.1,
          );
        }
      }
      if (!koShattered && t >= T_KO_SHATTER) {
        koShattered = true;
        lights.add(X_ATK, -16, 34, WHITE, 0.65, 0.20);
        for (let i = 0; i < 24; i++) {
          const a = -Math.PI * 0.5 + R.range(-1.3, 1.3);
          const sp = R.range(42, 125);
          bits.add({
            kind: B.SHARD,
            x: X_ATK + R.range(-12, 12),
            y: -R.range(8, 24),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 14,
            g: 0.85,
            drag: 0.5,
            bounce: 0.35,
            life: R.range(0.28, 0.44),
            a: R.range(0, TAU),
            va: R.range(-16, 16),
            s: R.range(1.4, 2.5),
            c: i % 3 === 0 ? Gl[4] : Gl[3],
          });
        }
      }
      if (t >= T_KO_DISSOLVE && t < T_END - 0.42) {
        windSandAcc += dt * 130;
        while (windSandAcc >= 1) {
          windSandAcc -= 1;
          ps.spawn(
            P.MOTE,
            X_ATK + R.range(-20, 24),
            -R.range(0.5, 9.5),
            R.range(48, 128),
            -R.range(8, 36),
            R.range(0.24, 0.38),
            Pal[R.int(3, 6)],
            R.range(0.9, 1.7),
          );
        }
      }

      ps.update(dt);
      bits.update(dt);
      lights.update(dt);

      if (t >= T_END - 0.10) {
        ps.list.length = 0;
        bits.list.length = 0;
        lights.list.length = 0;
        blasts.length = 0;
        treadTracks.length = 0;
      } else {
        cullParticles(ps, X0, Y0, X1, Y1);
        cullBits(bits, X0, Y0, X1, Y1);
      }
    },

    drawBack(p) {
      if (t >= T_END - 0.08) return;
      const st = turtleStateAt(t);

      if (st.bodyVisible || st.shellVisible) {
        const shW = st.koTopple > 0 ? 22 : 21;
        shadow(p, st.x, 1, shW, 5);
      }

      if (t >= T_Q_FLIP1 && t < T_Q_FLIP2 + 0.15) {
        const brFade = smooth(T_Q_FLIP1, T_Q_FLIP1 + 0.18, t) * (1 - smooth(T_Q_REV_END, T_Q_FLIP2 + 0.15, t));
        if (brFade > 0.04) {
          p.beam(treeBranch[0] - 24, treeBranch[1] - 10, treeBranch[0] + 6, treeBranch[1] + 2, 3.0, Tur[1], brFade);
          p.beam(treeBranch[0] - 6, treeBranch[1] - 4, treeBranch[0] + 10, treeBranch[1] - 6, 1.9, Tur[2], brFade);
        }
      }

      for (const tr of treadTracks) {
        const a = 1 - smooth(0.45, 1.0, tr.age / tr.max);
        p.blend(Math.round(tr.x), Math.round(tr.y), tr.col, a * 0.88);
        if (tr.age < 0.35) p.dot(tr.x + 1, tr.y, WHITE, a * 0.55);
      }

      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 0.08) return;
      const st = turtleStateAt(t);

      drawHourglassTurtle(p, st, t, Pal, Tur, Gl);

      if (t >= T_Q_FLIP1 && t < T_Q_FLIP2) {
        for (const lf of revLeaves) {
          if (t < lf.t0 || t > lf.t1 + 0.25) continue;
          const u = clamp((t - lf.t0) / (lf.t1 - lf.t0), 0, 1);
          const m = 1 - u;
          const lx = m * m * lf.startX + 2 * m * u * lf.ctrlX + u * u * lf.endX;
          const ly = m * m * lf.startY + 2 * m * u * lf.ctrlY + u * u * lf.endY;
          const fadeL = t <= lf.t1 ? Math.min(1, u * 5) : 1 - seg(t, lf.t1, lf.t1 + 0.25);
          if (fadeL > 0.05) {
            drawLeaf(p, cxCl(lx), cyCl(ly), lf.len, lf.wid, lf.spin0 - u * 7.5, u * 9.0, Lf, fadeL);
          }
        }
      }

      if (t >= T_BASIC_END && t < T_SKILL_FIRE) {
        const u = seg(t, T_BASIC_END, T_SKILL_FIRE);
        drawCleanRing(p, X_ATK, -38, 24 * (1 - u * 0.35), 1.8, Pal[5], u * 0.78);
        safeGlow(p, X_ATK, -38, 26, Pal[4], 0.45 * u);
      }

      if (t >= T_SKILL_FIRE && t < T_KO) {
        if (t < T_SKILL_END + 0.15) {
          const stA = smooth(T_SKILL_FIRE, T_SKILL_FIRE + 0.25, t) * (1 - smooth(T_SKILL_END - 0.1, T_SKILL_END + 0.15, t));
          drawCleanRing(p, 192, -34, 38, 1.6, Pal[6], 0.42 * stA);
          safeGlow(p, 192, -34, 40, Pal[4], 0.26 * stA);
          for (let g = 0; g < 18; g++) {
            const ga = g * 2.399 + t * 0.35;
            const gr = 10 + (g % 5) * 5.2;
            const gx = cxCl(192 + Math.cos(ga) * gr);
            const gy = cyCl(Math.min(-2, -34 + Math.sin(ga) * gr * 0.72));
            p.blend(gx, gy, g % 2 ? WHITE : Pal[5], stA * 0.88);
            if (g % 3 === 0) safeGlow(p, gx, gy, 5, Pal[5], 0.32 * stA);
          }
        }

        for (const sr of streams) {
          if (t < sr.t0 || t > sr.tEnd) continue;
          const u = clamp((t - sr.t0) / (sr.tEnd - sr.t0), 0, 1);
          const a = 1 - smooth(0.45, 1.0, u);
          const reach = smooth(0, 0.42, u);
          const curX = lerp(sr.sx, sr.ex, reach), curY = lerp(sr.sy, sr.ey, reach);
          drawCleanSandStream(p, sr.sx, sr.sy, curX, curY, WHITE, Pal[4], 2.4, a * 0.86);
        }

        for (const gb of gatBullets) {
          if (t < gb.t0 || t > gb.tBoom) continue;
          if (t < gb.tHit) {
            const u = clamp((t - gb.t0) / (gb.tHit - gb.t0), 0, 1);
            const bx = lerp(gb.sx, gb.hx, u), by = lerp(gb.sy, gb.hy, u);
            drawSandBullet(p, bx, by, gb.rad, t * 24, Pal, 0, 1.0);
          } else {
            const uFreeze = clamp((t - gb.tHit) / (gb.tBoom - gb.tHit), 0, 1);
            const tremble = uFreeze > 0.72 ? Math.sin(t * 95) * 1.2 : 0;
            drawSandBullet(p, gb.hx + tremble, gb.hy, gb.rad * (1 + uFreeze * 0.18), t * 2, Pal, 1.0, 1.0);
          }
        }

        for (const sb of sandBlades) {
          if (t < sb.t0 || t > sb.tHit) continue;
          const u = clamp((t - sb.t0) / (sb.tHit - sb.t0), 0, 1);
          const eased = u < 0.55 ? (u / 0.55) * 0.85 : 0.85 + ((u - 0.55) / 0.45) * 0.15;
          const bx = lerp(sb.sx, sb.hx, eased), by = lerp(sb.sy, sb.hy, eased);
          drawSandBlade(p, bx, by, sb.rad, sb.ang, Pal, 1.0);
        }
      }

      for (const bl of blasts) {
        const u = clamp(bl.age / bl.max, 0, 1);
        const a = 1 - smooth(0.32, 1.0, u);
        const rr = bl.rMax * ease.outCubic(u);
        p.disc(cxCl(bl.x), cyCl(bl.y), rr * 0.65, Pal[4], a * 0.38);
        drawCleanRing(p, cxCl(bl.x), cyCl(bl.y), rr, 2.3, u < 0.28 ? WHITE : bl.col, a);
        drawCleanRing(p, cxCl(bl.x), cyCl(bl.y), rr * 0.58, 1.5, Pal[6], a * 0.85);
        if (u < 0.25) p.disc(cxCl(bl.x), cyCl(bl.y), bl.rMax * 0.28 * (1 - u * 3), WHITE, 0.92);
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
