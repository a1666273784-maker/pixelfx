// Storm Plump Tit (`critters/storm-plump-tit` — 风暴胖团雀小怪物):
// 1. Idle (0.00..2.20s): A round, glowing cyan-white yarn-ball plump bird hovers in mid-air furiously beating two tiny stubby wings (with blurred beat echoes) while its crown ahoge crackles with cyan static sparks.
// 2. Eco Quirk (2.20..5.10s): Inhales wind swirling into beak, explodes all plumage into a 2x giant fluffy pompom sphere, shakes violently blanketing the floor in glowing feathers, then fires a lightning sneeze & shrinks back.
// 3. Move (5.10..7.75s): Loops 4 adorable "flap-bellyflop-bounce" cycles — frantically flapping higher, belly-flopping pancake-flat onto y = 0, then rebounding forward off its bouncy belly blasting dual-rim cyan wind rings.
// 4. Attack (7.75..10.25s): Hovers up puffing its chest to summon & supercharge a crackling cyan-white Lightning Ball in front of its beak, recoils comically as it blasts the giant plasma Lightning Ball streaking across the sky with trailing zaps, detonating at target into a plasma storm dome, forked lightning, 360° crescent wind-blades & glowing feathers!
// 5. KO (10.25..12.00s): Bristles every feather in shock emitting soundwave cries, explodes in a clean snowy burst of pure white down-tufts while its spinning pure-cyan wind core tumbles to the floor, bounces, and cleanly unwinds into bright breeze motes with zero muddy residue.
// Builds on ./bird.js, ./volt-furball.js, ../lightning/ball-lightning.js, ../lightning/charge-up.js,
// ../explosions/plasma-explosion.js, and ../melee/spin-slash.js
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
  noise,
  TAU,
  WHITE,
} from "../../core/index.js";
import { shadow } from "./_lib.js";
import { zigzag, crackle, stroke } from "../lightning/_lib.js";

export const meta = {
  name: "Storm plump tit",
  desc: "A fluffy cyan-white yarn-ball bird flaps tiny wings with sparking ahoge, 2x-puffs and sneezes lightning, belly-bounces, blasts a crackling lightning ball, then puffs away cleanly.",
  tags: ["critter", "monster", "bird", "wind", "lightning", "storm", "fluffy", "one-shot"],
  size: [368, 204],
  origin: [152, 144],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 7-step Luminous Cyan-White Fluffy Yarn-Ball Plumage ramp
    palette: ["#0c2436", "#1a4e6e", "#2d89ad", "#5ec7df", "#b2f0fa", "#e8fbff", "#ffffff"],
    // 6-step Pure Electric Storm Cyan Lightning Ball, Wind-Blades & Wind-Core ramp
    cyan: ["#042c38", "#0b6e84", "#12b8cc", "#46f0ff", "#b8ffff", "#ffffff"],
    // 4-step Cute Golden-Peach Beak, Blush Cheeks & Stubby Feet ramp
    accent: ["#6e2c14", "#b85418", "#f08e26", "#ffd268"],
    seed: 19,
  },
};

// Stage timing across 12.00s (360 frames @ 30fps; each stage clearly sustained!)
const T_QUIRK = 2.20;
const T_Q_INHALE = 2.66;   // Deep inhale sucking swirling air -> explodes to 2x mega-fluffy yarn-ball!
const T_Q_SHIVER = 3.74;   // Holds giant pompom, then violently shakes luminous feathers all over the floor!
const T_Q_SNEEZE = 4.44;   // Lightning sneeze ("ACHOO!") + snaps smoothly back to normal round size
const T_MOVE = 5.10;
const T_M_END = 7.75;      // 4 complete adorable "flap -> splat belly-flop -> bouncy cyan wind-ring hop" cycles!
const T_ATK = 7.75;
const T_A_CHARGE = 8.38;   // Hovers charging a huge crackling Lightning Ball before beak!
const T_A_IMPACT = 8.86;   // Giant Lightning Ball streaks forward & detonates at X_HIT!
const T_KO = 10.25;
const T_KO_POOF = 10.62;   // Full-body feather bristle & wide-eyed shock cry -> "POOF!" burst!
const T_END = meta.duration;

const X_IDLE = -78;
const X_ATK = 8;
const X_HIT = 104;
const N_HOPS = 4;

const [CW, CH] = meta.size;
const [OX, OY] = meta.origin;
const X0 = -OX + 4, X1 = CW - OX - 4, Y0 = -OY + 4, Y1 = CH - OY - 4;
const cxCl = (x) => clamp(x, X0 + 2, X1 - 2);
const cyCl = (y) => clamp(y, Y0 + 2, Y1 - 2);
const safeGlow = (p, x, y, r, col, k) => {
  const maxR = Math.min(r, x - X0 + 2, X1 - x + 2, y - Y0 + 2, (CH - OY) - y - 2);
  if (maxR > 2 && k > 0.01) p.glow(x, y, Math.min(r, Math.max(4, maxR)), col, k);
};

function titStateAt(t) {
  let x = X_IDLE;
  let y = -28;
  let scale = 1.0;
  let sx = 1.0, sy = 1.0;
  let fluffK = 0.14;
  let wingRate = 15.0;
  let wingAmp = 1.0;
  let tilt = 0;
  let eyeMode = "idle";
  let beakOpen = 0;
  let ahogeCharged = 1.0;
  let flashWhite = false;
  let visible = true;

  if (t < T_QUIRK) {
    // STAGE 1: 【待机时 IDLE】
    const u = t / T_QUIRK;
    const bob = Math.sin(u * TAU * 4.5);
    x = X_IDLE + Math.sin(u * TAU * 1.5) * 2.5;
    y = -28.0 + bob * 2.4;
    sx = 1.0 - bob * 0.04;
    sy = 1.0 + bob * 0.04;
    wingRate = 16.0;
    wingAmp = 1.05;
    tilt = Math.sin(u * TAU * 1.5) * 0.05;
    eyeMode = (t > 1.05 && t < 1.19) ? "sneeze" : "idle";
  } else if (t < T_MOVE) {
    // STAGE 2: 【奇妙小动作时 ECO QUIRK】
    if (t < T_Q_INHALE) {
      const u = seg(t, T_QUIRK, T_Q_INHALE);
      x = X_IDLE;
      y = lerp(-28, -22, ease.inQuad(u));
      scale = lerp(1.0, 0.86, ease.inOutSine(u));
      sx = 1.10;
      sy = 0.90;
      fluffK = 0.12;
      wingRate = 8.0;
      tilt = -0.20 * u;
      eyeMode = "suck";
      beakOpen = 0.45 * Math.sin(u * Math.PI);
    } else if (t < T_Q_SHIVER) {
      const u = seg(t, T_Q_INHALE, T_Q_SHIVER);
      const pop = ease.outBack(clamp(u / 0.24), 1.6);
      x = X_IDLE;
      y = lerp(-22, -37, pop) + Math.sin(u * TAU * 3) * 1.8;
      scale = lerp(0.86, 2.0, pop);
      const wob = Math.sin(u * 24) * Math.exp(-u * 3.4) * 0.13;
      sx = 1.0 + wob;
      sy = 1.0 - wob;
      fluffK = lerp(0.16, 0.82, clamp(u / 0.24));
      wingRate = 18.0;
      wingAmp = 0.7;
      eyeMode = "puff";
      flashWhite = u < 0.08;
    } else if (t < T_Q_SNEEZE) {
      const u = seg(t, T_Q_SHIVER, T_Q_SNEEZE);
      const vib = Math.sin(t * 94) * (1 - u * 0.35);
      x = X_IDLE + vib * 5.6;
      y = -34 + Math.cos(t * 80) * 2.2;
      scale = lerp(2.0, 1.48, ease.inOutSine(u));
      sx = 1.0 + Math.sin(t * 72) * 0.11;
      sy = 1.0 - Math.sin(t * 72) * 0.11;
      fluffK = lerp(0.82, 0.50, u);
      tilt = vib * 0.24;
      wingRate = 20.0;
      eyeMode = "sneeze";
    } else {
      const u = seg(t, T_Q_SNEEZE, T_MOVE);
      const snz = clamp((u - 0.16) / 0.45);
      x = X_IDLE + (u < 0.16 ? -3.5 * (u / 0.16) : -3.5 + 8 * Math.exp(-(u - 0.16) * 5));
      y = lerp(-34, -28, ease.outBack(snz, 1.3));
      scale = u < 0.16 ? lerp(1.48, 1.62, u / 0.16) : lerp(1.62, 1.0, ease.outBack(snz, 1.2));
      fluffK = lerp(0.50, 0.14, clamp(u / 0.6));
      tilt = u < 0.16 ? -0.35 : lerp(0.40, 0, clamp((u - 0.16) / 0.5));
      beakOpen = u > 0.14 && u < 0.42 ? 1.0 : 0.0;
      eyeMode = "sneeze";
      flashWhite = u > 0.14 && u < 0.22;
    }
  } else if (t < T_ATK) {
    // STAGE 3: 【移动时 MOVE】
    const su = seg(t, T_MOVE, T_M_END) * N_HOPS;
    const idx = Math.min(N_HOPS - 1, Math.floor(su));
    const f = su - idx;
    const xStart = lerp(X_IDLE, X_ATK, idx / N_HOPS);
    const xEnd = lerp(X_IDLE, X_ATK, (idx + 1) / N_HOPS);

    if (f < 0.34) {
      const fu = f / 0.34;
      x = lerp(xStart, lerp(xStart, xEnd, 0.28), ease.outQuad(fu));
      y = lerp(-15, -31, ease.outQuad(fu));
      sx = lerp(1.04, 0.92, fu);
      sy = lerp(0.96, 1.08, fu);
      wingRate = 25.0;
      wingAmp = 1.40;
      tilt = 0.16;
    } else if (f < 0.58) {
      const du = (f - 0.34) / 0.24;
      x = lerp(lerp(xStart, xEnd, 0.28), lerp(xStart, xEnd, 0.52), clamp(du / 0.55));
      if (du < 0.50) {
        const g = du / 0.50;
        y = lerp(-31, -9.5, g * g);
        sx = lerp(0.92, 1.10, g);
        sy = lerp(1.08, 0.90, g);
        tilt = 0.24;
      } else {
        const sq = Math.sin(((du - 0.50) / 0.50) * Math.PI);
        y = -10.0 + sq * 2.4;
        sx = 1.0 + 0.48 * sq;
        sy = 1.0 - 0.42 * sq;
        tilt = 0.08 * (1 - sq);
        eyeMode = "flop";
      }
      wingRate = 9.0;
    } else {
      const bu = (f - 0.58) / 0.42;
      x = lerp(lerp(xStart, xEnd, 0.52), xEnd, ease.outCubic(bu));
      y = -13.0 - Math.sin(bu * Math.PI) * 16.5;
      sx = 1.0 - Math.sin(bu * Math.PI) * 0.12;
      sy = 1.0 + Math.sin(bu * Math.PI) * 0.14;
      tilt = lerp(-0.18, 0.14, bu);
      wingRate = 18.0;
    }
  } else if (t < T_KO) {
    // STAGE 4: 【攻击时 ATTACK — Hovers up, puffs chest & charges a Giant Crackling Lightning Ball -> Blasts it forward!】
    if (t < T_A_CHARGE) {
      const u = seg(t, T_ATK, T_A_CHARGE);
      const lift = ease.outBack(clamp(u / 0.35), 1.3);
      x = X_ATK - 6 * ease.inQuad(u);
      y = lerp(-15, -38, lift) + Math.sin(t * 28) * 1.4;
      scale = lerp(1.0, 1.24, ease.inOutSine(u));
      sx = lerp(1.0, 0.94, u);
      sy = lerp(1.0, 1.08, u);
      fluffK = 0.20 + 0.30 * u;
      tilt = lerp(0, -0.26, u); // Leans backward aiming upward/forward as chest swells!
      beakOpen = smooth(0.12, 0.55, u) * 0.95;
      wingRate = 22.0;
      wingAmp = 1.35;
      eyeMode = "angry";
      ahogeCharged = 1.8;
    } else if (t < T_A_IMPACT) {
      // Blasts the Lightning Ball forward -> cute comic recoil kickback!
      const u = seg(t, T_A_CHARGE, T_A_IMPACT);
      const rec = Math.exp(-u * 4.5);
      x = X_ATK - 6 - 16 * Math.sin(Math.min(1, u * 3.5) * Math.PI * 0.5) * rec;
      y = -38 - 6 * Math.sin(u * Math.PI) + 2 * Math.sin(t * 20);
      scale = lerp(1.24, 1.02, clamp(u / 0.35));
      sx = 1.0 - 0.18 * rec;
      sy = 1.0 + 0.16 * rec;
      tilt = lerp(-0.36, 0.08, u);
      beakOpen = clamp(1.0 - u * 2.5);
      wingRate = 20.0;
      wingAmp = 1.25;
      eyeMode = "angry";
      ahogeCharged = 1.5;
      flashWhite = u < 0.08;
    } else {
      // Proud hover recovery during plasma explosion & wind-blade aftermath
      const dtI = t - T_A_IMPACT;
      x = lerp(X_ATK - 6, X_ATK, clamp(dtI / 0.55));
      y = lerp(-36, -28, ease.inOutSine(clamp(dtI / 0.65))) + Math.sin(t * 14) * 1.8;
      tilt = Math.sin(t * 12) * 0.06;
      wingRate = 16.0;
      eyeMode = dtI < 0.48 ? "angry" : "idle";
      ahogeCharged = 1.2;
    }
  } else {
    // STAGE 5: 【倒地时 KO】
    x = X_ATK;
    if (t < T_KO_POOF) {
      const u = seg(t, T_KO, T_KO_POOF);
      x += Math.sin(t * 112) * 3.4;
      y = -28 + Math.cos(t * 88) * 2.0;
      scale = lerp(1.0, 1.56, ease.outBack(clamp(u / 0.55), 1.5));
      fluffK = lerp(0.20, 1.0, clamp(u / 0.45));
      beakOpen = 1.0;
      eyeMode = "cry";
      flashWhite = u > 0.84;
    } else {
      visible = false;
    }
  }

  return {
    x, y, scale, sx, sy, fluffK, wingRate, wingAmp, tilt,
    eyeMode, beakOpen, ahogeCharged, flashWhite, visible,
  };
}

// Compute Giant Crackling Lightning Ball trajectory (`charging -> blazing flight`)
function lightningBallAt(t) {
  if (t < T_ATK + 0.06 || t > T_A_IMPACT + 0.02) return null;
  if (t < T_A_CHARGE) {
    const u = seg(t, T_ATK + 0.06, T_A_CHARGE);
    const pulse = 1 + 0.14 * Math.sin(t * (16 + u * 26));
    return {
      x: X_ATK + 18 - 4 * u,
      y: -38 + Math.sin(t * 20) * 1.2,
      r: lerp(2.4, 12.2, ease.inQuad(u)) * pulse,
      phase: "charge",
      u,
    };
  }
  const u = seg(t, T_A_CHARGE, T_A_IMPACT);
  const eu = ease.inQuad(u);
  const x = lerp(X_ATK + 14, X_HIT, eu);
  const y = lerp(-38, -16, u) - Math.sin(u * Math.PI) * 16;
  return {
    x,
    y,
    r: 12.8 + Math.sin(t * 48) * 0.9,
    phase: "fly",
    u,
  };
}

// Multi-layered Pixel Lightning Ball (`ball-lightning.js` + `charge-up.js` plasma orb style!)
function drawLightningBall(p, cx, cy, r, t, Cy, seed, frame) {
  if (r < 1.2) return;
  const rd = rng(seed, 41, frame);
  const ir = Math.ceil(r + 3);
  const boil = Math.floor(t * 24);

  // Outer soft glowing aura
  safeGlow(p, cx, cy, r * 2.8, Cy[3], 0.72);
  safeGlow(p, cx, cy, r * 1.5, Cy[4], 0.45);

  // Churning layered plasma orb with rolling bright filaments & white heart!
  p.shade(cx - ir, cy - ir, cx + ir, cy + ir, (px, py) => {
    const dx = px - cx, dy = py - cy;
    const d = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const edge = r * (1 + 0.09 * noise(ang * 4 + boil * 0.7, 3));
    if (d > edge) return;
    const v = d / edge;
    const n = noise(ang * 3 + d * 0.35 + boil * 0.6, 4);
    const fil = Math.abs(Math.sin(ang * 4 + d * 0.42 - t * 18 + n * 2.5)) < 0.14;
    let col;
    if (v > 0.88) col = Cy[1];
    else if (fil && v > 0.28) col = WHITE;
    else if (v < 0.38) col = WHITE;
    else if (v < 0.64) col = Cy[4];
    else col = Cy[3];
    p.px(px, py, col);
  });

  // Twin orbital plasma arcs racing round its skin + jagged corona arcs spitting off!
  for (const s of [0, Math.PI]) {
    for (let a = 0; a < 1.45; a += 0.14) {
      const ang = t * 13 + s + a;
      const rr = r * (0.68 + 0.12 * Math.sin(a * 3));
      p.dot(cxCl(cx + Math.cos(ang) * rr), cyCl(Math.min(-1, cy + Math.sin(ang) * rr)), a < 0.55 ? WHITE : Cy[4]);
    }
  }
  const nArcs = 3 + (rd.next() < 0.5 ? 1 : 0);
  for (let i = 0; i < nArcs; i++) {
    const a = (i / nArcs) * TAU + t * 8 + rd.range(-0.35, 0.35);
    const l = r * rd.range(0.55, 1.25);
    const x0 = cxCl(cx + Math.cos(a) * (r * 0.85)), y0 = cyCl(Math.min(-1, cy + Math.sin(a) * (r * 0.85)));
    const x1 = cxCl(cx + Math.cos(a + 0.25) * (r + l)), y1 = cyCl(Math.min(-1, cy + Math.sin(a + 0.25) * (r + l)));
    crackle(p, zigzag(rd, x0, y0, x1, y1, 0.38, 0.32), 0.82, [Cy[0], Cy[1], Cy[2], Cy[3], Cy[4], Cy[4], WHITE, WHITE], 0.38);
  }
}

function drawPlumpTit(p, st, t, C, Cy, Ac, alpha) {
  if (!st.visible || alpha <= 0.02) return;
  const cx = st.x, cy = st.y;
  const rx = 14.8 * st.scale * st.sx;
  const ry = 13.6 * st.scale * st.sy;
  const cosT = Math.cos(st.tilt), sinT = Math.sin(st.tilt);

  safeGlow(p, cx, cy, rx + 11, C[4], 0.34 * alpha);

  // 1. Far stubby wing
  const flap = Math.sin(t * TAU * st.wingRate) * st.wingAmp;
  const farWx = cx + rx * 0.56;
  const farWy = cy - 4 + flap * 4.8;
  p.tri(farWx - 1, farWy - 1.5, cxCl(farWx + 5.5), cyCl(Math.min(-1, farWy - flap * 2.0)), farWx - 1, farWy + 2.5, C[3], alpha);

  // 2. Plump Spherical Yarn-Ball Body (always cute round feathery puff; scalloped 2x pompom in Quirk!)
  const isPompom = st.scale > 1.35 && st.eyeMode !== "cry";
  const maxR = Math.max(rx, ry) + st.fluffK * 8.5 + 4;
  const bx0 = Math.max(X0, Math.floor(cx - maxR)), bx1 = Math.min(X1, Math.ceil(cx + maxR));
  const by0 = Math.max(Y0, Math.floor(cy - maxR)), by1 = Math.min(0, Math.ceil(cy + maxR));
  const nLobes = isPompom ? 15 : 18;

  for (let py = by0; py <= by1; py++) {
    for (let px = bx0; px <= bx1; px++) {
      const dx = px - cx, dy = py - cy;
      const lx = dx * cosT + dy * sinT;
      const ly = -dx * sinT + dy * cosT;
      const nx = lx / rx, ny = ly / ry;
      const dist = Math.hypot(nx, ny);
      const ang = Math.atan2(ny, nx);

      let puffRim;
      if (isPompom) {
        const scallop = Math.abs(Math.sin(ang * (nLobes * 0.5) + 0.25));
        const fineWisp = Math.pow(Math.max(0, Math.cos(ang * 11.0 + 1.1)), 3.0);
        puffRim = 0.96 + st.fluffK * (0.14 * scallop + 0.14 * fineWisp);
      } else if (st.eyeMode === "cry") {
        const spike = Math.pow(Math.max(0, Math.cos(ang * 9.0 + 0.3)), 2.2);
        puffRim = 1.0 + st.fluffK * 0.36 * spike;
      } else {
        puffRim = 1.0 + 0.045 * Math.sin(ang * 7.0);
      }
      if (dist > puffRim) continue;

      const isEdge = dist > puffRim - 0.10;
      let col;
      if (st.flashWhite) col = WHITE;
      else if (isEdge) col = C[0];
      else {
        const lit = -nx * 0.42 - ny * 0.65 + (1 - dist) * 0.42;
        const innerFeatherRing = isPompom && Math.abs(dist - 0.62) < 0.06 && Math.sin(ang * 7 + t * 2) > 0.3;
        if (innerFeatherRing) col = C[4];
        else if (lit > 0.40) col = WHITE;
        else if (lit > 0.08) col = C[5];
        else if (lit > -0.24) col = C[4];
        else if (lit > -0.54) col = C[3];
        else col = C[2];
      }
      p.px(px, py, col);
    }
  }

  // 3. Cute little tail feathers on left (`-X`)
  const tailX = cx - rx * 0.92, tailY = cy + 2;
  if (tailY <= -1 && tailX >= X0 + 5) {
    p.tri(tailX, tailY - 2, cxCl(tailX - 6 * st.scale), cyCl(Math.min(0, tailY - 4 + flap * 1.4)), tailX - 2, tailY + 2, C[3], alpha);
    p.tri(tailX, tailY, cxCl(tailX - 5 * st.scale), cyCl(Math.min(0, tailY + 2 + flap)), tailX - 1, tailY + 3, C[2], alpha);
  }

  // 4. Tiny tucked orange-gold feet when near/on floor
  if (cy + ry >= -5) {
    for (const fx of [cx - 4.5 * st.scale, cx + 4.5 * st.scale]) {
      p.line(fx, Math.min(-0.5, cy + ry - 1), fx + 2.5, 0, Ac[2], alpha);
    }
  }

  // 5. Face Features (+X side: big adorable eyes, blush dots, tiny gold-orange triangle beak!)
  const faceX = cx + cosT * (rx * 0.38) + sinT * (-ry * 0.12);
  const faceY = cy + sinT * (rx * 0.38) + cosT * (-ry * 0.12);

  p.circle(cxCl(faceX - 4.5), cyCl(Math.min(-1, faceY + 3.2)), 1.6 * Math.min(1.4, st.scale), Ac[3], alpha * 0.72);
  p.circle(cxCl(faceX + 5.2), cyCl(Math.min(-1, faceY + 3.2)), 1.6 * Math.min(1.4, st.scale), Ac[3], alpha * 0.72);

  const bx = faceX + 2.6, by = faceY + 1.2;
  if (by <= -1 && bx <= X1 - 6) {
    if (st.beakOpen > 0.25) {
      p.tri(bx, by - 2.6, bx + 5.6, by - 2.8, bx, by, Ac[2], alpha);
      p.tri(bx, by, bx + 4.8, by + 2.8, bx, by + 2.4, Ac[1], alpha);
      p.dot(bx + 1, by, WHITE, alpha);
    } else {
      p.tri(bx - 1, by - 1.6, bx + 4.8, by + 0.2, bx - 1, by + 2.0, Ac[2], alpha);
      p.line(bx - 1, by - 1.6, bx + 4.4, by, Ac[3], alpha);
    }
  }

  for (const side of [-1, 1]) {
    const ex = Math.round(faceX + side * (side < 0 ? 3.8 : 4.6));
    const ey = Math.round(faceY - 1.2);
    if (ey > -1 || ex < X0 + 2 || ex > X1 - 2) continue;
    if (st.eyeMode === "sneeze" || st.eyeMode === "flop") {
      p.line(ex - 1, ey - 1, ex + 1, ey, C[0], alpha);
      p.line(ex + 1, ey, ex - 1, ey + 1, C[0], alpha);
    } else if (st.eyeMode === "angry") {
      p.circle(ex, ey, 2.0, C[0], alpha);
      p.dot(ex, ey, Cy[3], alpha);
      p.dot(ex + 1, ey - 1, WHITE, alpha);
      p.line(ex - 2, ey - 2, ex + 2, ey - 1, C[0], alpha);
    } else if (st.eyeMode === "cry") {
      p.ring(ex, ey, 2.4, 1.0, C[0], alpha);
      p.dot(ex, ey, WHITE, alpha);
    } else {
      p.circle(ex, ey, st.eyeMode === "puff" ? 2.3 : 1.9, C[0], alpha);
      p.dot(ex - 0.5, ey - 0.6, WHITE, alpha);
      if (st.eyeMode === "puff") p.dot(ex + 0.5, ey + 0.5, Cy[3], alpha * 0.85);
    }
  }

  // 6. Near Tiny Stubby Wing + frantic double beat motion blur echoes!
  const wx0 = cx - rx * 0.14;
  const wy0 = cy + 1.2;
  const wTipX = wx0 - 7.8 * st.scale;
  const wTipY = wy0 - flap * 6.2 * st.scale;
  p.tri(wx0, wy0 - 1.5, cxCl(wTipX), cyCl(Math.min(-1, wy0 + flap * 4.5 * st.scale)), wx0, wy0 + 1.8, C[5], alpha * 0.40);
  p.tri(wx0, wy0 - 2.2, cxCl(wTipX), cyCl(Math.min(-1, wTipY)), wx0, wy0 + 2.4, WHITE, alpha);
  p.line(wx0, wy0 - 2.2, cxCl(wTipX), cyCl(Math.min(-1, wTipY)), C[0], alpha);
  p.line(cxCl(wTipX), cyCl(Math.min(-1, wTipY)), wx0, wy0 + 2.4, C[2], alpha);

  // 7. Crown Electric-Sparking Curled Ahoge (`头顶不断闪烁细碎青色电火花的呆毛`)
  const ax0 = cx - sinT * (ry * 0.96);
  const ay0 = cy - cosT * (ry * 0.96);
  const swayA = Math.sin(t * 24) * 1.8;
  const ax1 = cxCl(ax0 - 2.2 + swayA);
  const ay1 = cyCl(ay0 - 5.8 * st.scale);
  const ax2 = cxCl(ax0 + 3.4 + swayA * 1.4);
  const ay2 = cyCl(ay0 - 9.6 * st.scale);
  if (ay0 <= -1 && ay2 >= Y0 + 2) {
    p.polyline([[ax0, ay0], [ax1, ay1], [ax2, ay2]], C[0], alpha);
    p.polyline([[ax0 + 0.8, ay0], [ax1 + 0.8, ay1], [ax2 + 0.6, ay2]], Cy[4], alpha);
    p.dot(ax2, ay2, WHITE, alpha);
    safeGlow(p, ax2, ay2, 7 * st.ahogeCharged, Cy[3], 0.45 * alpha);
  }
}

// Sculpted glowing luminous feather (`一地发光羽毛` & Attack `360°发光飞羽`) — crisp pure-white/sky-cyan pixel fadeout!
function drawFeather(p, f, C, Cy) {
  const u = f.age / f.max;
  if (u > 0.78 && Math.floor(f.age * 30) % 2 === 1) return; // crisp pixel blink-out with zero muddy smear!
  const scaleK = 1 - smooth(0.55, 1.0, u) * 0.45;
  const ca = Math.cos(f.ang), sa = Math.sin(f.ang);
  const nx = -sa, ny = ca;
  const len = f.len * scaleK;
  const x0 = cxCl(f.x - ca * len * 0.5), y0 = cyCl(Math.min(1, f.y - sa * len * 0.5));
  const x1 = cxCl(f.x + ca * len * 0.5), y1 = cyCl(Math.min(1, f.y + sa * len * 0.5));
  const mx = cxCl(f.x + nx * 1.5 * scaleK), my = cyCl(Math.min(1, f.y + ny * 1.5 * scaleK));
  const mx2 = cxCl(f.x - nx * 1.3 * scaleK), my2 = cyCl(Math.min(1, f.y - ny * 1.3 * scaleK));
  p.tri(x0, y0, mx, my, x1, y1, f.cyan ? Cy[4] : C[5]);
  p.tri(x0, y0, mx2, my2, x1, y1, WHITE);
  p.line(x0, y0, x1, y1, WHITE);
  if (f.glow && u < 0.72) safeGlow(p, f.x, f.y, 5, f.cyan ? Cy[3] : C[5], 0.22 * (1 - u));
}

// Razor-sharp curved Crescent Cyan Wind-Blade + single razor tapered Air-Slice Trail (`青色风刃破空线`)
function drawCrescentWindBlade(p, wb, Cy) {
  const u = wb.age / wb.max;
  const a = 1 - smooth(0.45, 1.0, u);
  if (a <= 0.12) return;
  const ca = Math.cos(wb.ang), sa = Math.sin(wb.ang);
  const nx = -sa, ny = ca;
  const span = wb.span * (1 - u * 0.25);
  const thick = 3.4 * (1 - u * 0.45);

  const pts = 11;
  let prevLx = 0, prevLy = 0;
  for (let i = 0; i <= pts; i++) {
    const v = (i / pts) * 2 - 1;
    const bow = 5.2 * v * v;
    const lx = wb.x - ca * bow + nx * v * span;
    const ly = wb.y - sa * bow + ny * v * span;
    if (ly > 0.5) {
      prevLx = lx; prevLy = ly;
      continue;
    }
    const localW = thick * (1 - v * v);
    if (i > 0 && prevLy <= 0.5) {
      p.line(cxCl(prevLx), cyCl(prevLy), cxCl(lx), cyCl(ly), WHITE, a);
      for (let d = 1; d <= localW; d += 0.75) {
        p.line(
          cxCl(prevLx - ca * d), cyCl(Math.min(0, prevLy - sa * d)),
          cxCl(lx - ca * d), cyCl(Math.min(0, ly - sa * d)),
          d < localW * 0.55 ? Cy[4] : Cy[3],
          a * 0.90,
        );
      }
    }
    prevLx = lx;
    prevLy = ly;
  }

  // Single razor-sharp tapered Cyan Air-Slice Trail (`青色风刃破空线`)
  const streakLen = wb.streak * (0.95 + 0.35 * u);
  const tx = cxCl(wb.x - ca * streakLen), ty = cyCl(Math.min(0, wb.y - sa * streakLen));
  p.line(tx, ty, cxCl(wb.x - ca * 2), cyCl(Math.min(0, wb.y - sa * 2)), (s) => (s > 0.58 ? WHITE : Cy[4]), a * 0.95);
  safeGlow(p, wb.x, Math.min(-2, wb.y), 9, Cy[3], 0.32 * a);
}

export function create(o) {
  const C = fit(o.palette, 7);
  const Cy = fit(o.cyan, 6);
  const Ac = fit(o.accent, 4);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const ps = new Particles({
    rng: R,
    ground: floor,
    sparks: [WHITE, Cy[4], Cy[3]],
    haze: Cy[3],
  });
  const lights = new Lights();

  const feathers = [];
  const windBlades = [];
  const fluffPuffs = [];
  const windRings = [];
  const arcs = [];
  const ballTrail = [];
  let windCore = null;

  let t = 0;
  let ahogeAcc = 0;
  let shakeFeatherAcc = 0;
  let sneezeDone = false;
  let lastHopBounce = -1;
  let chargeStreakAcc = 0;
  let chargeBeatPhase = 0;
  let chargeBeats = [];
  let ballFlyZapDone = false;
  let attackImpactDone = false;
  let koCryDone = false;
  let koPoofDone = false;

  const spawnAhogeSpark = (st) => {
    const ry = 13.6 * st.scale * st.sy;
    const tx = cxCl(st.x + 2.5), ty = cyCl(st.y - ry - 7.5 * st.scale);
    const ex = cxCl(tx + R.range(-10, 10)), ey = cyCl(ty + R.range(-9, 6));
    arcs.push({
      bolt: zigzag(R, tx, ty, ex, ey, 0.35, 0.3),
      age: 0,
      max: 0.11,
      thick: 0.65,
    });
    if (R.chance(0.58)) {
      ps.spawn(P.SPARK, tx, ty, R.range(-38, 38), -R.range(18, 52), 0.22, WHITE, 1.0);
    }
  };

  return {
    update(dt) {
      t += dt;
      const st = titStateAt(t);

      // Crown ahoge static crackle!
      if (st.visible && t < T_KO) {
        const rate = t < T_QUIRK ? 10.5 : t >= T_ATK && t < T_A_IMPACT ? 26.0 : 6.0;
        ahogeAcc += dt * rate;
        while (ahogeAcc >= 1) {
          ahogeAcc -= 1;
          spawnAhogeSpark(st);
        }
      }

      // Stage 2A: Swirling wind streaks sucked into beak
      if (t >= T_QUIRK && t < T_Q_INHALE && R.chance(26 * dt)) {
        const a = R.range(-0.9, 0.9), d = R.range(24, 44);
        ps.spawn(P.STREAK, st.x + 12 + Math.cos(a) * d, st.y + Math.sin(a) * d, -Math.cos(a) * 118, -Math.sin(a) * 118, 0.20, Cy[4], 1.0);
      }

      // Stage 2C: Shiver shakes off luminous glowing feathers blanketing ground ("抖落一地发光羽毛")!
      if (t >= T_Q_SHIVER && t < T_Q_SNEEZE) {
        shakeFeatherAcc += dt * 52;
        while (shakeFeatherAcc >= 1) {
          shakeFeatherAcc -= 1;
          feathers.push({
            x: cxCl(st.x + R.range(-20, 20)),
            y: cyCl(st.y + R.range(-18, 14)),
            vx: R.range(-72, 72),
            vy: -R.range(22, 68),
            ang: R.range(0, TAU),
            va: R.range(-8, 8),
            len: R.range(5.5, 9.0),
            glow: true,
            cyan: R.chance(0.45),
            rested: false,
            age: 0,
            max: 2.30,
          });
        }
      }

      // Stage 2D: Lightning sneeze forward bolt ("ACHOO!")
      if (!sneezeDone && t >= T_Q_SNEEZE + 0.11) {
        sneezeDone = true;
        lights.add(X_IDLE + 22, -30, 44, Cy[3], 0.95, 0.28);
        const sx = X_IDLE + 14, sy = -30;
        const sb = zigzag(R, sx, sy, X_IDLE + 78, -22, 0.30, 0.60);
        arcs.push({ bolt: sb, age: 0, max: 0.25, thick: 1.45 });
        for (let i = 0; i < 24; i++) {
          ps.spawn(P.SPARK, sx, sy, R.range(60, 175), R.range(-55, 45), 0.30, R.pick([WHITE, Cy[4], Cy[3]]), 1.25);
        }
      }

      // Stage 3: Move belly-flop wind rings & crisp white bounce puff!
      if (t >= T_MOVE && t < T_M_END) {
        const su = seg(t, T_MOVE, T_M_END) * N_HOPS;
        const idx = Math.min(N_HOPS - 1, Math.floor(su));
        const f = su - idx;
        if (f >= 0.50 && idx > lastHopBounce) {
          lastHopBounce = idx;
          windRings.push({ x: st.x, y: 0, rMax: 34, age: 0, max: 0.36, sy: 0.24 });
          lights.add(st.x, -4, 28, Cy[3], 0.72, 0.22);
          for (let k = 0; k < 10; k++) {
            const s = R.sign();
            ps.spawn(P.MOTE, st.x + s * R.range(4, 14), -2, s * R.range(36, 78), -R.range(8, 26), 0.26, Cy[4], 1.1);
          }
        }
      }

      // Stage 4A: Supercharging Lightning Ball in front of beak (`charge-up.js` inward spirals + beats + arcs!)
      const lb = lightningBallAt(t);
      if (lb && lb.phase === "charge") {
        const k = lb.u;
        const e = k * k;
        chargeStreakAcc += (48 + 190 * e) * dt;
        while (chargeStreakAcc >= 1) {
          chargeStreakAcc -= 1;
          const a = R.range(0, TAU), d = R.range(24, 58) * (1 - 0.3 * k), life = 0.18, sp = (d / life) * 0.92;
          ps.spawn(
            P.MOTE,
            lb.x + Math.cos(a) * d,
            cyCl(Math.min(-3, lb.y + Math.sin(a) * d)),
            -Math.cos(a) * sp - Math.sin(a) * sp * 0.35,
            -Math.sin(a) * sp + Math.cos(a) * sp * 0.35,
            life,
            R.pick([WHITE, Cy[4], Cy[3]]),
            1.0,
          );
        }
        if (k > 0.2 && R.chance((4 + 14 * e) * dt)) {
          const a = R.range(0, TAU), d = R.range(20, 38);
          arcs.push({
            bolt: zigzag(R, cxCl(lb.x + Math.cos(a) * d), cyCl(Math.min(-3, lb.y + Math.sin(a) * d)), lb.x, lb.y, 0.35, 0.4),
            age: 0,
            max: 0.08,
            thick: 0.95,
          });
        }
        chargeBeatPhase += (1.8 + 9 * e) * dt;
        if (chargeBeatPhase >= 1) {
          chargeBeatPhase -= 1;
          chargeBeats.push(t);
        }
      }
      chargeBeats = chargeBeats.filter((b) => t - b < 0.22);

      // Stage 4B: Giant Lightning Ball launches & blazes across sky trailing plasma orbs + floor arc zap!
      if (lb && lb.phase === "fly") {
        ballTrail.push({ x: lb.x, y: lb.y, r: lb.r * 0.72, t });
        if (ballTrail.length > 18) ballTrail.shift();
        if (R.chance(55 * dt)) {
          ps.spawn(P.SPARK, lb.x + R.range(-4, 4), lb.y + R.range(-4, 4), -R.range(40, 120), R.range(-40, 40), 0.24, R.pick([WHITE, Cy[4], Cy[3]]), 1.15);
        }
        // Mid-flight floor grounding lightning strike (`ball-lightning.js` zap!)
        if (!ballFlyZapDone && lb.u > 0.48) {
          ballFlyZapDone = true;
          arcs.push({
            bolt: zigzag(R, lb.x, lb.y + lb.r * 0.6, lb.x + 6, 0, 0.28, 0.45),
            age: 0,
            max: 0.14,
            thick: 1.25,
          });
          lights.add(lb.x, -4, 34, Cy[3], 0.85, 0.20);
        }
      } else if (t > T_A_IMPACT + 0.22 && ballTrail.length) {
        ballTrail.shift();
      }

      // Stage 4C: Giant Lightning Ball Detonation (`plasma-explosion.js` + `thunderclap.js` + 360° Wind-Blades & Feathers!)
      if (!attackImpactDone && t >= T_A_IMPACT) {
        attackImpactDone = true;
        lights.add(X_HIT, -24, 72, Cy[3], 0.96, 0.56);
        lights.add(X_HIT, -18, 42, WHITE, 0.98, 0.20);

        // Dual tilted ground & blast shockwave rings
        windRings.push({ x: X_HIT, y: 0, rMax: 84, age: 0, max: 0.50, sy: 0.20, intense: true });
        windRings.push({ x: X_HIT, y: -18, rMax: 58, age: 0, max: 0.42, sy: 0.28, intense: true });

        // 9 crisp non-overlapping Crescent Cyan Wind-Blades with clean single tapered Air-Slice Streaks!
        for (let i = 0; i < 9; i++) {
          const ang = -Math.PI * (0.04 + (i / 8) * 0.92);
          const fastWave = i % 2 === 0;
          const sp = fastWave ? R.range(245, 310) : R.range(165, 215);
          windBlades.push({
            x: X_HIT + Math.cos(ang) * (fastWave ? 16 : 8),
            y: -16 + Math.sin(ang) * (fastWave ? 12 : 6),
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp * 0.90 - (fastWave ? 8 : 16),
            ang,
            span: fastWave ? R.range(8.8, 11.2) : R.range(7.0, 9.0),
            streak: fastWave ? R.range(30, 44) : R.range(20, 28),
            age: 0,
            max: fastWave ? R.range(0.36, 0.48) : R.range(0.44, 0.56),
          });
        }

        // 28 luminous sky-cyan & snow-white flying feathers!
        for (let i = 0; i < 28; i++) {
          const ang = -Math.PI * R.range(0.06, 0.94);
          const sp = R.range(76, 188);
          feathers.push({
            x: X_HIT + R.range(-6, 6),
            y: -14 + R.range(-8, 4),
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp - R.range(10, 40),
            ang: R.range(0, TAU),
            va: R.range(-12, 12),
            len: R.range(5.5, 9.0),
            glow: true,
            cyan: i % 2 === 0,
            rested: false,
            age: 0,
            max: R.range(0.75, 1.15),
          });
        }

        // 6 forked radial lightning bolts snapping across sky & into floor (`thunderclap` / `plasma-explosion`)!
        for (let b = 0; b < 6; b++) {
          const a = -Math.PI * (0.08 + (b / 5) * 0.84);
          const l = R.range(48, 86);
          arcs.push({
            bolt: zigzag(R, X_HIT, -16, cxCl(X_HIT + Math.cos(a) * l), cyCl(Math.min(0, -16 + Math.sin(a) * l)), 0.28, 0.52),
            age: 0,
            max: 0.28,
            thick: 1.35,
          });
        }
        for (let i = 0; i < 42; i++) {
          const ang = -Math.PI * R.range(0.04, 0.96);
          const sp = R.range(85, 250);
          ps.spawn(P.SPARK, X_HIT, -16, Math.cos(ang) * sp, Math.sin(ang) * sp, R.range(0.22, 0.48), R.pick([WHITE, Cy[4], Cy[3]]), 1.1);
        }
      }

      if (!koCryDone && t >= T_KO) {
        koCryDone = true;
        lights.add(st.x, st.y, 40, WHITE, 0.80, 0.25);
      }

      // Stage 5B & 5C: "POOF!" burst into crisp snowy white down-tufts + pure cyan Wind Core (ZERO muddy alpha grey!)
      if (!koPoofDone && t >= T_KO_POOF) {
        koPoofDone = true;
        const cx = X_ATK, cy = -28;
        lights.add(cx, cy, 48, Cy[3], 0.94, 0.36);
        lights.add(cx, cy, 28, WHITE, 0.96, 0.14);
        for (let i = 0; i < 54; i++) {
          const a = R.range(0, TAU), sp = R.range(36, 128);
          fluffPuffs.push({
            x: cx + R.range(-8, 8),
            y: cy + R.range(-8, 8),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - R.range(10, 32),
            r: R.range(2.2, 3.8),
            ang: R.range(0, TAU),
            va: R.range(-6, 6),
            ph: R.range(0, TAU),
            age: 0,
            max: R.range(0.58, 0.98),
          });
        }
        windCore = {
          x: cx,
          y: cy,
          vx: 16,
          vy: -42,
          spin: 0,
          age: 0,
          max: T_END - T_KO_POOF - 0.18, // finishes cleanly by ~11.82s leaving zero stray dot!
        };
      }

      for (let i = feathers.length - 1; i >= 0; i--) {
        const f = feathers[i];
        f.age += dt;
        if (!f.rested) {
          f.vy += 95 * dt;
          f.vx *= Math.max(0, 1 - 1.8 * dt);
          f.x = cxCl(f.x + (f.vx + Math.sin(t * 7 + i) * 14) * dt);
          f.y += f.vy * dt;
          f.ang += f.va * dt;
          if (f.y >= 0.5) {
            f.y = R.range(-0.5, 1.5);
            f.rested = true;
            f.ang = Math.sin(i) * 0.25;
          }
        }
        if (f.age >= f.max || t >= T_END - 0.12) feathers.splice(i, 1);
      }

      for (let i = windBlades.length - 1; i >= 0; i--) {
        const wb = windBlades[i];
        wb.age += dt;
        wb.x = cxCl(wb.x + wb.vx * dt);
        wb.y = cyCl(Math.min(0, wb.y + wb.vy * dt));
        if (wb.age >= wb.max || t >= T_END - 0.12) windBlades.splice(i, 1);
      }

      for (let i = windRings.length - 1; i >= 0; i--) {
        windRings[i].age += dt;
        if (windRings[i].age >= windRings[i].max) windRings.splice(i, 1);
      }

      for (let i = arcs.length - 1; i >= 0; i--) {
        arcs[i].age += dt;
        if (arcs[i].age >= arcs[i].max) arcs.splice(i, 1);
      }

      for (let i = fluffPuffs.length - 1; i >= 0; i--) {
        const fp = fluffPuffs[i];
        fp.age += dt;
        fp.vx = fp.vx * Math.max(0, 1 - 2.6 * dt) + Math.sin(t * 6 + fp.ph) * 26 * dt;
        fp.vy = fp.vy * Math.max(0, 1 - 2.2 * dt) + 20 * dt;
        fp.ang += fp.va * dt;
        fp.x = cxCl(fp.x + fp.vx * dt);
        fp.y = cyCl(Math.min(-0.5, fp.y + fp.vy * dt));
        if (fp.age >= fp.max || t >= T_END - 0.14) fluffPuffs.splice(i, 1);
      }

      if (windCore) {
        windCore.age += dt;
        windCore.spin += dt * 15.0;
        windCore.vy += 280 * dt;
        windCore.x = cxCl(windCore.x + windCore.vx * dt);
        windCore.y += windCore.vy * dt;
        if (windCore.y >= -4.2) {
          windCore.y = -4.2;
          windCore.vy = -windCore.vy * 0.44;
          windCore.vx *= 0.65;
        }
        if (windCore.age >= windCore.max) windCore = null;
      }

      ps.update(dt);
      if (t >= T_END - 0.12) {
        ps.list.length = 0;
        lights.list.length = 0;
        feathers.length = 0;
        windBlades.length = 0;
        windRings.length = 0;
        fluffPuffs.length = 0;
        arcs.length = 0;
        ballTrail.length = 0;
        windCore = null;
      }
      cullParticles(ps, X0, Y0, X1, Y1);
      lights.update(dt);
    },

    drawBack(p) {
      if (t >= T_END - 0.08) return;
      const st = titStateAt(t);

      if (st.visible) {
        const lift = Math.max(0, -st.y - 14);
        const rx = Math.round(13 * st.scale * st.sx * clamp(1 - lift * 0.008, 0.45, 1.15));
        shadow(p, st.x, 1, rx, Math.max(2, Math.round(rx * 0.20)), C[0], 0.36);
      }

      const lb = lightningBallAt(t);
      if (lb) {
        safeGlow(p, lb.x, -2, 34, Cy[3], 0.36);
      }

      for (const wr of windRings) {
        const u = wr.age / wr.max;
        const rx = 6 + wr.rMax * ease.outCubic(u);
        band(p, wr.x, wr.y, rx, wr.sy, (wr.intense ? 5.2 : 3.4) * (1 - u * 0.65), (1 - u) * 0.92, [Cy[2], Cy[3], Cy[4], WHITE], (a) => Math.sin(a) < 0, u < 0.16);
      }

      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 0.08) return;
      const st = titStateAt(t);
      const frameIdx = Math.floor(t * 30 + 1e-4);

      // Move & Attack near halves of cyan floor wind rings + bouncy side wind-wisps!
      for (const wr of windRings) {
        const u = wr.age / wr.max;
        const rx = 6 + wr.rMax * ease.outCubic(u);
        band(p, wr.x, wr.y, rx, wr.sy, (wr.intense ? 5.2 : 3.4) * (1 - u * 0.65), (1 - u) * 0.96, [Cy[2], Cy[3], Cy[4], WHITE], (a) => Math.sin(a) >= 0, u < 0.16);
        if (!wr.intense && u < 0.58) {
          for (const s of [-1, 1]) {
            p.arc(wr.x + s * rx * 0.72, -3, 6.5, 1.6, s > 0 ? -1.4 : Math.PI - 0.4, s > 0 ? 0.3 : Math.PI + 1.4, WHITE, (1 - u / 0.58) * 0.85);
          }
        }
      }

      drawPlumpTit(p, st, t, C, Cy, Ac, 1.0);

      // Attack Stage 4A: Inward-collapsing pulse rings around charging Lightning Ball!
      const lb = lightningBallAt(t);
      if (lb && lb.phase === "charge") {
        for (const b of chargeBeats) {
          const q = (t - b) / 0.22;
          p.ring(lb.x, lb.y, 4 + 24 * (1 - ease.inQuad(q)), 1.1, q > 0.55 ? WHITE : Cy[3], 0.45 + 0.55 * q);
        }
      }

      // Attack Stage 4B: Blazing plasma wake spheres trailing behind flying Lightning Ball (`ball-lightning.js` style)!
      for (let i = 0; i < ballTrail.length; i++) {
        const bt = ballTrail[i];
        const ageT = t - bt.t;
        if (ageT > 0.30) continue;
        const u = i / Math.max(1, ballTrail.length);
        const fade = clamp(1 - ageT / 0.30) * u;
        const rr = bt.r * u * 0.85;
        if (rr < 0.8) continue;
        p.circle(bt.x, bt.y, rr + 1.0, Cy[2], fade);
        p.circle(bt.x, bt.y, rr, u > 0.6 ? WHITE : Cy[4], fade);
        safeGlow(p, bt.x, bt.y, rr * 1.8 + 4, Cy[3], 0.30 * fade);
      }

      // Render Giant Crackling Lightning Ball itself (`charging -> flight`)!
      if (lb) {
        drawLightningBall(p, lb.x, lb.y, lb.r, t, Cy, o.seed, frameIdx);
      }

      // Attack Stage 4C: Plasma Storm Ball Explosion Dome (`explosions/plasma-explosion.js`) + 360° Wind-Blades & Feathers!
      if (t >= T_A_IMPACT && t < T_A_IMPACT + 0.46) {
        const q = t - T_A_IMPACT;
        const u = q / 0.46;
        const shellR = 6 + 34 * ease.outCubic(u);
        const hollow = smooth(0.30, 0.96, u);
        const boil = Math.floor(t * 22);
        const ir = Math.ceil(shellR + 3);
        const rimDissolve = u > 0.68 ? (u - 0.68) / 0.32 : 0;
        p.shade(X_HIT - ir, -16 - ir, X_HIT + ir, Math.min(0, -16 + ir), (px, py) => {
          const dx = px - X_HIT, dy = py + 16;
          const d = Math.hypot(dx, dy);
          const ang = Math.atan2(dy, dx);
          const edge = shellR * (1 + 0.1 * noise(ang * 3 + boil * 0.7, 3));
          if (d > edge) return;
          const v = d / edge;
          if (v < hollow * 0.92) return;
          if (rimDissolve > 0 && ((px * 7 + py * 13 + frameIdx) & 7) / 7 < rimDissolve) return;
          const n = noise(ang * 4 + d * 0.25 + boil * 0.5, 5);
          const w = v + n * 0.14;
          const fil = Math.abs(Math.sin(ang * 5 + d * 0.32 - t * 14 + n * 2.5)) < 0.1;
          let col;
          if (v > 0.90) col = Cy[3];
          else if (fil && v > 0.30) col = u < 0.5 ? WHITE : Cy[4];
          else col = w < 0.34 - u * 0.25 ? WHITE : w < 0.60 ? Cy[4] : Cy[3];
          p.px(px, py, col);
        });
        if (q < 0.26) {
          const fk = 1 - q / 0.26;
          flare(p, X_HIT, -16, 56 * fk, fk, [Cy[2], Cy[3], Cy[4], WHITE]);
        }
        // Electric storm shell crackles (`plasma-explosion`)
        if (u < 0.65) {
          const rd = rng(o.seed, 91, frameIdx);
          for (let i = 0; i < 3; i++) {
            const a = rd.range(-Math.PI, 0), b = a + rd.range(0.3, 0.65);
            const sx0 = cxCl(X_HIT + Math.cos(a) * shellR), sy0 = cyCl(Math.min(0, -16 + Math.sin(a) * shellR));
            const sx1 = cxCl(X_HIT + Math.cos(b) * shellR), sy1 = cyCl(Math.min(0, -16 + Math.sin(b) * shellR));
            crackle(p, zigzag(rd, sx0, sy0, sx1, sy1, 0.38, 0.3), (1 - u / 0.65) * 0.75, [Cy[0], Cy[1], Cy[2], Cy[3], Cy[4], Cy[4], WHITE, WHITE], 0.32);
          }
        }
      }

      // KO wide-eyed cry soundwave rings
      if (t >= T_KO && t < T_KO_POOF) {
        const u = seg(t, T_KO, T_KO_POOF);
        for (let k = 0; k < 2; k++) {
          const ru = ((u * 2.2 + k * 0.5) % 1);
          p.ring(st.x + 12, st.y - 6, 8 + 26 * ru, 1.4, WHITE, (1 - ru) * 0.88);
        }
      }

      // Sculpted luminous feathers (Quirk floor carpet & Attack 360° storm!)
      for (const f of feathers) {
        drawFeather(p, f, C, Cy);
      }

      // Attack 360° razor curved Crescent Wind-Blades + tapered Air-Slice Lines (`青色风刃破空线`)!
      for (const wb of windBlades) {
        drawCrescentWindBlade(p, wb, Cy);
      }

      // Electric arcs (Ahoge sparks, Lightning sneeze, Charge arcs, Ball-fly zap, Explosion bolts)
      for (const sa of arcs) {
        const k = 1 - sa.age / sa.max;
        crackle(p, sa.bolt, k * sa.thick, [Cy[0], Cy[1], Cy[2], Cy[3], Cy[4], Cy[5], WHITE, WHITE], 0.40, k);
      }

      // KO drifting PURE white/pale-cyan feather-down tufts (crisp scale-down + blink-out, ZERO murky semi-alpha smudges!)
      for (const fp of fluffPuffs) {
        const u = fp.age / fp.max;
        if (u > 0.76 && (Math.floor(fp.age * 30) + Math.round(fp.ph * 10)) % 2 === 1) continue;
        const shrink = 1 - smooth(0.50, 1.0, u) * 0.65;
        const ca = Math.cos(fp.ang), sa = Math.sin(fp.ang);
        const r = fp.r * shrink;
        if (r < 0.7) continue;
        p.circle(fp.x, fp.y, r * 0.55, WHITE);
        p.line(cxCl(fp.x - ca * r), cyCl(Math.min(0, fp.y - sa * r)), cxCl(fp.x + ca * r), cyCl(Math.min(0, fp.y + sa * r)), WHITE);
        p.line(cxCl(fp.x + sa * r * 0.7), cyCl(Math.min(0, fp.y - ca * r * 0.7)), cxCl(fp.x - sa * r * 0.7), cyCl(Math.min(0, fp.y + ca * r * 0.7)), C[5]);
      }

      // KO Spinning Pure-Cyan Wind-Elemental Core Orb (unwinds cleanly into pure crisp cyan motes — ZERO off-tint residue!)
      if (windCore) {
        const u = windCore.age / windCore.max;
        const coreR = 5.4 * (1 - smooth(0.62, 1.0, u) * 0.85);
        if (coreR >= 0.8) {
          const glowK = 1 - smooth(0.60, 1.0, u);
          safeGlow(p, windCore.x, windCore.y, 16 * glowK, Cy[3], 0.48 * glowK);
          p.circle(windCore.x, windCore.y, coreR, Cy[3]);
          p.circle(windCore.x, windCore.y, coreR * 0.65, Cy[4]);
          p.circle(windCore.x - 0.6, windCore.y - 0.6, coreR * 0.34, WHITE);
          for (let k = 0; k < 2; k++) {
            const a = windCore.spin + k * Math.PI;
            const rOrb = coreR + 3.2 + u * 8.0;
            if (u < 0.86) {
              p.arc(windCore.x, windCore.y, Math.min(rOrb, 15), 1.4, a, a + 1.65, (v) => (v > 0.5 ? WHITE : Cy[4]));
            }
          }
        }
        if (u > 0.48 && u < 0.94) {
          const bu = (u - 0.48) / 0.46;
          for (let s = 0; s < 3; s++) {
            const by = windCore.y - 2 - s * 3.5 - bu * 15;
            const bx = windCore.x + Math.sin(bu * 10 + s * 2) * 8 + bu * 15;
            const lenB = Math.max(1.5, 7 * (1 - bu));
            p.line(cxCl(bx - lenB), cyCl(Math.min(0, by)), cxCl(bx + lenB), cyCl(Math.min(0, by - 1.5)), s === 1 ? WHITE : Cy[4]);
          }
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
    const r = (q.size || 2) * 1.8 + 4;
    if (q.x - r < x0 || q.x + r > x1 || q.y - r < y0 || q.y + r > y1) {
      L.splice(i, 1);
    }
  }
}
