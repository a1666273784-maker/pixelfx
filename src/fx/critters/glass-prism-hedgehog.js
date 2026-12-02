// Glass Prism Hedgehog (`critters/glass-prism-hedgehog` — 琉璃棱镜刺猬小怪物特效):
// 1. Idle (0.00..1.95s): Plump cream hedgehog squatting on the floor with 7 translucent rainbow crystal prisms across its back; twitching pink nose, silky sunbeams refracting wandering rainbow caustics around it, and fine star glints flashing on crystal tips.
// 2. Eco Quirk (1.95..4.85s): Pivots sideways projecting a focused rainbow beam dot onto the floor -> stretches paws chasing the rainbow dot in circles -> dot pops away ("plip!") -> tilts head stunned for a full beat ("?") -> proudly shakes its crystals.
// 3. Move (4.85..6.95s): Brisk, natural quadruped trotting gait — four alternating little cream paws stride cleanly across the ground with bouncy steps while dorsal prisms sway gently and twinkle with soft refracted glints.
// 4. Basic Attack (6.95..8.00s): Simple, direct, unmistakable — braces forward with a tiny hop and fires ONE crisp faceted crystal spike straight forward into the target with a clean single-hit shatter (plain & unadorned).
// 5. Skill Attack (8.00..10.45s): Erects all crystal prisms upright aiming forward, links light conduits sequentially between prisms to focus charge, then unleashes clean multi-prism refracted rainbow laser beams (zero Bayer black noise) weaving through floating prism nodes into dense target crystal-light shatter bursts.
// 6. KO (10.45..12.00s): Dorsal crystal prisms crack and dim one by one as light paths snap -> curls and topples rigidly sideways -> crystals shatter into colorful floor shards -> dissolves into gently rising seven-color rainbow light motes clearing to 0 px by 12.00s.
// Builds on ./aurora-moth.js, ./moss-puff.js, ./shaved-ice-penguin.js, ../ice/ice-crystal.js,
// ../ice/ice-shatter.js, and ../scifi/laser-grid.js
// (adapted from Sprite Fusion's open-source pixel-art VFX, MIT License, Copyright (c) 2026 Hugo Duprez).
import {
  Particles,
  Bits,
  Lights,
  P,
  B,
  Rng,
  fit,
  sparkle,
  flare,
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

export const meta = {
  name: "Glass prism hedgehog",
  desc: "Crystal-spined hedgehog chases its rainbow dot, trots briskly on four paws, shoots a single crystal spike, weaves clean rainbow lasers, and shatters into rising motes.",
  tags: ["critter", "monster", "hedgehog", "crystal", "prism", "rainbow", "laser", "glass", "one-shot"],
  size: [384, 200],
  origin: [126, 150],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 7 vivid transparent prism crystal hues (Ruby, Amber-Gold, Citrine, Emerald, Aqua-Cyan, Cobalt, Amethyst)
    palette: ["#ff4468", "#ff9d2e", "#ffe348", "#3ce68a", "#38e8ff", "#4c88ff", "#c468ff"],
    // 6-step Warm Hedgehog Fur, Cream Snout & Belly ramp
    fur: ["#221512", "#5e3c2c", "#98694e", "#c99b76", "#ebd1b0", "#fff3e0"],
    // 5-step Cool Translucent Glass Rim, Shadow & Cracked Dim Quartz ramp
    glass: ["#101830", "#283a68", "#5074b4", "#a8dcff", "#ffffff"],
    seed: 19,
  },
};

// 6 Sustained Action Stages across 12.00s (360 frames @ 30fps)
const T_QUIRK = 1.95;        // Stage 1 Idle: 0.00..1.95s
const T_Q_SPOT = 2.28;       // Stage 2A Quirk: turns sideways & bends light onto ground dot
const T_Q_CHASE_END = 3.66;  // Stage 2B Quirk: paws chase the rainbow dot round in circles
const T_Q_STUN_END = 4.44;   // Stage 2C Quirk: dot pops ("滴"), tilts head stunned ("?")
const T_MOVE = 4.85;         // Stage 2D Quirk: shakes crystals proudly -> ready for Move!
const T_WALK_START = 4.95;   // Stage 3 Move: brisk normal quadruped walk (-68 -> -10)
const T_WALK_END = 6.76;
const T_BASIC = 6.95;        // Stage 4 Basic Attack: brace -> shoot ONE crisp crystal forward -> single clean hit
const T_BASIC_FIRE = 7.22;
const T_BASIC_HIT = 7.62;
const T_BASIC_END = 8.00;    // Stage 5 Skill Attack: prisms erect & link -> clean rainbow prism laser web!
const T_SKILL_FIRE = 8.58;
const T_SKILL_END = 9.95;
const T_KO = 10.45;          // Stage 6 KO: sequential crack & dim -> curl & side topple -> shatter -> rising motes
const T_KO_CURL = 10.94;
const T_KO_TOPPLE = 11.24;
const T_KO_SHATTER = 11.34;
const T_END = meta.duration;

const X_IDLE = -68;
const X_MID = -10;
const X_ATK = 6;
const X_BASIC_TARGET = 186;

const NOSE_PINK = hex("#ff88a8");
const EYE_BLACK = hex("#100b14");

const [CW, CH] = meta.size;
const [OX, OY] = meta.origin;
const X0 = -OX + 4, X1 = CW - OX - 4, Y0 = -OY + 4, Y1 = CH - OY - 4;
const cxCl = (x) => clamp(x, X0 + 2, X1 - 2);
const cyCl = (y) => clamp(y, Y0 + 2, Y1 - 2);
const safeGlow = (p, x, y, r, col, k) => {
  const maxR = Math.min(r, x - X0 + 2, X1 - x + 2, y - Y0 + 2, (CH - OY) - y - 2);
  if (maxR > 2 && k > 0.01) p.glow(x, y, Math.min(r, Math.max(4, maxR)), col, k);
};

function segDist(lx, ly, ax, ay, ra, bx, by, rb) {
  const vx = bx - ax, vy = by - ay;
  const l2 = vx * vx + vy * vy || 1;
  const u = clamp(((lx - ax) * vx + (ly - ay) * vy) / l2, 0, 1);
  return Math.hypot(lx - (ax + vx * u), ly - (ay + vy * u)) / lerp(ra, rb, u);
}

// Smooth translucent laser beam via `blendPx` — ZERO Bayer checkerboard dithering / ZERO black specks!
function drawCleanLaser(p, x0, y0, x1, y1, col, width, alpha = 1) {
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
      // Hot pure-white center spine grading smoothly into vivid luminous rainbow hue
      const coreMix = v < 0.26 ? 1.0 : 1 - (v - 0.26) / 0.74;
      const c = mix(col, WHITE, clamp(coreMix * 0.86));
      const a = alpha * (v < 0.36 ? 0.98 : Math.pow(1 - (v - 0.36) / 0.64, 1.15) * 0.92);
      p.blendPx(sx, sy, c, a);
    },
  );
}

// Clean translucent ring shockwave via `blendPx` — ZERO Bayer black dither dots!
function drawCleanRing(p, cx, cy, r, w, col, alpha) {
  if (alpha <= 0.03 || r <= 0.5) return;
  const r0 = Math.max(0, r - w);
  p.each(cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1, (lx, ly, sx, sy) => {
    const d = Math.hypot(lx - cx, ly - cy);
    if (d > r || d < r0) return;
    const v = 1 - Math.abs((d - (r0 + w * 0.5)) / (w * 0.5));
    const c = mix(col, WHITE, clamp(v * 0.65));
    p.blendPx(sx, sy, c, alpha * clamp(0.35 + 0.65 * v));
  });
}

// Small floating diamond prism node that refracts beams cleanly in mid-air during Skill Attack!
function drawPrismNode(p, cx, cy, s, col, alpha) {
  if (alpha <= 0.05) return;
  p.each(cx - s - 1, cy - s - 1, cx + s + 1, cy + s + 1, (lx, ly, sx, sy) => {
    const d = Math.abs(lx - cx) + Math.abs(ly - cy);
    if (d > s) return;
    const c = d < s * 0.48 ? WHITE : mix(col, WHITE, 0.45);
    p.blendPx(sx, sy, c, alpha * (1 - (d / s) * 0.25));
  });
  safeGlow(p, cx, cy, s * 2.6, col, 0.52 * alpha);
}

// 7 Dorsal Translucent Prism Spines arranged over hedgehog's curved spine:
// `[anchorLX, anchorLY, baseAngleRad, len, halfWidth, rainbowIndex]`
const PRISMS = [
  [-11.5, -4.5, -2.55, 11.5, 3.2, 0], // Back lower Ruby prism
  [-10.5, -9.5, -2.22, 13.8, 3.6, 1], // Lower-mid Amber prism
  [-7.5, -13.8, -1.88, 15.2, 3.8, 2], // Mid-back Gold-Citrine prism
  [-3.5, -16.2, -1.52, 15.8, 3.9, 3], // Crown Emerald-Mint prism
  [0.5, -15.6, -1.18, 14.0, 3.5, 4],  // Fore-crown Aqua-Cyan prism
  [-6.8, -7.2, -2.02, 12.2, 3.3, 5],  // Flank Cobalt prism
  [-1.2, -10.5, -1.36, 12.4, 3.2, 6], // Upper-flank Violet-Amethyst prism
];

// Draw one faceted translucent hexagonal crystal prism (`drawPrism`) from `(bx, by)` along `ang`!
function drawPrism(p, bx, by, ang, len, hw, hueCol, Gl, crackProg, dimK, chargePulse, alpha = 1) {
  if (len < 2 || alpha <= 0.04) return;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const nx = -sa, ny = ca;
  const shoulder = len * 0.68;

  const bL = [bx + nx * hw * 0.85, by + ny * hw * 0.85];
  const sL = [bx + ca * shoulder + nx * hw, by + sa * shoulder + ny * hw];
  const tip = [bx + ca * len, by + sa * len];
  const sR = [bx + ca * shoulder - nx * hw, by + sa * shoulder - ny * hw];
  const bR = [bx - nx * hw * 0.85, by - ny * hw * 0.85];

  const cBase = dimK > 0.02 ? mix(hueCol, Gl[1], dimK * 0.85) : hueCol;
  const cLight = dimK > 0.02 ? mix(WHITE, Gl[2], dimK * 0.85) : mix(cBase, WHITE, 0.56 + chargePulse * 0.35);
  const cShade = dimK > 0.02 ? mix(cBase, Gl[0], 0.55) : mix(cBase, Gl[0], 0.36);
  const cRim = dimK > 0.5 ? Gl[1] : mix(cBase, Gl[0], 0.65);

  const minX = Math.max(X0, Math.floor(Math.min(bL[0], sL[0], tip[0], sR[0], bR[0]) - 2));
  const maxX = Math.min(X1, Math.ceil(Math.max(bL[0], sL[0], tip[0], sR[0], bR[0]) + 2));
  const minY = Math.max(Y0, Math.floor(Math.min(bL[1], sL[1], tip[1], sR[1], bR[1]) - 2));
  const maxY = Math.min(0, Math.ceil(Math.max(bL[1], sL[1], tip[1], sR[1], bR[1]) + 2));

  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const dx = px - bx, dy = py - by;
      const u = (dx * ca + dy * sa) / len;
      if (u < -0.05 || u > 1.05) continue;
      const v = dx * nx + dy * ny;
      const maxW = u <= 0.68
        ? lerp(hw * 0.85, hw, clamp(u / 0.68))
        : hw * clamp(1 - (u - 0.68) / 0.32);
      if (Math.abs(v) > maxW + 0.9) continue;

      const isRim = Math.abs(v) > maxW - 0.12 || u > 0.96;
      if (isRim) {
        p.blend(px, py, cRim, alpha);
        continue;
      }

      if (crackProg > 0.05) {
        const crackU = 0.25 + 0.55 * crackProg;
        const zigzagV = Math.sin(u * 26 + hw) * hw * 0.35;
        if (u < crackU && Math.abs(v - zigzagV) < 0.72) {
          p.px(px, py, Gl[0]);
          continue;
        }
      }

      const onRidge = Math.abs(v + hw * 0.16) < 0.68;
      let col;
      if (onRidge || u > 0.86) col = chargePulse > 0.45 && dimK < 0.3 ? WHITE : cLight;
      else if (v < 0) col = mix(cBase, cLight, 0.30);
      else col = cShade;

      p.blend(px, py, col, onRidge ? alpha : alpha * 0.88);
    }
  }

  return [tip[0], Math.min(-1, tip[1])];
}

// Compute Hedgehog state & pose at time `t`
function hedgehogStateAt(t) {
  let x = X_IDLE, y = 0;
  let facing = 1;
  let yawCos = 1;
  let lean = 0;
  let crystalAimK = 0;
  let crystalShake = 0;
  let walkPhase = 0;
  let walking = false;
  let pawReach = 0;
  let sunRayK = 0;
  let dotAlpha = 0, dotX = 0, dotY = 0;
  let stunTilt = 0;
  let showQuestion = false;
  let noseTwitch = 0;
  let eyeMode = "cute"; // "cute" | "happy" | "stun" | "focus" | "shock" | "closed"
  let chargeK = 0;
  let prismCrack = new Float32Array(PRISMS.length);
  let prismDim = new Float32Array(PRISMS.length);
  let koCurlK = 0;
  let koSideRoll = 0;
  let visible = true;

  if (t < T_QUIRK) {
    // Stage 1: 【待机时 IDLE】 Squatting gently, twitching pink nose (`一抽一抽`), sunbeams refracting caustics!
    const u = t / T_QUIRK;
    y = -Math.abs(Math.sin(u * TAU * 1.5)) * 0.7;
    noseTwitch = Math.pow(Math.max(0, Math.sin(t * 17)), 3) * 1.1;
    sunRayK = 0.85 + 0.15 * Math.sin(u * TAU * 2);
    eyeMode = (t > 0.85 && t < 0.99) ? "closed" : "cute";
  } else if (t < T_MOVE) {
    // Stage 2: 【奇妙小动作时 ECO QUIRK】
    if (t < T_Q_SPOT) {
      const u = seg(t, T_QUIRK, T_Q_SPOT);
      sunRayK = 1.0;
      yawCos = lerp(1, 0.72, ease.inOutSine(u));
      dotAlpha = smooth(0.3, 1.0, u);
      dotX = X_IDLE + 22;
      dotY = 0;
      eyeMode = "focus";
    } else if (t < T_Q_CHASE_END) {
      const u = seg(t, T_Q_SPOT, T_Q_CHASE_END);
      const loopA = u * TAU * 2.25;
      sunRayK = 1.0;
      x = X_IDLE + Math.cos(loopA) * 8.5;
      y = -Math.abs(Math.sin(loopA * 3)) * 2.5;
      yawCos = Math.cos(loopA);
      facing = yawCos >= 0 ? 1 : -1;
      pawReach = 0.8 + 0.2 * Math.sin(u * TAU * 6);
      lean = 0.14;
      dotAlpha = u < 0.94 ? 1.0 : 1 - seg(u, 0.94, 1.0);
      dotX = x + 16 * facing + Math.cos(loopA * 2) * 3;
      dotY = Math.sin(loopA) * 1.5;
      eyeMode = "happy";
    } else if (t < T_Q_STUN_END) {
      const u = seg(t, T_Q_CHASE_END, T_Q_STUN_END);
      facing = 1;
      yawCos = 1;
      stunTilt = smooth(0, 0.16, u) * (1 - smooth(0.84, 1.0, u)) * 0.44;
      lean = stunTilt;
      showQuestion = u > 0.12 && u < 0.88;
      eyeMode = "stun";
    } else {
      const u = seg(t, T_Q_STUN_END, T_MOVE);
      crystalShake = Math.sin(u * TAU * 7) * (1 - u) * 0.25;
      y = -Math.sin(u * Math.PI) * 3.0;
      eyeMode = "happy";
    }
  } else if (t < T_BASIC) {
    // Stage 3: 【移动时 MOVE — 正常可爱的四足轻快小跑/走路】
    if (t < T_WALK_START) {
      const u = seg(t, T_MOVE, T_WALK_START);
      x = X_IDLE;
      lean = 0.08 * u;
      eyeMode = "happy";
    } else if (t < T_WALK_END) {
      const u = seg(t, T_WALK_START, T_WALK_END);
      x = lerp(X_IDLE, X_MID, smooth(0.02, 0.98, u));
      walkPhase = u * TAU * 6.0; // 6 crisp natural stride cycles across 58px!
      walking = true;
      // Rhythmic bouncy walking bob + gentle forward lean + happy nose twitch!
      y = -Math.abs(Math.sin(walkPhase)) * 1.9;
      lean = 0.08 + Math.sin(walkPhase * 2) * 0.04;
      crystalShake = Math.sin(walkPhase) * 0.06;
      noseTwitch = Math.max(0, Math.sin(walkPhase * 1.5)) * 0.6;
      eyeMode = "happy";
    } else {
      const u = seg(t, T_WALK_END, T_BASIC);
      x = X_MID;
      lean = 0.08 * (1 - u);
      eyeMode = "cute";
    }
  } else if (t < T_BASIC_END) {
    // Stage 4: 【普通攻击 BASIC ATTACK — 朴素直接向前跃步并从背部发射一颗尖晶射向目标】
    if (t < T_BASIC_FIRE) {
      // Nimble forward brace hop & slight hunch aiming crystal spine forward
      const u = seg(t, T_BASIC, T_BASIC_FIRE);
      x = lerp(X_MID, X_ATK, ease.outQuad(u));
      y = -Math.sin(u * Math.PI) * 5.5;
      lean = lerp(0, 0.20, u);
      crystalAimK = 0.28 * u;
      eyeMode = "focus";
    } else if (t < T_BASIC_FIRE + 0.18) {
      // Crisp recoil kick as single crystal launches rightward!
      const u = seg(t, T_BASIC_FIRE, T_BASIC_FIRE + 0.18);
      x = X_ATK - Math.sin(u * Math.PI) * 3.5;
      lean = lerp(0.20, -0.06, Math.sin(u * Math.PI));
      crystalAimK = 0.28 * (1 - u);
      eyeMode = "focus";
    } else {
      // Settles cleanly back to alert stance while crystal flies & hits
      const u = seg(t, T_BASIC_FIRE + 0.18, T_BASIC_END);
      x = X_ATK;
      lean = 0;
      eyeMode = u > 0.6 ? "cute" : "focus";
    }
  } else if (t < T_KO) {
    // Stage 5: 【技能攻击 SKILL ATTACK】
    x = X_ATK;
    if (t < T_SKILL_FIRE) {
      const u = seg(t, T_BASIC_END, T_SKILL_FIRE);
      crystalAimK = ease.outBack(clamp(u / 0.55), 1.3);
      chargeK = smooth(0.18, 1.0, u);
      lean = 0.18 * u;
      y = -1.5 * Math.sin(u * Math.PI * 0.5);
      eyeMode = "focus";
    } else if (t < T_SKILL_END) {
      crystalAimK = 1.0;
      chargeK = 1.0;
      x = X_ATK - 3.0 + Math.sin(t * 54) * 1.1;
      lean = 0.22;
      eyeMode = "focus";
    } else {
      const u = seg(t, T_SKILL_END, T_KO);
      crystalAimK = 1.0 - smooth(0, 1, u);
      chargeK = 1.0 - u;
      lean = lerp(0.22, 0, u);
      eyeMode = u > 0.65 ? "cute" : "focus";
    }
  } else {
    // Stage 6: 【倒地 KO】
    x = X_ATK;
    if (t < T_KO_CURL) {
      const u = seg(t, T_KO, T_KO_CURL);
      for (let i = 0; i < PRISMS.length; i++) {
        const tStart = i * (0.72 / PRISMS.length);
        const cu = clamp((u - tStart) / 0.24);
        prismCrack[i] = cu;
        prismDim[i] = cu;
        if (cu > 0.05 && cu < 0.35) crystalShake = 0.22;
      }
      eyeMode = "shock";
    } else if (t < T_KO_TOPPLE) {
      const u = seg(t, T_KO_CURL, T_KO_TOPPLE);
      prismCrack.fill(1);
      prismDim.fill(1);
      koCurlK = smooth(0, 0.45, u);
      koSideRoll = ease.inQuad(smooth(0.35, 1.0, u));
      lean = koSideRoll * 1.38;
      y = -Math.sin(koSideRoll * Math.PI) * 3.5;
      eyeMode = "closed";
    } else if (t < T_KO_SHATTER) {
      prismCrack.fill(1);
      prismDim.fill(1);
      koCurlK = 1;
      koSideRoll = 1;
      lean = 1.38;
      eyeMode = "closed";
    } else {
      visible = false;
    }
  }

  return {
    x, y, facing, yawCos, lean, crystalAimK, crystalShake,
    walkPhase, walking, pawReach, sunRayK,
    dotAlpha, dotX, dotY, stunTilt, showQuestion, noseTwitch,
    eyeMode, chargeK, prismCrack, prismDim, koCurlK, koSideRoll, visible,
  };
}

// Render the Adorable Translucent Crystal-Spined Hedgehog (`琉璃棱镜刺猬本体`)
function drawHedgehog(p, st, t, Pal, Fur, Gl) {
  const tips = [];
  if (!st.visible) return tips;

  const px0 = st.x;
  const py0 = st.y - (st.koSideRoll > 0 ? lerp(3, 8, st.koSideRoll) : st.walking ? 4.2 : 3);
  const f = st.facing;
  const yawSq = clamp(Math.abs(st.yawCos), 0.35, 1.0);
  const cosL = Math.cos(st.lean), sinL = Math.sin(st.lean);

  const toW = (lx, ly) => {
    const sx = lx * yawSq * f;
    return [px0 + sx * cosL - ly * sinL, py0 + sx * sinL + ly * cosL];
  };
  const toL = (wx, wy) => {
    const dx = wx - px0, dy = wy - py0;
    return [((dx * cosL + dy * sinL) / yawSq) * f, -dx * sinL + dy * cosL];
  };

  const curl = st.koCurlK;

  // Back-side far legs drawn BEHIND body during normal walking so the gait has genuine depth!
  if (st.walking && curl < 0.7) {
    const phB = st.walkPhase + Math.PI;
    for (const [hipX, hipY, ph] of [[-5.5, -2.5, phB], [5.5, -2.5, st.walkPhase]]) {
      const sx = hipX + Math.sin(ph) * 4.5;
      const sy = hipY - Math.max(0, -Math.cos(ph)) * 3.0 + 3.2;
      const [wx, wy] = toW(sx, sy);
      p.circle(cxCl(wx), cyCl(Math.min(0, wy)), 2.5, Fur[0]);
      p.circle(cxCl(wx), cyCl(Math.min(0, wy)), 1.6, Fur[2]);
    }
  }

  // 1. Back Translucent Prism Mantle
  for (let i = 0; i < PRISMS.length; i++) {
    const [ax, ay, baseA, baseLen, hw, colIdx] = PRISMS[i];
    const aimAng = lerp(-1.22, -0.32, i / (PRISMS.length - 1));
    let angLocal = lerp(baseA, aimAng, st.crystalAimK) + st.crystalShake * Math.sin(t * 42 + i);
    if (curl > 0.05) angLocal = lerp(angLocal, baseA - 0.3, curl);
    const angWorld = (f > 0 ? angLocal : Math.PI - angLocal) + st.lean * f;
    const len = baseLen * (1 + st.crystalAimK * 0.36) * (1 - curl * 0.28);
    const spreadY = ay - st.crystalAimK * (i * 1.35);
    const spreadX = ax + st.crystalAimK * (i * 0.9);
    const [wx, wy] = toW(spreadX * (1 - curl * 0.35), spreadY * (1 - curl * 0.25));
    const tip = drawPrism(
      p,
      cxCl(wx),
      cyCl(Math.min(-1, wy)),
      angWorld,
      len,
      hw,
      Pal[colIdx],
      Gl,
      st.prismCrack[i],
      st.prismDim[i],
      st.chargeK,
      1.0,
    );
    if (tip) tips.push(tip);
  }

  // 2. Plump Cream Hedgehog Body + Cute Pointed Snout
  const cCorners = [toW(-15, -24), toW(18, -24), toW(-15, 4), toW(18, 4)];
  const bx0 = Math.max(X0, Math.floor(Math.min(...cCorners.map((c) => c[0])) - 2));
  const bx1 = Math.min(X1, Math.ceil(Math.max(...cCorners.map((c) => c[0])) + 2));
  const by0 = Math.max(Y0, Math.floor(Math.min(...cCorners.map((c) => c[1])) - 2));
  const by1 = Math.min(0, Math.ceil(Math.max(...cCorners.map((c) => c[1])) + 2));

  for (let py = by0; py <= by1; py++) {
    for (let px = bx0; px <= bx1; px++) {
      const [lx, ly] = toL(px, py);

      const dBelly = Math.hypot((lx + 1.5) / (10.8 * (1 - curl * 0.12)), (ly + 7.8) / (8.8 * (1 - curl * 0.15)));
      const dSnout = curl > 0.65
        ? 99
        : segDist(lx, ly, 4.0, -8.5, 6.4 * (1 - curl * 0.5), 14.5 - curl * 5, -7.2 + st.noseTwitch * 0.6, 2.0);
      const dMin = Math.min(dBelly, dSnout);
      if (dMin > 1.12) continue;

      if (dMin > 0.90) {
        p.px(px, py, Fur[0]);
        continue;
      }

      const isBellyFace = lx > 1.8 || ly > -10.2;
      const lit = -lx * 0.08 - (ly + 8) * 0.14;
      if (isBellyFace) {
        p.px(px, py, lit > 0.25 ? Fur[5] : lit > -0.25 ? Fur[4] : Fur[3]);
      } else {
        p.px(px, py, lit > 0.2 ? Fur[3] : Fur[2]);
      }
    }
  }

  // 3. Cute Rounded Hedgehog Ear
  if (curl < 0.65) {
    const [ex, ey] = toW(1.5, -14.8);
    if (ey < -1 && ey > Y0 + 3) {
      p.circle(cxCl(ex), cyCl(ey), 2.8, Fur[0]);
      p.circle(cxCl(ex), cyCl(ey), 1.9, Fur[3]);
      p.dot(cxCl(ex + 0.3 * f), cyCl(ey + 0.3), NOSE_PINK);
    }
  }

  // 4. Twitching Round Pink Nose, Rosy Cheek, & Glossy Eye
  if (curl < 0.7 && f > 0) {
    const [nx, ny] = toW(15.2, -7.4 + st.noseTwitch * 1.2);
    if (ny < 0) {
      p.circle(cxCl(nx), cyCl(ny), 2.1, Fur[0]);
      p.circle(cxCl(nx), cyCl(ny), 1.4, NOSE_PINK);
      p.dot(cxCl(nx - 0.3), cyCl(Math.min(-1, ny - 0.4)), WHITE);
    }

    const [bx, by] = toW(8.5, -5.2);
    if (by < 0) p.dot(cxCl(bx), cyCl(by), NOSE_PINK);

    const [ex, ey] = toW(7.8, -9.8);
    if (ey < -1 && ex > X0 + 4 && ex < X1 - 4) {
      const exR = Math.round(ex), eyR = Math.round(ey);
      if (st.eyeMode === "closed") {
        p.line(ex - 1.5, ey, ex + 1.5, ey, EYE_BLACK);
      } else if (st.eyeMode === "happy") {
        p.line(ex - 1.5, ey + 0.5, ex, ey - 1.0, EYE_BLACK);
        p.line(ex, ey - 1.0, ex + 1.5, ey + 0.5, EYE_BLACK);
      } else if (st.eyeMode === "stun") {
        p.circle(ex, ey, 2.5, Fur[0]);
        p.circle(ex, ey, 1.8, WHITE);
        p.px(exR, eyR, EYE_BLACK);
      } else if (st.eyeMode === "shock") {
        p.line(ex - 1.5, ey - 1.5, ex + 1.5, ey + 1.5, EYE_BLACK);
        p.line(ex - 1.5, ey + 1.5, ex + 1.5, ey - 1.5, EYE_BLACK);
      } else if (st.eyeMode === "focus") {
        p.circle(ex, ey, 2.0, EYE_BLACK);
        p.dot(ex + 0.4, ey - 0.4, Pal[4]);
        p.line(ex - 2, ey - 2, ex + 2, ey - 1, Fur[0]);
      } else {
        p.px(exR, eyR, EYE_BLACK);
        p.px(exR + 1, eyR, EYE_BLACK);
        p.px(exR, eyR + 1, EYE_BLACK);
        p.px(exR + 1, eyR + 1, EYE_BLACK);
        p.px(exR + 1, eyR, WHITE);
      }
    }
  }

  // Cute Floating Stunned `"?"` Bubble above Tilted Head in Eco Quirk
  if (st.showQuestion) {
    const qx = cxCl(st.x + 12), qy = cyCl(st.y - 31 + Math.sin(t * 7) * 1.5);
    p.circle(qx + 1, qy - 1, 6.2, Fur[0]);
    p.circle(qx + 1, qy - 1, 5.0, Gl[0]);
    for (const [dx, dy] of [[0, -4], [1, -4], [2, -3], [2, -2], [1, -1], [0, 0], [0, 2]]) {
      p.px(Math.round(qx + dx), Math.round(qy + dy), Pal[2]);
      p.px(Math.round(qx + dx + 1), Math.round(qy + dy), WHITE);
    }
    safeGlow(p, qx + 1, qy - 1, 9, Pal[2], 0.45);
  }

  // 5. Little Stubby Cream Paws — alternating trotting steps in Move, eager reach in Eco Quirk!
  if (curl < 0.7) {
    if (st.walking) {
      // Near-side front & back paws alternating opposite the far legs!
      const phB = st.walkPhase + Math.PI;
      for (const [hipX, hipY, ph] of [[-5.0, -2.0, st.walkPhase], [5.5, -2.0, phB]]) {
        const fx = hipX + Math.sin(ph) * 4.8;
        const lift = Math.max(0, -Math.cos(ph)) * 3.2;
        const fy = hipY + 3.8 - lift;
        const [hx, hy] = toW(hipX, hipY);
        const [wx, wy] = toW(fx, fy);
        p.beam(cxCl(hx), cyCl(Math.min(0, hy)), cxCl(wx), cyCl(Math.min(0, wy)), 2.8, Fur[0]);
        p.beam(cxCl(hx), cyCl(Math.min(0, hy)), cxCl(wx), cyCl(Math.min(0, wy)), 1.7, Fur[5]);
        p.circle(cxCl(wx + 0.6 * f), cyCl(Math.min(0, wy)), 1.9, Fur[0]);
        p.circle(cxCl(wx + 0.6 * f), cyCl(Math.min(0, wy)), 1.2, Fur[5]);
      }
    } else {
      for (const fx of [-4.5, 4.5]) {
        const [fx0, fy0] = toW(fx, -1.0);
        p.circle(cxCl(fx0), cyCl(Math.min(0, fy0)), 2.4, Fur[0]);
        p.circle(cxCl(fx0), cyCl(Math.min(0, fy0)), 1.6, Fur[4]);
      }
      const reachX = st.pawReach > 0.1 ? 10 + st.pawReach * 7.5 : 8.5;
      const reachY = st.pawReach > 0.1 ? -5.0 - Math.sin(t * 20) * 2.2 : -4.2;
      const [pxA, pyA] = toW(5.5, -5.0);
      const [pxB, pyB] = toW(reachX, reachY);
      p.beam(cxCl(pxA), cyCl(Math.min(0, pyA)), cxCl(pxB), cyCl(Math.min(0, pyB)), 2.6, Fur[0]);
      p.beam(cxCl(pxA), cyCl(Math.min(0, pyA)), cxCl(pxB), cyCl(Math.min(0, pyB)), 1.5, Fur[5]);
    }
  }

  return tips;
}

export function create(o) {
  const Pal = fit(o.palette, 7);
  const Fur = fit(o.fur, 6);
  const Gl = fit(o.glass, 5);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const ps = new Particles({ rng: R, ground: floor });
  const bits = new Bits({ ground: floor });
  const lights = new Lights();

  // Floating mid-air prism refraction nodes for Skill Attack (`空中折反射棱镜节点`)
  const nodes = [
    [66, -42], [96, -15], [122, -46], [146, -20],
  ];

  // 14 Cleanly Spaced Multi-Prism Refracted Rainbow Lasers (ZERO Bayer black noise!)
  const beams = Array.from({ length: 14 }, (_, i) => {
    const t0 = lerp(T_SKILL_FIRE, T_SKILL_END - 0.22, i / 13);
    const colIdx = i % 7;
    const nd1 = nodes[i % nodes.length];
    const nd2 = nodes[(i + 2) % nodes.length];
    const hasSecondBounce = i % 2 === 0;
    return {
      t0,
      tEnd: t0 + 0.44,
      col: Pal[colIdx],
      sx: X_ATK + 4 + (i % 4) * 2.5,
      sy: -12 - (i % 7) * 2.8,
      bx: nd1[0] + ((i % 3) - 1) * 4,
      by: nd1[1] + ((i % 2) - 0.5) * 4,
      bx2: hasSecondBounce ? nd2[0] + ((i % 3) - 1) * 3 : nd1[0],
      by2: hasSecondBounce ? nd2[1] + ((i % 2) - 0.5) * 3 : nd1[1],
      hasSecondBounce,
      hx: R.range(168, 222),
      hy: R.range(-44, -8),
    };
  });

  // 22 Crisp Rainbow Crystal-Light Barrage Bolts racing across the air to the right target zone
  const cBolts = Array.from({ length: 22 }, (_, i) => {
    const t0 = lerp(T_SKILL_FIRE + 0.02, T_SKILL_END - 0.20, i / 21);
    const dur = R.range(0.16, 0.26);
    return {
      t0,
      tHit: t0 + dur,
      dur,
      col: Pal[i % 7],
      sx: X_ATK + 12,
      sy: -16 + R.range(-8, 5),
      hx: R.range(158, 222),
      hy: R.range(-44, -7),
    };
  });

  const hitRings = [];
  const walkGlints = [];
  const hitBeam = new Uint8Array(beams.length);
  const hitBolt = new Uint8Array(cBolts.length);
  const crackedFlashed = new Uint8Array(PRISMS.length);

  let t = 0;
  let basicLaunchDone = false;
  let basicHitDone = false;
  let walkDustAcc = 0, glintAcc = 0, koMoteAcc = 0;
  let koShattered = false;
  let dotPopDone = false;

  return {
    update(dt) {
      t += dt;
      const st = hedgehogStateAt(t);

      // Stage 1 Idle: subtle fine star glints flashing on crystal tips
      if (t < T_QUIRK) {
        glintAcc += dt * 4.5;
        if (glintAcc >= 1) {
          glintAcc -= 1;
          ps.spawn(P.STAR, st.x + R.range(-13, 2), -R.range(9, 25), 0, -4, 0.28, WHITE, R.range(0.8, 1.5));
        }
      }

      // Stage 2C Eco Quirk: Rainbow ground dot pops cleanly ("滴")
      if (!dotPopDone && t >= T_Q_CHASE_END) {
        dotPopDone = true;
        ps.spawn(P.STAR, st.x + 14, -2, 0, -14, 0.24, WHITE, 1.4);
      }

      // Stage 2D: Proud crystal shake sparkles
      if (t >= T_Q_STUN_END && t < T_MOVE && R.chance(dt * 28)) {
        ps.spawn(P.MOTE, st.x + R.range(-12, 4), -R.range(10, 26), R.range(-25, 25), -R.range(18, 42), 0.30, Pal[R.int(0, 6)], 1.2);
      }

      // Stage 3 Move: Light crisp step glints under walking paws (`走路脚步小光尘`)
      if (st.walking) {
        walkDustAcc += dt * 12;
        while (walkDustAcc >= 1) {
          walkDustAcc -= 1;
          walkGlints.push({
            x: cxCl(st.x - 4 + R.range(-6, 5)),
            y: R.range(-1.5, 0.5),
            col: Pal[R.int(0, 6)],
            age: 0,
            max: 0.42,
          });
        }
      }
      for (let i = walkGlints.length - 1; i >= 0; i--) {
        walkGlints[i].age += dt;
        if (walkGlints[i].age >= walkGlints[i].max || t >= T_BASIC) walkGlints.splice(i, 1);
      }

      // Stage 4 Basic Attack (`7.22s` launch + `7.62s` single clean crystal hit!):
      if (!basicLaunchDone && t >= T_BASIC_FIRE) {
        basicLaunchDone = true;
        ps.spawn(P.STAR, X_ATK + 12, -13, 18, -6, 0.16, WHITE, 1.2);
      }
      if (!basicHitDone && t >= T_BASIC_HIT) {
        basicHitDone = true;
        lights.add(X_BASIC_TARGET, -11, 22, Pal[4], 0.55, 0.18);
        hitRings.push({ x: X_BASIC_TARGET, y: -11, col: Pal[4], rMax: 11, age: 0, max: 0.22 });
        ps.spawn(P.STAR, X_BASIC_TARGET, -11, 0, -6, 0.18, WHITE, 1.5);
        for (let i = 0; i < 7; i++) {
          const a = R.range(0, TAU), sp = R.range(24, 62);
          bits.add({
            kind: B.SHARD,
            x: X_BASIC_TARGET,
            y: -11,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 16,
            g: 0.9,
            drag: 0.5,
            bounce: 0.30,
            life: R.range(0.28, 0.42),
            a: R.range(0, TAU),
            va: R.range(-14, 14),
            s: R.range(1.2, 1.9),
            c: i % 2 ? Pal[4] : WHITE,
          });
        }
      }

      // Stage 5 Skill Attack: Laser & Bolt impacts -> dense crystal-light shatter bursts!
      for (let i = 0; i < beams.length; i++) {
        const b = beams[i];
        if (!hitBeam[i] && t >= b.t0 + 0.10) {
          hitBeam[i] = 1;
          lights.add(b.hx, b.hy, 42, b.col, 0.80, 0.26);
          hitRings.push({ x: b.hx, y: b.hy, col: b.col, rMax: 22, age: 0, max: 0.30 });
          for (let k = 0; k < 7; k++) {
            const a = R.range(0, TAU), sp = R.range(52, 140);
            bits.add({
              kind: B.SHARD,
              x: b.hx,
              y: b.hy,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp - 18,
              g: 0.75,
              drag: 0.4,
              bounce: 0.35,
              life: R.range(0.24, 0.44),
              a: R.range(0, TAU),
              va: R.range(-18, 18),
              s: R.range(1.3, 2.3),
              c: k % 2 ? b.col : WHITE,
            });
          }
        }
      }
      for (let i = 0; i < cBolts.length; i++) {
        const b = cBolts[i];
        if (!hitBolt[i] && t >= b.tHit) {
          hitBolt[i] = 1;
          lights.add(b.hx, b.hy, 30, b.col, 0.65, 0.20);
          hitRings.push({ x: b.hx, y: b.hy, col: b.col, rMax: 16, age: 0, max: 0.24 });
          ps.spawn(P.STAR, b.hx, b.hy, 0, -6, 0.22, WHITE, 1.5);
        }
      }
      for (let i = hitRings.length - 1; i >= 0; i--) {
        hitRings[i].age += dt;
        if (hitRings[i].age >= hitRings[i].max || t >= T_KO) hitRings.splice(i, 1);
      }

      // Stage 6 KO: Sequential crystal cracks flash briefly ("咔")!
      if (t >= T_KO && t < T_KO_CURL) {
        const u = seg(t, T_KO, T_KO_CURL);
        for (let i = 0; i < PRISMS.length; i++) {
          const tStart = i * (0.72 / PRISMS.length);
          if (!crackedFlashed[i] && u >= tStart + 0.02) {
            crackedFlashed[i] = 1;
            const [ax, ay] = PRISMS[i];
            ps.spawn(P.STAR, X_ATK + ax * 0.9, ay - 8, R.range(-12, 12), -R.range(10, 26), 0.18, WHITE, 1.2);
          }
        }
      }

      // Stage 6 KO: Shatter into colorful floor crystal shards -> soaring rainbow light motes!
      if (!koShattered && t >= T_KO_SHATTER) {
        koShattered = true;
        lights.add(X_ATK, -10, 44, WHITE, 0.72, 0.22);
        for (let i = 0; i < 40; i++) {
          const a = -Math.PI * 0.5 + R.range(-1.35, 1.35);
          const sp = R.range(36, 138);
          bits.add({
            kind: B.SHARD,
            x: X_ATK + R.range(-10, 10),
            y: -R.range(4, 15),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 16,
            g: 0.85,
            drag: 0.55,
            bounce: 0.34,
            life: R.range(0.32, 0.48),
            a: R.range(0, TAU),
            va: R.range(-16, 16),
            s: R.range(1.5, 3.0),
            c: Pal[i % 7],
          });
        }
      }

      if (t >= T_KO_SHATTER - 0.05 && t < T_END - 0.56) {
        koMoteAcc += dt * 135;
        while (koMoteAcc >= 1) {
          koMoteAcc -= 1;
          ps.spawn(
            P.MOTE,
            X_ATK + R.range(-48, 52),
            -R.range(2, 18),
            R.range(-18, 18),
            -R.range(52, 138),
            R.range(0.32, 0.48),
            Pal[R.int(0, 6)],
            R.range(1.3, 2.2),
          );
        }
      }

      ps.update(dt);
      bits.update(dt);
      lights.update(dt);

      if (t >= T_END - 0.12) {
        ps.list.length = 0;
        bits.list.length = 0;
        lights.list.length = 0;
        hitRings.length = 0;
        walkGlints.length = 0;
      } else {
        cullParticles(ps, X0, Y0, X1, Y1);
        cullBits(bits, X0, Y0, X1, Y1);
      }
    },

    drawBack(p) {
      if (t >= T_END - 0.08) return;
      const st = hedgehogStateAt(t);

      // 1. Ground shadow
      if (st.visible) {
        const shW = st.koSideRoll > 0 ? 17 : 15;
        shadow(p, st.x, 1, shW, 4);
      }

      // 2. Stage 1 Idle & Stage 2A-B Quirk: Silky smooth sunbeam glow shaft hitting dorsal crystals + wandering rainbow caustics!
      if (st.sunRayK > 0.05) {
        const SUN_GOLD = hex("#fff0b8");
        for (let s = 0; s < 5; s++) {
          const uS = s / 4;
          const sx = lerp(st.x - 36, st.x - 3, uS);
          const sy = lerp(-76, -18, uS);
          safeGlow(p, sx, sy, lerp(22, 16, uS), s === 4 ? WHITE : SUN_GOLD, 0.19 * st.sunRayK);
        }

        for (let k = 0; k < 7; k++) {
          const ph = t * 1.45 + k * 0.92;
          const cx = cxCl(st.x + Math.sin(ph) * (22 + (k % 3) * 7));
          const cy = Math.min(2, -3 - Math.abs(Math.cos(ph * 0.75)) * 12 + (k % 2) * 4);
          const col = Pal[k];
          p.disc(cx, cy, 3.0, col, 0.48 * st.sunRayK);
          p.disc(cx, cy, 1.4, WHITE, 0.55 * st.sunRayK);
          safeGlow(p, cx, cy, 8, col, 0.34 * st.sunRayK);
        }
      }

      // 3. Stage 2A-2B Eco Quirk: Rainbow fan projected onto floor dot
      if (st.dotAlpha > 0.02) {
        const dx = cxCl(st.dotX), dy = cyCl(Math.min(1, st.dotY));
        for (let c = 0; c < 4; c++) {
          p.line(st.x - 3, -17 + c * 1.5, dx + (c - 1.5) * 0.6, dy, Pal[(c * 2) % 7], 0.55 * st.dotAlpha);
        }
        p.disc(dx, dy, 3.6, Pal[Math.floor(t * 14) % 7], 0.92 * st.dotAlpha);
        p.disc(dx, dy, 1.8, WHITE, st.dotAlpha);
        safeGlow(p, dx, dy, 11, Pal[4], 0.50 * st.dotAlpha);
      }

      // 4. Stage 3 Move: Light crisp crystal dust flecks beneath trotting feet
      for (const s of walkGlints) {
        const a = 1 - smooth(0.25, 1.0, s.age / s.max);
        p.disc(s.x, s.y, 1.2, s.col, a * 0.78);
      }

      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 0.08) return;
      const st = hedgehogStateAt(t);

      // A. Draw Crystal-Spined Hedgehog (`琉璃棱镜刺猬`) & get crystal tip coords!
      const tips = drawHedgehog(p, st, t, Pal, Fur, Gl);

      // B. Stage 1 Idle fine star glints
      if (t < T_QUIRK && tips.length > 0) {
        const activeTip = tips[Math.floor(t * 5) % tips.length];
        const glPh = (t * 2.5) % 1;
        if (glPh < 0.35) {
          sparkle(p, activeTip[0], activeTip[1], Math.round(4 * Math.sin((glPh / 0.35) * Math.PI)), WHITE, Pal[4], 0.55);
        }
      }

      // C. Stage 4 Basic Attack (`7.22..7.62s`): Fires ONE crisp faceted crystal spike straight toward target (`发射一颗水晶`)!
      if (t >= T_BASIC_FIRE && t <= T_BASIC_HIT) {
        const u = seg(t, T_BASIC_FIRE, T_BASIC_HIT);
        const cx = lerp(X_ATK + 11, X_BASIC_TARGET, u);
        const cy = -11 - Math.sin(u * Math.PI) * 1.5;
        // Modest translucent flight tail (plain, NOT flashy)
        drawCleanLaser(p, Math.max(X_ATK + 10, cx - 14), cy, cx, cy, Pal[4], 2.0, 0.55);
        // Faceted crystal projectile oriented directly along flight direction (rightward `0 rad`)
        drawPrism(p, cx - 6, cy, 0, 12.5, 3.2, Pal[4], Gl, 0, 0, 0.45, 1.0);
        safeGlow(p, cx + 2, cy, 8, Pal[4], 0.35);
      }

      // D. Stage 5 Skill Attack: Sequential light conduits linking erect crystals (`依次连成光路汇聚蓄力`)!
      if (t >= T_BASIC_END && t < T_SKILL_END && tips.length > 1) {
        const linkProg = t < T_SKILL_FIRE ? seg(t, T_BASIC_END + 0.05, T_SKILL_FIRE - 0.04) : 1.0;
        const nPairs = Math.min(tips.length - 1, Math.floor(linkProg * tips.length));
        for (let i = 0; i < nPairs; i++) {
          const a = tips[i], b = tips[i + 1];
          drawCleanLaser(p, a[0], a[1], b[0], b[1], Pal[i % 7], 2.6, 0.92);
          p.disc(b[0], b[1], 2.0, WHITE, 0.95);
          safeGlow(p, b[0], b[1], 8, Pal[i % 7], 0.55);
        }
        if (st.chargeK > 0.25) {
          const fx = X_ATK + 16, fy = -18;
          safeGlow(p, fx, fy, 22 * st.chargeK, Pal[Math.floor(t * 18) % 7], 0.65 * st.chargeK);
          flare(p, fx, fy, 9 * st.chargeK, 0.92, [Pal[4], Pal[2], Pal[0], WHITE]);
        }
      }

      // E. Stage 5 Skill Attack: Silky Clean Multi-Prism Array Refracted Rainbow Laser Web (ZERO Bayer black noise!)
      if (t >= T_SKILL_FIRE && t < T_KO) {
        // Soft atmospheric prism mist glow behind the laser web
        if (t < T_SKILL_END + 0.15) {
          for (const nd of nodes) {
            drawPrismNode(p, nd[0], nd[1], 3.8, Pal[4], 0.85);
          }
        }

        for (let i = 0; i < beams.length; i++) {
          const b = beams[i];
          if (t < b.t0 || t > b.tEnd) continue;
          const u = clamp((t - b.t0) / (b.tEnd - b.t0), 0, 1);
          const alphaB = 1 - smooth(0.55, 1.0, u);
          const reach1 = smooth(0, 0.16, u);
          const reach2 = smooth(0.10, 0.30, u);
          const reach3 = smooth(0.22, 0.44, u);

          const mx = lerp(b.sx, b.bx, reach1), my = lerp(b.sy, b.by, reach1);
          drawCleanLaser(p, b.sx, b.sy, mx, my, b.col, 4.4, alphaB);
          safeGlow(p, lerp(b.sx, mx, 0.5), lerp(b.sy, my, 0.5), 11, b.col, 0.36 * alphaB);

          if (b.hasSecondBounce) {
            if (reach2 > 0.02) {
              const m2x = lerp(b.bx, b.bx2, reach2), m2y = lerp(b.by, b.by2, reach2);
              drawCleanLaser(p, b.bx, b.by, m2x, m2y, b.col, 4.2, alphaB);
              drawPrismNode(p, b.bx, b.by, 3.2, b.col, alphaB);
            }
            if (reach3 > 0.02) {
              const ex = lerp(b.bx2, b.hx, reach3), ey = lerp(b.by2, b.hy, reach3);
              drawCleanLaser(p, b.bx2, b.by2, ex, ey, b.col, 4.4, alphaB);
              drawPrismNode(p, b.bx2, b.by2, 3.2, b.col, alphaB);
            }
          } else if (reach2 > 0.02) {
            const ex = lerp(b.bx, b.hx, reach2), ey = lerp(b.by, b.hy, reach2);
            drawCleanLaser(p, b.bx, b.by, ex, ey, b.col, 4.4, alphaB);
            drawPrismNode(p, b.bx, b.by, 3.2, b.col, alphaB);
          }

          // Smooth translucent 7-color air-slice lines (`七彩光线破空线`, zero Bayer black speckles!)
          drawCleanLaser(p, b.sx + 10, b.sy - 4, mx + 22, my - 4, Pal[(i + 2) % 7], 2.0, 0.72 * alphaB);
          drawCleanLaser(p, b.sx + 12, b.sy + 4, mx + 18, my + 4, Pal[(i + 4) % 7], 2.0, 0.68 * alphaB);
        }

        for (let i = 0; i < cBolts.length; i++) {
          const cb = cBolts[i];
          if (t < cb.t0 || t > cb.tHit) continue;
          const u = clamp((t - cb.t0) / cb.dur, 0, 1);
          const bx = lerp(cb.sx, cb.hx, u), by = lerp(cb.sy, cb.hy, u);
          const tx = lerp(cb.sx, cb.hx, Math.max(0, u - 0.34)), ty = lerp(cb.sy, cb.hy, Math.max(0, u - 0.34));
          drawCleanLaser(p, tx, ty, bx, by, cb.col, 2.8, 0.96);
          p.disc(bx, by, 2.5, WHITE, 0.96);
          safeGlow(p, bx, by, 10, cb.col, 0.48);
        }
      }

      // Clean Crystal-Light Shatter Impact Shockwaves & Flashes (ZERO Bayer black dither dots!)
      for (let i = 0; i < hitRings.length; i++) {
        const hr = hitRings[i];
        const u = clamp(hr.age / hr.max, 0, 1);
        const a = 1 - smooth(0.35, 1.0, u);
        const rr = hr.rMax * ease.outCubic(u);
        drawCleanRing(p, cxCl(hr.x), cyCl(hr.y), rr, 2.2, u < 0.25 ? WHITE : hr.col, a);
        drawCleanRing(p, cxCl(hr.x), cyCl(hr.y), rr * 0.62, 1.6, hr.col, a * 0.85);
        if (u < 0.28) {
          p.disc(cxCl(hr.x), cyCl(hr.y), hr.rMax * 0.32 * (1 - u * 3), WHITE, 0.92);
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
