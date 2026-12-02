// Clockwork Magnet-Storm Rat (`critters/clockwork-storm-rat` — 发条磁暴鼠小怪物特效):
// 1. Idle (0.00..2.10s): Detailed brass-armored mechanical hamster stands bipedally; a giant golden wind-up key bolted into a riveted dorsal clockwork gear housing clicks slowly step-by-step while both arms hug a crackling superconducting magnet-storm iron sphere.
// 2. Eco Quirk (2.10..5.05s): Reaches paw back to crank its attached golden key 3 full turns -> overwound spring launches the whole rat spinning like an out-of-control toy top -> drops dizzy with golden mosquito-coil spiral eyes, shakes head, and pats chest.
// 3. Move (5.05..7.55s): Clamps magnet orb atop its head like a glowing headlamp, curls brass armor & key into a spinning vertical toothed gear racing forward throwing blazing orange-red mechanical sparks and laying down a blue-white magnetic wheel-rut.
// 4. Attack (7.55..10.25s): Back key spins rapidly in reverse unloading full kinetic energy, brass armor blazes gold, shoves the magnet sphere forward into a hovering rail-cannon firing storm bolts & piercing lasers with blue-white air-slice lines and dense target EMP bursts.
// 5. KO (10.25..12.00s): Dorsal golden key snaps clean off its back socket and extinguishes; jammed gears electrocute stiff belching dark black smoke -> topples straight backward onto the floor and bursts into scattered golden gears & blue-white sparks before ending 100% empty.
// Builds on ./thunder-pinecone-squirrel.js, ./anxious-pocketwatch.js, ./magnet-lith.js,
// ../lightning/tesla-coil.js, ../lightning/_lib.js, and ../impacts/_lib.js
// (adapted from Sprite Fusion's open-source pixel-art VFX, MIT License, Copyright (c) 2026 Hugo Duprez).
import {
  Particles,
  Lights,
  P,
  Rng,
  rng,
  fit,
  band,
  flare,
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
import { zigzag, crackle, stroke } from "../lightning/_lib.js";
import { spikes } from "../impacts/_lib.js";

export const meta = {
  name: "Clockwork storm rat",
  desc: "Brass hamster cranks its golden key to spin out, gear-races with orange sparks and magnetic ruts, fires magnet-storm lasers, then snaps and scatters gears.",
  tags: ["critter", "monster", "clockwork", "gear", "rat", "hamster", "lightning", "magnet", "steampunk", "one-shot"],
  size: [384, 200],
  origin: [122, 150],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 8-step Steampunk Brass Armor & Golden Wind-Up Key ramp
    palette: ["#1e0d03", "#4a2206", "#884710", "#c6791b", "#f4b430", "#ffe374", "#fff6bd", "#ffffff"],
    // 7-step Superconducting Blue-White Magnet-Storm Arc & EMP Laser ramp
    volt: ["#061028", "#0d2864", "#1858b8", "#2ea4ff", "#7ae4ff", "#cef9ff", "#ffffff"],
    // 6-step Heavy Gunmetal Iron Core & Steampunk Mechanical Gear Trim ramp
    iron: ["#0b0e18", "#181f32", "#2b3754", "#46587e", "#6f86b2", "#acc2e6"],
    // 5-step Dazzling Orange-Red Mechanical Friction Spark & Blush ramp
    spark: ["#520804", "#a81e06", "#ef4e0c", "#ff9624", "#ffe464"],
    seed: 23,
  },
};

const T_QUIRK = 2.10;       // Stage 1 Idle (63f)
const T_WIND_END = 2.95;    // Stage 2A Quirk: paw cranks attached back key 3 turns
const T_SPIN_END = 4.12;    // Stage 2B Quirk: launches into wild out-of-control spinning top
const T_MOVE = 5.05;        // Stage 2C Quirk: golden mosquito-coil spiral eyes -> shake head -> pat chest
const T_ROLL_START = 5.24;  // Stage 3 Move: curls into spinning vertical brass gear + orb headlamp
const T_ROLL_END = 7.36;    // Racing forward throwing orange mechanical sparks + blue-white magnetic rut
const T_ATK = 7.55;
const T_CHARGE_END = 8.12;  // Stage 4A Attack: reverse key overdrive, gold armor blaze, cannon forward
const T_BARRAGE_END = 9.52; // Stage 4B Attack: 1.40s torrential magnet-storm bolts & lasers + EMP impacts
const T_KO = 10.25;         // Stage 5 KO: key snaps off socket & dies; black smoke & stiff shock -> backward topple -> burst
const T_SNAP_KEY = 10.30;
const T_TOPPLE_0 = 10.68;
const T_TOPPLE_HIT = 11.02;
const T_GEAR_BURST = 11.14;
const T_END = meta.duration;

const X_IDLE = -72;
const X_ATK = 10;
const R_GEAR = 18.8;
const R_ORB = 8.2;

const EAR_PINK = hex("#f7a994");
const FUR_WARM = hex("#f5ce86");
const FUR_CREAM = hex("#fff1c9");
const EYE_OBS = hex("#100a14");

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

// Draw toothed brass steampunk gear (`drawGear`) — used for Gear-Racing body AND KO scattered miniature gears!
function drawGear(p, cx, cy, rOut, teeth, rot, rimCol, bodyCol, hiCol, darkCol, alpha = 1) {
  if (rOut < 1.2 || alpha <= 0.04) return;
  const rIn = rOut * 0.74;
  const x0 = Math.max(X0, Math.floor(cx - rOut - 2)), x1 = Math.min(X1, Math.ceil(cx + rOut + 2));
  const y0 = Math.max(Y0, Math.floor(cy - rOut - 2)), y1 = Math.min(Y1, Math.ceil(cy + rOut + 2));
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dx = px - cx, dy = py - cy;
      const d = Math.hypot(dx, dy);
      if (d > rOut + 0.5) continue;
      const a = Math.atan2(dy, dx) - rot;
      const rEdge = Math.cos(a * teeth) > 0.14 ? rOut : rIn;
      if (d > rEdge) continue;
      const hole = d < rIn * 0.25 || (rOut >= 6.5 && Math.abs(d - rIn * 0.54) < rIn * 0.14 && Math.sin(a * 4) > 0.15);
      if (hole) continue;
      let col;
      if (d > rEdge - 1.15) col = darkCol;
      else if (dx + dy < -rOut * 0.32 || (d > rIn * 0.78 && dx < 0)) col = hiCol;
      else if (d > rIn * 0.66) col = rimCol;
      else col = bodyCol;
      if (alpha >= 0.99) p.px(px, py, col);
      else p.dot(px, py, col, alpha);
    }
  }
}

// Draw chunky riveted brass key bolted straight into dorsal collar (`bx, by` sits INSIDE the rat's dorsal mount!)
function drawWindupKey(p, bx, by, shaftAng, spinRot, scale, glowK, G, Ir, t, attached = true) {
  const len = (attached ? 13.0 : 14.0) * scale;
  const ca = Math.cos(shaftAng), sa = Math.sin(shaftAng);
  const nx = -sa, ny = ca;
  const tx = cxCl(bx + ca * len), ty = cyCl(Math.min(-1, by + sa * len));
  const flatCos = Math.cos(spinRot);
  const bowScale = clamp(Math.abs(flatCos) * 0.78 + 0.22, 0.22, 1.0);

  if (glowK > 0.08) safeGlow(p, tx, ty, 15 * scale, G[5], 0.40 * glowK);

  // Chunky dark-outlined solid golden axle stem bridging straight from back armor into twin ornate bows with ZERO break!
  p.beam(cxCl(bx), cyCl(Math.min(0, by)), tx, ty, 3.6 * scale, G[0]);
  p.beam(cxCl(bx), cyCl(Math.min(0, by)), tx, ty, 2.4 * scale, glowK > 0.45 ? G[5] : G[4]);
  p.beam(cxCl(bx), cyCl(Math.min(0, by)), tx, ty, 1.0 * scale, glowK > 0.7 ? WHITE : G[6]);

  // Twin chunky winged wind-up loops (`双翼实心发光黄金发条环`)!
  const bowR = 5.6 * scale;
  for (const side of [-1, 1]) {
    const cxB = cxCl(tx + nx * side * bowR * 0.84 * bowScale + ca * 2.2 * scale);
    const cyB = cyCl(Math.min(-1, ty + ny * side * bowR * 0.84 * bowScale + sa * 2.2 * scale));
    const rxB = bowR * 0.66 * bowScale + 1.1;
    const ryB = bowR * 0.74;
    p.ellipse(cxB, cyB, rxB + 1.1, ryB + 1.1, G[0]);
    p.ellipse(cxB, cyB, rxB, ryB, glowK > 0.65 ? WHITE : G[5]);
    if (rxB > 2.0 && ryB > 2.0) p.ellipse(cxB, cyB, rxB * 0.42, ryB * 0.42, G[1]);
    p.dot(cxCl(cxB - 0.8), cyCl(Math.min(-1, cyB - 1.1)), WHITE);
  }
  if (glowK > 0.55 && Math.sin(t * 16) > 0.35) {
    p.dot(cxCl(tx + ca * 2), cyCl(Math.min(-1, ty + sa * 2)), WHITE);
  }
}

// Draw rounded steampunk mouse ear (`圆润可爱的机灵鼠耳`) with pink inner conch & brass cuff rivet!
function drawMouseEar(p, cx, cy, r, isNear, cLit, cMid, cDark, cOut, Ir) {
  const x0 = Math.max(X0, Math.floor(cx - r - 2)), x1 = Math.min(X1, Math.ceil(cx + r + 2));
  const y0 = Math.max(Y0, Math.floor(cy - r - 2)), y1 = Math.min(0, Math.ceil(cy + r + 2));
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const dx = px - cx, dy = py - cy;
      const d = Math.hypot(dx / r, dy / (r * 1.06));
      if (d > 1.08) continue;
      if (d > 0.84) {
        p.px(px, py, cOut);
      } else if (isNear && d < 0.56 && dx > -r * 0.15 && dy > -r * 0.25) {
        p.px(px, py, d < 0.32 ? EAR_PINK : Ir[4]);
      } else if (!isNear && d < 0.50) {
        p.px(px, py, cDark);
      } else {
        const lit = -dx * 0.5 - dy * 0.8;
        p.px(px, py, lit > r * 0.25 ? cLit : lit > -r * 0.2 ? cMid : cDark);
      }
    }
  }
  // Tiny brass ear-cuff stud at base
  p.dot(cxCl(cx + 0.5), cyCl(Math.min(-1, cy + r * 0.62)), cLit);
}

// Draw articulated shaded steampunk limb/capsule (`drawArmOrLeg`)
function drawCapsule(p, ax, ay, bx, by, r, cLit, cMid, cDark, cOut) {
  const pad = Math.ceil(r + 2);
  const x0 = Math.max(X0, Math.floor(Math.min(ax, bx) - pad)), x1 = Math.min(X1, Math.ceil(Math.max(ax, bx) + pad));
  const y0 = Math.max(Y0, Math.floor(Math.min(ay, by) - pad)), y1 = Math.min(0, Math.ceil(Math.max(ay, by) + pad));
  const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const u = clamp(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1);
      const cx = ax + vx * u, cy = ay + vy * u;
      const d = Math.hypot(px - cx, py - cy) / r;
      if (d > 1.15) continue;
      if (d > 0.82) p.px(px, py, cOut);
      else {
        const lit = ((px - cx) * -0.45 + (py - cy) * -0.82) / r;
        p.px(px, py, lit > 0.28 ? cLit : lit > -0.25 ? cMid : cDark);
      }
    }
  }
}

// Draw Superconducting Magnet-Storm Iron Orb (`超导磁暴铁球`) crackling with sharp blue-white arcs!
function drawMagnetOrb(p, cx, cy, r, t, Ir, Vo, power, seed, frameIdx, spinAng = 0) {
  const rd = rng(seed, 53, frameIdx);
  safeGlow(p, cx, cy, r * 2.8, Vo[3], 0.45 * power);

  const ir = Math.ceil(r + 2);
  p.shade(cx - ir, cy - ir, cx + ir, cy + ir, (px, py) => {
    const dx = px - cx, dy = py - cy;
    const d = Math.hypot(dx, dy);
    if (d > r + 0.5) return;
    const rotA = dy * Math.cos(spinAng) - dx * Math.sin(spinAng);
    const isBand = Math.abs(rotA) < r * 0.24;
    let col;
    if (d > r - 1.0) col = Ir[0];
    else if (isBand) col = d < r * 0.45 ? WHITE : Vo[4];
    else {
      const lit = (-dx - dy) / r;
      if (lit > 0.55) col = Ir[5];
      else if (lit > 0.15) col = Ir[4];
      else if (lit > -0.25) col = Ir[3];
      else col = Ir[2];
    }
    p.px(px, py, col);
  });
  p.dot(cxCl(cx - r * 0.36), cyCl(Math.min(-1, cy - r * 0.36)), WHITE);

  const nArcs = power > 1.2 ? 4 : 2 + (rd.next() < 0.55 ? 1 : 0);
  for (let i = 0; i < nArcs; i++) {
    const a0 = rd.range(0, TAU), a1 = a0 + rd.range(0.8, 1.8);
    const rr = r * (0.95 + 0.35 * power);
    const x0 = cxCl(cx + Math.cos(a0) * rr), y0 = cyCl(Math.min(-1, cy + Math.sin(a0) * rr));
    const x1 = cxCl(cx + Math.cos(a1) * (rr + rd.range(2, 5))), y1 = cyCl(Math.min(-1, cy + Math.sin(a1) * (rr + rd.range(2, 5))));
    crackle(p, zigzag(rd, x0, y0, x1, y1, 0.42, 0.35), 0.72 * clamp(power, 0.6, 1.3), [Vo[0], Vo[1], Vo[2], Vo[3], Vo[4], Vo[5], WHITE, WHITE], 0.32);
  }
}

function ratStateAt(t) {
  let x = X_IDLE, y = 0, tilt = 0, facing = 1, yawCos = 1;
  let keyRot = 0, keyGlow = 0.68, keyAttached = true;
  let armorHot = 0, orbMode = "hug", orbX = 0, orbY = 0;
  let gearWheel = false, gearRot = 0;
  let windPawReach = 0, chestPat = 0, dizzyK = 0;
  let eyeMode = "clever", shockJitter = 0, visible = true;

  if (t < T_QUIRK) {
    // Stage 1: Idle (`0.00..2.10s`) — cute bouncy idle breath + click-click key step rotation!
    const u = t / T_QUIRK;
    y = -Math.abs(Math.sin(u * TAU * 2.0)) * 1.6;
    const clickSteps = Math.floor(t / 0.42);
    const clickFrac = ease.outBack(clamp((t % 0.42) / 0.14), 2.2);
    keyRot = (clickSteps + clickFrac) * (Math.PI * 0.5);
    keyGlow = 0.58 + 0.35 * (1 - clamp((t % 0.42) / 0.25));
    orbMode = "hug";
  } else if (t < T_MOVE) {
    // Stage 2: Eco Quirk (`2.10..5.05s`)
    if (t < T_WIND_END) {
      const u = seg(t, T_QUIRK, T_WIND_END);
      windPawReach = smooth(0, 0.18, u) * (1 - smooth(0.86, 1.0, u));
      const crankStep = Math.floor(u * 3);
      const crankFrac = ease.outBack(clamp(((u * 3) % 1) / 0.55), 2.1);
      keyRot = (crankStep + crankFrac) * Math.PI;
      keyGlow = 0.72 + 0.45 * u;
      tilt = -0.14 * Math.sin(u * Math.PI * 3);
      eyeMode = "focus";
    } else if (t < T_SPIN_END) {
      const u = seg(t, T_WIND_END, T_SPIN_END);
      const env = Math.sin(u * Math.PI);
      const spinPh = u * TAU * 8.5;
      x = X_IDLE + Math.sin(u * TAU * 3.0) * 14 * env;
      y = -25 * Math.pow(env, 0.65) - Math.abs(Math.sin(spinPh * 0.5)) * 4;
      tilt = Math.sin(spinPh) * 0.34;
      yawCos = Math.cos(spinPh);
      facing = yawCos >= 0 ? 1 : -1;
      keyRot = u * TAU * 14.0;
      keyGlow = 1.25;
      armorHot = 0.45 * env;
      orbMode = "spinOrbit";
      eyeMode = "dizzy";
    } else {
      const u = seg(t, T_SPIN_END, T_MOVE);
      if (u < 0.58) {
        const wu = u / 0.58;
        dizzyK = 1.0 - smooth(0.75, 1.0, wu);
        const headShake = wu > 0.25 ? Math.sin((wu - 0.25) * TAU * 4.5) * (1 - wu) : 0;
        x = X_IDLE + headShake * 4.2;
        y = wu < 0.15 ? -Math.sin((wu / 0.15) * Math.PI) * 3.5 : 0;
        tilt = headShake * 0.24;
        eyeMode = "dizzy";
      } else {
        const pu = (u - 0.58) / 0.42;
        chestPat = Math.abs(Math.sin(pu * Math.PI * 2));
        tilt = 0.06 * chestPat;
        eyeMode = "clever";
      }
      keyRot = 0;
      keyGlow = 0.55;
    }
  } else if (t < T_ATK) {
    // Stage 3: Move "Gear Street-Racing" (`5.05..7.55s`)
    if (t < T_ROLL_START) {
      const u = seg(t, T_MOVE, T_ROLL_START);
      x = X_IDLE;
      y = -Math.sin(u * Math.PI) * 5;
      gearWheel = u > 0.45;
      orbMode = "head";
    } else if (t < T_ROLL_END) {
      const u = seg(t, T_ROLL_START, T_ROLL_END);
      const speedRamp = smooth(0, 0.15, u) * (1 - smooth(0.84, 1.0, u));
      x = lerp(X_IDLE, X_ATK, ease.inOutQuad(u));
      y = -Math.abs(Math.sin(u * TAU * 5.0)) * 1.1;
      gearWheel = true;
      gearRot = u * TAU * 7.5;
      tilt = 0.16 * speedRamp;
      orbMode = "head";
      keyGlow = 0.88;
    } else {
      const u = seg(t, T_ROLL_END, T_ATK);
      x = X_ATK;
      y = -Math.sin(u * Math.PI) * 4;
      gearWheel = u < 0.45;
      orbMode = u < 0.45 ? "head" : "hug";
    }
  } else if (t < T_KO) {
    // Stage 4: Attack (`7.55..10.25s`)
    x = X_ATK;
    if (t < T_CHARGE_END) {
      const u = seg(t, T_ATK, T_CHARGE_END);
      keyRot = -u * u * TAU * 10.0;
      keyGlow = 1.0 + 0.8 * u;
      armorHot = ease.inQuad(u);
      orbMode = "cannon";
      orbX = lerp(X_ATK + 16, X_ATK + 32, ease.outBack(u, 1.3));
      orbY = lerp(-15, -26, ease.outBack(u, 1.3));
      tilt = -0.14 * u;
      eyeMode = "angry";
    } else if (t < T_BARRAGE_END) {
      const u = seg(t, T_CHARGE_END, T_BARRAGE_END);
      const recoil = Math.sin(t * 72) * 1.4;
      x = X_ATK - 4.0 + recoil;
      keyRot = -u * TAU * 14.0;
      keyGlow = 1.5;
      armorHot = 1.0;
      orbMode = "cannon";
      orbX = X_ATK + 33 + Math.cos(t * 58) * 1.2;
      orbY = -26 + Math.sin(t * 46) * 1.4;
      tilt = -0.15;
      eyeMode = "angry";
    } else {
      const u = seg(t, T_BARRAGE_END, T_KO);
      armorHot = 1.0 - u;
      keyGlow = lerp(1.2, 0.55, u);
      orbMode = "cannon";
      orbX = lerp(X_ATK + 33, X_ATK + 16, ease.outCubic(u));
      orbY = lerp(-26, -15, ease.outCubic(u));
      tilt = lerp(-0.15, 0, u);
      eyeMode = u > 0.7 ? "clever" : "angry";
    }
  } else {
    // Stage 5: KO (`10.25..12.00s`)
    x = X_ATK;
    keyAttached = t < T_SNAP_KEY;
    keyGlow = 0;
    orbMode = "none";
    if (t < T_TOPPLE_0) {
      shockJitter = 1.0;
      x = X_ATK + Math.sin(t * 130) * 2.4;
      y = -Math.abs(Math.cos(t * 105)) * 1.6;
      eyeMode = "shock";
      armorHot = (Math.floor(t * 30) % 2 === 0) ? 0.55 : 0;
    } else if (t < T_TOPPLE_HIT) {
      const u = seg(t, T_TOPPLE_0, T_TOPPLE_HIT);
      tilt = lerp(0, -Math.PI * 0.5, ease.inQuad(u));
      y = lerp(0, -3.5, u);
      x = X_ATK - u * 4;
      shockJitter = 0.7 * (1 - u);
      eyeMode = "shock";
    } else if (t < T_GEAR_BURST) {
      tilt = -Math.PI * 0.5;
      x = X_ATK - 6;
      y = -3.5;
      shockJitter = 0.4;
      eyeMode = "shock";
    } else {
      visible = false;
    }
  }

  return {
    x, y, tilt, facing, yawCos, keyRot, keyGlow, keyAttached,
    armorHot, orbMode, orbX, orbY, gearWheel, gearRot,
    windPawReach, chestPat, dizzyK, eyeMode, shockJitter, visible,
  };
}

// Draw the HIGH-DETAIL STEAMPUNK CLOCKWORK HAMSTER/RAT (`~38px tall sculpted mechanical rodent`)!
function drawHamster(p, st, t, G, Vo, Ir, Sp, frameIdx) {
  if (!st.visible) return;
  const px0 = st.x;
  const py0 = st.y - 3; // ground foot pivot; body climbs up to y ~ -38!
  const cosT = Math.cos(st.tilt), sinT = Math.sin(st.tilt);
  const f = st.facing;
  const yawSq = clamp(Math.abs(st.yawCos), 0.36, 1.0);

  const toW = (lx, ly) => [
    px0 + lx * cosT * yawSq - ly * sinT,
    py0 + lx * sinT + ly * cosT,
  ];
  const toL = (wx, wy) => {
    const dx = wx - px0, dy = wy - py0;
    return [((dx * cosT + dy * sinT) / yawSq) * f, -dx * sinT + dy * cosT];
  };

  // Mode A: MOVE "Gear Street-Racing" (`缩成一颗高速旋转的立式大齿轮`)!
  if (st.gearWheel) {
    const gx = st.x, gy = st.y - R_GEAR;
    safeGlow(p, gx, gy, R_GEAR + 9, st.keyGlow > 0.6 ? G[5] : Vo[3], 0.34);
    drawGear(p, gx, gy, R_GEAR, 12, st.gearRot, G[5], G[3], G[6], G[0], 1);
    p.circle(gx, gy, R_GEAR * 0.48, Ir[2]);
    p.circle(gx, gy, R_GEAR * 0.34, G[4]);
    p.circle(gx, gy, R_GEAR * 0.16, G[1]);
    // Hamster ears & brass goggle visor tucked cleanly atop gear hub behind headlamp orb!
    p.circle(gx - 5.5, gy - R_GEAR + 1.5, 3.8, G[0]);
    p.circle(gx - 5.5, gy - R_GEAR + 1.5, 2.5, G[4]);
    const gogX = gx + 5.2, gogY = gy - 3.5;
    p.circle(gogX, gogY, 3.6, Ir[0]);
    p.circle(gogX, gogY, 2.4, Vo[4]);
    p.dot(gogX - 0.7, gogY - 0.7, WHITE);
    return;
  }

  const isFlash = st.shockJitter > 0.3 && (Math.floor(t * 30) & 1) === 1;
  const aOut = isFlash ? WHITE : G[0];
  const aHi = st.armorHot > 0.5 || isFlash ? WHITE : G[6];
  const aLit = st.armorHot > 0.5 ? G[6] : G[5];
  const aMid = st.armorHot > 0.5 ? G[5] : G[4];
  const aShd = st.armorHot > 0.5 ? G[4] : G[2];

  if (st.armorHot > 0.2) {
    const [gx, gy] = toW(0, -14);
    safeGlow(p, gx, gy, 28, G[5], 0.55 * st.armorHot);
  }

  // 1. Curled Steampunk Copper Clockwork Tail (`-X` low behind hip, clearly separate from dorsal key!)
  {
    const wag = Math.sin(t * 10) * 1.4;
    const [t0x, t0y] = toW(-6.5 * f, -6.5);
    const [t1x, t1y] = toW(-13.0 * f, -4.5 + wag);
    const [t2x, t2y] = toW(-16.5 * f, -10.0 + wag * 1.4);
    drawCapsule(p, t0x, t0y, t1x, t1y, 1.5, aLit, aMid, aShd, aOut);
    drawCapsule(p, t1x, t1y, t2x, t2y, 1.2, aLit, aMid, aShd, aOut);
    p.circle(cxCl(t2x), cyCl(Math.min(-1, t2y)), 1.9, Ir[0]);
    p.dot(cxCl(t2x), cyCl(Math.min(-1, t2y)), Vo[4]);
  }

  // 2. Riveted Dorsal Clockwork Backpack Housing (`背部发条齿轮安装座`) + SEAMLESSLY WELDED GIANT GOLDEN KEY!
  {
    const [sx, sy] = toW(-6.2 * f, -16.2);
    // Socket collar sits ON dorsal spine behind the key; golden key stem plugs cleanly out of it with ZERO gap!
    p.circle(cxCl(sx), cyCl(Math.min(-1, sy)), 4.6, aOut);
    p.circle(cxCl(sx), cyCl(Math.min(-1, sy)), 3.6, Ir[3]);
    p.circle(cxCl(sx), cyCl(Math.min(-1, sy)), 2.2, st.keyAttached ? aLit : Ir[1]);
    if (st.keyAttached) {
      const [kx, ky] = toW(-5.5 * f, -16.2);
      const keyAng = st.tilt + (f > 0 ? -2.46 : -0.68);
      drawWindupKey(p, kx, ky, keyAng, st.keyRot, 1.15, st.keyGlow, G, Ir, t, true);
      p.dot(cxCl(sx), cyCl(Math.min(-1, sy)), WHITE);
      if (st.windPawReach > 0.1 || st.armorHot > 0.25) {
        const aCol = st.armorHot > 0.25 ? WHITE : G[5];
        const spinDir = st.armorHot > 0.25 ? -1 : 1;
        const a0 = t * 18 * spinDir;
        const [ax, ay] = toW(-17 * f, -24);
        p.arc(cxCl(ax), cyCl(Math.min(-2, ay)), 9.5, 1.5, a0, a0 + 2.2, aCol, 0.90);
      }
    }
  }

  // 3. Far Ear & Far Booted Foot (behind main silhouette)
  {
    const earTwitch = Math.sin(t * 7.5) * 0.5;
    const [fex, fey] = toW(4.8 * f, -29.8 + earTwitch);
    drawMouseEar(p, fex, fey, 4.1, false, aLit, aMid, aShd, aOut, Ir);

    const [ff0x, ff0y] = toW(3.5 * f, -5.5);
    const [ff1x, ff1y] = toW(6.8 * f, 0.0);
    drawCapsule(p, ff0x, ff0y, ff1x, ff1y, 2.4, aMid, aShd, Ir[1], aOut);
  }

  // 4. Sculpted Multi-Capsule Rat/Hamster Body + Cheeky Muzzle + Brass Steampunk Breastplate & Goggle Helmet!
  const bCorners = [toW(-12, -33), toW(16, -33), toW(-12, 3), toW(16, 3)];
  const bx0 = Math.max(X0, Math.floor(Math.min(...bCorners.map((c) => c[0])) - 2));
  const bx1 = Math.min(X1, Math.ceil(Math.max(...bCorners.map((c) => c[0])) + 2));
  const by0 = Math.max(Y0, Math.floor(Math.min(...bCorners.map((c) => c[1])) - 2));
  const by1 = Math.min(0, Math.ceil(Math.max(...bCorners.map((c) => c[1])) + 2));

  for (let py = by0; py <= by1; py++) {
    for (let px = bx0; px <= bx1; px++) {
      const [lx, ly] = toL(px, py);

      // (a) Plump pear-shaped armored lower torso + arched chest + upright neck
      const dHaunch = segDist(lx, ly, -1.2, -8.2, 8.0, 1.4, -15.2, 6.8);
      const dNeck = segDist(lx, ly, 1.4, -15.2, 6.4, 3.0, -21.2, 5.2);
      // (b) High rounded rat cranium + cute forward-tapered hamster muzzle + stuffed rosy cheek ruff!
      const dHead = Math.hypot((lx - 2.6) / 6.2, (ly + 25.0) / 5.5);
      const dMuzzle = segDist(lx, ly, 3.4, -24.0, 4.2, 11.4, -22.2, 2.3);
      const dCheek = Math.hypot((lx - 4.2) / 4.8, (ly + 21.4) / 3.8);

      const dMin = Math.min(dHaunch, dNeck, dHead, dMuzzle, dCheek);
      if (dMin > 1.12) continue;

      if (dMin > 0.91) {
        p.px(px, py, aOut);
        continue;
      }
      if (isFlash) {
        p.px(px, py, dMin < 0.55 ? WHITE : Vo[5]);
        continue;
      }

      // Region shading: separate Head/Face Fur vs Brass Helmet vs Riveted Breastplate vs Belly Gauge!
      const inHead = Math.min(dHead, dMuzzle, dCheek) <= Math.min(dHaunch, dNeck) || ly < -19.5;
      if (inHead) {
        // Steampunk Aviator Brass Helmet over crown & nape, leaving cute cream-golden snout & cheeks visible!
        const isHelmet = ly < -26.8 || (lx < 1.2 && ly < -20.5);
        const isGoggleStrap = Math.abs(ly + 26.8) < 1.0 && lx < 7.0;
        const lit = -lx * 0.08 - (ly + 24) * 0.16;
        if (isGoggleStrap) {
          p.px(px, py, Ir[1]);
        } else if (isHelmet) {
          p.px(px, py, lit > 0.45 ? aHi : lit > 0.0 ? aLit : lit > -0.45 ? aMid : aShd);
        } else {
          // Warm fuzzy hamster cheek/snout fur with pale muzzle tip (`FUR_CREAM`)!
          const isMuzzleCream = lx > 5.8 || ly > -22.8;
          p.px(px, py, isMuzzleCream ? (lit > -0.1 ? FUR_CREAM : FUR_WARM) : (lit > 0.15 ? FUR_WARM : G[4]));
        }
      } else {
        // Brass Breastplate, Iron Leather Belt + Glowing Dynamo Core & Side Gear Vent!
        const isBelt = Math.abs(ly + 7.2) < 1.4;
        const isBeltBuckle = isBelt && Math.abs(lx - 4.5) < 1.9;
        const isChestCore = Math.hypot(lx - 4.6, ly + 13.8) < 2.8;
        const isCoreFrame = Math.hypot(lx - 4.6, ly + 13.8) < 3.6 && !isChestCore;
        const isSeam = Math.abs(lx - 0.8) < 0.55 && ly > -18 && ly < -4;
        const isGearVent = Math.hypot(lx + 3.0, ly + 11.2) < 2.6;
        const lit = -lx * 0.09 - (ly + 12) * 0.12;
        if (isBeltBuckle) p.px(px, py, aHi);
        else if (isBelt) p.px(px, py, Ir[1]);
        else if (isChestCore) p.px(px, py, st.armorHot > 0.3 ? WHITE : (Math.hypot(lx - 4.6, ly + 13.8) < 1.3 ? WHITE : Vo[4]));
        else if (isCoreFrame) p.px(px, py, Ir[2]);
        else if (isGearVent) p.px(px, py, ((Math.floor(lx + t * 8) + Math.floor(ly)) & 1) === 0 ? G[5] : Ir[0]);
        else if (isSeam) p.px(px, py, aShd);
        else p.px(px, py, lit > 0.42 ? aHi : lit > 0.0 ? aLit : lit > -0.42 ? aMid : aShd);
      }
    }
  }

  // 5. Riveted Brass Shoulder Pauldron & Near Thigh/Booted Foot
  {
    const [nh0x, nh0y] = toW(-2.2 * f, -5.5);
    const [nh1x, nh1y] = toW(1.5 * f, 0.0);
    drawCapsule(p, nh0x, nh0y, nh1x, nh1y, 2.7, aLit, aMid, aShd, aOut);
    // Brass knee bolt
    const [knx, kny] = toW(-0.8 * f, -3.5);
    p.dot(cxCl(knx), cyCl(Math.min(-1, kny)), Ir[4]);

    // Overlapping rounded brass pauldron with specular bevel & iron rivets on upper shoulder!
    const [ppx, ppy] = toW(-0.8 * f, -16.5);
    p.circle(cxCl(ppx), cyCl(Math.min(-1, ppy)), 4.4, aOut);
    p.circle(cxCl(ppx), cyCl(Math.min(-1, ppy)), 3.4, aMid);
    p.dot(cxCl(ppx - f), cyCl(Math.min(-1, ppy - 1.5)), aHi);
    p.dot(cxCl(ppx + f), cyCl(Math.min(-1, ppy + 0.5)), Ir[1]);
  }

  // 6. Near Large Round Steampunk Mouse Ear (with pink inner conch & brass stud!)
  {
    const earTwitch = Math.sin(t * 7.5 + 0.6) * 0.6;
    const [nex, ney] = toW(-1.2 * f, -30.4 + earTwitch);
    drawMouseEar(p, nex, ney, 4.6, true, aLit, aMid, aShd, aOut, Ir);
  }

  // 7. Cute Berry-Pink Mouse Nose, Twitching Whiskers, & Spare Brass Helmet Goggle!
  {
    const [nsx, nsy] = toW(12.2 * f, -22.6);
    if (nsy < 0) {
      p.circle(cxCl(nsx), cyCl(nsy), 1.8, aOut);
      p.circle(cxCl(nsx), cyCl(nsy), 1.2, Sp[3]);
      p.dot(cxCl(nsx - 0.3), cyCl(Math.min(-1, nsy - 0.3)), WHITE);
    }
    // Tiny cute buck tooth / cheek blush + subtle mechanical steel whiskers
    const [wh0x, wh0y] = toW(9.2 * f, -21.2);
    const [wh1x, wh1y] = toW(14.5 * f, -20.2 + Math.sin(t * 14) * 0.6);
    const [wh2x, wh2y] = toW(14.0 * f, -18.5 - Math.sin(t * 14) * 0.5);
    p.line(cxCl(wh0x), cyCl(Math.min(-1, wh0y)), cxCl(wh1x), cyCl(Math.min(-1, wh1y)), Ir[4], 0.75);
    p.line(cxCl(wh0x), cyCl(Math.min(-1, wh0y + 1)), cxCl(wh2x), cyCl(Math.min(-1, wh2y)), Ir[4], 0.75);

    const [blx, bly] = toW(7.8 * f, -20.2);
    if (bly < 0) p.dot(cxCl(blx), cyCl(bly), EAR_PINK);

    // Spare cyan aviator goggle lens strapped on helmet brow!
    const [ggx, ggy] = toW(4.0 * f, -28.0);
    if (ggy < -1 && ggy > Y0 + 3) {
      p.circle(cxCl(ggx), cyCl(ggy), 2.7, Ir[0]);
      p.circle(cxCl(ggx), cyCl(ggy), 1.8, Vo[4]);
      p.dot(cxCl(ggx - 0.5), cyCl(ggy - 0.5), WHITE);
    }
  }

  // 8. Large Expressive Character Eye (glossy almond eye / furious volt glare / huge GOLDEN MOSQUITO-COIL SPIRALS!)
  {
    const [ex, ey] = toW(6.2 * f, -24.2);
    if (ey < -1 && ey > Y0 + 4 && ex > X0 + 4 && ex < X1 - 4) {
      const exR = Math.round(ex), eyR = Math.round(ey);
      if (st.eyeMode === "dizzy") {
        // Huge unmistakable GOLDEN MOSQUITO-COIL SPIRAL EYE (`金色蚊香圈`)!
        p.circle(ex, ey, 3.8, G[0]);
        p.ring(ex, ey, 3.0, 1.0, G[5], 1.0);
        p.ring(ex, ey, 1.7, 0.9, WHITE, 1.0);
        p.dot(ex, ey, G[5]);
        safeGlow(p, ex, ey, 7, G[5], 0.45);
      } else if (st.eyeMode === "shock") {
        p.circle(ex, ey, 2.8, G[0]);
        p.circle(ex, ey, 1.9, WHITE);
        p.px(exR, eyR, EYE_OBS);
      } else if (st.eyeMode === "angry") {
        p.circle(ex, ey, 2.5, G[0]);
        p.circle(ex, ey, 1.5, Vo[4]);
        p.dot(ex, ey, WHITE);
        p.line(ex - 3, ey - 2.5, ex + 2.5, ey - 1, G[0]);
      } else if (st.eyeMode === "focus") {
        p.line(ex - 2, ey - 1, ex + 2, ey, EYE_OBS);
        p.line(ex - 2, ey + 1, ex + 2, ey, EYE_OBS);
      } else {
        // Glossy almond rodent eye (`3×3` obsidian + creamy rim + crisp bright highlight!)
        const blink = Math.sin(t * 2.9) > 0.96;
        if (blink) {
          p.line(ex - 1.5, ey, ex + 1.5, ey, EYE_OBS);
        } else {
          p.px(exR - 1, eyR + 1, FUR_CREAM);
          p.px(exR, eyR + 2, FUR_CREAM);
          for (const [dx, dy] of [[-1, 0], [0, -1], [1, -1], [0, 0], [1, 0], [0, 1], [1, 1]]) {
            p.px(exR + dx, eyR + dy, EYE_OBS);
          }
          p.px(exR + 1, eyR - 1, WHITE);
          p.px(exR - 1, eyR - 2, aShd);
        }
      }
    }
  }

  // Orbiting overhead golden mosquito-coil spirals during Dizzy recovery!
  if (st.dizzyK > 0.1) {
    const [hx, hy] = toW(3.0 * f, -35.5);
    for (let k = 0; k < 2; k++) {
      const a = t * 8.5 + k * Math.PI;
      const sx = cxCl(hx + Math.cos(a) * 10.5), sy = cyCl(Math.min(-2, hy + Math.sin(a) * 3.0));
      p.ring(sx, sy, 2.6, 1.0, G[5], st.dizzyK);
      p.dot(sx, sy, WHITE, st.dizzyK);
    }
  }

  // 9. Articulated Mechanical Brass Forearm & Paw (reaching back onto attached key / hugging orb / patting chest!)
  if (st.windPawReach > 0.1) {
    const [shX, shY] = toW(-2.0 * f, -16.5);
    const [elX, elY] = toW(-9.0 * f, -21.0);
    const [kwX, kwY] = toW(-15.5 * f, -24.5 + Math.sin(t * 28) * 3.0);
    drawCapsule(p, shX, shY, elX, elY, 2.0, aLit, aMid, aShd, aOut);
    drawCapsule(p, elX, elY, kwX, kwY, 1.9, aHi, aLit, aMid, aOut);
    p.circle(cxCl(kwX), cyCl(Math.min(-1, kwY)), 2.4, G[5]);
    p.dot(cxCl(kwX), cyCl(Math.min(-1, kwY)), WHITE);
  } else if (st.chestPat > 0.05) {
    const [shX, shY] = toW(1.5 * f, -15.5);
    const [ptX, ptY] = toW((8.0 - st.chestPat * 3.0) * f, -13.5 - st.chestPat * 2.0);
    drawCapsule(p, shX, shY, ptX, ptY, 2.1, aHi, aLit, aMid, aOut);
  } else {
    const reachX = st.orbMode === "cannon" ? 16.5 : 10.5;
    const reachY = st.orbMode === "cannon" ? -15.5 : -11.8;
    const [shX, shY] = toW(1.5 * f, -15.5);
    const [pwX, pwY] = toW(reachX * f, reachY);
    drawCapsule(p, shX, shY, pwX, pwY, 2.2, aHi, aLit, aMid, aOut);
  }
}

export function create(o) {
  const G = fit(o.palette, 8);
  const Vo = fit(o.volt, 7);
  const Ir = fit(o.iron, 6);
  const Sp = fit(o.spark, 5);
  const R = new Rng(o.seed);
  const ps = new Particles();
  const lights = new Lights();

  // Stage 4 Attack volley pre-plan (`8.12..9.52s`): torrential Magnet-Storm bolts + 4 piercing railgun lasers!
  const bolts = Array.from({ length: 28 }, (_, i) => {
    const t0 = lerp(T_CHARGE_END + 0.02, T_BARRAGE_END - 0.14, i / 27) + R.range(-0.02, 0.02);
    const isLaser = i % 6 === 2;
    const tx = isLaser ? R.range(168, 226) : R.range(138, 218);
    const ty = isLaser ? R.range(-34, -14) : R.range(-42, -6);
    const dur = isLaser ? 0.14 : R.range(0.18, 0.28);
    return { t0, tHit: t0 + dur, dur, sx: X_ATK + 35, sy: -26 + R.range(-3, 3), hx: tx, hy: ty, isLaser, seed: R.int(1, 99999) };
  });

  // Pre-plan KO Scattered Golden Clockwork Gears (`金色散落齿轮`)!
  const koGears = Array.from({ length: 22 }, () => {
    const a = -Math.PI * 0.5 + R.range(-1.25, 1.25);
    const sp = R.range(54, 155);
    return {
      x: X_ATK - 4 + R.range(-8, 8),
      y: -8 + R.range(-5, 2),
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 30,
      r: R.range(3.0, 5.8),
      teeth: R.int(6, 9),
      rot: R.range(0, TAU),
      vr: R.sign() * R.range(9, 20),
      age: 0,
      max: R.range(0.52, 0.74),
    };
  });

  const dynArcs = [];
  const empRings = [];
  const koSmoke = [];
  const raceSparks = [];
  const firedHits = new Uint8Array(bolts.length);
  let t = 0;
  let crankSparkAcc = 0, spinTrailAcc = 0, raceSparkAcc = 0, smokeAcc = 0;
  let snappedKeyDone = false, koBurstDone = false, snappedKey = null;

  return {
    update(dt) {
      t += dt;
      const st = ratStateAt(t);

      // Stage 2A: Cranking sparks
      if (t >= T_QUIRK && t < T_WIND_END) {
        crankSparkAcc += dt * 18;
        while (crankSparkAcc >= 1) {
          crankSparkAcc -= 1;
          ps.spawn(P.MOTE, X_IDLE - 15, -24 + R.range(-4, 4), R.range(-30, -8), R.range(-42, -12), 0.24, R.pick([G[5], G[6], WHITE]), 1.3);
        }
      }

      // Stage 2B: Wild spinning-top speed rings
      if (t >= T_WIND_END && t < T_SPIN_END) {
        spinTrailAcc += dt * 32;
        while (spinTrailAcc >= 1) {
          spinTrailAcc -= 1;
          const a = R.range(0, TAU);
          ps.spawn(P.MOTE, st.x + Math.cos(a) * 14, st.y - 16 + Math.sin(a) * 6, Math.cos(a + 1.5) * 35, Math.sin(a + 1.5) * 16 - 10, 0.20, R.chance(0.5) ? G[5] : Vo[4], 1.4);
        }
      }

      // Stage 3: Gear Speed-Racing BLAZING ORANGE-RED mechanical friction sparks (`耀眼的橙红机械火花`)!
      if (t >= T_ROLL_START && t < T_ROLL_END) {
        raceSparkAcc += dt * 58;
        while (raceSparkAcc >= 1) {
          raceSparkAcc -= 1;
          raceSparks.push({
            x: st.x - 5,
            y: -1.5,
            vx: -R.range(76, 170),
            vy: -R.range(26, 98),
            age: 0,
            max: R.range(0.18, 0.34),
            hot: R.chance(0.45),
          });
        }
      }
      for (let i = raceSparks.length - 1; i >= 0; i--) {
        const rs = raceSparks[i];
        rs.age += dt;
        rs.vy += 320 * dt;
        rs.x = cxCl(rs.x + rs.vx * dt);
        rs.y += rs.vy * dt;
        if (rs.y >= 0) {
          rs.y = 0;
          rs.vy = -rs.vy * 0.42;
        }
        if (rs.age >= rs.max) raceSparks.splice(i, 1);
      }

      // Stage 4B: Magnet-Storm Barrage impacts -> dense EMP shockwave rings & electric sparks!
      for (let i = 0; i < bolts.length; i++) {
        const b = bolts[i];
        if (!firedHits[i] && t >= b.tHit) {
          firedHits[i] = 1;
          lights.add(b.hx, b.hy, b.isLaser ? 56 : 42, Vo[4], b.isLaser ? 0.92 : 0.72, 0.22);
          empRings.push({ x: b.hx, y: b.hy, rMax: b.isLaser ? 32 : 20, age: 0, max: 0.28, sy: 0.36 });
          for (let k = 0; k < (b.isLaser ? 12 : 6); k++) {
            const a = R.range(0, TAU), sp = R.range(65, 165);
            ps.spawn(P.SPARK, b.hx, b.hy, Math.cos(a) * sp, Math.sin(a) * sp - 16, R.range(0.14, 0.28), k % 2 === 0 ? WHITE : Vo[4], 1.0);
          }
        }
      }

      // Stage 5 KO: Snap off golden key from dorsal socket -> smoke -> stiff topple -> golden gear & spark burst!
      if (!snappedKeyDone && t >= T_SNAP_KEY) {
        snappedKeyDone = true;
        snappedKey = { x: X_ATK - 7, y: -22, vx: 38, vy: -135, rot: -2.4, spin: 12, rested: false, glow: 0.45 };
        lights.add(X_ATK - 7, -22, 34, G[5], 0.80, 0.20);
        for (let i = 0; i < 12; i++) {
          ps.spawn(P.SPARK, X_ATK - 7, -22, -R.range(25, 85), -R.range(25, 90), 0.22, i % 2 ? G[5] : Vo[4], 1.0);
        }
      }
      if (snappedKey) {
        if (!snappedKey.rested) {
          snappedKey.vy += 420 * dt;
          snappedKey.x = cxCl(snappedKey.x + snappedKey.vx * dt);
          snappedKey.y += snappedKey.vy * dt;
          snappedKey.rot += snappedKey.spin * dt;
          snappedKey.glow = Math.max(0, snappedKey.glow - dt * 1.8);
          if (snappedKey.y >= -2.5) {
            snappedKey.y = -2.5;
            snappedKey.rested = true;
            snappedKey.glow = 0;
          }
        }
        if (t >= T_GEAR_BURST + 0.30) snappedKey = null;
      }

      if (t >= T_KO && t < T_GEAR_BURST) {
        smokeAcc += dt * 26;
        while (smokeAcc >= 1) {
          smokeAcc -= 1;
          koSmoke.push({
            x: st.x + R.range(-10, 10),
            y: st.y - 24 + R.range(-6, 4),
            vx: R.range(-14, 14),
            vy: -R.range(24, 52),
            r: R.range(3.6, 6.2),
            age: 0,
            max: 0.52,
          });
        }
        if (dynArcs.length < 6 && R.chance(0.45)) {
          const sx = st.x + R.range(-12, 12), sy = st.y - 16 + R.range(-10, 8);
          dynArcs.push({
            pts: zigzag(R, sx, sy, cxCl(sx + R.range(-20, 20)), Math.min(-1, sy + R.range(-20, 10)), 0.45, 0.38),
            age: 0,
            max: 0.09,
          });
        }
      }

      if (!koBurstDone && t >= T_GEAR_BURST) {
        koBurstDone = true;
        lights.add(X_ATK - 4, -8, 62, G[5], 0.90, 0.32);
        lights.add(X_ATK - 4, -8, 48, Vo[4], 0.85, 0.30);
        for (let i = 0; i < 60; i++) {
          const a = -Math.PI * 0.5 + R.range(-1.35, 1.35), sp = R.range(52, 185);
          ps.spawn(P.SPARK, X_ATK - 4 + R.range(-12, 12), -6, Math.cos(a) * sp, Math.sin(a) * sp - 18, R.range(0.28, 0.56), i % 3 === 0 ? WHITE : Vo[4], 1.15);
        }
      }

      if (t >= T_GEAR_BURST) {
        for (const kg of koGears) {
          kg.age += dt;
          kg.vy += 380 * dt;
          kg.x = cxCl(kg.x + kg.vx * dt);
          kg.y += kg.vy * dt;
          kg.rot += kg.vr * dt;
          if (kg.y >= -kg.r * 0.65) {
            kg.y = -kg.r * 0.65;
            kg.vy = -kg.vy * 0.42;
            kg.vx *= 0.72;
          }
        }
      }

      for (let i = empRings.length - 1; i >= 0; i--) {
        empRings[i].age += dt;
        if (empRings[i].age >= empRings[i].max || t >= T_KO - 0.05) empRings.splice(i, 1);
      }
      for (let i = dynArcs.length - 1; i >= 0; i--) {
        dynArcs[i].age += dt;
        if (dynArcs[i].age >= dynArcs[i].max) dynArcs.splice(i, 1);
      }
      for (let i = koSmoke.length - 1; i >= 0; i--) {
        const sm = koSmoke[i];
        sm.age += dt;
        sm.x += sm.vx * dt;
        sm.y += sm.vy * dt;
        if (sm.age >= sm.max || t >= T_END - 0.14) koSmoke.splice(i, 1);
      }

      ps.update(dt);
      if (t >= T_END - 0.12) {
        ps.list.length = 0;
        lights.list.length = 0;
        empRings.length = 0;
        dynArcs.length = 0;
        koSmoke.length = 0;
        raceSparks.length = 0;
        snappedKey = null;
      }
      cullParticles(ps, X0, Y0, X1, Y1);
      lights.update(dt);
    },

    drawBack(p) {
      if (t >= T_END - 0.08) return;
      const st = ratStateAt(t);

      // 1. Ground shadow
      if (st.visible) {
        const shW = st.gearWheel ? 16 : (st.tilt < -0.6 ? 19 : 14) * clamp(1 - Math.abs(st.y) / 48, 0.45, 1);
        shadow(p, st.x, 1, shW, 4);
      }

      // 2. Stage 3 Move: Glowing Blue-White Magnetic Wheel-Rut (`蓝白磁力车辙`)
      if (t >= T_ROLL_START && t < T_ATK + 0.65) {
        const fadeOut = t > T_ROLL_END ? 1 - smooth(T_ROLL_END, T_ATK + 0.65, t) : 1;
        const rutEndX = st.gearWheel ? st.x - 4 : X_ATK - 4;
        if (rutEndX > X_IDLE - 2 && fadeOut > 0.05) {
          const rx0 = X_IDLE - 2;
          p.line(rx0, 0, rutEndX, 0, Vo[4], 0.85 * fadeOut);
          p.line(rx0, -1, rutEndX, -1, WHITE, 0.60 * fadeOut);
          const fIdx = Math.round(t * 30);
          const rr = rng(o.seed, 91, Math.floor(fIdx / 2));
          for (let k = 0; k < 4; k++) {
            const zx = rr.range(rx0 + 4, Math.max(rx0 + 6, rutEndX - 2));
            const zy = rr.range(-7, -2);
            p.line(zx, 0, cxCl(zx + rr.range(-5, 5)), zy, Vo[5], 0.90 * fadeOut);
            p.dot(cxCl(zx), -1, WHITE, fadeOut);
          }
          safeGlow(p, lerp(rx0, rutEndX, 0.65), -1, 18, Vo[3], 0.24 * fadeOut);
        }
      }

      // 3. Stage 2B Quirk: Spinning-top spiral motion ribbon
      if (t >= T_WIND_END && t < T_SPIN_END) {
        const u = seg(t, T_WIND_END, T_SPIN_END);
        const env = Math.sin(u * Math.PI);
        const a0 = u * TAU * 9;
        p.arc(cxCl(st.x), cyCl(st.y - 16), 24, 1.5, a0, a0 + 2.4, Vo[4], 0.85 * env);
        p.arc(cxCl(st.x), cyCl(st.y - 16), 19, 1.3, a0 + Math.PI, a0 + Math.PI + 2.1, G[5], 0.80 * env);
      }

      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 0.08) return;
      const frameIdx = Math.round(t * meta.fps);
      const st = ratStateAt(t);

      // A. Steampunk Clockwork Hamster (`发条磁暴鼠本体`)
      drawHamster(p, st, t, G, Vo, Ir, Sp, frameIdx);

      // B. Superconducting Magnet-Storm Iron Sphere (`超导磁暴铁球`)
      if (st.visible && st.orbMode !== "none") {
        let ox = st.x + 14.5 * st.facing, oy = st.y - 14.5;
        let power = 0.85;
        if (st.orbMode === "spinOrbit") {
          const spA = t * 24;
          ox = st.x + Math.cos(spA) * 16;
          oy = st.y - 18 + Math.sin(spA) * 7;
          power = 1.25;
        } else if (st.orbMode === "head") {
          // Clamped onto top of spinning gear wheel like a blazing blue-white headlamp!
          ox = st.x + 5.0;
          oy = st.y - R_GEAR * 2 - 4.5;
          power = 1.35;
        } else if (st.orbMode === "cannon") {
          ox = st.orbX;
          oy = st.orbY;
          power = 1.65;
          // Hovering Electromagnetic Rail-Cannon Casing (`电磁轨道炮口`)
          const cz = cxCl(ox), cyC = cyCl(oy);
          for (const side of [-1, 1]) {
            p.beam(cz - 7, cyC + side * 7.5, cz + 12, cyC + side * 6.0, 2.2, Ir[0]);
            p.beam(cz - 7, cyC + side * 7.5, cz + 12, cyC + side * 6.0, 1.1, Ir[4]);
            p.dot(cz + 11, cyC + side * 6.0, WHITE);
          }
          p.ring(cz + 10, cyC, 8.5, 1.3, Vo[4], 0.90, 0.38);
          p.arc(cz, cyC, 12, 1.4, -0.9, 0.9, WHITE, 0.85);
        }
        drawMagnetOrb(p, cxCl(ox), cyCl(Math.min(-3, oy)), st.orbMode === "cannon" ? 7.6 : R_ORB, t, Ir, Vo, power, o.seed, frameIdx, t * 7);
      }

      // Stage 3: Blazing ORANGE-RED mechanical friction sparks (`耀眼的橙红机械火花`)!
      for (const rs of raceSparks) {
        const u = rs.age / rs.max;
        const a = 1 - u;
        const tailX = cxCl(rs.x - rs.vx * 0.036), tailY = cyCl(Math.min(0, rs.y - rs.vy * 0.036));
        p.line(tailX, tailY, cxCl(rs.x), cyCl(Math.min(0, rs.y)), rs.hot && u < 0.35 ? Sp[4] : Sp[2], a);
        p.dot(cxCl(rs.x), cyCl(Math.min(0, rs.y)), u < 0.3 ? WHITE : Sp[3], a);
        safeGlow(p, rs.x, Math.min(-1, rs.y), 5, Sp[2], 0.42 * a);
      }

      // Stage 5 KO: Flying Snapped Key (`黄金发条啪地崩断弹飞并熄灭`)
      if (snappedKey) {
        drawWindupKey(p, snappedKey.x, snappedKey.y, snappedKey.rot, snappedKey.rot * 1.6, 1.0, snappedKey.glow, snappedKey.glow > 0.05 ? G : Ir, Ir, t, false);
      }

      // Stage 5 KO: Dark Charcoal Mechanical Black Smoke (`冒出黑烟`)
      for (const sm of koSmoke) {
        const u = sm.age / sm.max;
        const a = Math.sin(u * Math.PI) * 0.78;
        const rr = sm.r * (0.8 + u * 0.9);
        p.disc(sm.x, sm.y, rr + 1.0, Ir[3], a * 0.55);
        p.disc(sm.x, sm.y, rr, Ir[0], a * 0.95);
      }

      for (const da of dynArcs) {
        const a = 1 - da.age / da.max;
        stroke(p, da.pts, 1.2, Vo[4], a);
        stroke(p, da.pts, 0.55, WHITE, a);
      }

      // C. Stage 4B: Magnet-Storm Barrage, Piercing Railgun Lasers, Air-Slice Lines & Dense EMP Detonations!
      if (t >= T_CHARGE_END && t < T_KO) {
        const rdF = rng(o.seed, 199, frameIdx);
        for (let i = 0; i < bolts.length; i++) {
          const b = bolts[i];
          if (t < b.t0 || t > b.tHit + (b.isLaser ? 0.14 : 0.04)) continue;

          if (b.isLaser) {
            const uL = clamp((t - b.t0) / 0.18, 0, 1);
            const alphaL = 1 - smooth(0.45, 1.0, uL);
            const beamEnd = lerp(b.sx + 20, b.hx, smooth(0, 0.22, uL));
            p.beam(b.sx, b.sy, beamEnd, b.hy, 5.4, Vo[2], 0.85 * alphaL);
            p.beam(b.sx, b.sy, beamEnd, b.hy, 2.8, Vo[4], 0.96 * alphaL);
            p.beam(b.sx, b.sy, beamEnd, b.hy, 1.1, WHITE, alphaL);
            // Crisp continuous upper/lower blue-white air-slice trails (`蓝白电光破空线`)!
            p.beam(b.sx + 8, b.sy - 6, beamEnd + 22, b.hy - 6, 1.0, Vo[5], 0.78 * alphaL);
            p.beam(b.sx + 10, b.sy + 6, beamEnd + 18, b.hy + 6, 1.0, Vo[4], 0.72 * alphaL);
            safeGlow(p, beamEnd, b.hy, 26, Vo[4], 0.55 * alphaL);
          } else if (t <= b.tHit) {
            const u = clamp((t - b.t0) / b.dur, 0, 1);
            const bx = lerp(b.sx, b.hx, u), by = lerp(b.sy, b.hy, u);
            const tailX = lerp(b.sx, b.hx, Math.max(0, u - 0.34));
            const tailY = lerp(b.sy, b.hy, Math.max(0, u - 0.34));
            p.beam(tailX, tailY - 2.5, bx + 12, by - 2.5, 0.9, Vo[4], 0.82);
            p.beam(tailX, tailY + 2.5, bx + 9, by + 2.5, 0.9, Vo[5], 0.78);
            p.beam(tailX, tailY, bx, by, 2.8, Vo[3]);
            p.beam(tailX, tailY, bx, by, 1.1, WHITE);
            p.disc(bx, by, 3.0, WHITE);
            p.circle(bx, by, 4.4, Vo[4]);
            safeGlow(p, bx, by, 14, Vo[4], 0.48);
          }
        }

        if (t < T_BARRAGE_END) {
          flare(p, X_ATK + 36, -26, rdF.range(7, 13), 0.90, [Vo[3], Vo[4], Vo[5], WHITE]);
          p.ring(X_ATK + 35, -26, rdF.range(5, 11), 1.4, Vo[4], 0.85);
        }
      }

      // Target Dense EMP Explosion Effects (`命中的密集电磁脉冲炸裂结果特效`)!
      for (let i = 0; i < empRings.length; i++) {
        const er = empRings[i];
        const u = clamp(er.age / er.max, 0, 1);
        const a = 1 - smooth(0.45, 1.0, u);
        const rr = er.rMax * ease.outCubic(u);
        p.ring(cxCl(er.x), cyCl(er.y), rr, 1.8 * (1 - u * 0.5), u < 0.3 ? WHITE : Vo[4], a, er.sy);
        p.ring(cxCl(er.x), cyCl(er.y), rr * 0.64, 1.4, Vo[5], a * 0.85, 1.0);
        if (u < 0.25) {
          p.disc(cxCl(er.x), cyCl(er.y), er.rMax * 0.32 * (1 - u * 3), WHITE, 0.92);
          spikes(p, rng(o.seed, 311, i), cxCl(er.x), cyCl(er.y), 6, er.rMax * 0.85, WHITE, 1.3, 0.88);
        }
        const rdE = rng(o.seed, 401 + i, Math.floor(t * 24));
        if (a > 0.25) {
          for (let f = 0; f < 3; f++) {
            const ang = rdE.range(0, TAU);
            const fx1 = cxCl(er.x + Math.cos(ang) * (rr + 7));
            const fy1 = cyCl(Math.min(-1, er.y + Math.sin(ang) * (rr + 7) * 0.7));
            crackle(p, zigzag(rdE, cxCl(er.x), cyCl(er.y), fx1, fy1, 0.45, 0.38), 0.78 * a, [Vo[0], Vo[1], Vo[2], Vo[3], Vo[4], Vo[5], WHITE, WHITE], 0.34);
          }
        }
      }

      // D. Stage 5 KO: Burst of Golden Scattered Clockwork Gears (`一团金色散落齿轮`)!
      if (t >= T_GEAR_BURST && t < T_END - 0.14) {
        for (const kg of koGears) {
          if (kg.age >= kg.max) continue;
          const u = kg.age / kg.max;
          if (u > 0.72 && Math.floor(kg.age * 30) % 2 === 1) continue;
          const shrink = 1 - smooth(0.55, 1.0, u) * 0.55;
          drawGear(p, kg.x, kg.y, kg.r * shrink, kg.teeth, kg.rot, G[5], G[4], G[6], G[1], 1);
        }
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
    if (q.y >= 0) {
      q.y = -0.1;
      q.vy = -Math.abs(q.vy) * 0.35;
    }
    if (q.x < x0 - 2 || q.x > x1 + 2 || q.y < y0 - 2 || q.y > y1 + 2) L.splice(i, 1);
  }
}
