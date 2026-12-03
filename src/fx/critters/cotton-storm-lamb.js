// Cotton-Cloud Storm Lamb (`critters/cotton-storm-lamb` — 棉云雷雨羊小怪物特效):
// Six sustained, looping/multi-beat action states across 12.0s (30fps, ground):
// 1. 【待机 Idle (0.00..1.85s)】: A plump, prominent chubby lamb covered in lush snowy-white cotton-cloud
//    fleece hovers mid-air with all four cloven hooves floating above subtle static glints; its warm creamy
//    lamb face has droopy ears, rosy cheeks, and two bold curved lightning-bolt horns, a mini dark raincloud
//    above its back continuously drizzles fine rain, and blue-white sparks pop from its fleece tips.
// 2. 【奇妙小动作 Eco Quirk (1.85..4.35s)】: Bounces in place 3 times like a spring — shaking a plump white
//    cloud puff out of its wool on each hop — curls up on the cloud cushion snoring fast asleep as a big
//    crackling thunder bubble inflates from its nose, POPs awake frizzing its entire wool into a giant spiky
//    static puffball, and dizzily shakes its head to settle back down.
// 3. 【移动 Move (4.35..6.45s)】: Creative "Cloud Roly-Poly Ball" ("云朵滚滚球") looping gait — tucks into a
//    big round fluffy cotton ball rolling briskly forward across 3 full revolutions; once every revolution all
//    four hooves pop boldly out to kick off the ground, leaving a shimmering raindrop & electric wheel-rut.
// 4. 【普通攻击 Basic Attack (6.45..7.95s)】: Lowers its head and charges straight forward twice to butt the
//    front target directly with its curved horns — plain, grounded, and direct with ONLY a tiny pinch of
//    horn-tip sparks on contact and zero flashy extra effects.
// 5. 【技能攻击 Skill Attack (7.95..10.35s)】: Fluffs and expands its cotton wool into a colossal, boiling dark
//    cumulonimbus supercell rumbling with internal lightning (while the radiant storm-charged lamb stays
//    clearly visible at the front heart of its storm-wool!), unleashing a torrential diagonal barrage of
//    blue-white lightning bolts & crystalline hailstones with electric air-splitting lines ("蓝白电光破空线")
//    and dense target thunderstorm explosions.
// 6. 【倒地 KO (10.35..12.00s)】: Overhead storm cloud goes "pffft!", dumps its last rainwater, and shrinks into
//    a tiny grey cloud; the lamb's fleece turns toasted golden-yellow & curly as it topples stiffly onto its
//    back with all four hooves pointing skyward ("四蹄朝天"), finally dissolving into a gently spreading white
//    cloud and stray fading static sparks before 12.0s.

import {
  Particles,
  Bits,
  Lights,
  P,
  B,
  Rng,
  rng,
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
import { VOLT, PLASMA, zigzag, stroke, crackle, scorch } from "../lightning/_lib.js";
import { Panes, endBy } from "../ice/_lib.js";
import { spikes, star } from "../impacts/_lib.js";

export const meta = {
  name: "Cotton storm lamb",
  desc: "Hovering cotton-cloud lamb with lightning horns & mini raincloud hops onto cloud puffs, snores a thunder bubble, cloud-rolls, horn-butts, storms hail & bolts, then poofs.",
  tags: ["critter", "monster", "lamb", "sheep", "cloud", "lightning", "storm", "rain", "hail", "cute", "one-shot"],
  size: [308, 166],
  origin: [100, 120],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 7-step Lush Snowy Cotton-Cloud Fleece ramp (crisp indigo rim -> sky-blue wool folds -> pure white)
    palette: ["#1b2442", "#3e558c", "#7494d4", "#b2cef5", "#e0f1ff", "#f6fbff", "#ffffff"],
    // 8-step Electric Blue-White Lightning Bolt & Spark ramp
    volt: VOLT,
    // 7-step Boiling Cumulonimbus Storm-Cloud ramp (`storm-cloud.js` slate-violet ramp with crisp silver rim)
    storm: ["#0d0b1c", "#1b1736", "#2c2752", "#413b73", "#5b5596", "#7e7ab8", "#acb0e6"],
    // 5-step Crystalline Hailstone & Raindrop ramp
    hail: ["#24385c", "#4b6fa3", "#82b4e8", "#c9ecff", "#ffffff"],
    seed: 29,
  },
};

// =============================================================================
// 6-STAGE TIMELINE CONSTANTS (every state clearly sustained within 12.0s!)
// =============================================================================
const T_QUIRK = 1.85;         // 0.00..1.85s (56f): Stage 1 Idle — 3 hover cycles + drizzle + fleece sparks
const T_HOP_END = 2.66;       // 1.85..2.66s (24f): Stage 2A — 3 bouncy spring hops shaking out 3 plump cloud puffs
const T_BUBBLE_POP = 3.66;    // 2.66..3.66s (30f): Stage 2B — sleeps on cloud mattress snoring + big thunder bubble
const T_MOVE = 4.35;          // 3.66..4.35s (21f): Stage 2C — POP! giant spiky static wool + dizzy head-shake

const T_ROLL0 = 4.50;         // 4.35..4.50s: curls into big round fluffy cotton ball
const T_ROLL1 = 6.28;         // 4.50..6.28s (54f): Stage 3 Move — 3 full 360° "Cloud Roly-Poly" rolls + 4-hoof kicks!
const T_BASIC = 6.45;         // 6.28..6.45s: uncurls into hovering hero lamb at X_ATK

const T_SKILL = 7.95;         // 6.45..7.95s (45f): Stage 4 Basic Attack — 2 plain, weighty horn-butt lunges!

const T_SWELL_END = 8.55;     // 7.95..8.55s (18f): Stage 5A Skill — swells into giant boiling cumulonimbus supercell!
const T_BARRAGE_END = 10.18;  // 8.55..10.18s (49f): Stage 5B Skill — torrential lightning + hail barrage + impacts!
const T_KO = 10.35;           // 10.18..10.35s: brief post-storm hover

const T_LEAK_END = 10.68;     // 10.35..10.68s: Stage 6A KO — cloud leaks rain & shrinks grey; wool singed golden-curly
const T_TOPPLE_HIT = 11.02;   // 10.68..11.02s: Stage 6B KO — stiffly topples onto back, all 4 hooves skyward!
const T_DISSOLVE = 11.40;     // 11.02..11.40s: holds stiff upside-down 4-hooves-up KO pose under tiny grey cloud
const T_END = meta.duration;  // 11.40..12.00s: dissolves into spreading white cloud + stray sparks -> 0 at 12.0s

// Focused spatial layout on `[308, 166]` (`origin: [100, 120]`) so the lamb is BIG, centered & prominent!
const X_IDLE = -42;
const X_ATK = 2;
const N_ROLLS = 3;

const [CW, CH_CANVAS] = meta.size;
const [OX, OY] = meta.origin;
const X_MIN = -OX + 2, X_MAX = CW - OX - 3;
const Y_MIN = -OY + 2, Y_MAX = CH_CANVAS - OY - 3;

// High-Contrast Warm Creamy-Apricot Baby-Lamb Face & Hoof Palette (pops crisply against dark sky!)
const FACE_OUT = hex("#24141e");      // crisp dark espresso silhouette outline
const FACE_SHADE = hex("#c78858");    // warm caramel-almond cheek/jaw shade
const FACE_MID = hex("#f0be8d");      // warm creamy-apricot lamb skin
const FACE_LIT = hex("#ffe6c7");      // soft sunlit cream bridge highlight
const EAR_PINK = hex("#ff8ca8");      // rosy inner ear & cute sheep nose
const BLUSH_PINK = hex("#ff6b8e");    // vibrant rosy cheek blush
const HOOF_CUFF = hex("#d9a273");     // warm tan ankle above cloven hoof
const HOOF_DARK = hex("#382330");     // dark cocoa cloven hoof
const HOOF_RIM = hex("#7a5468");      // crisp highlight rim on hoof so legs pop on dark bg!

const HORN_GOLD_D = hex("#b86614");
const HORN_GOLD_M = hex("#ffba26");
const HORN_GOLD_L = hex("#fff078");

const SINGE_RAMP = [
  hex("#241408"),
  hex("#593414"),
  hex("#945b1f"),
  hex("#cc8a2e"),
  hex("#f2be54"),
  hex("#ffe694"),
];
const GREY_CLOUD = [
  hex("#232633"),
  hex("#3d4357"),
  hex("#5d6680"),
  hex("#8590ad"),
  hex("#b4bfd9"),
];
const MINI_STORM_RAMP = [
  hex("#161b36"),
  hex("#2d3969"),
  hex("#495d9e"),
  hex("#6f88cc"),
  hex("#a3bdf2"),
];

// Soft, scalloped cotton-cloud fleece Lobes `[ox, oy, rx, ry, isFrontCurl]` with small secondary motion!
const FLEECE_LOBES = [
  [0.0, 0.0, 15.4, 11.9, 0],     // softly rounded central cloud-wool torso
  [-10.4, -5.2, 8.9, 8.0, 0],    // upper-back rump puff
  [-1.2, -8.4, 9.8, 7.9, 0],     // fluffy crown-saddle puff
  [8.1, -5.8, 8.8, 7.7, 0],      // front shoulder puff
  [-14.2, 1.1, 7.3, 6.7, 0],     // rounded rear puff
  [-18.6, -2.8, 5.2, 4.8, 0],    // upturned cotton tail-pom
  [-8.2, 6.5, 8.2, 6.4, 1],      // lower-back cushion curl
  [1.1, 7.0, 8.8, 6.4, 1],       // round plush belly puff
  [9.8, 5.1, 7.9, 6.4, 1],       // soft chest bib puff
];

// Inner decorative wool-curl arcs `[cx, cy, r]` that give unmistakable sheep-fleece texture!
const WOOL_CURLS = [
  [-6.5, -1.5, 3.6],
  [1.5, -2.5, 3.8],
  [-1.8, 3.2, 3.4],
  [7.2, 2.2, 3.2],
  [-11.2, 1.8, 3.0],
];

// Towering Boiling Cumulonimbus Supercell Anvil Billows in Stage 5 (`extending over battlefield!`)
const ANVIL_LOBES = [
  [-18.0, -18.0, 19.0, 14.0],
  [2.0, -26.0, 25.0, 17.0],
  [26.0, -25.0, 24.0, 16.0],
  [48.0, -22.0, 21.0, 13.5],
  [68.0, -18.5, 17.0, 10.5],
  [-24.0, -5.0, 16.5, 11.5],
  [20.0, -8.0, 21.0, 13.0],
  [44.0, -8.5, 20.0, 12.0],
];

// Prominent Chubby Dorsal Mini Raincloud Lobes `[ox, oy, rx, ry]`
const MINI_CLOUD_LOBES = [
  [0.0, -1.5, 9.6, 6.4],
  [-8.2, 0.6, 6.8, 5.0],
  [8.2, 0.6, 6.8, 5.0],
  [-3.8, -4.4, 6.5, 5.0],
  [4.0, -4.2, 6.2, 4.8],
];

// =============================================================================
// PIXEL-ART PRIMITIVES
// =============================================================================

function safeGlow(p, x, y, r, col, k) {
  if (k <= 0.01) return;
  const maxR = Math.min(r, x - X_MIN, X_MAX - x, y - Y_MIN, Y_MAX - y);
  if (maxR > 2) p.glow(x, y, maxR, col, k);
}

// Crisp Tapered Blue-White Electric Air-Splitting Spear ("蓝白电光破空线")
function drawVoltSlipstream(p, x0, y0, x1, y1, maxHalfW, colCore, colMid, colOuter, alpha = 1) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 1 || alpha <= 0.03) return;
  const steps = Math.ceil(len * 1.5);
  const nx = -dy / len, ny = dx / len;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const bx = x0 + dx * u, by = y0 + dy * u;
    const hw = maxHalfW * Math.pow(u, 0.65) * (1 - 0.22 * Math.pow(u, 4));
    const a = alpha * Math.pow(u, 0.45);
    if (a <= 0.04) continue;
    const span = Math.ceil(hw + 0.5);
    for (let w = -span; w <= span; w++) {
      const aw = Math.abs(w);
      if (aw > hw + 0.35) continue;
      const px = Math.round(bx + nx * w), py = Math.round(by + ny * w);
      if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
      const c = aw <= 0.48 ? colCore : aw <= hw * 0.62 ? colMid : colOuter;
      if (a > 0.84 && aw <= 0.65) p.px(px, py, c);
      else p.blend(px, py, c, a * (1 - (aw / (hw + 0.8)) * 0.45));
    }
  }
}

// Draw a Plump Scalloped Cloud Cluster (overhead raincloud, Stage 2 sleep clouds, & Stage 6 wisps!)
function drawCloudCluster(p, cx, cy, scaleX, scaleY, ramp, alpha = 1, flashK = 0, flatBottom = false, flashCol = WHITE) {
  if (alpha <= 0.03 || scaleX <= 0.05 || scaleY <= 0.05) return;
  const padX = Math.ceil(17 * scaleX + 2), padY = Math.ceil(11 * scaleY + 2);
  const x0 = Math.max(X_MIN, Math.floor(cx - padX)), x1 = Math.min(X_MAX, Math.ceil(cx + padX));
  const y0 = Math.max(Y_MIN, Math.floor(cy - padY)), y1 = Math.min(Y_MAX, Math.ceil(cy + padY));
  const nR = ramp.length;

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const lx = (px - cx) / scaleX;
      const ly = (py - cy) / scaleY;
      if (flatBottom && ly > 3.8) continue;

      let minD2 = 99;
      for (let i = 0; i < MINI_CLOUD_LOBES.length; i++) {
        const [ox, oy, rx, ry] = MINI_CLOUD_LOBES[i];
        const dx = (lx - ox) / rx, dy = (ly - oy) / ry;
        const d2 = dx * dx + dy * dy;
        if (d2 < minD2) minD2 = d2;
      }
      if (minD2 > 1.17) continue;
      const minD = Math.sqrt(minD2);

      let col;
      if (minD > 0.89) {
        col = ramp[0];
      } else {
        const shade = clamp((-ly * 0.16 - lx * 0.03 + 0.54), 0, 1);
        const idx = 1 + Math.round(shade * (nR - 2));
        if (flashK > 0.20 && minD < 0.68) {
          col = flashK > 0.68 ? WHITE : flashCol;
        } else {
          col = ramp[clamp(idx, 1, nR - 1)];
        }
      }

      if (alpha >= 0.96) p.px(px, py, col);
      else p.blend(px, py, col, alpha);
    }
  }
}

// Draw a Bold, Prominent Curved Lightning-Bolt Horn ("羊角是两道弯弯的小闪电")!
function drawLightningHorn(p, hx, hy, baseAng, scale, voltRamp, chargeK = 0, dim = false, clampFloor = false) {
  const ca = Math.cos(baseAng), sa = Math.sin(baseAng);
  const tr = (lx, ly) => {
    const wx = hx + (lx * ca - ly * sa) * scale;
    const wy = hy + (lx * sa + ly * ca) * scale;
    return [wx, clampFloor ? Math.min(-1, wy) : wy];
  };

  // Bold 4-segment curved lightning-bolt horn (`~14px tall` at hero scale!)
  const pts = [
    tr(0.0, 0.0),
    tr(-3.2, -4.6),
    tr(1.4, -6.2),
    tr(-2.0, -11.0),
    tr(2.6, -13.6),
  ];

  const outCol = chargeK > 0.5 ? voltRamp[2] : FACE_OUT;
  const maxAllowedY = clampFloor ? 0 : Y_MAX;

  // Crisp dark silhouette pass
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, ay] = pts[s], [bx, by] = pts[s + 1];
    const steps = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
    const rad = s === 0 ? 2.1 : s < 3 ? 1.7 : 1.3;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const cx = lerp(ax, bx, u), cy = lerp(ay, by, u);
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (dx * dx + dy * dy <= rad * rad) {
            const px = Math.round(cx + dx), py = Math.round(cy + dy);
            if (px >= X_MIN && px <= X_MAX && py >= Y_MIN && py <= maxAllowedY) p.px(px, py, outCol);
          }
        }
      }
    }
  }

  // Luminous golden-lightning / cyan-white core pass!
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, ay] = pts[s], [bx, by] = pts[s + 1];
    const steps = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
    const thick = s < 2 ? 0.95 : 0.55;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const prog = (s + u) / (pts.length - 1);
      const cx = lerp(ax, bx, u), cy = lerp(ay, by, u);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx * dx + dy * dy > thick * thick + 0.1) continue;
          const px = Math.round(cx + dx), py = Math.round(cy + dy);
          if (px < X_MIN || px > X_MAX || py < Y_MIN || py > maxAllowedY) continue;
          let c;
          if (chargeK > 0.35) {
            c = (dx === 0 && dy === 0) || prog > 0.55 ? WHITE : voltRamp[5];
          } else if (dim) {
            c = prog > 0.6 ? HORN_GOLD_M : HORN_GOLD_D;
          } else {
            c = prog > 0.68 ? WHITE : prog > 0.32 ? HORN_GOLD_L : HORN_GOLD_M;
          }
          p.px(px, py, c);
        }
      }
    }
  }

  return pts[pts.length - 1];
}

// Draw One Warm-Legged Cloven Lamb Hoof (with high-contrast ankle cuff & hoof rim so all 4 hooves pop!)
function drawHoofLeg(p, x0, y0, ang, len, isNear = true, hoverSpark = false, V_RAMP = null, bend = 0) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const steps = Math.max(4, Math.ceil(len * 1.8));
  // Crisp dark outline pass
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const arc = Math.sin(u * Math.PI) * bend;
    const cx = x0 + ca * len * u - sa * arc, cy = y0 + sa * len * u + ca * arc;
    const r = u > 0.62 ? 1.8 : 1.55;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        const px = Math.round(cx + dx), py = Math.round(cy + dy);
        if (px >= X_MIN && px <= X_MAX && py >= Y_MIN && py <= Y_MAX) p.px(px, py, FACE_OUT);
      }
    }
  }
  // Warm cream-tan upper leg + crisp rim-lit cloven hoof tip!
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const arc = Math.sin(u * Math.PI) * bend;
    const cx = x0 + ca * len * u - sa * arc, cy = y0 + sa * len * u + ca * arc;
    const r = u > 0.62 ? 1.2 : 0.95;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        const px = Math.round(cx + dx), py = Math.round(cy + dy);
        if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
        let c;
        if (u <= 0.56) {
          c = isNear ? FACE_MID : HOOF_CUFF;
        } else {
          c = dx + dy < 0 ? HOOF_RIM : HOOF_DARK;
        }
        p.px(px, py, c);
      }
    }
  }
  // Subtle floating anti-gravity static ring right beneath hovering hooves in Idle ("四蹄悬浮在半空")!
  if (hoverSpark && V_RAMP) {
    const hx = Math.round(x0 + ca * (len + 1.8)), hy = Math.round(y0 + sa * (len + 1.8));
    if (hx >= X_MIN + 2 && hx <= X_MAX - 2 && hy >= Y_MIN && hy <= Y_MAX) {
      p.blend(hx - 1, hy, V_RAMP[5], 0.65);
      p.blend(hx, hy, WHITE, 0.80);
      p.blend(hx + 1, hy, V_RAMP[5], 0.65);
    }
  }
}

// Draw a Chunky Crystalline Faceted Hailstone ("冰雹弹幕")!
function drawHailstone(p, x, y, r, moveAng, HAIL) {
  safeGlow(p, x, y, r * 2.5, HAIL[3], 0.42);
  const ir = Math.ceil(r + 1);
  for (let dy = -ir; dy <= ir; dy++) {
    for (let dx = -ir; dx <= ir; dx++) {
      const d = Math.hypot(dx, dy) + 0.16 * (Math.abs(dx) + Math.abs(dy));
      if (d > r + 0.65) continue;
      const px = Math.round(x + dx), py = Math.round(y + dy);
      if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
      if (d > r - 0.35) p.px(px, py, HAIL[0]);
      else if (dx + dy <= -0.6) p.px(px, py, WHITE);
      else if (dx + dy <= 1.1) p.px(px, py, HAIL[3]);
      else p.px(px, py, HAIL[2]);
    }
  }
  const ca = Math.cos(moveAng), sa = Math.sin(moveAng);
  drawVoltSlipstream(p, x - ca * 16, y - sa * 16, x - ca * 2.5, y - sa * 2.5, 1.2, WHITE, HAIL[3], HAIL[2], 0.85);
}

// =============================================================================
// HERO CHARACTER RENDERER: SOFT, BOUNCY COTTON-CLOUD STORM LAMB!
// =============================================================================
function drawCottonStormLamb(p, st, W_RAMP, V_RAMP, S_RAMP, tt) {
  const {
    cx,
    cy,
    bodyRot = 0,
    scaleX = 1,
    scaleY = 1,
    headPitch = 0,
    headShakeX = 0,
    ballMode = 0,
    hoofKick = 0,
    frizzAmt = 0,
    stormAmt = 0,
    stormFlash = 0,
    singedAmt = 0,
    hoverPads = false,
    eyeMode = "normal",
    chargeK = 0,
    woolFlex = 0,
    earLag = 0,
    legFlex = 0,
  } = st;

  const ca = Math.cos(bodyRot), sa = Math.sin(bodyRot);
  const toWorld = (lx, ly) => {
    const sx = lx * scaleX, sy = ly * scaleY;
    return [cx + sx * ca - sy * sa, cy + sx * sa + sy * ca];
  };
  const toLocal = (wx, wy) => {
    const dx = wx - cx, dy = wy - cy;
    return [(dx * ca + dy * sa) / scaleX, (-dx * sa + dy * ca) / scaleY];
  };

  // ===========================================================================
  // LAYER 0: GIANT BOILING CUMULONIMBUS SUPERCELL BEHIND & ABOVE THE HERO LAMB!
  // (During Stage 5 Skill Attack, the lamb's outer wool billows out into a
  // colossal dark storm-cloud supercell WHILE the radiant storm-lamb itself
  // stays clearly visible & prominent in the foreground!)
  // ===========================================================================
  if (stormAmt > 0.04) {
    const sg = 0.55 + stormAmt * 0.85;
    const scx = cx + stormAmt * 6, scy = cy - stormAmt * 8;
    const bL = Math.ceil(44 * sg + 4), bR = Math.ceil(96 * sg + 4);
    const bU = Math.ceil(48 * sg + 4), bD = Math.ceil(20 * sg + 4);
    const sx0 = Math.max(X_MIN, Math.floor(scx - bL)), sx1 = Math.min(X_MAX, Math.ceil(scx + bR));
    const sy0 = Math.max(Y_MIN, Math.floor(scy - bU)), sy1 = Math.min(Y_MAX, Math.ceil(scy + bD));

    safeGlow(p, scx + 22 * stormAmt, scy - 12 * stormAmt, 48 * stormAmt, V_RAMP[4], (0.22 + 0.34 * stormFlash) * stormAmt);

    const activeAnvil = ANVIL_LOBES.map(([ox, oy, rx, ry], i) => {
      const boil = 1 + 0.08 * Math.sin(tt * 9 + i * 1.7);
      return [ox * sg, oy * sg, 1 / (rx * sg * boil), 1 / (ry * sg * boil)];
    });
    const flashSlotA = Math.floor(tt * 14) % activeAnvil.length;
    const flashSlotB = (flashSlotA + 3) % activeAnvil.length;

    for (let py = sy0; py <= sy1; py++) {
      for (let px = sx0; px <= sx1; px++) {
        const lx = px - scx, ly = py - scy;
        let minD2 = 99, bnx = 0, bny = -1, innerLit = 0;

        for (let i = 0; i < activeAnvil.length; i++) {
          const [ox, oy, irx, iry] = activeAnvil[i];
          const dx = (lx - ox) * irx, dy = (ly - oy) * iry;
          const d2 = dx * dx + dy * dy;
          if (d2 < minD2) {
            minD2 = d2;
            bnx = dx;
            bny = dy;
          }
          if (d2 < 0.90 && (i === flashSlotA || i === flashSlotB)) {
            innerLit = Math.max(innerLit, (1 - d2) * stormFlash);
          }
        }
        if (minD2 > 1.18) continue;
        let minD = Math.sqrt(minD2);
        if (ly > 11 * sg) minD += (ly - 11 * sg) * 0.35;
        if (minD > 1.05) continue;

        if (minD > 0.90) {
          p.px(px, py, S_RAMP[0]);
          continue;
        }
        const domeLam = clamp(-(bnx * 0.35 + bny * 0.85) * 0.5 + 0.5, 0, 1);
        const hNorm = clamp((-ly / (42 * sg) + 0.3), 0, 1);
        let sIdx = clamp(1 + Math.round((domeLam * 0.55 + hNorm * 0.45) * 5), 1, S_RAMP.length - 2);
        if (innerLit > 0.25) sIdx = Math.min(S_RAMP.length - 1, sIdx + (innerLit > 0.62 ? 2 : 1));
        p.px(px, py, S_RAMP[sIdx]);
      }
    }
  }

  // ===========================================================================
  // LAYER 1: BACK-SIDE HOVERING / KICKING / SKYWARD CLOVEN HOOVES
  // ===========================================================================
  const isUpsideDownKO = singedAmt > 0.5 && Math.abs(bodyRot + Math.PI) < 0.7;
  const showLegs = ballMode < 0.65 || hoofKick > 0.08;
  if (showLegs) {
    const legLen = ballMode > 0.5 ? 5.2 + hoofKick * 7.8 : isUpsideDownKO ? 9.4 : 7.8;
    if (ballMode > 0.5) {
      for (const [oxW, oyW, wAng] of [[-6.5, 11.5, 2.02], [6.5, 11.5, 1.12]]) {
        drawHoofLeg(p, cx + oxW, cy + oyW, wAng, legLen, false, false, null);
      }
    } else {
      const backLegs = isUpsideDownKO
        ? [[-7.2, 9.2, Math.PI * 0.52], [6.8, 9.2, Math.PI * 0.48]]
        : [
            [-8.0 + legFlex * 0.7, 9.2, Math.PI * 0.5 + Math.sin(tt * 8.5) * 0.14 + legFlex * 0.18],
            [7.2 - legFlex * 0.6, 8.8, Math.PI * 0.5 - Math.sin(tt * 8.5) * 0.14 - legFlex * 0.18],
          ];
      for (const [lx, ly, lAng] of backLegs) {
        const [wx, wy] = toWorld(lx, ly);
        drawHoofLeg(p, wx, wy, bodyRot + lAng, legLen, false, hoverPads, V_RAMP, legFlex * 2.1);
      }
    }
  }

  // ===========================================================================
  // LAYER 2: PROMINENT SCALLOPED SNOWY COTTON-CLOUD FLEECE BODY!
  // ===========================================================================
  const woolScale = 1 + stormAmt * 0.22 + 0.012 * woolFlex * Math.sin(tt * 9.2);
  const boundX = Math.ceil(26 * scaleX * woolScale + 5);
  const boundY = Math.ceil(21 * scaleY * woolScale + 5);
  const x0 = Math.max(X_MIN, Math.floor(cx - boundX)), x1 = Math.min(X_MAX, Math.ceil(cx + boundX));
  const y0 = Math.max(Y_MIN, Math.floor(cy - boundY)), y1 = Math.min(Y_MAX, Math.ceil(cy + boundY));

  // Subtle luminous cloud-fleece rim aura so the lamb pops cleanly on dark ground!
  safeGlow(p, cx, cy, 26 * woolScale, stormAmt > 0.3 ? V_RAMP[5] : W_RAMP[4], stormAmt > 0.3 ? 0.38 : 0.16);

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      let [lx, ly] = toLocal(px, py);
      lx /= woolScale;
      ly /= woolScale;

      let minD2 = 99;
      let bnx = 0, bny = -1;

      if (ballMode > 0.01) {
        const ang = Math.atan2(ly, lx);
        const rBall = 16.6 * (1 + 0.11 * Math.cos(ang * 8));
        const invS = 1 / rBall;
        minD2 = (lx * lx + ly * ly) * invS * invS;
        bnx = lx * invS;
        bny = ly * invS;
      }
      if (ballMode < 0.99) {
        let dF2 = 99, fnx = 0, fny = -1;
        for (let i = 0; i < FLEECE_LOBES.length; i++) {
          const [baseX, baseY, baseRx, baseRy] = FLEECE_LOBES[i];
          const ripple = Math.sin(tt * 8.3 + i * 1.37) * 0.065 * woolFlex;
          const tailX = i === 5 ? Math.sin(tt * 10.6 + 0.4) * 1.65 * woolFlex : 0;
          const tailY = i === 5 ? Math.cos(tt * 10.6 + 0.4) * 0.8 * woolFlex : 0;
          const ox = baseX + tailX, oy = baseY + tailY;
          const rx = baseRx * (1 + ripple), ry = baseRy * (1 - ripple * 0.65);
          const dx = (lx - ox) / rx, dy = (ly - oy) / ry;
          const d2 = dx * dx + dy * dy;
          if (d2 < dF2) {
            dF2 = d2;
            fnx = dx;
            fny = dy;
          }
        }
        if (ballMode > 0.01) {
          minD2 = lerp(dF2, minD2, ballMode);
          bnx = lerp(fnx, bnx, ballMode);
          bny = lerp(fny, bny, ballMode);
        } else {
          minD2 = dF2;
          bnx = fnx;
          bny = fny;
        }
      }

      if (minD2 > 1.78) continue;
      let minD = Math.sqrt(minD2);

      // Spiky static-frizzed wool modulation after Stage 2 thunder-bubble POP!
      if (frizzAmt > 0.02) {
        const th = Math.atan2(ly, lx);
        minD -= Math.abs(Math.sin(th * 12 + tt * 18)) * 0.30 * frizzAmt;
      }

      // Tight curly wool ringlet modulation when singed in Stage 6 KO!
      if (singedAmt > 0.05) {
        const th = Math.atan2(ly, lx);
        minD -= 0.07 * Math.cos(th * 14) * singedAmt;
      }

      if (minD > 1.05) continue;

      // Crisp outline (blazing electric cyan-indigo during Stage 5 Storm Mode so the lamb stands out sharply against its dark storm cloud!)
      if (minD > 0.91) {
        const outC = stormAmt > 0.45 ? V_RAMP[5] : singedAmt > 0.45 ? SINGE_RAMP[0] : W_RAMP[0];
        p.px(px, py, outC);
        continue;
      }

      // Soft decorative inner wool-curl crescents so the body reads unmistakably as fluffy sheep wool!
      let isWoolCurlLine = false;
      if (minD < 0.80) {
        for (let c = 0; c < WOOL_CURLS.length; c++) {
          const [wcx, wcy, wr] = WOOL_CURLS[c];
          const cd = Math.hypot(lx - wcx, ly - wcy);
          if (Math.abs(cd - wr) < 0.55 && (ly - wcy) > -0.4) {
            isWoolCurlLine = true;
            break;
          }
        }
      }

      const wdy = (py - cy) / (15 * woolScale);
      const wbnx = bnx * ca - bny * sa;
      const wbny = bnx * sa + bny * ca;
      const domeLam = clamp(-(wbnx * 0.35 + wbny * 0.85) * 0.5 + 0.5, 0, 1);
      const litVal = clamp(0.46 - wdy * 0.30 + domeLam * 0.38, 0, 1);

      let col;
      if (stormAmt > 0.25) {
        // Storm-charged lamb wool: luminous silver-lavender storm fleece with bright electric cyan rim-highlights!
        const baseStorm = isWoolCurlLine
          ? S_RAMP[3]
          : minD > 0.74 && domeLam > 0.45
            ? V_RAMP[6]
            : S_RAMP[clamp(3 + Math.round(litVal * 3), 3, 6)];
        col = stormAmt < 0.95 ? mix(W_RAMP[clamp(2 + Math.round(litVal * 4), 2, 6)], baseStorm, stormAmt) : baseStorm;
      } else if (singedAmt > 0.25) {
        // Rich toasted golden-ochre curly fleece with dark spiral wool-curl ringlets!
        const spiralSinge = isWoolCurlLine || (((Math.round(lx * 1.1) + Math.round(ly * 1.1)) & 3) === 0 && minD < 0.76);
        const cIdx = spiralSinge ? 1 : clamp(2 + Math.round(litVal * 3.2), 2, 5);
        const singeCol = SINGE_RAMP[cIdx];
        col = singedAmt < 0.95 ? mix(W_RAMP[clamp(2 + Math.round(litVal * 4), 2, 6)], singeCol, singedAmt) : singeCol;
      } else {
        // Pure snowy-white cotton-cloud fleece with soft sky-blue wool curls & belly pillow shading!
        const wIdx = isWoolCurlLine ? 3 : clamp(2 + Math.round(litVal * 4.5), 2, W_RAMP.length - 1);
        col = W_RAMP[wIdx];
      }

      p.px(px, py, col);
    }
  }

  // ===========================================================================
  // LAYER 3: WARM CREAMY-APRICOT LAMB HEAD, DROOPY EARS, WOOL POMPOM & HORNS!
  // ===========================================================================
  const headBaseLX = lerp(13.8, 9.2, ballMode) + headShakeX;
  const headBaseLY = lerp(-3.8, -1.5, ballMode) + Math.sin(headPitch) * 3.6;
  const [headWX, headWY] = toWorld(headBaseLX, headBaseLY);
  const hAng = bodyRot + headPitch;
  const hca = Math.cos(hAng), hsa = Math.sin(hAng);
  const headTr = (hx, hy) => [headWX + hx * hca - hy * hsa, headWY + hx * hsa + hy * hca];
  const worldToHead = (wx, wy) => {
    const dx = wx - headWX, dy = wy - headWY;
    return [dx * hca + dy * hsa, -dx * hsa + dy * hca];
  };

  // 3A. Far-Side Bold Curved Lightning-Bolt Horn!
  const clampHornsFloor = singedAmt > 0.45 && cy > -18;
  const [fhX, fhY] = headTr(1.8, -6.2);
  const farHornTip = drawLightningHorn(p, fhX, fhY, hAng + 0.34, 0.92 + stormAmt * 0.22, V_RAMP, chargeK, singedAmt > 0.5, clampHornsFloor);

  // 3B. Prominent Warm Creamy-Apricot Baby-Lamb Head (`~15×12 px` high-contrast sheep face!)
  for (let dy = -11; dy <= 11; dy++) {
    for (let dx = -11; dx <= 12; dx++) {
      const wx = Math.round(headWX + dx), wy = Math.round(headWY + dy);
      if (wx < X_MIN || wx > X_MAX || wy < Y_MIN || wy > Y_MAX) continue;
      const [hx, hy] = worldToHead(wx, wy);

      const dSkull = Math.hypot(hx / 7.4, hy / 6.4);
      const dSnout = Math.hypot((hx - 3.8) / 5.2, (hy - 1.2) / 4.6);
      const dH = Math.min(dSkull, dSnout);
      if (dH > 1.07) continue;

      if (dH > 0.87) {
        p.px(wx, wy, FACE_OUT);
      } else {
        const inBlush = eyeMode !== "storm" && eyeMode !== "ko" && Math.hypot((hx - 2.4) / 2.2, (hy - 2.2) / 1.5) < 1.0;
        const c = inBlush
          ? BLUSH_PINK
          : hy < -1.8 && hx > -2.0
            ? FACE_LIT
            : hy > 2.4 || hx < -3.2
              ? FACE_SHADE
              : FACE_MID;
        p.px(wx, wy, c);
      }
    }
  }

  // 3C. Big Fluffy Snowy-White Forelock Wool Pompom crowning the lamb's forehead!
  const tuftColMain = stormAmt > 0.45 ? V_RAMP[6] : singedAmt > 0.45 ? SINGE_RAMP[4] : WHITE;
  const tuftColShade = stormAmt > 0.45 ? S_RAMP[5] : singedAmt > 0.45 ? SINGE_RAMP[3] : W_RAMP[4];
  const tuftColRim = stormAmt > 0.45 ? V_RAMP[3] : singedAmt > 0.45 ? SINGE_RAMP[0] : W_RAMP[0];
  for (const [txOff, tyOff, tr] of [[-2.4, -6.4, 3.8], [1.2, -6.2, 3.3], [-5.0, -4.6, 3.2]]) {
    const [twx, twy] = headTr(txOff, tyOff);
    for (let dy = -5; dy <= 5; dy++) {
      for (let dx = -5; dx <= 5; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > tr + 0.5) continue;
        const px = Math.round(twx + dx), py = Math.round(twy + dy);
        if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
        p.px(px, py, d > tr - 0.45 ? tuftColRim : dy > 1 ? tuftColShade : tuftColMain);
      }
    }
  }

  // 3D. Big Expressive Horizontal Droopy Lamb Ear (`warm apricot outer + rosy pink inner ear`)!
  const earFlop = clamp(Math.sin(tt * 9.0 - 0.45) * 0.22 + earLag, -0.46, 0.46);
  const [earWX, earWY] = headTr(-4.2, -0.5);
  const eAng = hAng + 2.76 + earFlop;
  const eca = Math.cos(eAng), esa = Math.sin(eAng);
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    const ex = earWX + eca * 7.6 * u, ey = earWY + esa * 7.6 * u;
    const er = Math.sin(u * Math.PI) * 2.3 + 0.75;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > er) continue;
        const px = Math.round(ex + dx), py = Math.round(ey + dy);
        if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
        p.px(px, py, d > er - 0.75 ? FACE_OUT : dy > 0 ? EAR_PINK : FACE_MID);
      }
    }
  }

  // 3E. Cute Pink Sheep Snout (`Y`/`w` nose) & Big Soulful Sparkling Lamb Eye!
  const [noseX, noseY] = headTr(7.4, 0.8);
  const nxR = Math.round(noseX), nyR = Math.round(noseY);
  if (nxR >= X_MIN + 1 && nxR <= X_MAX - 1 && nyR >= Y_MIN + 1 && nyR <= Y_MAX - 1) {
    p.px(nxR, nyR, EAR_PINK);
    p.px(nxR - 1, nyR, EAR_PINK);
    p.px(nxR - 1, nyR + 1, FACE_OUT); // cute little sheep smile!
  }

  const [eyeWX, eyeWY] = headTr(3.2, -1.2);
  const ex = Math.round(eyeWX), ey = Math.round(eyeWY);
  if (ex >= X_MIN + 2 && ex <= X_MAX - 2 && ey >= Y_MIN + 2 && ey <= Y_MAX - 2) {
    if (eyeMode === "sleep") {
      // Peaceful sleeping `︶` closed eye arc!
      p.px(ex - 1, ey, FACE_OUT);
      p.px(ex, ey + 1, FACE_OUT);
      p.px(ex + 1, ey + 1, FACE_OUT);
      p.px(ex + 2, ey, FACE_OUT);
    } else if (eyeMode === "shock") {
      // Big startled wide-open white eye when thunder-bubble POPs!
      for (let dy = -2; dy <= 1; dy++) {
        for (let dx = -1; dx <= 2; dx++) p.px(ex + dx, ey + dy, WHITE);
      }
      p.px(ex + 1, ey, FACE_OUT);
    } else if (eyeMode === "storm") {
      // Blazing incandescent electric cyan-white storm eye!
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) p.px(ex + dx, ey + dy, dy < 0 ? V_RAMP[5] : WHITE);
      }
      safeGlow(p, ex, ey, 9, V_RAMP[5], 0.72);
    } else if (eyeMode === "ko") {
      // Crisp dark `X` dizzy eye on the warm cream face!
      p.px(ex - 1, ey - 1, FACE_OUT);
      p.px(ex + 1, ey - 1, FACE_OUT);
      p.px(ex, ey, FACE_OUT);
      p.px(ex - 1, ey + 1, FACE_OUT);
      p.px(ex + 1, ey + 1, FACE_OUT);
    } else {
      const blink = eyeMode === "normal" && Math.sin(tt * 2.9) > 0.95;
      if (blink) {
        p.px(ex - 1, ey, FACE_OUT);
        p.px(ex, ey, FACE_OUT);
        p.px(ex + 1, ey, FACE_OUT);
      } else {
        // Big glossy 3x3 dark-espresso baby-lamb eye with bright white catchlight!
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) p.px(ex + dx, ey + dy, FACE_OUT);
        }
        p.px(ex + 1, ey - 1, WHITE);
        p.px(ex - 1, ey + 1, FACE_MID); // round bottom-left corner
        if (eyeMode === "fierce") {
          p.px(ex - 1, ey - 2, FACE_OUT);
          p.px(ex, ey - 2, FACE_OUT);
        }
      }
    }
  }

  // 3F. Near-Side Bold Curved Lightning-Bolt Horn (front & unmistakable!)
  const [nhX, nhY] = headTr(-0.8, -6.6);
  const nearHornTip = drawLightningHorn(p, nhX, nhY, hAng - 0.12, 1.06 + stormAmt * 0.24, V_RAMP, chargeK, singedAmt > 0.5, clampHornsFloor);

  // ===========================================================================
  // LAYER 4: NEAR-SIDE HOVERING / KICKING / SKYWARD CLOVEN HOOVES
  // ===========================================================================
  if (showLegs) {
    const legLen = ballMode > 0.5 ? 5.6 + hoofKick * 8.2 : isUpsideDownKO ? 10.0 : 8.4;
    if (ballMode > 0.5) {
      for (const [oxW, oyW, wAng] of [[-10.2, 10.5, 2.22], [10.2, 10.5, 0.92]]) {
        drawHoofLeg(p, cx + oxW, cy + oyW, wAng, legLen, true, false, null);
      }
    } else {
      const nearLegs = isUpsideDownKO
        ? [[-10.2, 9.6, Math.PI * 0.56], [4.2, 9.6, Math.PI * 0.44]]
        : [
            [-10.2 + legFlex * 0.8, 9.6, Math.PI * 0.5 - Math.sin(tt * 8.5) * 0.18 - legFlex * 0.24],
            [4.8 - legFlex * 0.7, 9.6, Math.PI * 0.5 + Math.sin(tt * 8.5) * 0.18 + legFlex * 0.22],
          ];
      for (const [lx, ly, lAng] of nearLegs) {
        const [wx, wy] = toWorld(lx, ly);
        drawHoofLeg(p, wx, wy, bodyRot + lAng, legLen, true, hoverPads, V_RAMP, legFlex * 2.4);
      }
    }
  }

  return { farHornTip, nearHornTip, nosePos: [noseX, noseY], headPos: [headWX, headWY] };
}

// Draw Dense Target Thunderstorm & Hail Explosion Hit-Result VFX ("命中的密集雷暴炸裂结果特效")!
function drawThunderstormDetonation(p, hit, age, V_RAMP) {
  const u = age / hit.dur;
  if (u < 0 || u >= 1) return;

  if (u < 0.48) {
    const us = u / 0.48;
    flare(p, hit.hx, hit.hy - 2, 20 * (1 - us), 0.90 * (1 - us), [WHITE, V_RAMP[6], V_RAMP[4]]);
    star(
      p,
      hit.hx,
      hit.hy - 2,
      hit.spikeSet,
      0.92 + 0.72 * ease.outQuart(us),
      1 - us * 0.68,
      [V_RAMP[2], V_RAMP[4], V_RAMP[6], WHITE],
      1 - us * 0.80,
      2.5,
    );

    const rx = 5 + 24 * ease.outCubic(us);
    const ry = 2 + 6 * ease.outCubic(us);
    const steps = Math.max(24, Math.ceil(rx * 4));
    for (let i = 0; i < steps; i++) {
      const th = (i / steps) * TAU;
      const px = Math.round(hit.hx + Math.cos(th) * rx);
      const py = Math.round(hit.hy + Math.sin(th) * ry);
      if (px >= X_MIN && px <= X_MAX && py >= Y_MIN && py <= Y_MAX) {
        p.blend(px, py, (i & 1) === 0 ? WHITE : V_RAMP[5], (1 - us) * 0.88);
      }
    }
  }

  if (u < 0.62) {
    const kArc = 1 - u / 0.62;
    for (let a = 0; a < hit.groundArcs.length; a++) {
      crackle(p, hit.groundArcs[a], kArc, V_RAMP, 0.52, 1);
    }
  }

  scorch(p, hit.hx, 0, hit.scorchR, Math.max(0, 1 - u * 1.4), 1 - smooth(0.55, 1.0, u), 2.6);
}

// =============================================================================
// SIMULATION FACTORY (`create(o)`)
// =============================================================================
export function create(o) {
  const W_RAMP = fit(o.palette, 7);
  const V_RAMP = fit(o.volt, 8);
  const S_RAMP = fit(o.storm, 7);
  const HAIL = fit(o.hail, 5);
  const SPARK_COLS = PLASMA.map(hex);
  const R = new Rng(o.seed);

  const floor = () => 0;
  const ps = new Particles({
    rng: R,
    ground: floor,
    sparks: [WHITE, V_RAMP[6], V_RAMP[5], V_RAMP[4]],
  });
  const bits = new Bits({ ground: floor });
  const panes = new Panes({ ground: floor });
  const lights = new Lights();

  // Pre-bake 3 plump shaken-out sleep cloud puffs in Stage 2 (`t = 1.96s, 2.23s, 2.50s`)
  const sleepClouds = [
    { tSpawn: 1.96, ox: -13.5, oy: -3.2, sx: 0.85, sy: 0.78 },
    { tSpawn: 2.23, ox: 12.0, oy: -3.0, sx: 0.88, sy: 0.80 },
    { tSpawn: 2.50, ox: -0.5, oy: -2.2, sx: 1.02, sy: 0.88 },
  ];

  // Pre-bake Stage 5 Torrential Storm Barrage (`target zone x = +40 .. +160` on `[308, 166]` canvas):
  const NUM_STRIKES = 36;
  const stormStrikes = [];
  for (let i = 0; i < NUM_STRIKES; i++) {
    const u = i / (NUM_STRIKES - 1);
    const tStrike = T_SWELL_END + 0.04 + u * (T_BARRAGE_END - T_SWELL_END - 0.24) + R.range(-0.015, 0.015);
    const sx0 = X_ATK + R.range(4, 86);
    const sy0 = R.range(-66, -46);
    const hx = clamp(sx0 + R.range(44, 108), 40, 160);
    const hy = R.range(-2, 1);
    const bolt = zigzag(R, sx0, sy0, hx, hy, 0.16, 0.55);
    const groundArcs = [
      zigzag(R, hx, -1, hx - R.range(11, 22), R.range(-14, -2), 0.28, 0.3),
      zigzag(R, hx, -1, hx + R.range(11, 22), R.range(-14, -2), 0.28, 0.3),
    ];
    stormStrikes.push({
      tStrike,
      boltDur: R.range(0.10, 0.15),
      sx0,
      sy0,
      hx,
      hy,
      bolt,
      groundArcs,
      dur: R.range(0.28, 0.40),
      scorchR: R.range(8, 14),
      spikeSet: spikes(R, 8, -Math.PI * 0.5, { len: [10, 20], w: [1.3, 2.0], fwd: 0.65, back: 0.45, jag: 0.5 }),
      burstDone: false,
    });
  }

  const NUM_HAIL = 104;
  const hailVolley = [];
  for (let i = 0; i < NUM_HAIL; i++) {
    const u = i / (NUM_HAIL - 1);
    const tFire = T_SWELL_END + 0.02 + u * (T_BARRAGE_END - T_SWELL_END - 0.18) + R.range(-0.008, 0.008);
    const mx = X_ATK + R.range(2, 92);
    const my = R.range(-64, -44);
    const hx = clamp(mx + R.range(42, 106), 34, 148);
    const hy = 0;
    const flightDur = R.range(0.19, 0.26);
    hailVolley.push({
      tFire,
      flightDur,
      tHit: tFire + flightDur,
      mx,
      my,
      hx,
      hy,
      r: R.range(2.8, 4.2),
      ang: Math.atan2(hy - my, hx - mx),
      hitSpawned: false,
    });
  }

  let t = 0;
  let popDone = false;
  let leakDone = false;
  let toppleHitDone = false;
  const kickDone = [false, false, false];
  const basicHitDone = [false, false];

  return {
    update(dt) {
      t += dt;

      // Stage 1 Idle: Crisp static spark pops off fleece tips
      if (t < T_QUIRK && R.chance(dt * 16)) {
        const a = R.range(0, TAU);
        ps.spawn(
          P.SPARK,
          X_IDLE + Math.cos(a) * 16,
          -28 + Math.sin(a) * 12,
          Math.cos(a) * R.range(20, 48),
          Math.sin(a) * R.range(20, 48) - 10,
          R.range(0.14, 0.25),
          SPARK_COLS[R.int(0, 2)],
          1,
        );
      }

      // Stage 2 Quirk: Thunder-bubble POP burst (`t = 3.66s`)!
      if (!popDone && t >= T_BUBBLE_POP) {
        popDone = true;
        lights.add(X_IDLE + 24, -20, 38, V_RAMP[5], 0.68, 0.22);
        for (let i = 0; i < 24; i++) {
          const a = R.range(0, TAU);
          const spd = R.range(40, 105);
          ps.spawn(
            P.SPARK,
            X_IDLE + 24,
            -20,
            Math.cos(a) * spd,
            Math.sin(a) * spd - 15,
            R.range(0.18, 0.34),
            i % 2 === 0 ? WHITE : V_RAMP[5],
            1,
          );
        }
      }

      // Stage 3 Move: 3 crisp 4-hoof ground kick-pushes + spark spray!
      if (t >= T_ROLL0 && t < T_ROLL1) {
        const uRoll = seg(t, T_ROLL0, T_ROLL1);
        const curX = lerp(X_IDLE, X_ATK, ease.inOutSine(uRoll));

        for (let k = 0; k < N_ROLLS; k++) {
          const kTime = T_ROLL0 + ((k + 0.5) / N_ROLLS) * (T_ROLL1 - T_ROLL0);
          if (!kickDone[k] && t >= kTime) {
            kickDone[k] = true;
            lights.add(curX, -5, 26, V_RAMP[5], 0.45, 0.16);
            for (let s = 0; s < 12; s++) {
              ps.spawn(
                P.SPARK,
                curX + R.range(-6, 6),
                -2,
                R.range(-72, -20),
                R.range(-60, -16),
                R.range(0.16, 0.28),
                s % 2 === 0 ? WHITE : V_RAMP[5],
                1,
              );
            }
          }
        }
      }

      // Stage 4 Basic Attack: Plain, understated horn-tip sparks ONLY (`6.72s, 7.46s`)!
      const basicStrikeTimes = [6.72, 7.46];
      for (let b = 0; b < 2; b++) {
        if (!basicHitDone[b] && t >= basicStrikeTimes[b]) {
          basicHitDone[b] = true;
          for (let s = 0; s < 2; s++) {
            ps.spawn(
              P.SPARK,
              X_ATK + 40,
              -21,
              R.range(10, 28),
              R.range(-22, 8),
              R.range(0.07, 0.12),
              s === 0 ? WHITE : V_RAMP[5],
              1,
            );
          }
        }
      }

      // Stage 5 Skill Attack: Giant Cumulonimbus Lightning + Hail Detonations!
      for (let i = 0; i < NUM_STRIKES; i++) {
        const stHit = stormStrikes[i];
        if (!stHit.burstDone && t >= stHit.tStrike) {
          stHit.burstDone = true;
          lights.add(stHit.hx, -4, 32, V_RAMP[4], 0.54, 0.22);
          for (let s = 0; s < 7; s++) {
            const a = -R.range(0.15, Math.PI - 0.15);
            const spd = R.range(45, 125);
            ps.spawn(
              P.SPARK,
              stHit.hx,
              -2,
              Math.cos(a) * spd,
              Math.sin(a) * spd,
              R.range(0.16, 0.32),
              s % 2 === 0 ? WHITE : V_RAMP[5],
              1,
            );
          }
        }
      }

      for (let i = 0; i < NUM_HAIL; i++) {
        const h = hailVolley[i];
        if (!h.hitSpawned && t >= h.tHit) {
          h.hitSpawned = true;
          if ((i % 3) === 0) {
            const sz = R.range(1.8, 3.2);
            panes.add({
              pts: [[-sz, -sz * 0.6], [sz * 0.8, -sz * 0.7], [sz, sz * 0.5], [-sz * 0.7, sz * 0.7]],
              x: h.hx,
              y: -3,
              vx: R.range(-55, 55),
              vy: -R.range(55, 115),
              a: R.range(0, TAU),
              va: R.range(-14, 14),
              f: R.range(0, TAU),
              vf: R.range(-12, 12),
              lit: R.range(0.65, 1.0),
              life: R.range(0.28, 0.45),
              solid: R.chance(0.5),
              bounce: 0.35,
            });
          }
          for (let k = 0; k < 2; k++) {
            bits.add({
              kind: B.SHARD,
              x: h.hx,
              y: -2,
              vx: R.range(-55, 55),
              vy: -R.range(42, 92),
              g: 0.85,
              drag: 0.5,
              bounce: 0.35,
              life: R.range(0.22, 0.36),
              a: R.range(0, TAU),
              va: R.range(-16, 16),
              s: R.range(1.1, 2.0),
              c: k === 0 ? WHITE : HAIL[3],
            });
          }
        }
      }

      // Stage 6 KO: Rainwater dump (`10.36s`), topple thud (`11.02s`), & stray sparks (`11.40..11.82s`)
      if (!leakDone && t >= T_KO + 0.02) {
        leakDone = true;
        for (let r = 0; r < 28; r++) {
          bits.add({
            kind: B.SHARD,
            x: X_ATK + R.range(-16, 16),
            y: -44 + R.range(-5, 5),
            vx: R.range(-32, 32),
            vy: R.range(48, 130),
            g: 0.9,
            drag: 0.3,
            bounce: 0.22,
            life: R.range(0.26, 0.46),
            a: 1.57,
            va: 0,
            s: R.range(1.3, 2.2),
            c: r % 3 === 0 ? HAIL[4] : HAIL[2],
          });
        }
      }

      if (!toppleHitDone && t >= T_TOPPLE_HIT) {
        toppleHitDone = true;
        for (let s = 0; s < 12; s++) {
          ps.spawn(
            P.SPARK,
            X_ATK - 6 + R.range(-10, 10),
            -4,
            R.range(-48, 48),
            R.range(-58, -15),
            R.range(0.18, 0.32),
            s % 2 === 0 ? WHITE : V_RAMP[5],
            1,
          );
        }
      }

      if (t >= T_DISSOLVE && t < T_END - 0.22 && R.chance(dt * 18)) {
        ps.spawn(
          P.SPARK,
          X_ATK - 6 + R.range(-22, 22),
          -14 + R.range(-12, 6),
          R.range(-26, 26),
          R.range(-38, -8),
          R.range(0.12, 0.20),
          WHITE,
          1,
        );
      }

      ps.update(dt);
      bits.update(dt);
      panes.update(dt);
      lights.update(dt);
      endBy(t, T_END, ps, bits, panes);
    },

    drawBack(p, tt) {
      if (tt >= T_END) return;

      // 1. Prominent Ground Shadow tracking the hero lamb across all 6 stages
      if (tt < T_END - 0.08) {
        let shX = X_IDLE, shRX = 19;
        if (tt >= T_ROLL0 && tt < T_ROLL1) {
          shX = lerp(X_IDLE, X_ATK, ease.inOutSine(seg(tt, T_ROLL0, T_ROLL1)));
          shRX = 17;
        } else if (tt >= T_ROLL1) {
          shX = X_ATK;
          if (tt >= T_SKILL && tt < T_KO) shRX = lerp(19, 44, smooth(T_SKILL, T_SWELL_END, tt));
          if (tt >= T_TOPPLE_HIT) shX = X_ATK - 6;
        }
        const shAlpha = tt >= T_DISSOLVE ? (1 - seg(tt, T_DISSOLVE, T_END - 0.06)) * 0.50 : 0.52;
        if (shAlpha > 0.03) shadow(p, shX, 1, shRX, 3.6, shAlpha);
      }

      // 2. Stage 2 Eco Quirk: 3 Plump Shaken-Out Fluffy White Cloud Puffs forming a cozy sleep mattress!
      if (tt >= sleepClouds[0].tSpawn && tt < T_ROLL0 + 0.15) {
        const fadeOut = 1 - smooth(T_MOVE - 0.08, T_ROLL0 + 0.15, tt);
        for (let i = 0; i < sleepClouds.length; i++) {
          const sc = sleepClouds[i];
          if (tt < sc.tSpawn) continue;
          const dropU = clamp((tt - sc.tSpawn) / 0.24, 0, 1);
          const curY = lerp(-24, sc.oy, ease.outBounce(dropU));
          drawCloudCluster(p, X_IDLE + sc.ox, curY, sc.sx, sc.sy, W_RAMP, fadeOut, 0, true);
        }
      }

      // 3. Stage 3 Move: Raindrop Puddle & Crackling Electric Wheel-Rut ("淅淅沥沥的雨滴与细碎电光车辙")!
      if (tt >= T_ROLL0 && tt < T_SKILL + 0.25) {
        const rollU = ease.inOutSine(clamp((tt - T_ROLL0) / (T_ROLL1 - T_ROLL0)));
        const rutEndX = lerp(X_IDLE, X_ATK, rollU);
        const rutFade = 1 - smooth(T_BASIC + 0.90, T_SKILL + 0.22, tt);

        if (rutEndX > X_IDLE + 2 && rutFade > 0.04) {
          for (let rx = Math.round(X_IDLE); rx <= Math.round(rutEndX); rx++) {
            const shimmer = 0.65 + 0.35 * Math.sin(rx * 0.42 - tt * 26);
            p.blend(rx, 0, HAIL[3], 0.72 * rutFade * shimmer);
            p.blend(rx, 1, HAIL[2], 0.60 * rutFade);
            p.blend(rx, 2, HAIL[1], 0.42 * rutFade);
            if (((rx + Math.floor(tt * 30)) % 8) === 0) {
              p.blend(rx, 0, WHITE, 0.92 * rutFade);
              p.blend(rx + 1, -1, V_RAMP[5], 0.82 * rutFade);
              p.light(rx, 0, V_RAMP[4], 0.25 * rutFade);
            }
          }

          if (tt < T_BASIC + 0.2) {
            for (let d = 0; d < 9; d++) {
              const dCyc = ((tt * 3.8) + d * 0.111) % 1;
              const dx = lerp(X_IDLE + 4, rutEndX, ((d * 0.31 + 0.13) % 1));
              if (dx > rutEndX) continue;
              if (dCyc < 0.72) {
                const ry = lerp(-28, 0, dCyc / 0.72);
                p.line(dx + 1, ry - 4, dx, ry, HAIL[3], 0.80 * rutFade);
              } else {
                const sp = (dCyc - 0.72) / 0.28;
                p.px(Math.round(dx - 1 - sp * 2.5), Math.round(-1 - Math.sin(sp * Math.PI) * 2.5), HAIL[3]);
                p.px(Math.round(dx + 1 + sp * 2.5), Math.round(-1 - Math.sin(sp * Math.PI) * 2.5), HAIL[3]);
              }
            }
          }
        }
      }

      // 4. Stage 5 Skill Attack: Slanting Heavy Rain Curtain beneath the Giant Cumulonimbus!
      if (tt >= T_SWELL_END - 0.10 && tt < T_KO) {
        const rainFade = smooth(T_SWELL_END - 0.10, T_SWELL_END + 0.15, tt) * (1 - smooth(T_BARRAGE_END, T_KO, tt));
        if (rainFade > 0.05) {
          for (let r = 0; r < 26; r++) {
            const cyc = ((tt * 4.6) + r * 0.038) % 1;
            const xStart = X_ATK - 10 + (r / 25) * 165;
            const rx = xStart + cyc * 42;
            const ry = -56 + cyc * 56;
            if (rx < X_MAX - 3 && ry <= 0) {
              p.line(rx - 2.2, ry - 5, rx, ry, r % 3 === 0 ? HAIL[3] : HAIL[2], 0.68 * rainFade);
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
      // PROMINENT COTTON-CLOUD STORM LAMB ORCHESTRATION (0.00..11.40s)
      // =========================================================================
      let lambAnchors = null;
      let miniCloudPos = null;
      let miniCloudMode = "rain";

      if (tt < T_DISSOLVE) {
        const st = {
          cx: X_IDLE,
          cy: -29,
          bodyRot: 0,
          scaleX: 1,
          scaleY: 1,
          headPitch: 0,
          headShakeX: 0,
          ballMode: 0,
          hoofKick: 0,
          frizzAmt: 0,
          stormAmt: 0,
          stormFlash: 0,
          singedAmt: 0,
          hoverPads: false,
          eyeMode: "normal",
          chargeK: 0,
          woolFlex: 0,
          earLag: 0,
          legFlex: 0,
        };

        if (tt < T_QUIRK) {
          // ---------------------------------------------------------------------
          // STAGE 1 IDLE (0.00..1.85s): 3 full floating hover cycles!
          // ---------------------------------------------------------------------
          const ph = (tt / T_QUIRK) * TAU * 3;
          const lift = Math.sin(ph);
          st.cy = -29.5 - lift * 5.5;
          st.bodyRot = Math.sin(ph + 0.35) * 0.095;
          st.scaleX = 1 + Math.max(0, -lift) * 0.075 - Math.max(0, lift) * 0.035;
          st.scaleY = 1 - Math.max(0, -lift) * 0.062 + Math.max(0, lift) * 0.082;
          st.headPitch = Math.sin(ph - 0.65) * 0.11;
          st.headShakeX = Math.sin(ph - 0.8) * 1.3;
          st.earLag = Math.sin(ph - 1.0) * 0.21;
          st.legFlex = Math.sin(ph - 0.45);
          st.woolFlex = 1.0;
          st.hoverPads = true;
          st.chargeK = 0.28 + 0.25 * Math.max(0, Math.sin(ph * 2));
          miniCloudPos = [st.cx - 3, st.cy - 28.5 + Math.cos(ph - 0.7) * 2.5];
        } else if (tt < T_MOVE) {
          // ---------------------------------------------------------------------
          // STAGE 2 ECO QUIRK (1.85..4.35s):
          // 3 Spring Hops (+3 Cloud Puffs) -> Snoring Sleep + Big Thunder Bubble -> POP! Frizzed Wool & Head Shake!
          // ---------------------------------------------------------------------
          if (tt < T_HOP_END) {
            const u3 = (tt - T_QUIRK) / (T_HOP_END - T_QUIRK);
            const hopPh = (u3 * 3) % 1;
            const hopSin = Math.sin(hopPh * Math.PI);
            st.cy = -26 - hopSin * 18;
            st.scaleX = 1 + (0.5 - hopSin) * 0.16;
            st.scaleY = 1 - (0.5 - hopSin) * 0.16;
            st.bodyRot = Math.sin(hopPh * TAU + 0.5) * 0.055;
            st.headPitch = -hopSin * 0.10;
            st.earLag = Math.cos(hopPh * TAU + 0.25) * 0.27;
            st.legFlex = Math.sin(hopPh * TAU + 0.8);
            st.woolFlex = 1.15;
            miniCloudPos = [st.cx - 3, st.cy - 27.5 - hopSin * 3];
          } else if (tt < T_BUBBLE_POP) {
            const uSleep = seg(tt, T_HOP_END, T_BUBBLE_POP);
            const breathe = Math.sin(uSleep * TAU * 2.5);
            st.cy = -19.0 + breathe * 1.0;
            st.scaleX = 1.06 + breathe * 0.04;
            st.scaleY = 0.94 - breathe * 0.04;
            st.headPitch = 0.14 + breathe * 0.035;
            st.earLag = Math.sin(uSleep * TAU * 2.5 - 0.6) * 0.07;
            st.woolFlex = 0.24;
            st.eyeMode = "sleep";
            miniCloudPos = [st.cx - 3, st.cy - 27];
          } else {
            const uWake = seg(tt, T_BUBBLE_POP, T_MOVE);
            const jolt = Math.sin(clamp(uWake / 0.28) * Math.PI);
            st.cy = -20.0 - jolt * 10.0 - smooth(0.4, 1.0, uWake) * 9.0;
            st.frizzAmt = (1 - smooth(0.58, 0.96, uWake)) * 1.08;
            st.eyeMode = uWake < 0.35 ? "shock" : "normal";
            const shakeEnv = smooth(0.20, 0.32, uWake) * (1 - smooth(0.80, 0.96, uWake));
            st.headShakeX = Math.sin((tt - T_BUBBLE_POP) * 48) * 3.2 * shakeEnv;
            st.bodyRot = Math.sin((tt - T_BUBBLE_POP) * 48) * 0.09 * shakeEnv;
            st.earLag = Math.sin((tt - T_BUBBLE_POP) * 54 - 0.7) * 0.34 * shakeEnv;
            st.legFlex = Math.sin((tt - T_BUBBLE_POP) * 44) * 0.7 * shakeEnv;
            st.woolFlex = 0.45 + st.frizzAmt * 0.55;
            st.chargeK = st.frizzAmt * 0.75;
            miniCloudPos = [st.cx - 3, st.cy - 28];
          }
        } else if (tt < T_BASIC) {
          // ---------------------------------------------------------------------
          // STAGE 3 MOVE (4.35..6.45s): "CLOUD ROLY-POLY BALL" ("云朵滚滚球")!
          // ---------------------------------------------------------------------
          if (tt < T_ROLL0) {
            const uTuck = seg(tt, T_MOVE, T_ROLL0);
            st.cx = X_IDLE;
            st.cy = lerp(-29, -17.5, uTuck);
            st.ballMode = uTuck;
            st.scaleX = 1 + 0.07 * uTuck;
            st.scaleY = 1 - 0.055 * uTuck;
            st.bodyRot = Math.sin(uTuck * Math.PI) * 0.08;
            st.woolFlex = 0.65 * (1 - uTuck);
            miniCloudPos = [st.cx - 3, st.cy - 27];
          } else if (tt < T_ROLL1) {
            const uRoll = seg(tt, T_ROLL0, T_ROLL1);
            const revPh = (uRoll * N_ROLLS) % 1;
            const kickEnv = Math.exp(-Math.pow((revPh - 0.5) / 0.17, 2));
            st.cx = lerp(X_IDLE, X_ATK, ease.inOutSine(uRoll));
            st.cy = -17.2 - Math.max(0, Math.sin((revPh - 0.45) * Math.PI)) * 6.0;
            st.ballMode = 1.0;
            st.bodyRot = uRoll * TAU * N_ROLLS;
            st.hoofKick = kickEnv;
            st.woolFlex = 0.28;
            st.eyeMode = "fierce";
            st.chargeK = 0.40;
            miniCloudPos = [st.cx - 8, st.cy - 26 + Math.sin(uRoll * TAU * 3) * 1.8];
          } else {
            const uUncurl = seg(tt, T_ROLL1, T_BASIC);
            st.cx = X_ATK;
            st.cy = lerp(-17.2, -28.5, ease.outBack(uUncurl, 1.4));
            st.ballMode = 1 - uUncurl;
            st.scaleX = 1 + 0.055 * (1 - uUncurl);
            st.scaleY = 1 - 0.04 * (1 - uUncurl);
            st.bodyRot = Math.sin(uUncurl * Math.PI) * 0.10;
            st.woolFlex = 0.72 * (1 - uUncurl);
            st.earLag = -0.16 * (1 - uUncurl);
            miniCloudPos = [st.cx - 3, st.cy - 28];
          }
        } else if (tt < T_SKILL) {
          // ---------------------------------------------------------------------
          // STAGE 4 BASIC ATTACK (6.45..7.95s):
          // 2 PLAIN, WEIGHTY, UNADORNED HORN-BUTT LUNGES ("动作朴素直接、不加额外特效")!
          // ---------------------------------------------------------------------
          const uAll = (tt - T_BASIC) / (T_SKILL - T_BASIC);
          const sLocal = (uAll * 2) % 1;
          let lungeX = 0, pitch = 0;
          if (sLocal < 0.24) {
            const w = ease.outQuad(sLocal / 0.24);
            lungeX = -8 * w;
            pitch = 0.36 * w;
          } else if (sLocal < 0.38) {
            const c = ease.outQuart((sLocal - 0.24) / 0.14);
            lungeX = lerp(-8, 28, c);
            pitch = lerp(0.36, 0.58, c);
          } else if (sLocal < 0.48) {
            lungeX = 28;
            pitch = 0.58;
          } else {
            const r = ease.inOutSine((sLocal - 0.48) / 0.52);
            lungeX = lerp(28, 0, r);
            pitch = lerp(0.58, 0, r);
          }
          st.cx = X_ATK + lungeX;
          st.cy = -26.5 + (pitch > 0.3 ? 2.0 : 0);
          st.headPitch = pitch;
          st.headShakeX = Math.sin(sLocal * TAU) * 0.65;
          st.bodyRot = pitch * 0.28;
          st.earLag = -pitch * 0.32;
          st.legFlex = Math.sin(sLocal * TAU) * 0.35;
          st.woolFlex = 0.55;
          if (sLocal < 0.24) {
            const wind = ease.outQuad(sLocal / 0.24);
            st.scaleX = 1 + wind * 0.055;
            st.scaleY = 1 - wind * 0.045;
          } else if (sLocal < 0.48) {
            const impact = ease.outQuart((sLocal - 0.24) / 0.24);
            st.scaleX = 1 + 0.04 * impact;
            st.scaleY = 1 - 0.035 * impact;
          } else {
            const recover = ease.inOutSine((sLocal - 0.48) / 0.52);
            st.scaleX = lerp(1.04, 1, recover);
            st.scaleY = lerp(0.965, 1, recover);
          }
          st.hoverPads = true;
          st.eyeMode = "fierce";
          st.chargeK = 0; // Natural golden horns — plain & direct!
          miniCloudPos = [st.cx - 4, st.cy - 28];
        } else if (tt < T_KO) {
          // ---------------------------------------------------------------------
          // STAGE 5 SKILL ATTACK (7.95..10.35s):
          // Hero Storm-Lamb rises & commands its colossal boiling cumulonimbus supercell!
          // ---------------------------------------------------------------------
          const swell = smooth(T_SKILL, T_SWELL_END, tt);
          st.cx = X_ATK + Math.sin(tt * 38) * (tt >= T_SWELL_END && tt < T_BARRAGE_END ? 1.4 : 0.4);
          const chargeBob = Math.sin(tt * 9.4);
          st.cy = lerp(-28.5, -36.0, ease.outBack(swell, 1.25)) + chargeBob * 1.1;
          st.bodyRot = Math.sin(tt * 7.4) * 0.045;
          st.scaleX = 1 + chargeBob * 0.025;
          st.scaleY = 1 - chargeBob * 0.03;
          st.headPitch = Math.sin(tt * 8.2 - 0.5) * 0.045;
          st.headShakeX = Math.sin(tt * 7.2) * 0.4;
          st.earLag = Math.sin(tt * 9.4 - 0.8) * 0.14;
          st.woolFlex = 0.72;
          st.stormAmt = swell;
          st.stormFlash = 0.35 + 0.65 * Math.abs(Math.sin(tt * 29));
          st.eyeMode = "storm";
          st.chargeK = 1.0;
          miniCloudMode = "hidden";
        } else {
          // ---------------------------------------------------------------------
          // STAGE 6 KO (10.35..11.40s):
          // Cloud leaks & shrinks grey; fleece singed golden-curly; flips 4-hooves-skyward ("四蹄朝天")!
          // ---------------------------------------------------------------------
          miniCloudMode = "grey";
          if (tt < T_LEAK_END) {
            const uLeak = seg(tt, T_KO, T_LEAK_END);
            st.cx = X_ATK + Math.sin(tt * 95) * 2.0 * (1 - uLeak);
            st.cy = lerp(-36.0, -25.0, ease.inQuad(uLeak));
            st.stormAmt = 1 - ease.outCubic(uLeak);
            st.singedAmt = smooth(0.25, 0.90, uLeak);
            st.eyeMode = "ko";
            miniCloudPos = [st.cx, st.cy - lerp(36, 26, uLeak)];
          } else if (tt < T_TOPPLE_HIT) {
            const uFall = seg(tt, T_LEAK_END, T_TOPPLE_HIT);
            st.cx = lerp(X_ATK, X_ATK - 6, uFall);
            st.cy = lerp(-25.0, -14.8, ease.inQuad(uFall)) - Math.sin(uFall * Math.PI) * 6;
            st.singedAmt = 1.0;
            st.bodyRot = -ease.outCubic(uFall) * Math.PI;
            st.headPitch = 1.56 * ease.outCubic(uFall);
            st.eyeMode = "ko";
            miniCloudPos = [st.cx, -38];
          } else {
            const settle = Math.exp(-(tt - T_TOPPLE_HIT) * 14) * Math.sin((tt - T_TOPPLE_HIT) * 35);
            st.cx = X_ATK - 6;
            st.cy = -14.8 - Math.abs(settle) * 3.0;
            st.singedAmt = 1.0;
            st.bodyRot = -Math.PI + settle * 0.10;
            st.headPitch = 1.56;
            st.eyeMode = "ko";
            miniCloudPos = [st.cx, -37];
          }
        }

        // Draw the Prominent Cotton-Storm Hero Lamb!
        lambAnchors = drawCottonStormLamb(p, st, W_RAMP, V_RAMP, S_RAMP, tt);

        // Draw the Prominent Overhead Mini Drizzle-Cloud (or shrunken KO Grey Cloud)!
        if (miniCloudPos && miniCloudMode !== "hidden") {
          const [mcx, mcy] = miniCloudPos;
          if (miniCloudMode === "rain") {
            const flashM = Math.max(0, Math.sin(tt * 11.5) - 0.78) * 3.5;
            drawCloudCluster(p, mcx, mcy, 1.05, 0.95, MINI_STORM_RAMP, 1.0, flashM, true, V_RAMP[5]);
            // Continuous fine slanting drizzle pattering down onto the lamb's cotton wool!
            for (let r = 0; r < 7; r++) {
              const rCyc = ((tt * 3.5) + r * 0.142) % 1;
              const rx = mcx - 7.5 + r * 2.5 - rCyc * 2.4;
              const ry = mcy + 4 + rCyc * 18;
              p.line(rx + 0.6, ry - 3.2, rx, ry, HAIL[3], 0.85 * (1 - rCyc * 0.25));
            }
          } else if (miniCloudMode === "grey") {
            drawCloudCluster(p, mcx, mcy, 0.64, 0.54, GREY_CLOUD, 0.94, 0, true, WHITE);
          }
        }

        // Stage 1 Idle & Stage 2 Frizz: Intermittent crisp `crackle` fleece sparks!
        if (tt < T_QUIRK || (tt >= T_BUBBLE_POP && tt < T_MOVE)) {
          const sparkSlot = Math.floor(tt * 10);
          if (sparkSlot % 2 === 0) {
            const sr = rng(o.seed, 101, sparkSlot);
            const a1 = sr.range(0, TAU);
            const xA = st.cx + Math.cos(a1) * 14, yA = st.cy + Math.sin(a1) * 10;
            const xB = xA + Math.cos(a1) * 6, yB = yA + Math.sin(a1) * 6;
            crackle(p, zigzag(sr, xA, yA, xB, yB, 0.35, 0), 0.78, V_RAMP, 0.45, 1);
          }
        }

        // Stage 2 Eco Quirk: Big Inflating Translucent "Thunder Snot-Bubble" (`2.74..3.66s`) & POP!
        if (tt >= T_HOP_END + 0.08 && tt < T_BUBBLE_POP && lambAnchors) {
          const uBub = seg(tt, T_HOP_END + 0.08, T_BUBBLE_POP);
          const br = 2.2 + ease.outQuad(uBub) * 7.4 + Math.sin(uBub * TAU * 3) * 0.5;
          const bx = lambAnchors.nosePos[0] + br * 0.88;
          const by = lambAnchors.nosePos[1] - br * 0.55;
          safeGlow(p, bx, by, br * 2.2, V_RAMP[4], 0.38);

          const ir = Math.ceil(br + 1);
          for (let dy = -ir; dy <= ir; dy++) {
            for (let dx = -ir; dx <= ir; dx++) {
              const d = Math.hypot(dx, dy);
              if (d > br + 0.4) continue;
              const px = Math.round(bx + dx), py = Math.round(by + dy);
              if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
              if (d > br - 0.90) {
                p.blend(px, py, d > br - 0.32 ? V_RAMP[5] : WHITE, 0.90);
              } else if (dx < -br * 0.25 && dy < -br * 0.25 && d < br * 0.65) {
                p.px(px, py, WHITE);
              } else {
                p.blend(px, py, V_RAMP[4], 0.28);
              }
            }
          }
          if (br > 4.2) {
            const brng = rng(o.seed, 202, Math.floor(tt * 15));
            crackle(p, zigzag(brng, bx - br * 0.48, by, bx + br * 0.48, by - 1, 0.35, 0), 0.75, V_RAMP, 0.35, 1);
          }
        } else if (tt >= T_BUBBLE_POP && tt < T_BUBBLE_POP + 0.14) {
          const kPop = 1 - (tt - T_BUBBLE_POP) / 0.14;
          flare(p, X_IDLE + 24, -20, 22 * kPop, 0.85 * kPop, [WHITE, V_RAMP[6], V_RAMP[4]]);
        }

        // Stage 4 Basic Attack: ONLY 3 tiny, plain 1-2px blue-white pinprick sparks right off the horn tip!
        if (tt >= T_BASIC && tt < T_SKILL && lambAnchors) {
          const hit1 = tt >= 6.70 && tt <= 6.82;
          const hit2 = tt >= 7.44 && tt <= 7.56;
          if (hit1 || hit2) {
            const [htx, hty] = lambAnchors.nearHornTip;
            const hr = rng(o.seed, 303, Math.floor(tt * 30));
            for (let k = 0; k < 3; k++) {
              const a = hr.range(-0.9, 0.9);
              const d = hr.range(1.5, 4.8);
              const sx = Math.round(htx + Math.cos(a) * d), sy = Math.round(hty + Math.sin(a) * d);
              if (sx >= X_MIN && sx <= X_MAX && sy >= Y_MIN && sy <= Y_MAX) {
                p.px(sx, sy, k === 0 ? WHITE : V_RAMP[5]);
              }
            }
            p.px(Math.round(htx + 1), Math.round(hty), WHITE);
          }
        }
      }

      // =========================================================================
      // STAGE 5 SKILL ATTACK: INTERNAL CLOUD ARCS, BLUE-WHITE AIR-SPLITTING LINES,
      // TORRENTIAL LIGHTNING STRIKES, HAIL BARRAGE, & EXPLOSIONS!
      // =========================================================================
      if (tt >= T_SKILL + 0.12 && tt < T_KO) {
        const curSwell = smooth(T_SKILL, T_SWELL_END, tt);
        for (let c = 0; c < 3; c++) {
          const bellySlot = Math.floor(tt * 16) * 3 + c;
          const br = rng(o.seed, 404, bellySlot);
          const ax0 = X_ATK + br.range(-14 * curSwell, 64 * curSwell);
          const ax1 = ax0 + br.range(14, 16 + 28 * curSwell);
          const ay = lerp(-32, -62, curSwell) + br.range(-18 * curSwell, 10 * curSwell);
          crackle(p, zigzag(br, ax0, ay, ax1, ay + br.range(-7, 7), 0.28, 0.5), 0.90, V_RAMP, 0.52, 1);
        }
      }

      if (tt >= T_SWELL_END && tt < T_KO + 0.15) {
        // 1. 10 Razor-Sharp Diagonal Blue-White Electric Air-Splitting Spears ("蓝白电光破空线")!
        if (tt < T_BARRAGE_END) {
          for (let li = 0; li < 10; li++) {
            const lCyc = ((tt - T_SWELL_END) * 8.8 + li * 0.10) % 1;
            const sx0 = X_ATK + 6 + (li % 5) * 10;
            const sy0 = -58 - (li % 3) * 5;
            const tx1 = 52 + li * 12;
            const ty1 = -2;
            const ux0 = lerp(sx0, tx1, lCyc * 0.68);
            const uy0 = lerp(sy0, ty1, lCyc * 0.68);
            const ux1 = lerp(sx0, tx1, Math.min(1, lCyc * 0.68 + 0.36));
            const uy1 = lerp(sy0, ty1, Math.min(1, lCyc * 0.68 + 0.36));
            const lAlpha = Math.sin(lCyc * Math.PI) * 0.94;
            drawVoltSlipstream(
              p,
              ux0,
              uy0,
              ux1,
              uy1,
              li % 2 === 0 ? 1.65 : 1.15,
              WHITE,
              li % 3 === 0 ? V_RAMP[6] : V_RAMP[5],
              V_RAMP[3],
              lAlpha,
            );
          }
        }

        // 2. 36 Jagged Diagonal Blue-White Lightning Strikes + Dense Thunderstorm Hit Detonations!
        for (let i = 0; i < NUM_STRIKES; i++) {
          const s = stormStrikes[i];
          const bAge = tt - s.tStrike;
          if (bAge >= 0 && bAge < s.boltDur) {
            const k = 1 - bAge / s.boltDur;
            stroke(p, s.bolt, k, V_RAMP, bAge < 0.035 ? 1.05 : 0.85, { hero: bAge < 0.035, light: 0.45 });
          }
          if (bAge >= 0 && bAge < s.dur) {
            drawThunderstormDetonation(p, s, bAge, V_RAMP);
          }
        }

        // 3. 104 High-Speed Faceted Crystalline Hailstones ("冰雹弹幕") + Frosty Impact Sparkles!
        for (let i = 0; i < NUM_HAIL; i++) {
          const h = hailVolley[i];
          if (tt >= h.tFire && tt < h.tHit) {
            const uH = (tt - h.tFire) / h.flightDur;
            drawHailstone(p, lerp(h.mx, h.hx, uH), lerp(h.my, h.hy, uH), h.r, h.ang, HAIL);
          } else if (tt >= h.tHit && tt < h.tHit + 0.14) {
            const kH = 1 - (tt - h.tHit) / 0.14;
            sparkle(p, h.hx, -2, 4, WHITE, HAIL[3], kH * 0.85);
          }
        }
      }

      // =========================================================================
      // STAGE 6 KO DISSOLUTION: SPREADING FLUFFY WHITE CLOUD + STRAY ELECTRIC SPARKS!
      // =========================================================================
      if (tt >= T_DISSOLVE) {
        const dAge = tt - T_DISSOLVE;
        const dDur = T_END - 0.05 - T_DISSOLVE;
        if (dAge < dDur) {
          const uD = dAge / dDur;
          if (uD < 0.22) {
            const kP = 1 - uD / 0.22;
            flare(p, X_ATK - 6, -14, 26 * kP, 0.80 * kP, [WHITE, W_RAMP[5], V_RAMP[5]]);
          }

          const wispAlpha = Math.sin(Math.pow(uD, 0.65) * Math.PI) * 0.94;
          for (let w = 0; w < 8; w++) {
            const angW = -Math.PI * 0.5 + ((w - 3.5) / 3.5) * 1.28;
            const distW = ease.outCubic(uD) * (20 + (w % 3) * 11);
            const wx = X_ATK - 6 + Math.cos(angW) * distW * 1.45;
            const wy = -12 + Math.sin(angW) * distW * 0.55 - uD * 11;
            const wScale = (0.92 - uD * 0.38) * (w % 2 === 0 ? 1.0 : 0.84);
            drawCloudCluster(p, wx, wy, wScale, wScale * 0.85, W_RAMP, wispAlpha, 0, false);
          }

          if (uD < 0.85) {
            for (let s = 0; s < 3; s++) {
              const sSlot = Math.floor(tt * 14) + s;
              const sr = rng(o.seed, 606, sSlot);
              const sx = X_ATK - 6 + sr.range(-24, 24) * (0.4 + uD);
              const sy = -14 + sr.range(-16, 2) - uD * 7;
              sparkle(p, sx, sy, 3, WHITE, V_RAMP[5], (1 - uD) * 0.85);
            }
          }
        }
      }

      panes.draw(p, HAIL);
      bits.draw(p);
      ps.draw(p, "front");
    },
  };
}
