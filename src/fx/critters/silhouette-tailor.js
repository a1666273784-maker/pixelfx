// Silhouette Tailor Critter (`critters/silhouette-tailor` — 剪影裁缝小怪物):
// 1. Idle (0.00..2.30s): A gothic black-iron & gilded-silver giant pair of scissors hovers upside down: twin glowing violet demon eyes gleam inside ornate finger-rings while slender compass-leg blades cross gracefully on y = 0 draped in a solid flowing black papercut swallowtail cloak.
// 2. Eco Quirk (2.30..5.25s): Yanks a glowing black paper sheet from cloak shadow, leans in rapidly snip-snipping with blade-legs to carve a glowing papercut paper-doll, then snaps open and devours it.
// 3. Move (5.25..7.70s): Tilts horizontally BLADES-FORWARD (-PI/2) and executes 5 crisp "Space-Tailoring" snip-glide lunges—ripping air-crescent bursts ahead of the blades for recoil propulsion while leaving a long glowing silver tailor's dashed cut-line across y = 0.
// 4. Attack (7.70..10.35s): Snaps blades 180° wide erupting meters-long violet-silver plasma light-blades, whirls in a blazing spinning cross-vortex disc, then lunges into a colossal space-tearing Giant X-Slash—unleashing razor silver-violet cross air-slice beams and shattering space into large tumbling 3D paper-glass shards!
// 5. KO (10.35..12.00s): Central pivot screw pops skyward and clatters away; both iron blade halves lose support, split apart, slam onto the floor (`clang!`), hold briefly, then dissolve with cloak & demon eyes into countless fluttering jagged black papercut scraps by 12.00s.
// Builds on ../melee/sword-slash.js, ../melee/double-slash.js, ../melee/spin-slash.js,
// ../transitions/shatter-wipe.js, and ./void-embroidery-needle.js (adapted from Sprite Fusion's
// open-source pixel-art VFX, MIT License, Copyright (c) 2026 Hugo Duprez).
import {
  Particles,
  Lights,
  P,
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
  name: "Silhouette tailor",
  desc: "Inverted gothic scissors with violet eye rings and papercut cloak eat a paper-doll, snip-glide leaving silver dashes, plasma X-slash space shards, then fall into scraps.",
  tags: ["critter", "monster", "scissors", "tailor", "paper", "shadow", "violet", "slash", "one-shot"],
  size: [364, 196],
  origin: [144, 148],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 6-step Gothic Black-Iron & Silver-Gilded Scissors ramp (rich gunmetal iron -> mirror-silver bevels!)
    palette: ["#1a1d2b", "#343b54", "#5c678f", "#9aa9d0", "#dce6ff", "#ffffff"],
    // 5-step Folded Black Papercut Cloak & Confetti Scraps ramp (charcoal obsidian -> moon-lavender lace rim!)
    cloak: ["#100c18", "#201930", "#34294e", "#6d58a0", "#bfa8f2"],
    // 6-step Haunted-Violet Demon Eyes & Plasma Light-Blade ramp
    violet: ["#290657", "#5c14b8", "#9d44ff", "#d49bff", "#f2dcff", "#ffffff"],
    // 4-step Glowing Silver Tailor's Dashed Cut-Line ramp
    silver: ["#4e5878", "#8896be", "#cddaff", "#ffffff"],
    seed: 37,
  },
};

// Stage timing map across 12.00s (360 frames; every stage clearly sustained!)
const T_QUIRK = 2.30;
const T_Q_PULL = 2.74;       // Pulls glowing black sheet out from cloak shadow
const T_Q_CARVE = 3.92;      // 4 crisp snip-snip cycles sculpting glowing paper-doll
const T_Q_BITE = 4.44;       // Lunges & chomps the paper-doll
const T_Q_GULP = 4.90;       // Swallows doll & settles upright
const T_MOVE = 5.25;
const T_M_HORIZ = 5.50;      // Pitches horizontal BLADES-FORWARD (-PI/2)!
const T_M_GLIDE = 7.46;      // 5 energetic snip-propulsion lurch-glides across arena
const T_ATK = 7.70;
const T_A_SPLIT = 8.16;      // Snaps open 180° high above ground + erupts massive violet-silver plasma blades
const T_A_SPIN = 9.04;       // High-speed death cross-top spinning vortex
const T_A_SLASH = 9.40;      // Colossal forward Giant X-Slash & Space-Paper Shatter impact!
const T_KO = 10.35;
const T_KO_POP = 10.62;      // Central screw pops off!
const T_KO_FALL = 11.02;     // Left & right halves split apart & slam onto ground!
const T_KO_DISSOLVE = 11.24; // Brief readable fallen-on-floor hold before dissolving into fluttering black scraps!
const T_END = meta.duration;

const X_IDLE = -72;
const X_ATK = 18;
const X_HIT = 78;
const Y_HIT = -54;
const N_STRIDES = 5;

const clampX = (x, X0, X1) => clamp(x, X0 + 2, X1 - 2);
const clampY = (y, Y0, Y1) => clamp(y, Y0 + 2, Y1 - 2);

// Solid convex quad/triangle rasterizer clipped safely inside canvas bounds
function fillPoly(p, pts, col, alpha, X0, X1, Y0, Y1) {
  let x0 = X1, x1 = X0, y0 = Y1, y1 = Y0;
  for (const [px, py] of pts) {
    x0 = Math.min(x0, px);
    x1 = Math.max(x1, px);
    y0 = Math.min(y0, py);
    y1 = Math.max(y1, py);
  }
  const ix0 = Math.max(X0, Math.floor(x0)), ix1 = Math.min(X1, Math.ceil(x1));
  const iy0 = Math.max(Y0, Math.floor(y0)), iy1 = Math.min(Y1, Math.ceil(y1));
  if (ix1 < ix0 || iy1 < iy0) return;

  for (let py = iy0; py <= iy1; py++) {
    for (let px = ix0; px <= ix1; px++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
        if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-7) + xi) {
          inside = !inside;
        }
      }
      if (inside) {
        if (alpha >= 0.99) p.px(px, py, col);
        else p.blend(px, py, col, alpha);
      }
    }
  }
}

function tailorStateAt(t) {
  let px = X_IDLE;
  let py = -44;           // pivot Y height above ground (upright resting blade tips touch y = 0)
  let tilt = 0;           // 0 = upright (rings UP, legs DOWN); -PI/2 = horizontal facing +X (BLADES FORWARD!)
  let openAngle = 0.28;   // half-angle of each blade from central axis (`0.28` = compass V; `PI/2` = 180° split!)
  let cloakBillow = 0;
  let plasmaLen = 0;
  let spinAng = 0;
  let spinBlur = 0;
  let screwOut = false;
  let splitApart = 0;
  let paperState = null;
  let eyeLook = [0, 0];
  let eyeBlink = 0;
  let eyeRage = 0;
  let flashWhite = false;
  let gulpGlow = 0;

  if (t < T_QUIRK) {
    // STAGE 1: 【待机时 IDLE】 — 3 graceful hovering compass-leg idle cycles & demon-eye glances
    const u = t / T_QUIRK;
    const breath = Math.sin(u * TAU * 3.0);
    const sway = Math.sin(u * TAU * 1.5);
    py = -44.5 + breath * 1.6;
    tilt = sway * 0.045;
    openAngle = 0.27 + 0.045 * Math.sin(u * TAU * 3.0);
    cloakBillow = Math.sin(u * TAU * 3.0 - 0.6);
    const g = Math.floor(t * 1.6) % 3;
    eyeLook = g === 0 ? [1.2, -0.2] : g === 1 ? [-1.2, 0.2] : [0.0, 0.8];
    if (t > 1.26 && t < 1.42) eyeBlink = Math.sin(seg(t, 1.26, 1.42) * Math.PI);
  } else if (t < T_MOVE) {
    // STAGE 2: 【奇妙小动作时 ECO QUIRK】 — pull glowing black sheet -> snip-carve glowing doll -> chomp & gulp!
    if (t < T_Q_PULL) {
      const u = seg(t, T_QUIRK, T_Q_PULL);
      tilt = lerp(0, 0.14, Math.sin(u * Math.PI));
      py = -44.5 - 3.5 * Math.sin(u * Math.PI);
      openAngle = lerp(0.27, 0.34, u);
      cloakBillow = 0.8 * Math.sin(u * Math.PI);
      eyeLook = [-1.4, 0.4];
      const pullK = ease.outBack(smooth(0.28, 0.96, u), 1.3);
      if (pullK > 0.02) {
        paperState = {
          x: lerp(X_IDLE - 20, X_IDLE + 36, pullK),
          y: lerp(-30, -24, pullK),
          morph: 0.0,
          alpha: clamp(pullK * 1.4),
          scale: lerp(0.35, 1.0, pullK),
        };
      }
    } else if (t < T_Q_CARVE) {
      // Lean closer & rapidly snip-snip blades 4 times carving sheet into glowing paper-doll!
      const u = seg(t, T_Q_PULL, T_Q_CARVE);
      const snips = u * 4.0;
      const sf = snips - Math.floor(snips);
      const cutCycle = Math.sin(sf * Math.PI);
      px = X_IDLE + 8 * Math.sin(u * Math.PI);
      py = -46.5 - Math.abs(Math.sin(snips * Math.PI)) * 3.8;
      tilt = -0.32 - 0.14 * cutCycle; // lean blade tips FORWARD (+X) toward the paper!
      openAngle = lerp(0.08, 0.70, Math.pow(cutCycle, 0.7));
      cloakBillow = Math.sin(snips * TAU) * 0.95;
      eyeLook = [1.5, 0.5];
      paperState = {
        x: X_IDLE + 40 + Math.sin(snips * TAU) * 1.4,
        y: -25 + Math.cos(snips * TAU) * 1.5,
        morph: smooth(0.16, 0.92, u),
        alpha: 1.0,
        scale: 1.0,
      };
    } else if (t < T_Q_BITE) {
      // Admire doll briefly -> pitch blades forward wide open -> CHOMP!
      const u = seg(t, T_Q_CARVE, T_Q_BITE);
      const lunge = ease.inQuart(smooth(0.32, 0.88, u));
      px = X_IDLE + lerp(6, 26, lunge);
      py = lerp(-46, -34, lunge);
      tilt = lerp(-0.24, -1.16, ease.inOutQuad(smooth(0.22, 0.86, u)));
      openAngle = lunge < 0.72 ? lerp(0.26, 0.78, smooth(0.16, 0.68, u)) : lerp(0.78, 0.04, smooth(0.72, 0.92, u));
      eyeLook = [1.6, 0.2];
      eyeRage = 0.6 * u;
      flashWhite = u > 0.80 && u < 0.89;
      if (u < 0.86) {
        paperState = {
          x: lerp(X_IDLE + 40, X_IDLE + 36, lunge),
          y: lerp(-25, -27, lunge),
          morph: 1.0,
          alpha: 1.0,
          scale: u > 0.74 ? lerp(1.0, 0.45, smooth(0.74, 0.86, u)) : 1.0,
        };
      }
    } else {
      // Gulp glow + recoil back to upright idle stance
      const u = seg(t, T_Q_BITE, T_MOVE);
      const settle = ease.outBack(clamp(u / 0.78), 1.2);
      px = lerp(X_IDLE + 24, X_IDLE, settle);
      py = lerp(-34, -44.5, settle) - Math.sin(clamp(u * 2.2) * Math.PI) * 3.0;
      tilt = lerp(-0.92, 0, settle);
      openAngle = lerp(0.06, 0.27, settle);
      const gulp = Math.sin(smooth(0.12, 0.68, u) * Math.PI);
      gulpGlow = gulp;
      eyeBlink = gulp * 0.85;
      cloakBillow = -0.5 * (1 - settle);
    }
  } else if (t < T_ATK) {
    // STAGE 3: 【移动时 MOVE — “剪裁空间”水平横卧刀尖朝前 (`tilt = -PI/2`) 咔嚓滑行！】
    const inH = smooth(T_MOVE, T_M_HORIZ, t);
    const outU = smooth(T_M_GLIDE, T_ATK, t);
    if (t < T_M_HORIZ) {
      px = lerp(X_IDLE, X_IDLE + 8, inH);
      py = lerp(-44.5, -34, inH);
      tilt = lerp(0, -Math.PI * 0.5, ease.inOutCubic(inH));
      openAngle = lerp(0.27, 0.56, inH);
      cloakBillow = -0.8 * inH;
      eyeLook = [1.5, 0];
    } else if (t < T_M_GLIDE) {
      const su = seg(t, T_M_HORIZ, T_M_GLIDE) * N_STRIDES;
      const idx = Math.min(N_STRIDES - 1, Math.floor(su));
      const f = su - idx;
      const xStart = lerp(X_IDLE + 8, X_ATK, idx / N_STRIDES);
      const xEnd = lerp(X_IDLE + 8, X_ATK, (idx + 1) / N_STRIDES);

      let prog, snipOpen;
      if (f < 0.44) {
        // Anticipation: blades flare wide open cutting space!
        const wu = f / 0.44;
        prog = ease.inOutSine(wu) * 0.14;
        snipOpen = lerp(0.10, 0.74, ease.outQuad(wu));
      } else {
        // Explosive SNAP SHUT generating air recoil propulsion forward!
        const lu = (f - 0.44) / 0.56;
        prog = lerp(0.14, 1.0, ease.outExpo(lu));
        snipOpen = lerp(0.74, 0.05, clamp(lu / 0.34));
      }
      px = lerp(xStart, xEnd, prog);
      py = -34 + Math.sin(su * TAU) * 2.2;
      tilt = -Math.PI * 0.5 + (f >= 0.44 && f < 0.65 ? 0.06 : -0.04);
      openAngle = snipOpen;
      cloakBillow = f >= 0.44 ? 1.5 * Math.exp(-(f - 0.44) * 5) : -0.6;
      eyeLook = [1.6, 0];
      eyeRage = f >= 0.44 && f < 0.68 ? 0.6 : 0.15;
    } else {
      px = X_ATK;
      py = lerp(-34, -44.5, ease.inOutCubic(outU));
      tilt = lerp(-Math.PI * 0.5, 0, ease.inOutCubic(outU));
      openAngle = lerp(0.14, 0.30, outU);
      cloakBillow = 0.7 * Math.sin(outU * Math.PI);
    }
  } else if (t < T_KO) {
    // STAGE 4: 【攻击时 ATTACK】 — levitates high -> 180° Extreme Split & Plasma Blades -> Blazing Cross-Top Spin -> Giant X-Slash!
    if (t < T_A_SPLIT) {
      const u = seg(t, T_ATK, T_A_SPLIT);
      const sp = ease.outBack(clamp(u / 0.58), 1.35);
      px = X_ATK;
      py = lerp(-44.5, -72, sp);
      openAngle = lerp(0.30, Math.PI * 0.5, sp); // 180° extreme blade split!
      plasmaLen = smooth(0.26, 0.94, u);
      cloakBillow = 1.6 * sp;
      eyeRage = smooth(0.1, 0.9, u);
      flashWhite = u > 0.42 && u < 0.54;
    } else if (t < T_A_SPIN) {
      const u = seg(t, T_A_SPLIT, T_A_SPIN);
      px = X_ATK + Math.sin(u * TAU * 3) * 1.6;
      py = -72 + Math.cos(u * TAU * 4) * 1.4;
      openAngle = Math.PI * 0.5;
      plasmaLen = 1.0;
      // Full integer 6.0 revolutions so spin lands cleanly at horizontal (`0 mod TAU`) before the lunge!
      spinAng = u * u * TAU * 6.0;
      spinBlur = smooth(0.05, 0.30, u);
      cloakBillow = 2.0;
      eyeRage = 1.0;
    } else if (t < T_A_SLASH) {
      // Forward dash lunge swinging blades straight forward (-PI/2) & snapping jaws shut through X_HIT!
      const u = seg(t, T_A_SPIN, T_A_SLASH);
      const dash = ease.outExpo(u);
      px = lerp(X_ATK, X_ATK + 26, dash);
      py = lerp(-72, -55, dash);
      tilt = lerp(0, -Math.PI * 0.5, ease.outCubic(clamp(u / 0.45)));
      openAngle = lerp(Math.PI * 0.5, 0.14, clamp(u / 0.62));
      plasmaLen = lerp(1.0, 0.55, u);
      spinBlur = (1 - smooth(0.0, 0.25, u)) * 0.75;
      cloakBillow = 1.8;
      eyeRage = 1.0;
      flashWhite = u < 0.22;
    } else {
      const u = seg(t, T_A_SLASH, T_KO);
      const ret = ease.inOutCubic(smooth(0.28, 0.86, u));
      px = lerp(X_ATK + 26, X_ATK, ret);
      py = lerp(-55, -44.5, ret);
      tilt = lerp(-Math.PI * 0.5, 0, ret);
      openAngle = lerp(0.18, 0.28, ret);
      plasmaLen = Math.max(0, 0.55 * (1 - smooth(0.0, 0.28, u)));
      eyeRage = 1 - smooth(0.3, 0.9, u);
      cloakBillow = Math.sin(u * Math.PI * 3) * 0.5;
    }
  } else {
    // STAGE 5: 【倒地时 KO】 — center screw pops off -> left & right halves collapse onto ground -> hold -> dissolve into black paper scraps!
    px = X_ATK;
    if (t < T_KO_POP) {
      const u = seg(t, T_KO, T_KO_POP);
      py = -44.5 + Math.sin(t * 78) * 1.4;
      tilt = Math.sin(t * 58) * 0.08;
      openAngle = 0.28 + Math.sin(t * 64) * 0.05;
      screwOut = u > 0.55;
      flashWhite = u > 0.52 && u < 0.66;
      eyeLook = [Math.sin(t * 42) * 1.5, -0.8];
      eyeRage = 0.4 * (1 - u);
    } else if (t < T_KO_FALL) {
      const u = seg(t, T_KO_POP, T_KO_FALL);
      screwOut = true;
      splitApart = ease.inQuart(u);
      py = lerp(-44.5, -10, splitApart);
      openAngle = lerp(0.32, 1.42, splitApart);
      eyeBlink = smooth(0.55, 1.0, u) * 0.7;
    } else {
      screwOut = true;
      splitApart = 1.0;
      py = -10;
      openAngle = 1.42;
      eyeBlink = 0.7;
    }
  }

  return {
    px, py, tilt, openAngle, cloakBillow, plasmaLen,
    spinAng, spinBlur, screwOut, splitApart, paperState,
    eyeLook, eyeBlink, eyeRage, flashWhite, gulpGlow,
  };
}

// Solid flowing Gothic Black Papercut Cloak (`黑色剪纸披风`) with swallowtail tips, lacy holes & moonlit violet rim!
function drawPapercutCloak(p, st, t, Cl, Vi, alpha, X0, X1, Y0, Y1) {
  if (alpha <= 0.02) return;
  const cx = st.px, cy = st.py + 1;
  // Direction perpendicular to blade spine (`-bdx`) trails smoothly backward during horizontal Move!
  const axisX = Math.sin(st.tilt), axisY = Math.cos(st.tilt);
  const perpX = Math.cos(st.tilt), perpY = -Math.sin(st.tilt);

  const N = 22;
  const cloakLen = lerp(38, 30, clamp(Math.abs(Math.sin(st.tilt))));
  const leftEdge = [], rightEdge = [];

  for (let i = 0; i <= N; i++) {
    const v = i / N;
    const flutter = Math.sin(t * 7.8 - v * 4.5 + st.cloakBillow) * (2.8 + Math.abs(st.cloakBillow) * 2.4) * v;
    const width = lerp(7.5, 22.0 + Math.abs(st.cloakBillow) * 4.2, Math.pow(v, 0.78));
    // Deep center swallowtail V-notch near bottom (`v > 0.78`)!
    const bx = cx + axisX * (v * cloakLen) + perpX * flutter;
    const by = Math.min(0, cy + axisY * (v * cloakLen) + perpY * flutter);
    leftEdge.push([clampX(bx - perpX * width, X0, X1), clampY(by - perpY * width, Y0, 0)]);
    rightEdge.push([clampX(bx + perpX * width, X0, X1), clampY(by + perpY * width, Y0, 0)]);
  }

  // Dense vertical-strip quad fill between leftEdge[i]..rightEdge[i] -> leftEdge[i+1]..rightEdge[i+1] (ZERO scanline gaps!)
  for (let i = 0; i < N; i++) {
    const v = i / N;
    const col = v < 0.3 ? Cl[1] : v < 0.7 ? Cl[0] : Cl[2];
    const quad = [leftEdge[i], rightEdge[i], rightEdge[i + 1], leftEdge[i + 1]];
    fillPoly(p, quad, col, alpha * 0.94, X0, X1, Y0, 0);
  }

  // Crisp glowing papercut lavender-silver border edges + gothic hem notches + collar clasp!
  for (let i = 1; i <= N; i++) {
    const cRim = i / N > 0.58 ? Cl[4] : Cl[3];
    p.line(leftEdge[i - 1][0], leftEdge[i - 1][1], leftEdge[i][0], leftEdge[i][1], cRim, alpha * 0.95);
    p.line(rightEdge[i - 1][0], rightEdge[i - 1][1], rightEdge[i][0], rightEdge[i][1], cRim, alpha * 0.95);
  }
  // Scalloped gothic hem edge connecting left swallowtail -> center V -> right swallowtail!
  const midBotX = clampX((leftEdge[N][0] + rightEdge[N][0]) * 0.5, X0, X1);
  const midBotY = clampY(Math.min(leftEdge[N][1], rightEdge[N][1]) - 6, Y0, 0);
  p.line(leftEdge[N][0], leftEdge[N][1], midBotX, midBotY, Cl[4], alpha);
  p.line(midBotX, midBotY, rightEdge[N][0], rightEdge[N][1], Cl[4], alpha);

  // Cute glowing violet papercut diamond cutouts along the hem wings
  for (const s of [-0.55, 0.55]) {
    const dx = lerp(leftEdge[15][0], rightEdge[15][0], 0.5 + s * 0.42);
    const dy = lerp(leftEdge[15][1], rightEdge[15][1], 0.5 + s * 0.42);
    if (dy <= -2) {
      p.dot(Math.round(dx), Math.round(dy), Cl[4], alpha * 0.92);
      p.dot(Math.round(dx), Math.round(dy - 1), Vi[3], alpha * 0.75);
    }
  }
}

// Draw one half of the Gothic scissor (`side = -1` / `+1`)
function drawScissorHalf(p, ox, oy, halfAng, plasmaPx, eyeLook, eyeBlink, eyeRage, flashWhite, Ir, Vi, alpha, X0, X1, Y0, Y1, side) {
  if (alpha <= 0.02) return;
  const bladeLen = 46;
  // Vector from pivot toward blade tip: at `halfAng = 0`, blade points straight DOWN `(0, +1)`.
  // At `halfAng = -PI/2`, `bdx = -sin(-PI/2) = +1, bdy = 0` -> blade points RIGHT (`+X`)!
  const bdx = -Math.sin(halfAng), bdy = Math.cos(halfAng);
  const nx = Math.cos(halfAng), ny = Math.sin(halfAng);

  // 1. Slender razor-sharp Black-Iron & Silver-Gilded Compass Blade
  const nSteps = 44;
  for (let i = 0; i <= nSteps; i++) {
    const u = i / nSteps;
    const dist = u * bladeLen;
    const w = u < 0.14 ? lerp(3.4, 3.8, u / 0.14) : lerp(3.8, 0.5, Math.pow((u - 0.14) / 0.86, 0.85));
    const cx = ox + bdx * dist;
    const cy = oy + bdy * dist;
    for (let q = -w - 0.4; q <= w + 0.4; q += 0.55) {
      const px = Math.round(cx + nx * q);
      const py = Math.round(cy + ny * q);
      if (py > 0 || px < X0 || px > X1 || py < Y0 || py > Y1) continue;
      const isOuterEdge = Math.abs(q) > w - 0.45 || u > 0.94;
      const isBevelEdge = (q * side) > 0.25 && Math.abs(q) <= w - 0.35;
      let col;
      if (flashWhite) col = WHITE;
      else if (isBevelEdge) col = u > 0.65 ? WHITE : Ir[4];
      else if (isOuterEdge) col = Ir[0];
      else col = Math.abs(q) < 0.8 ? Ir[3] : Ir[1];
      if (alpha >= 0.99) p.px(px, py, col);
      else p.blend(px, py, col, alpha);
    }
  }

  // 2. Blinding Meters-Long Violet-Silver Plasma Light-Blade erupting from blade tip during Attack!
  if (plasmaPx > 2) {
    const baseTipX = ox + bdx * bladeLen;
    const baseTipY = oy + bdy * bladeLen;
    const pEndX = clampX(baseTipX + bdx * plasmaPx, X0, X1);
    const pEndY = clampY(baseTipY + bdy * plasmaPx, Y0, Math.min(0, Y1));
    p.glowLine(baseTipX, baseTipY, pEndX, pEndY, 12, Vi[2], 0.44 * alpha);
    p.beam(baseTipX, baseTipY, pEndX, pEndY, 4.8, (u) => (u < 0.45 ? WHITE : u < 0.78 ? Vi[3] : Vi[2]), 0.96 * alpha);
    p.line(baseTipX, baseTipY, pEndX, pEndY, WHITE, alpha);
  }

  // 3. Upper Gothic Tang + Ornate Oval Finger-Ring (`上端双耳指环`) + Glowing Haunted-Violet Demon Eye inside!
  const ringDist = 23.0;
  const rx = ox - bdx * ringDist + nx * (side * 3.2);
  const ry = oy - bdy * ringDist + ny * (side * 3.2);

  p.beam(ox, oy, rx - (-bdx * 7), ry - (-bdy * 7), 2.1, (u) => (u > 0.5 ? Ir[3] : Ir[2]), alpha);
  p.line(ox, oy, rx - (-bdx * 7), ry - (-bdy * 7), Ir[4], alpha * 0.75);

  const ringRx = 8.4, ringRy = 9.8;
  const rBound = 12;
  const irx0 = Math.max(X0, Math.floor(rx - rBound)), irx1 = Math.min(X1, Math.ceil(rx + rBound));
  const iry0 = Math.max(Y0, Math.floor(ry - rBound)), iry1 = Math.min(0, Math.ceil(ry + rBound));

  if (ry <= 0 && rx >= X0 + 8 && rx <= X1 - 8) {
    p.glow(rx, ry, 14 + 6 * eyeRage, Vi[2], (0.48 + 0.36 * eyeRage) * alpha);
  }

  for (let py = iry0; py <= iry1; py++) {
    for (let px = irx0; px <= irx1; px++) {
      const dx = px - rx, dy = py - ry;
      const lx = dx * nx + dy * ny;
      const ly = -dx * bdx - dy * bdy;
      const ell = Math.hypot(lx / ringRx, ly / ringRy);
      const isSpur = ly > ringRy * 0.75 && ly < ringRy * 1.25 && Math.abs(lx - side * 2.5) < 2.2;

      if (ell <= 1.0 && ell >= 0.62) {
        const rimLit = lx * -0.5 + ly * 0.7;
        const col = flashWhite
          ? WHITE
          : ell > 0.90 || ell < 0.68
            ? Ir[0]
            : rimLit > 1.5
              ? Ir[5]
              : rimLit > -1.0
                ? Ir[3]
                : Ir[1];
        if (alpha >= 0.99) p.px(px, py, col);
        else p.blend(px, py, col, alpha);
      } else if (isSpur) {
        const col = flashWhite ? WHITE : Ir[4];
        if (alpha >= 0.99) p.px(px, py, col);
        else p.blend(px, py, col, alpha);
      } else if (ell < 0.62) {
        const eR = 4.6;
        const ed = Math.hypot(lx, ly) / eR;
        if (ed <= 1.0) {
          if (eyeBlink > 0.35 && Math.abs(ly) > eR * (1 - eyeBlink * 0.85)) {
            p.blend(px, py, Ir[1], alpha);
            continue;
          }
          const pupX = lx - eyeLook[0] * 1.5;
          const pupY = ly + eyeLook[1] * 1.2;
          const inSlit = Math.abs(pupX) < (eyeRage > 0.5 ? 0.85 : 1.05) && Math.abs(pupY) < 2.8;
          let col;
          if (inSlit) col = WHITE;
          else if (ed < 0.55) col = eyeRage > 0.4 ? Vi[4] : Vi[3];
          else if (ed < 0.85) col = Vi[2];
          else col = Vi[0];
          if (alpha >= 0.99) p.px(px, py, col);
          else p.blend(px, py, col, alpha);
          p.light(px, py, Vi[3], 0.25 * alpha);
        } else {
          p.blend(px, py, Vi[0], alpha * 0.85);
        }
      }
    }
  }
}

function drawCenterScrew(p, cx, cy, r, flashWhite, Ir, alpha, X0, X1, Y0, Y1) {
  if (alpha <= 0.02 || cy > 0 || cy < Y0 || cx < X0 || cx > X1) return;
  p.disc(cx, cy, r + 1.0, Ir[0], alpha);
  p.disc(cx, cy, r, flashWhite ? WHITE : Ir[4], alpha);
  p.disc(cx - 0.5, cy - 0.5, r * 0.55, WHITE, alpha * 0.95);
  p.line(cx - r * 0.55, cy, cx + r * 0.55, cy, Ir[0], alpha);
}

function drawPapercutDoll(p, psState, Cl, Vi, X0, X1, Y0, Y1) {
  if (!psState || psState.alpha <= 0.02) return;
  const { x: cx, y: cy, morph, alpha, scale } = psState;
  const hw = 7.5 * scale, hh = 11.5 * scale;
  const minX = Math.max(X0, Math.floor(cx - hw - 2)), maxX = Math.min(X1, Math.ceil(cx + hw + 2));
  const minY = Math.max(Y0, Math.floor(cy - hh - 2)), maxY = Math.min(0, Math.ceil(cy + hh + 2));

  p.glow(cx, cy, 15 * scale, Vi[2], 0.48 * alpha);

  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const dx = (px - cx) / scale;
      const dy = (py - cy) / scale;

      const inRect = Math.abs(dx) <= 7.2 && Math.abs(dy) <= 11.0;
      const inHead = Math.hypot(dx, dy + 6.5) <= 3.2;
      const inTorso = Math.abs(dx) <= 2.4 && dy >= -3.5 && dy <= 4.0;
      const inArms = Math.abs(dx) <= 6.8 && dy >= -3.2 && dy <= -0.8;
      const inLegs = dy > 3.6 && dy <= 10.6 && Math.abs(Math.abs(dx) - 2.4) <= 1.4;
      const inDoll = inHead || inTorso || inArms || inLegs;

      const shape = morph < 0.15 ? inRect : morph > 0.85 ? inDoll : (inDoll || (inRect && ((Math.abs(px + py) % 3) === 0)));
      if (!shape) continue;

      const edgeCheck =
        morph > 0.85
          ? !((Math.hypot(dx + 1, dy + 6.5) <= 3.2 || (Math.abs(dx + 1) <= 2.4 && dy >= -3.5 && dy <= 4.0)) &&
              (Math.hypot(dx - 1, dy + 6.5) <= 3.2 || (Math.abs(dx - 1) <= 2.4 && dy >= -3.5 && dy <= 4.0)))
          : Math.abs(dx) > 6.0 || Math.abs(dy) > 9.8;

      const isEye = morph > 0.55 && inHead && Math.abs(Math.abs(dx) - 1.2) < 0.7 && Math.abs(dy + 6.6) < 0.7;
      let col;
      if (isEye) col = WHITE;
      else if (edgeCheck) col = Vi[3];
      else col = Cl[0];
      p.blend(px, py, col, alpha * 0.96);
    }
  }
}

// Silky-smooth tapered `spin-slash.js`-style spinning blade smear shader (no discrete ring bands!)
function drawSpinSmear(p, cx, cy, R, W, aLead, span, Vi, Sv, blurAlpha, X0, X1, Y0, Y1) {
  if (blurAlpha <= 0.03 || W < 0.5) return;
  const bound = R + 2;
  p.shade(
    Math.max(X0, cx - bound), Math.max(Y0, cy - bound),
    Math.min(X1, cx + bound), Math.min(0, cy + bound),
    (x, y, out) => {
      const dx = x - cx, dy = y - cy;
      const r = Math.hypot(dx, dy);
      if (r > R + 0.5 || r < R - W - 1) return;
      // Trail runs backward behind `aLead` over angular span `span`
      let u = (aLead - Math.atan2(dy, dx)) % TAU;
      if (u < 0) u += TAU;
      if (u > span) return;
      const v = 1 - u / span; // 0 = faint trailing tail -> 1 = razor-hot leading blade!
      const curW = W * Math.pow(v, 0.72);
      if (curW < 0.4) return;
      const q = (R - r) / curW;
      if (q < 0 || q > 1) return;
      out.c = q < 0.24 && v > 0.45 ? WHITE : q < 0.52 ? (v > 0.55 ? Sv[2] : Vi[3]) : q < 0.80 ? Vi[2] : Vi[1];
      out.a = blurAlpha * Math.min(1, v * 1.35);
    },
  );
}

export function create(o) {
  const Ir = fit(o.palette, 6);
  const Cl = fit(o.cloak, 5);
  const Vi = fit(o.violet, 6);
  const Sv = fit(o.silver, 4);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const [CW, CH] = meta.size;
  const [OX, OY] = meta.origin;
  const X0 = -OX + 4, X1 = CW - OX - 4, Y0 = -OY + 4, Y1 = CH - OY - 4;

  const ps = new Particles({
    rng: R,
    ground: floor,
    sparks: [WHITE, Vi[4], Vi[3], Vi[2]],
    haze: Vi[2],
  });
  const lights = new Lights();

  const floorDashes = [];
  let lastDashX = X_IDLE;
  const airSnips = [];
  const paperShards = [];
  const koScraps = [];
  let looseScrew = null;

  let t = 0;
  let lastSnipIdx = -1;
  let carveAcc = 0;
  let biteDone = false;
  let splitFlashDone = false;
  let spinSparkAcc = 0;
  let xSlashDone = false;
  let koPopDone = false;
  let koFallDone = false;
  let koDissolveDone = false;

  return {
    update(dt) {
      t += dt;
      const st = tailorStateAt(t);

      if (t < T_MOVE && R.chance(7 * dt)) {
        ps.spawn(P.MOTE, st.px + R.range(-18, 18), st.py + R.range(-22, 18), R.range(-10, 10), -R.range(10, 26), 0.42, R.pick([Vi[3], Cl[4]]), 0.9);
      }

      if (t >= T_Q_PULL && t < T_Q_CARVE) {
        carveAcc += dt * 36;
        while (carveAcc >= 1) {
          carveAcc -= 1;
          ps.spawn(P.FLAKE, X_IDLE + 40 + R.range(-6, 6), -26 + R.range(-8, 8), R.range(-36, 48), R.range(-25, 20), 0.42, R.pick([Cl[0], Cl[3], Vi[3]]), R.range(1.2, 2.2));
          if (R.chance(0.45)) ps.spawn(P.SPARK, X_IDLE + 36, -26, R.range(20, 75), R.range(-50, 30), 0.18);
        }
      }
      if (!biteDone && t >= T_Q_BITE - 0.06) {
        biteDone = true;
        lights.add(X_IDLE + 36, -26, 38, Vi[3], 0.92, 0.25);
        for (let i = 0; i < 22; i++) {
          const a = R.range(0, TAU), sp = R.range(48, 135);
          ps.spawn(P.SPARK, X_IDLE + 36, -26, Math.cos(a) * sp, Math.sin(a) * sp, 0.28);
        }
      }

      // Move: 5 Space-Tailoring snip-propulsion bursts RIGHT AT BLADE TIPS (`st.px + 46`, +X nose!)
      if (t >= T_M_HORIZ && t < T_M_GLIDE) {
        const su = seg(t, T_M_HORIZ, T_M_GLIDE) * N_STRIDES;
        const idx = Math.min(N_STRIDES - 1, Math.floor(su));
        const f = su - idx;
        if (f >= 0.44 && idx > lastSnipIdx) {
          lastSnipIdx = idx;
          const noseX = clampX(st.px + 46, X0 + 8, X1 - 8);
          airSnips.push({ x: noseX, y: st.py, age: 0, max: 0.26 });
          lights.add(noseX, st.py, 28, Vi[3], 0.85, 0.20);
          for (let k = 0; k < 16; k++) {
            const ang = Math.PI + R.range(-0.60, 0.60);
            const sp = R.range(70, 175);
            ps.spawn(P.SPARK, noseX - 6, st.py, Math.cos(ang) * sp, Math.sin(ang) * sp, 0.25);
          }
        }
        if (st.px - lastDashX >= 10.0) {
          lastDashX = st.px;
          floorDashes.push({ x: st.px - 6, age: 0, max: 4.5 });
        }
      }
      for (let i = airSnips.length - 1; i >= 0; i--) {
        airSnips[i].age += dt;
        if (airSnips[i].age >= airSnips[i].max) airSnips.splice(i, 1);
      }
      for (let i = floorDashes.length - 1; i >= 0; i--) {
        floorDashes[i].age += dt;
        if (floorDashes[i].age >= floorDashes[i].max || t >= T_KO + 0.35) floorDashes.splice(i, 1);
      }

      if (!splitFlashDone && t >= T_A_SPLIT - 0.14) {
        splitFlashDone = true;
        lights.add(X_ATK, -66, 62, Vi[3], 0.94, 0.35);
      }
      if (t >= T_A_SPLIT && t < T_A_SPIN) {
        spinSparkAcc += dt * 48;
        while (spinSparkAcc >= 1) {
          spinSparkAcc -= 1;
          const a = R.range(0, TAU), r = R.range(30, 56);
          ps.spawn(P.SPARK, st.px + Math.cos(a) * r, st.py + Math.sin(a) * r * 0.55, -Math.sin(a) * 145, Math.cos(a) * 85, 0.24);
        }
      }
      if (!xSlashDone && t >= T_A_SLASH - 0.14) {
        xSlashDone = true;
        lights.add(X_HIT, Y_HIT, 114, Vi[3], 0.98, 0.65);
        lights.add(X_HIT, Y_HIT, 54, WHITE, 0.98, 0.22);

        // Bold 3D jagged spatial paper-glass polygon shards (`w: 6.5..12.5, h: 4..8`) blasting from torn X!
        for (let i = 0; i < 24; i++) {
          const a = R.range(0, TAU), sp = R.range(52, 185);
          paperShards.push({
            x: X_HIT + R.range(-20, 20),
            y: Y_HIT + R.range(-20, 20),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - R.range(12, 48),
            phi: R.range(0, TAU),
            vphi: R.range(6, 16) * R.sign(),
            rot: R.range(0, TAU),
            vrot: R.range(-10, 10),
            w: R.range(6.5, 12.5),
            h: R.range(4.0, 8.2),
            age: 0,
            max: R.range(0.68, 1.08),
          });
        }
        for (let i = 0; i < 46; i++) {
          const a = R.range(0, TAU), sp = R.range(90, 280);
          ps.spawn(P.SPARK, X_HIT, Y_HIT, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.26, 0.60));
        }
        for (let i = 0; i < 24; i++) {
          const a = R.range(0, TAU), sp = R.range(35, 125);
          ps.spawn(P.STAR, X_HIT + R.range(-14, 14), Y_HIT + R.range(-14, 14), Math.cos(a) * sp, Math.sin(a) * sp, 0.45, R.pick([WHITE, Vi[4], Vi[3]]), R.range(1.2, 2.2));
        }
      }
      for (let i = paperShards.length - 1; i >= 0; i--) {
        const sh = paperShards[i];
        sh.age += dt;
        sh.vy += 175 * dt;
        sh.vx *= Math.max(0, 1 - 1.5 * dt);
        sh.x = clamp(sh.x + sh.vx * dt, X0 + 8, X1 - 8);
        sh.y += sh.vy * dt;
        sh.phi += sh.vphi * dt;
        sh.rot += sh.vrot * dt;
        if (sh.y >= -1) {
          sh.y = -1;
          sh.vy = -sh.vy * 0.25;
          sh.vx *= 0.55;
        }
        if (sh.age >= sh.max || t >= T_KO) paperShards.splice(i, 1);
      }

      if (!koPopDone && t >= T_KO_POP - 0.10) {
        koPopDone = true;
        lights.add(X_ATK, -44, 34, WHITE, 0.90, 0.18);
        looseScrew = { x: X_ATK, y: -44, vx: 38, vy: -145, age: 0 };
        for (let i = 0; i < 16; i++) {
          ps.spawn(P.SPARK, X_ATK, -44, R.range(-85, 85), R.range(-95, 45), 0.26);
        }
      }
      if (looseScrew) {
        looseScrew.age += dt;
        looseScrew.vy += 480 * dt;
        looseScrew.x = clamp(looseScrew.x + looseScrew.vx * dt, X0 + 10, X1 - 10);
        looseScrew.y += looseScrew.vy * dt;
        if (looseScrew.y >= -1.5) {
          looseScrew.y = -1.5;
          looseScrew.vy = -looseScrew.vy * 0.36;
          looseScrew.vx *= 0.65;
        }
      }

      if (!koFallDone && t >= T_KO_FALL - 0.04) {
        koFallDone = true;
        for (const sx of [X_ATK - 26, X_ATK + 26]) {
          lights.add(sx, -2, 26, Vi[2], 0.68, 0.20);
          for (let k = 0; k < 8; k++) {
            ps.spawn(P.DUST, sx + R.range(-6, 6), -1, R.range(-38, 38), -R.range(10, 32), 0.42, Cl[3], R.range(2.2, 4.0));
          }
        }
      }

      if (!koDissolveDone && t >= T_KO_DISSOLVE) {
        koDissolveDone = true;
        for (let i = 0; i < 66; i++) {
          koScraps.push({
            x: X_ATK + R.range(-38, 38),
            y: -R.range(1, 18),
            vx: R.range(-52, 52),
            vy: -R.range(28, 80),
            phi: R.range(0, TAU),
            vphi: R.range(7, 16) * R.sign(),
            rot: R.range(0, TAU),
            vrot: R.range(-10, 10),
            w: R.range(3.2, 6.0),
            h: R.range(2.0, 4.0),
            isEye: i % 10 === 0,
            age: 0,
            max: R.range(0.46, 0.72),
            ph: R.range(0, TAU),
          });
        }
      }
      for (let i = koScraps.length - 1; i >= 0; i--) {
        const ks = koScraps[i];
        ks.age += dt;
        ks.vx = ks.vx * Math.max(0, 1 - 2.0 * dt) + Math.sin(t * 9 + ks.ph) * 28 * dt;
        ks.vy = ks.vy * Math.max(0, 1 - 1.8 * dt) - 14 * dt;
        ks.x = clamp(ks.x + ks.vx * dt, X0 + 6, X1 - 6);
        ks.y = clamp(ks.y + ks.vy * dt, Y0 + 6, -0.5);
        ks.phi += ks.vphi * dt;
        ks.rot += ks.vrot * dt;
        if (ks.age >= ks.max || t >= T_END - 0.08) koScraps.splice(i, 1);
      }

      ps.update(dt);
      if (t >= T_END - 0.06) {
        ps.list.length = 0;
        koScraps.length = 0;
        looseScrew = null;
      }
      cullParticles(ps, X0, Y0, X1, Y1);
      lights.update(dt);
    },

    drawBack(p) {
      if (t >= T_END - 0.02) return;
      const st = tailorStateAt(t);

      if (t < T_KO_DISSOLVE) {
        shadow(p, st.px, 1, lerp(16, 28, Math.abs(Math.sin(st.tilt))), 2.6, Cl[0], 0.45);
      }

      for (const fd of floorDashes) {
        const fade = (1 - smooth(0.65, 1.0, fd.age / fd.max)) * (t >= T_KO ? 1 - smooth(T_KO, T_KO + 0.35, t) : 1);
        if (fade <= 0.03) continue;
        p.line(fd.x - 3.2, 0.5, fd.x + 3.2, 0.5, Sv[3], fade * 0.95);
        p.line(fd.x - 3.2, 1.5, fd.x + 3.2, 1.5, Sv[1], fade * 0.65);
        p.glow(fd.x, 0.5, 9, Vi[3], 0.25 * fade);
      }

      const cloakFade = t < T_KO_DISSOLVE ? 1 : 1 - smooth(T_KO_DISSOLVE, T_KO_DISSOLVE + 0.12, t);
      if (st.spinBlur < 0.35 && cloakFade > 0.02) {
        drawPapercutCloak(p, st, t, Cl, Vi, cloakFade, X0, X1, Y0, Y1);
      }

      if (t >= T_A_SLASH - 0.10 && t < T_KO) {
        const q = t - (T_A_SLASH - 0.10);
        const scarFade = 1 - smooth(0.45, 0.98, q);
        if (scarFade > 0.03) {
          p.line(X_HIT - 46, Y_HIT - 36, X_HIT + 46, Y_HIT + 36, Vi[0], scarFade * 0.9);
          p.line(X_HIT + 46, Y_HIT - 36, X_HIT - 46, Y_HIT + 36, Vi[0], scarFade * 0.9);
          p.glow(X_HIT, Y_HIT, 44, Vi[2], 0.42 * scarFade);
        }
      }

      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 0.02) return;
      const st = tailorStateAt(t);

      // Move crisp air-cutting crescent flashes right ahead of forward blades!
      for (const as of airSnips) {
        const u = as.age / as.max;
        const a = 1 - u;
        const xF = clampX(as.x + 16 * ease.outCubic(u), X0, X1);
        p.arc(xF - 6, as.y, 18 + 12 * u, 3.4 * a + 0.8, -0.82, 0.82, u < 0.38 ? WHITE : Vi[3], a * 0.96);
        p.glow(xF + 4, as.y, 16, Vi[3], 0.36 * a);
      }

      if (st.paperState) {
        drawPapercutDoll(p, st.paperState, Cl, Vi, X0, X1, Y0, Y1);
      }
      if (st.gulpGlow > 0.05) {
        p.glow(st.px, st.py + 8, 16 * st.gulpGlow, Vi[3], 0.6 * st.gulpGlow);
      }

      // Attack High-Speed Death Cross-Top Sweeping Smear Vortex (`死亡十字陀螺旋风斩痕` — exact tip alignment!)
      if (st.spinBlur > 0.05) {
        const rDisc = 66;
        for (let k = 0; k < 2; k++) {
          const leadA = st.spinAng + k * Math.PI;
          drawSpinSmear(p, st.px, st.py, rDisc, 12.0 * st.spinBlur, leadA, 2.45, Vi, Sv, 0.94 * st.spinBlur, X0, X1, Y0, Y1);
          drawSpinSmear(p, st.px, st.py, rDisc * 0.68, 5.5 * st.spinBlur, leadA - 0.16, 1.95, Vi, Sv, 0.74 * st.spinBlur, X0, X1, Y0, Y1);
        }
        p.glow(st.px, st.py, rDisc, Vi[2], 0.38 * st.spinBlur);
      }

      const dissolveFade = t < T_KO_DISSOLVE ? 1 : 1 - smooth(T_KO_DISSOLVE, T_KO_DISSOLVE + 0.14, t);
      if (dissolveFade > 0.02) {
        const plasmaPx = st.plasmaLen * (st.spinBlur > 0.05 ? 22 : 52);
        if (st.splitApart > 0.01) {
          for (const side of [-1, 1]) {
            const hx = st.px + side * lerp(0, 22, st.splitApart);
            const hy = lerp(st.py, -10, st.splitApart);
            const fallAng = side * lerp(st.openAngle, 1.42, st.splitApart);
            drawScissorHalf(p, hx, hy, fallAng, 0, st.eyeLook, st.eyeBlink, st.eyeRage, st.flashWhite, Ir, Vi, dissolveFade, X0, X1, Y0, Y1, side);
          }
        } else {
          for (const side of [-1, 1]) {
            const ang = st.tilt + st.spinAng + side * st.openAngle;
            drawScissorHalf(p, st.px, st.py, ang, plasmaPx, st.eyeLook, st.eyeBlink, st.eyeRage, st.flashWhite, Ir, Vi, dissolveFade, X0, X1, Y0, Y1, side);
          }
          if (!st.screwOut) {
            drawCenterScrew(p, st.px, st.py, 4.0, st.flashWhite, Ir, dissolveFade, X0, X1, Y0, Y1);
          }
        }
      }

      if (looseScrew && t < T_KO_DISSOLVE + 0.18) {
        const sf = t < T_KO_DISSOLVE ? 1 : 1 - smooth(T_KO_DISSOLVE, T_KO_DISSOLVE + 0.18, t);
        drawCenterScrew(p, looseScrew.x, looseScrew.y, 3.6, false, Ir, sf, X0, X1, Y0, Y1);
      }

      // Colossal Space-Tearing Giant X-Slash + Silver-Violet Cross Air-Slice Shockwave Lines (`银紫十字破空线`)!
      if (t >= T_A_SLASH - 0.14 && t < T_KO) {
        const q = t - (T_A_SLASH - 0.14);
        if (q < 0.64) {
          const u = q / 0.64;
          const af = 1 - u;
          const reach = 78 * ease.outCubic(Math.min(1, u * 2.1));
          const flash = q < 0.10;
          for (const [dx, dy] of [[reach * 0.92, reach * 0.68], [reach * 0.92, -reach * 0.68]]) {
            const ax = clampX(X_HIT - dx, X0, X1), ay = clampY(Y_HIT - dy, Y0, Math.min(0, Y1));
            const bx = clampX(X_HIT + dx, X0, X1), by = clampY(Y_HIT + dy, Y0, Math.min(0, Y1));
            p.glowLine(ax, ay, bx, by, 14, Vi[2], af * 0.45);
            p.beam(ax, ay, bx, by, Math.max(1.2, 6.4 * af), (s) => (flash || Math.sin(s * Math.PI) > 0.62 ? WHITE : s > 0.45 ? Sv[2] : Vi[3]), af * 0.98);
            p.line(ax, clampY(ay - 3, Y0, 0), bx, clampY(by - 3, Y0, 0), Sv[2], af * 0.85);
            p.line(ax, clampY(ay + 3, Y0, 0), bx, clampY(by + 3, Y0, 0), Vi[3], af * 0.85);
          }
          if (q < 0.36) {
            const fk = 1 - q / 0.36;
            flare(p, X_HIT, Y_HIT, 74 * fk, fk, [Vi[1], Vi[3], WHITE]);
          }
        }
      }

      // Jagged 3D Tumbling Spatial Paper-Glass Shards (`切割命中的空间碎纸炸裂结果特效`)
      for (const sh of paperShards) {
        const u = sh.age / sh.max;
        const sa = 1 - smooth(0.55, 1.0, u);
        if (sa <= 0.03) continue;
        const cp = Math.cos(sh.phi);
        const effW = Math.max(1.4, sh.w * Math.abs(cp));
        const ca = Math.cos(sh.rot), saR = Math.sin(sh.rot);
        const pts = [
          [sh.x + (-effW * ca - (-sh.h) * saR) * 0.5, sh.y + (-effW * saR + (-sh.h) * ca) * 0.5],
          [sh.x + (effW * ca - (-sh.h) * saR) * 0.5, sh.y + (effW * saR + (-sh.h) * ca) * 0.5],
          [sh.x + (effW * ca * 0.65 - sh.h * saR) * 0.5, sh.y + (effW * saR * 0.65 + sh.h * ca) * 0.5],
          [sh.x + (-effW * ca - sh.h * 0.7 * saR) * 0.5, sh.y + (-effW * saR + sh.h * 0.7 * ca) * 0.5],
        ];
        const edgeGlint = Math.abs(cp) < 0.25;
        fillPoly(p, pts, edgeGlint ? WHITE : Cl[0], sa * 0.94, X0, X1, Y0, Math.min(0, Y1));
        p.line(clampX(pts[0][0], X0, X1), clampY(pts[0][1], Y0, 0), clampX(pts[1][0], X0, X1), clampY(pts[1][1], Y0, 0), edgeGlint ? WHITE : Vi[3], sa);
        p.line(clampX(pts[1][0], X0, X1), clampY(pts[1][1], Y0, 0), clampX(pts[2][0], X0, X1), clampY(pts[2][1], Y0, 0), Sv[2], sa * 0.85);
      }

      // KO Fluttering Jagged Black Papercut Confetti Triangles/Diamonds (`无数黑色碎纸片飘散消失`)
      for (const ks of koScraps) {
        const u = ks.age / ks.max;
        const ka = 1 - smooth(0.45, 1.0, u);
        if (ka <= 0.03) continue;
        const cp = Math.cos(ks.phi);
        const hw = Math.max(1.2, ks.w * Math.abs(cp) * 0.5), hh = ks.h * 0.5;
        const ca = Math.cos(ks.rot), saR = Math.sin(ks.rot);
        const pts = [
          [ks.x + (-hw * ca + hh * saR), ks.y + (-hw * saR - hh * ca)],
          [ks.x + (hw * ca + hh * saR * 0.4), ks.y + (hw * saR - hh * ca * 0.4)],
          [ks.x + (hw * 0.3 * ca - hh * saR), ks.y + (hw * 0.3 * saR + hh * ca)],
          [ks.x + (-hw * ca - hh * 0.6 * saR), ks.y + (-hw * saR + hh * 0.6 * ca)],
        ];
        fillPoly(p, pts, ks.isEye ? Vi[3] : Cl[0], ka * 0.94, X0, X1, Y0, 0);
        p.line(clampX(pts[0][0], X0, X1), clampY(pts[0][1], Y0, 0), clampX(pts[1][0], X0, X1), clampY(pts[1][1], Y0, 0), ks.isEye ? WHITE : (Math.abs(cp) < 0.3 ? Sv[3] : Cl[4]), ka);
        if (ks.isEye) p.glow(ks.x, ks.y, 7, Vi[3], 0.35 * ka);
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
