// Thunder-Pinecone Squirrel ("critters/thunder-pinecone-squirrel" — 雷果小松鼠小怪物特效):
// 1. Idle (0.00..2.60s): A clever golden-furred squirrel stands bipedally across 5 lively cycles, tightly hugging a
//    glowing golden thunder-pinecone larger than its head while its giant fluffy lightning-bolt tail bobs & leaks arcs.
// 2. Eco Quirk (2.60..5.60s): Hurls the golden pinecone high into the sky, leaps into a mid-air backflip to smash the
//    pinecone like a baseball bat with its giant lightning tail, instantly flash-teleports 108px in a golden bolt to
//    catch it, vaults back, and smugly rubs its nose 5 times over 1.35s with proud `^ ^` eyes.
// 3. Move (5.60..8.20s): Sustained "Circus Ball-Walking" gait — places the giant golden pinecone underfoot and
//    scrambles all four little paws atop the rolling pinecone for 2.20s, driving it rapidly forward while pressing a
//    sizzling, crackling golden-lightning wheel-rut across the ground.
// 4. Attack (8.20..11.00s): Gulps the entire golden pinecone into its mouth so both cheeks balloon into giant glowing
//    spheres, slams its massive lightning tail onto the ground to overcharge, then unleashes a 1.80s Gatling barrage
//    of 48 electrified golden pinecone-shell rounds with golden air-splitting spears ("金光破空线") and dense branching
//    thunder-explosion hit bursts ("命中的密集雷电炸裂结果特效").
// 5. KO (11.00..13.00s): The pinecone tumbles from its mouth, splits cleanly into two darkening halves on the floor,
//    and the squirrel's fur & giant tail spike bolt-upright from its own runaway static before toppling stiffly
//    backward (-90 deg) flat onto its back and bursting into golden electric sparks that vanish cleanly by 13.00s.
// Builds on ../lightning/_lib.js, ../lightning/zap-hit.js, ../projectiles/_lib.js, ../projectiles/muzzle-smg.js,
// ../melee/_lib.js, and ./volt-furball.js (adapted from Sprite Fusion's open-source VFX, MIT License, Copyright (c) 2026 Hugo Duprez).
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
  hex,
  TAU,
  WHITE,
} from "../../core/index.js";
import { shadow } from "./_lib.js";
import { zigzag, bowed, stroke, crackle } from "../lightning/_lib.js";
import { flashShape, flash, casing, drawCasing } from "../projectiles/_lib.js";
import { swing, smear } from "../melee/_lib.js";
import { spikes, star } from "../impacts/_lib.js";

export const meta = {
  name: "Thunder pinecone squirrel",
  desc: "A golden squirrel hugging a giant volt-pinecone tail-bats & flash-catches it, circus-rolls leaving a lightning rut, gatling-fires volt shells, stiff-topples, and sparks out.",
  tags: ["critter", "monster", "squirrel", "lightning", "electric", "pinecone", "cute", "barrage", "one-shot"],
  size: [384, 196],
  origin: [118, 150],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 8-step Golden Squirrel Fur, Thunder-Gold Tail & Gatling Slipstream ramp
    palette: ["#220e04", "#522308", "#94460c", "#d87a16", "#ffc224", "#ffea6c", "#fff8c2", "#ffffff"],
    // 8-step Electric Cyan-Blue Arc & Lightning Detonation ramp (compatible with `stroke` & `crackle`)
    volt: ["#09142e", "#163268", "#2264b8", "#34a4f4", "#6ce2ff", "#bbf8ff", "#eefdff", "#ffffff"],
    // 6-step Golden-Chestnut Thunder-Pinecone Scale ramp
    pine: ["#1c0c05", "#441f0a", "#7c3e12", "#bc6e1a", "#f4b22c", "#ffe985"],
    seed: 37,
  },
};

// Safe interior bounds inside [384, 196] with origin [118, 150] -> x in [-118..265], y in [-150..45]
const X_MIN = -112, X_MAX = 258, Y_MIN = -142, Y_MAX = 38;

// 5-Stage Sustained Choreography Timestamps (12.00s, 360 frames — every stage sustains & loops!)
const T_QUIRK = 2.35;          // Stage 1 Idle: 0.00..2.35s (4.5 full lively bounce + tail-bob + arc-leak cycles!)
const T_TOSS = 2.48;           // Stage 2 Quirk: Hurls giant golden pinecone high into the sky!
const T_BAT_SWING = 3.02;      // High mid-air backflip begins -> giant lightning tail swings like a baseball bat!
const T_BAT_HIT = 3.22;        // CRACK! Giant lightning tail smashes pinecone rocketing 108px across the stage!
const T_FLASH_STEP = 3.50;     // Instant golden-lightning teleport ahead to snatch the speeding pinecone mid-air!
const T_RETURN_HOP = 3.80;     // Nimble vault back to X_IDLE -> 1.12s sustained 5x proud nose-rubbing (3.98..5.10s)!
const T_MOVE = 5.10;           // Stage 3 Move: Hop onto giant pinecone -> Circus Ball-Walking gait!
const T_ROLL_START = 5.32;     // 2.00s sustained rapid 4-paw scrambling & rolling + sizzling lightning rut!
const T_ROLL_END = 7.32;
const T_ATK = 7.50;            // Stage 4 Attack: Gulp entire pinecone -> giant spherical bulging cheeks!
const T_TAIL_RAISE = 7.82;
const T_TAIL_SLAM = 8.02;      // Giant lightning tail SLAMS ground behind it to overcharge!
const T_BARRAGE0 = 8.22;       // 1.66s sustained Gatling barrage of 46 electrified golden pinecone shells!
const T_BARRAGE1 = 9.88;
const T_KO = 10.10;            // Stage 5 KO: Pinecone drops, splits in half & extinguishes!
const T_PINE_DROP = 10.12;
const T_PINE_SPLIT = 10.30;
const T_TOPPLE0 = 10.88;       // After spiky rigid static shock, topples straight backward (-90 deg) onto floor!
const T_TOPPLE_HIT = 11.26;    // Lands flat on its back at y = 0, holds comedic rigid KO pose -> pops into sparks at 11.44s!
const T_SPARK_POP = 11.44;
const T_END = meta.duration;

const X_IDLE = -72;
const X_FLASH_CATCH = 36;      // 108px instant flash-step teleport catch spot during Quirk!
const X_ATK = 16;              // End of Circus Ball-Roll & Gatling firing position
const R_PINE = 9.6;            // Radius of the oversized golden thunder-pinecone (~19.5px tall, bigger than head!)

const CREAM = hex("#fff4d4");
const CREAM_SHADE = hex("#dba86c");
const NOSE_PINK = hex("#ff6374");
const EYE_DARK = hex("#140806");

// Smooth zero-dither tapered golden air-splitting Mach spear ("金光破空线")!
function drawGoldenSlipstream(p, x0, y0, x1, y1, halfThick, colCore, colMid, colEdge, alpha = 1) {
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
    const prof = Math.sin(Math.pow(u, 0.65) * Math.PI);
    const w = halfThick * prof;
    const span = Math.ceil(w);
    for (let o = -span; o <= span; o++) {
      const aw = Math.abs(o);
      if (aw > w + 0.35) continue;
      const px = bx + nx * o, py = by + ny * o;
      if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
      const coreness = 1 - aw / (w + 0.45);
      const c = coreness > 0.62 && u > 0.35 ? colCore : coreness > 0.28 ? colMid : colEdge;
      p.blend(px, py, c, alpha * (0.38 + 0.62 * coreness) * (0.35 + 0.65 * prof));
    }
    if (u > 0.45 && (i & 1) === 0) {
      p.light(bx, by, colMid, alpha * 0.28 * prof);
    }
  }
}

// Smooth zero-dither expanding shock-ring (`p.blend`, zero Bayer checkerboard!)
function drawVoltShockRing(p, cx, cy, rx, ry, colInner, colOuter, alpha) {
  if (alpha <= 0.04 || rx < 1) return;
  const steps = Math.max(24, Math.ceil(Math.max(rx, ry) * 6));
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU;
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry;
    if (x < X_MIN || x > X_MAX || y < Y_MIN || y > Y_MAX) continue;
    p.blend(x, y, colOuter, alpha * 0.85);
    const ix = cx + Math.cos(a) * (rx * 0.90), iy = cy + Math.sin(a) * (ry * 0.90);
    if (ix >= X_MIN && ix <= X_MAX && iy >= Y_MIN && iy <= Y_MAX) {
      p.blend(ix, iy, colInner, alpha * 0.65);
    }
  }
}

// Rotated ellipse helper with crisp dark outline, optional static-fur spikes, & top-left shading
function drawShadedLimb(p, cx, cy, rx, ry, ang, cLit, cBody, cShade, cOut, spikeAmt = 0, spikeFreq = 10) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const ext = Math.ceil(Math.max(rx, ry) * (1 + spikeAmt * 0.45) + 3);
  const x0 = Math.max(X_MIN, Math.floor(cx - ext)), x1 = Math.min(X_MAX, Math.ceil(cx + ext));
  const y0 = Math.max(Y_MIN, Math.floor(cy - ext)), y1 = Math.min(Y_MAX, Math.ceil(cy + ext));

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dx = px - cx, dy = py - cy;
      const lx = dx * ca + dy * sa;
      const ly = -dx * sa + dy * ca;
      let sp = 0;
      if (spikeAmt > 0.05) {
        const th = Math.atan2(ly, lx);
        sp = spikeAmt * 0.36 * Math.pow(Math.max(0, Math.cos(th * spikeFreq)), 2);
      }
      const d = Math.hypot(lx / rx, ly / ry) / (1 + sp);
      if (d > 1.16) continue;
      if (d > 0.93) {
        p.px(px, py, cOut);
      } else {
        const lit = dx * -0.6 + dy * -0.8;
        p.px(px, py, lit > rx * 0.22 ? cLit : lit < -rx * 0.25 ? cShade : cBody);
      }
    }
  }
}

// Render the OVERSIZED GLOWING GOLDEN THUNDER-PINECONE ("比它脑袋还大的发光黄金雷电松果", ~16x20 px!)
function drawThunderPinecone(p, cx, cy, ang, scale, glowPower, splitSide, G, P_RAMP) {
  const rx = 8.0 * scale;
  const ry = 9.8 * scale;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const ext = Math.ceil(Math.max(rx, ry) + 3);
  const x0 = Math.max(X_MIN, Math.floor(cx - ext)), x1 = Math.min(X_MAX, Math.ceil(cx + ext));
  const y0 = Math.max(Y_MIN, Math.floor(cy - ext)), y1 = Math.min(Y_MAX, Math.ceil(cy + ext));

  if (glowPower > 0.08) {
    p.glow(cx, cy, 20 * scale, G[4], 0.36 * glowPower);
    p.glow(cx, cy, 9 * scale, WHITE, 0.22 * glowPower);
  }

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dx = px - cx, dy = py - cy;
      const lx = dx * ca + dy * sa;
      const ly = -dx * sa + dy * ca;

      if (splitSide !== 0) {
        const jagSplit = Math.sin(ly * 0.85) * 1.3;
        if (splitSide < 0 && lx > jagSplit) continue;
        if (splitSide > 0 && lx < jagSplit) continue;
      }

      const ny = ly / ry;
      if (ny < -1.18 || ny > 1.10) continue;

      if (ny < -0.92 && Math.abs(lx) <= 1.8 * scale && splitSide >= 0) {
        p.px(px, py, ny < -1.05 ? P_RAMP[0] : P_RAMP[2]);
        continue;
      }
      if (ny < -0.98) continue;

      const taperW = rx * (1 - 0.20 * ny) * Math.sqrt(Math.max(0, 1 - ny * ny));
      const ax = Math.abs(lx);
      if (ax > taperW + 1.0) continue;

      if (ax > taperW - 0.16 || Math.abs(ny) > 0.93) {
        p.px(px, py, P_RAMP[0]);
        continue;
      }
      if (splitSide !== 0 && Math.abs(lx - Math.sin(ly * 0.85) * 1.3) < 1.3) {
        p.px(px, py, glowPower > 0.2 ? G[5] : P_RAMP[1]);
        continue;
      }

      const uScale = lx * 0.46 + ly * 0.42;
      const vScale = -lx * 0.46 + ly * 0.42;
      const fu = Math.abs((uScale % 3.4 + 3.4) % 3.4 - 1.7);
      const fv = Math.abs((vScale % 3.4 + 3.4) % 3.4 - 1.7);
      const isScaleSeam = fu < 0.44 || fv < 0.44;

      const lit = (dx * -0.65 + dy * -0.75) / ry;
      let col;
      if (isScaleSeam) {
        col = glowPower > 0.55 ? (lit > 0.08 ? WHITE : G[6]) : glowPower > 0.2 ? G[4] : P_RAMP[1];
      } else if (glowPower > 0.35) {
        col = lit > 0.30 ? G[6] : lit > -0.12 ? G[4] : P_RAMP[3];
      } else {
        col = lit > 0.25 ? P_RAMP[3] : lit > -0.15 ? P_RAMP[2] : P_RAMP[1];
      }
      p.px(px, py, col);
      if (isScaleSeam && glowPower > 0.5) {
        p.light(px, py, G[5], 0.22 * glowPower);
      }
    }
  }
}

// Render the GIANT FLUFFY LIGHTNING-BOLT TAIL ("身后拖着一条巨大的闪电形状蓬松大尾巴", ~36px majestic Z-bolt!)
function drawGiantLightningTail(p, rootX, rootY, baseAng, wagBend, bristled, shockFlash, G, V_RAMP, tt, seedArc, alpha = 1) {
  // When electrocuted stiff (`bristled > 0.5`), tighten the Z-jag slightly so the upright lightning-rod tail
  // lies 100% flat along the stone floor when the squirrel topples `-90 deg` onto its back!
  const jagStep = lerp(1.15, 0.72, bristled);
  const j0 = [rootX, rootY];
  const a1 = baseAng + wagBend * 0.55;
  const j1 = [j0[0] + Math.cos(a1) * 12.5, j0[1] + Math.sin(a1) * 12.5];
  const a2 = a1 + jagStep + wagBend * 0.30;
  const j2 = [j1[0] + Math.cos(a2) * 8.8, j1[1] + Math.sin(a2) * 8.8];
  const a3 = a1 - 0.06 + wagBend * 0.80;
  const j3 = [j2[0] + Math.cos(a3) * 17.0, j2[1] + Math.sin(a3) * 17.0];

  const joints = [j0, j1, j2, j3];
  const radii = [3.6, 5.6, 6.2, 1.1];

  let minX = X_MAX, maxX = X_MIN, minY = Y_MAX, maxY = Y_MIN;
  for (const [jx, jy] of joints) {
    minX = Math.min(minX, jx - 11); maxX = Math.max(maxX, jx + 11);
    minY = Math.min(minY, jy - 11); maxY = Math.max(maxY, jy + 11);
  }
  const x0 = Math.max(X_MIN, Math.floor(minX)), x1 = Math.min(X_MAX, Math.ceil(maxX));
  const y0 = Math.max(Y_MIN, Math.floor(minY)), y1 = Math.min(Y_MAX, Math.ceil(maxY));

  p.glow(j2[0], j2[1], 22, G[4], 0.26 * alpha);

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      let bestNorm = 99, bestLit = 0, bestSeg = 0;
      for (let s = 0; s < 3; s++) {
        const [ax, ay] = joints[s], [bx, by] = joints[s + 1];
        const vx = bx - ax, vy = by - ay;
        const len2 = vx * vx + vy * vy || 1;
        const u = clamp(((px - ax) * vx + (py - ay) * vy) / len2, 0, 1);
        const cx = ax + vx * u, cy = ay + vy * u;
        let rSeg = lerp(radii[s], radii[s + 1], u);
        if (s === 2) rSeg = lerp(7.2, 0.9, Math.pow(u, 0.86));

        const angP = Math.atan2(py - cy, px - cx);
        const tuft = bristled > 0.1
          ? bristled * 3.2 * Math.pow(Math.max(0, Math.cos(angP * 9 + s * 2.3)), 2)
          : 0.95 * Math.sin(angP * 6 + s * 2.1);
        const effR = Math.max(0.85, rSeg + tuft);
        const nd = Math.hypot(px - cx, py - cy) / effR;
        if (nd < bestNorm) {
          bestNorm = nd;
          bestLit = ((px - cx) * -0.55 + (py - cy) * -0.82) / effR;
          bestSeg = s + u;
        }
      }

      if (bestNorm > 1.15) continue;
      let col;
      if (bestNorm > 0.92) {
        col = shockFlash ? WHITE : G[0];
      } else if (shockFlash) {
        col = bestNorm < 0.58 ? WHITE : V_RAMP[5];
      } else if (bestLit > 0.22 || bestSeg > 2.32) {
        col = bestLit > 0.50 ? WHITE : G[6];
      } else if (bestLit > -0.22) {
        col = G[4];
      } else {
        col = bestSeg < 0.65 ? G[2] : G[3];
      }

      if (alpha >= 0.98) {
        p.px(px, py, col);
      } else {
        p.blend(px, py, col, alpha);
      }
    }
  }

  // Crisp Leaking Electric Arcs ("正一翘一翘地漏着电弧") jumping off the jagged knees of the giant tail!
  if (seedArc && alpha >= 0.95) {
    const arcSlot = Math.floor(tt * 14);
    const arcRng = new Rng(seedArc + arcSlot * 31);
    if (arcRng.chance(0.86)) {
      const pStart = arcRng.chance(0.55) ? j1 : j2;
      const pEnd = arcRng.chance(0.78) ? j3 : [j2[0] + arcRng.range(-8, 6), Math.min(-2, j2[1] - arcRng.range(4, 12))];
      const tailBolt = bowed(arcRng, pStart[0], pStart[1], pEnd[0], pEnd[1], arcRng.range(-5, 5), 0.30, 0.3);
      crackle(p, tailBolt, 0.88, V_RAMP, 0.38, 1);
    }
  }

  return joints;
}

const EAR_INNER = hex("#f7b89c");

// Tall, pointed triangular woodland-squirrel ear with inner conch shading & dark-amber ear-tip fur tuft!
function drawSquirrelEar(p, bx, by, tx, ty, halfW, isNear, cLit, cMid, cTuft, cOut, spikeAmt = 0) {
  const vx = tx - bx, vy = ty - by;
  const len = Math.hypot(vx, vy) || 1;
  const ux = vx / len, uy = vy / len;
  const nx = -uy, ny = ux; // points toward front/face side of ear
  const pad = Math.ceil(halfW + 3 + spikeAmt * 2);
  const x0 = Math.max(X_MIN, Math.floor(Math.min(bx, tx) - pad));
  const x1 = Math.min(X_MAX, Math.ceil(Math.max(bx, tx) + pad));
  const y0 = Math.max(Y_MIN, Math.floor(Math.min(by, ty) - pad));
  const y1 = Math.min(Y_MAX, Math.ceil(Math.max(by, ty) + pad));

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dx = px - bx, dy = py - by;
      const u = (dx * ux + dy * uy) / len;
      if (u < -0.10 || u > 1.12) continue;
      const v = dx * nx + dy * ny;
      // Sleek leaf-triangle profile swelling slightly near base (`u ~ 0.25`) then tapering to a sharp 1px fur-tuft tip!
      const wProfile = u <= 1.0
        ? halfW * Math.pow(Math.max(0, 1 - u), 0.72) * Math.min(1, 0.68 + u * 1.8)
        : 0.45 * Math.max(0, 1.12 - u) * 8;
      if (Math.abs(v) > wProfile + 0.85) continue;

      if (u > 0.76) {
        // Signature pointed squirrel ear-tip tuft ("耳尖簇毛")!
        p.px(px, py, Math.abs(v) > wProfile - 0.15 ? cOut : cTuft);
      } else if ((Math.abs(v) > wProfile - 0.18 && u > 0.12) || u > 0.96) {
        p.px(px, py, cOut);
      } else if (isNear && u > 0.16 && u < 0.64 && v > -0.15 && v < wProfile * 0.62) {
        p.px(px, py, EAR_INNER);
      } else {
        p.px(px, py, v < 0 ? cLit : cMid);
      }
    }
  }
}

// Render the CLEVER GOLDEN WOODLAND SQUIRREL PUPPET
// Authentic squirrel silhouette: arched spine, plump haunches, tall pointed tufted ears,
// sloping forehead & forward-projecting tapered snout/muzzle (NOT a round ball!), pale eye-ring + almond eye,
// and fluffy cheek ruff (which inflates into huge spherical pouches in Stage 4 Attack!).
function drawGoldenSquirrel(p, st, G, V_RAMP, P_RAMP, tt, seed, alpha = 1) {
  const {
    hipX, hipY, bodyAngle,
    pivotOffY = 0,
    tailBaseAng, tailWag,
    cheekPuff,
    mouthOpen,
    eyeMode,
    pawMode,
    bristled,
    shockFlash = false,
    holdingPinecone,
    pineGlow,
  } = st;

  const ca = Math.cos(bodyAngle), sa = Math.sin(bodyAngle);
  const toWorld = (lx, ly) => {
    const dy = ly - pivotOffY;
    return [hipX + lx * ca - dy * sa, hipY + pivotOffY + lx * sa + dy * ca];
  };
  const toLocal = (wx, wy) => {
    const dx = wx - hipX, dy = wy - (hipY + pivotOffY);
    return [dx * ca + dy * sa, -dx * sa + dy * ca + pivotOffY];
  };

  const cOut = shockFlash ? WHITE : G[0];
  const cLit = shockFlash ? WHITE : G[6];
  const cMid = shockFlash ? V_RAMP[5] : G[4];
  const cDark = shockFlash ? G[5] : G[2];
  const cTuft = shockFlash ? WHITE : P_RAMP[2];

  // 1. Giant Fluffy Lightning-Bolt Tail!
  const [tRootX, tRootY] = toWorld(-5.4, -6.2);
  drawGiantLightningTail(
    p,
    tRootX,
    tRootY,
    bodyAngle + tailBaseAng,
    tailWag,
    bristled,
    shockFlash,
    G,
    V_RAMP,
    tt,
    alpha >= 0.95 ? seed : 0,
    alpha,
  );

  // Translucent golden-volt afterimage silhouette during Stage 2 Flash-Step Teleport
  if (alpha < 0.95) {
    const [gx, gy] = toWorld(1.5, -12);
    for (let dy = -15; dy <= 11; dy++) {
      for (let dx = -8; dx <= 11; dx++) {
        if (Math.hypot(dx / 8.0, dy / 13.0) <= 1.0) {
          p.blend(gx + dx, gy + dy, dy < -4 ? WHITE : V_RAMP[5], alpha * 0.65);
        }
      }
    }
    return;
  }

  // 2. Far Pointed Tufted Squirrel Ear & Far Hind Foot (behind unified body/head!)
  const earTwitch = eyeMode === "normal" ? Math.sin(tt * 9.5) * 0.7 : 0;
  {
    const [fbx, fby] = toWorld(2.8, -23.8);
    const [ftx, fty] = toWorld(2.2 + earTwitch * 0.4, -31.2);
    drawSquirrelEar(p, fbx, fby, ftx, fty, 2.3, false, G[4], G[3], cTuft, cOut, bristled);
  }

  const scramblePh = tt * 25;
  if (pawMode === "scramble") {
    const [fhx, fhy] = toWorld(-1.6 + Math.cos(scramblePh + Math.PI) * 3.8, 1.4 + Math.sin(scramblePh + Math.PI) * 2.1);
    drawShadedLimb(p, fhx, fhy, 3.6, 1.9, bodyAngle + 0.2, cLit, cMid, cDark, cOut);
  } else {
    const [fhx, fhy] = toWorld(3.2, -1.3);
    drawShadedLimb(p, fhx, fhy, 4.6, 1.9, bodyAngle, cLit, cMid, cDark, cOut, bristled * 0.5, 6);
  }

  // 3. UNIFIED WOODLAND SQUIRREL BODY + ARCHED NECK + HAZELNUT/ACORN SQUIRREL HEAD & SHORT CUTE MUZZLE!
  // Capsule-segment helper returning normalized distance (`<= 1` is inside!)
  const segDist = (lx, ly, ax, ay, ra, bx, by, rb) => {
    const vx = bx - ax, vy = by - ay;
    const l2 = vx * vx + vy * vy || 1;
    const u = clamp(((lx - ax) * vx + (ly - ay) * vy) / l2, 0, 1);
    const r = lerp(ra, rb, u);
    return Math.hypot(lx - (ax + vx * u), ly - (ay + vy * u)) / r;
  };

  const corners = [toWorld(-11, -30), toWorld(17, -30), toWorld(-11, 4), toWorld(17, 4)];
  const bx0 = Math.max(X_MIN, Math.floor(Math.min(...corners.map((c) => c[0])) - 3));
  const bx1 = Math.min(X_MAX, Math.ceil(Math.max(...corners.map((c) => c[0])) + 3));
  const by0 = Math.max(Y_MIN, Math.floor(Math.min(...corners.map((c) => c[1])) - 3));
  const by1 = Math.min(Y_MAX, Math.ceil(Math.max(...corners.map((c) => c[1])) + 3));

  for (let py = by0; py <= by1; py++) {
    for (let px = bx0; px <= bx1; px++) {
      const [lx, ly] = toLocal(px, py);

      // (a) Plump pear haunch `(-2.2, -6.2)` -> arched mid-spine `(0.6, -11.4)` -> nimble neck `(2.2, -16.0)`
      const dTorsoA = segDist(lx, ly, -2.2, -6.2, 5.8, 0.6, -11.4, 5.1);
      const dTorsoB = segDist(lx, ly, 0.6, -11.4, 5.1, 2.2, -16.0, 3.9);

      // (b) Authentic Hazelnut-Shaped Squirrel Head (neither a round lollipop ball NOR a long fox snout!):
      //     - High rounded forehead/crown `(1.8, -21.2, r=5.0)`
      //     - Short, cute, snub-tapered squirrel muzzle curving down to `(8.6, -19.5, r=1.85)`
      //     - Plump squirrel cheek `(3.8, -18.2, r=3.5)` + fluffy backward cheek-ruff tuft `(-3.2, -18.4)`
      const dCrown = Math.hypot((lx - 1.8) / 5.1, (ly + 21.1) / 4.85);
      const dMuzzle = segDist(lx, ly, 3.2, -20.5, 3.85, 8.5, -19.5 + mouthOpen * 0.3, 1.75);
      const dCheekBase = Math.hypot((lx - 3.8) / 3.9, (ly + 18.2) / 3.1);
      const dCheekRuff = segDist(lx, ly, 1.0, -19.0, 2.9, -3.3, -18.2, 0.75);

      // (c) Stage 4 Giant Stuffed Left & Right Cheek Pouches merged seamlessly into the squirrel's face!
      let dStuffedNear = 99, dStuffedFar = 99;
      if (cheekPuff > 0.06) {
        const rNear = 7.0 * cheekPuff;
        const rFar = 5.8 * cheekPuff;
        dStuffedNear = Math.hypot((lx - 3.2) / rNear, (ly + 16.5) / (rNear * 0.94));
        dStuffedFar = Math.hypot((lx - 8.6) / rFar, (ly + 17.5) / (rFar * 0.92));
      }

      let d = Math.min(dTorsoA, dTorsoB, dCrown, dMuzzle, dCheekBase, dCheekRuff, dStuffedNear, dStuffedFar);

      // Spiky static-electrocuted fur bristles in Stage 5 KO!
      if (bristled > 0.08 && d < 1.45) {
        const angS = Math.atan2(ly + 14, lx - 2);
        const sp = bristled * 0.34 * Math.pow(Math.max(0, Math.cos(angS * 13)), 2);
        d /= (1 + sp);
      }

      if (d > 1.14) continue;
      if (d > 0.91) {
        p.px(px, py, cOut);
        continue;
      }
      if (shockFlash) {
        p.px(px, py, d < 0.55 ? WHITE : V_RAMP[5]);
        continue;
      }

      // Stage 4: Two huge spherical glowing golden cheek pouches with a crisp crease between near & far pouch!
      if (cheekPuff > 0.15 && (dStuffedNear < 0.94 || dStuffedFar < 0.94) && ly > -20.5) {
        if (dStuffedNear < 0.94) {
          const cLitAmt = (lx - 3.2) * 0.25 + (-16.5 - ly) * 0.35;
          const seam = (dStuffedNear > 0.78 && lx < 1.4) || (dStuffedNear > 0.80 && dStuffedFar < 0.95 && lx > 5.8);
          p.px(px, py, seam ? G[2] : cLitAmt > 1.1 ? WHITE : cLitAmt > -0.4 ? G[5] : G[4]);
        } else {
          const cLitFar = (lx - 8.6) * 0.22 + (-17.5 - ly) * 0.35;
          p.px(px, py, cLitFar > 0.8 ? WHITE : G[5]);
        }
        continue;
      }

      // Rich Golden-Amber Woodland Squirrel Fur Patterning:
      const inCreamBelly = ly > -15.8 && ly < -2.6 && lx > lerp(1.0, 3.1, clamp((-ly - 3) / 12.5));
      const inCreamChin = cheekPuff < 0.25 && ly > -17.8 && ly < -15.4 && lx > 4.2 && lx < 8.4;

      if (inCreamBelly || inCreamChin) {
        p.px(px, py, ly < -8.5 ? CREAM : CREAM_SHADE);
      } else {
        const dorsal = (lx < -1.6 && ly > -19.5) || (ly < -22.5 && lx < 0.2);
        const sunlitCrown = (ly < -23.4 && lx >= 0.2 && lx <= 5.5) || (ly < -20.8 && lx > 5.8 && d < 0.75);
        const cheekHighlight = ly > -20.2 && ly < -17.5 && lx > 2.2 && lx < 6.5 && d < 0.75;
        if (sunlitCrown || cheekHighlight) {
          p.px(px, py, G[5]);
        } else if (dorsal) {
          p.px(px, py, d > 0.70 ? P_RAMP[3] : G[3]);
        } else {
          p.px(px, py, G[4]);
        }
      }
    }
  }
  if (cheekPuff > 0.15) {
    const [ncx, ncy] = toWorld(5.4, -17.0);
    p.glow(ncx, ncy, 18 * cheekPuff, G[5], 0.38 * cheekPuff);
  }

  // 4. Muscular Folded Squirrel Thigh/Haunch & Nimble Long Hind Foot
  if (pawMode === "scramble") {
    const [nhx, nhy] = toWorld(-2.6 + Math.cos(scramblePh) * 4.0, 1.6 + Math.sin(scramblePh) * 2.2);
    drawShadedLimb(p, nhx, nhy, 3.8, 2.0, bodyAngle + 0.25, cLit, cMid, cDark, cOut);
  } else if (pawMode === "stiff") {
    const [nhx, nhy] = toWorld(3.2, -0.5);
    drawShadedLimb(p, nhx, nhy, 4.8, 2.0, bodyAngle + 0.28, cLit, cMid, cDark, cOut, bristled * 0.75, 7);
  } else {
    const [thx, thy] = toWorld(-1.6, -5.0);
    drawShadedLimb(p, thx, thy, 4.2, 3.5, bodyAngle - 0.3, G[5], G[4], G[3], cOut);
    const [nhx, nhy] = toWorld(-0.4, -1.3);
    drawShadedLimb(p, nhx, nhy, 5.2, 1.9, bodyAngle, cLit, cMid, cDark, cOut);
  }

  // 5. Near Tall Pointed Tufted Squirrel Ear (with rosy inner conch & dark chestnut fur tuft!)
  {
    const [nbx, nby] = toWorld(0.6, -23.6);
    const [ntx, nty] = toWorld(-1.3 - earTwitch * 0.5, -31.8);
    drawSquirrelEar(p, nbx, nby, ntx, nty, 2.6, true, G[5], G[4], cTuft, cOut, bristled);
  }

  // Wide Open Gatling Mouth Cavity (`mouthOpen > 0.1`, right beneath the snub squirrel snout!)
  if (mouthOpen > 0.1) {
    const [mx, my] = toWorld(8.2, -17.6);
    drawShadedLimb(p, mx, my, 2.6 * mouthOpen, 3.2 * mouthOpen, bodyAngle, WHITE, G[6], P_RAMP[1], cOut);
  }

  // Cute Dark-Chestnut / Berry-Pink Button Nose at the tip of the short curved squirrel muzzle `(9.2, -19.6)`!
  const [noseX, noseY] = toWorld(9.2 + cheekPuff * 1.2, -19.6);
  const nxR = Math.round(noseX), nyR = Math.round(noseY);
  p.px(nxR, nyR, P_RAMP[0]);
  p.px(nxR + 1, nyR, NOSE_PINK);

  // Large Soulful Glossy Almond Squirrel Eye (`3x3` dark obsidian + crisp white upper-front catchlight!)
  const [eyeX, eyeY] = toWorld(4.8, -21.0);
  const ex = Math.round(eyeX), ey = Math.round(eyeY);
  if (eyeMode === "happy") {
    p.px(ex - 1, ey, EYE_DARK);
    p.px(ex, ey - 1, EYE_DARK);
    p.px(ex + 1, ey - 1, EYE_DARK);
    p.px(ex + 2, ey, EYE_DARK);
  } else if (eyeMode === "shock") {
    p.px(ex, ey, EYE_DARK);
    p.px(ex - 1, ey - 1, EYE_DARK);
    p.px(ex + 1, ey + 1, EYE_DARK);
    p.px(ex - 1, ey + 1, EYE_DARK);
    p.px(ex + 1, ey - 1, EYE_DARK);
  } else if (eyeMode === "fierce") {
    p.px(ex - 1, ey, EYE_DARK);
    p.px(ex, ey, EYE_DARK);
    p.px(ex + 1, ey, EYE_DARK);
    p.px(ex, ey + 1, EYE_DARK);
    p.px(ex + 1, ey + 1, EYE_DARK);
    p.px(ex - 1, ey - 1, G[0]);
    p.px(ex + 1, ey - 1, WHITE);
  } else {
    const blink = Math.sin(tt * 2.8) > 0.95;
    if (blink) {
      p.px(ex - 1, ey, EYE_DARK);
      p.px(ex, ey, EYE_DARK);
      p.px(ex + 1, ey, EYE_DARK);
    } else {
      // Big expressive 2x3 + almond corner squirrel eye with bright catchlight & subtle cream lower eye-rim!
      p.px(ex - 1, ey + 1, CREAM);
      p.px(ex, ey + 2, CREAM);
      p.px(ex - 1, ey, EYE_DARK);
      p.px(ex, ey - 1, EYE_DARK);
      p.px(ex + 1, ey - 1, EYE_DARK);
      p.px(ex, ey, EYE_DARK);
      p.px(ex + 1, ey, EYE_DARK);
      p.px(ex, ey + 1, EYE_DARK);
      p.px(ex + 1, ey + 1, EYE_DARK);
      p.px(ex + 1, ey - 1, WHITE);
    }
  }

  // 6. Held Giant Golden Pinecone + Articulated Nimble Squirrel Forepaws!
  if (holdingPinecone) {
    // Lowered slightly (`-9.4`) so the squirrel's cute curved muzzle, pink nose, & big almond eye stay 100% clear!
    const holdOffX = pawMode === "rubNose" ? 10.4 : 10.2;
    const holdOffY = pawMode === "rubNose" ? -7.2 : -9.4;
    const [pcx, pcy] = toWorld(holdOffX, holdOffY);
    drawThunderPinecone(p, pcx, pcy, bodyAngle + (pawMode === "rubNose" ? 0.35 : 0.20), 1.0, pineGlow, 0, G, P_RAMP);
  }

  if (pawMode === "hug") {
    const [px1, py1] = toWorld(6.8, -11.0);
    drawShadedLimb(p, px1, py1, 4.2, 2.1, bodyAngle + 0.22, cLit, cMid, cDark, cOut);
  } else if (pawMode === "rubNose") {
    // Smugly wiping its nimble golden forepaw right across its cute squirrel nose!
    const wipe = Math.sin(tt * 22);
    const [px1, py1] = toWorld(8.6 + wipe * 1.6, -19.2 + wipe * 0.5);
    drawShadedLimb(p, px1, py1, 3.6, 1.8, bodyAngle - 0.50 + wipe * 0.25, WHITE, G[5], G[3], cOut);
    if (wipe > 0.15) {
      const [sx, sy] = toWorld(12.2, -23.5);
      sparkle(p, sx, sy, 4, WHITE, G[5], 0.85);
    }
  } else if (pawMode === "scramble") {
    const [fp1x, fp1y] = toWorld(4.4 + Math.cos(scramblePh + 1.6) * 3.6, -3.8 + Math.sin(scramblePh + 1.6) * 2.4);
    drawShadedLimb(p, fp1x, fp1y, 3.4, 1.9, bodyAngle + 0.65, cLit, cMid, cDark, cOut);
  } else if (pawMode === "stiff") {
    const [px1, py1] = toWorld(7.2, -13.0);
    drawShadedLimb(p, px1, py1, 4.6, 2.0, bodyAngle - 0.2, cLit, cMid, cDark, cOut, bristled * 0.75, 7);
  } else {
    const [px1, py1] = toWorld(5.6, -13.8);
    drawShadedLimb(p, px1, py1, 3.8, 2.0, bodyAngle - 0.45, cLit, cMid, cDark, cOut);
  }
}

// Draw a flying Electrified Golden Pinecone-Shell Projectile ("带电的黄金松果壳弹幕")
function drawPineconeShellBullet(p, x, y, ang, G, V_RAMP, P_RAMP, idx, tt) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  p.glow(x, y, 12, G[5], 0.44);

  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -7; dx <= 7; dx++) {
      const lx = dx * ca + dy * sa;
      const ly = -dx * sa + dy * ca;
      const halfW = lx >= 0 ? 3.6 * (1 - lx / 6.5) : 3.6 * (1 + lx / 4.8);
      if (halfW <= 0 || Math.abs(ly) > halfW + 0.85) continue;
      const px = Math.round(x + dx), py = Math.round(y + dy);
      if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;

      if (Math.abs(ly) > halfW - 0.2) {
        p.px(px, py, P_RAMP[0]);
      } else if (lx > 1.6) {
        p.px(px, py, WHITE);
      } else if (Math.abs(ly) < 1.1) {
        p.px(px, py, G[6]);
      } else {
        p.px(px, py, ly < 0 ? G[5] : P_RAMP[4]);
      }
    }
  }

  const waggle = Math.sin(tt * 48 + idx * 1.9) * 2.5;
  drawGoldenSlipstream(p, x - ca * 22, y - sa * 22 + waggle * 0.4, x - ca * 2, y - sa * 2, 1.35, WHITE, G[5], V_RAMP[4], 0.92);
}

// Draw Dense High-Impact Lightning Explosion Hit-Result VFX ("命中的密集雷电炸裂结果特效")!
function drawThunderShellHit(p, hit, age, G, V_RAMP) {
  const u = age / hit.dur;
  if (u < 0 || u >= 1) return;

  if (u < 0.42) {
    const us = u / 0.42;
    flare(p, hit.hx, hit.hy, 19 * (1 - us), 0.88 * (1 - us), [WHITE, G[6], V_RAMP[4]]);
    star(
      p,
      hit.hx,
      hit.hy,
      hit.spikeSet,
      0.85 + 0.75 * ease.outQuart(us),
      1 - us * 0.68,
      [V_RAMP[2], V_RAMP[4], G[5], WHITE],
      1 - us * 0.80,
      2.5,
    );
    const rRing = 5 + 22 * ease.outCubic(us);
    drawVoltShockRing(p, hit.hx, hit.hy, rRing, rRing * 0.82, WHITE, (hit.idx & 1) ? V_RAMP[4] : G[5], (1 - us) * 0.78);
  }

  if (u < 0.76) {
    const boltK = 1 - u / 0.76;
    const useGold = (hit.idx & 1) === 0;
    const Ramp = useGold ? G : V_RAMP;
    for (let bi = 0; bi < hit.bolts.length; bi++) {
      if (bi === 0 && u < 0.48) {
        stroke(p, hit.bolts[bi], boltK, Ramp, 0.92, { hero: u < 0.12, light: 0.42, a: 1 });
      } else {
        crackle(p, hit.bolts[bi], boltK * 0.95, bi % 2 === 0 ? V_RAMP : G, 0.36, 1);
      }
    }
  }

  p.glow(hit.hx, hit.hy, 24 * (1 - u * 0.35), (hit.idx & 1) ? V_RAMP[4] : G[5], 0.42 * (1 - u));
}

export function create(o) {
  const G = fit(o.palette, 8);
  const V_RAMP = fit(o.volt, 8);
  const P_RAMP = fit(o.pine, 6);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const ps = new Particles({
    rng: R,
    ground: floor,
    sparks: [WHITE, G[6], G[4], V_RAMP[4]],
    haze: G[4],
  });
  const lights = new Lights();

  // Pre-build Stage 2 Quirk Baseball-Smash Star & 108px Teleport Lightning Bolt!
  const batHitSpikes = spikes(R, 8, 0, { len: [14, 24], w: [1.6, 2.4], fwd: 0.55, back: 0.45, jag: 0.5 });
  const teleportBolt = zigzag(R, X_IDLE + 6, -24, X_FLASH_CATCH - 6, -36, 0.24, 0.45);
  const teleportBoltSub = bowed(R, X_IDLE + 6, -22, X_FLASH_CATCH - 6, -34, -10, 0.28, 0.35);

  // Pre-build Stage 4 Heavy Tail-Slam Ground Overcharge Bolts!
  const chargeBoltA = bowed(R, X_ATK - 16, 0, X_ATK + 6, -20, -9, 0.28, 0.4);
  const chargeBoltB = zigzag(R, X_ATK - 32, 0, X_ATK + 20, 0, 0.30, 0.35);
  const chargePillar = zigzag(R, X_ATK - 14, 0, X_ATK - 12, -54, 0.24, 0.4);

  // Pre-build Stage 4 Gatling Barrage: 48 Electrified Golden Pinecone-Shell Rounds (`8.95..10.60s`)!
  const NUM_SHELLS = 48;
  const shells = Array.from({ length: NUM_SHELLS }, (_, i) => {
    const tFire = T_BARRAGE0 + (i / NUM_SHELLS) * (T_BARRAGE1 - T_BARRAGE0 - 0.16) + R.range(0, 0.010);
    const laneAng = ((i % 5) - 2) * 0.072 + R.range(-0.025, 0.025);
    const speed = R.range(420, 510);
    // Keep impacts well inside right canvas border (`X_MAX = 244`) so zero sparks ever clip!
    const hx = clamp(128 + (i % 7) * 11.5 + R.range(-4, 5), 124, 202);
    const flightDur = (hx - (X_ATK + 16)) / (Math.cos(laneAng) * speed);
    const hy = clamp(-20 + Math.sin(laneAng) * speed * flightDur, -56, -4);
    const hitDur = R.range(0.30, 0.42);

    const bolts = Array.from({ length: 4 }, (_, bi) => {
      const ba = bi === 3
        ? Math.PI * 0.5 + R.range(-0.35, 0.35)
        : (bi / 3) * TAU + i * 0.85 + R.range(-0.35, 0.35);
      const bLen = bi === 3 ? Math.max(12, -hy + 2) : R.range(18, 33);
      const ex = clamp(hx + Math.cos(ba) * bLen, X_MIN + 16, X_MAX - 16);
      const ey = clamp(hy + Math.sin(ba) * bLen * (bi === 3 ? 1 : 0.85), Y_MIN + 16, 2);
      return zigzag(R, hx, hy, ex, ey, 0.32, 0.35);
    });

    return {
      idx: i,
      tFire,
      tHit: tFire + flightDur,
      flightDur,
      hitDur,
      dur: hitDur,
      ang: laneAng,
      mx: X_ATK + 16,
      my: -20 + R.range(-1.8, 1.8),
      hx,
      hy,
      bolts,
      spikeSet: spikes(R, 8, laneAng, { len: [12, 22], w: [1.4, 2.2], fwd: 0.65, back: 0.45, jag: 0.55 }),
      shrapnelVx: R.range(-72, 42),
      shrapnelVy: -R.range(70, 140),
      shrapnelSpin: R.sign() * R.range(16, 28),
    };
  });

  // Simulation triggers
  let t = 0;
  let firedBatHit = false;
  let firedFlashStep = false;
  let firedTailSlam = false;
  const firedShellHits = new Uint8Array(NUM_SHELLS);
  let firedPineSplit = false;
  let firedToppleHit = false;
  let firedSparkPop = false;
  let rutSparkAcc = 0;

  return {
    update(dt) {
      t += dt;

      // Stage 2 Quirk: Baseball-bat tail smash & 108px flash-step teleport sparks
      if (!firedBatHit && t >= T_BAT_HIT) {
        firedBatHit = true;
        lights.add(X_IDLE + 12, -44, 56, G[5], 0.78, 0.26);
        for (let i = 0; i < 18; i++) {
          const a = R.range(-0.55, 0.55), sp = R.range(80, 185);
          ps.spawn(P.SPARK, X_IDLE + 12, -44, Math.cos(a) * sp, Math.sin(a) * sp - 12, R.range(0.16, 0.30), i % 2 ? G[6] : V_RAMP[5], 1);
        }
      }
      if (!firedFlashStep && t >= T_FLASH_STEP) {
        firedFlashStep = true;
        lights.add(X_IDLE, -22, 46, G[5], 0.64, 0.24);
        lights.add(X_FLASH_CATCH, -34, 52, V_RAMP[5], 0.72, 0.26);
        for (let i = 0; i < 12; i++) {
          ps.spawn(P.SPARK, lerp(X_IDLE + 4, X_FLASH_CATCH, i / 11), -30 + R.range(-6, 6), R.range(-25, 48), -R.range(15, 42), R.range(0.16, 0.26), i % 2 ? WHITE : G[5], 1);
        }
      }

      // Stage 3 Move: Sizzling sparks popping off the rolling thunder-pinecone wheel-rut!
      if (t >= T_ROLL_START && t < T_ROLL_END) {
        const uRoll = seg(t, T_ROLL_START, T_ROLL_END);
        const curX = lerp(X_IDLE, X_ATK, ease.inOutSine(uRoll));
        rutSparkAcc += dt * 28;
        while (rutSparkAcc >= 1) {
          rutSparkAcc -= 1;
          ps.spawn(
            P.SPARK,
            curX - R.range(2, 12),
            -1,
            -R.range(25, 68),
            -R.range(18, 52),
            R.range(0.14, 0.24),
            R.chance(0.65) ? G[6] : V_RAMP[5],
            1,
          );
        }
      }

      // Stage 4 Attack: Heavy giant lightning tail ground-slam charge + Gatling shell hit sparks!
      if (!firedTailSlam && t >= T_TAIL_SLAM) {
        firedTailSlam = true;
        lights.add(X_ATK - 14, -8, 74, G[5], 0.85, 0.30);
        for (let i = 0; i < 22; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          ps.spawn(P.SPARK, X_ATK - 14, -1, side * R.range(38, 125), -R.range(28, 88), R.range(0.18, 0.34), i % 3 === 0 ? V_RAMP[5] : G[6], 1);
        }
      }

      for (let i = 0; i < NUM_SHELLS; i++) {
        const sh = shells[i];
        if (!firedShellHits[i] && t >= sh.tHit) {
          firedShellHits[i] = 1;
          lights.add(sh.hx, sh.hy, 44, i % 2 === 0 ? G[5] : V_RAMP[4], 0.56, 0.20);
          for (let k = 0; k < 5; k++) {
            const a = R.range(0.35, TAU - 0.35), sp = R.range(55, 130);
            const vx = Math.min(95, Math.cos(a) * sp);
            ps.spawn(P.SPARK, sh.hx, sh.hy, vx, Math.sin(a) * sp - 20, R.range(0.14, 0.24), k % 2 === 0 ? G[6] : V_RAMP[5], 1);
          }
        }
      }

      // Stage 5 KO: Pinecone split sparks, Stiff-Back Floor Thud, & Final Golden Spark Burst Dissolution (`12.42s`)!
      if (!firedPineSplit && t >= T_PINE_SPLIT) {
        firedPineSplit = true;
        lights.add(X_ATK + 22, -4, 30, G[4], 0.48, 0.22);
        for (let i = 0; i < 10; i++) {
          ps.spawn(P.SPARK, X_ATK + 22, -2, R.range(-45, 45), -R.range(22, 56), R.range(0.16, 0.26), G[5], 1);
        }
      }
      if (!firedToppleHit && t >= T_TOPPLE_HIT) {
        firedToppleHit = true;
        lights.add(X_ATK - 16, -4, 34, V_RAMP[5], 0.44, 0.18);
        for (let i = 0; i < 12; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          ps.spawn(P.SPARK, X_ATK - 16 + side * 8, -1, side * R.range(28, 72), -R.range(18, 45), R.range(0.14, 0.24), i % 2 ? G[5] : V_RAMP[5], 1);
        }
      }
      if (!firedSparkPop && t >= T_SPARK_POP) {
        firedSparkPop = true;
        lights.add(X_ATK - 16, -8, 76, G[5], 0.86, 0.34);
        lights.add(X_ATK + 22, -4, 36, G[5], 0.56, 0.26);
        // Shower of 58 golden & electric sparks ("化作一团金色电火花消散") vanishing cleanly before 13.00s!
        for (let i = 0; i < 58; i++) {
          const fromCone = i >= 45;
          const ox = fromCone ? X_ATK + 22 + R.range(-9, 9) : X_ATK - 16 + R.range(-18, 14);
          const oy = -R.range(3, 12);
          const a = -Math.PI * 0.5 + R.range(-1.20, 1.20);
          const sp = R.range(50, 168);
          ps.spawn(
            i % 5 === 0 ? P.STAR : P.SPARK,
            ox,
            oy,
            Math.cos(a) * sp,
            Math.sin(a) * sp - 20,
            R.range(0.22, 0.44),
            i % 4 === 0 ? V_RAMP[5] : i % 2 === 0 ? WHITE : G[5],
            i % 5 === 0 ? R.range(0.95, 1.45) : 1,
          );
        }
      }

      ps.update(dt);
      lights.update(dt);
    },

    drawBack(p, tt) {
      if (tt >= T_END) return;

      // 1. Ground shadow following the squirrel across all 5 stages
      if (tt < T_SPARK_POP) {
        let shX = X_IDLE, shRx = 17;
        if (tt >= T_FLASH_STEP && tt < T_RETURN_HOP + 0.18) {
          const uRet = seg(tt, T_RETURN_HOP, T_RETURN_HOP + 0.18);
          shX = lerp(X_FLASH_CATCH, X_IDLE, ease.inOutQuad(uRet));
        } else if (tt >= T_ROLL_START && tt < T_ATK) {
          shX = lerp(X_IDLE, X_ATK, ease.inOutSine(clamp((tt - T_ROLL_START) / (T_ROLL_END - T_ROLL_START))));
          shRx = 19;
        } else if (tt >= T_ATK) {
          const toppleU = smooth(T_TOPPLE0, T_TOPPLE_HIT, tt);
          shX = X_ATK - toppleU * 16;
          shRx = lerp(18, 28, toppleU);
        }
        shadow(p, shX, 2, shRx, 3.8, P_RAMP[0], 0.44);
      }

      // 2. Stage 3 Move: Sizzling Golden-Lightning Wheel-Rut ("压出一道滋滋作响的金色闪电车辙")!
      if (tt >= T_ROLL_START && tt < T_BARRAGE0 + 0.55) {
        const rutProgress = ease.inOutSine(clamp((tt - T_ROLL_START) / (T_ROLL_END - T_ROLL_START)));
        const rutEndX = lerp(X_IDLE, X_ATK, rutProgress);
        const rutFade = 1 - smooth(T_BARRAGE0 - 0.05, T_BARRAGE0 + 0.52, tt);

        if (rutEndX > X_IDLE + 2 && rutFade > 0.04) {
          for (let px = Math.round(X_IDLE); px <= Math.round(rutEndX); px++) {
            const sizzle = 0.65 + 0.35 * Math.sin(px * 0.35 - tt * 28);
            p.blend(px, 0, P_RAMP[1], 0.78 * rutFade);
            p.blend(px, 3, P_RAMP[1], 0.78 * rutFade);
            p.blend(px, 1, sizzle > 0.80 ? WHITE : G[5], 0.92 * rutFade * sizzle);
            p.blend(px, 2, G[4], 0.85 * rutFade);
            if ((px & 3) === 0) p.light(px, 1, G[5], 0.24 * rutFade * sizzle);
          }

          if (rutFade > 0.45) {
            const rutSlot = Math.floor(tt * 16);
            const nArcs = Math.max(1, Math.floor((rutEndX - X_IDLE) / 24));
            for (let ai = 0; ai < nArcs; ai++) {
              const aRng = new Rng(o.seed + rutSlot * 43 + ai * 17);
              if (aRng.chance(0.78)) {
                const ax0 = lerp(X_IDLE, rutEndX - 10, ai / Math.max(1, nArcs));
                const miniRutBolt = zigzag(aRng, ax0, 1.5, Math.min(rutEndX, ax0 + aRng.range(12, 22)), 1.5 + aRng.range(-2.2, 1.5), 0.35, 0.2);
                crackle(p, miniRutBolt, 0.80, ai % 2 === 0 ? G : V_RAMP, 0.28, 1);
              }
            }
          }
        }
      }

      // 3. Stage 4 Target Ground Scorch Marks under the Gatling Thunder-Strike Zone!
      if (tt >= T_BARRAGE0 + 0.14 && tt < T_KO + 0.35) {
        const scorchFade = smooth(T_BARRAGE0 + 0.14, T_BARRAGE0 + 0.45, tt) * (1 - smooth(T_BARRAGE1 + 0.05, T_KO + 0.32, tt));
        if (scorchFade > 0.04) {
          for (let sx = 124; sx <= 208; sx++) {
            const env = Math.sin(((sx - 124) / 84) * Math.PI);
            p.blend(sx, 1, P_RAMP[0], 0.68 * scorchFade * env);
            p.blend(sx, 2, G[4], 0.35 * scorchFade * env * (0.5 + 0.5 * Math.sin(sx * 0.4 + tt * 25)));
          }
        }
      }

      ps.draw(p, "back");
    },

    draw(p, tt) {
      if (tt >= T_END) return;

      lights.draw(p);

      // =========================================================================
      // SQUIRREL & GIANT GOLDEN THUNDER-PINECONE ACROSS ALL 5 STAGES (0.00..12.42s)
      // =========================================================================
      if (tt < T_SPARK_POP) {
        const st = {
          hipX: X_IDLE,
          hipY: 0,
          bodyAngle: 0,
          pivotOffY: 0,
          tailBaseAng: -2.62,
          tailWag: 0,
          cheekPuff: 0,
          mouthOpen: 0,
          eyeMode: "normal",
          pawMode: "hug",
          bristled: 0,
          shockFlash: false,
          holdingPinecone: true,
          pineGlow: 1.0,
        };

        if (tt < T_QUIRK) {
          // ---------------------------------------------------------------------
          // STAGE 1 IDLE (0.00..2.60s): 5 lively woodland bounce & giant lightning-tail bob cycles!
          // ---------------------------------------------------------------------
          const ph = (tt / T_QUIRK) * TAU * 5;
          const hop = Math.max(0, Math.sin(ph));
          st.hipY = -hop * 2.6;
          st.bodyAngle = Math.sin(ph * 0.5) * 0.05;
          st.tailWag = Math.sin(ph - 0.6) * 0.32;
          st.pineGlow = 0.88 + 0.12 * Math.sin(ph * 2);
        } else if (tt < T_MOVE) {
          // ---------------------------------------------------------------------
          // STAGE 2 ECO QUIRK (2.60..5.60s):
          // Skyward Toss -> Mid-Air Backflip Tail-Bat Smash -> 108px Instant Teleport Catch -> 5x Proud Nose-Rub!
          // ---------------------------------------------------------------------
          if (tt < T_TOSS) {
            const u = seg(tt, T_QUIRK, T_TOSS);
            st.hipY = u * 2.4;
            st.bodyAngle = u * 0.15;
            st.tailWag = -u * 0.32;
          } else if (tt < T_FLASH_STEP) {
            st.holdingPinecone = false;
            st.pawMode = "toss";

            if (tt >= T_BAT_SWING && tt < T_BAT_SWING + 0.40) {
              // Pivot backflip around squirrel's waist (`pivotOffY = -12`) so its body & giant lightning tail
              // spin right at `y = -44` alongside the airborne golden pinecone!
              const uFlip = seg(tt, T_BAT_SWING, T_BAT_SWING + 0.40);
              st.pivotOffY = -12;
              st.hipX = X_IDLE - Math.sin(uFlip * Math.PI) * 4;
              st.hipY = -Math.sin(uFlip * Math.PI) * 34; // Waist sits at `-34 + (-12) = -46` right next to pinecone!
              st.bodyAngle = -uFlip * TAU;
              st.tailWag = Math.sin(uFlip * TAU) * 0.45;
              st.eyeMode = "fierce";

              // Crisp Opaque (`out.a = 1`) Golden-Volt Baseball-Bat Tail Swing Crescent right through `(X_IDLE + 12, -44)`!
              if (tt >= T_BAT_HIT - 0.08 && tt < T_BAT_HIT + 0.12) {
                const uSm = seg(tt, T_BAT_HIT - 0.08, T_BAT_HIT + 0.12);
                const headAng = -1.65 + uSm * 2.85;
                const span = 2.35 * Math.sin(uSm * Math.PI);
                if (span > 0.18) {
                  const a0Wrap = ((headAng - span) % TAU + TAU) % TAU;
                  const swBat = swing({ cx: st.hipX, cy: st.hipY - 12, R: 24, sy: 0.92, rot: -0.08, a0: a0Wrap, dir: 1 });
                  smear(p, swBat, 0, span, 8.5, (uu, r, out) => {
                    const q = (swBat.R - r) / 8.5;
                    if (q < 0 || q > 1) return;
                    const prog = uu / span;
                    if (prog < 0.22 && (q < 0.22 || q > 0.78)) return;
                    out.c = q < 0.24 && prog > 0.45 ? WHITE : q < 0.56 ? G[6] : q < 0.82 ? G[4] : V_RAMP[4];
                    out.a = 1;
                  });
                }
              }
            }

            // Airborne Golden Pinecone trajectory:
            let pxCone, pyCone, angCone;
            if (tt < T_BAT_HIT) {
              const uToss = seg(tt, T_TOSS, T_BAT_HIT);
              pxCone = lerp(X_IDLE + 9, X_IDLE + 12, uToss);
              pyCone = lerp(-14, -44, uToss) - Math.sin(uToss * Math.PI) * 54;
              angCone = uToss * TAU * 2.2;
            } else {
              const uShot = seg(tt, T_BAT_HIT, T_FLASH_STEP);
              pxCone = lerp(X_IDLE + 12, X_FLASH_CATCH + 10, ease.outQuad(uShot));
              pyCone = lerp(-44, -34, uShot);
              angCone = uShot * TAU * 3.8;
              drawGoldenSlipstream(p, pxCone - 44, pyCone + 1, pxCone - 4, pyCone, 2.2, WHITE, G[6], G[4], 0.95);
              drawGoldenSlipstream(p, pxCone - 30, pyCone - 4, pxCone - 5, pyCone - 3, 1.3, WHITE, V_RAMP[5], V_RAMP[3], 0.85);
            }
            drawThunderPinecone(p, pxCone, pyCone, angCone, 1.0, 1.0, 0, G, P_RAMP);

            // Crisp Baseball-Bat "CRACK!!" Impact Star + Shock-Ring at `T_BAT_HIT`!
            if (tt >= T_BAT_HIT && tt < T_BAT_HIT + 0.16) {
              const uHit = (tt - T_BAT_HIT) / 0.16;
              flare(p, X_IDLE + 12, -44, 24 * (1 - uHit), 0.90 * (1 - uHit), [WHITE, G[6], V_RAMP[4]]);
              star(p, X_IDLE + 12, -44, batHitSpikes, 0.8 + 0.7 * ease.outQuart(uHit), 1 - uHit * 0.7, [V_RAMP[3], G[4], G[6], WHITE], 1 - uHit * 0.8, 2.5);
              drawVoltShockRing(p, X_IDLE + 12, -44, 6 + 22 * ease.outCubic(uHit), 6 + 22 * ease.outCubic(uHit), WHITE, G[5], (1 - uHit) * 0.85);
            }
          } else if (tt < T_RETURN_HOP + 0.18) {
            // Instant 108px Golden-Lightning Flash-Step (`3.80s`) -> Snatches Pinecone mid-air at `X_FLASH_CATCH`!
            const teleAge = tt - T_FLASH_STEP;
            if (teleAge < 0.24) {
              const kBolt = 1 - teleAge / 0.24;
              drawGoldenSquirrel(p, { ...st, hipX: X_IDLE, hipY: -6, holdingPinecone: false }, G, V_RAMP, P_RAMP, tt, o.seed, kBolt * 0.75);
              stroke(p, teleportBolt, kBolt, G, 0.95, { hero: teleAge < 0.06, light: 0.45, a: 1 });
              crackle(p, teleportBoltSub, kBolt * 0.9, V_RAMP, 0.36, 1);
              flare(p, X_IDLE + 6, -22, 18 * kBolt, 0.75 * kBolt, [WHITE, G[6], G[4]]);
              flare(p, X_FLASH_CATCH, -32, 20 * kBolt, 0.82 * kBolt, [WHITE, V_RAMP[6], G[5]]);
            }

            if (tt < T_RETURN_HOP) {
              const uCatch = seg(tt, T_FLASH_STEP, T_RETURN_HOP);
              st.hipX = X_FLASH_CATCH;
              st.hipY = lerp(-24, 0, ease.outQuad(uCatch));
              st.tailWag = Math.sin(uCatch * Math.PI) * 0.38;
              st.eyeMode = "happy";
            } else {
              const uBack = seg(tt, T_RETURN_HOP, T_RETURN_HOP + 0.18);
              st.hipX = lerp(X_FLASH_CATCH, X_IDLE, ease.inOutQuad(uBack));
              st.hipY = -Math.sin(uBack * Math.PI) * 18;
              st.eyeMode = "happy";
            }
          } else {
            // 1.32s SUSTAINED PROUD NOSE-RUBBING (`4.28..5.60s` — 5 super-clear smug wipes right across its nose!)
            const uProud = seg(tt, T_RETURN_HOP + 0.18, T_MOVE);
            st.hipX = X_IDLE;
            st.hipY = -Math.abs(Math.sin(uProud * Math.PI * 5)) * 2.0;
            st.bodyAngle = -0.07;
            st.pawMode = "rubNose";
            st.eyeMode = "happy";
            st.tailWag = Math.sin(tt * 15) * 0.34;
          }
        } else if (tt < T_ATK) {
          // ---------------------------------------------------------------------
          // STAGE 3 MOVE (5.60..8.20s): 2.20s SUSTAINED "CIRCUS BALL-WALKING" GAIT!
          // ---------------------------------------------------------------------
          st.holdingPinecone = false;
          let ballX = X_IDLE;
          let ballY = -R_PINE;
          let ballAng = 0;

          if (tt < T_ROLL_START) {
            const uMount = seg(tt, T_MOVE, T_ROLL_START);
            ballX = X_IDLE;
            st.hipX = X_IDLE;
            st.hipY = lerp(0, -R_PINE * 2 - 0.5, ease.outBack(uMount, 1.6));
            st.pawMode = uMount > 0.6 ? "scramble" : "toss";
            st.tailBaseAng = lerp(-2.62, -2.74, uMount);
          } else if (tt < T_ROLL_END) {
            const uRoll = seg(tt, T_ROLL_START, T_ROLL_END);
            const distMoved = ease.inOutSine(uRoll) * (X_ATK - X_IDLE);
            ballX = X_IDLE + distMoved;
            ballAng = distMoved / R_PINE;

            st.hipX = ballX - 1.5;
            st.hipY = -R_PINE * 2 - 1.0 - Math.abs(Math.sin(tt * 25)) * 2.0;
            st.bodyAngle = 0.22 + Math.sin(tt * 16) * 0.05;
            st.pawMode = "scramble";
            st.tailBaseAng = -2.75;
            st.tailWag = Math.sin(tt * 18) * 0.24;

            drawGoldenSlipstream(p, ballX - 30, -14, ballX - 10, -14, 1.1, WHITE, G[6], G[4], 0.78);
            drawGoldenSlipstream(p, ballX - 34, -28, ballX - 12, -28, 1.0, WHITE, V_RAMP[5], V_RAMP[3], 0.68);
          } else {
            const uDis = seg(tt, T_ROLL_END, T_ATK);
            ballX = lerp(X_ATK, X_ATK + 10, uDis);
            ballY = lerp(-R_PINE, -20, ease.outQuad(uDis));
            ballAng = (X_ATK - X_IDLE) / R_PINE + uDis * 2.5;
            st.hipX = X_ATK;
            st.hipY = lerp(-R_PINE * 2, 0, ease.inQuad(uDis));
            st.pawMode = "toss";
          }

          drawThunderPinecone(p, ballX, ballY, ballAng, 1.04, 1.0, 0, G, P_RAMP);
        } else if (tt < T_KO) {
          // ---------------------------------------------------------------------
          // STAGE 4 ATTACK (8.20..11.00s):
          // Gulp Pinecone -> Giant Bulging Cheeks -> Heavy Tail Ground-Slam Charge -> 1.80s Berserk Gatling Barrage!
          // ---------------------------------------------------------------------
          st.hipX = X_ATK;
          st.holdingPinecone = false;
          st.pawMode = "brace";
          st.eyeMode = "fierce";

          if (tt < T_ATK + 0.18) {
            const uGulp = seg(tt, T_ATK, T_ATK + 0.18);
            st.mouthOpen = Math.sin(uGulp * Math.PI);
            st.cheekPuff = smooth(0.42, 1.0, uGulp);
            const coneScale = 1 - smooth(0.25, 0.95, uGulp) * 0.75;
            const cxCone = lerp(X_ATK + 11, X_ATK + 6, uGulp);
            if (uGulp < 0.88) {
              drawThunderPinecone(p, cxCone, -20, uGulp * 0.8, coneScale, 1.0, 0, G, P_RAMP);
            }
          } else if (tt < T_TAIL_RAISE) {
            const uPuff = seg(tt, T_ATK + 0.18, T_TAIL_RAISE);
            st.cheekPuff = 1.05 + Math.sin(uPuff * Math.PI) * 0.25;
            st.hipY = Math.sin(uPuff * Math.PI) * 1.8;
          } else if (tt < T_BARRAGE0) {
            st.cheekPuff = 1.12;
            if (tt < T_TAIL_SLAM) {
              const uRaise = seg(tt, T_TAIL_RAISE, T_TAIL_SLAM);
              if (uRaise < 0.65) {
                const uUp = uRaise / 0.65;
                st.bodyAngle = uUp * 0.20;
                st.tailBaseAng = lerp(-2.62, -1.22, ease.outQuad(uUp));
              } else {
                const uDown = (uRaise - 0.65) / 0.35;
                st.bodyAngle = lerp(0.20, -0.08, uDown);
                st.tailBaseAng = lerp(-1.22, -3.04, ease.inQuart(uDown));
              }
            } else {
              const uChg = seg(tt, T_TAIL_SLAM, T_BARRAGE0);
              st.tailBaseAng = -3.02;
              st.cheekPuff = 1.12 + uChg * 0.18;
              st.hipX = X_ATK + Math.sin(tt * 95) * 1.6;
              stroke(p, chargeBoltA, 1 - uChg * 0.25, G, 0.95, { hero: uChg < 0.30, light: 0.45, a: 1 });
              stroke(p, chargePillar, (1 - uChg) * 0.95, V_RAMP, 0.85, { hero: uChg < 0.20, light: 0.40, a: 1 });
              crackle(p, chargeBoltB, 1 - uChg * 0.35, G, 0.40, 1);
              flare(p, X_ATK - 14, 0, 26 * (1 - uChg), 0.88 * (1 - uChg), [WHITE, G[6], V_RAMP[4]]);
              drawVoltShockRing(p, X_ATK - 14, 0, 8 + 32 * ease.outCubic(uChg), 3 + 7 * ease.outCubic(uChg), WHITE, G[5], (1 - uChg) * 0.85);
            }
          } else if (tt < T_BARRAGE1) {
            const uBar = seg(tt, T_BARRAGE0, T_BARRAGE1);
            const recoil = Math.sin((tt - T_BARRAGE0) * 118);
            st.hipX = X_ATK - 2.0 + recoil * 1.6;
            st.bodyAngle = 0.12;
            st.mouthOpen = 0.85 + 0.15 * recoil;
            st.cheekPuff = lerp(1.22, 0.44, uBar) + 0.08 * Math.abs(recoil);
            st.tailBaseAng = -2.64;
            st.tailWag = recoil * 0.15;
          } else {
            const uRec = seg(tt, T_BARRAGE1, T_KO);
            st.cheekPuff = lerp(0.44, 0.34, uRec);
            st.mouthOpen = (1 - uRec) * 0.35;
          }
        } else {
          // ---------------------------------------------------------------------
          // STAGE 5 KO (11.00..12.42s):
          // Pinecone Drops & Splits in Half -> Spiky Upright-Tail Static Shock -> -90 deg Flat Backward Topple!
          // ---------------------------------------------------------------------
          st.holdingPinecone = false;
          st.hipX = X_ATK;
          st.eyeMode = "shock";
          st.pawMode = "stiff";
          st.cheekPuff = Math.max(0, 0.34 * (1 - seg(tt, T_KO, T_PINE_DROP + 0.06)));

          if (tt < T_TOPPLE0) {
            // Frozen rigid with spiky fur & giant lightning tail shooting BOLT-UPRIGHT (`tailBaseAng = -1.72`)!
            const uZap = seg(tt, T_KO + 0.06, T_TOPPLE0);
            st.bristled = smooth(0.0, 0.18, uZap);
            st.hipX = X_ATK + Math.sin(tt * 130) * 2.4 * st.bristled;
            st.tailBaseAng = lerp(-2.62, -1.72, smooth(0.0, 0.18, uZap));
            // Brief 25%-duty electric shock flash only during standing electrocution so golden spiky fur stays clear!
            st.shockFlash = uZap > 0.18 && uZap < 0.82 && (Math.floor(tt * 20) % 4 === 0);
          } else {
            // Stiff-board `-90 deg` backward topple resting 100% FLAT on its back on top of `y = 0`!
            const uTopple = seg(tt, T_TOPPLE0, T_TOPPLE_HIT);
            st.bristled = 1.0;
            st.tailBaseAng = -1.72; // Upright along spine -> lies flat horizontally along floor when rotated -90 deg!
            st.shockFlash = false;
            const fallEase = ease.inQuad(uTopple);
            st.bodyAngle = -fallEase * (Math.PI * 0.5);
            st.hipY = -8.5 * Math.sin(-st.bodyAngle);
            if (tt >= T_TOPPLE_HIT) {
              const bounce = Math.sin(seg(tt, T_TOPPLE_HIT, T_TOPPLE_HIT + 0.12) * Math.PI) * 0.09;
              st.bodyAngle = -Math.PI * 0.5 + bounce;
              st.hipY = -8.5;
            }
          }

          // Runaway static arcs racing over the spiky electrocuted squirrel!
          const koSlot = Math.floor(tt * 18);
          const koRng = new Rng(o.seed + koSlot * 59);
          const caB = Math.cos(st.bodyAngle), saB = Math.sin(st.bodyAngle);
          const midBX = st.hipX - (-12) * saB, midBY = st.hipY + (-12) * caB;
          for (let k = 0; k < 2; k++) {
            const a = koRng.range(0, TAU);
            const y0z = Math.min(-1, midBY - Math.sin(a) * 13);
            const y1z = Math.min(-1, midBY + Math.sin(a) * 13);
            const zapB = zigzag(koRng, midBX - Math.cos(a) * 14, y0z, midBX + Math.cos(a) * 14, y1z, 0.36, 0.3);
            crackle(p, zapB, 0.92, k === 0 ? G : V_RAMP, 0.38, 1);
          }

          // Dropped Golden Pinecone: falls from mouth (`11.02..11.20s`), splits cleanly in HALF on floor & extinguishes!
          if (tt >= T_PINE_DROP) {
            if (tt < T_PINE_SPLIT) {
              const uFall = seg(tt, T_PINE_DROP, T_PINE_SPLIT);
              const pxC = lerp(X_ATK + 9, X_ATK + 22, uFall);
              const pyC = lerp(-19, -6, ease.inQuad(uFall));
              drawThunderPinecone(p, pxC, pyC, uFall * 1.4, 0.94, 1 - uFall * 0.4, 0, G, P_RAMP);
            } else {
              const splitAge = tt - T_PINE_SPLIT;
              const spread = ease.outCubic(clamp(splitAge / 0.28)) * 6.8;
              const dieGlow = splitAge < 0.26
                ? ((Math.floor(splitAge * 24) & 1) === 0 ? 0.70 : 0.15) * (1 - splitAge / 0.26)
                : 0;
              drawThunderPinecone(p, X_ATK + 22 - spread, -5.5, -0.58 - spread * 0.06, 0.92, dieGlow, -1, G, P_RAMP);
              drawThunderPinecone(p, X_ATK + 22 + spread, -5.5, 0.58 + spread * 0.06, 0.92, dieGlow, +1, G, P_RAMP);
            }
          }
        }

        // Draw the Golden Squirrel Puppet!
        drawGoldenSquirrel(p, st, G, V_RAMP, P_RAMP, tt, o.seed, 1);
      }

      // =========================================================================
      // STAGE 4 GATLING BARRAGE: MUZZLE FLASH, GOLDEN AIR-SPLITTING SPEARS,
      // SUPERSONIC MACH CONES, 48 PINECONE SHELLS & DENSE LIGHTNING HIT STORMS!
      // =========================================================================
      if (tt >= T_BARRAGE0 && tt < T_KO + 0.10) {
        const muzzleX = X_ATK + 13, muzzleY = -17.5;

        if (tt < T_BARRAGE1) {
          const shotFrame = Math.floor((tt - T_BARRAGE0) * 30);
          const fRng = new Rng(o.seed + shotFrame * 97);
          const isHero = (shotFrame & 1) === 0;
          const lobes = flashShape(fRng, isHero ? 1 : 2, {
            size: fRng.range(1.10, 1.45),
            spike: [16, 28],
            diag: [8, 15],
            cross: [6, 10],
            back: [2, 5],
          });
          const fCols = isHero ? [WHITE, G[6], G[5], G[3]] : [WHITE, G[5], V_RAMP[4], G[2]];
          flash(p, muzzleX, muzzleY, fRng.range(-0.07, 0.07), lobes, fCols, shotFrame * 13);
          p.glow(muzzleX + 5, muzzleY, 28, G[5], isHero ? 0.65 : 0.42);

          const ringPulse = ((tt - T_BARRAGE0) * 15) % 1;
          drawVoltShockRing(
            p,
            muzzleX + 6 + ringPulse * 14,
            muzzleY,
            3.5 + ringPulse * 4.5,
            9 + ringPulse * 11,
            WHITE,
            G[5],
            (1 - ringPulse) * 0.82,
          );

          // 8 Bold Tapered Golden Air-Splitting Slipstream Spears ("松果弹幕齐射时的金光破空线")!
          for (let li = 0; li < 8; li++) {
            const lineCycle = ((tt - T_BARRAGE0) * 9.2 + li * 0.125) % 1;
            const angL = ((li % 4) - 1.5) * 0.058 + Math.sin(li * 2.3) * 0.018;
            const startD = lerp(6, 106, lineCycle);
            const lenL = lerp(42, 68, Math.sin(lineCycle * Math.PI));
            const lx0 = muzzleX + Math.cos(angL) * startD;
            const ly0 = muzzleY + Math.sin(angL) * startD + (li - 3.5) * 3.4;
            const lx1 = lx0 + Math.cos(angL) * lenL;
            const ly1 = ly0 + Math.sin(angL) * lenL;
            const lAlpha = Math.sin(lineCycle * Math.PI) * 0.94;
            const thick = li % 2 === 0 ? 1.65 : 1.15;
            drawGoldenSlipstream(p, lx0, ly0, lx1, ly1, thick, WHITE, li % 3 === 0 ? V_RAMP[5] : G[6], G[4], lAlpha);
          }
        }

        const casingRamp = [P_RAMP[1], P_RAMP[3], G[4], G[6]];
        for (let i = 0; i < NUM_SHELLS; i++) {
          const sh = shells[i];
          if (tt >= sh.tFire && tt < sh.tHit) {
            const uF = (tt - sh.tFire) / sh.flightDur;
            const sx = lerp(sh.mx, sh.hx, uF);
            const sy = lerp(sh.my, sh.hy, uF);
            drawPineconeShellBullet(p, sx, sy, sh.ang, G, V_RAMP, P_RAMP, i, tt);
          } else if (tt >= sh.tHit) {
            const hitAge = tt - sh.tHit;
            if (hitAge < sh.hitDur) {
              drawThunderShellHit(p, sh, hitAge, G, V_RAMP);
            }
            if (hitAge < 0.52) {
              const cState = casing(sh.hx, sh.hy, sh.shrapnelVx, sh.shrapnelVy, sh.shrapnelSpin, hitAge, 780, 0, 0.38, i);
              if (cState.x >= X_MIN + 6 && cState.x <= X_MAX - 6) {
                drawCasing(p, cState, casingRamp, clamp((0.52 - hitAge) / 0.18));
              }
            }
          }
        }

        // Cross-linking chain-lightning arcs snapping between simultaneous shell impacts!
        for (let i = 1; i < NUM_SHELLS; i++) {
          const a = shells[i - 1], b = shells[i];
          if (tt >= b.tHit && tt < b.tHit + 0.15 && tt < a.tHit + 0.25) {
            const kChain = 1 - (tt - b.tHit) / 0.15;
            const cRng = new Rng(o.seed + i * 131 + Math.floor(tt * 30));
            const linkBolt = zigzag(cRng, a.hx, a.hy, b.hx, b.hy, 0.28, 0.22);
            crackle(p, linkBolt, kChain * 0.92, i % 2 === 0 ? V_RAMP : G, 0.36, 1);
          }
        }
      }

      // =========================================================================
      // STAGE 5 KO FINAL GOLDEN ELECTRIC SPARK BURST (`12.42..12.92s`)
      // =========================================================================
      if (tt >= T_SPARK_POP) {
        const popAge = tt - T_SPARK_POP;
        if (popAge < 0.20) {
          const uP = popAge / 0.20;
          const kP = 1 - uP;
          flare(p, X_ATK - 16, -7, 28 * kP, 0.90 * kP, [WHITE, G[6], G[4]]);
          flare(p, X_ATK + 22, -4, 16 * kP, 0.68 * kP, [WHITE, G[5], V_RAMP[4]]);
          drawVoltShockRing(p, X_ATK - 16, -7, 8 + 26 * ease.outCubic(uP), 6 + 18 * ease.outCubic(uP), WHITE, G[5], kP * 0.85);
          if (uP < 0.72) {
            const popRng = new Rng(o.seed + 777 + Math.floor(popAge * 30));
            for (let b = 0; b < 5; b++) {
              const a = -Math.PI * 0.12 - (b / 4) * Math.PI * 0.76 + popRng.range(-0.15, 0.15);
              const len = 18 + 24 * ease.outQuart(uP);
              const burstBolt = zigzag(popRng, X_ATK - 16, -7, X_ATK - 16 + Math.cos(a) * len, -7 + Math.sin(a) * len, 0.32, 0.3);
              crackle(p, burstBolt, kP, b % 2 === 0 ? G : V_RAMP, 0.38, 1);
            }
          }
        }
      }

      ps.draw(p, "front");
    },
  };
}
