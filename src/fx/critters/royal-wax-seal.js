// Royal wax seal critter (`critters/royal-wax-seal` — 皇家火漆印章小怪物):
// 1. Idle (0.00..2.15s): A gleaming 3-pronged gilded crown handle perched atop a LIVING, CHURNING pool of molten ruby-gold sealing wax — undulating lava skirt, rolling gold convection currents, oozing flank lobes, swelling & popping blisters, and an expressive smug aristocratic grin.
// 2. Eco Quirk (2.15..5.20s): Slams down splattering a pulsing molten crooked stain, leans forward glaring disdainfully at the flaw, then stretches a glossy ruby wax tongue to slurp it cleanly back into its belly.
// 3. Move (5.20..7.80s): Buoyant "Stamp-Hop" royal march: squashes into a splashing lava puddle stamping glowing golden crown crests into y = 0, then arcs forward trailing molten lava droplets.
// 4. Attack (7.80..10.35s): Bottom wax boils incandescently and swells into a blazing meteor-hammer slam, tearing white-gold shockwave air-slice lines, 360° molten splashes with hot lava-burst explosions on landing, a churning magma crater, and instant ruby-gold crystal spikes.
// 5. KO (10.35..12.00s): Boiling magma and spikes freeze solid into brittle matte stone; the ornate black-gold crown handle topples onto the chilled lump, smashing it into flying stone debris that sublimates into rising golden smoke & gold dust by 12.00s.
// Builds on ./slime.js, ./lava-slug.js, ./quicksand-mimic.js, ../impacts/ground-slam.js,
// ../fire/crimson-eruption.js, and ../ice/ice-spikes.js (adapted from Sprite Fusion's open-source VFX, MIT License, Copyright (c) 2026 Hugo Duprez).
import {
  Particles,
  Bits,
  Lights,
  P,
  B,
  Rng,
  fit,
  band,
  crystal,
  flare,
  sparkle,
  clamp,
  smooth,
  seg,
  ease,
  lerp,
  mix,
  rand,
  tileFbm,
  TAU,
  WHITE,
} from "../../core/index.js";
import { shadow, spring } from "./_lib.js";
import { frontCrescent } from "../impacts/_lib.js";

export const meta = {
  name: "Royal wax seal",
  desc: "A gilded crown stamp on churning molten ruby lava wax licks up a crooked seal, stamp-hops gold crests, meteor-slams crystal spikes, then shatters to gold dust.",
  tags: ["critter", "monster", "wax", "seal", "royal", "gold", "slime", "lava", "one-shot"],
  size: [336, 196],
  origin: [152, 150],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 8-step Bright Luminous Ruby-Coral & Molten Peach-Gold Sealing Wax ramp (vivid jewel magma!)
    palette: ["#540b18", "#9e142c", "#e02440", "#ff4a5c", "#ff846e", "#ffc470", "#fff0aa", "#ffffff"],
    // 6-step Brightened Charcoal-Violet Lacquer & Radiant Imperial Sun-Gold Crown Handle ramp
    obsidian: ["#1c172b", "#393052", "#5f5285", "#e09a24", "#ffde5c", "#ffffff"],
    // 5-step Cooled Brittle Matte Slate-Stone Wax ramp for KO
    ash: ["#26212c", "#423b4c", "#645a72", "#887e98", "#b2a8c2"],
    seed: 29,
  },
};

const T_QUIRK = 2.15;
const T_Q_SLAM = 2.48;
const T_Q_LOOK = 2.86;
const T_Q_TONGUE = 3.60;
const T_Q_SLURP = 4.26;
const T_MOVE = 5.20;
const T_ATK = 7.80;
const T_LEAP = 8.58;
const T_SLAM = 8.95;
const T_KO = 10.35;
const T_SMASH = 10.94;
const T_DISSOLVE = 11.16;
const T_END = meta.duration;

const X_IDLE = -68;
const X_CROOKED = -22;
const X_ATK = 20;

const N_HOPS = 3;

// 12 crystalline ruby-gold spikes arranged in an elliptical 3D ring centered around X_ATK
const SPIKE_RING = Array.from({ length: 12 }, (_, i) => {
  const ang = (i / 12) * TAU + 0.14;
  return {
    ang,
    x: X_ATK + Math.cos(ang) * 76,
    y: Math.sin(ang) * 14,
    back: Math.sin(ang) < 0,
  };
});

function cooledRamp(Wx, Ash, coolK) {
  if (coolK <= 0.01) return Wx;
  return Wx.map((col, idx) => mix(col, Ash[Math.min(Ash.length - 1, Math.floor(idx * 0.65))], coolK));
}

function sealStateAt(t) {
  let x = X_IDLE;
  let by = 0;
  let W = 42.0;
  let H = 20.0;
  let lean = 0;
  let handleTilt = 0;
  let swell = 1.0;
  let rageHeat = 0.0;
  let coolK = 0.0;
  let shattered = false;
  let tongueOut = 0.0;
  let crookedScale = 0.0;
  let eyeMood = "smug";
  let lookDir = [0, 0];
  let blink = 0;
  let meteorMix = 0;
  let puddleSlosh = 1.0;

  if (t < T_QUIRK) {
    // Stage 1: 【待机 Idle】 — energetic buoyant liquid-lava slosh, jelly squash/stretch, & proud crown bob!
    const u = t / T_QUIRK;
    const breath = Math.sin(u * TAU * 3.0);
    const slosh = Math.sin(u * TAU * 2.0);
    W = 42.0 + breath * 3.8;
    H = 20.0 - breath * 2.6;
    lean = slosh * 2.8;
    handleTilt = -slosh * 0.045;
    puddleSlosh = 1.0 + 0.16 * breath;
    const gIdx = Math.floor(t * 1.7) % 3;
    lookDir = gIdx === 0 ? [1.2, -0.3] : gIdx === 1 ? [-1.2, 0.2] : [0, -0.7];
    if (t > 1.12 && t < 1.28) blink = Math.sin(seg(t, 1.12, 1.28) * Math.PI);
    eyeMood = "smug";
  } else if (t < T_MOVE) {
    // Stage 2: 【奇妙小动作 Eco Quirk】 — slam in place -> pulsing crooked stain -> disdainful glare -> tongue slurp
    if (t < T_Q_SLAM) {
      const u = seg(t, T_QUIRK, T_Q_SLAM);
      if (u < 0.52) {
        const up = u / 0.52;
        by = -18 * Math.sin(up * Math.PI * 0.85);
        W = lerp(42.0, 35.0, up);
        H = lerp(20.0, 24.5, up);
        handleTilt = 0.12 * up;
      } else {
        const dn = (u - 0.52) / 0.48;
        by = lerp(-9, 0, ease.inQuad(dn));
        W = lerp(35.0, 52.0, ease.inQuad(dn));
        H = lerp(24.5, 13.0, ease.inQuad(dn));
        lean = 4.0 * dn;
        handleTilt = 0.18 * dn;
        puddleSlosh = 1.0 + 0.65 * dn;
      }
      eyeMood = "smug";
    } else if (t < T_Q_LOOK) {
      const u = seg(t, T_Q_SLAM, T_Q_LOOK);
      W = lerp(52.0, 41.0, ease.outBack(u, 1.3));
      H = lerp(13.0, 21.5, ease.outBack(u, 1.3));
      by = -6 * Math.sin(u * Math.PI);
      lean = lerp(4.0, 0, u);
      handleTilt = lerp(0.18, 0.03, u);
      crookedScale = smooth(0.12, 0.45, u);
      puddleSlosh = lerp(1.5, 1.0, u);
    } else if (t < T_Q_TONGUE) {
      const u = seg(t, T_Q_LOOK, T_Q_TONGUE);
      const tilt = smooth(0, 0.24, u);
      crookedScale = 1.0;
      lean = 9.5 * tilt + Math.sin(u * TAU * 2.5) * 1.1;
      handleTilt = 0.32 * tilt + Math.sin(u * TAU * 2.5) * 0.04;
      W = 42.0 + Math.sin(u * TAU * 3.0) * 1.4;
      H = 19.5 - Math.sin(u * TAU * 3.0) * 0.9;
      eyeMood = "disdain";
      lookDir = [2.2, 1.4];
    } else if (t < T_Q_SLURP) {
      const u = seg(t, T_Q_TONGUE, T_Q_SLURP);
      lean = lerp(9.5, 7.5, u);
      handleTilt = 0.26;
      tongueOut = ease.outBack(smooth(0.10, 0.85, u), 1.15);
      crookedScale = 1.0;
      eyeMood = "disdain";
      lookDir = [2.2, 1.3];
    } else {
      const u = seg(t, T_Q_SLURP, T_MOVE);
      tongueOut = Math.max(0, 1 - ease.inCubic(smooth(0.05, 0.72, u)));
      crookedScale = 1 - smooth(0.12, 0.65, u);
      lean = lerp(7.5, 0, smooth(0.55, 1.0, u));
      handleTilt = lerp(0.26, 0, smooth(0.55, 1.0, u));
      const gulp = Math.sin(smooth(0.55, 0.88, u) * Math.PI);
      W = 42.0 + gulp * 5.5;
      H = 20.0 - gulp * 2.4 + smooth(0.6, 0.9, u) * 1.2;
      eyeMood = u > 0.74 ? "smug" : "disdain";
    }
  } else if (t < T_ATK) {
    // Stage 3: 【移动 Move — 皇家盖印跃步 (Royal Stamp-Hop Gait)】
    const u = seg(t, T_MOVE, T_ATK);
    const su = u * N_HOPS;
    const idx = Math.min(N_HOPS - 1, Math.floor(su));
    const f = su - idx;
    const xStart = lerp(X_IDLE, X_ATK - 4, idx / N_HOPS);
    const xEnd = lerp(X_IDLE, X_ATK - 4, (idx + 1) / N_HOPS);

    if (f < 0.24) {
      const cu = f / 0.24;
      x = xStart;
      W = lerp(42.0, 50.0, ease.inOutSine(cu));
      H = lerp(20.0, 14.2, ease.inOutSine(cu));
      lean = -2.2 * cu;
      handleTilt = -0.08 * cu;
      puddleSlosh = 1.0 + 0.55 * cu;
    } else if (f < 0.74) {
      const lu = (f - 0.24) / 0.50;
      x = lerp(xStart, xEnd, ease.inOutQuad(lu));
      by = -30.0 * 4 * lu * (1 - lu);
      const stretch = Math.sin(lu * Math.PI);
      W = lerp(34.0, 40.0, 1 - stretch * 0.45);
      H = lerp(26.5, 20.0, 1 - stretch * 0.45);
      lean = lerp(3.0, 5.5, stretch);
      handleTilt = lerp(0.18, -0.14, lu);
      puddleSlosh = 0.0;
    } else {
      const au = (f - 0.74) / 0.26;
      x = xEnd;
      const bounce = au < 0.22 ? -0.44 : -0.44 * spring(au - 0.22, 2.2, 4.4);
      W = 42.0 * (1 - bounce * 0.65);
      H = 20.0 * (1 + bounce * 0.55);
      lean = 3.0 * Math.exp(-au * 4);
      handleTilt = 0.14 * Math.exp(-au * 4);
      puddleSlosh = 1.0 + 0.90 * Math.exp(-au * 4);
    }
    eyeMood = f >= 0.24 && f < 0.74 ? "happy" : "smug";
  } else if (t < T_KO) {
    // Stage 4: 【攻击 Attack】 — churning boil swell -> meteor hammer drop -> boiling crater & crystal spikes
    x = X_ATK - 4;
    if (t < T_LEAP) {
      const u = seg(t, T_ATK, T_LEAP);
      const boil = smooth(0.06, 1.0, u);
      swell = 1.0 + 1.15 * ease.inOutCubic(boil);
      rageHeat = boil;
      W = 42.0 * swell + Math.sin(t * 48) * 3.2 * boil;
      H = 20.0 * (1.0 + 0.90 * boil) + Math.cos(t * 42) * 2.5 * boil;
      by = -10 * smooth(0.72, 1.0, u);
      lean = Math.sin(t * 36) * 2.8 * boil;
      puddleSlosh = 1.0 + 0.8 * boil;
      eyeMood = "fury";
    } else if (t < T_SLAM) {
      const u = seg(t, T_LEAP, T_SLAM);
      x = lerp(X_ATK - 4, X_ATK, u);
      swell = 2.15;
      rageHeat = 1.0;
      meteorMix = smooth(0.15, 0.95, u);
      puddleSlosh = 0.0;
      if (u < 0.56) {
        const up = ease.outCubic(u / 0.56);
        by = lerp(-10, -74, up);
        W = lerp(88.0, 70.0, up);
        H = lerp(38.0, 46.0, up);
        handleTilt = lerp(0, -0.16, up);
      } else {
        const dn = ease.inQuart((u - 0.56) / 0.44);
        by = lerp(-74, 0, dn);
        W = lerp(70.0, 80.0, dn);
        H = lerp(46.0, 34.0, dn);
        handleTilt = lerp(-0.16, 0.04, dn);
      }
      eyeMood = "fury";
    } else {
      const age = t - T_SLAM;
      x = X_ATK;
      const settle = clamp(age / 0.85);
      swell = lerp(2.1, 1.0, ease.outCubic(settle));
      rageHeat = Math.max(0.25, 1 - age * 0.72);
      const squish = age < 0.09 ? -0.44 : -0.44 * spring(age - 0.09, 2.0, 4.2);
      W = Math.max(41.0, 56.0 * swell * (1 - squish * 0.42));
      H = Math.max(19.5, 22.0 * (1 + squish * 0.42));
      lean = Math.sin(age * 16) * 3.0 * Math.exp(-age * 3.5);
      puddleSlosh = 1.0 + 0.85 * Math.exp(-age * 2.5);
      eyeMood = age < 0.55 ? "fury" : "smug";
    }
  } else {
    // Stage 5: 【倒地 KO】 — fluid magma freezes solid -> handle topples smashing stone -> golden dust
    x = X_ATK;
    if (t < T_SMASH) {
      const u = seg(t, T_KO, T_SMASH);
      coolK = smooth(0.04, 0.58, u);
      W = lerp(42.0, 36.0, coolK);
      H = lerp(20.0, 19.5, coolK);
      const topple = ease.inQuart(smooth(0.42, 1.0, u));
      handleTilt = topple * 1.50;
      lean = topple * 4.5;
      puddleSlosh = 1 - coolK;
      eyeMood = "dead";
    } else {
      coolK = 1.0;
      shattered = true;
      handleTilt = 1.56;
      puddleSlosh = 0;
      eyeMood = "dead";
    }
  }

  return {
    x, by, W, H, lean, handleTilt, swell,
    rageHeat, coolK, shattered, tongueOut, crookedScale,
    eyeMood, lookDir, blink, meteorMix, puddleSlosh,
  };
}

// Living, sloshing, viscous molten dome-over-lava-skirt profile!
// Traveling magma waves ripple along the shoulders and ooze gently out along the melting basal skirt while warm; freezes stiff in KO!
function waxHalfW(v, st, t, side = 0) {
  if (v < 0 || v > 1) return -1;
  const VC = 0.35;
  let hw;
  if (v >= VC) {
    const q = (v - VC) / (1 - VC);
    hw = (st.W * 0.5) * Math.sqrt(Math.max(0, 1 - q * q));
  } else {
    const q = (VC - v) / VC;
    hw = (st.W * 0.5) * Math.sqrt(Math.max(0, 1 - 0.14 * q * q));
    const hb = v * st.H, rc = 2.8;
    if (hb < rc) hw -= rc - Math.sqrt(Math.max(0, rc * rc - (rc - hb) * (rc - hb)));
  }

  const alive = 1 - st.coolK;
  if (alive > 0.02) {
    const churnSpd = lerp(7.8, 15.0, st.rageHeat);
    // Bold traveling liquid wave crests flowing down the flanks + asymmetrical slosh!
    const flankRipple =
      Math.sin(v * 8.2 - t * churnSpd + side * 2.1) * (1.85 + 1.35 * st.rageHeat) * Math.sin(v * Math.PI);
    // Dynamic oozing molten lava waves pulsing out & sliding back along the melting skirt (`v < 0.38`)
    const skirtK = smooth(0.38, 0.02, v);
    const lavaLobe =
      skirtK *
      (3.4 + 3.2 * Math.sin(t * (churnSpd * 0.85) + side * 2.4 + Math.cos(t * 3.4 - side)) * (1 + 0.65 * st.rageHeat));
    // Elastic molten belly sag while airborne in stamp-hop / meteor leap!
    const airDroop = st.by < -3 ? smooth(0.34, 0.0, v) * Math.sin(t * 16 + side * 2.5) * 1.8 : 0;
    hw += alive * (flankRipple + lavaLobe + airDroop);
  }
  return Math.max(2, hw);
}

// Sculptural Gilded Black-Gold Royal Crown Seal Handle (`黑曜紫黑金皇冠握柄`)
function drawRoyalCrownHandle(p, cx, topY, tilt, Ob, alpha, X0, X1, Y0, Y1, scale = 1.0) {
  if (alpha <= 0.02) return;
  const hLen = 19 * scale;
  const ux = Math.sin(tilt), uy = -Math.cos(tilt);
  const rx = Math.cos(tilt), ry = Math.sin(tilt);

  for (let i = 0; i <= 26; i++) {
    const v = i / 26;
    const px = cx + ux * (v * hLen);
    const py = topY + uy * (v * hLen);
    let r;
    if (v < 0.15) r = lerp(13.0, 9.5, v / 0.15);
    else if (v < 0.46) r = lerp(7.2, 4.6, (v - 0.15) / 0.31);
    else if (v < 0.72) r = lerp(4.6, 8.2, (v - 0.46) / 0.26);
    else r = lerp(8.2, 7.2, (v - 0.72) / 0.28);
    r *= scale;

    const isGoldCollar = v < 0.16 || (v >= 0.42 && v <= 0.50) || v >= 0.72;
    for (let q = -r - 0.5; q <= r + 0.5; q += 0.55) {
      const gx = Math.round(px + rx * q);
      const gy = Math.round(py + ry * q);
      if (gy > 1 || gx < X0 || gx > X1 || gy < Y0 || gy > Y1) continue;
      const edge = Math.abs(q) > r - 0.6;
      const lit = -q / Math.max(0.5, r);
      let col;
      if (edge) col = isGoldCollar ? Ob[1] : Ob[0];
      else if (isGoldCollar) col = lit > 0.28 ? Ob[5] : lit > -0.25 ? Ob[4] : Ob[3];
      else col = lit > 0.32 ? Ob[2] : lit > -0.22 ? Ob[1] : Ob[0];
      if (alpha < 0.99) p.dot(gx, gy, col, alpha);
      else p.px(gx, gy, col);
    }
  }

  const crBaseX = cx + ux * hLen, crBaseY = topY + uy * hLen;
  for (const [off, hSpire] of [[-5.6 * scale, 5.2 * scale], [0, 7.2 * scale], [5.6 * scale, 5.2 * scale]]) {
    const bx = crBaseX + rx * off, by = crBaseY + ry * off;
    const tx = bx + ux * hSpire, ty = by + uy * hSpire;
    if (tx >= X0 + 4 && tx <= X1 - 4 && ty >= Y0 + 4 && ty <= 0) {
      p.beam(bx, by, tx, ty, 1.3 * scale, (u) => (u > 0.55 ? Ob[5] : Ob[4]), alpha);
      p.dot(Math.round(tx), Math.round(ty), WHITE, alpha);
    }
  }
  const crownCenY = crBaseY + uy * (4 * scale);
  if (crownCenY >= Y0 + 8 && crownCenY <= 0 && crBaseX >= X0 + 8 && crBaseX <= X1 - 8) {
    p.glow(crBaseX, crownCenY, 10 * scale, Ob[4], 0.35 * alpha);
  }
}

// Alive, sloshing, bubbling molten wax skirt & undulating lava puddle directly beneath the creature!
function drawMoltenFloorSkirt(p, st, t, Wx, Ob, Ash, X0, X1, Y1, lavaPuddleBlisters) {
  if (st.shattered || st.by < -8) return;
  const alive = 1 - st.coolK;
  const airFade = clamp(1 + st.by / 8);
  const rx = (st.W * 0.64 + 8) * (1 + 0.16 * Math.sin(t * 8.2)) * Math.max(0.78, st.puddleSlosh);
  const ry = Math.min(5.0, 3.6 + 1.0 * Math.sin(t * 6.0)) * st.swell * 0.75;
  const R = cooledRamp(Wx, Ash, st.coolK);

  const minY = -2;
  const maxY = Math.min(Y1, Math.ceil(ry + 1.5));
  const minX = Math.max(X0, Math.floor(st.x - rx - 5));
  const maxX = Math.min(X1, Math.ceil(st.x + rx + 5));

  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const ang = Math.atan2(py, px - st.x);
      // Bold creeping molten lava fingers surging outward and pulling back continuously!
      const tongue = alive * (0.22 * Math.sin(ang * 5 - t * 8.0) + 0.12 * Math.cos(ang * 3 + t * 5.2));
      const d = Math.hypot((px - st.x) / Math.max(4, rx * (1 + tongue)), (py - 0.5) / Math.max(1.2, ry));
      if (d > 1.0) continue;

      const swirl = tileFbm((px - st.x) * 0.16 - t * 2.8 * alive, py * 0.38 + t * 2.0 * alive, 2, 31);
      // Outward-traveling glowing lava ripple rings from under the body!
      const ripple = 0.5 + 0.5 * Math.sin(d * 10.5 - t * 10.2 * alive + swirl * 4.5);
      const heat = (1 - d * 0.45) * (0.42 + 0.58 * ripple) * alive;

      let col;
      if (d > 0.85) col = R[1];
      else if (heat > 0.74) col = R[6];
      else if (heat > 0.54) col = R[5];
      else if (heat > 0.34) col = R[4];
      else if (heat > 0.18) col = R[3];
      else col = R[2];

      p.blend(px, py, col, 0.94 * airFade);
    }
  }

  // Crisp rising & popping lava blisters + tiny splashing lava droplets arcing above the puddle skirt!
  if (alive > 0.25 && airFade > 0.3) {
    for (let i = 0; i < lavaPuddleBlisters.length; i++) {
      const bl = lavaPuddleBlisters[i];
      const cyc = (t / bl.period + bl.phase) % 1;
      const bx = clamp(st.x + bl.ox * (st.W / 42) + Math.sin(t * 4 + i) * 2.2, X0 + 6, X1 - 6);
      const byB = clamp(bl.oy - 0.8, -3, Math.min(3, Y1 - 2));
      if (cyc < 0.70) {
        const br = bl.rMax * 1.15 * ease.outQuad(cyc / 0.70) * alive;
        if (br >= 0.9) {
          p.disc(bx, byB, br, Wx[4], 0.95 * alive * airFade);
          p.disc(bx - 0.25, byB - 0.25, br * 0.62, cyc > 0.48 ? WHITE : Wx[6], 0.96 * alive * airFade);
        }
      } else if (cyc < 0.93) {
        const u = (cyc - 0.70) / 0.23;
        p.ring(bx, byB, bl.rMax * (1.1 + u * 1.05), 1, u < 0.45 ? WHITE : Wx[5], (1 - u) * alive * airFade);
        // Tiny hot molten droplet arcing upward out of the popped blister!
        const dropY = byB - Math.sin(u * Math.PI) * 5.5;
        p.dot(Math.round(bx + (i % 2 === 0 ? 1.5 : -1.5) * u * 3), Math.round(dropY), Wx[6], (1 - u) * alive * airFade);
      }
    }
    // Restrained warm floor glow so crisp pixel waves & popping lava rings pop sharply!
    p.glow(st.x, 0.5, Math.min(28, rx * 0.95), Wx[5], 0.24 * alive * airFade);
  }
}

// Living, Churning Ruby-Gold Molten Magma Body (`沸腾翻涌亮红鎏金火漆史莱姆`)
function drawMoltenWaxBody(p, st, t, Wx, Ob, Ash, X0, X1, Y0, Y1, bodyBlisters) {
  if (st.shattered) return;
  const R = cooledRamp(Wx, Ash, st.coolK);
  const alive = 1 - st.coolK;
  const yb = st.by - 1;
  const topY = yb - st.H;
  const maxStepY = Math.min(0, Math.round(yb + 1));
  const minStepY = Math.max(Y0, Math.round(topY - 2));

  // Face exclusion center so rolling magma rivers never scramble the smug eyes/mouth readability
  const fx = st.x + st.lean * 0.55 + st.lookDir[0];
  const fy = yb - st.H * 0.42 + st.lookDir[1] * 0.5;

  for (let py = minStepY; py <= maxStepY; py++) {
    const v = (yb - py) / Math.max(2, st.H);
    const hwL = waxHalfW(v, st, t, -1);
    const hwR = waxHalfW(v, st, t, 1);
    if (hwL < 0 || hwR < 0) continue;
    const cx = st.x + st.lean * v;
    const minX = Math.max(X0, Math.floor(cx - hwL - 1));
    const maxX = Math.min(X1, Math.ceil(cx + hwR + 1));

    for (let px = minX; px <= maxX; px++) {
      const dx = px - cx;
      const localHW = dx < 0 ? hwL : hwR;
      if (Math.abs(dx) > localHW) continue;
      const edge = Math.abs(dx) > localHW - 1.05 || v > 0.94 || v < 0.05;

      // High-contrast churning magma convection veins rolling upward and sloshing side-to-side!
      const flowY = lerp(3.4, 7.2, st.rageHeat) * alive;
      const flowX = Math.sin(t * 2.8) * 1.4 * alive;
      const swirl = tileFbm((px - st.x) * 0.11 - flowX, (py - yb) * 0.14 + t * flowY, 2, 17);
      const rollWave = Math.sin((px - st.x) * 0.26 - (py - yb) * 0.30 - t * lerp(6.8, 13.0, st.rageHeat) * alive + swirl * 4.5);
      const magmaFlow = 0.55 * swirl + 0.45 * (0.5 + 0.5 * rollWave);
      const litSide = -(dx / Math.max(1, localHW)) * 0.55 + (v - 0.38) * 0.40;

      // Clean quiet cushion right around the facial expression (`faceMask`)
      const faceDist = Math.hypot((px - fx) / 9.2, (py - fy) / 5.0);
      const faceMask = smooth(0.42, 1.08, faceDist);

      let idx;
      if (edge) {
        idx = v > 0.84 ? 2 : v < 0.26 && alive > 0.5 ? 3 : 0;
      } else if (st.coolK > 0.55) {
        idx = litSide > 0.30 ? 4 : litSide > 0.0 ? 3 : litSide > -0.35 ? 2 : 1;
      } else {
        // Boiling gold-orange magma waves rising continuously from the melting floor skirt up through bright ruby wax!
        const boilBias = smooth(0.88, 0.08, v) * 0.28 + 0.28 * st.rageHeat;
        const riverScore = (magmaFlow + boilBias) * faceMask + (1 - faceMask) * 0.32;

        if (riverScore > 0.85) idx = 6;       // blazing cream-gold hot vein core
        else if (riverScore > 0.70) idx = 5;  // molten apricot-gold river
        else if (riverScore > 0.55 && v < 0.54) idx = 4; // bright coral-orange swell
        else if (magmaFlow < 0.24 && faceMask > 0.72 && v < 0.80 && v > 0.18) idx = 2; // crisp ruby swirl contrast (never dull!)
        else if (litSide > 0.30) idx = 5;
        else if (litSide > -0.02) idx = 4;
        else if (litSide > -0.36) idx = 3;
        else idx = 2;
      }
      if (st.coolK > 0.35 && Math.abs(((px - st.x) * 0.7 + py) % 9) < 0.9 && rand(px, py) < st.coolK) idx = 0;
      p.px(px, py, R[clamp(idx, 0, R.length - 1)]);
    }
  }

  // Glossy slime specular highlight curve on upper-left cheek
  if (st.coolK < 0.55) {
    const sx = st.x + st.lean * 0.68 - st.W * 0.22;
    const sy = yb - st.H * 0.68;
    if (sy <= -2 && sx >= X0 + 4 && sx <= X1 - 4) {
      p.dot(Math.round(sx), Math.round(sy), WHITE, (1 - st.coolK) * 0.95);
      p.dot(Math.round(sx + 1), Math.round(sy), Wx[6], (1 - st.coolK) * 0.9);
      p.dot(Math.round(sx), Math.round(sy + 1), Wx[6], (1 - st.coolK) * 0.9);
    }
  }

  // Staggered swelling & popping magma blisters rising up the sides/flanks of the body!
  if (alive > 0.25) {
    for (const bl of bodyBlisters) {
      const cyc = (t / bl.period + bl.phase) % 1;
      const vPos = lerp(0.16, 0.78, cyc);
      const bx = clamp(st.x + bl.side * (waxHalfW(vPos, st, t, bl.side) * bl.latRatio), X0 + 5, X1 - 5);
      const byB = yb - st.H * vPos;
      if (byB > -2) continue;

      if (cyc < 0.76) {
        const br = bl.rMax * Math.sin((cyc / 0.76) * Math.PI * 0.85) * (1 + 0.45 * st.rageHeat) * alive;
        if (br >= 0.85) {
          p.disc(bx, byB, br, cyc > 0.52 ? Wx[6] : Wx[5], 0.92 * alive);
          p.dot(Math.round(bx), Math.round(byB - 0.4), WHITE, 0.85 * alive);
        }
      } else if (cyc < 0.94) {
        const pu = (cyc - 0.76) / 0.18;
        p.ring(bx, byB, bl.rMax * (1 + pu * 0.75), 1, pu < 0.4 ? WHITE : Wx[5], (1 - pu) * alive);
      }
    }
  }

  // Crisp, charming Aristocratic Ghost Grin (`傲慢鬼脸`)
  if (st.coolK < 0.70) {
    const fxi = Math.round(fx);
    const fyi = Math.round(fy);
    const faceFade = 1 - smooth(0.35, 0.70, st.coolK);

    for (const side of [-1, 1]) {
      const ex = fxi + side * 5;
      const ey = fyi - 1;
      if (ey > -1 || ex < X0 + 3 || ex > X1 - 3) continue;
      if (st.blink > 0.35) {
        p.dot(ex - 1, ey, Wx[0], faceFade);
        p.dot(ex, ey, Wx[0], faceFade);
        p.dot(ex + 1, ey, Wx[0], faceFade);
      } else if (st.eyeMood === "disdain") {
        p.dot(ex - side * 2, ey - 1, Wx[0], faceFade);
        p.dot(ex - side, ey, Wx[0], faceFade);
        p.dot(ex, ey, Wx[0], faceFade);
      } else if (st.eyeMood === "fury") {
        p.dot(ex, ey, WHITE, faceFade);
        p.dot(ex + side, ey, WHITE, faceFade);
        p.dot(ex, ey - 1, Wx[6], faceFade);
      } else {
        p.dot(ex - 1, ey - 1, Wx[0], faceFade);
        p.dot(ex, ey - 1, Wx[0], faceFade);
        p.dot(ex + 1, ey - 1, Wx[0], faceFade);
        p.dot(ex, ey, Wx[0], faceFade);
        p.dot(ex + side, ey, Ob[4], faceFade);
        p.dot(ex - side, ey - 2, Ob[5], faceFade * 0.85);
      }
    }

    const my = fyi + 3;
    if (my <= -1 && fxi >= X0 + 6 && fxi <= X1 - 6) {
      if (st.tongueOut > 0.05 || st.eyeMood === "fury") {
        for (let dx = -3; dx <= 3; dx++) {
          p.dot(fxi + dx, my, Wx[0], faceFade);
          p.dot(fxi + dx, my + 1, Wx[1], faceFade);
        }
      } else {
        for (let dx = -4; dx <= 4; dx++) {
          const smileY = my + (Math.abs(dx) >= 3 ? -1 : 0) + (dx === 4 ? -1 : 0);
          p.dot(fxi + dx, smileY, Wx[0], faceFade);
        }
      }
    }
  }

  if (st.coolK < 0.7) {
    p.glow(st.x, Math.min(-7, st.by - 7), Math.min(26, 16 * st.swell), Wx[4], (0.28 + 0.38 * st.rageHeat) * alive);
  }
}

// Pulsing, slowly oozing crooked lava-wax stain in Quirk (`蠕动歪火漆污渍`)
function drawCrookedStamp(p, cx, scale, t, Wx, Ob, X0, X1) {
  if (scale <= 0.03) return;
  const pulse = 1 + 0.08 * Math.sin(t * 7.8);
  const rx = 10.0 * scale * pulse, ry = 3.6 * scale * (2 - pulse);
  for (let py = -4; py <= 2; py++) {
    for (let px = Math.floor(cx - rx - 2); px <= Math.ceil(cx + rx + 2); px++) {
      if (px < X0 || px > X1) continue;
      const dx = (px - cx) + py * 1.1;
      const wave = 0.14 * Math.sin(px * 0.7 - t * 6.5);
      const d = Math.hypot(dx / Math.max(0.5, rx), py / Math.max(0.5, ry)) + wave;
      if (d <= 1.0) {
        const coreSwirl = 0.5 + 0.5 * Math.sin(px * 0.5 - t * 8.0);
        const col = d > 0.76 ? Wx[1] : d < 0.38 && coreSwirl > 0.4 ? Ob[4] : coreSwirl > 0.68 ? Wx[5] : Wx[3];
        p.dot(px, py, col, 0.96);
      }
    }
  }
  p.dot(Math.round(cx + Math.sin(t * 5) * 1.5), -1, Ob[5], 0.85 * scale);
  p.glow(cx, -2, 12 * scale, Wx[4], 0.36 * scale);
}

// Simmering golden lava crown seal stamped onto the floor during Stamp-Hop Move!
function drawCrownSeal(p, cx, age, t, Ob, Wx, alpha) {
  if (alpha <= 0.03) return;
  const rx = 11.8 + 0.7 * Math.sin(t * 6.5 + cx), ry = 3.7;
  for (let py = -4; py <= 3; py++) {
    for (let px = Math.floor(cx - rx); px <= Math.ceil(cx + rx); px++) {
      const d = Math.hypot((px - cx) / rx, py / ry);
      if (d <= 1.0) {
        const shimmer = 0.5 + 0.5 * Math.sin(px * 0.55 - t * 7.5 + age * 4);
        const col = d > 0.82 ? Wx[2] : d > 0.62 ? Ob[4] : d < 0.35 || shimmer > 0.78 ? Ob[5] : Wx[4];
        p.blend(px, py, col, alpha * 0.94);
      }
    }
  }
  p.blend(cx - 3, -1, WHITE, alpha);
  p.blend(cx, -2, WHITE, alpha);
  p.blend(cx + 3, -1, WHITE, alpha);
  p.glow(cx, -2, 15, Ob[4], 0.44 * alpha);
}

// Boiling molten magma shockwave crater on floor after the Attack Slam (`沸腾熔岩地裂坑`)
function drawAttackLavaCrater(p, age, t, Wx, Ob, Ash, coolK, X0, X1, Y1) {
  if (age <= 0.02 || coolK >= 0.98) return;
  const fade = (1 - coolK) * clamp(1 - smooth(0.9, 1.4, age) * 0.25);
  if (fade <= 0.03) return;
  const rx = 64 * ease.outCubic(clamp(age / 0.24));
  const ry = 10.5;
  const minX = Math.max(X0, Math.floor(X_ATK - rx));
  const maxX = Math.min(X1, Math.ceil(X_ATK + rx));
  const maxY = Math.min(Y1, 11);

  for (let py = -9; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const d = Math.hypot((px - X_ATK) / Math.max(4, rx), py / ry);
      if (d > 1.0 || d < 0.32) continue;
      const n = tileFbm((px - X_ATK) * 0.16 - t * 2.2, py * 0.32 + t * 1.4, 2, 43);
      const wave = 0.5 + 0.5 * Math.sin(d * 10 - t * 8.5 + n * 4.0);
      if (wave < 0.48 && d > 0.62) continue;
      const col = wave > 0.84 ? Wx[6] : wave > 0.65 ? Wx[5] : wave > 0.45 ? Wx[4] : Wx[2];
      p.blend(px, py, col, fade * (1 - smooth(0.75, 1.0, d)) * 0.72);
    }
  }
}

export function create(o) {
  const Wx = fit(o.palette, 8);
  const Ob = fit(o.obsidian, 6);
  const Ash = fit(o.ash, 5);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const [CW, CH] = meta.size;
  const [OX, OY] = meta.origin;
  const X0 = -OX + 4, X1 = CW - OX - 4, Y0 = -OY + 4, Y1 = CH - OY - 4;

  const lavaBursts = [];
  const ps = new Particles({
    rng: R,
    ground: floor,
    sparks: [WHITE, Wx[6], Wx[5], Wx[4]],
    haze: Wx[4],
    onLand(q, x, y, v) {
      if (t >= T_SLAM && t < T_KO && v > 70 && lavaBursts.length < 30) {
        lavaBursts.push({ x: clamp(x, X0 + 16, X1 - 16), age: 0, max: R.range(0.38, 0.62) });
        lights.add(clamp(x, X0 + 20, X1 - 20), -4, 18, Wx[5], 0.78, 0.24);
        for (let k = 0; k < 6; k++) {
          ps.spawn(P.SPARK, x, -1, R.range(-55, 55), -R.range(48, 120), 0.28);
        }
      }
    },
  });
  const bits = new Bits({ ground: floor });
  const lights = new Lights();

  // Living blisters for both the molten floor puddle skirt AND the churning body flanks!
  const lavaPuddleBlisters = [
    { ox: -17, oy: 0.4, rMax: 2.3, period: 0.56, phase: 0.08 },
    { ox: -8, oy: 1.5, rMax: 2.0, period: 0.48, phase: 0.36 },
    { ox: 4, oy: 1.8, rMax: 2.4, period: 0.62, phase: 0.64 },
    { ox: 15, oy: 0.2, rMax: 2.2, period: 0.52, phase: 0.85 },
    { ox: -22, oy: -0.6, rMax: 1.8, period: 0.44, phase: 0.22 },
  ];
  const bodyBlisters = [
    { side: -1, latRatio: 0.62, rMax: 2.0, period: 0.68, phase: 0.14 },
    { side: 1, latRatio: 0.66, rMax: 2.1, period: 0.74, phase: 0.48 },
    { side: -1, latRatio: 0.34, rMax: 1.7, period: 0.58, phase: 0.79 },
  ];

  const floorSeals = [];
  const koPebbles = [];
  let t = 0;
  let bubbleAcc = 0;
  let lavaPopAcc = 0;
  let qSlamDone = false;
  let stampedIdx = -1;
  let jumpTrailAcc = 0;
  let boilSparkAcc = 0;
  let slamDone = false;
  let smashDone = false;
  let dissolveDone = false;

  const airSlices = Array.from({ length: 14 }, (_, i) => ({
    a: -Math.PI + (i / 13) * Math.PI,
    r0: R.range(16, 26),
    r1: R.range(72, 134),
    w: R.range(1.8, 3.2),
  }));

  const spikes = SPIKE_RING.map((sp) => {
    const h = (sp.back ? 24 : 30) + Math.abs(Math.cos(sp.ang)) * 12 * R.range(0.88, 1.15);
    return {
      x: sp.x,
      y: sp.y,
      h,
      w: clamp(h * 0.34, 5.0, 12.0),
      lean: Math.cos(sp.ang) * h * R.range(0.24, 0.42),
      delay: Math.abs(Math.cos(sp.ang)) * 0.045,
      back: sp.back,
    };
  });

  return {
    update(dt) {
      t += dt;
      const st = sealStateAt(t);

      // Continuous hot molten wax embers & rising bubbles from the churning base whenever warm!
      if (t < T_KO) {
        if (R.chance(10 * dt)) {
          const bx = st.x + R.range(-st.W * 0.42, st.W * 0.42);
          const by = st.by - R.range(2, st.H * 0.65);
          ps.spawn(P.STAR, bx, by, R.range(-10, 10), -R.range(14, 34), 0.28, Wx[6], 0.95);
        }
        lavaPopAcc += dt * (t >= T_ATK ? 18 : 10);
        while (lavaPopAcc >= 1) {
          lavaPopAcc -= 1;
          const sx = st.x + R.range(-st.W * 0.48, st.W * 0.48);
          const sy = st.by - R.range(0, 6);
          ps.spawn(P.EMBER, sx, sy, R.range(-22, 22), -R.range(20, 48), R.range(0.28, 0.52), R.pick([Wx[5], Wx[6], Wx[4]]), 1);
        }
      }

      if (t < T_ATK) {
        bubbleAcc += dt * (t >= T_MOVE ? 9 : 6);
        while (bubbleAcc >= 1) {
          bubbleAcc -= 1;
          ps.spawn(P.MOTE, st.x + R.range(-16, 16), st.by - R.range(2, 12), R.range(-12, 12), -R.range(16, 36), 0.38, R.pick([Wx[5], Wx[6]]), 0.95);
        }
      }

      if (!qSlamDone && t >= T_Q_SLAM) {
        qSlamDone = true;
        lights.add(X_IDLE, -6, 28, Wx[5], 0.80, 0.25);
        for (let i = 0; i < 14; i++) {
          ps.spawn(P.SPARK, X_IDLE + R.range(-8, 8), -1, R.range(-75, 75), -R.range(25, 85), 0.26);
        }
      }

      // Move stage: Stamp-Hop trails molten droplets mid-leap & stamps glowing crown seals on landing!
      if (t >= T_MOVE && t < T_ATK) {
        const su = seg(t, T_MOVE, T_ATK) * N_HOPS;
        const idx = Math.min(N_HOPS - 1, Math.floor(su));
        const f = su - idx;
        if (f >= 0.24 && f < 0.74) {
          jumpTrailAcc += dt * 32;
          while (jumpTrailAcc >= 1) {
            jumpTrailAcc -= 1;
            ps.spawn(P.MOTE, st.x - R.range(2, 12), st.by - R.range(1, 10), -R.range(18, 44), R.range(-6, 20), 0.36, R.pick([Ob[4], Wx[5], Wx[4]]), 1.15);
          }
        }
        if (f >= 0.74 && idx > stampedIdx) {
          stampedIdx = idx;
          floorSeals.push({ x: st.x, age: 0, max: 3.4 });
          lights.add(st.x, -4, 30, Ob[4], 0.86, 0.26);
          for (let k = 0; k < 14; k++) {
            ps.spawn(P.SPARK, st.x + R.range(-8, 8), -1, R.range(-75, 75), -R.range(25, 75), 0.26);
          }
        }
      }
      for (let i = floorSeals.length - 1; i >= 0; i--) {
        floorSeals[i].age += dt;
        if (floorSeals[i].age >= floorSeals[i].max || t >= T_KO + 0.4) floorSeals.splice(i, 1);
      }

      if (t >= T_ATK && t < T_SLAM) {
        boilSparkAcc += dt * 48;
        while (boilSparkAcc >= 1) {
          boilSparkAcc -= 1;
          ps.spawn(P.SPARK, st.x + R.range(-st.W * 0.45, st.W * 0.45), st.by - R.range(3, st.H), R.range(-65, 65), -R.range(48, 138), 0.34);
        }
      }

      if (!slamDone && t >= T_SLAM) {
        slamDone = true;
        lights.add(X_ATK, -22, 72, Wx[5], 0.96, 0.75);
        lights.add(X_ATK, -14, 48, WHITE, 0.98, 0.20);

        for (let i = 0; i < 46; i++) {
          const a = -Math.PI + (i / 45) * Math.PI + R.range(-0.08, 0.08);
          const sp = R.range(100, 285);
          ps.spawn(P.BRAND, X_ATK + R.range(-10, 10), -6, Math.cos(a) * sp, Math.sin(a) * sp - R.range(38, 100), R.range(0.50, 0.95), R.pick([WHITE, Wx[6], Wx[5], Wx[4]]), R.range(1.6, 2.8));
        }
        for (let i = 0; i < 52; i++) {
          const a = R.range(-Math.PI, 0), sp = R.range(140, 350);
          ps.spawn(P.SPARK, X_ATK + R.range(-8, 8), -4, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.30, 0.65));
        }
        for (let i = 0; i < 24; i++) {
          const s = R.sign(), a = -Math.PI * 0.5 + s * R.range(0.2, 1.25), sp = R.range(85, 220);
          bits.add({
            kind: B.SHARD, x: X_ATK + R.range(-12, 12), y: -4,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            g: 0.9, drag: 0.4, bounce: 0.32, life: R.range(0.7, 1.15),
            a: R.range(0, TAU), va: R.range(-16, 16), s: R.range(1.8, 3.6), c: R.pick([Wx[6], Wx[5], Wx[4], Wx[3]]),
          });
        }
      }

      for (let i = lavaBursts.length - 1; i >= 0; i--) {
        lavaBursts[i].age += dt;
        if (lavaBursts[i].age >= lavaBursts[i].max || t >= T_KO) lavaBursts.splice(i, 1);
      }

      if (!smashDone && t >= T_SMASH) {
        smashDone = true;
        lights.add(X_ATK, -10, 34, Ob[4], 0.72, 0.25);
        for (let i = 0; i < 42; i++) {
          const a = -Math.PI * 0.5 + R.range(-1.35, 1.35);
          const sp = R.range(60, 175);
          koPebbles.push({
            x: X_ATK + R.range(-16, 16),
            y: -R.range(2, 14),
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            r: R.range(1.6, 3.6),
            c: R.pick([Ash[0], Ash[1], Ash[2], Ash[3]]),
            age: 0,
            max: R.range(0.45, 0.85),
          });
        }
      }

      if (!dissolveDone && t >= T_DISSOLVE) {
        dissolveDone = true;
        for (let i = 0; i < 20; i++) {
          ps.spawn(P.SMOKE, X_ATK + R.range(-24, 24), -R.range(2, 14), R.range(-22, 22), -R.range(20, 56), R.range(0.48, 0.76), R.pick([Ob[4], Ob[5], Wx[6]]), R.range(3.0, 6.2), R.range(0, 0.12));
        }
        for (let i = 0; i < 44; i++) {
          ps.spawn(P.FLAKE, X_ATK + R.range(-26, 26), -R.range(2, 18), R.range(-36, 36), -R.range(22, 74), R.range(0.45, 0.78), R.pick([WHITE, Ob[4], Ob[5]]), R.range(0.9, 1.8), R.range(0, 0.10));
        }
      }

      for (let i = koPebbles.length - 1; i >= 0; i--) {
        const kp = koPebbles[i];
        kp.age += dt;
        kp.vy += 460 * dt;
        kp.x = clamp(kp.x + kp.vx * dt, X0 + 6, X1 - 6);
        kp.y += kp.vy * dt;
        if (kp.y >= -1) {
          kp.y = -1;
          kp.vy = -kp.vy * 0.34;
          kp.vx *= 0.65;
        }
        if (kp.age >= kp.max || t >= T_END - 0.10) koPebbles.splice(i, 1);
      }

      bits.update(dt);
      for (let i = bits.list.length - 1; i >= 0; i--) {
        if (t > T_END - 0.16 || bits.list[i].x < X0 + 6 || bits.list[i].x > X1 - 6) bits.list.splice(i, 1);
      }
      ps.update(dt);
      if (t >= T_END - 0.08) ps.list.length = 0;
      cullParticles(ps, X0, Y0, X1, Y1);
      lights.update(dt);
    },

    drawBack(p) {
      if (t >= T_END - 0.02) return;
      const st = sealStateAt(t);

      const shFade = t >= T_SMASH ? 1 - smooth(T_SMASH, T_END - 0.12, t) : 1;
      if (shFade > 0.02) {
        shadow(p, st.x, 1, st.W * 0.56, 3.0, Ob[0], 0.45 * shFade);
      }

      // Live sloshing molten floor puddle beneath the seal (`drawMoltenFloorSkirt`)
      drawMoltenFloorSkirt(p, st, t, Wx, Ob, Ash, X0, X1, Y1, lavaPuddleBlisters);

      if (st.crookedScale > 0.02) {
        drawCrookedStamp(p, X_CROOKED, st.crookedScale, t, Wx, Ob, X0, X1);
      }

      for (const fs of floorSeals) {
        const a = (1 - smooth(0.65, 1.0, fs.age / fs.max)) * (t >= T_KO ? 1 - smooth(T_KO, T_KO + 0.40, t) : 1);
        drawCrownSeal(p, fs.x, fs.age, t, Ob, Wx, a);
      }

      if (t >= T_SLAM && t < T_KO + 0.32) {
        drawAttackLavaCrater(p, t - T_SLAM, t, Wx, Ob, Ash, st.coolK, X0, X1, Y1);
        const spFade = t < T_KO ? 1 : 1 - smooth(T_KO, T_KO + 0.32, t);
        for (const sp of spikes) {
          if (!sp.back) continue;
          const g = ease.outBack(clamp((t - T_SLAM - sp.delay) / 0.10), 1.6);
          if (g > 0.05) {
            crystal(p, sp.x, sp.y, sp.h * g, sp.w, sp.lean * g, Wx, { a: 0.88 * spFade, white: t - T_SLAM < 0.12, glint: 0.4 });
          }
        }
      }

      if (t >= T_SLAM && t < T_SLAM + 0.72) {
        const su = (t - T_SLAM) / 0.72;
        const rWave = 14 + 104 * ease.outCubic(su);
        band(p, X_ATK, 0.5, rWave, 0.22, Math.max(1.2, 4.5 * (1 - su)), (1 - su) * 0.96, [Wx[4], Ob[3], Ob[4], WHITE], (g) => Math.sin(g) < 0, su < 0.18);
      }

      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 0.02) return;
      const st = sealStateAt(t);

      if (st.meteorMix > 0.05 && t < T_SLAM) {
        for (let k = -2; k <= 2; k++) {
          const sx = clamp(st.x + k * (st.W * 0.16), X0 + 6, X1 - 6);
          const sy0 = Math.max(Y0 + 12, st.by - st.H * 0.35);
          const len = (50 - Math.abs(k) * 10) * st.meteorMix;
          const sy1 = Math.max(Y0 + 4, sy0 - len);
          p.beam(sx, sy0, sx - k * 2, sy1, 2.2 - Math.abs(k) * 0.35, (u) => (u < 0.45 ? WHITE : Wx[5]), st.meteorMix * 0.85);
          p.glowLine(sx, sy0, sx - k * 2, sy1, 5, Wx[5], st.meteorMix * 0.30);
        }
        p.glow(st.x, Math.max(Y0 + 38, st.by - st.H * 0.5), 34 * st.meteorMix, Wx[5], 0.48 * st.meteorMix);
      }

      drawMoltenWaxBody(p, st, t, Wx, Ob, Ash, X0, X1, Y0, Y1, bodyBlisters);

      if (st.tongueOut > 0.04) {
        const mx = st.x + st.lean * 0.5 + 4;
        const my = st.by - st.H * 0.35;
        const tx = lerp(mx, X_CROOKED, st.tongueOut);
        const ty = lerp(my, -1, Math.pow(st.tongueOut, 0.9));
        const ctrlX = (mx + tx) * 0.5;
        const ctrlY = Math.min(my, ty) - 5 * Math.sin(st.tongueOut * Math.PI);
        for (let i = 0; i <= 16; i++) {
          const u = i / 16, mu = 1 - u;
          const qx = mu * mu * mx + 2 * mu * u * ctrlX + u * u * tx;
          const qy = mu * mu * my + 2 * mu * u * ctrlY + u * u * ty;
          p.disc(qx, qy, lerp(2.4, 1.8, u), u > 0.72 ? Wx[6] : Wx[4], 0.94);
          p.dot(Math.round(qx), Math.round(qy - 0.8), WHITE, 0.72);
        }
      }

      if (!st.shattered) {
        const collarX = st.x + st.lean * 0.95;
        const collarY = st.by - st.H + 2;
        drawRoyalCrownHandle(p, collarX, collarY, st.handleTilt, Ob, 1.0, X0, X1, Y0, Y1, 0.92 + 0.34 * (st.swell - 1));
      } else {
        const koFade = 1 - smooth(T_DISSOLVE, T_END - 0.25, t);
        if (koFade > 0.02) {
          drawRoyalCrownHandle(p, st.x + 8, -3, 1.50, Ob, koFade, X0, X1, Y0, Y1, 0.92);
        }
      }

      if (t >= T_SLAM && t < T_KO + 0.32) {
        const age = t - T_SLAM;
        const spFade = t < T_KO ? 1 : 1 - smooth(T_KO, T_KO + 0.32, t);

        for (const sp of spikes) {
          if (sp.back) continue;
          const g = ease.outBack(clamp((t - T_SLAM - sp.delay) / 0.10), 1.6);
          if (g > 0.05) {
            crystal(p, sp.x, sp.y, sp.h * g, sp.w, sp.lean * g, Wx, { a: 0.96 * spFade, white: age < 0.14, glint: 0.75 });
          }
        }

        if (age < 0.56) {
          const au = age / 0.56;
          const af = 1 - au;
          for (const sl of airSlices) {
            const p0 = sl.r0 + 40 * ease.outCubic(au);
            const p1 = sl.r1 * ease.outCubic(Math.min(1, au * 1.48));
            if (p1 <= p0 + 3) continue;
            const ax = clamp(X_ATK + Math.cos(sl.a) * p0, X0 + 4, X1 - 4);
            const ay = clamp(-4 + Math.sin(sl.a) * p0, Y0 + 4, 0);
            const bx = clamp(X_ATK + Math.cos(sl.a) * p1, X0 + 4, X1 - 4);
            const by = clamp(-4 + Math.sin(sl.a) * p1, Y0 + 4, 0);
            p.beam(ax, ay, bx, by, sl.w * af + 0.5, (u) => (u > 0.45 ? WHITE : Ob[4]), af * 0.98);
            p.glowLine(ax, ay, bx, by, 7, Ob[4], af * 0.42);
          }
        }

        if (age < 0.72) {
          const su = age / 0.72;
          const rWave = 14 + 104 * ease.outCubic(su);
          band(p, X_ATK, 0.5, rWave, 0.22, Math.max(1.2, 4.5 * (1 - su)), (1 - su) * 0.98, [Wx[4], Ob[3], Ob[4], WHITE], (g) => Math.sin(g) >= 0, su < 0.22);
          const cresH = 26 * Math.pow(1 - su, 0.7);
          const cresW = 4.4 * (1 - su) + 0.8;
          for (const dir of [-1, 1]) {
            const cx = clamp(X_ATK + dir * rWave, X0 + 10, X1 - 10);
            frontCrescent(p, cx, dir, cresH, cresW, [WHITE, Ob[4], Ob[3]], (1 - su) * 0.95);
          }
        }

        if (age < 0.30) {
          const fk = 1 - age / 0.30;
          flare(p, X_ATK, -12, 84 * fk, fk, [Wx[3], Ob[4], WHITE]);
        }

        for (const lb of lavaBursts) {
          const lu = lb.age / lb.max;
          const lf = 1 - lu;
          const rL = 6 + 18 * ease.outCubic(lu);
          p.disc(lb.x, -2, rL * 0.52, Wx[5], lf * 0.72);
          p.line(lb.x - rL * 0.65, -2, lb.x, -rL * 0.92, WHITE, lf * 0.94);
          p.line(lb.x + rL * 0.65, -2, lb.x, -rL * 0.92, Wx[6], lf * 0.94);
          sparkle(p, lb.x, -rL * 0.45, 7 * lf, WHITE, Ob[4], lf * 0.88);
        }
      }

      if (t >= T_SMASH && t < T_SMASH + 0.16) {
        const ck = 1 - (t - T_SMASH) / 0.16;
        flare(p, X_ATK, -6, 30 * ck, ck * 0.9, [Ash[3], Ob[4], WHITE]);
      }

      const koFade = 1 - smooth(T_DISSOLVE, T_END - 0.10, t);
      for (const kp of koPebbles) {
        const ka = (1 - smooth(0.45, 1.0, kp.age / kp.max)) * koFade;
        if (ka <= 0.03) continue;
        p.disc(kp.x, kp.y, kp.r, kp.c, ka);
        p.dot(Math.round(kp.x), Math.round(kp.y - 1), Ash[4], ka * 0.65);
      }

      for (const b of bits.list) {
        const bf = clamp(b.life / 0.25) * (t >= T_KO ? koFade : 1);
        p.disc(b.x, b.y, b.s * 0.72, b.c || Wx[5], bf);
        p.blend(Math.round(b.x), Math.round(b.y), WHITE, bf * 0.85);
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
