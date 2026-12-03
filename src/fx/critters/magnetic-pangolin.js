// Magnetic Pangolin (`critters/magnetic-pangolin` — 磁极穿山甲小怪物特效):
// 1. Idle (0.00..1.95s): Plump sturdy pangolin standing on four clawed paws wearing imbricated red-blue magnetic dorsal
//    scales that flare smoothly open & closed with every breath; tiny silver iron filings cling in scale gaps and orbit
//    gracefully along faint invisible dipole magnetic curves while a clear red-blue U-shaped horseshoe magnet tips its tail.
// 2. Eco Quirk (1.95..5.05s): Attracted by an iron nail on the floor -> tail magnet snatches it and wags proudly ->
//    unstoppable magnetism pulls nails, filings & a tin can onto its whole body swelling it into a chunky round iron scrap
//    ball -> panics spinning in place and shaking wildly until bursting every scrap off and catching its breath.
// 3. Move (5.05..7.05s): "Magnetic-Rail Glide" ("磁轨滑行") gait — curls into an armored spiral red-blue magnet ball,
//    alternating N/S attraction & repulsion to bounce-roll forward across 4 rhythmic leaps, bursting iron filing rings
//    on every touchdown and laying down shimmering twin red-and-blue magnetic field rail tracks behind it.
// 4. Basic Attack (7.05..8.05s): Plain, direct, unadorned — tucks forward, performs a single crisp armored roll-tackle
//    straight against the front target, stands back up, and drops only a few plain grey iron filings.
// 5. Skill Attack (8.05..10.45s): ZERO projectiles — slams three-clawed forepaws onto ground, bristles every red-blue
//    scale bolt-upright, and projects a vivid red-blue dipole magnetic force field ahead; intense inward pull drags the
//    front target straight to it wrapped tightly in swirling iron filings -> violently flips polarity -> repulsion blast
//    and radial magnetic storm lines catapult the bound target & filings forward leaving layered floor shock ripples!
// 6. KO (10.45..12.00s): Dorsal red-blue scales lose magnetism turning dull grey and dropping piece-by-piece -> floating
//    iron filings clatter to ground -> curls briefly then uncurls limply flat onto its side on the floor -> dissolves
//    into scattered grey iron filings & gentle fading red-blue glints cleanly to 0 px by 12.00s.
// Builds on ./magnet-lith.js, ./quicksand-hourglass-turtle.js, ./clockwork-storm-rat.js, ../moves/mobius-infinity-lock.js,
// and ../impacts/ground-slam.js (adapted from Sprite Fusion's open-source VFX, MIT License, Copyright (c) 2026 Hugo Duprez).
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

export const meta = {
  name: "Magnetic pangolin",
  desc: "Red-blue magnet-scaled pangolin snags scrap into an iron ball, rail-bounces forward, roll-bumps plainly, yanks and repels targets with dipole fields, then demagnetizes.",
  tags: ["critter", "monster", "pangolin", "magnet", "polarity", "magnetic", "control", "iron", "one-shot"],
  size: [384, 200],
  origin: [128, 152],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 6-step North Red Pole ramp (rich crimson to bright coral-white)
    palette: ["#24060b", "#64101d", "#ad1d2d", "#eb3646", "#ff7d7d", "#ffffff"],
    // 6-step South Blue Pole ramp (deep cobalt to bright sky-cyan white)
    bluePole: ["#06142e", "#0e306e", "#1862bf", "#2ea8ff", "#8de6ff", "#ffffff"],
    // 6-step Plump Pangolin Body, Head, Snout & Claws ramp (warm tawny-ochre to creamy belly)
    body: ["#1b1008", "#472c18", "#794e2c", "#ad784a", "#dab07c", "#fae0b4"],
    // 6-step Metallic Silver Iron Filings, Nails, Tin Can & Demagnetized Dead Grey Scales ramp
    iron: ["#10141c", "#262f3e", "#46546b", "#6f819e", "#a2b4cf", "#dbe6f5"],
    seed: 41,
  },
};

// Stage choreography timestamps across 12.00s (360 frames @ 30fps)
const T_QUIRK = 1.95;        // Stage 1 Idle (0.00..1.95s): breathing imbricated scales + orbiting filings + U-magnet tail
const T_Q_SNATCH = 2.25;     // Stage 2A Quirk: spots floor nail -> tail magnet snatches it up!
const T_Q_WAG_END = 2.85;    // Stage 2B Quirk: proudly wags tail swinging iron nail
const T_Q_CLUMP_END = 3.65;  // Stage 2C Quirk: nails, filings & tin can swarm over body -> giant scrap iron lump ball!
const T_Q_SHAKE_END = 4.55;  // Stage 2D Quirk: panics spinning & shaking wildly -> bursts all scrap off!
const T_MOVE = 5.05;         // Stage 2E Quirk: settles & catches breath -> Move!

const T_ROLL_START = 5.18;   // Stage 3 Move: curls into spiral magnet ball & alternates N/S attraction-repulsion hops!
const T_ROLL_END = 6.92;
const T_BASIC = 7.05;        // Stage 4 Basic Attack: plain, unadorned forward curl-roll tackle -> drops few filings
const T_BASIC_HIT = 7.46;
const T_BASIC_END = 8.05;    // Stage 5 Skill Attack: forepaw slam, bristled scales, red-blue dipole magnetic field!
const T_SKILL_PULL0 = 8.38;  // Strong inward traction yanks target straight ahead & wraps swirling iron filings around it
const T_SKILL_FLIP = 9.26;   // Instant polarity swap flash!
const T_SKILL_BLAST = 9.32;  // Repulsion explosion & radial magnetic storm lines fling target & filings forward + floor ripples!
const T_SKILL_END = 10.12;
const T_KO = 10.45;          // Stage 6 KO: scales lose magnetism turning grey & dropping -> filings fall -> limp roll onto floor -> fades!
const T_KO_SCALE_END = 10.85;
const T_KO_SLUMP = 11.22;
const T_KO_DISSOLVE = 11.42;
const T_END = meta.duration;

const X_IDLE = -68;
const X_MID = -8;
const X_ATK = 6;
const X_HIT_BASIC = 44;

const [CW, CH] = meta.size;
const [OX, OY] = meta.origin;
// Strict safe drawing bounds inside [384, 200] (`origin: [128, 152]`) -> x in [-126..253], y in [-150..45]
const X0 = -OX + 3, X1 = CW - OX - 4, Y0 = -OY + 3, Y1 = CH - OY - 4;
const cxCl = (x) => clamp(x, X0 + 1, X1 - 1);
const cyCl = (y) => clamp(y, Y0 + 1, Y1 - 1);
const safeGlow = (p, x, y, r, col, k) => {
  const maxR = Math.min(r, x - X0, X1 - x, y - Y0, Y1 - y);
  if (maxR > 2 && k > 0.01) p.glow(x, y, Math.min(r, maxR), col, k);
};

// Fast zero-dither translucent ring strictly clamped inside canvas bounds (`blendPx` — zero Bayer checkerboard!)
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

// Fast 1-pass anti-aliased glowing Bezier field line (`blend`, dense pixel-continuous stepping, zero Bayer noise!)
function drawFastFieldCurve(p, x0, y0, cx, cy, x1, y1, colCore, colEdge, width, alpha = 1, flowOff = 0, dashed = false) {
  if (alpha <= 0.03) return;
  const approxLen = Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy);
  const steps = clamp(Math.ceil(approxLen * 1.65), 24, 280);
  const rHalf = width * 0.5;
  const iSpan = Math.ceil(rHalf);
  let lastPx = -9999, lastPy = -9999;

  for (let i = 0; i <= steps; i++) {
    const u = i / steps, m = 1 - u;
    if (dashed && Math.sin((u * 3.0 - flowOff) * TAU) < -0.1) continue;
    const fx = m * m * x0 + 2 * m * u * cx + u * u * x1;
    const fy = m * m * y0 + 2 * m * u * cy + u * u * y1;
    if (fx < X0 || fx > X1 || fy < Y0 || fy > Y1) continue;
    const px = Math.round(fx), py = Math.round(fy);
    if (px === lastPx && py === lastPy) continue;
    lastPx = px; lastPy = py;

    const taper = 0.25 + 0.75 * Math.sin(u * Math.PI);
    const aCore = alpha * taper;
    for (let oy = -iSpan; oy <= iSpan; oy++) {
      for (let ox = -iSpan; ox <= iSpan; ox++) {
        const bx = px + ox, by = py + oy;
        if (bx < X0 || bx > X1 || by < Y0 || by > Y1) continue;
        const d = Math.hypot(ox, oy);
        if (d > rHalf + 0.35) continue;
        const coreK = 1 - d / (rHalf + 0.4);
        const col = coreK > 0.6 ? colCore : colEdge;
        p.blend(bx, by, col, aCore * (0.35 + 0.65 * coreK));
      }
    }
  }
}

// Directional crescent magnetic wave arc (centerAng = 0 pushes RIGHT, centerAng = PI pulls LEFT; strictly in-bounds!)
function drawMagneticCrescent(p, cx, cy, r, angSpan, colCore, colEdge, width, alpha, centerAng = 0, ryScale = 0.72, maxY = Y1) {
  if (alpha <= 0.03 || r <= 2) return;
  const steps = Math.max(20, Math.ceil(r * 1.5));
  const half = Math.ceil(width * 0.5);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = centerAng + lerp(-angSpan, angSpan, u);
    const px = Math.round(cx + Math.cos(a) * r);
    const py = Math.round(cy + Math.sin(a) * r * ryScale);
    if (px < X0 + 2 || px > X1 - 2 || py < Y0 + 2 || py > maxY) continue;
    const edgeFade = Math.sin(u * Math.PI);
    for (let oy = -half; oy <= half; oy++) {
      for (let ox = -half; ox <= half; ox++) {
        const bx = px + ox, by = py + oy;
        if (bx < X0 || bx > X1 || by < Y0 || by > maxY) continue;
        const d = Math.hypot(ox, oy);
        if (d > half + 0.3) continue;
        const c = d < half * 0.45 ? colCore : colEdge;
        p.blend(bx, by, c, alpha * edgeFade * (1 - d / (half + 0.8)));
      }
    }
  }
}

// Alternating Red/Blue rotating segmented ring on ground or around bound target (clean `blend`, zero dither!)
function drawPoleFieldRing(p, cx, cy, rx, ry, rotOffset, segCount, redCol, blueCol, w, alpha) {
  if (alpha <= 0.03 || rx <= 2 || ry <= 1) return;
  const steps = Math.max(28, Math.ceil((rx + ry) * 2.2));
  const half = w * 0.5;
  const iSpan = Math.ceil(half);
  for (let i = 0; i < steps; i++) {
    const u = i / steps;
    const a = u * TAU + rotOffset;
    const sector = Math.floor(u * segCount * 2);
    const phaseInSeg = (u * segCount * 2) % 1;
    if (phaseInSeg < 0.14 || phaseInSeg > 0.88) continue;
    const px = Math.round(cx + Math.cos(a) * rx);
    const py = Math.round(cy + Math.sin(a) * ry);
    if (px < X0 + 2 || px > X1 - 2 || py < Y0 + 2 || py > Y1 - 2) continue;
    const segEnv = Math.sin(((phaseInSeg - 0.14) / 0.74) * Math.PI);
    const edgeCol = sector % 2 === 0 ? redCol : blueCol;
    for (let oy = -iSpan; oy <= iSpan; oy++) {
      for (let ox = -iSpan; ox <= iSpan; ox++) {
        const bx = px + ox, by = py + oy;
        if (bx < X0 || bx > X1 || by < Y0 || by > Y1) continue;
        const d = Math.hypot(ox, oy);
        if (d > half + 0.3) continue;
        const col = d < half * 0.38 ? WHITE : edgeCol;
        p.blend(bx, by, col, alpha * segEnv * (1 - d / (half + 0.6)));
      }
    }
  }
}

// Crisp short jagged electromagnetic arc (`blend`, zero Bayer noise)
function drawCleanSparkArc(p, x0, y0, x1, y1, jitterAmp, seedInt, colEdge, alpha = 1) {
  if (alpha <= 0.04) return;
  const segs = 5;
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const nx = -dy / len, ny = dx / len;
  let px = x0, py = y0;
  for (let s = 1; s <= segs; s++) {
    const u = s / segs;
    const j = s === segs ? 0 : (rand(s, seedInt, 91) - 0.5) * 2 * jitterAmp * Math.sin(u * Math.PI);
    const qx = x0 + dx * u + nx * j;
    const qy = y0 + dy * u + ny * j;
    const subSteps = Math.max(3, Math.ceil(Math.hypot(qx - px, qy - py) * 1.4));
    for (let k = 0; k <= subSteps; k++) {
      const m = k / subSteps;
      const bx = Math.round(lerp(px, qx, m));
      const by = Math.round(lerp(py, qy, m));
      if (bx < X0 || bx > X1 || by < Y0 || by > Y1) continue;
      p.blend(bx, by, WHITE, alpha * 0.92);
      if (by - 1 >= Y0) p.blend(bx, by - 1, colEdge, alpha * 0.55);
      if (by + 1 <= Y1) p.blend(bx, by + 1, colEdge, alpha * 0.55);
    }
    px = qx; py = qy;
  }
}

// Crisp rounded shield-tile magnetic pangolin scale (`宽圆叠瓦状磁铁甲片`)!
function drawMagneticScale(p, cx, cy, len, wid, ang, ramp, glowK, alpha = 1) {
  if (alpha <= 0.04) return;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const ext = Math.ceil(len + wid + 3);
  const x0 = Math.max(X0, Math.floor(cx - ext)), x1 = Math.min(X1, Math.ceil(cx + ext));
  const y0 = Math.max(Y0, Math.floor(cy - ext)), y1 = Math.min(Y1, Math.ceil(cy + ext));

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dx = px - cx, dy = py - cy;
      const u = (dx * ca + dy * sa) / len;
      const v = (-dx * sa + dy * ca) / wid;
      if (u < -0.25 || u > 1.05) continue;
      // Broad rounded shield/pangolin tile plate (not a thin crystal needle!)
      const wAtU = u < 0.3 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.3) / 0.55, 2))) : Math.pow(Math.max(0, 1 - (u - 0.3) / 0.76), 0.48);
      const d = Math.abs(v) / Math.max(0.12, wAtU);
      if (d > 1.24 || u > 1.0) continue;

      let col;
      if (d > 0.88 || u > 0.88) {
        col = ramp[0];
      } else if (u > 0.65 && Math.abs(v) < 0.45) {
        col = ramp[4];
      } else {
        const shade = -v * 0.55 - (u - 0.35) * 0.45;
        col = shade > 0.2 ? ramp[4] : shade < -0.25 ? ramp[1] : ramp[3];
      }
      if (alpha >= 0.99) p.px(px, py, col);
      else p.blend(px, py, col, alpha);
    }
  }
  if (glowK > 0.15) safeGlow(p, cx + ca * len * 0.45, cy + sa * len * 0.45, len * 1.3, ramp[3], 0.20 * glowK * alpha);
}

// Tail-tip miniature red-blue U-shaped horseshoe magnet (`尾巴尖小小U形磁铁`)!
function drawTailUMagnet(p, cx, cy, ang, Red, Blue, Iron, glowK, demagK = 0, alpha = 1) {
  if (alpha <= 0.04) return;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const ext = 8;
  const x0 = Math.max(X0, Math.floor(cx - ext)), x1 = Math.min(X1, Math.ceil(cx + ext));
  const y0 = Math.max(Y0, Math.floor(cy - ext)), y1 = Math.min(Y1, Math.ceil(cy + ext));

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dx = px - cx, dy = py - cy;
      const u = dx * ca + dy * sa;
      const v = -dx * sa + dy * ca;
      let distFromU = 99;
      if (u <= 0) distFromU = Math.abs(Math.hypot(u, v) - 3.4);
      else if (u <= 4.4) distFromU = Math.min(Math.abs(v - 3.4), Math.abs(v + 3.4));
      if (distFromU > 1.85) continue;

      let col;
      if (distFromU > 1.15 || (u > 4.0 && distFromU < 1.85)) col = Iron[0];
      else if (demagK > 0.5) col = Iron[3];
      else if (u > 2.4) col = WHITE;
      else if (v < 0) col = distFromU < 0.45 ? Red[4] : Red[3];
      else col = distFromU < 0.45 ? Blue[4] : Blue[3];
      p.blend(px, py, col, alpha);
    }
  }
  if (glowK > 0.1 && demagK < 0.5) {
    safeGlow(p, cx + ca * 3.5, cy + sa * 3.5, 10, Red[3], 0.22 * glowK * alpha);
    safeGlow(p, cx + ca * 3.5, cy + sa * 3.5, 10, Blue[3], 0.22 * glowK * alpha);
  }
}

// Iron Nail (`一枚铁钉`) & Striped Tin Can (`破铁罐`) helpers for Eco Quirk!
function drawIronNail(p, cx, cy, ang, Iron, alpha = 1) {
  if (alpha <= 0.04) return;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  p.beam(cxCl(cx - ca * 4.5), cyCl(cy - sa * 4.5), cxCl(cx + ca * 4.8), cyCl(cy + sa * 4.8), 2.1, Iron[0], alpha);
  p.beam(cxCl(cx - ca * 4.2), cyCl(cy - sa * 4.2), cxCl(cx + ca * 4.4), cyCl(cy + sa * 4.4), 1.2, Iron[5], alpha);
  const hx = cx - ca * 4.4, hy = cy - sa * 4.4;
  p.beam(cxCl(hx + sa * 2.4), cyCl(hy - ca * 2.4), cxCl(hx - sa * 2.4), cyCl(hy + ca * 2.4), 2.0, Iron[0], alpha);
  p.beam(cxCl(hx + sa * 2.0), cyCl(hy - ca * 2.0), cxCl(hx - sa * 2.0), cyCl(hy + ca * 2.0), 1.1, Iron[4], alpha);
}

function drawTinCan(p, cx, cy, ang, Iron, Blue, alpha = 1) {
  if (alpha <= 0.04) return;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  p.each(Math.max(X0, cx - 6), Math.max(Y0, cy - 6), Math.min(X1, cx + 6), Math.min(Y1, cy + 6), (lx, ly, sx, sy) => {
    const dx = lx - cx, dy = ly - cy;
    const u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
    if (Math.abs(u) > 4.2 || Math.abs(v) > 3.2) return;
    const rim = Math.abs(u) > 3.3 || Math.abs(v) > 2.3;
    const c = rim ? Iron[0] : Math.abs(v) < 0.9 ? Blue[3] : u < 0 ? Iron[5] : Iron[3];
    p.blendPx(sx, sy, c, alpha);
  });
}

// Seamless plump pangolin leg with sturdy curved digging claws (`粗壮小腿 + 前爪三趾亮爪`)
function drawPangolinLeg(p, toW, toL, hipX, hipY, stepX, liftY, curlK, slamArmK, Body, Iron, nearSide, isFrontArm, alpha = 1) {
  if (curlK > 0.86 || alpha <= 0.04) return;
  const rK = 1 - curlK;
  const fx = (hipX + stepX) * rK;
  const fy = Math.min(0, -1.0 - liftY + slamArmK * 1.2);
  const hx = hipX * rK;
  const hy = (hipY + slamArmK * 1.6) * rK;

  const cDark = nearSide ? Body[2] : Body[1];
  const cMid = nearSide ? Body[3] : Body[2];
  const cLit = nearSide ? Body[4] : Body[3];

  const corners = [toW(hx - 5, hy - 5), toW(fx + 6, fy + 3), toW(fx - 5, fy + 3), toW(hx + 5, hy - 5)];
  const xMin = Math.max(X0, Math.floor(Math.min(...corners.map((c) => c[0])) - 2));
  const xMax = Math.min(X1, Math.ceil(Math.max(...corners.map((c) => c[0])) + 2));
  const yMin = Math.max(Y0, Math.floor(Math.min(...corners.map((c) => c[1])) - 2));
  const yMax = Math.min(0, Math.ceil(Math.max(...corners.map((c) => c[1])) + 1));

  const midX = lerp(hx, fx, 0.52) + (isFrontArm ? 0.8 * rK : 0);
  const midY = lerp(hy, fy, 0.52);

  for (let py = yMin; py <= yMax; py++) {
    for (let px = xMin; px <= xMax; px++) {
      const [lx, ly] = toL(px, py);
      let minNd = 999, bestDx = 0, bestDy = 0;
      for (let i = 0; i <= 5; i++) {
        const u = i / 5, m = 1 - u;
        const ax = m * m * hx + 2 * m * u * midX + u * u * fx;
        const ay = m * m * hy + 2 * m * u * midY + u * u * fy;
        const rad = lerp(3.4, 3.2, u) * rK;
        const dx = lx - ax, dy = ly - ay;
        const nd = Math.hypot(dx, dy) / Math.max(0.5, rad);
        if (nd < minNd) {
          minNd = nd;
          bestDx = dx;
          bestDy = dy;
        }
      }
      const soleD = Math.hypot((lx - (fx + 1.0 * rK)) / (3.8 * rK), (ly - (fy - 0.6 * rK)) / (1.7 * rK));
      const d = Math.min(minNd, soleD);
      if (d > 1.24 || ly > fy + 0.6) continue;
      if (d > 0.88) p.blend(px, py, Body[0], alpha);
      else {
        const shade = (-bestDx * 0.55 - bestDy * 0.75) / 3.0;
        p.blend(px, py, shade > 0.22 ? cLit : shade < -0.25 ? cDark : cMid, alpha);
      }
    }
  }

  if (rK > 0.55) {
    const nClaws = isFrontArm ? 3 : 2;
    for (let c = 0; c < nClaws; c++) {
      const clawLen = (isFrontArm ? 2.8 : 1.8) * rK;
      const [c0x, c0y] = toW(fx + 2.5 * rK, fy - 0.2 - c * 1.1);
      const [c1x, c1y] = toW(fx + 2.5 * rK + clawLen, fy + 0.4 - c * 1.0);
      if (c1y <= 0.4) {
        p.beam(cxCl(c0x), cyCl(c0y), cxCl(c1x), cyCl(c1y), 1.6, Body[0], alpha);
        p.beam(cxCl(c0x), cyCl(c0y), cxCl(c1x), cyCl(c1y), 0.9, nearSide ? Iron[5] : Iron[4], alpha);
      }
    }
  }
}

// Compute complete pangolin pose & magnetic field state at time `t`
function pangolinStateAt(t) {
  let x = X_IDLE, y = 0;
  let curlK = 0;
  let ballRot = 0;
  let breathK = 0;
  let spikeFlare = 0;
  let polarityFlip = false;
  let swapFlash = 0;
  let slamArmK = 0;
  let eyeMode = "idle";
  let tailAng = -0.18;
  let scrapBallK = 0;
  let scrapShakeX = 0;
  let scrapSpin = 0;
  let scaleGlowK = 0.55;
  let orbitK = 1.0;
  let demagCount = 0;
  let koSideSlump = 0; // 0 = standing, 1 = slumped sideways onto floor (horizontal, NEVER vertical nose-stand!)
  let dissolveK = 0;
  let tilt = 0;

  if (t < T_QUIRK) {
    const u = t / T_QUIRK;
    const br = 0.5 + 0.5 * Math.sin(u * TAU * 2.5);
    breathK = br;
    y = -br * 0.7;
    tailAng = -0.22 + Math.sin(u * TAU * 1.5) * 0.14;
    eyeMode = Math.abs(Math.sin(u * TAU * 1.25)) < 0.08 ? "blink" : "idle";
    orbitK = 1.0;
  } else if (t < T_MOVE) {
    if (t < T_Q_SNATCH) {
      const u = seg(t, T_QUIRK, T_Q_SNATCH);
      tailAng = lerp(-0.22, 0.36, Math.sin(u * Math.PI));
      eyeMode = "proud";
      orbitK = 0.6;
    } else if (t < T_Q_WAG_END) {
      const u = seg(t, T_Q_SNATCH, T_Q_WAG_END);
      tailAng = -0.35 + Math.sin(u * TAU * 3.0) * 0.52;
      y = -Math.abs(Math.sin(u * TAU * 3.0)) * 0.9;
      eyeMode = "proud";
      orbitK = 0.5;
    } else if (t < T_Q_CLUMP_END) {
      const u = seg(t, T_Q_WAG_END, T_Q_CLUMP_END);
      scrapBallK = smooth(0.12, 0.95, u);
      curlK = smooth(0.10, 0.75, u);
      y = -scrapBallK * 2.5;
      eyeMode = "panic";
      scaleGlowK = 0.9;
      orbitK = 0;
    } else if (t < T_Q_SHAKE_END) {
      const u = seg(t, T_Q_CLUMP_END, T_Q_SHAKE_END);
      scrapBallK = u < 0.84 ? 1.0 : 1.0 - seg(u, 0.84, 1.0);
      curlK = u < 0.84 ? 0.78 : (1 - seg(u, 0.84, 1.0)) * 0.78;
      scrapSpin = u * TAU * 4.5;
      scrapShakeX = Math.sin(t * 76) * 3.8;
      y = -2.5 * scrapBallK - Math.abs(Math.sin(u * TAU * 5)) * 1.5;
      eyeMode = "panic";
      scaleGlowK = 1.0;
      orbitK = 0;
    } else {
      const u = seg(t, T_Q_SHAKE_END, T_MOVE);
      y = -Math.sin(u * Math.PI) * 1.2;
      breathK = 0.5 + 0.5 * Math.sin(u * TAU * 2);
      eyeMode = u > 0.65 ? "idle" : "dizzy";
      orbitK = smooth(0.2, 1.0, u);
    }
  } else if (t < T_BASIC) {
    orbitK = 0.25;
    if (t < T_ROLL_START) {
      const u = seg(t, T_MOVE, T_ROLL_START);
      curlK = smooth(0, 1, u);
      y = -curlK * 12;
      eyeMode = "focus";
    } else if (t < T_ROLL_END) {
      const u = seg(t, T_ROLL_START, T_ROLL_END);
      const nHops = 4;
      const hopF = (u * nHops) % 1;
      const hopIdx = Math.floor(u * nHops);
      x = lerp(X_IDLE, X_MID, smooth(0.02, 0.98, u));
      curlK = 1.0;
      const arcH = Math.sin(Math.pow(hopF, 0.78) * Math.PI);
      y = -12.0 - arcH * 15.5;
      ballRot = u * TAU * 4.0;
      polarityFlip = hopIdx % 2 === 1;
      scaleGlowK = 0.95;
    } else {
      const u = seg(t, T_ROLL_END, T_BASIC);
      x = X_MID;
      curlK = 1 - smooth(0, 1, u);
      y = -12.0 * curlK;
      eyeMode = "focus";
    }
  } else if (t < T_BASIC_END) {
    orbitK = 0.3;
    const u = seg(t, T_BASIC, T_BASIC_END);
    if (u < 0.20) {
      const wu = u / 0.20;
      x = lerp(X_MID, X_MID - 4, wu);
      curlK = smooth(0, 1, wu);
      y = -12.0 * curlK;
      eyeMode = "focus";
    } else if (u < 0.45) {
      const ru = (u - 0.20) / 0.25;
      x = lerp(X_MID - 4, X_HIT_BASIC - 12, ease.outCubic(ru));
      curlK = 1.0;
      y = -12.5 - Math.sin(ru * Math.PI) * 3.0;
      ballRot = ru * TAU * 1.0;
    } else if (u < 0.72) {
      const bu = (u - 0.45) / 0.27;
      x = lerp(X_HIT_BASIC - 12, X_ATK, ease.outQuad(bu));
      curlK = 1 - smooth(0.25, 1.0, bu);
      y = -12.0 * curlK;
      ballRot = TAU + bu * 0.6;
      eyeMode = "focus";
    } else {
      x = X_ATK;
      curlK = 0;
      y = 0;
      eyeMode = u > 0.9 ? "idle" : "focus";
    }
  } else if (t < T_KO) {
    x = X_ATK;
    orbitK = 0;
    if (t < T_SKILL_PULL0) {
      const u = seg(t, T_BASIC_END, T_SKILL_PULL0);
      slamArmK = smooth(0.08, 0.55, u);
      spikeFlare = ease.outBack(clamp(u / 0.7), 1.3);
      tailAng = lerp(-0.2, -0.75, u);
      scaleGlowK = lerp(0.6, 1.25, u);
      eyeMode = "rage";
      y = -slamArmK * 1.0;
    } else if (t < T_SKILL_FLIP) {
      slamArmK = 1.0;
      spikeFlare = 1.0;
      tailAng = -0.75 + Math.sin(t * 28) * 0.08;
      scaleGlowK = 1.3;
      eyeMode = "rage";
      tilt = -0.06;
      x = X_ATK + Math.sin(t * 48) * 0.6;
    } else if (t < T_SKILL_BLAST + 0.14) {
      polarityFlip = true;
      swapFlash = 1 - smooth(T_SKILL_FLIP, T_SKILL_BLAST + 0.14, t);
      slamArmK = 1.0;
      spikeFlare = 1.0;
      tailAng = -0.9;
      scaleGlowK = 1.5;
      eyeMode = "rage";
      x = X_ATK - 3.5;
      tilt = 0.08;
    } else {
      const u = seg(t, T_SKILL_BLAST + 0.14, T_KO);
      polarityFlip = true;
      slamArmK = 1 - smooth(0.1, 0.85, u);
      spikeFlare = 1 - smooth(0.05, 0.9, u);
      tailAng = lerp(-0.9, -0.2, u);
      scaleGlowK = lerp(1.1, 0.55, u);
      tilt = 0.08 * (1 - u);
      eyeMode = u > 0.75 ? "idle" : "focus";
    }
  } else {
    // Stage 6: 【倒地 KO — 鳞片失磁变灰脱落 -> 铁屑掉地 -> 蜷团后无力散开侧倒贴地 -> 化作灰铁屑消散】
    x = X_ATK;
    orbitK = 0;
    if (t < T_KO_SCALE_END) {
      const u = seg(t, T_KO, T_KO_SCALE_END);
      demagCount = Math.floor(u * 12.9);
      scaleGlowK = 0.4 * (1 - u);
      eyeMode = "dizzy";
      y = Math.sin(t * 36) * 0.6 * (1 - u);
    } else if (t < T_KO_SLUMP) {
      const u = seg(t, T_KO_SCALE_END, T_KO_SLUMP);
      demagCount = 12;
      scaleGlowK = 0;
      if (u < 0.42) {
        curlK = smooth(0, 1, u / 0.42) * 0.60;
        y = -curlK * 4.5;
      } else {
        const fu = (u - 0.42) / 0.58;
        curlK = 0.60 * (1 - smooth(0, 0.55, fu));
        // Side-view limp collapse flat onto belly/side (`koSideSlump 0->1`), NEVER rotating 90deg onto nose!
        koSideSlump = ease.inQuad(fu);
      }
      eyeMode = "ko";
    } else if (t < T_KO_DISSOLVE) {
      demagCount = 12;
      scaleGlowK = 0;
      koSideSlump = 1.0;
      eyeMode = "ko";
    } else {
      const u = seg(t, T_KO_DISSOLVE, T_END - 0.06);
      demagCount = 12;
      scaleGlowK = 0;
      koSideSlump = 1.0;
      dissolveK = smooth(0.0, 0.92, u);
      eyeMode = "ko";
    }
  }

  return {
    x, y, tilt, curlK, ballRot, breathK, spikeFlare, polarityFlip, swapFlash,
    slamArmK, eyeMode, tailAng, scrapBallK, scrapShakeX, scrapSpin,
    scaleGlowK, orbitK, demagCount, koSideSlump, dissolveK,
  };
}

// Dorsal imbricated pangolin scale tiles (`覆瓦状圆润磁铁甲片`: nestled along arched back at rest, flaring 90deg upright on Skill!)
const BACK_SCALES = [
  [-11.5, -9.2, -2.85, 6.8, 3.6, true],
  [-6.8, -12.8, -2.55, 7.2, 3.8, false],
  [-1.2, -15.2, -2.20, 7.6, 4.0, true],
  [4.8, -15.5, -1.92, 7.4, 3.9, false],
  [10.2, -14.2, -1.65, 6.8, 3.6, true],
  [14.2, -12.6, -1.42, 5.8, 3.1, false],
  [-8.5, -7.2, -2.75, 6.8, 3.5, false],
  [-2.8, -9.8, -2.35, 7.4, 3.8, true],
  [3.0, -10.5, -2.02, 7.2, 3.7, false],
  [8.4, -9.5, -1.72, 6.6, 3.4, true],
  [12.5, -8.2, -1.48, 5.6, 3.0, false],
];

// Draw the Plump Magnetic Pangolin!
function drawMagneticPangolin(p, st, t, Red, Blue, Body, Iron, alpha = 1) {
  if (alpha <= 0.04 || st.dissolveK >= 0.96) return;
  const drawA = alpha * (1 - st.dissolveK);

  const rampOf = (isRed, isDeadGrey) => {
    if (isDeadGrey) return Iron;
    const flip = st.polarityFlip ? !isRed : isRed;
    return flip ? Red : Blue;
  };

  // A) CURLED ARMORED SPIRAL MAGNET BALL FORM (`Move "磁轨滑行" & Basic Attack`)
  if (st.curlK > 0.62 && st.scrapBallK < 0.35) {
    const rad = 13.6;
    const cx = st.x, cy = st.y;
    const r = Math.ceil(rad + 4);
    for (let py = Math.max(Y0, Math.floor(cy - r)); py <= Math.min(Y1, Math.ceil(cy + r)); py++) {
      for (let px = Math.max(X0, Math.floor(cx - r)); px <= Math.min(X1, Math.ceil(cx + r)); px++) {
        const dx = px - cx, dy = py - cy;
        const d = Math.hypot(dx, dy) / rad;
        if (d > 1.12) continue;
        if (d > 0.90) {
          p.blend(px, py, Body[0], drawA);
          continue;
        }
        // Spiral interlocking pangolin armor plates alternating N-Red and S-Blue!
        const a = Math.atan2(dy, dx) - st.ballRot;
        const spiral = a + d * 1.4;
        const idx = Math.floor(((spiral % TAU + TAU) % TAU) / (TAU / 8));
        const rp = rampOf(idx % 2 === 0, false);
        const plateBorder = Math.abs(((spiral % (TAU / 8)) + TAU / 8) % (TAU / 8) - TAU / 16) > TAU / 16 * 0.82;
        const lit = -dx * 0.55 - dy * 0.75 > 3.5;
        if (d < 0.28) {
          p.blend(px, py, Body[4], drawA);
        } else {
          p.blend(px, py, plateBorder ? Body[0] : lit ? rp[4] : rp[3], drawA);
        }
      }
    }
    safeGlow(p, cx, cy, 20, st.polarityFlip ? Blue[3] : Red[3], 0.36 * st.scaleGlowK * drawA);
    const ua = st.ballRot + 0.5;
    drawTailUMagnet(p, cxCl(cx + Math.cos(ua) * 11.8), cyCl(cy + Math.sin(ua) * 11.8), ua, Red, Blue, Iron, st.scaleGlowK, 0, drawA);
    return;
  }

  // B) STANDING / FLARED / SIDE-COLLAPSED QUADRUPED FORM
  // When `koSideSlump` goes 0->1, body squashes downward flat onto floor (`scaleY = 1 -> 0.58`), tilts slightly (`0.18`), and legs sprawl outward horizontally!
  const slumpY = st.koSideSlump * 4.5;
  const rollA = st.tilt + st.koSideSlump * 0.16;
  const cxBody = st.x + st.scrapShakeX;
  const cyBody = st.y + slumpY;
  const cosR = Math.cos(rollA), sinR = Math.sin(rollA);
  const toW = (lx, ly) => [cxBody + lx * cosR - ly * sinR, cyBody + lx * sinR + ly * cosR];
  const toL = (wx, wy) => {
    const dx = wx - cxBody, dy = wy - cyBody;
    return [dx * cosR + dy * sinR, -dx * sinR + dy * cosR];
  };

  // 1. Far-Side Left Legs (sprawl out weakly on KO slump!)
  const legFade = 1 - st.koSideSlump * 0.3;
  drawPangolinLeg(p, toW, toL, -9.5 - st.koSideSlump * 2, -5.8 + st.koSideSlump * 3, -st.koSideSlump * 3.5, 0, st.curlK, 0, Body, Iron, false, false, drawA * legFade);
  drawPangolinLeg(p, toW, toL, 8.8 + st.koSideSlump * 2, -6.2 + st.koSideSlump * 3, st.slamArmK * 2.5 + st.koSideSlump * 4, 0, st.curlK, st.slamArmK, Body, Iron, false, true, drawA * legFade);

  // 2. Arched Plump Pangolin Tail + Tail-Tip U-Magnet (tail drops limp to floor on KO!)
  if (st.curlK < 0.72) {
    const tailLen = 17.5;
    const tAng = lerp(st.tailAng, 0.25, st.koSideSlump);
    const tBaseX = -13.0, tBaseY = -8.5 + st.koSideSlump * 4.5;
    const tTipX = tBaseX - Math.cos(tAng) * tailLen;
    const tTipY = tBaseY + Math.sin(tAng) * tailLen * 0.72;
    const tcX = (tBaseX + tTipX) * 0.5, tcY = Math.min(-1.5, (tBaseY + tTipY) * 0.5 + 2.2);

    for (let s = 0; s < 5; s++) {
      const u = s / 4, m = 1 - u;
      const lx = m * m * tBaseX + 2 * m * u * tcX + u * u * tTipX;
      const ly = m * m * tBaseY + 2 * m * u * tcY + u * u * tTipY;
      const [wx, wy] = toW(lx, ly);
      const rad = lerp(4.2, 2.0, u);
      p.circle(cxCl(wx), cyCl(Math.min(-1, wy)), rad + 1.0, Body[0], drawA);
      p.circle(cxCl(wx), cyCl(Math.min(-1, wy)), rad, (s % 2 === 0 && st.demagCount < 9) ? rampOf(s % 2 === 0, false)[2] : Body[3], drawA);
    }
    const [umX, umY] = toW(tTipX - 1.5, tTipY);
    drawTailUMagnet(
      p,
      cxCl(umX),
      cyCl(Math.min(-2, umY)),
      Math.PI - tAng + rollA,
      Red,
      Blue,
      Iron,
      st.scaleGlowK,
      st.demagCount >= 10 ? 1 : 0,
      drawA,
    );
  }

  // 3. Plump Domed Pangolin Body + Cute Rounded Head + Pointed Snout
  const hSquash = 1 - st.koSideSlump * 0.34;
  const bCorners = [toW(-18, -22), toW(28, -22), toW(-18, 2), toW(28, 2)];
  const bx0 = Math.max(X0, Math.floor(Math.min(...bCorners.map((c) => c[0])) - 2));
  const bx1 = Math.min(X1, Math.ceil(Math.max(...bCorners.map((c) => c[0])) + 2));
  const by0 = Math.max(Y0, Math.floor(Math.min(...bCorners.map((c) => c[1])) - 2));
  const by1 = Math.min(0, Math.ceil(Math.max(...bCorners.map((c) => c[1])) + 2));

  for (let py = by0; py <= by1; py++) {
    for (let px = bx0; px <= bx1; px++) {
      const [lx, lyRaw] = toL(px, py);
      const ly = lyRaw / hSquash;
      const dTorso = Math.hypot(lx / 15.6, (ly + 10.8) / 7.4);
      const dHead = Math.hypot((lx - 15.8) / 6.8, (ly + 12.0) / 5.8);
      const dSnout = Math.hypot((lx - 21.8) / 4.4, (ly + 10.2) / 3.2);
      const d = Math.min(dTorso, dHead, dSnout);
      if (d > 1.12 || lyRaw > -2.0 + st.koSideSlump * 1.8) continue;

      if (d > 0.88) {
        p.blend(px, py, Body[0], drawA);
      } else {
        const isBelly = ly > -7.2 && lx < 16.5;
        const isNoseTip = lx > 24.0 && ly > -11.6 && ly < -8.2;
        const isCheek = Math.hypot(lx - 17.5, ly + 9.2) < 2.2;
        if (isNoseTip) p.blend(px, py, Body[0], drawA);
        else if (isCheek) p.blend(px, py, Red[4], drawA);
        else if (isBelly) p.blend(px, py, Body[5], drawA);
        else {
          const lit = -lx * 0.04 - (ly + 12) * 0.14;
          p.blend(px, py, lit > 0.25 ? Body[4] : lit > -0.15 ? Body[3] : Body[2], drawA);
        }
      }
    }
  }

  // Cute round pangolin ear + Expressive Eye!
  const [earX, earY] = toW(12.8, (-16.2) * hSquash);
  if (earY < -1.5) {
    p.circle(cxCl(earX), cyCl(earY), 2.9, Body[0], drawA);
    p.circle(cxCl(earX), cyCl(earY), 1.9, Body[4], drawA);
    p.px(Math.round(cxCl(earX)), Math.round(cyCl(earY)), Body[2]);
  }
  const [ex, ey] = toW(18.2, (-12.6) * hSquash);
  if (ey < -1.5 && st.scrapBallK < 0.45) {
    const exR = Math.round(ex), eyR = Math.round(ey);
    if (st.eyeMode === "idle" || st.eyeMode === "focus") {
      p.circle(cxCl(ex), cyCl(ey), 2.2, Body[0], drawA);
      p.px(exR, eyR - 1, WHITE);
      if (st.eyeMode === "focus") p.line(ex - 2, ey - 2, ex + 2, ey - 1, Body[0]);
    } else if (st.eyeMode === "blink" || st.eyeMode === "ko") {
      p.line(ex - 2, ey, ex + 2, ey, Body[0]);
    } else if (st.eyeMode === "proud") {
      p.line(ex - 2, ey + 0.5, ex, ey - 1.2, Body[0]);
      p.line(ex, ey - 1.2, ex + 2, ey + 0.5, Body[0]);
    } else if (st.eyeMode === "panic" || st.eyeMode === "dizzy") {
      p.circle(cxCl(ex), cyCl(ey), 2.6, Body[0], drawA);
      p.circle(cxCl(ex), cyCl(ey), 1.8, WHITE, drawA);
      p.px(exR, eyR, Body[0]);
    } else if (st.eyeMode === "rage") {
      p.circle(cxCl(ex), cyCl(ey), 2.4, Body[0], drawA);
      p.circle(cxCl(ex), cyCl(ey), 1.5, st.polarityFlip ? Blue[4] : Red[4], drawA);
      p.px(exR + 1, eyR - 1, WHITE);
      p.line(ex - 2.4, ey - 2.4, ex + 2.4, ey - 1.0, Body[0]);
    }
  }

  // 4. Imbricated Red-Blue Magnetic Dorsal Scales (drop piece-by-piece staggered along KO timeline instead of all at once!)
  for (let i = 0; i < BACK_SCALES.length; i++) {
    const [ox, oy, baseA, len, wid, isRed] = BACK_SCALES[i];
    // Piece-by-piece demagnetization & individual fall-off (`i` from back tail -> head)
    const scaleIdx = i;
    const isGrey = scaleIdx < st.demagCount;
    const dropTime = T_KO + 0.14 + (scaleIdx / BACK_SCALES.length) * (T_KO_SCALE_END - T_KO - 0.16);
    if (t >= T_KO && t >= dropTime + 0.08) continue;
    const scaleFallY = t >= T_KO && t >= dropTime ? seg(t, dropTime, dropTime + 0.08) * 10.0 : 0;
    const flare = st.breathK * 0.34 + st.spikeFlare * 0.95;
    const liftY = -st.breathK * 1.4 - st.spikeFlare * 3.2;
    const ang = lerp(baseA, -Math.PI * 0.5 + (ox * 0.03), flare * 0.88) + rollA;
    const [sx, sy] = toW(ox, (oy + liftY) * hSquash + scaleFallY);
    drawMagneticScale(
      p,
      cxCl(sx),
      cyCl(Math.min(-2, sy)),
      len * (1 + st.spikeFlare * 0.28),
      wid,
      ang,
      rampOf(isRed, isGrey),
      isGrey ? 0 : st.scaleGlowK,
      drawA,
    );
    if (t < T_QUIRK && st.breathK > 0.35 && i % 3 === 1) {
      const [fx, fy] = toW(ox - 1.5, oy + liftY + 2.2);
      p.blend(cxCl(fx), cyCl(Math.min(-1, fy)), Iron[5], drawA * 0.92);
    }
  }

  // 5. Near-Side Right Legs
  drawPangolinLeg(p, toW, toL, -9.8 - st.koSideSlump * 2, -5.2 + st.koSideSlump * 3, -st.koSideSlump * 4.5, 0, st.curlK, 0, Body, Iron, true, false, drawA);
  drawPangolinLeg(p, toW, toL, 9.2 + st.koSideSlump * 2, -5.6 + st.koSideSlump * 3, st.slamArmK * 3.0 + st.koSideSlump * 5.0, 0, st.curlK, st.slamArmK, Body, Iron, true, true, drawA);

  // 6. Clumpy Giant Iron Scrap Ball enveloping pangolin during Eco Quirk (`变成一个滚圆的铁疙瘩`)!
  if (st.scrapBallK > 0.20) {
    const rLump = 18.5 * st.scrapBallK;
    const cxL = cxBody, cyL = cyBody - 11.0;
    const rCeil = Math.ceil(rLump + 4);
    for (let py = Math.max(Y0, Math.floor(cyL - rCeil)); py <= Math.min(0, Math.ceil(cyL + rCeil)); py++) {
      for (let px = Math.max(X0, Math.floor(cxL - rCeil)); px <= Math.min(X1, Math.ceil(cxL + rCeil)); px++) {
        const dx = px - cxL, dy = py - cyL;
        const a = Math.atan2(dy, dx) - st.scrapSpin;
        const bumpy = 1 + 0.14 * Math.sin(a * 7) + 0.08 * Math.cos(a * 11);
        const d = Math.hypot(dx, dy) / (rLump * bumpy);
        if (d > 1.06) continue;
        // Peeking panicked white eyes window on front of iron ball (`滚圆铁疙瘩缝里露出的惊慌小眼!`)
        if (st.scrapBallK > 0.65 && Math.hypot(dx - 8 * Math.cos(st.scrapSpin * 0.25), dy + 2) < 3.5) {
          const eD = Math.hypot(dx - 8 * Math.cos(st.scrapSpin * 0.25), dy + 2);
          p.blend(px, py, eD > 2.3 ? Body[0] : eD < 1.0 ? Body[0] : WHITE, drawA * 0.96);
          continue;
        }
        if (d > 0.88) {
          p.blend(px, py, Iron[0], drawA * 0.94);
        } else {
          const chunk = rand(Math.floor(dx * 0.7 + st.scrapSpin * 3), Math.floor(dy * 0.7), 23);
          const colL = chunk > 0.82 ? Iron[5] : chunk > 0.45 ? Iron[3] : chunk > 0.2 ? Iron[2] : Blue[3];
          p.blend(px, py, colL, drawA * 0.92);
        }
      }
    }
  }

  // 7. Polarity Swap Flash Ring (`磁极切换瞬间`)
  if (st.swapFlash > 0.08) {
    drawCleanRing(p, cxBody, cyBody - 10, 24 * (1.2 - st.swapFlash * 0.4), 24 * (1.2 - st.swapFlash * 0.4), 3.0, WHITE, st.swapFlash * 0.9);
    safeGlow(p, cxBody, cyBody - 10, 28, WHITE, 0.72 * st.swapFlash);
  }
}

export function create(o) {
  const Red = fit(o.palette, 6);
  const Blue = fit(o.bluePole, 6);
  const Body = fit(o.body, 6);
  const Iron = fit(o.iron, 6);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const ps = new Particles({ rng: R, ground: floor });
  const bits = new Bits({ ground: floor });
  const lights = new Lights();

  const orbitFilings = Array.from({ length: 8 }, (_, i) => ({
    a0: (i / 8) * TAU,
    rx: R.range(24, 34),
    ry: R.range(8, 13),
    cyOff: R.range(-18, -8),
    speed: (i % 2 ? 1 : -1) * R.range(1.6, 2.5),
    isRedOrbit: i % 2 === 0,
  }));

  const quirkScraps = Array.from({ length: 18 }, (_, i) => {
    const kind = i === 0 ? "nail" : i === 4 || i === 11 ? "can" : i % 3 === 0 ? "nail" : "filing";
    const ang = (i / 18) * TAU;
    return {
      kind,
      startX: i === 0 ? X_IDLE - 34 : X_IDLE + R.range(-56, 48),
      startY: -R.range(0.5, 2.5),
      orbitAng: ang,
      orbitRad: R.range(14, 21),
    };
  });

  const trapFilings = Array.from({ length: 22 }, (_, i) => ({
    a0: (i / 22) * TAU,
    r: R.range(10, 17),
    yOff: R.range(-9, 9),
    spd: R.range(7.5, 11.5) * (i % 2 ? 1 : -1),
    outA: R.range(-0.55, 0.45),
    outSp: R.range(150, 260),
  }));

  const magnetRails = [];
  const ripples = [];
  let t = 0;

  let scrapBurstDone = false;
  let lastHopIdx = -1;
  let basicHitDone = false;
  let skillSlamDone = false;
  let skillBlastDone = false;
  let koDropIdx = 0;
  let koFilingsDropped = false;
  let railAcc = 0, koDustAcc = 0;

  return {
    update(dt) {
      t += dt;
      const st = pangolinStateAt(t);

      // Stage 2D Eco Quirk: Violent shake flinging nails, tin cans & iron scrap outward!
      if (!scrapBurstDone && t >= T_Q_SHAKE_END - 0.14) {
        scrapBurstDone = true;
        lights.add(st.x, -14, 28, WHITE, 0.55, 0.18);
        for (let i = 0; i < 24; i++) {
          const a = -Math.PI * 0.5 + R.range(-1.35, 1.35);
          const sp = R.range(60, 148);
          bits.add({
            kind: B.SHARD,
            x: st.x + R.range(-10, 10),
            y: -12 + R.range(-8, 8),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            g: 0.9,
            drag: 0.45,
            bounce: 0.4,
            life: R.range(0.32, 0.56),
            a: R.range(0, TAU),
            va: R.range(-14, 14),
            s: R.range(1.2, 2.3),
            c: Iron[R.int(3, 5)],
          });
        }
      }

      // Stage 3 Move: "Magnetic-Rail Glide" touchdown splashes & twin glowing red-blue rail tracks!
      if (t >= T_ROLL_START && t < T_ROLL_END) {
        const u = seg(t, T_ROLL_START, T_ROLL_END);
        const hopF = (u * 4) % 1;
        const hopIdx = Math.floor(u * 4);
        if (hopIdx !== lastHopIdx && hopF < 0.25) {
          lastHopIdx = hopIdx;
          const poleCol = hopIdx % 2 === 1 ? Blue[4] : Red[4];
          ripples.push({ x: st.x, y: 0, rMax: 16, col: poleCol, age: 0, max: 0.26 });
          for (let k = 0; k < 12; k++) {
            const side = k < 6 ? -1 : 1;
            bits.add({
              kind: B.SHARD,
              x: st.x + R.range(-4, 4),
              y: -1,
              vx: side * R.range(24, 66),
              vy: -R.range(22, 58),
              g: 0.95,
              drag: 0.4,
              bounce: 0.35,
              life: R.range(0.24, 0.38),
              a: R.range(0, TAU),
              va: R.range(-12, 12),
              s: R.range(1.0, 1.5),
              c: Iron[R.int(3, 5)],
            });
          }
        }
        railAcc += dt * 48;
        while (railAcc >= 1) {
          railAcc -= 1;
          magnetRails.push({ x: cxCl(st.x - 4), y: -1.4, col: Red[4], age: 0, max: 1.35 });
          magnetRails.push({ x: cxCl(st.x - 4), y: 1.0, col: Blue[4], age: 0, max: 1.35 });
        }
      }
      for (let i = magnetRails.length - 1; i >= 0; i--) {
        magnetRails[i].age += dt;
        if (magnetRails[i].age >= magnetRails[i].max || t >= T_SKILL_PULL0) magnetRails.splice(i, 1);
      }

      // Stage 4 Basic Attack (`7.46s`): Plain direct roll-tackle impact — ONLY ~6 simple grey iron filings fall!
      if (!basicHitDone && t >= T_BASIC_HIT) {
        basicHitDone = true;
        for (let i = 0; i < 6; i++) {
          bits.add({
            kind: B.SHARD,
            x: X_HIT_BASIC - 4 + R.range(-3, 3),
            y: -10 + R.range(-4, 4),
            vx: R.range(12, 42),
            vy: -R.range(14, 34),
            g: 0.95,
            drag: 0.4,
            bounce: 0.3,
            life: R.range(0.25, 0.38),
            a: R.range(0, TAU),
            va: R.range(-10, 10),
            s: R.range(1.0, 1.4),
            c: Iron[R.int(3, 5)],
          });
        }
      }

      // Stage 5 Skill Attack: Forepaw slam + Polarity Reversal Repulsion Magnet-Storm Floor Shockwaves!
      if (!skillSlamDone && t >= T_BASIC_END + 0.16) {
        skillSlamDone = true;
        ripples.push({ x: X_ATK + 16, y: 0, rMax: 24, col: Blue[4], age: 0, max: 0.32 });
      }
      if (!skillBlastDone && t >= T_SKILL_BLAST) {
        skillBlastDone = true;
        lights.add(X_ATK + 44, -22, 68, WHITE, 0.95, 0.25);
        lights.add(X_ATK + 76, -24, 82, Blue[3], 0.85, 0.45);
        lights.add(X_ATK + 76, -24, 82, Red[3], 0.75, 0.45);
        // Flat ground magnet-storm shock ripples (`ry <= 18` so strictly inside floor bounds, zero clipping!)
        ripples.push({ x: X_ATK + 58, y: 0, rMax: 84, col: Blue[4], age: 0, max: 0.56 });
        ripples.push({ x: X_ATK + 58, y: 0, rMax: 62, col: Red[4], age: 0, max: 0.44 });
        for (let i = 0; i < 28; i++) {
          const a = R.range(-0.55, 0.38);
          const sp = R.range(95, 240);
          bits.add({
            kind: B.SHARD,
            x: X_ATK + 58 + R.range(-8, 8),
            y: -24 + R.range(-10, 10),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 18,
            g: 0.7,
            drag: 0.4,
            bounce: 0.36,
            life: R.range(0.32, 0.56),
            a: R.range(0, TAU),
            va: R.range(-18, 18),
            s: R.range(1.3, 2.3),
            c: i % 3 === 0 ? Blue[4] : i % 3 === 1 ? Red[4] : Iron[5],
          });
        }
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].age += dt;
        if (ripples[i].age >= ripples[i].max || t >= T_KO) ripples.splice(i, 1);
      }

      // Stage 6 KO: Scales lose magnetism turning grey & dropping piece-by-piece + filings fall onto ground!
      if (t >= T_KO + 0.05 && t < T_KO_SCALE_END) {
        const targetDrop = Math.floor(seg(t, T_KO + 0.05, T_KO_SCALE_END) * 11);
        while (koDropIdx < targetDrop && koDropIdx < BACK_SCALES.length) {
          const [ox, oy] = BACK_SCALES[koDropIdx];
          koDropIdx++;
          bits.add({
            kind: B.SHARD,
            x: X_ATK + ox,
            y: oy,
            vx: R.range(-18, 18),
            vy: R.range(8, 28),
            g: 1.0,
            drag: 0.35,
            bounce: 0.22,
            life: 0.55,
            a: R.range(0, TAU),
            va: R.range(-6, 6),
            s: 2.4,
            c: Iron[3],
          });
        }
      }
      if (!koFilingsDropped && t >= T_KO + 0.08) {
        koFilingsDropped = true;
        for (let i = 0; i < 18; i++) {
          bits.add({
            kind: B.SHARD,
            x: X_ATK + R.range(-18, 18),
            y: -R.range(8, 22),
            vx: R.range(-24, 24),
            vy: R.range(4, 24),
            g: 1.0,
            drag: 0.3,
            bounce: 0.25,
            life: 0.52,
            a: R.range(0, TAU),
            va: R.range(-8, 8),
            s: R.range(1.1, 1.7),
            c: Iron[R.int(2, 4)],
          });
        }
      }
      if (t >= T_KO_DISSOLVE && t < T_END - 0.36) {
        koDustAcc += dt * 78;
        while (koDustAcc >= 1) {
          koDustAcc -= 1;
          ps.spawn(
            P.MOTE,
            X_ATK + R.range(-22, 22),
            -R.range(1, 8),
            R.range(-12, 12),
            -R.range(14, 34),
            R.range(0.24, 0.38),
            R.chance(0.28) ? Red[3] : R.chance(0.35) ? Blue[3] : Iron[4],
            R.range(0.9, 1.6),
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
        ripples.length = 0;
        magnetRails.length = 0;
      } else {
        cullParticles(ps, X0, Y0, X1, Y1);
        cullBits(bits, X0, Y0, X1, Y1);
      }
    },

    drawBack(p) {
      if (t >= T_END - 0.08) return;
      const st = pangolinStateAt(t);

      // 1. Ground Shadow
      if (st.dissolveK < 0.9) {
        const shW = st.scrapBallK > 0.3 ? 21 : st.curlK > 0.6 ? 15 : 22;
        shadow(p, st.x, 1, shW, 4);
      }

      // 2. Stage 1 Idle: Faint translucent magnetic field ellipses (`沿着看不见的磁感线缓缓绕着它转圈`)
      if (st.orbitK > 0.1) {
        drawFastFieldCurve(p, st.x - 28, -14, st.x, -34, st.x + 28, -14, Red[4], Blue[4], 1.1, 0.18 * st.orbitK, t * 0.6, true);
        drawFastFieldCurve(p, st.x - 26, -10, st.x, 4, st.x + 26, -10, Blue[4], Red[4], 1.1, 0.18 * st.orbitK, -t * 0.6, true);
      }

      // 3. Stage 3 Move: Twin red & blue magnetic field rail tracks (`两道细细的磁感线轨迹`)
      for (const mr of magnetRails) {
        const a = 1 - smooth(0.45, 1.0, mr.age / mr.max);
        p.blend(Math.round(mr.x), Math.round(mr.y), mr.col, a * 0.88);
        p.light(Math.round(mr.x), Math.round(mr.y), mr.col, a * 0.38);
      }

      // 4. Floor magnetic storm shock ripples (`地面留下一圈磁暴波纹`, flat `ry = 0.22 * r` strictly in bounds!)
      for (const rp of ripples) {
        const u = clamp(rp.age / rp.max, 0, 1);
        const a = 1 - smooth(0.35, 1.0, u);
        const rr = lerp(6, rp.rMax, ease.outCubic(u));
        drawCleanRing(p, cxCl(rp.x), -1, rr, rr * 0.20, 2.4, rp.col, a * 0.92);
      }

      // 5. Stage 6 KO: Ground pile of dull grey iron filings & dead scales fading softly
      if (t >= T_KO_SLUMP - 0.1) {
        const pileFade = 1 - smooth(T_KO_DISSOLVE, T_END - 0.12, t);
        if (pileFade > 0.04) {
          for (let px = -22; px <= 22; px++) {
            const h = 5.4 * Math.max(0, 1 - (px / 22) * (px / 22)) * Math.min(1, st.dissolveK + 0.35);
            for (let py = Math.floor(-h); py <= 0; py++) {
              const g = rand(px, py, 57);
              const c = g > 0.88 ? Red[2] : g > 0.78 ? Blue[2] : g > 0.4 ? Iron[3] : Iron[2];
              p.blend(cxCl(X_ATK + px), py, c, pileFade * 0.86);
            }
          }
        }
      }

      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 0.08) return;
      const st = pangolinStateAt(t);

      // A. Draw Pangolin Character
      drawMagneticPangolin(p, st, t, Red, Blue, Body, Iron, 1.0);

      // B. Stage 1 Idle: Orbiting floating silver iron filings
      if (st.orbitK > 0.1) {
        for (const f of orbitFilings) {
          const a = f.a0 + t * f.speed;
          const fx = cxCl(st.x + Math.cos(a) * f.rx);
          const fy = cyCl(Math.min(-1, f.cyOff + Math.sin(a) * f.ry));
          p.blend(fx, fy, Iron[5], st.orbitK * 0.92);
          p.blend(fx + 1, fy, Iron[3], st.orbitK * 0.75);
          safeGlow(p, fx, fy, 4, f.isRedOrbit ? Red[4] : Blue[4], 0.22 * st.orbitK);
        }
      }

      // C. Stage 2 Eco Quirk: Iron nail on floor -> tail snatch -> swarming iron nails & tin cans covering whole iron lump -> flung off!
      if (t >= T_QUIRK && t < T_Q_SHAKE_END - 0.12) {
        if (t < T_Q_WAG_END) {
          const snU = smooth(T_QUIRK, T_Q_SNATCH, t);
          const nailBaseX = lerp(quirkScraps[0].startX, st.x - 32, snU);
          const nailBaseY = lerp(quirkScraps[0].startY, -10 - st.tailAng * 12, snU);
          drawIronNail(p, cxCl(nailBaseX), cyCl(Math.min(-1, nailBaseY)), st.tailAng + 0.4, Iron, 1.0);
        } else {
          const swarmU = smooth(T_Q_WAG_END, T_Q_CLUMP_END, t);
          for (let i = 0; i < quirkScraps.length; i++) {
            const sc = quirkScraps[i];
            const ang = sc.orbitAng + st.scrapSpin;
            const clumpX = st.x + st.scrapShakeX + Math.cos(ang) * sc.orbitRad;
            const clumpY = st.y - 11 + Math.sin(ang) * (sc.orbitRad * 0.85);
            const sx = cxCl(lerp(sc.startX, clumpX, swarmU));
            const sy = cyCl(Math.min(-1, lerp(sc.startY, clumpY, swarmU)));
            if (sc.kind === "nail") drawIronNail(p, sx, sy, ang + 1.1, Iron, 1.0);
            else if (sc.kind === "can") drawTinCan(p, sx, sy, ang, Iron, Blue, 1.0);
            else p.circle(sx, sy, 1.8, i % 2 ? Iron[4] : Iron[5]);
          }
        }
      } else if (t >= T_Q_SHAKE_END - 0.12 && t < T_MOVE) {
        // Flung tin cans & iron nails visibly tumbling away onto ground when shaken off!
        const fu = seg(t, T_Q_SHAKE_END - 0.12, T_MOVE);
        const fadeOut = 1 - smooth(0.45, 1.0, fu);
        if (fadeOut > 0.05) {
          for (let i = 0; i < quirkScraps.length; i++) {
            const sc = quirkScraps[i];
            if (sc.kind === "filing") continue;
            const ang = sc.orbitAng;
            const fx = cxCl(X_IDLE + Math.cos(ang) * (16 + fu * 52));
            const arcY = -12 + Math.sin(ang) * 14 - Math.sin(clamp(fu * 1.4, 0, 1) * Math.PI) * 18 + fu * 24;
            const fy = cyCl(Math.min(-1.5, arcY));
            if (sc.kind === "can") drawTinCan(p, fx, fy, ang + fu * 7, Iron, Blue, fadeOut);
            else drawIronNail(p, fx, fy, ang + fu * 9, Iron, fadeOut);
          }
        }
      } else if (t < T_QUIRK && t >= T_QUIRK - 0.35) {
        drawIronNail(p, quirkScraps[0].startX, -1.5, 0.1, Iron, smooth(T_QUIRK - 0.35, T_QUIRK, t));
      }

      // D. Stage 5 Skill Attack: Ground + Spatial Red-Blue Magnetic Force-Field Zone + Inward Suction Pulses & Scrap Prison -> Polarity Reversal Omni/Forward Blast!
      if (t >= T_BASIC_END && t < T_KO) {
        const pawX = X_ATK + 12;

        if (t < T_SKILL_BLAST) {
          // 5A: Deployed Alternating Red-Blue Magnetic Force-Field Arena + Inward Suction Pulses + Swirling Iron Entanglement!
          const fieldIn = smooth(T_BASIC_END, T_BASIC_END + 0.22, t);
          const pullU = t < T_SKILL_PULL0 ? 0 : ease.inOutQuad(seg(t, T_SKILL_PULL0, T_SKILL_FLIP));
          const targetX = lerp(188, 56, pullU);
          const targetY = -19 + (pullU > 0.78 ? Math.sin(t * 78) * 1.8 : 0);

          // 1) Wide Red-Blue Counter-Rotating Ground Magnetic Field Rings deployed ahead of slammed forepaws
          const fieldCx = pawX + 54;
          drawPoleFieldRing(p, fieldCx, -1, 68 * fieldIn, 14 * fieldIn, t * 3.8, 3, Red[4], Blue[4], 2.5, 0.88 * fieldIn);
          drawPoleFieldRing(p, fieldCx, -1, 44 * fieldIn, 9.5 * fieldIn, -t * 5.2, 2, Blue[4], Red[4], 2.0, 0.82 * fieldIn);
          drawCleanRing(p, pawX + 8, -1, 20 * fieldIn, 6 * fieldIn, 2.0, Red[4], 0.55 * fieldIn);
          safeGlow(p, fieldCx, -8, 48, Blue[3], 0.34 * fieldIn);
          safeGlow(p, fieldCx, -8, 44, Red[3], 0.30 * fieldIn);

          // 2) Short crackling red/blue magnetic sparks dancing over the upright dorsal scales (NO nose wires!)
          const tick = Math.floor(t * 16);
          if (fieldIn > 0.4) {
            for (let k = 0; k < 3; k++) {
              const sx0 = X_ATK - 12 + k * 9;
              const sy0 = -24 - (k === 1 ? 4 : 0);
              const sx1 = sx0 + (rand(k, tick, 31) - 0.5) * 10;
              const sy1 = sy0 - 4 - rand(k, tick, 47) * 8;
              drawCleanSparkArc(p, sx0, sy0, sx1, sy1, 2.2, tick + k * 7, k % 2 ? Red[4] : Blue[4], 0.85 * fieldIn);
            }
          }

          // 3) Sweeping Inward Magnetic Suction Crescents (contracting LEFT toward the pangolin across the field, NOT cables from snout!)
          for (let w = 0; w < 3; w++) {
            const ph = (t * 2.1 + w / 3) % 1;
            const waveX = lerp(targetX + 34, pawX + 18, ph);
            const waveR = lerp(40, 16, ph);
            const waveA = Math.sin(ph * Math.PI) * 0.78 * fieldIn;
            const isRedW = (w + Math.floor(t * 2)) % 2 === 0;
            drawMagneticCrescent(
              p,
              waveX,
              -18,
              waveR,
              0.74,
              WHITE,
              isRedW ? Red[4] : Blue[4],
              2.6,
              waveA,
              Math.PI, // concave leftward -> sweeping inward into the magnetic core!
              0.70,
              1,
            );
          }

          // 4) Trapped Target & Dense Swirling Iron-Filing Control Prison!
          if (t >= T_SKILL_PULL0 - 0.1) {
            const tgtIn = smooth(T_SKILL_PULL0 - 0.1, T_SKILL_PULL0 + 0.12, t);
            const bindK = smooth(0.30, 0.96, pullU);
            const lockR = lerp(17.5, 11.0, bindK);
            drawPoleFieldRing(p, targetX, targetY, lockR, lockR * 0.92, t * 7.5, 2, Red[4], Blue[4], 2.2, 0.94 * tgtIn);
            drawPoleFieldRing(p, targetX, targetY, lockR * 0.68, lockR * 0.68, -t * 9.5, 2, Blue[4], Red[4], 1.8, 0.90 * tgtIn);
            p.circle(cxCl(targetX), cyCl(targetY), 5.6, Iron[1]);
            p.circle(cxCl(targetX), cyCl(targetY), 3.8, Iron[5]);
            safeGlow(p, targetX, targetY, 24, Blue[3], 0.48 * tgtIn);
            safeGlow(p, targetX, targetY, 22, Red[3], 0.40 * tgtIn);

            // Short crackling lock arcs gripping target
            drawCleanSparkArc(p, targetX - lockR, targetY - 2, targetX + lockR, targetY + 2, 3.0, tick + 19, Blue[4], 0.72 * bindK * tgtIn);

            for (const tf of trapFilings) {
              const a = tf.a0 + t * tf.spd;
              const rCur = lerp(tf.r * 1.9, tf.r * 0.72, bindK);
              const px = cxCl(targetX + Math.cos(a) * rCur);
              const py = cyCl(Math.min(-1, targetY + Math.sin(a) * rCur * 0.78 + tf.yOff * (1 - bindK * 0.6)));
              p.blend(px, py, Iron[5], tgtIn * 0.96);
              p.blend(cxCl(px + 1), py, Iron[3], tgtIn * 0.78);
            }
          }
        } else {
          // 5B: Sudden Polarity Reversal Magnetic Explosion -> Floor-Bounded Concentric Shock Dome + Forward Push Crescents + Ground Storm Ripples!
          const bu = seg(t, T_SKILL_BLAST, T_SKILL_END);
          const blastFade = 1 - smooth(0.55, 1.0, bu);
          const blastOriginX = pawX + 50;
          const blastOriginY = -19;
          const flyU = ease.outCubic(clamp(bu * 1.18));
          const blastX = lerp(56, 232, flyU);
          const blastY = -19 - Math.sin(clamp(bu * 1.15, 0, 1) * Math.PI) * 14;

          if (blastFade > 0.04) {
            // 1) Initial polarity-reversal core flash + clean floor-bounded shock dome rings (clip at floor y <= 1!)
            const flashPop = Math.exp(-bu / 0.14);
            if (flashPop > 0.03) {
              safeGlow(p, blastOriginX, blastOriginY, 44, WHITE, 0.85 * flashPop);
              drawCleanRing(p, blastOriginX, blastOriginY, lerp(6, 34, bu * 3), lerp(6, 30, bu * 3), 3.4, WHITE, flashPop, 1);
            }

            const sphereR = lerp(12, 54, ease.outCubic(bu));
            drawCleanRing(p, blastOriginX, blastOriginY, sphereR, sphereR * 0.68, 2.8, Blue[4], blastFade * 0.82, 1);
            drawCleanRing(p, blastOriginX, blastOriginY, sphereR * 0.72, sphereR * 0.50, 2.2, Red[4], blastFade * 0.76, 1);

            // 2) Twin thick forward magnetic shockwave crescents catapulting target & scrap outward (above floor!)
            const waveR = lerp(18, 134, ease.outCubic(bu));
            drawMagneticCrescent(p, blastOriginX - 6, blastOriginY, waveR, 0.82, WHITE, Blue[4], 4.6, blastFade * 0.92, 0, 0.65, 1);
            drawMagneticCrescent(p, blastOriginX - 6, blastOriginY, waveR * 0.72, 0.74, WHITE, Red[4], 3.4, blastFade * 0.86, 0, 0.60, 1);
            safeGlow(p, blastX, blastY, 38, Blue[3], 0.62 * blastFade);
            safeGlow(p, blastX, blastY, 38, Red[3], 0.54 * blastFade);

            // 3) Ground magnetic storm arcs dancing over the floor ripple rings
            const bTick = Math.floor(t * 18);
            if (bu < 0.72) {
              const arcSpan = lerp(22, 86, ease.outQuad(bu));
              drawCleanSparkArc(p, blastOriginX - arcSpan * 0.4, -2, blastOriginX + arcSpan * 0.6, -2, 4.5, bTick + 5, Blue[4], blastFade * 0.90);
              drawCleanSparkArc(p, blastOriginX - 14, -4, blastOriginX + arcSpan * 0.85, -3, 4.0, bTick + 17, Red[4], blastFade * 0.85);
            }

            // 4) Flung wrapped target + trailing red/blue magnet afterimages & blasting iron filings!
            if (blastX < X1 - 6) {
              drawPoleFieldRing(p, cxCl(blastX), cyCl(blastY), 10.5, 10.5, t * 14, 2, Blue[4], Red[4], 2.0, blastFade * 0.88);
              p.circle(cxCl(blastX), cyCl(blastY), 5.6, Iron[1]);
              p.circle(cxCl(blastX), cyCl(blastY), 3.8, WHITE);
              // Short trailing speed afterimage
              p.blend(cxCl(blastX - 8), cyCl(blastY + 1), Blue[4], blastFade * 0.55);
              p.blend(cxCl(blastX - 14), cyCl(blastY + 2), Red[4], blastFade * 0.38);
              for (const tf of trapFilings) {
                const radFly = lerp(8, 50, ease.outCubic(bu));
                const fx = cxCl(blastX + Math.cos(tf.outA) * radFly);
                const fy = cyCl(Math.min(-1, blastY + Math.sin(tf.outA) * radFly * 0.78));
                p.blend(fx, fy, Iron[5], blastFade);
              }
            }
          }
        }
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
