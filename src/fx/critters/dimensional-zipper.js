// Dimensional Zipper Monster ("critters/dimensional-zipper" — 次元拉链小怪物):
// 1. Idle (0.00..2.35s): A colossal shimmering burnished-brass zipper floats mid-air half-unzipped; inside its
//    purple-black void rift, a dense crowd of neon-green little eyes dart, squint, and blink while peeking around.
// 2. Eco Quirk (2.35..5.20s): A fluorescent purple little void hand reaches out, grabs the brass pull-tab, and
//    violently yanks the zipper all the way shut — accidentally pinching its own fingers in the top teeth! The
//    closed zipper shudders and convulses wildly in pain before hurriedly cracking open a narrow slit to pull free.
// 3. Move (5.20..7.45s): Pivots horizontal and swims across the arena in continuous sinusoidal waves — slider head
//    ripping air open into spatial rifts in front while rear brass teeth automatically snap shut behind it, leaving
//    a glowing golden dashed stitch-seam afterimage trail along the ground.
// 4. Attack (7.45..10.05s): Rips all the way down to tear space into a colossal gaping abyssal maw; both rows of
//    brass teeth erupt into giant curved metallic fangs in a 360-degree ring, champing in 4 ferocious volleys with
//    blazing golden cold-gleam slash arcs ("金色寒光破空线") and shattering surrounding space into tumbling faceted
//    dimensional glass shards ("切割命中的空间碎裂结果特效").
// 5. KO (10.05..12.00s): Zipper teeth jam crookedly and pop off in a shower of bouncing golden metal teeth; losing
//    support, the void rift wrinkles, puckers, and sutures inward like cloth before snapping together with the
//    slider into a razor-sharp horizontal white paradox line that shrinks to a pinpoint and vanishes cleanly.
// Builds on ../moves/spatial-zipper-blink.js, ../shadow/grasping-hands.js, ../transitions/shatter-wipe.js,
// ../transitions/crt-off.js, and ../melee/_lib.js (adapted from Sprite Fusion's open-source pixel-art VFX,
// MIT License, Copyright (c) 2026 Hugo Duprez).
import {
  Particles,
  Lights,
  P,
  Rng,
  fit,
  flare,
  sparkle,
  bolt,
  clamp,
  smooth,
  seg,
  ease,
  lerp,
  mix,
  noise,
  rand,
  TAU,
  WHITE,
} from "../../core/index.js";
import { shadow, bounce } from "./_lib.js";
import { swing, slash } from "../melee/_lib.js";
import { spikes, star, brokenRing, makeCracks, drawCracks } from "../impacts/_lib.js";
import { unlight } from "../shadow/_lib.js";
import { bayer } from "../arcane/_lib.js";

export const meta = {
  name: "Dimensional zipper",
  desc: "A floating brass zipper with green void eyes pinches its purple hand, wave-swims leaving gold dashes, unleashes 360-deg fangs & space shatter, jams, and snaps to a white line.",
  tags: ["critter", "monster", "zipper", "void", "portal", "rift", "fangs", "shatter", "paradox", "one-shot"],
  size: [364, 192],
  origin: [132, 146],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 8-step Shimmering Burnished Brass & Cold-Gleam Gold ramp
    palette: ["#221306", "#4d2e10", "#86541d", "#c4842c", "#f2ba49", "#ffe684", "#fff8d2", "#ffffff"],
    // 7-step Purple-Black Paradox Void & Rift Plasma ramp
    void: ["#05010d", "#130529", "#2a0d54", "#4d1b91", "#7e38dc", "#b978ff", "#ebd4ff"],
    // 5-step Neon Emerald-Chartreuse Peeking Void Eyes ramp
    eyes: ["#031f0c", "#0a5724", "#18b848", "#5eff7a", "#e0ffe8"],
    // 6-step Fluorescent Violet-Magenta Little Void Hand ramp
    hand: ["#1c0538", "#3e0f75", "#7622cf", "#b44fff", "#e59eff", "#fdf0ff"],
    // 6-step Dimensional Space-Glass Shatter Shard ramp
    shard: ["#0b0c29", "#1e2761", "#3f63bd", "#78b8ff", "#d2f4ff", "#ffffff"],
    seed: 31,
  },
};

// Safe local bounds inside [364, 192] with origin [132, 146] -> x in [-132..231], y in [-146..45]
const X_MIN = -124, X_MAX = 223, Y_MIN = -138, Y_MAX = 38;

// Stage timing constants (12.00s, 360 frames — every stage sustains & loops!)
const T_QUIRK = 2.35;
const T_GRAB = 2.78;
const T_PINCH = 3.16;         // Purple hand yanks slider all the way shut & pinches its own fingers!
const T_SHUDDER_END = 4.24;   // Over 1.08s of frantic pinched convulsion!
const T_CRACK_OPEN = 4.50;    // Hurriedly cracks open a narrow slit & pulls sore hand back inside
const T_MOVE = 5.20;
const T_SWIM0 = 5.46;         // Full horizontal wave-swimming starts
const T_SWIM1 = 7.20;         // Arrives at X_ATK after 3.5+ full spatial wave cycles
const T_ATK = 7.45;
const T_RIP_BOT = 7.74;       // Slider slams all the way to the bottom
const T_MAW_OPEN = 7.94;      // Spatial slit rips open into Colossal Circular Abyssal Maw + Giant Fangs
const CHOMP_TIMES = [8.08, 8.48, 8.88, 9.28]; // 4 sustained 360-degree fang chomp & space-shatter volleys!
const T_ATK_RETRACT = 9.68;
const T_KO = 10.05;
const T_JAM = 10.14;          // Zipper teeth jam crookedly midway
const T_POP_END = 10.56;      // 38 golden teeth burst loose & clatter across ground
const T_SNAP_LINE = 11.38;    // Fabric-sutured rift + slider SNAP into a crisp horizontal white line!
const T_LINE_GONE = 11.88;    // White line shrinks to a pinpoint & vanishes cleanly before 12.00s
const T_END = meta.duration;

// Spatial anchors
const X_IDLE = -62;
const X_ATK = 34;
const Y_ZIP_TOP = -108;
const Y_ZIP_BOT = -12;
const Y_MAW = -55;

// Crisp 1-visit-per-pixel luminous Bresenham line with optional tapered cold-gleam core
function drawColdGleamLine(p, x0, y0, x1, y1, colCore, colEdge, alpha = 1, thickCenter = false) {
  if (alpha <= 0.02) return;
  let sx = Math.round(x0), sy = Math.round(y0);
  const ex = Math.round(x1), ey = Math.round(y1);
  const dx = Math.abs(ex - sx), dy = -Math.abs(ey - sy);
  const stepx = sx < ex ? 1 : -1, stepy = sy < ey ? 1 : -1;
  const n = Math.max(dx, -dy) || 1;
  const nx = -dy >= dx ? 1 : 0, ny = dx > -dy ? 1 : 0;
  let err = dx + dy, i = 0;

  for (;;) {
    if (sx >= X_MIN && sx <= X_MAX && sy >= Y_MIN && sy <= Y_MAX) {
      const u = i / n;
      const arch = Math.sin(u * Math.PI);
      const c = arch > 0.36 ? colCore : colEdge;
      if (alpha * (0.45 + 0.55 * arch) > 0.35) {
        p.px(sx, sy, c);
        if (thickCenter && arch > 0.58 && alpha > 0.65) {
          if (sx + nx <= X_MAX && sy + ny <= Y_MAX) p.dot(sx + nx, sy + ny, colEdge, alpha * 0.72);
          if (sx - nx >= X_MIN && sy - ny >= Y_MIN) p.dot(sx - nx, sy - ny, colEdge, alpha * 0.72);
        }
      }
      p.light(sx, sy, c, alpha * (0.35 + 0.65 * arch));
    }
    if (sx === ex && sy === ey) break;
    i++;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; sx += stepx; }
    if (e2 <= dx) { err += dx; sy += stepy; }
  }
}

// Draw a single glowing neon-green peeking void eye clipped cleanly inside cavity bounds
function drawVoidEye(p, ex, ey, rx, ry, lookX, lookY, blink, slitPupil, E, V, clipTest) {
  if (rx < 1.1 || ry < 0.8 || blink >= 0.96) return;
  const effRy = Math.max(0.75, ry * (1 - blink * 0.92));
  const x0 = Math.max(X_MIN, Math.floor(ex - rx - 1.5));
  const x1 = Math.min(X_MAX, Math.ceil(ex + rx + 1.5));
  const y0 = Math.max(Y_MIN, Math.floor(ey - effRy - 1.5));
  const y1 = Math.min(Y_MAX, Math.ceil(ey + effRy + 1.5));

  // Neon-green eerie bioluminescent eye glow inside the dark void!
  p.glow(ex, ey, Math.max(4, rx * 2.4), E[2], 0.24 * (1 - blink * 0.7));

  const pupX = ex + clamp(lookX, -1, 1) * Math.max(0.5, rx * 0.44);
  const pupY = ey + clamp(lookY, -1, 1) * Math.max(0.3, effRy * 0.36);

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      if (clipTest && !clipTest(px, py)) continue;
      const dx = (px - ex) / (rx + 0.35);
      const dy = (py - ey) / (effRy + 0.35);
      // Pointed almond eye contour
      const pinch = 1 + 0.28 * dx * dx;
      const d = dx * dx + (dy * pinch) * (dy * pinch);
      if (d > 1.25) continue;

      if (d > 0.84) {
        p.px(px, py, E[0]); // Dark emerald-void eyelid rim
        continue;
      }

      // Pupil test (vertical cat-slit during frenzy/attack, round-oval when peeking)
      const pdx = px - pupX, pdy = py - pupY;
      const inPupil = slitPupil
        ? Math.abs(pdx) < 0.78 && Math.abs(pdy) < effRy * 0.76
        : (pdx * pdx) / Math.max(0.7, (rx * 0.36) ** 2) + (pdy * pdy) / Math.max(0.6, (effRy * 0.52) ** 2) < 1.0;

      if (inPupil) {
        p.px(px, py, pdx <= -0.15 && pdy <= -0.15 ? E[4] : V[0]);
      } else {
        const isHot = dy < -0.15 || d < 0.38;
        p.px(px, py, isHot ? E[3] : E[2]);
        p.light(px, py, E[3], 0.16);
      }
    }
  }
  // Crisp 1px catchlight spark on larger eyes
  if (rx >= 2.6 && blink < 0.45) {
    const cx = Math.round(pupX - 0.6), cy = Math.round(pupY - 0.6);
    if (!clipTest || clipTest(cx, cy)) p.px(cx, cy, E[4]);
  }
}

// Draw oriented giant burnished-brass zipper slider + swinging keyhole pull-tab along tangent (tx, ty)
// Slider nose points along (+tx, +ty) (downward in Idle, rightward in Move!); open Y-throat faces (-tx, -ty).
function drawOrientedBrassSlider(p, cx, cy, tx, ty, pullAngWorld, scale, shimmer, flashWhite, B) {
  if (scale <= 0.05) return;
  const nx = -ty, ny = tx;
  const hHalf = 7.8 * scale;
  const wTop = 7.4 * scale;
  const wBot = 4.6 * scale;
  const bound = Math.ceil(Math.max(hHalf, wTop) + 3);

  p.glow(cx, cy, 13 * scale, B[5], 0.24 * scale);

  for (let dy = -bound; dy <= bound; dy++) {
    const py = Math.round(cy + dy);
    if (py < Y_MIN || py > Y_MAX) continue;
    for (let dx = -bound; dx <= bound; dx++) {
      const px = Math.round(cx + dx);
      if (px < X_MIN || px > X_MAX) continue;

      const s = dx * tx + dy * ty; // -hHalf (Y-throat) .. +hHalf (nose)
      const w = dx * nx + dy * ny; // across slider width
      if (Math.abs(s) > hHalf) continue;

      const v = (s + hHalf) / (2 * hHalf); // 0 at Y-throat -> 1 at nose
      const rowHW = v < 0.36
        ? lerp(wTop * 0.85, wTop, v / 0.36)
        : lerp(wTop, wBot, (v - 0.36) / 0.64);
      const aw = Math.abs(w);
      if (aw > rowHW) continue;

      // Y-channel throat notch where the two brass tracks feed in
      if (v < 0.27 && aw < 2.2 * scale) continue;

      const isOuter = aw > rowHW - 1.12 || Math.abs(s) > hHalf - 1.05;
      const isThroatRim = v < 0.32 && aw < 3.2 * scale;
      const isSpine = aw <= 1.25 * scale && v >= 0.28 && v <= 0.86;
      const isLightSide = (dx < 0 && dy <= 1) || w < -rowHW * 0.35;
      const gleam = Math.sin(v * 7 - shimmer * 6.5) > 0.68;

      let col;
      if (flashWhite) {
        col = isOuter ? B[4] : WHITE;
      } else if (isOuter || isThroatRim) {
        col = B[0];
      } else if (isSpine) {
        col = v < 0.62 || gleam ? WHITE : B[6];
      } else if (aw > rowHW - 2.15) {
        col = isLightSide ? (gleam ? B[6] : B[5]) : B[1];
      } else {
        col = isLightSide ? (gleam ? B[5] : B[4]) : B[2];
      }
      p.px(px, py, col);
    }
  }

  // Raised central hinge lug
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const px = Math.round(cx + dx), py = Math.round(cy + dy);
      if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
      const isRim = Math.abs(dx) === 2 || Math.abs(dy) === 2;
      p.px(px, py, isRim ? B[0] : (dx <= 0 && dy <= 0) ? WHITE : B[4]);
    }
  }

  // Articulated rectangular keyhole pull-tab swinging at `pullAngWorld`
  const tabLen = 14.5 * scale;
  const tabHW = 4.8 * scale;
  const ca = Math.cos(pullAngWorld), sa = Math.sin(pullAngWorld);
  const pnx = -sa, pny = ca;
  const hx = cx + tx * 1.2, hy = cy + ty * 1.2;
  const tBound = Math.ceil(tabLen + tabHW + 2);

  for (let dy = -tBound; dy <= tBound; dy++) {
    const py = Math.round(hy + dy);
    if (py < Y_MIN || py > Y_MAX) continue;
    for (let dx = -tBound; dx <= tBound; dx++) {
      const px = Math.round(hx + dx);
      if (px < X_MIN || px > X_MAX) continue;

      const d = dx * ca + dy * sa;
      const w = dx * pnx + dy * pny;
      const aw = Math.abs(w);
      if (d < 1.0 || d > tabLen) continue;

      const u = d / tabLen;
      const curHW = u < 0.24
        ? lerp(2.2 * scale, tabHW, u / 0.24)
        : u > 0.86
          ? lerp(tabHW, 3.0 * scale, (u - 0.86) / 0.14)
          : tabHW;
      if (aw > curHW) continue;

      const inHoleU = u > 0.42 && u < 0.78;
      const inHoleW = aw < 1.85 * scale;
      if (inHoleU && inHoleW) continue;

      const isHoleRim = (u > 0.35 && u < 0.85) && (aw < 2.75 * scale) && (inHoleU || inHoleW);
      const isOuter = aw > curHW - 1.1 || u > 0.90 || u < 0.08;

      let col;
      if (flashWhite) {
        col = isOuter ? B[4] : WHITE;
      } else if (isOuter || isHoleRim) {
        col = B[0];
      } else if (w < -0.35 || dy < -2) {
        col = u < 0.46 ? B[6] : B[5];
      } else {
        col = w > 1.1 ? B[2] : B[3];
      }
      p.px(px, py, col);
    }
  }
  return {
    tabTipX: hx + ca * (tabLen * 0.68),
    tabTipY: hy + sa * (tabLen * 0.68),
  };
}

// Draw the fluorescent purple little void arm & 5-fingered hand (Stage 2 Eco Quirk!)
function drawFluorescentPurpleHand(p, rootX, rootY, targetX, targetY, grip, pinched, painPulse, H) {
  const dx = targetX - rootX, dy = targetY - rootY;
  const dist = Math.hypot(dx, dy) || 1;
  const baseAng = Math.atan2(dy, dx);
  const nx = -Math.sin(baseAng), ny = Math.cos(baseAng);
  const bow = Math.min(9, dist * 0.32 + 3.0);

  // Soft fluorescent violet glow around arm & hand
  p.glow((rootX + targetX) * 0.5 + nx * bow * 0.4, (rootY + targetY) * 0.5 + ny * bow * 0.4, 15, H[3], 0.32 + painPulse * 0.25);
  p.glow(targetX, targetY, 12, painPulse > 0.3 ? H[5] : H[3], 0.38 + painPulse * 0.35);

  // Curved quadratic Bezier little void arm from inside the rift out to the pull-tab / pinch throat
  const mx = (rootX + targetX) * 0.5 + nx * bow;
  const my = (rootY + targetY) * 0.5 + ny * bow;
  const steps = Math.max(10, Math.ceil(dist * 2.2));
  let prevX = rootX, prevY = rootY;

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const iu = 1 - u;
    const ax = iu * iu * rootX + 2 * iu * u * mx + u * u * targetX;
    const ay = iu * iu * rootY + 2 * iu * u * my + u * u * targetY;
    const tx = ax - prevX, ty = ay - prevY;
    const tl = Math.hypot(tx, ty) || 1;
    const enx = -ty / tl, eny = tx / tl;
    const armW = lerp(3.1, 2.3, u);

    for (let v = -armW; v <= armW; v += 0.5) {
      const px = Math.round(ax + enx * v), py = Math.round(ay + eny * v);
      if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
      const av = Math.abs(v) / armW;
      let col;
      if (av > 0.74) {
        col = v < 0 ? H[4] : H[0]; // Bright fluorescent top/outer rim + deep dark-violet shadow rim!
      } else {
        col = v < -0.2 ? H[3] : v > 0.35 ? H[1] : H[2];
      }
      p.px(px, py, col);
    }
    prevX = ax;
    prevY = ay;
  }

  // Little rounded palm at (targetX, targetY)
  const handAng = Math.atan2(targetY - my, targetX - mx);
  const hdx = Math.cos(handAng), hdy = Math.sin(handAng);
  const hnx = -hdy, hny = hdx;
  const palmR = pinched ? 3.5 : 3.2;

  for (let py = Math.floor(targetY - 5); py <= Math.ceil(targetY + 5); py++) {
    for (let px = Math.floor(targetX - 5); px <= Math.ceil(targetX + 5); px++) {
      if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
      const a = ((px - targetX) * hdx + (py - targetY) * hdy) / palmR;
      const b = ((px - targetX) * hnx + (py - targetY) * hny) / (palmR * 0.92);
      const d = a * a + b * b;
      if (d > 1.2) continue;
      if (d > 0.80) {
        p.px(px, py, b < 0 ? H[4] : H[0]);
      } else {
        p.px(px, py, painPulse > 0.55 ? H[4] : b < -0.15 ? H[3] : H[2]);
      }
    }
  }

  // 4 little fluorescent fingers + opposable thumb!
  const drawFinger = (bx, by, ang0, len1, len2, curlAmt, swollen) => {
    const jx = bx + Math.cos(ang0) * len1;
    const jy = by + Math.sin(ang0) * len1;
    const ang1 = ang0 + curlAmt;
    const tx = jx + Math.cos(ang1) * len2;
    const ty = jy + Math.sin(ang1) * len2;

    p.line(bx, by, jx, jy, H[0]);
    p.line(bx - hny * 0.7, by + hnx * 0.7, jx - hny * 0.7, jy + hnx * 0.7, painPulse > 0.45 ? H[5] : H[4]);
    p.line(jx, jy, tx, ty, H[1]);
    p.line(jx - hny * 0.6, jy + hnx * 0.6, tx - hny * 0.6, ty + hnx * 0.6, painPulse > 0.35 ? WHITE : H[4]);

    // Swollen glowing pinched fingertip or bright fluorescent claw tip!
    if (swollen) {
      p.circle(tx, ty, 1.85, painPulse > 0.4 ? WHITE : H[4]);
      p.px(Math.round(tx - 1), Math.round(ty - 1), WHITE);
    } else {
      p.px(Math.round(tx), Math.round(ty), WHITE);
      p.px(Math.round(tx - hdx * 0.7), Math.round(ty - hdy * 0.7), H[5]);
    }
  };

  const spread = pinched ? 0.95 : 1 - 0.62 * clamp(grip, 0, 1);
  const curl = pinched ? -0.25 : grip * 1.35;
  [-2.1, -0.7, 0.7, 2.1].forEach((off, idx) => {
    const bx = targetX + hdx * 2.1 + hnx * off * 0.95;
    const by = targetY + hdy * 2.1 + hny * off * 0.95;
    const l = idx === 0 || idx === 3 ? 2.7 : 3.4;
    const a0 = handAng + off * 0.22 * spread;
    drawFinger(bx, by, a0 + curl * 0.45, l, l * 0.85, curl * 0.95, pinched);
  });
  // Thumb
  drawFinger(
    targetX - hnx * 2.3,
    targetY - hny * 2.3,
    handAng - (0.85 - 0.55 * grip),
    2.5,
    2.1,
    0.75 * grip,
    pinched,
  );
}

// Draw a colossal curved burnished-brass metallic fang for Stage 4's 360-degree abyssal maw!
function drawColossalBrassFang(p, baseX, baseY, angRad, len, baseHW, curveSign, hotFlash, B, V) {
  if (len < 1.5 || baseHW < 0.6) return;
  const steps = Math.max(8, Math.ceil(len * 1.9));
  let x = baseX, y = baseY, curAng = angRad;
  const totalBend = curveSign * 0.62;
  const ds = len / steps;

  // Dark metallic socket collar at base of fang on the abyssal rim
  p.circle(baseX, baseY, baseHW * 0.88, B[0]);
  p.circle(baseX - 0.6, baseY - 0.6, baseHW * 0.52, B[3]);

  for (let i = 0; i <= steps; i++) {
    const u = i / steps; // 0 at root -> 1 at razor tip
    const hw = baseHW * Math.pow(1 - u, 0.78) * (1 + 0.16 * Math.sin(u * Math.PI));
    const nx = -Math.sin(curAng), ny = Math.cos(curAng);

    for (let o = -hw - 0.6; o <= hw + 0.6; o += 0.5) {
      const px = Math.round(x + nx * o), py = Math.round(y + ny * o);
      if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
      const ao = Math.abs(o);
      if (ao > hw + 0.45) continue;

      const side = o * curveSign; // > 0 = outer convex cutting edge; < 0 = inner concave blood-groove edge
      let col;
      if (hotFlash > 0.65) {
        col = ao > hw - 0.55 ? B[5] : WHITE;
      } else if (ao > hw - 0.55) {
        // Outer convex edge gets blazing white-gold razor gleam; inner edge gets dark bronze outline!
        col = side > 0 ? (u > 0.25 ? WHITE : B[6]) : B[0];
      } else if (u < 0.14) {
        col = mix(V[3], B[2], u / 0.14); // Abyssal void-infused metallic fang root
      } else if (side > hw * 0.22) {
        col = u > 0.55 ? B[6] : B[5];    // Specular cold-gleam bevel along cutting blade
      } else if (Math.abs(o) < hw * 0.22) {
        col = B[4];                      // Central burnished-brass ridge
      } else {
        col = side < -hw * 0.35 ? B[1] : B[3]; // Deep bronze fuller groove
      }
      p.px(px, py, col);
      if (u > 0.55 && side > 0) p.light(px, py, B[5], 0.22 + hotFlash * 0.3);
    }

    curAng += (totalBend / steps) * (0.65 + 0.7 * u);
    x += Math.cos(curAng) * ds;
    y += Math.sin(curAng) * ds;
  }

  // Razor-sharp 1px white fang needle tip
  const tx = Math.round(x), ty = Math.round(y);
  if (tx >= X_MIN && tx <= X_MAX && ty >= Y_MIN && ty <= Y_MAX) {
    p.px(tx, ty, WHITE);
    p.light(tx, ty, B[6], 0.55);
  }
  return { tipX: x, tipY: y, tipAng: curAng };
}

// Draw a tumbling 3D-foreshortened polygonal dimensional space-glass shard ("切割命中的空间碎裂结果特效")
function drawSpaceShard(p, cx, cy, verts, rotZ, flip3D, scale, flash, alpha, SH, V) {
  if (scale <= 0.08 || alpha <= 0.04) return;
  const cz = Math.cos(rotZ), sz = Math.sin(rotZ);
  const cosFlip = Math.max(0.28, Math.abs(Math.cos(flip3D)));
  const pts = verts.map(([vx, vy]) => {
    const rx = (vx * cz - vy * sz) * scale;
    const ry = (vx * sz + vy * cz) * scale * cosFlip;
    return [cx + rx, cy + ry];
  });

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [qx, qy] of pts) {
    if (qx < x0) x0 = qx;
    if (qx > x1) x1 = qx;
    if (qy < y0) y0 = qy;
    if (qy > y1) y1 = qy;
  }
  const ix0 = Math.max(X_MIN, Math.floor(x0 - 1));
  const ix1 = Math.min(X_MAX, Math.ceil(x1 + 1));
  const iy0 = Math.max(Y_MIN, Math.floor(y0 - 1));
  const iy1 = Math.min(Y_MAX, Math.ceil(y1 + 1));

  const n = pts.length;
  const edgeInfoAt = (px, py) => {
    let minEdge = 99;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % n];
      const edx = bx - ax, edy = by - ay;
      const elen = Math.hypot(edx, edy) || 1;
      const cross = ((px - ax) * edy - (py - ay) * edx) / elen;
      if (cross > 0.35) return -1;
      const distIn = -cross;
      if (distIn < minEdge) minEdge = distIn;
    }
    return minEdge;
  };

  // Strip surrounding golden glow from the shard's mirror interior so shattered space fragments read razor-crisp!
  if (alpha > 0.45 && flash < 0.5) {
    unlight(p, ix0, iy0, ix1, iy1, (x, y) => edgeInfoAt(x, y) > 1.0, 0.15);
  }

  for (let py = iy0; py <= iy1; py++) {
    for (let px = ix0; px <= ix1; px++) {
      const minEdge = edgeInfoAt(px, py);
      if (minEdge < 0) continue;
      if (alpha < 0.92 && bayer(px, py) > alpha) continue;

      let col;
      if (flash > 0.58) {
        col = minEdge < 1.25 ? WHITE : SH[4];
      } else if (minEdge < 1.15) {
        // Faceted blazing cyan-white / violet space-fracture rim!
        col = (px + py < cx + cy) ? WHITE : SH[4];
      } else {
        // Deep cosmic dimensional mirror interior with crisp refraction streak!
        const diag = (px - cx) * 0.72 + (py - cy) * 0.68;
        if (Math.abs(diag - 0.6) < 1.05) col = SH[4];
        else if (Math.abs(diag + 1.6) < 0.85) col = V[5];
        else col = diag < 0 ? mix(SH[1], V[2], 0.45) : SH[0];
      }
      p.px(px, py, col);
      if (minEdge < 1.15) p.light(px, py, SH[3], 0.32 * alpha);
    }
  }
}

// Draw a popped, tumbling 3D-shaded golden metallic zipper tooth ("崩飞出无数颗金色金属牙")
function drawLooseBrassTooth(p, x, y, ang, sz, alpha, B) {
  if (alpha <= 0.04) return;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const nx = -sa, ny = ca;
  const hw = 2.65 * sz, hh = 1.95 * sz;
  const r = Math.ceil(hw + hh + 1);

  for (let dy = -r; dy <= r; dy++) {
    const py = Math.round(y + dy);
    if (py < Y_MIN || py > Y_MAX) continue;
    for (let dx = -r; dx <= r; dx++) {
      const px = Math.round(x + dx);
      if (px < X_MIN || px > X_MAX) continue;
      const u = dx * ca + dy * sa;
      const v = dx * nx + dy * ny;
      // Classic zipper-tooth lug silhouette: rounded head on +u, twin grip legs on -u
      if (Math.abs(u) > hw || Math.abs(v) > hh) continue;
      if (u < -hw * 0.32 && Math.abs(v) < hh * 0.34) continue;
      if (alpha < 0.92 && bayer(px, py) > alpha) continue;

      const isRim = Math.abs(u) > hw - 0.9 || Math.abs(v) > hh - 0.85;
      let col;
      if (isRim) col = (dx <= 0 && dy <= 0) ? B[5] : B[0];
      else col = (u > 0.15 && v < 0.25) ? WHITE : (dx <= 0 ? B[5] : B[3]);
      p.px(px, py, col);
    }
  }
  p.light(x, y, B[5], 0.26 * alpha);
}

export function create(o) {
  const B = fit(o.palette, 8);
  const V = fit(o.void, 7);
  const E = fit(o.eyes, 5);
  const H = fit(o.hand, 6);
  const SH = fit(o.shard, 6);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const ps = new Particles({
    rng: R,
    ground: floor,
    sparks: [WHITE, B[6], B[4], B[3]],
    haze: V[4],
  });
  const lights = new Lights();

  // 14 crowded neon-green peeking eyes packed densely inside the purple-black void rift!
  const voidEyes = [
    { u: 0.11, v: -0.28, rx: 2.9, ry: 2.2, ph: 0.2, blinkRate: 1.7, blinkOff: 0.35 },
    { u: 0.15, v: 0.34,  rx: 2.7, ry: 2.0, ph: 1.4, blinkRate: 2.1, blinkOff: 0.80 },
    { u: 0.24, v: -0.04, rx: 3.9, ry: 2.8, ph: 2.5, blinkRate: 1.4, blinkOff: 0.12 },
    { u: 0.30, v: -0.58, rx: 2.6, ry: 1.9, ph: 3.8, blinkRate: 2.3, blinkOff: 0.55 },
    { u: 0.32, v: 0.56,  rx: 2.8, ry: 2.1, ph: 4.9, blinkRate: 1.9, blinkOff: 0.22 },
    { u: 0.40, v: -0.28, rx: 3.5, ry: 2.5, ph: 0.9, blinkRate: 1.6, blinkOff: 0.68 },
    { u: 0.43, v: 0.32,  rx: 3.3, ry: 2.4, ph: 2.1, blinkRate: 2.0, blinkOff: 0.41 },
    { u: 0.51, v: -0.56, rx: 2.5, ry: 1.9, ph: 5.4, blinkRate: 2.5, blinkOff: 0.91 },
    { u: 0.53, v: 0.02,  rx: 3.7, ry: 2.7, ph: 3.1, blinkRate: 1.5, blinkOff: 0.16 },
    { u: 0.58, v: 0.54,  rx: 2.6, ry: 1.9, ph: 4.2, blinkRate: 2.2, blinkOff: 0.62 },
    { u: 0.66, v: -0.32, rx: 3.2, ry: 2.3, ph: 1.7, blinkRate: 1.8, blinkOff: 0.48 },
    { u: 0.69, v: 0.30,  rx: 3.0, ry: 2.2, ph: 5.9, blinkRate: 2.4, blinkOff: 0.75 },
    { u: 0.78, v: -0.18, rx: 2.8, ry: 2.1, ph: 2.8, blinkRate: 1.7, blinkOff: 0.29 },
    { u: 0.82, v: 0.22,  rx: 2.6, ry: 1.9, ph: 4.6, blinkRate: 2.1, blinkOff: 0.64 },
  ];

  // 18 abyssal maw predator eyes arranged in two concentric rings inside Stage 4's giant void mouth!
  const mawEyes = Array.from({ length: 18 }, (_, i) => {
    const inner = i < 7;
    const idx = inner ? i : i - 7;
    const cnt = inner ? 7 : 11;
    const ang = (idx / cnt) * TAU + (inner ? 0.25 : 0.05) + R.range(-0.12, 0.12);
    const rad = inner ? R.range(8, 14) : R.range(19, 27);
    return {
      ang,
      rad,
      rx: inner ? R.range(3.3, 4.2) : R.range(2.7, 3.6),
      ry: inner ? R.range(2.3, 2.9) : R.range(2.0, 2.6),
      ph: R.range(0, TAU),
    };
  });

  // Precomputed spike star sets for pinch flash & chomp impacts
  const pinchSpikes = spikes(R, 8, -Math.PI / 2, { len: [7, 12], w: [1.2, 1.7], fwd: 0.6, back: 0.4, jag: 0.6 });
  const chompSpikeSets = CHOMP_TIMES.map((_, ci) =>
    spikes(R, 10, ci * 0.8, { len: [10, 18], w: [1.3, 2.0], fwd: 0.5, back: 0.5, jag: 0.55 }),
  );
  const ringSegs8 = Array.from({ length: 8 }, (_, i) => ({
    a: (i / 8) * TAU + R.range(-0.1, 0.1),
    gap: R.range(0.32, 0.54),
    dr: R.range(0.06, 0.24),
    w: R.range(0.8, 1.2),
  }));

  // Stage 4: Razor-crisp Golden Cold-Gleam Slash Crescents (`melee/_lib.js` `slash`) — rich gold body + 1px white edge!
  const chompSlashes = CHOMP_TIMES.flatMap((tc, ci) => {
    const dirBase = ci % 2 === 0 ? 1 : -1;
    return [0, 1].map((k) => ({
      ...swing({
        cx: X_ATK,
        cy: Y_MAW,
        R: 48 + k * 12 + (ci % 2) * 3,
        sy: 0.85,
        rot: ci * 0.85 + k * Math.PI,
        a0: k * 2.4 + ci * 1.25,
        dir: k === 0 ? dirBase : -dirBase,
      }),
      span: 2.05,
      W: 4.8 - k * 0.6,
      t0: tc - 0.02 + k * 0.02,
      sweep: 0.10,
      hold: 0.04,
      trail: 0.17,
      ramp: [B[0], B[2], B[3], B[4], B[5], WHITE],
      hot: 0.22,
      lens: true,
    }));
  });

  // Needle-sharp Golden Cold-Gleam Air-Cleaving Lines ("拉链齿咬合时的金色寒光破空线") slicing wide out to R = 98px!
  const chompColdLines = CHOMP_TIMES.flatMap((tc, ci) =>
    Array.from({ length: 10 }, (_, i) => {
      const ang = (i / 10) * TAU + ci * 0.44 + R.range(-0.10, 0.10);
      const rMid = R.range(50, 74);
      const cx = X_ATK + Math.cos(ang) * rMid * 1.12;
      const cy = clamp(Y_MAW + Math.sin(ang) * rMid * 0.72, Y_MIN + 16, -5);
      const cutAng = ang + Math.PI * 0.42 * (i % 2 ? 1 : -1) + R.range(-0.28, 0.28);
      const halfL = R.range(28, 42);
      return {
        t0: tc - 0.02 + R.range(0, 0.05),
        dur: R.range(0.21, 0.31),
        x0: clamp(cx - Math.cos(cutAng) * halfL, X_MIN + 8, X_MAX - 8),
        y0: clamp(cy - Math.sin(cutAng) * halfL * 0.82, Y_MIN + 8, 2),
        x1: clamp(cx + Math.cos(cutAng) * halfL, X_MIN + 8, X_MAX - 8),
        y1: clamp(cy + Math.sin(cutAng) * halfL * 0.82, Y_MIN + 8, 2),
        mx: cx,
        my: cy,
        thick: i % 2 === 0,
      };
    }),
  );

  // Stage 4: Large High-Contrast Dimensional Space-Shatter Mirror Shards & Space Fracture Rifts!
  const spaceShards = CHOMP_TIMES.flatMap((tc, ci) =>
    Array.from({ length: 15 }, (_, i) => {
      const ang = (i / 15) * TAU + ci * 0.46 + R.range(-0.14, 0.14);
      const r0 = R.range(50, 72);
      const x0 = X_ATK + Math.cos(ang) * r0 * 1.08;
      const y0 = clamp(Y_MAW + Math.sin(ang) * r0 * 0.72, Y_MIN + 20, -12);
      const nVerts = R.chance(0.62) ? 4 : 3;
      // Strictly clockwise in screen space (+x right, +y down) so inward cross-product is negative!
      const rads = Array.from({ length: nVerts }, (_, k) => {
        const va = +(k / nVerts) * TAU + R.range(-0.18, 0.18);
        const vr = R.range(6.4, 11.4);
        return [Math.cos(va) * vr, Math.sin(va) * vr];
      });
      const spd = R.range(38, 82);
      return {
        t0: tc + R.range(0.0, 0.05),
        life: R.range(0.46, 0.66),
        x0,
        y0,
        vx: Math.cos(ang) * spd * 1.12,
        vy: Math.sin(ang) * spd * 0.66 - R.range(4, 14),
        rot0: R.range(0, TAU),
        vRot: R.sign() * R.range(2.6, 6.8),
        flip0: R.range(0, 0.8),
        vFlip: R.sign() * R.range(3.8, 8.5),
        verts: rads,
      };
    }),
  );

  // Jagged dark-void + cyan-white Spatial Fracture Cracks cleaved into surrounding reality on each chomp!
  const spatialFaults = CHOMP_TIMES.flatMap((tc, ci) =>
    Array.from({ length: 10 }, (_, i) => {
      const ang = (i / 10) * TAU + ci * 0.35 + R.range(-0.14, 0.14);
      const rStart = R.range(40, 52);
      const pts = [];
      let x = X_ATK + Math.cos(ang) * rStart;
      let y = clamp(Y_MAW + Math.sin(ang) * rStart * 0.8, Y_MIN + 14, -6);
      pts.push([x, y]);
      let curA = ang + R.range(-0.4, 0.4);
      for (let s = 0; s < 4; s++) {
        curA += R.range(-0.62, 0.62);
        const step = R.range(7.5, 13.0);
        x = clamp(x + Math.cos(curA) * step, X_MIN + 10, X_MAX - 10);
        y = clamp(y + Math.sin(curA) * step * 0.82, Y_MIN + 10, 2);
        pts.push([x, y]);
      }
      return { t0: tc - 0.01, dur: 0.34, pts };
    }),
  );

  // Pre-offset floor cracks below X_ATK for Stage 4's spatial cleavage hitting the ground
  const floorCracks = makeCracks(R, 7, { len: [16, 44], dive: 0.68, maxY: 16, forks: 0.55, x0: [1, 8] });
  for (const c of floorCracks) {
    for (const pt of c.pts) pt[0] += X_ATK;
    for (const kid of c.kids) for (const pt of kid) pt[0] += X_ATK;
  }

  // Stage 5 KO: 38 Golden Metallic Zipper Teeth that burst loose when the zipper jams!
  const looseTeeth = Array.from({ length: 38 }, (_, i) => {
    const wave = i % 3;
    const t0 = T_JAM + 0.05 + wave * 0.10 + R.range(0, 0.07);
    const yOrig = lerp(Y_ZIP_TOP + 6, Y_ZIP_BOT - 4, (i + 0.5) / 38);
    const side = i % 2 === 0 ? -1 : 1;
    const vx = side * R.range(36, 138) + R.range(-18, 18);
    const vy = -R.range(48, 168);
    return {
      t0,
      x0: X_ATK + side * R.range(2, 8),
      y0: yOrig,
      vx,
      vy,
      g: R.range(390, 520),
      e: R.range(0.42, 0.62),
      ang0: R.range(0, TAU),
      vAng: side * R.range(8, 20),
      sz: R.range(0.85, 1.22),
      life: R.range(0.95, 1.32),
    };
  });

  // Event triggers for simulated Particles & Lights
  let t = 0;
  let sparkAcc = 0;
  let swimAcc = 0;
  const firedChomps = [false, false, false, false];
  const firedToothWaves = [false, false, false];
  let firedPinch = false;
  let firedRip = false;
  let firedSnap = false;

  return {
    update(dt) {
      t += dt;

      // Stage 1 & 2 subtle floating void motes & brass shimmer glints
      if (t < T_MOVE) {
        sparkAcc += dt * (t >= T_PINCH && t < T_SHUDDER_END ? 28 : 5.5);
        while (sparkAcc >= 1) {
          sparkAcc -= 1;
          if (t >= T_PINCH && t < T_SHUDDER_END) {
            // Pinched purple hand panic sparks + golden rattle sparks!
            const isPurple = R.chance(0.58);
            const a = R.range(-Math.PI * 0.95, -Math.PI * 0.05);
            const sp = R.range(45, 125);
            ps.spawn(
              P.SPARK,
              X_IDLE + R.range(-5, 5),
              Y_ZIP_TOP + 6 + R.range(-3, 4),
              Math.cos(a) * sp,
              Math.sin(a) * sp - 20,
              R.range(0.16, 0.34),
              isPurple ? H[4] : B[5],
              1,
            );
          } else {
            ps.spawn(
              P.MOTE,
              X_IDLE + R.range(-15, 15),
              R.range(Y_ZIP_TOP + 6, Y_ZIP_BOT - 6),
              R.range(-10, 10),
              -R.range(12, 30),
              R.range(0.45, 0.8),
              R.chance(0.5) ? E[3] : B[5],
              R.range(0.6, 1.0),
            );
          }
        }
      }

      if (!firedPinch && t >= T_PINCH) {
        firedPinch = true;
        lights.add(X_IDLE + 4, Y_ZIP_TOP + 6, 26, H[4], 0.45, 0.24);
        lights.add(X_IDLE + 4, Y_ZIP_TOP + 6, 14, WHITE, 0.48, 0.12);
        for (let i = 0; i < 16; i++) {
          const a = R.range(0, TAU), sp = R.range(55, 150);
          ps.spawn(P.SPARK, X_IDLE + 4, Y_ZIP_TOP + 6, Math.cos(a) * sp, Math.sin(a) * sp - 25, R.range(0.18, 0.38), i % 2 ? H[4] : B[6], 1);
        }
      }

      // Stage 3 Move: Front air-tear sparks & Rear tooth-closing golden sparks
      if (t >= T_SWIM0 && t <= T_SWIM1) {
        const uSwim = seg(t, T_SWIM0, T_SWIM1);
        const headX = lerp(X_IDLE + 16, X_ATK + 26, ease.inOutSine(uSwim));
        const tailX = headX - 88;
        swimAcc += dt * 28;
        while (swimAcc >= 1) {
          swimAcc -= 1;
          // Front air-tear spark
          ps.spawn(
            P.SPARK,
            headX + 6,
            -28 + Math.sin(TAU * 1.45 - t * 14.8) * 9.5,
            R.range(28, 92),
            R.range(-48, 48),
            R.range(0.14, 0.28),
            R.chance(0.6) ? B[6] : V[5],
            1,
          );
          // Rear tooth-closing golden glint
          if (R.chance(0.65)) {
            ps.spawn(
              P.STAR,
              tailX + 14,
              -28 + Math.sin(0.2 * TAU * 1.45 - t * 14.8) * 9.5,
              R.range(-24, -4),
              R.range(-16, 16),
              R.range(0.24, 0.44),
              B[5],
              R.range(1.0, 1.7),
            );
          }
        }
      }

      // Stage 4 Attack: Full rip flash + 4 ferocious chomp detonations
      if (!firedRip && t >= T_RIP_BOT - 0.04) {
        firedRip = true;
        lights.add(X_ATK, Y_MAW, 56, B[5], 0.48, 0.28);
        for (let i = 0; i < 24; i++) {
          const a = R.range(0, TAU), sp = R.range(60, 175);
          ps.spawn(P.SPARK, X_ATK, Y_ZIP_BOT, Math.cos(a) * sp, Math.sin(a) * sp - 40, R.range(0.22, 0.48), B[6], 1);
        }
      }

      for (let ci = 0; ci < CHOMP_TIMES.length; ci++) {
        if (!firedChomps[ci] && t >= CHOMP_TIMES[ci]) {
          firedChomps[ci] = true;
          lights.add(X_ATK, Y_MAW, 68, B[4], 0.34, 0.22);
          lights.add(X_ATK, Y_MAW, 38, SH[3], 0.28, 0.16);
          for (let i = 0; i < 22; i++) {
            const a = (i / 22) * TAU + R.range(-0.14, 0.14);
            const sp = R.range(65, 165);
            ps.spawn(
              P.SPARK,
              X_ATK + Math.cos(a) * 38,
              clamp(Y_MAW + Math.sin(a) * 32, Y_MIN + 14, -6),
              Math.cos(a) * sp,
              Math.sin(a) * sp * 0.8 - 18,
              R.range(0.18, 0.42),
              i % 3 === 0 ? SH[4] : B[6],
              1,
            );
          }
          for (let i = 0; i < 6; i++) {
            const a = R.range(0, TAU), sp = R.range(18, 52);
            ps.spawn(P.VAPOUR, X_ATK + Math.cos(a) * 24, Y_MAW + Math.sin(a) * 20, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.35, 0.6), V[3], R.range(3.5, 6));
          }
        }
      }

      // Stage 5 KO: Tooth-jam burst sparks & crisp Snap trigger!
      for (let w = 0; w < 3; w++) {
        const tw = T_JAM + 0.05 + w * 0.10;
        if (!firedToothWaves[w] && t >= tw) {
          firedToothWaves[w] = true;
          lights.add(X_ATK, Y_MAW + (w - 1) * 14, 42, B[5], 0.44, 0.22);
          for (let i = 0; i < 14; i++) {
            const a = R.range(0, TAU), sp = R.range(50, 145);
            ps.spawn(P.SPARK, X_ATK, Y_MAW + R.range(-18, 18), Math.cos(a) * sp, Math.sin(a) * sp - 30, R.range(0.18, 0.40), B[5], 1);
          }
        }
      }

      if (!firedSnap && t >= T_SNAP_LINE) {
        firedSnap = true;
        for (let i = 0; i < 10; i++) {
          const sx = X_ATK + R.range(-38, 38);
          ps.spawn(P.STAR, sx, Y_MAW + 4, R.range(-12, 12), R.range(-8, 8), R.range(0.16, 0.30), WHITE, R.range(0.8, 1.3));
        }
      }

      ps.update(dt);
      lights.update(dt);
    },

    drawBack(p, tt) {
      if (tt >= T_END) return;

      // 1. Ground shadow & Stage 3 Golden Dashed Stitch-Seam Floor Afterimage Trail ("并在地面留下金色虚线残影")
      if (tt < T_SNAP_LINE) {
        let shX = X_IDLE, shRx = 18, shRy = 3.8, shA = 0.48;
        if (tt >= T_MOVE && tt < T_ATK) {
          const uSwim = seg(tt, T_SWIM0 - 0.1, T_SWIM1 + 0.1);
          shX = lerp(X_IDLE, X_ATK, ease.inOutSine(uSwim));
          shRx = 34;
          shRy = 4.4;
        } else if (tt >= T_ATK) {
          shX = X_ATK;
          const mawK = tt < T_ATK_RETRACT ? smooth(T_RIP_BOT, T_MAW_OPEN, tt) : 0;
          shRx = lerp(18, 46, mawK) * (tt >= T_POP_END ? 1 - 0.75 * seg(tt, T_POP_END, T_SNAP_LINE) : 1);
          shRy = lerp(3.8, 6.4, mawK);
        }
        shadow(p, shX, 2, shRx, shRy, V[0], shA);
      }

      // Bold Luminous Golden Dashed Stitch-Seam Floor Afterimage Trail during Stage 3 Move (5.38..7.88s)
      if (tt >= T_SWIM0 - 0.08 && tt < 7.88) {
        const uReach = seg(tt, T_SWIM0 - 0.06, T_SWIM1);
        const maxTrailX = lerp(X_IDLE - 12, X_ATK + 26, ease.inOutSine(uReach));
        const globalFade = 1 - smooth(7.32, 7.86, tt);
        const startX = X_IDLE - 18;
        const dashPeriod = 11; // 7px bold golden dash + 4px crisp gap!

        for (let dx = startX; dx <= maxTrailX; dx += dashPeriod) {
          const ageDist = maxTrailX - dx;
          const localA = clamp(1 - ageDist / 138, 0.30, 1) * globalFade;
          if (localA <= 0.04) continue;
          const shimmer = 0.5 + 0.5 * Math.sin(dx * 0.24 - tt * 13);
          const waveY = Math.round(1.2 + Math.sin(dx * 0.13) * 1.4);
          const colCore = shimmer > 0.45 ? WHITE : B[6];
          const colBody = shimmer > 0.30 ? B[5] : B[4];

          p.glow(dx + 3, waveY, 7, B[4], 0.18 * localA);
          for (let k = 0; k < 7; k++) {
            const px = Math.round(dx + k);
            if (px > maxTrailX) break;
            const isMid = k >= 1 && k <= 5;
            p.dot(px, waveY - 1, B[3], localA * 0.72);
            p.dot(px, waveY, isMid ? colCore : colBody, localA);
            p.dot(px, waveY + 1, colBody, localA * 0.92);
            p.light(px, waveY, B[5], localA * 0.42);
          }
          // Flanking golden zipper-tooth afterimage ticks above & below each dash!
          p.dot(dx + 2, waveY - 3, B[5], localA * 0.78);
          p.dot(dx + 3, waveY - 3, B[4], localA * 0.72);
          p.dot(dx + 4, waveY + 3, B[5], localA * 0.78);
          p.dot(dx + 5, waveY + 3, B[4], localA * 0.72);
        }
      }

      // Stage 4 Attack: Floor cleavage cracks & perspective shock-arcs where the 360-degree fangs graze y = 0!
      if (tt >= CHOMP_TIMES[0] && tt < T_SNAP_LINE) {
        const crackAge = tt - CHOMP_TIMES[0];
        const crackFade = 1 - smooth(T_KO + 0.2, T_SNAP_LINE - 0.1, tt);
        const grow = clamp(crackAge / 0.22);
        const heatPulse = CHOMP_TIMES.reduce((acc, tc) => {
          const dtc = tt - tc;
          return dtc >= 0 && dtc < 0.42 ? Math.max(acc, 1 - dtc / 0.42) : acc;
        }, 0);
        drawCracks(
          p,
          floorCracks,
          (c) => Math.max(0, (grow - c.t0) * c.len * 1.15),
          (d) => clamp(heatPulse * (1 - d / 44)),
          [WHITE, B[5], V[5], V[3]],
          V[0],
          B[3],
          crackFade,
        );

        for (let ci = 0; ci < CHOMP_TIMES.length; ci++) {
          const age = tt - CHOMP_TIMES[ci];
          if (age >= 0 && age < 0.38) {
            const u = age / 0.38;
            brokenRing(
              p,
              X_ATK,
              1,
              14 + 54 * ease.outQuart(u),
              2.4 * (1 - u * 0.65),
              ringSegs8,
              u * 0.85,
              B[6],
              V[4],
              (1 - u) * 0.9,
              0.24,
              14,
            );
          }
        }
      }

      ps.draw(p, "back");
    },

    draw(p, tt) {
      if (tt >= T_END) return;

      // Draw dynamic additive point lights early so `unlight` inside the purple-black void cuts cleanly through them!
      lights.draw(p);

      // =========================================================================
      // STAGE 1 (IDLE: 0..2.35s), STAGE 2 (QUIRK: 2.35..5.20s),
      // STAGE 3 (MOVE: 5.20..7.45s), & STAGE 4 ENTRY RIP (7.45..7.94s)
      // Unified Parametric Shimmering Brass Zipper + Void Eyes Renderer
      // =========================================================================
      const inZipperBodyMode = tt < T_MAW_OPEN;
      if (inZipperBodyMode) {
        const N_SPINE = 44;
        const spine = [];

        // Compute stage posture, slider u-position (0 = top/tail, 1 = bottom/head), and rift opening scale
        let uSlider = 0.60;
        let maxHW = 16.5;
        let pullAngOffset = Math.PI * 0.5;
        let flashSlider = false;
        let isHorizontalMove = false;
        let moveBlend = 0;

        if (tt < T_QUIRK) {
          // STAGE 1 IDLE: 3 smooth floating breath cycles, half-unzipped (uSlider = 0.60), pull-tab swaying gently
          const cyc = (tt / T_QUIRK) * TAU * 3;
          uSlider = 0.60 + Math.sin(cyc) * 0.025;
          maxHW = 19.5 + Math.sin(cyc + 0.7) * 1.2;
          pullAngOffset = Math.sin(cyc - 0.6) * 0.24;
        } else if (tt < T_MOVE) {
          // STAGE 2 ECO QUIRK: Purple hand grabs slider -> yanks UP to uSlider = 0.04 -> pinches & convulses -> cracks narrow slit!
          if (tt < T_GRAB) {
            const u = seg(tt, T_QUIRK, T_GRAB);
            uSlider = 0.60 + smooth(0.65, 1.0, u) * 0.03;
            maxHW = 19.5;
            pullAngOffset = lerp(0, -0.34, smooth(0.4, 1.0, u));
          } else if (tt < T_PINCH) {
            const u = seg(tt, T_GRAB, T_PINCH);
            const eu = ease.inExpo(u);
            uSlider = lerp(0.63, 0.045, eu);
            maxHW = lerp(19.5, 0.0, eu);
            pullAngOffset = lerp(-0.34, -0.78, eu);
            flashSlider = u > 0.78;
          } else if (tt < T_SHUDDER_END) {
            // Completely zipped shut while pinched purple hand convulses wildly for 1.08s!
            uSlider = 0.045 + Math.abs(Math.sin((tt - T_PINCH) * 24)) * 0.016;
            maxHW = 0.0;
            pullAngOffset = Math.sin(tt * 84) * 0.58;
            flashSlider = (tt - T_PINCH) < 0.08;
          } else if (tt < T_CRACK_OPEN) {
            // Hurriedly cracks open a narrow vertical缝 (uSlider = 0.48, maxHW = 6.8) to yank its pinched fingers free!
            const u = seg(tt, T_SHUDDER_END, T_CRACK_OPEN);
            const eu = ease.outBack(u, 1.45);
            uSlider = lerp(0.045, 0.48, eu);
            maxHW = lerp(0.0, 6.8, eu);
            pullAngOffset = lerp(0.35, 0.10, u);
          } else {
            // Cautious narrow-slit peek (4.50..5.20s) — stays a narrow vertical crack until 5.02s!
            const u = seg(tt, T_CRACK_OPEN, T_MOVE);
            const toMove = smooth(0.76, 1.0, u);
            uSlider = lerp(0.48, 0.60, toMove) + Math.sin(tt * 14) * 0.012 * (1 - toMove);
            maxHW = lerp(6.8, 15.0, toMove);
            pullAngOffset = Math.sin(tt * 10) * 0.14;
          }
        } else if (tt < T_ATK) {
          // STAGE 3 MOVE: Smoothly pivots horizontal -> 3.5+ sinusoidal spatial wave-swimming cycles -> whips upright at X_ATK!
          isHorizontalMove = true;
          const inBlend = smooth(T_MOVE, T_SWIM0, tt);
          const outBlend = 1 - smooth(T_SWIM1, T_ATK, tt);
          moveBlend = inBlend * outBlend;
          uSlider = lerp(0.60, 0.94, moveBlend);
          maxHW = lerp(15.0, 14.2, moveBlend);
          pullAngOffset = Math.PI * 0.78 + Math.sin(tt * 16) * 0.24;
        } else {
          // STAGE 4 ENTRY (7.45..7.94s): Vertical at X_ATK; slider slams all the way down (0.18 -> 0.98) & rift balloons wide!
          if (tt < T_RIP_BOT) {
            const u = seg(tt, T_ATK, T_RIP_BOT);
            uSlider = lerp(0.16, 0.98, ease.inCubic(u));
            maxHW = lerp(14.5, 23.0, u);
            flashSlider = u > 0.35;
          } else {
            const u = seg(tt, T_RIP_BOT, T_MAW_OPEN);
            uSlider = 0.98;
            maxHW = lerp(23.0, 38.0, ease.outBack(u, 1.35));
            flashSlider = true;
          }
        }

        // Build the 45 spine sample points `(sx, sy, hw)`
        const shudderAmp = (tt >= T_PINCH && tt < T_SHUDDER_END)
          ? 3.8 * (0.65 + 0.35 * Math.sin((tt - T_PINCH) * 16))
          : (tt >= T_ATK && tt < T_MAW_OPEN ? 1.8 : 0);
        const shudderX = shudderAmp ? Math.sin(tt * 96) * shudderAmp : 0;
        const shudderY = shudderAmp ? Math.cos(tt * 83) * shudderAmp * 0.45 : 0;

        const uSwimProg = seg(tt, T_SWIM0 - 0.10, T_SWIM1 + 0.10);
        const swimHeadX = lerp(X_IDLE + 16, X_ATK + 26, ease.inOutSine(uSwimProg));

        for (let i = 0; i <= N_SPINE; i++) {
          const u = i / N_SPINE; // 0 = top (or rear tail during Move), 1 = bottom (or front slider nose during Move)

          const baseVX = tt >= T_ATK ? X_ATK : (isHorizontalMove && tt > T_SWIM1 ? lerp(swimHeadX - 28, X_ATK, seg(tt, T_SWIM1, T_ATK)) : X_IDLE);
          const floatBob = tt < T_QUIRK
            ? Math.sin((tt / T_QUIRK) * TAU * 3) * 3.4
            : tt < T_MOVE ? Math.sin(tt * 3.2) * 1.6 : 0;
          const sCurve = Math.sin(u * Math.PI * 1.4 - tt * 3.4) * (tt < T_MOVE ? 2.4 : 1.0) * (1 - clamp(shudderAmp / 3));
          const vx = baseVX + sCurve + shudderX * (1 - u * 0.35);
          const vy = lerp(Y_ZIP_TOP, Y_ZIP_BOT, u) + floatBob + shudderY;

          // 88px-long horizontal sinusoidal wave-swimming spine ("前方拉开空间、后方闭合空间"波浪穿梭游动)
          const hx = lerp(swimHeadX - 88, swimHeadX, u);
          const wavePhase = u * TAU * 1.45 - tt * 14.8;
          const hy = -28 + Math.sin(wavePhase) * 9.8;

          const sx = lerp(vx, hx, moveBlend);
          const sy = lerp(vy, hy, moveBlend);

          let hw = 0;
          if (moveBlend > 0.35) {
            // Tail (`u = 0..0.22`) is zipped shut & converging; `u = 0.22..uSlider` opens in a lush wave spindle!
            const tailCloseU = 0.20 * moveBlend;
            const openU = seg(u, tailCloseU, uSlider);
            if (u > tailCloseU && u < uSlider) {
              hw = maxHW * Math.sin(openU * Math.PI) * (0.85 + 0.15 * Math.sin(wavePhase + 1.1));
            }
          } else if (u < uSlider && uSlider > 0.05 && maxHW > 0.3) {
            const uu = u / uSlider;
            hw = maxHW * Math.sin(uu * Math.PI) * Math.pow(1 - uu * 0.12, 0.35);
          }

          spine.push({ u, sx, sy, hw, tx: 0, ty: 1, nx: -1, ny: 0 });
        }

        // Compute unit tangents & normals along spine
        for (let i = 0; i <= N_SPINE; i++) {
          const p0 = spine[Math.max(0, i - 1)];
          const p1 = spine[Math.min(N_SPINE, i + 1)];
          const dx = p1.sx - p0.sx, dy = p1.sy - p0.sy;
          const dl = Math.hypot(dx, dy) || 1;
          spine[i].tx = dx / dl;
          spine[i].ty = dy / dl;
          spine[i].nx = -dy / dl;
          spine[i].ny = dx / dl;
        }

        // ---------------------------------------------------------------------
        // 1A. PURPLE-BLACK VOID CAVITY & CROWDED NEON-GREEN PEEKING EYES
        // ---------------------------------------------------------------------
        // Build raster scan bounds & cavity membership map so `unlight` and eye clipping are pixel-exact!
        let cMinX = X_MAX, cMaxX = X_MIN, cMinY = Y_MAX, cMaxY = Y_MIN;
        let hasOpenVoid = false;
        for (const q of spine) {
          if (q.hw > 0.9) {
            hasOpenVoid = true;
            cMinX = Math.min(cMinX, Math.floor(q.sx - q.hw - 3));
            cMaxX = Math.max(cMaxX, Math.ceil(q.sx + q.hw + 3));
            cMinY = Math.min(cMinY, Math.floor(q.sy - q.hw - 3));
            cMaxY = Math.max(cMaxY, Math.ceil(q.sy + q.hw + 3));
          }
        }

        if (hasOpenVoid) {
          cMinX = clamp(cMinX, X_MIN, X_MAX);
          cMaxX = clamp(cMaxX, X_MIN, X_MAX);
          cMinY = clamp(cMinY, Y_MIN, Y_MAX);
          cMaxY = clamp(cMaxY, Y_MIN, Y_MAX);

          // Fast closest-spine distance query for `(px, py)` inside cavity bounding box
          const cavityDist = (px, py) => {
            let bestMargin = -999;
            let bestU = 0;
            for (let i = 0; i <= N_SPINE; i++) {
              const q = spine[i];
              if (q.hw < 0.8) continue;
              const dx = px - q.sx, dy = py - q.sy;
              const along = Math.abs(dx * q.tx + dy * q.ty);
              if (along > 2.4) continue;
              const across = Math.abs(dx * q.nx + dy * q.ny);
              const margin = q.hw - across;
              if (margin > bestMargin) {
                bestMargin = margin;
                bestU = q.u;
              }
            }
            return { margin: bestMargin, u: bestU };
          };

          // Strip background glow inside the open spatial rift so the purple-black abyss stays deep dark!
          unlight(p, cMinX, cMinY, cMaxX, cMaxY, (x, y) => cavityDist(x, y).margin > 0.6, 0);

          // Shade the purple-black void interior + violet spatial tear rim
          for (let py = cMinY; py <= cMaxY; py++) {
            for (let px = cMinX; px <= cMaxX; px++) {
              const { margin, u } = cavityDist(px, py);
              if (margin <= 0.2) continue;
              if (margin < 1.75) {
                const c = margin < 0.85 ? V[5] : V[3];
                p.px(px, py, c);
                p.light(px, py, V[4], 0.26);
              } else {
                const swirl = noise(px * 0.14 + tt * 1.8, py * 0.14 - tt * 2.2) + 0.5 * Math.sin(u * 12 - tt * 4.5);
                const c = swirl > 0.52 ? V[2] : swirl > 0.08 || margin < 3.4 ? V[1] : V[0];
                p.px(px, py, c);
              }
            }
          }

          // Render the crowded neon-green peeking eyes inside the purple-black void!
          let lookX = 0, lookY = 0, slitMode = false;
          if (tt < T_QUIRK) {
            // 4 curious peeking beats during Stage 1 Idle (left -> up-right -> down-left -> wide right!)
            if (tt < 0.58) { lookX = -0.85; lookY = -0.25; }
            else if (tt < 1.18) { lookX = 0.92; lookY = -0.45; }
            else if (tt < 1.76) { lookX = -0.65; lookY = 0.55; }
            else { lookX = 0.88; lookY = 0.18; }
          } else if (tt < T_MOVE) {
            // During Quirk: eyes watch the purple hand reach down, or glare anxiously out of the narrow slit!
            lookX = tt >= T_CRACK_OPEN ? 0.90 : 0.25;
            lookY = tt < T_PINCH ? 0.85 : Math.sin(tt * 18) * 0.35;
          } else if (tt < T_ATK) {
            // During Move: eyes peer eagerly forward (+X) along the swimming direction!
            lookX = 0.95;
            lookY = Math.sin(tt * 10) * 0.25;
          } else {
            lookX = 0;
            lookY = 0;
            slitMode = true;
          }

          const activeWindowStart = moveBlend > 0.35 ? 0.18 * moveBlend : 0.04;
          const activeWindowEnd = Math.max(activeWindowStart + 0.02, uSlider - 0.04);

          for (let ei = 0; ei < voidEyes.length; ei++) {
            const ve = voidEyes[ei];
            const mappedU = lerp(activeWindowStart, activeWindowEnd, ve.u);
            const sIdx = clamp(Math.round(mappedU * N_SPINE), 0, N_SPINE);
            const sq = spine[sIdx];
            if (sq.hw < 3.0) continue;

            const eyeScale = clamp((sq.hw - 2.2) / 10.5, 0.52, 1.08);
            const ex = sq.sx + sq.nx * (ve.v * (sq.hw - 2.6));
            const ey = sq.sy + sq.ny * (ve.v * (sq.hw - 2.6));

            // Asynchronous lively blinks
            const bPhase = (tt * ve.blinkRate + ve.blinkOff) % 2.6;
            const blink = bPhase < 0.15 ? Math.sin((bPhase / 0.15) * Math.PI) : 0;
            const dartJitX = Math.sin(tt * 5.2 + ve.ph) * 0.22;
            const dartJitY = Math.cos(tt * 4.4 + ve.ph) * 0.18;

            drawVoidEye(
              p,
              ex,
              ey,
              ve.rx * eyeScale,
              ve.ry * eyeScale,
              lookX + dartJitX,
              lookY + dartJitY,
              blink,
              slitMode,
              E,
              V,
              (px, py) => cavityDist(px, py).margin > 1.35,
            );
          }
        }

        // ---------------------------------------------------------------------
        // 1B. SHIMMERING BURNISHED-BRASS TAPE RAILS & INTERLOCKING TEETH
        // ---------------------------------------------------------------------
        // Continuous woven dark-violet/bronze zipper fabric tape + gleaming brass rails
        for (let i = 0; i <= N_SPINE; i++) {
          const q = spine[i];
          const shimmerWave = Math.pow(0.5 + 0.5 * Math.cos(q.u * 14 - tt * 6.8), 4);
          const railBright = shimmerWave > 0.58 ? WHITE : shimmerWave > 0.25 ? B[6] : B[4];

          if (q.hw > 0.6) {
            // Left (-n) and Right (+n) heavy woven zipper tape + beveled brass bead rails!
            for (const side of [-1, 1]) {
              const rx = q.sx + q.nx * side * (q.hw + 0.5);
              const ry = q.sy + q.ny * side * (q.hw + 0.5);
              p.px(Math.round(rx + q.nx * side * 3.2), Math.round(ry + q.ny * side * 3.2), B[0]);
              p.px(Math.round(rx + q.nx * side * 2.3), Math.round(ry + q.ny * side * 2.3), (i & 1) ? V[2] : B[1]);
              p.px(Math.round(rx + q.nx * side * 1.5), Math.round(ry + q.ny * side * 1.5), side < 0 ? B[4] : B[2]);
              p.px(Math.round(rx + q.nx * side * 0.7), Math.round(ry + q.ny * side * 0.7), side < 0 ? railBright : B[3]);
              p.px(Math.round(rx), Math.round(ry), side < 0 ? railBright : B[5]);
            }
          } else {
            // Chunky closed interlocked giant brass zipper track!
            if (moveBlend > 0.45 && q.u < 0.04) continue;
            for (let o = -3; o <= 3; o++) {
              const px = Math.round(q.sx + q.nx * o), py = Math.round(q.sy + q.ny * o);
              if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
              const col = Math.abs(o) === 3
                ? B[0]
                : Math.abs(o) === 2
                  ? ((i & 1) ? B[3] : V[2])
                  : o === 0
                    ? ((i & 1) ? railBright : B[3])
                    : o < 0 ? B[5] : B[2];
              p.px(px, py, col);
            }
          }
        }

        // End-stop brass caps (top & bottom stops when vertical)
        if (moveBlend < 0.55) {
          for (const endIdx of [0, N_SPINE]) {
            const q = spine[endIdx];
            for (let o = -4; o <= 4; o++) {
              for (let s = -1; s <= 1; s++) {
                const px = Math.round(q.sx + q.nx * o + q.tx * s);
                const py = Math.round(q.sy + q.ny * o + q.ty * s);
                const isRim = Math.abs(o) === 4 || Math.abs(s) === 1;
                p.px(px, py, isRim ? B[0] : o <= 0 ? B[5] : B[3]);
              }
            }
          }
        }

        // 22 pairs of chunky interlocking brass teeth along the spine + Flowing Shimmer Glints + Cold-Gleam Bite Lines!
        const N_TEETH = 22;
        const isRapidZip = (tt >= T_GRAB && tt <= T_PINCH + 0.05) ||
          (tt >= T_SHUDDER_END && tt <= T_CRACK_OPEN) ||
          moveBlend > 0.35 ||
          tt >= T_ATK;

        for (let ti = 1; ti <= N_TEETH; ti++) {
          const uT = ti / (N_TEETH + 1);
          if (moveBlend > 0.45 && uT < 0.05) continue;
          const sIdx = clamp(Math.round(uT * N_SPINE), 0, N_SPINE);
          const q = spine[sIdx];

          const shimmerTooth = Math.pow(0.5 + 0.5 * Math.cos(uT * 15 - tt * 7.2), 6);
          const distSlider = Math.abs(uT - uSlider);
          const distTailClose = moveBlend > 0.45 ? Math.abs(uT - 0.20 * moveBlend) : 99;
          const biteK = isRapidZip ? clamp(1 - Math.min(distSlider, distTailClose) / 0.13) : 0;

          if (q.hw > 0.9) {
            for (const side of [-1, 1]) {
              const stag = side > 0 ? 0.8 : -0.4;
              const bx = q.sx + q.tx * stag + q.nx * side * q.hw;
              const by = q.sy + q.ty * stag + q.ny * side * q.hw;
              const inwardX = -q.nx * side, inwardY = -q.ny * side;

              for (let d = 0; d <= 3; d++) {
                for (let w = -1; w <= 1; w++) {
                  if (d === 3 && w !== 0) continue;
                  const px = Math.round(bx + inwardX * d + q.tx * w);
                  const py = Math.round(by + inwardY * d + q.ty * w);
                  if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
                  let col;
                  if (biteK > 0.45) col = d >= 2 ? WHITE : B[6];
                  else if (d >= 2) col = shimmerTooth > 0.52 ? WHITE : B[5];
                  else if (w === -1) col = B[5];
                  else if (w === 1) col = B[0];
                  else col = B[3];
                  p.px(px, py, col);
                }
              }
              if (shimmerTooth > 0.72 && (ti % 4 === ( side < 0 ? 0 : 2))) {
                sparkle(p, bx + q.nx * side * 0.5, by + q.ny * side * 0.5, 3, WHITE, B[5], 0.36);
              }
            }

            if (biteK > 0.42) {
              const span = Math.max(8, q.hw + 6 * biteK);
              drawColdGleamLine(
                p,
                q.sx - q.nx * span,
                q.sy - q.ny * span,
                q.sx + q.nx * span,
                q.sy + q.ny * span,
                WHITE,
                B[5],
                biteK * 0.92,
                false,
              );
            }
          } else {
            // Chunky alternating interlocked brass tooth lugs on the closed zipper spine!
            const alt = (ti & 1) ? 1 : -1;
            for (let o = -4; o <= 4; o++) {
              const px = Math.round(q.sx + q.nx * o), py = Math.round(q.sy + q.ny * o);
              if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
              let col;
              if (Math.abs(o) === 4) col = B[0];
              else if (biteK > 0.4) col = WHITE;
              else if (o === alt || o === alt * 2) col = shimmerTooth > 0.48 ? WHITE : B[5];
              else if (o === 0) col = B[6];
              else col = B[2];
              p.px(px, py, col);
            }

            if (biteK > 0.35) {
              const sLen = 9.0 * biteK;
              drawColdGleamLine(
                p,
                q.sx - sLen,
                q.sy - sLen * 0.42,
                q.sx + sLen,
                q.sy + sLen * 0.42,
                WHITE,
                B[5],
                biteK * 0.9,
              );
              sparkle(p, q.sx, q.sy, Math.round(6.5 * biteK), WHITE, B[4], 0.55 * biteK);
            }
          }
        }

        // ---------------------------------------------------------------------
        // 1C. GIANT BRASS SLIDER + STAGE 2 FLUORESCENT PURPLE HAND + STAGE 3 AIR-TEAR
        // ---------------------------------------------------------------------
        const sliderIdx = clamp(Math.round(uSlider * N_SPINE), 0, N_SPINE);
        const sq = spine[sliderIdx];
        const tanAng = Math.atan2(sq.ty, sq.tx);
        const worldPullAng = moveBlend > 0.45
          ? tanAng + Math.PI * 0.84 + Math.sin(tt * 17) * 0.22
          : Math.PI * 0.5 + pullAngOffset;

        // If Stage 2 hand is PINCHED inside the top teeth (`3.16..4.38s`), draw the trapped purple hand
        // peeking painfully out of the closed top throat BEFORE/AROUND the slider nose!
        const sliderInfo = drawOrientedBrassSlider(
          p,
          sq.sx,
          sq.sy,
          sq.tx,
          sq.ty,
          worldPullAng,
          1.04,
          tt,
          flashSlider,
          B,
        );

        // Stage 2 Eco Quirk: Fluorescent Purple Little Hand Choreography (2.35..4.72s)
        if (tt >= T_QUIRK && tt < 4.72) {
          const topQ = spine[2];
          const midVoidQ = spine[Math.max(3, Math.round(uSlider * N_SPINE * 0.58))];

          if (tt < T_PINCH) {
            // Reach out of the purple-black void, curl fingers around pull-tab, and yank upward!
            const reachU = ease.outBack(clamp(seg(tt, T_QUIRK, T_GRAB - 0.08)), 1.45);
            const rootX = midVoidQ.sx + 1.5;
            const rootY = midVoidQ.sy - 4;
            const handX = lerp(rootX + 2, sliderInfo.tabTipX, reachU);
            const handY = lerp(rootY - 2, sliderInfo.tabTipY - 2, reachU);
            const grip = smooth(T_GRAB - 0.14, T_GRAB, tt);
            drawFluorescentPurpleHand(p, rootX, rootY, handX, handY, grip, false, 0, H);
            if (tt >= T_GRAB - 0.04 && tt < T_GRAB + 0.10) {
              sparkle(p, handX, handY, 6, WHITE, H[4], 0.7);
            }
          } else if (tt < T_SHUDDER_END + 0.12) {
            // PINCHED! Purple forearm is clamped right inside the closed brass slider throat while swollen fingers flail outside!
            const ageP = tt - T_PINCH;
            const painPulse = 0.5 + 0.5 * Math.sin(ageP * 38);
            const pinchRootX = sq.sx + 1;
            const pinchRootY = sq.sy - 4;
            const flailX = sq.sx + 11.5 + Math.sin(tt * 68) * 2.4;
            const flailY = sq.sy - 8.5 + Math.cos(tt * 57) * 2.4;
            drawFluorescentPurpleHand(p, pinchRootX, pinchRootY, flailX, flailY, 0.08, true, painPulse, H);

            if (ageP < 0.16) {
              const uP = ageP / 0.16;
              star(p, pinchRootX + 3, pinchRootY - 1, pinchSpikes, 0.75 + 0.45 * uP, 1 - uP * 0.7, [H[2], H[4], B[5], WHITE], 1 - uP, 2.0);
            }
            // Crisp comic/pixel-art pain shock ticks & zig-zag sparks radiating off the pinched purple hand!
            if (tt < T_SHUDDER_END) {
              const frameTick = Math.floor(tt * 20);
              for (let bi = 0; bi < 3; bi++) {
                const ba = -Math.PI * 0.65 + bi * 0.68 + rand(frameTick, bi, 9) * 0.28;
                const bx0 = flailX + Math.cos(ba) * 6;
                const by0 = flailY + Math.sin(ba) * 6;
                const bx1 = flailX + Math.cos(ba) * 14;
                const by1 = flailY + Math.sin(ba) * 14;
                const pts = bolt(new Rng(frameTick * 7 + bi + o.seed), bx0, by0, bx1, by1, { jag: 0.26, depth: 3 });
                p.polyline(pts, bi % 2 === 0 ? WHITE : H[4], 0.9);
              }
            }
          } else {
            // Hurriedly shoves slider open a narrow slit & retracts sore purple hand back inside!
            const retU = seg(tt, T_CRACK_OPEN - 0.04, 4.76);
            const slitQ = spine[Math.round(uSlider * 0.55 * N_SPINE)];
            const handX = lerp(sq.sx + 6, slitQ.sx, ease.inBack(retU, 1.3));
            const handY = lerp(sq.sy - 5, slitQ.sy, ease.inQuad(retU));
            if (retU < 0.95) {
              drawFluorescentPurpleHand(p, slitQ.sx, slitQ.sy, handX, handY, 0.4, false, 1 - retU, H);
            }
          }
        }

        // Stage 3 Move: Front Slider Frantically Tearing Open Space Ahead ("拉链头在前疯狂向前撕开空气形成裂缝")!
        if (moveBlend > 0.45) {
          const noseX = sq.sx + sq.tx * 7.5;
          const noseY = sq.sy + sq.ty * 7.5;
          const tearTick = Math.floor(tt * 24);
          // Dark-violet torn spatial fissure wedge ahead of the slider nose + golden cold-gleam shear lines!
          p.tri(
            noseX,
            noseY - 3,
            noseX,
            noseY + 3,
            noseX + 22,
            noseY + Math.sin(tt * 32) * 3.5,
            V[0],
          );
          for (let k = -1; k <= 1; k++) {
            const aTear = Math.atan2(sq.ty, sq.tx) + k * 0.40 + Math.sin(tt * 28 + k) * 0.10;
            const lenT = k === 0 ? 23 : 16;
            drawColdGleamLine(
              p,
              noseX,
              noseY,
              noseX + Math.cos(aTear) * lenT,
              noseY + Math.sin(aTear) * lenT,
              WHITE,
              k === 0 ? B[5] : V[5],
              0.94 * moveBlend,
              k === 0,
            );
          }
          const tearRng = new Rng(tearTick * 13 + o.seed);
          const crackPts = bolt(tearRng, noseX + 2, noseY, noseX + 22, noseY + tearRng.range(-10, 10), { jag: 0.28, depth: 3 });
          p.polyline(crackPts, V[5], 0.88 * moveBlend);
          sparkle(p, noseX + 2, noseY, 5, WHITE, B[5], 0.65 * moveBlend);

          // Rear closing-teeth bright snap sparkle!
          const tailCloseQ = spine[Math.round(0.20 * moveBlend * N_SPINE)];
          const tailPulse = 0.5 + 0.5 * Math.sin(tt * 34);
          if (tailPulse > 0.42) {
            sparkle(p, tailCloseQ.sx, tailCloseQ.sy, Math.round(6.0 * tailPulse), WHITE, B[4], 0.68 * moveBlend);
          }
        }
      }

      // =========================================================================
      // STAGE 4 ATTACK: COLOSSAL ABYSSAL MAW + DUAL-RING 360° GIANT METALLIC FANGS +
      // GOLDEN COLD-GLEAM SLASHES + SPACE-SHATTER SHARDS (7.94..10.05s)
      // =========================================================================
      if (tt >= T_MAW_OPEN && tt < T_KO) {
        const enterK = ease.outBack(clamp(seg(tt, T_MAW_OPEN - 0.08, T_MAW_OPEN + 0.14)), 1.35);
        const exitK = 1 - smooth(T_ATK_RETRACT, T_KO - 0.04, tt);
        const mawOpenK = enterK * exitK;

        let chompSnap = 0;
        let chompFlash = 0;
        for (let ci = 0; ci < CHOMP_TIMES.length; ci++) {
          const tc = CHOMP_TIMES[ci];
          const dtc = tt - tc;
          if (dtc >= -0.16 && dtc < 0) {
            chompSnap = Math.min(chompSnap, -0.24 * smooth(-0.16, -0.03, dtc));
          } else if (dtc >= 0 && dtc < 0.28) {
            const snapIn = ease.outExpo(clamp(dtc / 0.045));
            const reopen = 1 - smooth(0.08, 0.28, dtc);
            chompSnap = Math.max(chompSnap, snapIn * reopen);
            if (dtc < 0.08) chompFlash = Math.max(chompFlash, 1 - dtc / 0.08);
          }
        }

        const rxMaw = (41.5 - chompSnap * 4.5) * mawOpenK + 8.0 * (1 - exitK);
        const ryMaw = (36.0 - chompSnap * 4.0) * mawOpenK + 36.0 * (1 - exitK);

        // 1. Pitch-black Colossal Abyssal Maw cavity (`unlight` + swirling abyss rings + 18 glaring green predator eyes!)
        const mx0 = Math.max(X_MIN, Math.floor(X_ATK - rxMaw - 5));
        const mx1 = Math.min(X_MAX, Math.ceil(X_ATK + rxMaw + 5));
        const my0 = Math.max(Y_MIN, Math.floor(Y_MAW - ryMaw - 5));
        const my1 = Math.min(Y_MAX, Math.ceil(Y_MAW + ryMaw + 5));

        const mawNormDist = (px, py) => {
          const dx = px - X_ATK, dy = py - Y_MAW;
          const ang = Math.atan2(dy, dx);
          const jag = 1 + 0.06 * Math.sin(ang * 8 + tt * 9) + 0.04 * Math.cos(ang * 13 - tt * 6);
          return Math.hypot(dx / Math.max(1, rxMaw * jag), dy / Math.max(1, ryMaw * jag));
        };

        unlight(p, mx0, my0, mx1, my1, (x, y) => mawNormDist(x, y) < 0.96, 0);

        for (let py = my0; py <= my1; py++) {
          for (let px = mx0; px <= mx1; px++) {
            const nd = mawNormDist(px, py);
            if (nd > 1.09) continue;
            if (nd >= 0.96) {
              const isOuter = nd > 1.04;
              p.px(px, py, isOuter ? B[0] : (py < Y_MAW ? B[5] : B[3]));
            } else if (nd >= 0.87) {
              const c = nd > 0.92 ? V[5] : V[4];
              p.px(px, py, c);
              p.light(px, py, V[4], 0.28);
            } else {
              const ang = Math.atan2(py - Y_MAW, px - X_ATK);
              const spiral = Math.sin(ang * 3 + nd * 11 - tt * 11.5);
              const c = nd < 0.32 ? V[0] : spiral > 0.58 ? V[2] : spiral > 0.12 ? V[1] : V[0];
              p.px(px, py, c);
            }
          }
        }

        // 18 Frenzied Neon-Green Slit-Pupil Predator Eyes glaring out of the Abyssal Maw!
        if (mawOpenK > 0.35) {
          for (let i = 0; i < mawEyes.length; i++) {
            const me = mawEyes[i];
            const curAng = me.ang + tt * (i < 7 ? -0.55 : 0.38);
            const ex = X_ATK + Math.cos(curAng) * me.rad * (rxMaw / 38.5);
            const ey = Y_MAW + Math.sin(curAng) * me.rad * (ryMaw / 34.0);
            drawVoidEye(
              p,
              ex,
              ey,
              me.rx * mawOpenK,
              me.ry * mawOpenK,
              Math.cos(curAng) * 0.65,
              Math.sin(curAng) * 0.65,
              0,
              true,
              E,
              V,
              (px, py) => mawNormDist(px, py) < 0.86,
            );
          }
        }

        // 2A. INNER ABYSSAL JAW FANG RING (12 curved brass fangs clamping inward around the dark abyssal throat!)
        const N_INNER_FANGS = 12;
        const ringSpin = (tt - T_MAW_OPEN) * 1.25;
        for (let fi = 0; fi < N_INNER_FANGS; fi++) {
          const dirSign = fi % 2 === 0 ? 1 : -1;
          const baseAng = (fi / N_INNER_FANGS) * TAU - ringSpin * 0.35 + chompSnap * dirSign * 0.16;
          const bx = X_ATK + Math.cos(baseAng) * (rxMaw * 0.95);
          const by = Y_MAW + Math.sin(baseAng) * (ryMaw * 0.95);
          const inwardAng = Math.atan2(Y_MAW - by, X_ATK - bx);
          const aim = inwardAng + dirSign * lerp(0.58, 0.18, clamp(chompSnap));
          const len = lerp(11.5, 16.5, clamp(chompSnap + 0.25)) * mawOpenK;
          drawColossalBrassFang(p, bx, by, aim, len, 3.2 * mawOpenK, dirSign, chompFlash * 0.65, B, V);
        }

        // 2B. OUTER 360° SCYTHE-CLEAVER FANG RING (14 colossal metallic brass fangs whipping & scissoring outward!)
        const N_OUTER_FANGS = 14;
        for (const pass of [0, 1]) {
          for (let fi = pass; fi < N_OUTER_FANGS; fi += 2) {
            const dirSign = pass === 0 ? 1 : -1;
            const baseAng = (fi / N_OUTER_FANGS) * TAU + 0.14 + ringSpin * dirSign * 0.52 + chompSnap * dirSign * 0.32;
            const bx = X_ATK + Math.cos(baseAng) * (rxMaw * 1.0);
            const by = Y_MAW + Math.sin(baseAng) * (ryMaw * 1.0);
            const outwardAng = Math.atan2((by - Y_MAW) / ryMaw, (bx - X_ATK) / rxMaw);
            const fangAim = lerp(outwardAng + dirSign * 0.26, outwardAng + dirSign * 0.92, clamp(chompSnap));
            const fangLen = (pass === 0 ? 33.0 : 28.0) * mawOpenK * (0.94 + 0.16 * clamp(chompSnap));
            const fangHW = (pass === 0 ? 4.2 : 3.5) * mawOpenK;
            drawColossalBrassFang(p, bx, by, fangAim, fangLen, fangHW, dirSign, chompFlash, B, V);
          }
        }

        // Giant brass zipper slider anchored dramatically at the bottom jaw of the Abyssal Maw!
        drawOrientedBrassSlider(
          p,
          X_ATK,
          Y_MAW + ryMaw + 3,
          0,
          1,
          Math.PI * 0.5 + Math.sin(tt * 28) * 0.38,
          1.08,
          tt * 2,
          chompFlash > 0.6,
          B,
        );

        // 3. GOLDEN COLD-GLEAM AIR-CLEAVING SLASH ARCS & PIERCE LINES ("拉链齿咬合时的金色寒光破空线")
        for (const sl of chompSlashes) {
          slash(p, sl, tt, 0);
        }
        for (const cl of chompColdLines) {
          const age = tt - cl.t0;
          if (age < 0 || age >= cl.dur) continue;
          const u = age / cl.dur;
          const headU = ease.outExpo(clamp(u / 0.36));
          const tailU = smooth(0.30, 1.0, u);
          const sx = lerp(cl.x0, cl.x1, tailU);
          const sy = lerp(cl.y0, cl.y1, tailU);
          const ex = lerp(cl.x0, cl.x1, headU);
          const ey = lerp(cl.y0, cl.y1, headU);
          const alpha = 1 - smooth(0.45, 1.0, u);
          drawColdGleamLine(p, sx, sy, ex, ey, WHITE, B[5], alpha, cl.thick);
          if (u < 0.38) {
            sparkle(p, cl.mx, cl.my, Math.round(6.5 * (1 - u / 0.38)), WHITE, B[4], 0.55);
          }
        }

        // 4. DIMENSIONAL SPACE-SHATTER RESULT VFX ("切割命中的空间碎裂结果特效")
        // 4A. Dark-cored cyan-white Spatial Fracture Cracks split right into surrounding space!
        for (const sf of spatialFaults) {
          const age = tt - sf.t0;
          if (age < 0 || age >= sf.dur) continue;
          const u = age / sf.dur;
          const alpha = 1 - smooth(0.38, 1.0, u);
          for (let k = 1; k < sf.pts.length; k++) {
            const [ax, ay] = sf.pts[k - 1];
            const [bx, by] = sf.pts[k];
            // Dark dimensional void tear core flanked by 1px electric cyan-white crystal rim!
            if (alpha > 0.45) {
              p.line(ax, ay - 1, bx, by - 1, u < 0.25 ? WHITE : SH[4], alpha);
              p.line(ax, ay + 1, bx, by + 1, V[5], alpha * 0.85);
              p.line(ax, ay, bx, by, V[0], 1);
            } else {
              drawColdGleamLine(p, ax, ay, bx, by, SH[4], V[4], alpha, false);
            }
          }
        }

        // 4B. Large Tumbling 3D Faceted Dimensional Mirror-Space Shards cleaved off reality!
        for (const sh of spaceShards) {
          const age = tt - sh.t0;
          if (age < 0 || age >= sh.life) continue;
          const u = age / sh.life;
          const drag = 1 - 0.42 * u;
          const sx = sh.x0 + sh.vx * age * drag;
          const sy = clamp(sh.y0 + sh.vy * age + 36 * age * age, Y_MIN + 8, 2);
          const scale = (1 - smooth(0.66, 1.0, u)) * ease.outBack(clamp(u / 0.14), 1.4);
          const flash = clamp(1 - u / 0.16);
          const alpha = 1 - smooth(0.72, 1.0, u);
          drawSpaceShard(
            p,
            sx,
            sy,
            sh.verts,
            sh.rot0 + sh.vRot * age,
            sh.flip0 + sh.vFlip * age,
            scale,
            flash,
            alpha,
            SH,
            V,
          );
        }

        // Crisp broken shock-arcs (kept light so outer space-shatter shards stay 100% razor-sharp!)
        for (let ci = 0; ci < CHOMP_TIMES.length; ci++) {
          const age = tt - CHOMP_TIMES[ci];
          if (age >= 0 && age < 0.20) {
            const u = age / 0.20;
            brokenRing(
              p,
              X_ATK,
              Y_MAW,
              40 + 38 * ease.outQuart(u),
              1.6 * (1 - u * 0.65),
              ringSegs8,
              0.35 + u * 0.65,
              B[6],
              SH[3],
              (1 - u) * 0.78,
              0.84,
              2,
            );
            if (age < 0.10) {
              const us = age / 0.10;
              star(p, X_ATK, Y_MAW, chompSpikeSets[ci], 0.75 + 0.4 * us, 1 - us * 0.75, [V[4], B[4], B[6], WHITE], (1 - us) * 0.85, 2.2);
            }
          }
        }
      }

      // =========================================================================
      // STAGE 5 KO: TEETH JAM & FLYING GOLDEN TEETH -> FABRIC PUCKER & SUTURE ->
      // SNAP TO HORIZONTAL WHITE LINE & VANISH (10.05..12.00s)
      // =========================================================================
      if (tt >= T_KO) {
        // 5A. Jammed Shuddering Rift -> Fabric-Like Wrinkled Inward Suturing Collapse (10.05..11.38s)
        if (tt < T_SNAP_LINE) {
          const sutureU = clamp(seg(tt, T_POP_END - 0.08, T_SNAP_LINE));
          // Vertical collapse + fabric inward puckering right before the horizontal white-line SNAP!
          const snapSqueeze = smooth(T_SNAP_LINE - 0.12, T_SNAP_LINE, tt);
          const halfH = lerp(39.0, 7.5, ease.inOutQuad(sutureU)) * (1 - snapSqueeze * 0.85);
          const baseHW = lerp(17.5, 2.6, ease.inOutCubic(sutureU)) * lerp(1, 2.4, snapSqueeze);
          const jamShake = tt < T_POP_END ? Math.sin(tt * 112) * 3.0 * (1 - seg(tt, T_JAM, T_POP_END) * 0.4) : 0;
          const cx = X_ATK + jamShake;
          const cy = Y_MAW + 4;

          const y0 = Math.max(Y_MIN, Math.floor(cy - halfH - 3));
          const y1 = Math.min(Y_MAX, Math.ceil(cy + halfH + 3));

          // Scalloped wrinkled-cloth half-width function ("像布料一样向内收缩缝合")
          const clothHWAt = (py) => {
            const v = (py - cy) / Math.max(1, halfH);
            if (Math.abs(v) >= 1) return 0;
            const spindle = Math.sqrt(Math.max(0, 1 - v * v));
            // Cloth pleats/gathers pinch inward at the stitch nodes as `sutureU` increases!
            const pleats = 1 + (0.22 + 0.30 * sutureU) * Math.sin(v * Math.PI * 6 + tt * 7);
            const waistPinch = 1 - 0.32 * sutureU * Math.exp(-v * v * 3.5);
            return baseHW * spindle * pleats * waistPinch;
          };

          unlight(p, cx - 26, y0, cx + 26, y1, (x, y) => Math.abs(x - cx) < clothHWAt(y) - 0.8, 0);

          for (let py = y0; py <= y1; py++) {
            const hw = clothHWAt(py);
            if (hw < 0.6) continue;
            const lx = Math.floor(cx - hw - 1), rx = Math.ceil(cx + hw + 1);
            for (let px = lx; px <= rx; px++) {
              const adx = Math.abs(px - cx);
              if (adx > hw + 0.7) continue;
              if (adx >= hw - 1.1) {
                const hasRemnantBrass = tt < T_POP_END && ((py * 7) & 3) === 0;
                p.px(px, py, hasRemnantBrass ? B[4] : sutureU > 0.6 ? V[6] : V[4]);
              } else {
                // Subtle internal cloth-fold shadow lines converging toward center!
                const fold = Math.sin((px - cx) * 0.8 + (py - cy) * 0.35);
                p.px(px, py, adx > hw - 2.6 || (sutureU > 0.25 && fold > 0.75) ? V[2] : V[0]);
              }
            }
          }

          // Panicked neon-green eyes getting squeezed shut as the cloth rift sutures inward!
          if (sutureU < 0.72) {
            const sqScale = 1 - sutureU / 0.72;
            for (let ei = 0; ei < 5; ei++) {
              const vOff = (ei - 2) * 0.34;
              const ey = cy + vOff * halfH;
              const hw = clothHWAt(ey);
              if (hw < 2.2) continue;
              const ex = cx + ((ei % 2 === 0 ? -1 : 1) * hw * 0.35);
              drawVoidEye(
                p,
                ex,
                ey,
                2.8 * sqScale,
                2.1 * sqScale,
                Math.sin(tt * 24 + ei),
                0,
                sutureU * 0.85,
                false,
                E,
                V,
                (px, py) => Math.abs(px - cx) < clothHWAt(py) - 1.0,
              );
            }
          }

          // Radial fabric gather/wrinkle lines + luminous criss-cross suture stitches pulling the rift shut!
          if (sutureU > 0.04) {
            const nPleats = 12;
            for (let pi = 0; pi < nPleats; pi++) {
              const ang = (pi / nPleats) * TAU + 0.2;
              const rIn = lerp(baseHW * 0.85, 2, sutureU);
              const rOut = rIn + (9 + (pi % 3) * 4) * Math.sin(sutureU * Math.PI);
              const xIn = cx + Math.cos(ang) * rIn * 0.85;
              const yIn = cy + Math.sin(ang) * (halfH * 0.82);
              const xOut = cx + Math.cos(ang) * (rIn + rOut) * 0.85;
              const yOut = cy + Math.sin(ang) * (halfH * 0.82 + rOut * 0.45);
              p.line(xOut, yOut, xIn, yIn, pi % 2 === 0 ? V[4] : V[3], 0.85 * Math.sin(sutureU * Math.PI));
            }

            // Criss-crossing luminous violet-gold suture threads stitching across the shrinking cloth seam!
            const nStitches = 6;
            for (let si = 0; si < nStitches; si++) {
              const sv = ((si + 0.5) / nStitches - 0.5) * 1.65;
              const syA = cy + sv * halfH;
              const syB = cy + (sv + 0.18 * (si % 2 ? 1 : -1)) * halfH;
              const hwS = Math.max(2.2, clothHWAt(syA) + 2.5);
              drawColdGleamLine(
                p,
                cx - hwS,
                syA,
                cx + hwS,
                syB,
                sutureU > 0.7 ? WHITE : B[5],
                V[5],
                0.85,
              );
            }
          }

          // Jammed crooked brass slider rattling & spitting golden jam sparks before shrinking into center!
          const sliderY = lerp(cy + 16, cy, sutureU);
          const sliderScale = lerp(1.05, 0.38, ease.inCubic(sutureU));
          const jamTilt = 0.44 * Math.sin((tt - T_KO) * 10);
          drawOrientedBrassSlider(
            p,
            cx,
            sliderY,
            Math.sin(jamTilt),
            Math.cos(jamTilt),
            Math.PI * 0.5 + 0.65 + jamShake * 0.18,
            sliderScale,
            tt * 3,
            snapSqueeze > 0.5,
            B,
          );
          if (tt >= T_JAM && tt < T_POP_END) {
            const gLen = 8.5 * (0.5 + 0.5 * Math.sin(tt * 70));
            drawColdGleamLine(p, cx - gLen, sliderY - 5 - gLen * 0.4, cx + gLen, sliderY - 5 + gLen * 0.4, WHITE, B[5], 0.88);
            drawColdGleamLine(p, cx - gLen, sliderY - 5 + gLen * 0.4, cx + gLen, sliderY - 5 - gLen * 0.4, WHITE, B[4], 0.82);
          }
        }

        // 5B. 38 Bouncing Golden Metallic Zipper Teeth Clattering Across the Floor!
        for (const lt of looseTeeth) {
          const age = tt - lt.t0;
          if (age < 0 || age >= lt.life) continue;
          const b = bounce(lt.x0, lt.y0, lt.vx, lt.vy, age, lt.g, 0, lt.e);
          if (b.x < X_MIN + 4 || b.x > X_MAX - 4) continue;
          const u = age / lt.life;
          const alpha = 1 - smooth(0.68, 1.0, u);
          const ang = lt.ang0 + (b.rest ? lt.vAng * 0.45 : lt.vAng * age);
          drawLooseBrassTooth(p, b.x, b.y - 1, ang, lt.sz, alpha, B);
        }

        // 5C. "SNAP!" INTO A RAZOR-SHARP HORIZONTAL WHITE PARADOX LINE & CLEAN VANISH (11.38..11.88s)
        if (tt >= T_SNAP_LINE && tt < T_LINE_GONE) {
          const cy = Y_MAW + 4;
          const uSnap = seg(tt, T_SNAP_LINE, T_LINE_GONE);
          // Snaps crisply to 56px half-width (`112px` razor horizontal white line), holds briefly, then zips inward!
          const halfW = uSnap < 0.10
            ? lerp(16, 56, ease.outExpo(uSnap / 0.10))
            : 56 * (1 - ease.inCubic(seg(uSnap, 0.10, 0.84)));
          const fresh = uSnap < 0.30;

          if (halfW >= 0.8) {
            const x0 = Math.max(X_MIN, Math.round(X_ATK - halfW));
            const x1 = Math.min(X_MAX, Math.round(X_ATK + halfW));
            // Tight horizontal glow slit along the white line (never a round washed-out ball!)
            p.glowLine(x0, cy, x1, cy, 6.5, V[5], 0.36 * (1 - uSnap));
            for (let px = x0; px <= x1; px++) {
              const u = Math.abs(px - X_ATK) / Math.max(1, halfW);
              p.px(px, cy, u < 0.90 ? WHITE : V[6]);
              if (fresh && u < 0.84) {
                p.dot(px, cy - 1, u < 0.48 ? B[6] : V[5], (1 - uSnap / 0.30) * 0.85);
                p.dot(px, cy + 1, u < 0.48 ? B[6] : V[5], (1 - uSnap / 0.30) * 0.85);
              }
              p.light(px, cy, WHITE, 0.55 * (1 - u * 0.55));
            }
          }

          // Compact crisp cross-glint at the center of the snap + pinpoint star wink-out
          if (uSnap < 0.18) {
            const uf = uSnap / 0.18;
            sparkle(p, X_ATK, cy, Math.round(9 * (1 - uf)), WHITE, B[6], 0.65 * (1 - uf));
          } else if (uSnap >= 0.76) {
            const ud = seg(uSnap, 0.76, 1.0);
            const arm = Math.round(7 * (1 - ud));
            if (arm >= 1) sparkle(p, X_ATK, cy, arm, WHITE, V[5], 0.75 * (1 - ud));
            if (ud < 0.75) p.px(X_ATK, cy, ud < 0.4 ? WHITE : V[5]);
          }
        }
      }

      ps.draw(p, "front");
    },
  };
}
