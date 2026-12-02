// Shaved-Ice Cup Penguin ("critters/shaved-ice-penguin" — 刨冰杯小企鹅小怪物特效):
// 1. Idle (0.00..2.35s): A chubby blue-and-white baby penguin has its lower half wedged snugly inside a giant
//    glowing transparent magic ice-block cup, crowned with a glossy frozen red cherry. Across 5 lively cycles its
//    two stubby flippers pat the ice-cup rim while exhaling ghostly azure cold mist and drifting snowflakes.
// 2. Eco Quirk (2.35..5.20s): Plucks the red cherry off its head with a stubby flipper, soccer-juggles it 3 times
//    on the ice-cup rim, spikes it high into the sky, catches it with a wide-beak CHOMP, then shivers violently
//    from brain-freeze and exhales a billowing white cloud of frost breath laced with glinting ice chips.
// 3. Move (5.20..7.55s): Creative "High-Speed Curling" gait — flops 90 deg flat onto the floor inside its giant
//    square magic ice-cup, rowing both stubby flippers rapidly like boat oars to glide silky-fast across the ground
//    while carving twin sparkling crystalline ice-wave wakes ("晶莹剔透的冰凌浪花轨迹").
// 4. Attack (7.55..10.10s): Ducks inside the upright magic ice-cup and spins like a high-speed blender, whipping up
//    a blinding ice-blue frost vortex before tilting the cup mouth forward to blast 8 shotgun-blizzard volleys (52
//    spinning razor ice-crystal blades) with ice-blue air-splitting slipstreams ("冰蓝寒光破空线") and dense erupting
//    ice-pillar hit detonations ("命中的密集冰柱炸裂结果特效").
// 5. KO (10.10..12.00s): Cracks race across the giant magic ice-cup before it shatters into dull ice blocks across
//    the floor; runaway cold freezes the penguin into a rigid semi-transparent blue ice statue that topples stiffly
//    backward (-90 deg), shatters on impact, and dissolves into sparkling snow-mist cleanly by 12.00s.
// Builds on ../ice/_lib.js, ../ice/ice-spikes.js, ../ice/blizzard-vortex.js, ../ice/ice-shatter.js, and
// ../ice/frost-breath.js (adapted from Sprite Fusion's open-source VFX, MIT License, Copyright (c) 2026 Hugo Duprez).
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
  mix,
  hex,
  TAU,
  WHITE,
} from "../../core/index.js";
import { shadow } from "./_lib.js";
import { Panes, blade, flakeDesign, snowflake, fractures, drawFractures, endBy, inPoly } from "../ice/_lib.js";
import { spikes, star } from "../impacts/_lib.js";

export const meta = {
  name: "Shaved ice penguin",
  desc: "A chubby penguin in a glowing magic ice-cup juggles its cherry, curling-slides with oar flippers, blender-spins a frost shotgun storm, freezes stiff, and shatters to snow mist.",
  tags: ["critter", "monster", "penguin", "ice", "frost", "blizzard", "cute", "barrage", "one-shot"],
  size: [388, 196],
  origin: [116, 150],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 8-step Arcane Glacier Ice, Frost Vortex & Crystalline Pillar ramp (compatible with `blade`, `Panes`, `snowflake`)
    palette: ["#101938", "#1b336e", "#2660b8", "#3698e8", "#62d0ff", "#a8efff", "#e2fcff", "#ffffff"],
    // 6-step Chubby Penguin Feather ramp (Deep Indigo-Navy -> Cobalt -> Sky Highlight -> Snow Belly)
    penguin: ["#0d152c", "#1b3878", "#2d62b8", "#5ca0ee", "#dceeff", "#ffffff"],
    // 6-step Glossy Frozen Red Cherry & Golden Beak accent ramp
    cherry: ["#3a0612", "#820e24", "#d41c38", "#ff3b56", "#ff98aa", "#ffeef2"],
    seed: 41,
  },
};

// Safe interior bounds inside [388, 196] with origin [116, 150] -> x in [-116..271], y in [-150..45]
const X_MIN = -108, X_MAX = 262, Y_MIN = -142, Y_MAX = 38;

// 5-Stage Sustained Choreography Timestamps (12.00s, 360 frames — every stage loops/sustains richly!)
const T_QUIRK = 2.35;          // Stage 1 Idle: 0.00..2.35s (5 full flipper-pat + chill mist + snowflake cycles!)
const T_PLUCK = 2.48;          // Stage 2 Quirk: Flipper plucks frozen red cherry off head!
const T_JUGGLE0 = 2.62;        // 3 crisp soccer-juggle bounces on the ice-cup rim (2.62..3.52s)!
const T_JUGGLE1 = 3.52;        // Flipper spikes cherry high into the sky!
const T_CHOMP = 4.14;          // Wide-beak CHOMP catch -> brain-freeze shiver (4.16..4.75s) + ice-chip breath (4.50..5.18s)!
const T_MOVE = 5.20;           // Stage 3 Move: "啪叽" 90 deg flop -> High-Speed Curling slide!
const T_CURL0 = 5.44;          // 1.92s sustained rapid oar-flipper rowing + twin crystalline ice-wave wakes!
const T_CURL1 = 7.36;
const T_ATK = 7.55;            // Stage 4 Attack: Duck into magic ice-cup -> Blender high-speed spin & frost vortex!
const T_BLENDER_END = 8.20;    // Tilt magic ice-cup forward -> 1.70s berserk Shotgun-Blizzard Ice-Blade Storm!
const T_STORM_END = 9.90;
const T_KO = 10.10;            // Stage 5 KO: Cracks race over magic ice-cup -> shatters into dull ice blocks at 10.32s!
const T_CUP_SHATTER = 10.32;   // Runaway cold freezes penguin into rigid semi-transparent blue ice statue (10.34..10.95s)!
const T_TOPPLE0 = 10.95;       // Frozen penguin statue tilts straight backward (-90 deg) -> SHATTERS on floor at 11.34s!
const T_STATUE_SHATTER = 11.34;// Dissolves into a cloud of sparkling snow-mist, clearing to 0 pixels by 12.00s!
const T_END = meta.duration;

const X_IDLE = -66;
const X_ATK = 14;

const BEAK_DARK = hex("#9e4206");
const BEAK_MID = hex("#f28c18");
const BEAK_LIT = hex("#ffd24a");
const BLUSH_PINK = hex("#ff85a2");
const STEM_GREEN = hex("#42a846");
const STEM_DARK = hex("#1d5224");
const EYE_DARK = hex("#0e1222");

// Zero-dither tapered ice-blue air-splitting slipstream spear ("冰晶飞刃齐射时的冰蓝寒光破空线")!
function drawIceSlipstream(p, x0, y0, x1, y1, halfThick, colCore, colMid, colEdge, alpha = 1) {
  if (alpha <= 0.04) return;
  const dx = x1 - x0, dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;
  const nx = -dy / dist, ny = dx / dist;
  const steps = Math.max(1, Math.ceil(dist * 1.5));
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const bx = x0 + dx * u, by = y0 + dy * u;
    if (bx < X_MIN || bx > X_MAX || by < Y_MIN || by > Y_MAX) continue;
    const prof = Math.sin(Math.pow(u, 0.62) * Math.PI);
    const w = halfThick * prof;
    const span = Math.ceil(w);
    for (let o = -span; o <= span; o++) {
      const aw = Math.abs(o);
      if (aw > w + 0.35) continue;
      const px = bx + nx * o, py = by + ny * o;
      if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
      const coreness = 1 - aw / (w + 0.45);
      const c = coreness > 0.62 && u > 0.32 ? colCore : coreness > 0.28 ? colMid : colEdge;
      p.blend(px, py, c, alpha * (0.40 + 0.60 * coreness) * (0.35 + 0.65 * prof));
    }
    if (u > 0.45 && (i & 1) === 0) {
      p.light(bx, by, colMid, alpha * 0.28 * prof);
    }
  }
}

// Smooth zero-dither expanding frost shock-ring (`p.blend`, zero Bayer checkerboard!)
function drawFrostRing(p, cx, cy, rx, ry, colInner, colOuter, alpha) {
  if (alpha <= 0.04 || rx < 1) return;
  const steps = Math.max(24, Math.ceil(Math.max(rx, ry) * 6));
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU;
    const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
    if (x >= X_MIN && x <= X_MAX && y >= Y_MIN && y <= Y_MAX) {
      p.blend(x, y, colOuter, alpha * 0.86);
    }
    const ix = cx + Math.cos(a) * (rx * 0.90), iy = cy + Math.sin(a) * (ry * 0.90);
    if (ix >= X_MIN && ix <= X_MAX && iy >= Y_MIN && iy <= Y_MAX) {
      p.blend(ix, iy, colInner, alpha * 0.66);
    }
  }
}

// Soft layered cold-mist / snow-breath puff (adapted from `src/fx/ice/frost-breath.js`)
function drawFrostPuff(p, x, y, r, alpha, kAge, ICE, bright = false) {
  if (alpha <= 0.03 || r < 0.8) return;
  const body = bright ? ICE[6] : ICE[5];
  const cap = WHITE;
  const soft = (q) => (d) => q * (1 - d * d);
  p.disc(x, y, r, body, soft(alpha * 0.58));
  p.disc(x + r * 0.06, y + r * 0.12, r * 0.68, mix(body, ICE[3], 0.32), soft(alpha * 0.48));
  if (kAge < 0.65) {
    p.disc(x - r * 0.24, y - r * 0.28, r * 0.52, cap, soft(alpha * 0.72 * (1 - kAge / 0.65)));
  }
  p.glow(x, y, r * 1.6, ICE[4], 0.14 * alpha);
}

// Draw the Glossy Frozen Red Cherry ("鲜红欲滴的冰冻樱桃" — ruby shading + icy frost-glaze highlight + green stem!)
function drawFrozenCherry(p, cx, cy, ang, CH, ICE, frozenStatue = 0) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const r = 3.6;
  p.glow(cx, cy, 8, frozenStatue > 0.5 ? ICE[4] : CH[3], 0.28);

  // Jaunty curved cherry stem sticking out the top (`ly < -r`)
  for (let s = 1; s <= 5; s++) {
    const lx = s * 0.45 + (s > 3 ? 0.6 : 0), ly = -r - s * 0.85;
    const wx = Math.round(cx + lx * ca - ly * sa);
    const wy = Math.round(cy + lx * sa + ly * ca);
    if (wx >= X_MIN && wx <= X_MAX && wy >= Y_MIN && wy <= Y_MAX) {
      p.px(wx, wy, frozenStatue > 0.5 ? ICE[6] : s === 5 ? STEM_GREEN : STEM_DARK);
    }
  }

  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const d = Math.hypot(dx, dy) / r;
      if (d > 1.15) continue;
      const px = Math.round(cx + dx), py = Math.round(cy + dy);
      if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
      if (d > 0.88) {
        p.px(px, py, frozenStatue > 0.5 ? ICE[1] : CH[0]);
      } else if (frozenStatue > 0.5) {
        const lit = dx * -0.6 + dy * -0.8;
        p.px(px, py, lit > 1.1 ? WHITE : lit > -0.4 ? ICE[5] : mix(CH[2], ICE[4], 0.65));
      } else {
        const lit = dx * -0.65 + dy * -0.75;
        // Crisp white-cyan frost glaze spot on upper-left + luscious ruby-crimson body!
        p.px(px, py, lit > 1.45 ? WHITE : lit > 0.65 ? CH[4] : lit > -0.6 ? CH[3] : CH[1]);
      }
    }
  }
}

// Rotated shaded flipper / webbed-foot helper
function drawFlipper(p, bx, by, ang, len, wid, cLit, cMid, cDark, cOut, alpha = 1) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const pad = Math.ceil(len + wid + 2);
  const x0 = Math.max(X_MIN, Math.floor(bx - pad)), x1 = Math.min(X_MAX, Math.ceil(bx + pad));
  const y0 = Math.max(Y_MIN, Math.floor(by - pad)), y1 = Math.min(Y_MAX, Math.ceil(by + pad));

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dx = px - bx, dy = py - by;
      const u = (dx * ca + dy * sa) / len;
      if (u < -0.18 || u > 1.08) continue;
      const v = -dx * sa + dy * ca;
      // Plump rounded penguin flipper tapering toward a cute rounded tip!
      const wProf = wid * Math.sqrt(Math.max(0, 1 - Math.pow(clamp((u + 0.12) / 1.14, 0, 1) * 2 - 1, 2)));
      const av = Math.abs(v);
      if (av > wProf + 0.85) continue;
      const col = av > wProf - 0.18 || u > 0.96
        ? cOut
        : (dx * -0.55 + dy * -0.82) > 0.4 ? cLit : v > 0.4 ? cDark : cMid;
      if (alpha >= 0.98) p.px(px, py, col);
      else p.blend(px, py, col, alpha);
    }
  }
}

// Render the GIANT GLOWING TRANSPARENT MAGIC ICE-BLOCK CUP + CHUBBY BLUE-WHITE BABY PENGUIN!
// Supports arbitrary `tiltAngle` (`0` = upright cup, `+PI/2` = flopped flat on floor for Stage 3 Curling,
// `+1.16` = tilted forward mortar-cannon for Stage 4 Shotgun-Blizzard, `-PI/2` = Stage 5 rigid backward topple!),
// `duckDepth` (`0..1` ducking inside cup for Blender spin), `cupIntact` (`true/false`), & `freezeAmt` (`0..1` ice statue!).
function drawPenguinAndMagicCup(p, st, ICE, PG, CH, cupCracks, crackReach, tt) {
  const {
    pivotX, pivotY, tiltAngle, pivotOffY = 0,
    duckDepth = 0,          // 0 = normal height, 1 = tucked deep inside magic ice-cup spinning!
    spinPhase = 0,          // High-speed blender spin angle in Stage 4!
    flipperMode = "pat",    // "pat", "pluck", "juggle", "row", "tuck", "frozen"
    eyeMode = "normal",     // "normal", "up", "shiver", "fierce", "frozen"
    beakOpen = 0,           // 0..1 wide chomp / breath exhale
    hasHeadCherry = true,
    cupIntact = true,
    cupGlow = 1.0,
    freezeAmt = 0,          // 0 = warm lively penguin, 1 = stiff semi-transparent blue ice statue!
    curlingHeadLift = 0,    // 0 = upright in cup, 1 = head craned eagerly forward (+X) during horizontal curling!
  } = st;

  const ca = Math.cos(tiltAngle), sa = Math.sin(tiltAngle);
  const toWorld = (lx, ly) => {
    const dy = ly - pivotOffY;
    return [pivotX + lx * ca - dy * sa, pivotY + pivotOffY + lx * sa + dy * ca];
  };
  const toLocal = (wx, wy) => {
    const dx = wx - pivotX, dy = wy - (pivotY + pivotOffY);
    return [dx * ca + dy * sa, -dx * sa + dy * ca + pivotOffY];
  };

  // Separate head coordinate frame so that during Stage 3 Curling (`tiltAngle = +PI/2`),
  // the penguin's chubby belly & square ice-cup lie flat horizontally while its cute head perks forward (`+X`)!
  const [neckWX, neckWY] = toWorld(0, -16.8);
  const headTilt = lerp(tiltAngle, -0.05, curlingHeadLift);
  const hca = Math.cos(headTilt), hsa = Math.sin(headTilt);
  const headToWorld = (hx, hy) => {
    const dy = hy + 16.8;
    return [neckWX + hx * hca - dy * hsa, neckWY + hx * hsa + dy * hca];
  };
  const worldToHead = (wx, wy) => {
    const dx = wx - neckWX, dy = wy - neckWY;
    return [dx * hca + dy * hsa, -dx * hsa + dy * hca - 16.8];
  };

  // Magic Ice-Block Cup dimensions in local space:
  // Base sits on `ly = 0` (`lx in [-10.2 .. +10.2]`), slightly flaring chunky crystal walls up to `ly = -16.8` (`lx in [-12.0 .. +12.0]`)!
  const CUP_H = 16.8;
  const cupHalfW = (ly) => lerp(10.2, 12.0, clamp(-ly / CUP_H, 0, 1));

  // ===========================================================================
  // LAYER 1: BACK WALL OF THE GIANT GLOWING TRANSPARENT MAGIC ICE-CUP
  // ===========================================================================
  if (cupIntact) {
    const [gcx, gcy] = toWorld(0, -8.5);
    if (cupGlow > 0.05) {
      p.glow(gcx, gcy, 28, ICE[4], 0.34 * cupGlow);
      p.glow(gcx, gcy, 13, ICE[6], 0.22 * cupGlow);
    }

    const cupCorners = [toWorld(-14, -20), toWorld(14, -20), toWorld(-14, 2), toWorld(14, 2)];
    const cx0 = Math.max(X_MIN, Math.floor(Math.min(...cupCorners.map((c) => c[0])) - 2));
    const cx1 = Math.min(X_MAX, Math.ceil(Math.max(...cupCorners.map((c) => c[0])) + 2));
    const cy0 = Math.max(Y_MIN, Math.floor(Math.min(...cupCorners.map((c) => c[1])) - 2));
    const cy1 = Math.min(Y_MAX, Math.ceil(Math.max(...cupCorners.map((c) => c[1])) + 2));

    for (let py = cy0; py <= cy1; py++) {
      for (let px = cx0; px <= cx1; px++) {
        const [lx, ly] = toLocal(px, py);
        if (ly > 0.6 || ly < -CUP_H - 1.2) continue;
        const hw = cupHalfW(ly);
        const ax = Math.abs(lx);
        if (ax > hw + 1.0) continue;

        // Crisp dark-indigo outer crystal silhouette rim + deep glacier back-wall fill
        if (ax > hw - 0.15 || ly > -0.35 || ly < -CUP_H - 0.15) {
          p.px(px, py, ICE[0]);
        } else {
          // Faceted crystal planes inside the back wall of the magic ice-cup
          const facet = lx * 0.45 + ly * 0.55;
          const col = ly < -CUP_H + 2.0 ? ICE[4] : facet < -4.5 ? ICE[3] : ICE[2];
          p.px(px, py, col);
        }
      }
    }
  }

  // ===========================================================================
  // LAYER 2: FAR FLIPPER + CHUBBY BLUE-AND-WHITE PENGUIN BODY & HEAD!
  // ===========================================================================
  const sinkY = duckDepth * 11.5; // Ducks down inside the cup during Stage 4 Blender Spin!
  const isStatue = freezeAmt > 0.45;
  const statueAlpha = isStatue ? 0.82 : 1.0;
  const pOut = isStatue ? ICE[1] : PG[0];
  const pBlueDark = isStatue ? ICE[2] : PG[1];
  const pBlueMid = isStatue ? ICE[3] : PG[2];
  const pBlueLit = isStatue ? ICE[5] : PG[3];
  const pBelly = isStatue ? ICE[6] : PG[5];
  const pBellyShade = isStatue ? ICE[4] : PG[4];

  // Cute little orange webbed feet at `(lx = -2.2 / +3.2, ly = -1.6)` — visible through the transparent ice-cup
  // AND standing bare on the stone floor after the ice-cup shatters in Stage 5!
  if (duckDepth < 0.6) {
    for (const [fxOff, fyOff] of [[3.2, -1.5], [-1.8, -1.4]]) {
      const [wx, wy] = toWorld(fxOff, fyOff);
      drawFlipper(
        p, wx, wy, tiltAngle + 0.08, 4.2, 1.8,
        isStatue ? ICE[6] : BEAK_LIT,
        isStatue ? ICE[4] : BEAK_MID,
        isStatue ? ICE[2] : BEAK_DARK,
        pOut,
        statueAlpha,
      );
    }
  }

  // Far-side Stubby Flipper (behind penguin torso; rows in big crisp boat-oar strokes on the upper/far side in Stage 3!)
  if (duckDepth < 0.55) {
    let fwx, fwy, fAng;
    if (flipperMode === "row") {
      // Upper/far boat-oar paddling vigorously along the far edge of the sliding square ice-cup!
      const rowPh = (tt - T_CURL0) * 24;
      fwx = pivotX + 12.5 + Math.cos(rowPh + Math.PI) * 5.2;
      fwy = -20.5 + Math.sin(rowPh + Math.PI) * 2.2;
      fAng = -2.35 + Math.sin(rowPh + Math.PI) * 0.88;
      if (Math.sin(rowPh + Math.PI) > 0.25) {
        drawIceSlipstream(p, fwx - 11, fwy - 1, fwx - 1, fwy, 1.0, WHITE, ICE[6], ICE[4], 0.78);
      }
    } else {
      let fOffX = 6.8, fOffY = -17.5 + sinkY;
      fAng = tiltAngle + 0.45;
      if (flipperMode === "pat") {
        fAng = tiltAngle + 0.55 + Math.sin(tt * 13.4) * 0.42;
      } else if (flipperMode === "juggle") {
        fAng = tiltAngle - 0.55 + Math.sin((tt - T_JUGGLE0) * 21) * 0.55;
      } else if (flipperMode === "frozen") {
        fAng = tiltAngle + 0.35; // Stiffly frozen out!
      }
      [fwx, fwy] = toWorld(fOffX, fOffY);
    }
    drawFlipper(p, fwx, fwy, fAng, 7.2, 2.4, pBlueLit, pBlueMid, pBlueDark, pOut, statueAlpha);
  }

  // Unified Chubby Pear/Egg-Shaped Baby Penguin Body + Craned Head + Classic Heart/Arch White Face & Belly Bib!
  const pCorners = [
    toWorld(-14, -36), toWorld(16, -36), toWorld(-14, 3), toWorld(16, 3),
    headToWorld(-12, -36), headToWorld(14, -36), headToWorld(14, -10),
  ];
  const px0 = Math.max(X_MIN, Math.floor(Math.min(...pCorners.map((c) => c[0])) - 2));
  const px1 = Math.min(X_MAX, Math.ceil(Math.max(...pCorners.map((c) => c[0])) + 2));
  const py0 = Math.max(Y_MIN, Math.floor(Math.min(...pCorners.map((c) => c[1])) - 2));
  const py1 = Math.min(Y_MAX, Math.ceil(Math.max(...pCorners.map((c) => c[1])) + 2));

  // During Stage 4 Blender Spin (`duckDepth > 0.5`), spin high-speed cobalt/white/cherry blur inside the cup!
  const spinCos = duckDepth > 0.3 ? Math.cos(spinPhase) : 1;

  for (let py = py0; py <= py1; py++) {
    for (let px = px0; px <= px1; px++) {
      const [lx, lyRaw] = toLocal(px, py);
      const [hx, hyRaw] = worldToHead(px, py);
      const ly = lyRaw - sinkY;
      const hy = hyRaw - sinkY + curlingHeadLift * 2.4;

      // Clip bottom of penguin belly neatly inside the cup floor (`lyRaw <= -0.8` when inside cup)
      const dBelly = lyRaw > -0.8 ? 99 : Math.hypot((lx + 0.2) / 8.6, (ly + 11.2) / 9.6);
      const dTail = lyRaw > -0.8 ? 99 : Math.hypot((lx + 7.8) / 2.8, (ly + 6.5) / 2.2);
      const dNeck = Math.hypot((hx - 0.2) / 7.5, (hy + 17.0) / 5.4);
      const dHead = Math.hypot((hx - 0.8 * (1 + curlingHeadLift * 1.2)) / 7.4, (hy + 22.0) / 6.7);
      const isHeadRegion = Math.min(dHead, dNeck) < Math.min(dBelly, dTail);
      const d = Math.min(dBelly, dHead, dNeck, dTail);

      if (d > 1.12) continue;
      const inCup = cupIntact && lyRaw > -CUP_H + 0.8 && Math.abs(lx) < cupHalfW(lyRaw) - 0.5;

      if (d > 0.91) {
        if (isStatue) p.blend(px, py, ICE[1], 0.90);
        else p.px(px, py, inCup ? mix(PG[0], ICE[2], 0.45) : PG[0]);
        continue;
      }

      // Stage 4 High-Speed Vitamix Blender Spin (`duckDepth > 0.65` & `spinPhase > 0`):
      // Whip swirling cobalt-blue, snowy-white, and ruby-cherry helical blur bands inside the crystal cup!
      if (duckDepth > 0.65 && spinPhase > 0.1) {
        const swirlBand = Math.sin(lyRaw * 0.75 + lx * 0.35 - spinPhase * 1.2);
        const bCol = swirlBand > 0.55 ? WHITE : swirlBand > 0.1 ? ICE[6] : swirlBand > -0.45 ? PG[2] : CH[2];
        p.px(px, py, inCup ? mix(bCol, ICE[5], 0.30) : bCol);
        continue;
      }

      // Semi-transparent faceted blue ice-statue look in Stage 5 KO ("冻成一座僵硬的半透明蓝冰雕")!
      if (isStatue) {
        const ux = isHeadRegion ? hx : lx;
        const uy = isHeadRegion ? hy : ly;
        const diag = ux * 0.65 + uy * 0.55;
        const isFacetLine = Math.abs((diag % 6.2 + 6.2) % 6.2 - 3.1) < 0.45;
        const litTop = (ux * -0.45 + uy * -0.85) > 15.0 || (d > 0.74 && uy < -16);
        const sCol = isFacetLine || litTop ? WHITE : diag > -6 ? ICE[6] : ICE[4];
        p.blend(px, py, sCol, 0.82);
        if (isFacetLine) p.light(px, py, ICE[5], 0.24);
        continue;
      }

      // Classic Adélie/Baby Penguin Patterning:
      // 1) Round snowy-white tummy patch in body space (`lx, ly`)
      // 2) Iconic heart/arch-shaped white cheek & face mask in head space (`hx, hy`)!
      const faceFrontBody = lx * spinCos;
      const hxShift = hx - curlingHeadLift * 0.9;
      const faceFrontHead = hxShift * spinCos;
      const inWhiteTummy = !isHeadRegion && ly > -18.2 && ly < -2.2 && Math.hypot((faceFrontBody - 3.2) / 6.2, (ly + 10.5) / 7.8) < 1.0;
      const inWhiteCheek = hy <= -16.8 && hy >= -24.8 && (
        Math.hypot((faceFrontHead - 3.6) / 4.3, (hy + 20.6) / 3.7) < 1.0
      );

      let col;
      if (inWhiteTummy || inWhiteCheek) {
        // Cute rosy blush spot on the penguin's white cheek!
        const inBlush = duckDepth < 0.3 && eyeMode !== "shiver" && Math.hypot((hxShift - 3.1) / 1.7, (hy + 19.6) / 1.2) < 1.0;
        col = inBlush ? BLUSH_PINK : (hy < -12.5 && faceFrontHead > 1.2) ? pBelly : pBellyShade;
      } else {
        // Cobalt-blue penguin hood, crown, & back with soft glacier rim-light!
        const crownLit = hy < -25.4 && hxShift > -3.5 && hxShift < 4.8;
        const backShade = (isHeadRegion ? hxShift < -4.2 : lx < -4.2 && ly > -20.0);
        col = crownLit ? pBlueLit : backShade ? pBlueDark : pBlueMid;
      }

      // Subtle cool azure refraction tint where the penguin's lower belly sits inside the magic ice-cup!
      if (inCup) col = mix(col, ICE[4], 0.34);
      p.px(px, py, col);
    }
  }

  // Expressive Penguin Golden-Orange Beak & Big Glossy Eyes (tracked in `headToWorld` so they look forward during Curling!)
  if (duckDepth < 0.55) {
    const hShift = curlingHeadLift * 0.9;
    const vShift = sinkY - curlingHeadLift * 2.4;
    const lookUp = eyeMode === "up" ? -0.48 : 0;
    const [bkX, bkY] = headToWorld(7.0 + hShift, -21.0 + vShift + lookUp * 2.5);
    drawFlipper(
      p, bkX, bkY - beakOpen * 1.1, headTilt + lookUp - beakOpen * 0.28, 4.3, 1.75,
      isStatue ? WHITE : BEAK_LIT,
      isStatue ? ICE[5] : BEAK_MID,
      isStatue ? ICE[3] : BEAK_DARK,
      pOut,
      statueAlpha,
    );
    if (beakOpen > 0.15) {
      drawFlipper(
        p, bkX - 0.4, bkY + 1.2 + beakOpen * 1.1, headTilt + lookUp + 0.25 + beakOpen * 0.32, 3.6, 1.4,
        isStatue ? ICE[5] : BEAK_MID,
        isStatue ? ICE[4] : BEAK_DARK,
        CH[1],
        pOut,
        statueAlpha,
      );
    }
    // Tiny glistening frozen icicle hanging under the frozen statue's beak in Stage 5 KO!
    if (isStatue && tiltAngle > -0.6) {
      p.px(Math.round(bkX + 2), Math.round(bkY + 2), WHITE);
      p.px(Math.round(bkX + 2), Math.round(bkY + 3), ICE[6]);
      p.px(Math.round(bkX + 2), Math.round(bkY + 4), ICE[4]);
    }

    // Big Soulful Penguin Eye!
    const [eyeX, eyeY] = headToWorld(4.4 + hShift, -22.2 + vShift + lookUp * 1.5);
    const ex = Math.round(eyeX), ey = Math.round(eyeY);
    if (isStatue) {
      p.px(ex, ey, ICE[1]);
      p.px(ex + 1, ey, ICE[1]);
      p.px(ex, ey - 1, WHITE);
    } else if (eyeMode === "shiver") {
      // Tight brain-freeze `> <` chevron squint!
      p.px(ex - 1, ey - 1, EYE_DARK);
      p.px(ex, ey, EYE_DARK);
      p.px(ex + 1, ey, EYE_DARK);
      p.px(ex - 1, ey + 1, EYE_DARK);
    } else if (eyeMode === "fierce") {
      p.px(ex, ey, EYE_DARK);
      p.px(ex + 1, ey, EYE_DARK);
      p.px(ex, ey + 1, EYE_DARK);
      p.px(ex - 1, ey - 1, PG[0]);
      p.px(ex + 1, ey - 1, WHITE);
    } else {
      const blink = eyeMode === "normal" && Math.sin(tt * 2.7) > 0.95;
      if (blink) {
        p.px(ex - 1, ey, EYE_DARK);
        p.px(ex, ey, EYE_DARK);
        p.px(ex + 1, ey, EYE_DARK);
      } else {
        p.px(ex, ey - 1, EYE_DARK);
        p.px(ex + 1, ey - 1, EYE_DARK);
        p.px(ex, ey, EYE_DARK);
        p.px(ex + 1, ey, EYE_DARK);
        p.px(ex, ey + 1, EYE_DARK);
        p.px(ex + 1, ey + 1, EYE_DARK);
        p.px(ex + 1, ey - 1, WHITE); // bright catchlight!
      }
    }
  }

  // Fluffy Shaved-Ice Snow Mound Collar around the penguin's waist right at the mouth of the magic ice-cup!
  if (cupIntact) {
    for (let i = -4; i <= 4; i++) {
      const [sx, sy] = toWorld(i * 2.4, -CUP_H + 0.5 + (i & 1) * 0.7);
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (dx * dx + dy * dy <= 4.2) {
            const px = Math.round(sx + dx), py = Math.round(sy + dy);
            if (px >= X_MIN && px <= X_MAX && py >= Y_MIN && py <= Y_MAX) {
              p.px(px, py, dy < 0 ? WHITE : ICE[6]);
            }
          }
        }
      }
    }
  }

  // Glossy Frozen Red Cherry perched atop the penguin's head!
  if (hasHeadCherry) {
    const chX = (duckDepth > 0.3 ? Math.sin(spinPhase) * 3.2 : 0.4) + curlingHeadLift * 0.9;
    const [wcx, wcy] = headToWorld(chX, -30.8 + sinkY * 0.85 - curlingHeadLift * 2.4);
    drawFrozenCherry(p, wcx, wcy, headTilt - 0.12, CH, ICE, freezeAmt);
  }

  // ===========================================================================
  // LAYER 3: FRONT TRANSLUCENT CRYSTAL GLASS WALL OF THE MAGIC ICE-BLOCK CUP!
  // ===========================================================================
  if (cupIntact) {
    const cupCorners = [toWorld(-14, -20), toWorld(14, -20), toWorld(-14, 2), toWorld(14, 2)];
    const cx0 = Math.max(X_MIN, Math.floor(Math.min(...cupCorners.map((c) => c[0])) - 2));
    const cx1 = Math.min(X_MAX, Math.ceil(Math.max(...cupCorners.map((c) => c[0])) + 2));
    const cy0 = Math.max(Y_MIN, Math.floor(Math.min(...cupCorners.map((c) => c[1])) - 2));
    const cy1 = Math.min(Y_MAX, Math.ceil(Math.max(...cupCorners.map((c) => c[1])) + 2));

    // Shimmering diagonal crystal reflection band sweeping gently across the magic ice-cup face
    const shimmer = Math.sin(tt * 2.4) * 5.0;

    for (let py = cy0; py <= cy1; py++) {
      for (let px = cx0; px <= cx1; px++) {
        const [lx, ly] = toLocal(px, py);
        if (ly > 0.4 || ly < -CUP_H - 0.8) continue;
        const hw = cupHalfW(ly);
        const ax = Math.abs(lx);
        if (ax > hw + 0.9) continue;

        // Crisp outer dark border
        if (ax > hw - 0.12 || ly > -0.3) {
          p.px(px, py, ICE[0]);
          continue;
        }

        // Crisp bevelled white-cyan crystal highlights along top rim, left/right bevel ribs, & base!
        const isTopRim = ly < -CUP_H + 1.25;
        const isLeftBevel = lx < -hw + 1.65;
        const isRightBevel = lx > hw - 1.55;
        const isVertFacet = Math.abs(lx + 4.2) < 0.55 || Math.abs(lx - 4.8) < 0.55;
        const diagSweep = lx + ly * 0.72;

        if (isTopRim) {
          p.px(px, py, WHITE);
        } else if (isLeftBevel) {
          p.blend(px, py, WHITE, 0.72);
        } else if (isRightBevel) {
          p.blend(px, py, ICE[5], 0.52);
        } else if (isVertFacet && ly > -CUP_H + 2 && ly < -2) {
          p.blend(px, py, ICE[6], 0.48);
        } else if (Math.abs(diagSweep - shimmer + 6) < 1.35) {
          p.blend(px, py, WHITE, 0.58);
        } else {
          // Clear crystal glaze letting the chubby penguin's tummy & orange feet show right through!
          p.blend(px, py, ly < -8 ? ICE[5] : ICE[4], 0.28);
        }
      }
    }

    // Stage 5 KO: Engraved fractures racing across the giant magic ice-cup right before it shatters (`10.10..10.32s`)!
    if (crackReach > 0 && cupCracks) {
      drawFractures(p, cupCracks, crackReach, ICE, { ox: pivotX, oy: pivotY, hot: true, a: 1 });
    }
  }

  // ===========================================================================
  // LAYER 4: NEAR-SIDE STUBBY PENGUIN FLIPPER (pats the outside of the ice-cup rim,
  // plucks/juggles cherry, or rows like a boat oar in Stage 3!)
  // ===========================================================================
  if (duckDepth < 0.55) {
    let nwx, nwy, nAng;

    if (flipperMode === "row") {
      // Lower/near boat-oar paddling furiously along the front-bottom side of the sliding square ice-cup!
      const rowPh = (tt - T_CURL0) * 24;
      nwx = pivotX + 11.5 + Math.cos(rowPh) * 5.8;
      nwy = -6.5 + Math.sin(rowPh) * 2.4;
      nAng = 2.18 - Math.sin(rowPh) * 0.92;
      // Crisp icy oar-stroke splash arc kicking backward off the ground!
      if (Math.sin(rowPh) > 0.15) {
        drawIceSlipstream(p, nwx - 14, -1, nwx - 2, -2, 1.25, WHITE, ICE[6], ICE[4], 0.88);
        sparkle(p, nwx - 4, -2, 3, WHITE, ICE[5], 0.65);
      }
    } else {
      let nOffX = -2.2, nOffY = -17.8 + sinkY;
      nAng = tiltAngle + 1.05;
      if (flipperMode === "pat") {
        // Rhythmically flapping & patting the outer rim of the magic ice-cup ("两只小短翅一扇一扇地拍打着冰杯边缘")!
        const pat = Math.sin(tt * 13.4);
        nAng = tiltAngle + 0.92 + pat * 0.46;
        if (pat > 0.88 && cupIntact) {
          const [gx, gy] = toWorld(1.5, -15.5);
          sparkle(p, gx, gy, 3, WHITE, ICE[5], 0.55);
        }
      } else if (flipperMode === "pluck") {
        // Reaching straight up to pluck the red cherry off its head!
        nOffX = 0.5;
        nOffY = -22.0;
        nAng = tiltAngle - 1.35;
      } else if (flipperMode === "juggle") {
        // Tapping/juggling the cherry on the front rim of the ice-cup!
        const jPh = Math.sin((tt - T_JUGGLE0) * 20.9);
        nOffX = 3.2;
        nOffY = -18.5;
        nAng = tiltAngle + 0.15 - Math.max(0, jPh) * 0.95;
      } else if (flipperMode === "frozen") {
        nAng = tiltAngle + 0.72;
      }
      [nwx, nwy] = toWorld(nOffX, nOffY);
    }

    drawFlipper(p, nwx, nwy, nAng, 7.8, 2.55, pBlueLit, pBlueMid, pBlueDark, pOut, statueAlpha);
  }
}

// Draw a High-Speed Spinning Razor Ice-Crystal Blade ("高速旋转的极寒冰晶飞刃")!
function drawSpinningIceBlade(p, x, y, spinAng, moveAng, ICE, idx) {
  p.glow(x, y, 13, ICE[4], 0.46);

  // 4-pointed or 6-pointed crystalline shuriken/chakram razor blade (`rOuter = 7.6px`) glinting white-cyan as it spins!
  const nTips = (idx % 3 === 0) ? 6 : 4;
  const rOuter = (idx % 3 === 0) ? 6.8 : 7.8;
  for (let dy = -8; dy <= 8; dy++) {
    for (let dx = -8; dx <= 8; dx++) {
      const dist = Math.hypot(dx, dy);
      if (dist > rOuter + 1) continue;
      const th = Math.atan2(dy, dx) - spinAng;
      const starWave = 0.34 + 0.66 * Math.pow(Math.abs(Math.cos(th * (nTips * 0.5))), 1.65);
      const effR = rOuter * starWave;
      if (dist > effR + 0.75) continue;
      const px = Math.round(x + dx), py = Math.round(y + dy);
      if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;

      if (dist > effR - 0.25) {
        p.px(px, py, ICE[0]);
      } else if (dist < 2.1 || (dx * -0.6 + dy * -0.8) > 1.8) {
        p.px(px, py, WHITE);
      } else {
        p.px(px, py, ((dx + dy) & 1) === 0 ? ICE[6] : ICE[4]);
      }
    }
  }

  // Trailing ice-blue wake behind every spinning crystal blade!
  const ca = Math.cos(moveAng), sa = Math.sin(moveAng);
  drawIceSlipstream(p, x - ca * 26, y - sa * 26, x - ca * 3, y - sa * 3, 1.45, WHITE, ICE[6], ICE[3], 0.92);
}

// Draw DENSE ICE-PILLAR EXPLOSION HIT-RESULT VFX ("命中的密集冰柱炸裂结果特效" — built with `ice/_lib.js` `blade`!)
function drawIcePillarDetonation(p, hit, age, ICE) {
  const u = age / hit.dur;
  if (u < 0 || u >= 1) return;

  // 1. Snappy Frost Impact Star + Expanding Frost Shock-Ring!
  if (u < 0.38) {
    const us = u / 0.38;
    flare(p, hit.hx, hit.hy, 18 * (1 - us), 0.85 * (1 - us), [WHITE, ICE[6], ICE[4]]);
    star(
      p,
      hit.hx,
      hit.hy,
      hit.spikeSet,
      0.85 + 0.70 * ease.outQuart(us),
      1 - us * 0.70,
      [ICE[2], ICE[4], ICE[6], WHITE],
      1 - us * 0.82,
      2.4,
    );
    const rRing = 5 + 22 * ease.outCubic(us);
    drawFrostRing(p, hit.hx, hit.hy, rRing, rRing * 0.78, WHITE, ICE[5], (1 - us) * 0.80);
  }

  // 2. Cluster of Jagged Faceted Crystalline Ice Pillars (`ice/_lib.js` `blade`) punching out & shattering!
  if (u < 0.86) {
    const grow = ease.outBack(clamp(u / 0.18), 2.1);
    const flashWhite = u < 0.07 || (u > 0.74 && u < 0.84);
    const glintPos = clamp((u - 0.18) / 0.42, 0, 1);

    for (let pi = 0; pi < hit.pillars.length; pi++) {
      const pl = hit.pillars[pi];
      const bx = hit.hx + pl.dx;
      const by = pl.fromGround ? 0 : hit.hy;
      const tx = bx + pl.leanX * grow;
      const ty = by + pl.tipDY * grow;
      blade(p, bx, by, tx, ty, pl.w, ICE, {
        white: flashWhite,
        jag: pl.jag,
        dim: pl.back ? 1 : 0,
        glint: u >= 0.18 && u <= 0.60 ? glintPos : -1,
      });
    }
    p.glow(hit.hx, Math.min(hit.hy, -10), 24 * (1 - u * 0.4), ICE[4], 0.42 * (1 - u));
  }
}

export function create(o) {
  const ICE = fit(o.palette, 8);
  const PG = fit(o.penguin, 6);
  const CH = fit(o.cherry, 6);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const ps = new Particles({
    rng: R,
    ground: floor,
    sparks: [WHITE, ICE[6], ICE[5], ICE[4]],
    haze: ICE[5],
  });
  const bits = new Bits({ ground: floor });
  const lights = new Lights();

  const splinter = (x, y, vx, n) => {
    for (let i = 0; i < n; i++) {
      bits.add({
        kind: B.SHARD,
        x: x + R.range(-2, 2),
        y: y - 1,
        vx: vx * 0.4 + R.range(-48, 48),
        vy: -R.range(32, 108),
        g: 0.85,
        drag: 0.6,
        bounce: 0.35,
        life: R.range(0.32, 0.58),
        a: R.range(0, TAU),
        va: R.range(-18, 18),
        s: R.range(1.2, 2.4),
        c: ICE[R.int(4, 7)],
      });
    }
  };

  // Tumbling, skidding, glinting glass/ice shards (`src/fx/ice/_lib.js` `Panes`)!
  const panes = new Panes({
    ground: floor,
    onLand: (q, x, y, v) => {
      if (v < 95 || x < X_MIN + 8 || x > X_MAX - 8) return;
      ps.spawn(P.VAPOUR, x, y - 1, R.range(-16, 16), -R.range(3, 9), R.range(0.28, 0.48), ICE[6], R.range(1.4, 2.4));
      splinter(x, y, q.vx, 2);
    },
    onCrumble: (q) => {
      if (q.x < X_MIN + 8 || q.x > X_MAX - 8) return;
      ps.spawn(P.VAPOUR, q.x, -1, R.range(-10, 10), -R.range(3, 8), R.range(0.28, 0.45), ICE[6], R.range(1.3, 2.0));
    },
  });

  // Pre-seed snowflake designs for Idle, Attack Blizzard & KO Snow-Mist!
  const flakeDesigns = Array.from({ length: 6 }, () => flakeDesign(R));
  const idleFlakes = Array.from({ length: 14 }, (_, i) => ({
    t0: (i / 14) * (T_QUIRK - 0.35),
    life: R.range(0.65, 0.95),
    ox: X_IDLE + R.range(-22, 22),
    oy: -R.range(10, 26),
    vx: (i % 2 === 0 ? -1 : 1) * R.range(12, 28),
    vy: -R.range(8, 20),
    r: R.range(2.2, 4.4),
    rot0: R.range(0, TAU),
    vrot: R.sign() * R.range(1.8, 3.6),
    design: flakeDesigns[i % flakeDesigns.length],
  }));

  // Pre-build Stage 2 Quirk Ice-Chip Breath Shards (`4.50..5.16s` — "吐出一口带冰碴的白气")!
  const breathPuffs = Array.from({ length: 14 }, (_, i) => ({
    t0: 4.50 + (i / 14) * 0.36,
    life: R.range(0.32, 0.48),
    ang: -0.18 + R.range(-0.28, 0.28),
    spd: R.range(58, 118),
    rMax: R.range(4.5, 8.5),
  }));

  // Pre-build Stage 4 Shotgun-Blizzard Storm: 52 Spinning Razor Ice-Crystal Blades (`8.20..9.72s`)!
  const NUM_BLADES = 52;
  const iceBlades = Array.from({ length: NUM_BLADES }, (_, i) => {
    const volley = Math.floor(i / 6.5); // 8 punchy shotgun volleys!
    const tFire = T_BLENDER_END + (volley / 8) * (T_STORM_END - T_BLENDER_END - 0.20) + R.range(0, 0.055);
    const spreadAng = ((i % 7) - 3) * 0.068 + R.range(-0.025, 0.025);
    const speed = R.range(400, 495);
    const hx = clamp(126 + (i % 7) * 12.5 + R.range(-5, 5), 122, 212);
    const mx = X_ATK + 18;
    const my = -17 + R.range(-3, 3);
    const flightDur = (hx - mx) / (Math.cos(spreadAng) * speed);
    const hy = clamp(my + Math.sin(spreadAng) * speed * flightDur, -54, -2);
    const hitDur = R.range(0.34, 0.48);

    // Cluster of 3 jagged crystalline ice pillars (`blade`) per hit — erupting from floor & impact center!
    const mainH = R.range(22, 44);
    const mainW = clamp(mainH * 0.34, 5.5, 11.5);
    const pillars = [
      {
        dx: R.range(-5, 5),
        fromGround: true,
        leanX: mainH * R.range(0.16, 0.36),
        tipDY: -mainH,
        w: mainW,
        jag: R.range(0.32, 0.58),
        back: false,
      },
      {
        dx: R.range(4, 9),
        fromGround: true,
        leanX: mainH * R.range(0.38, 0.58),
        tipDY: -mainH * R.range(0.55, 0.76),
        w: mainW * 0.72,
        jag: R.chance(0.6) ? R.range(0.35, 0.6) : -1,
        back: true,
      },
      {
        dx: 0,
        fromGround: false,
        leanX: Math.cos(spreadAng - 0.55) * R.range(14, 24),
        tipDY: -R.range(12, 22),
        w: 5.2,
        jag: 0.45,
        back: false,
      },
    ];

    return {
      idx: i,
      tFire,
      tHit: tFire + flightDur,
      flightDur,
      hitDur,
      dur: hitDur,
      ang: spreadAng,
      spin0: R.range(0, TAU),
      vSpin: R.sign() * R.range(22, 34),
      mx,
      my,
      hx,
      hy,
      pillars,
      spikeSet: spikes(R, 8, spreadAng, { len: [11, 21], w: [1.4, 2.2], fwd: 0.65, back: 0.45, jag: 0.55 }),
    };
  });

  // Pre-build Stage 5 KO Engraved Cracks on the Giant Magic Ice-Cup!
  const cupInside = (x, y) => y <= 0 && y >= -16.8 && Math.abs(x) <= 11.5;
  const cupCracks = fractures(R, cupInside, 0, -9, 6, { len: 14, fork: 0.25 });

  // Simulation triggers
  let t = 0;
  const firedJuggles = [false, false, false];
  let firedChomp = false;
  let firedCurlPlop = false;
  const firedBladeHits = new Uint8Array(NUM_BLADES);
  let firedCupShatter = false;
  let firedStatueShatter = false;
  let curlSprayAcc = 0;

  return {
    update(dt) {
      t += dt;

      // Stage 2 Quirk: 3 soccer-juggle rim sparkles + Chomp catch spark!
      for (let j = 0; j < 3; j++) {
        const tj = T_JUGGLE0 + j * 0.30;
        if (!firedJuggles[j] && t >= tj) {
          firedJuggles[j] = true;
          lights.add(X_IDLE + 8, -18, 24, ICE[5], 0.42, 0.16);
          for (let k = 0; k < 5; k++) {
            ps.spawn(P.SPARK, X_IDLE + 8, -17, R.range(-32, 38), -R.range(18, 48), R.range(0.14, 0.24), k % 2 ? WHITE : ICE[5], 1);
          }
        }
      }
      if (!firedChomp && t >= T_CHOMP) {
        firedChomp = true;
        lights.add(X_IDLE + 5, -24, 38, ICE[5], 0.62, 0.24);
        for (let k = 0; k < 12; k++) {
          const a = R.range(0, TAU), sp = R.range(35, 95);
          ps.spawn(P.SPARK, X_IDLE + 5, -24, Math.cos(a) * sp, Math.sin(a) * sp - 12, R.range(0.16, 0.30), k % 3 === 0 ? CH[3] : ICE[6], 1);
        }
      }

      // Stage 3 Move: "啪叽" Flop splash & continuous Curling Ice-Wave Spray!
      if (!firedCurlPlop && t >= T_CURL0 - 0.04) {
        firedCurlPlop = true;
        lights.add(X_IDLE + 6, -4, 36, ICE[5], 0.55, 0.20);
        splinter(X_IDLE + 6, -2, 25, 8);
      }
      if (t >= T_CURL0 && t < T_CURL1) {
        const uCurl = seg(t, T_CURL0, T_CURL1);
        const curX = lerp(X_IDLE, X_ATK, ease.inOutSine(uCurl));
        curlSprayAcc += dt * 32;
        while (curlSprayAcc >= 1) {
          curlSprayAcc -= 1;
          ps.spawn(
            P.SPARK,
            curX - R.range(2, 12),
            -1,
            -R.range(35, 92),
            -R.range(22, 68),
            R.range(0.16, 0.30),
            R.chance(0.55) ? WHITE : ICE[5],
            1,
          );
        }
      }

      // Stage 4 Attack: Dense Ice-Pillar Hit Detonations -> spawn flying crystal shards (`Panes` + `B.SHARD`)!
      for (let i = 0; i < NUM_BLADES; i++) {
        const b = iceBlades[i];
        if (!firedBladeHits[i] && t >= b.tHit) {
          firedBladeHits[i] = 1;
          lights.add(b.hx, b.hy, 44, ICE[4], 0.54, 0.22);
          splinter(b.hx, Math.min(0, b.hy + 4), -25, 3);
          if ((i & 1) === 0) {
            const sz = R.range(2.6, 4.6);
            panes.add({
              pts: [[-sz, -sz * 0.6], [sz * 0.8, -sz * 0.7], [sz, sz * 0.5], [-sz * 0.7, sz * 0.7]],
              x: b.hx,
              y: b.hy - 3,
              vx: R.range(-68, 36),
              vy: -R.range(65, 138),
              a: R.range(0, TAU),
              va: R.range(-14, 14),
              f: R.range(0, TAU),
              vf: R.range(-14, 14),
              lit: R.range(0.55, 0.95),
              life: R.range(0.36, 0.56),
              solid: R.chance(0.45),
              brittle: 2,
            });
          }
        }
      }

      // Stage 5 KO Beat 1 (`10.32s`): Giant Magic Ice-Cup SHATTERS into 14 dull/extinguished floor ice chunks!
      if (!firedCupShatter && t >= T_CUP_SHATTER) {
        firedCupShatter = true;
        lights.add(X_ATK, -8, 54, ICE[5], 0.72, 0.24);
        splinter(X_ATK, -6, 0, 14);
        for (let i = 0; i < 14; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const w = R.range(3.2, 5.4), h = R.range(2.6, 4.4);
          panes.add({
            pts: [[-w, -h], [w * 0.85, -h * 0.8], [w, h * 0.9], [-w * 0.8, h]],
            x: X_ATK + side * R.range(2, 10),
            y: -R.range(3, 14),
            vx: side * R.range(32, 105),
            vy: -R.range(38, 108),
            a: R.range(0, TAU),
            va: side * R.range(6, 15),
            f: R.range(0, 1.2),
            vf: R.range(-8, 8),
            // Low `lit`/`tone` so the shattered ice-cup blocks visibly lose their magic glow on the floor ("熄灭寒光")!
            lit: 0.22,
            solid: true,
            tone: R.range(0.12, 0.30),
            bounce: 0.32,
            crumble: R.range(0.65, 1.05),
            life: R.range(1.10, 1.48),
          });
        }
      }

      // Stage 5 KO Beat 2 (`11.34s`): Rigid Frozen Penguin Ice-Statue SLAMS backward onto floor & SHATTERS into snow-mist!
      if (!firedStatueShatter && t >= T_STATUE_SHATTER) {
        firedStatueShatter = true;
        lights.add(X_ATK - 16, -6, 68, ICE[5], 0.84, 0.32);
        splinter(X_ATK - 16, -5, -15, 22);
        // Translucent crystal ice-statue chunks flying & crumbling
        for (let i = 0; i < 14; i++) {
          const a = -Math.PI * 0.5 + R.range(-1.2, 1.2);
          const sp = R.range(42, 138);
          const w = R.range(2.4, 4.4);
          panes.add({
            pts: [[-w, -w * 0.7], [w, -w * 0.5], [w * 0.7, w * 0.8], [-w * 0.6, w * 0.6]],
            x: X_ATK - 16 + R.range(-12, 12),
            y: -R.range(2, 10),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 18,
            a: R.range(0, TAU),
            va: R.range(-16, 16),
            f: R.range(0, TAU),
            vf: R.range(-14, 14),
            lit: R.range(0.65, 1.0),
            bounce: 0.35,
            life: R.range(0.28, 0.48),
          });
        }
        // Billowing cloud of crystalline snow-mist (`化作一团晶莹雪雾消散`) rising & vanishing cleanly before 12.00s!
        for (let i = 0; i < 34; i++) {
          const ox = X_ATK - 16 + R.range(-18, 18);
          const oy = -R.range(1, 10);
          if (i < 16) {
            ps.spawn(P.VAPOUR, ox, oy, R.range(-28, 28), -R.range(12, 36), R.range(0.32, 0.54), i % 2 ? WHITE : ICE[6], R.range(2.0, 3.4));
          } else {
            const a = -Math.PI * 0.5 + R.range(-1.2, 1.2), sp = R.range(35, 125);
            ps.spawn(
              i % 4 === 0 ? P.STAR : P.SPARK,
              ox,
              oy,
              Math.cos(a) * sp,
              Math.sin(a) * sp - 12,
              R.range(0.24, 0.48),
              i % 2 ? WHITE : ICE[5],
              i % 4 === 0 ? R.range(0.9, 1.45) : 1,
            );
          }
        }
      }

      ps.update(dt);
      bits.update(dt);
      panes.update(dt);
      lights.update(dt);
      // Guarantee zero lingering particles/shards/panes at `t = 12.0s`!
      endBy(t, T_END, ps, bits, panes);
    },

    drawBack(p, tt) {
      if (tt >= T_END) return;

      // 1. Ground shadow tracking the penguin & magic ice-cup across all 5 stages
      if (tt < T_STATUE_SHATTER) {
        let shX = X_IDLE, shRx = 16;
        if (tt >= T_CURL0 && tt < T_ATK) {
          shX = lerp(X_IDLE, X_ATK, ease.inOutSine(clamp((tt - T_CURL0) / (T_CURL1 - T_CURL0)))) + 10;
          shRx = 21;
        } else if (tt >= T_ATK) {
          const topU = smooth(T_TOPPLE0, T_STATUE_SHATTER, tt);
          shX = X_ATK - topU * 14;
          shRx = lerp(16, 25, topU);
        }
        shadow(p, shX, 2, shRx, 3.8, ICE[0], 0.45);
      }

      // 2. Stage 1 Idle: Ghostly Azure Cold Mist ("不断向外散发幽蓝寒气") billowing softly around the ice-cup!
      if (tt < T_QUIRK + 0.3) {
        const mistFade = 1 - smooth(T_QUIRK - 0.1, T_QUIRK + 0.3, tt);
        for (let m = 0; m < 8; m++) {
          const cyc = ((tt * 0.95 + m * 0.125) % 1);
          const side = m % 2 === 0 ? -1 : 1;
          const mx = X_IDLE + side * (8 + cyc * 24);
          const my = -10 + cyc * 7 + Math.sin(cyc * Math.PI * 2 + m) * 2;
          const mAlpha = Math.sin(cyc * Math.PI) * 0.65 * mistFade;
          drawFrostPuff(p, mx, my, 3.5 + cyc * 5.5, mAlpha, cyc, ICE, false);
        }
      }

      // 3. Stage 3 Move: TWIN SPARKLING CRYSTALLINE ICE-WAVE WAKES ("切出两道晶莹剔透的冰凌浪花轨迹")!
      if (tt >= T_CURL0 && tt < T_BLENDER_END + 0.45) {
        const curlProg = ease.inOutSine(clamp((tt - T_CURL0) / (T_CURL1 - T_CURL0)));
        const wakeEndX = lerp(X_IDLE, X_ATK, curlProg) + 2;
        const wakeFade = 1 - smooth(T_BLENDER_END - 0.10, T_BLENDER_END + 0.42, tt);

        if (wakeEndX > X_IDLE + 2 && wakeFade > 0.04) {
          // Two parallel crystal wave-ribbons (`far curling wake` & `near curling wake`) with undulating white-cyan foam crests!
          for (let wx = Math.round(X_IDLE); wx <= Math.round(wakeEndX); wx++) {
            const distFromCup = Math.max(0, wakeEndX - wx);
            const swell = Math.exp(-distFromCup / 42);
            const waveFar = Math.sin(wx * 0.34 - tt * 22) * (1.2 + swell * 1.8);
            const waveNear = Math.sin(wx * 0.31 - tt * 22 + 1.8) * (1.3 + swell * 2.0);
            const glint = 0.68 + 0.32 * Math.sin(wx * 0.45 - tt * 26);

            // Far crystalline curling wave (`curling up to y = -2..-5` right behind the ice block!)
            const yFarTop = Math.round(-2 - Math.max(0, waveFar) - swell * 2.2);
            for (let wy = yFarTop; wy <= 0; wy++) {
              const isCrest = wy <= yFarTop + 1;
              p.blend(wx, wy, isCrest ? (glint > 0.78 ? WHITE : ICE[6]) : ICE[4], (isCrest ? 0.90 : 0.65) * wakeFade);
            }

            // Translucent glassy ice-sheet mirror track between the two wakes (`y = 1..2`)
            p.blend(wx, 1, ICE[3], 0.36 * wakeFade);
            p.blend(wx, 2, ICE[3], 0.36 * wakeFade);

            // Near crystalline curling wave (`curling along y = +2..+4` with raised foamy ice crest!)
            const yNearTop = Math.round(2 - Math.max(0, waveNear * 0.8) - swell * 1.6);
            for (let wy = yNearTop; wy <= 4; wy++) {
              const isCrest = wy <= yNearTop + 1;
              p.blend(wx, wy, isCrest ? (glint > 0.74 ? WHITE : ICE[6]) : ICE[4], (isCrest ? 0.94 : 0.72) * wakeFade);
            }

            if ((wx % 9) === 0 && swell > 0.25 && wakeFade > 0.5) {
              sparkle(p, wx, yFarTop, 2, WHITE, ICE[5], 0.55 * swell * wakeFade);
            }
          }

          // Twin Energetic Crystalline Rooster-Tail Ice-Wave Plumes (`blade`) kicking directly off the rear corners of the gliding block!
          if (tt < T_CURL1 + 0.04) {
            const kick = 0.85 + 0.25 * Math.sin(tt * 38);
            // Upper/far rooster-tail ice-wave crest
            blade(p, wakeEndX - 1, -2, wakeEndX - 13 * kick, -11 * kick, 3.8, ICE, { white: Math.sin(tt * 38) > 0.7 });
            blade(p, wakeEndX - 6, -1, wakeEndX - 17 * kick, -7 * kick, 3.0, ICE, { dim: 1 });
            // Lower/near rooster-tail ice-wave crest
            blade(p, wakeEndX + 2, 3, wakeEndX - 12 * kick, -6 * kick, 4.2, ICE, { white: Math.cos(tt * 38) > 0.7 });
            blade(p, wakeEndX - 4, 3, wakeEndX - 16 * kick, -2 * kick, 3.2, ICE, {});
          }
        }
      }

      // 4. Stage 4 Target Frosted Rime Crust along the floor (`x = 120..220`)!
      if (tt >= T_BLENDER_END + 0.14 && tt < T_KO + 0.35) {
        const rimeFade = smooth(T_BLENDER_END + 0.14, T_BLENDER_END + 0.45, tt) * (1 - smooth(T_STORM_END, T_KO + 0.32, tt));
        if (rimeFade > 0.04) {
          for (let rx = 120; rx <= 220; rx++) {
            const env = Math.sin(((rx - 120) / 100) * Math.PI);
            p.blend(rx, 0, WHITE, 0.75 * rimeFade * env);
            p.blend(rx, 1, ICE[5], 0.65 * rimeFade * env);
            p.blend(rx, 2, ICE[3], 0.45 * rimeFade * env);
          }
        }
      }

      // 5. Stage 4 Blinding Ice-Blue Frost Blender Vortex — Funnel Body & Back Helical Ribbons (`blizzard-vortex.js` recipe)!
      if (tt >= T_ATK + 0.06 && tt < T_BLENDER_END + 0.18) {
        const vEnv = smooth(T_ATK + 0.06, T_ATK + 0.20, tt) * (1 - smooth(T_BLENDER_END - 0.04, T_BLENDER_END + 0.18, tt));
        if (vEnv > 0.04) {
          const vH = 62 * vEnv;
          // Rim-brightened translucent frost-cyclone funnel body rising directly out of the spinning magic ice-cup!
          for (let hy = 0; hy <= Math.round(vH); hy++) {
            const k = hy / Math.max(1, vH);
            const hw = (9.5 + 17.5 * Math.pow(k, 1.08)) * vEnv;
            const sway = Math.sin(k * 5.2 - tt * 24) * 2.2 * k;
            const wy = -16 - hy;
            const x0 = Math.round(X_ATK + sway - hw), x1 = Math.round(X_ATK + sway + hw);
            for (let wx = x0; wx <= x1; wx++) {
              const edge = Math.abs((wx - (X_ATK + sway)) / Math.max(1, hw));
              const rimAlpha = (0.20 + 0.48 * edge * edge) * (1 - k * 0.28) * vEnv;
              p.blend(wx, wy, edge > 0.78 ? ICE[6] : ICE[4], rimAlpha);
            }
          }
          // Back half of 6 thick helical frost-tornado ribbons
          for (let b = 0; b < 6; b++) {
            for (let s = 0; s < 28; s++) {
              const k = s / 27;
              const hy = k * vH;
              const hw = (9.5 + 18.0 * Math.pow(k, 1.08)) * vEnv;
              const a = k * 7.5 - tt * 26 + (b / 6) * TAU;
              if (Math.sin(a) >= 0) continue;
              const sway = Math.sin(k * 5.2 - tt * 24) * 2.2 * k;
              const vx = X_ATK + sway + Math.cos(a) * hw;
              const vy = -16 - hy + Math.sin(a) * hw * 0.22;
              p.blend(vx, vy, ICE[5], 0.72 * (1 - k * 0.25) * vEnv);
              p.blend(vx, vy - 1, ICE[4], 0.50 * (1 - k * 0.25) * vEnv);
            }
          }
        }
      }

      ps.draw(p, "back");
    },

    draw(p, tt) {
      if (tt >= T_END) return;

      lights.draw(p);

      // =========================================================================
      // CHUBBY PENGUIN & GIANT MAGIC ICE-BLOCK CUP ACROSS ALL 5 STAGES (0..11.34s)
      // =========================================================================
      if (tt < T_STATUE_SHATTER) {
        const st = {
          pivotX: X_IDLE,
          pivotY: 0,
          tiltAngle: 0,
          pivotOffY: 0,
          duckDepth: 0,
          spinPhase: 0,
          flipperMode: "pat",
          eyeMode: "normal",
          beakOpen: 0,
          hasHeadCherry: true,
          cupIntact: true,
          cupGlow: 1.0,
          freezeAmt: 0,
          curlingHeadLift: 0,
        };
        let crackReach = 0;

        if (tt < T_QUIRK) {
          // ---------------------------------------------------------------------
          // STAGE 1 IDLE (0.00..2.35s): 5 lively cycles of flipper-patting & snowflakes!
          // ---------------------------------------------------------------------
          const ph = (tt / T_QUIRK) * TAU * 5;
          st.pivotY = -Math.abs(Math.sin(ph * 0.5)) * 1.4;
          st.tiltAngle = Math.sin(ph * 0.5) * 0.04;
          st.cupGlow = 0.88 + 0.12 * Math.sin(ph);
        } else if (tt < T_MOVE) {
          // ---------------------------------------------------------------------
          // STAGE 2 ECO QUIRK (2.35..5.20s):
          // Pluck Cherry -> 3x Escalating Soccer Rim-Juggles -> High Flipper Spike -> Chomp -> Brain-Freeze Shiver & Ice-Chip Breath!
          // ---------------------------------------------------------------------
          st.hasHeadCherry = tt < T_PLUCK || tt >= 5.02;

          if (tt < T_JUGGLE0) {
            st.flipperMode = "pluck";
            if (tt >= T_PLUCK) {
              const uDrop = seg(tt, T_PLUCK, T_JUGGLE0);
              const cx = lerp(X_IDLE + 1, X_IDLE + 9.2, uDrop);
              const cy = lerp(-31, -18, ease.inQuad(uDrop));
              drawFrozenCherry(p, cx, cy, uDrop * 1.5, CH, ICE);
            }
          } else if (tt < T_JUGGLE1) {
            // 3 Escalating Soccer-Juggle Bounces right on the front rim of the magic ice-cup (`2.62..3.52s`: 13px -> 20px -> 28px)!
            st.flipperMode = "juggle";
            const uJug = (tt - T_JUGGLE0) / (T_JUGGLE1 - T_JUGGLE0);
            const bIdx = uJug < 0.30 ? 0 : uJug < 0.63 ? 1 : 2;
            const bLocal = bIdx === 0 ? uJug / 0.30 : bIdx === 1 ? (uJug - 0.30) / 0.33 : (uJug - 0.63) / 0.37;
            const heights = [14, 21, 29];
            const arcH = Math.sin(bLocal * Math.PI) * heights[bIdx];
            st.tiltAngle = Math.sin(bLocal * TAU) * 0.09;
            st.pivotY = -Math.abs(Math.sin(bLocal * Math.PI)) * 2.2;

            // Crisp frost impact ring right on the ice-cup rim each time the cherry bounces!
            if (bLocal < 0.28) {
              const kR = 1 - bLocal / 0.28;
              drawFrostRing(p, X_IDLE + 9.5, -17.0, 3 + (1 - kR) * 8, 1.5 + (1 - kR) * 3.5, WHITE, ICE[5], kR * 0.85);
            }
            drawFrozenCherry(p, X_IDLE + 9.5, -18.0 - arcH, uJug * TAU * 3.5, CH, ICE);
          } else if (tt < T_CHOMP) {
            // Flipper spikes the red cherry HIGH into the air (`y = -18 -> -92 -> -24`) & penguin opens beak wide!
            const uSpike = seg(tt, T_JUGGLE1, T_CHOMP);
            st.flipperMode = uSpike < 0.25 ? "pluck" : "pat";
            st.eyeMode = "up";
            st.beakOpen = smooth(0.42, 0.85, uSpike);
            st.tiltAngle = -0.10 * Math.sin(uSpike * Math.PI);
            const cx = lerp(X_IDLE + 9.5, X_IDLE + 6.5, uSpike);
            const cy = lerp(-18, -24, uSpike) - Math.sin(uSpike * Math.PI) * 68;
            if (uSpike < 0.85) {
              drawIceSlipstream(p, cx, cy + 12 * (uSpike < 0.5 ? 1 : -1), cx, cy, 1.1, WHITE, ICE[6], ICE[4], 0.72);
            }
            drawFrozenCherry(p, cx, cy, uSpike * TAU * 4, CH, ICE);
          } else {
            // CHOMP (`4.14s`) -> Violent Brain-Freeze Shiver (`4.16..4.78s`) + Ice-Chip White Breath Puff (`4.46..5.16s`)!
            const qAge = tt - T_CHOMP;
            if (qAge < 0.12) {
              const kBite = 1 - qAge / 0.12;
              flare(p, X_IDLE + 7, -23, 16 * kBite, 0.82 * kBite, [WHITE, ICE[6], CH[3]]);
            }
            const shiverAmt = 1 - smooth(0.52, 0.90, qAge);
            st.pivotX = X_IDLE + Math.sin(tt * 135) * 2.5 * shiverAmt;
            st.pivotY = -Math.abs(Math.sin(tt * 75)) * 1.9 * shiverAmt;
            st.eyeMode = qAge < 0.86 ? "shiver" : "normal";
            st.flipperMode = "pat";
            st.beakOpen = smooth(0.28, 0.40, qAge) * (1 - smooth(0.86, 1.00, qAge)) * 0.95;
            st.freezeAmt = Math.sin(clamp(qAge / 0.36) * Math.PI) * 0.42;
          }
        } else if (tt < T_ATK) {
          // ---------------------------------------------------------------------
          // STAGE 3 MOVE (5.20..7.55s): CREATIVE "HIGH-SPEED CURLING" GAIT!
          // Flops 90 deg forward onto floor -> glides silky-fast with cute head craned forward (`+X`) & both flippers rowing!
          // ---------------------------------------------------------------------
          if (tt < T_CURL0) {
            // "啪叽!" Hop & flop 90 deg forward onto the ground (`5.20..5.44s`)!
            const uFlop = seg(tt, T_MOVE, T_CURL0);
            st.pivotX = lerp(X_IDLE, X_IDLE + 4, uFlop);
            st.pivotY = -Math.sin(uFlop * Math.PI) * 7 - uFlop * 11.2;
            st.tiltAngle = ease.inBack(uFlop, 1.2) * (Math.PI * 0.5);
            st.curlingHeadLift = smooth(0.35, 1.0, uFlop);
            st.eyeMode = "fierce";
          } else if (tt < T_CURL1) {
            // 1.92s SUSTAINED HIGH-SPEED CURLING SLIDE (`5.44..7.36s`)!
            const uCurl = seg(tt, T_CURL0, T_CURL1);
            st.pivotX = lerp(X_IDLE + 4, X_ATK, ease.inOutSine(uCurl));
            st.pivotY = -11.2 - Math.abs(Math.sin(tt * 24)) * 0.55;
            st.tiltAngle = Math.PI * 0.5 + Math.sin(tt * 24) * 0.025;
            st.curlingHeadLift = 1.0;
            st.flipperMode = "row";
            st.eyeMode = "fierce";

            // Sleek icy speed-lines streaming off the gliding curling block!
            drawIceSlipstream(p, st.pivotX - 26, -18, st.pivotX - 3, -18, 1.25, WHITE, ICE[6], ICE[4], 0.84);
            drawIceSlipstream(p, st.pivotX - 22, -9, st.pivotX - 2, -9, 1.05, WHITE, ICE[5], ICE[3], 0.76);
          } else {
            // Pop upright at `X_ATK` (`7.36..7.55s`)!
            const uUp = seg(tt, T_CURL1, T_ATK);
            st.pivotX = X_ATK;
            st.pivotY = lerp(-11.2, 0, ease.outBack(uUp, 1.5)) - Math.sin(uUp * Math.PI) * 6;
            st.tiltAngle = lerp(Math.PI * 0.5, 0, ease.outCubic(uUp));
            st.curlingHeadLift = 1 - ease.outCubic(uUp);
          }
        } else if (tt < T_KO) {
          // ---------------------------------------------------------------------
          // STAGE 4 ATTACK (7.55..10.10s):
          // Duck into Magic Ice-Cup -> High-Speed Blender Spin + Blinding Frost Tornado -> 1.70s Shotgun-Blizzard Storm!
          // ---------------------------------------------------------------------
          st.pivotX = X_ATK;
          if (tt < T_BLENDER_END) {
            // 0.65s High-Speed Vitamix Blender Spin inside upright magic ice-cup!
            const uSpin = seg(tt, T_ATK, T_BLENDER_END);
            st.duckDepth = smooth(0.0, 0.20, uSpin) * 0.96;
            st.hasHeadCherry = uSpin < 0.16;
            st.spinPhase = (tt - T_ATK) * 45;
            st.pivotX = X_ATK + Math.sin(tt * 125) * 1.5;
            st.cupGlow = 1.45;
          } else if (tt < T_STORM_END) {
            // Tilt giant magic ice-cup forward (`+1.18 rad`) like an arcane ice-blunderbuss & blast 52 razor ice blades!
            const uAim = smooth(T_BLENDER_END, T_BLENDER_END + 0.10, tt);
            const recoil = Math.sin((tt - T_BLENDER_END) * 68);
            st.tiltAngle = lerp(0, 1.18, uAim);
            st.pivotY = lerp(0, -9.5, uAim);
            st.pivotX = X_ATK - 2.2 * uAim + recoil * 1.6;
            st.duckDepth = 0.80; // Tucked deep inside the glowing crystal cannon barrel!
            st.hasHeadCherry = false;
            st.cupGlow = 1.50;
          } else {
            // Rock upright & pop cute head + cherry right back out after the storm (`9.90..10.10s`)!
            const uRec = seg(tt, T_STORM_END, T_KO);
            st.tiltAngle = lerp(1.18, 0, ease.outCubic(uRec));
            st.pivotY = lerp(-9.5, 0, ease.outCubic(uRec));
            st.duckDepth = lerp(0.80, 0, uRec);
            st.hasHeadCherry = uRec > 0.35;
          }
        } else {
          // ---------------------------------------------------------------------
          // STAGE 5 KO (10.10..11.34s):
          // Magic Ice-Cup Cracks & Shatters -> Penguin Freezes into Translucent Blue Statue -> -90 deg Backward Topple!
          // ---------------------------------------------------------------------
          st.pivotX = X_ATK;
          st.cupIntact = tt < T_CUP_SHATTER;

          if (tt < T_CUP_SHATTER) {
            // Cracks race over the giant magic ice-cup & its cold glow flickers out!
            const uCr = seg(tt, T_KO, T_CUP_SHATTER);
            crackReach = uCr * 28;
            st.pivotX = X_ATK + Math.sin(tt * 120) * 1.5;
            st.cupGlow = (1 - uCr) * 0.8;
            st.eyeMode = "shiver";
          } else if (tt < T_TOPPLE0) {
            // Penguin stands bare-footed while runaway cold freezes it into a rigid translucent blue ice statue!
            const uFrz = seg(tt, T_CUP_SHATTER, T_CUP_SHATTER + 0.22);
            st.freezeAmt = uFrz;
            st.flipperMode = "frozen";
            st.eyeMode = "frozen";
            st.pivotX = X_ATK + (1 - uFrz) * Math.sin(tt * 110) * 1.5;
          } else {
            // Rigid stiff-statue `-90 deg` backward topple pivoting cleanly around its frozen heels!
            const uTop = seg(tt, T_TOPPLE0, T_STATUE_SHATTER);
            const fallEase = ease.inQuad(uTop);
            st.freezeAmt = 1.0;
            st.flipperMode = "frozen";
            st.eyeMode = "frozen";
            st.tiltAngle = -fallEase * (Math.PI * 0.5);
            st.pivotY = -8.5 * Math.sin(-st.tiltAngle);
          }
        }

        // Draw the Chubby Penguin & Giant Transparent Magic Ice-Cup!
        drawPenguinAndMagicCup(p, st, ICE, PG, CH, cupCracks, crackReach, tt);

        // Flash bright white fracture lines across the fallen blue ice statue right on ground impact (`11.27..11.34s`)!
        if (tt >= T_STATUE_SHATTER - 0.07) {
          const uImp = seg(tt, T_STATUE_SHATTER - 0.07, T_STATUE_SHATTER);
          drawFractures(p, cupCracks, uImp * 26, ICE, { ox: X_ATK - 16, oy: -4, hot: true, a: 1 });
        }
      }

      // =========================================================================
      // STAGE 1 DRIFTING 6-ARMED SNOWFLAKES (`ice/_lib.js` `snowflake`)
      // =========================================================================
      if (tt < T_QUIRK + 0.4) {
        for (const fl of idleFlakes) {
          const age = tt - fl.t0;
          if (age < 0 || age >= fl.life) continue;
          const k = age / fl.life;
          const fade = Math.sin(k * Math.PI);
          const fx = fl.ox + fl.vx * age + Math.sin(age * 7 + fl.rot0) * 2.5;
          const fy = fl.oy + fl.vy * age;
          snowflake(p, fx, fy, fl.r, fl.rot0 + fl.vrot * age, fl.design, ICE, { a: fade > 0.45 ? 1 : 0.6, hot: Math.max(0, Math.sin(age * 14)) });
        }
      }

      // =========================================================================
      // STAGE 2 QUIRK: BILLOWING WHITE BREATH PUFF WITH FACETED ICE CHIPS (`4.46..5.18s`)
      // =========================================================================
      if (tt >= 4.46 && tt < T_MOVE) {
        for (let i = 0; i < breathPuffs.length; i++) {
          const bp = breathPuffs[i];
          const age = tt - (bp.t0 - 0.04);
          if (age < 0 || age >= bp.life) continue;
          const k = age / bp.life;
          const dist = bp.spd * 1.15 * age * (1 - 0.30 * k);
          const bx = X_IDLE + 10.5 + Math.cos(bp.ang) * dist;
          const by = -21 + Math.sin(bp.ang) * dist + 7 * k * k;
          const alpha = Math.sin(k * Math.PI) * 0.94;
          drawFrostPuff(p, bx, by, 2.5 + bp.rMax * 1.15 * Math.pow(k, 0.68), alpha, k, ICE, true);

          // Crisp glinting faceted diamond ice chips ("吐出一口带冰碴的白气") shooting & clinking inside the white breath cloud!
          if (k < 0.92) {
            const chipX = Math.round(bx + 2.5 + Math.cos(i * 2.3) * 2);
            const chipY = Math.min(-1, Math.round(by - 0.5 + Math.sin(i * 1.9) * 2 + k * 5));
            p.px(chipX, chipY, WHITE);
            p.px(chipX + 1, chipY, ICE[6]);
            p.px(chipX, chipY - 1, ICE[5]);
            p.px(chipX - 1, chipY, ICE[2]);
            p.px(chipX, chipY + 1, ICE[3]);
          }
        }
      }

      // =========================================================================
      // STAGE 4 BLENDER VORTEX (FRONT) + SHOTGUN-BLIZZARD ICE-BLADE STORM,
      // ICE-BLUE AIR-SPLITTING SPEARS, & DENSE ICE-PILLAR HIT DETONATIONS!
      // =========================================================================
      if (tt >= T_ATK + 0.06 && tt < T_BLENDER_END + 0.18) {
        // Front half of the blinding Ice-Blue Frost Tornado Vortex ("卷起刺眼的冰蓝寒霜漩涡")!
        const vEnv = smooth(T_ATK + 0.06, T_ATK + 0.20, tt) * (1 - smooth(T_BLENDER_END - 0.04, T_BLENDER_END + 0.18, tt));
        if (vEnv > 0.04) {
          const vH = 62 * vEnv;
          p.glow(X_ATK, -28, 46 * vEnv, ICE[5], 0.58 * vEnv);
          p.glow(X_ATK, -16, 22 * vEnv, WHITE, 0.45 * vEnv);

          // Spinning frost-cyclone collar ring right around the magic ice-cup rim!
          drawFrostRing(p, X_ATK, -16.5, 13 * vEnv, 3.8 * vEnv, WHITE, ICE[6], 0.90 * vEnv);

          // 6 thick blazing white-cyan front helical tornado ribbons whipping upward!
          for (let b = 0; b < 6; b++) {
            for (let s = 0; s < 28; s++) {
              const k = s / 27;
              const hy = k * vH;
              const hw = (9.5 + 18.0 * Math.pow(k, 1.08)) * vEnv;
              const a = k * 7.5 - tt * 26 + (b / 6) * TAU;
              if (Math.sin(a) < 0) continue; // front half!
              const sway = Math.sin(k * 5.2 - tt * 24) * 2.2 * k;
              const vx = X_ATK + sway + Math.cos(a) * hw;
              const vy = -16 - hy + Math.sin(a) * hw * 0.22;
              const colCore = (b & 1) === 0 ? WHITE : ICE[6];
              p.blend(vx, vy, colCore, 0.95 * (1 - k * 0.20) * vEnv);
              p.blend(vx, vy - 1, ICE[5], 0.78 * (1 - k * 0.22) * vEnv);
              p.blend(vx + 1, vy, ICE[6], 0.65 * (1 - k * 0.25) * vEnv);
            }
          }

          // Orbiting 6-armed snowflakes whipped around the outer funnel!
          for (let f = 0; f < 5; f++) {
            const fk = 0.15 + f * 0.18;
            const fa = tt * 18 + f * 1.4;
            if (Math.sin(fa) >= -0.1) {
              const rad = (10 + 18 * fk) * vEnv + 3.5;
              snowflake(
                p,
                X_ATK + Math.cos(fa) * rad,
                -17 - fk * vH,
                3.4,
                fa,
                flakeDesigns[f % flakeDesigns.length],
                ICE,
                { hot: 0.8 },
              );
            }
          }
        }
      }

      if (tt >= T_BLENDER_END && tt < T_KO + 0.12) {
        const mouthX = X_ATK + 16, mouthY = -17;

        // 1. Muzzle Blizzard Cone, Frost Shock-Rings, & 9 Bold Ice-Blue Air-Splitting Spears ("冰蓝寒光破空线")!
        if (tt < T_STORM_END) {
          const volleyPulse = ((tt - T_BLENDER_END) * 12) % 1;
          flare(p, mouthX + 2, mouthY, 20 * (1 - volleyPulse * 0.4), 0.75, [WHITE, ICE[6], ICE[4]]);
          drawFrostRing(
            p,
            mouthX + 5 + volleyPulse * 16,
            mouthY,
            4 + volleyPulse * 5,
            11 + volleyPulse * 13,
            WHITE,
            ICE[5],
            (1 - volleyPulse) * 0.85,
          );

          // Swirling blizzard snow-puffs roaring out of the ice-cup mouth!
          for (let bp = 0; bp < 7; bp++) {
            const bCyc = ((tt - T_BLENDER_END) * 5.5 + bp * 0.143) % 1;
            const bAng = ((bp % 3) - 1) * 0.14;
            const bx = mouthX + Math.cos(bAng) * bCyc * 88;
            const by = mouthY + Math.sin(bAng) * bCyc * 88;
            drawFrostPuff(p, bx, by, 3.5 + bCyc * 7.5, Math.sin(bCyc * Math.PI) * 0.55, bCyc, ICE, true);
          }

          // 9 Razor-Sharp Ice-Blue Air-Splitting Slipstream Spears ("冰晶飞刃齐射时的冰蓝寒光破空线")!
          for (let li = 0; li < 9; li++) {
            const lineCyc = ((tt - T_BLENDER_END) * 9.5 + li * 0.111) % 1;
            const angL = ((li % 5) - 2) * 0.064 + Math.sin(li * 2.1) * 0.018;
            const startD = lerp(5, 108, lineCyc);
            const lenL = lerp(44, 72, Math.sin(lineCyc * Math.PI));
            const lx0 = mouthX + Math.cos(angL) * startD;
            const ly0 = mouthY + Math.sin(angL) * startD + (li - 4) * 3.1;
            const lx1 = lx0 + Math.cos(angL) * lenL;
            const ly1 = ly0 + Math.sin(angL) * lenL;
            const lAlpha = Math.sin(lineCyc * Math.PI) * 0.95;
            const thick = li % 2 === 0 ? 1.70 : 1.15;
            drawIceSlipstream(p, lx0, ly0, lx1, ly1, thick, WHITE, li % 3 === 0 ? ICE[6] : ICE[5], ICE[3], lAlpha);
          }
        }

        // 2. 52 Spinning Razor Ice-Crystal Blades & Dense Faceted Ice-Pillar Hit Detonations!
        for (let i = 0; i < NUM_BLADES; i++) {
          const b = iceBlades[i];
          if (tt >= b.tFire && tt < b.tHit) {
            const uF = (tt - b.tFire) / b.flightDur;
            const bx = lerp(b.mx, b.hx, uF);
            const by = lerp(b.my, b.hy, uF);
            drawSpinningIceBlade(p, bx, by, b.spin0 + (tt - b.tFire) * b.vSpin, b.ang, ICE, i);
          } else if (tt >= b.tHit) {
            const hitAge = tt - b.tHit;
            if (hitAge < b.hitDur) {
              drawIcePillarDetonation(p, b, hitAge, ICE);
            }
          }
        }
      }

      // =========================================================================
      // STAGE 5 KO SHATTER FLASH & CRYSTALLINE SNOW-MIST DISSOLUTION (`11.34..11.95s`)
      // =========================================================================
      if (tt >= T_CUP_SHATTER && tt < T_CUP_SHATTER + 0.14) {
        const kCup = 1 - (tt - T_CUP_SHATTER) / 0.14;
        flare(p, X_ATK, -8, 22 * kCup, 0.85 * kCup, [WHITE, ICE[6], ICE[4]]);
      }

      if (tt >= T_STATUE_SHATTER) {
        const mistAge = tt - T_STATUE_SHATTER;
        const mistDur = T_END - 0.06 - T_STATUE_SHATTER;
        if (mistAge < mistDur) {
          const uM = mistAge / mistDur;
          if (uM < 0.28) {
            const kS = 1 - uM / 0.28;
            flare(p, X_ATK - 16, -6, 28 * kS, 0.90 * kS, [WHITE, ICE[6], ICE[4]]);
            drawFrostRing(p, X_ATK - 16, -5, 8 + 28 * ease.outCubic(uM / 0.28), 4 + 12 * ease.outCubic(uM / 0.28), WHITE, ICE[5], kS * 0.85);
          }
          // Soft billowing snow-mist cloud + twinkling snowflakes fading smoothly to 0 before 12.00s!
          const mFade = Math.sin(Math.pow(uM, 0.7) * Math.PI);
          for (let m = 0; m < 9; m++) {
            const angM = -Math.PI * 0.5 + ((m - 4) / 4) * 1.15;
            const dM = uM * (18 + (m % 3) * 10);
            const mx = X_ATK - 16 + Math.cos(angM) * dM * 1.4;
            const my = -6 + Math.sin(angM) * dM * 0.7 - uM * 10;
            drawFrostPuff(p, mx, my, 4.5 + uM * 7.5, mFade * 0.72, uM, ICE, true);
            if (m % 2 === 0 && uM < 0.86) {
              snowflake(p, mx, my - 4, 3.0 * (1 - uM * 0.4), tt * 3 + m, flakeDesigns[m % flakeDesigns.length], ICE, { a: mFade > 0.4 ? 1 : 0.5, hot: 1 - uM });
            }
          }
        }
      }

      // Draw tumbling `Panes` ice blocks/shards & `Bits` splinters + front particles!
      panes.draw(p, ICE);
      bits.draw(p);
      ps.draw(p, "front");
    },
  };
}
