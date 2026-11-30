// Runaway alchemy potion-flask monster — five sustained stages:
//   1. Idle   (0.00..2.35s): levitating round glass flask in a cork-stopper hat; braided emerald & molten-gold brew sloshing & bubbling
//   2. Quirk  (2.35..5.15s): cork pops off ("pop!"), 5 pink-purple skull bubbles chug out & burst into rainbow starlight, cork caps back on
//   3. Move   (5.15..7.55s): 4 elastic hops forward; each landing splashes & etches a distinct sizzling, smoking fluorescent-green acid puddle
//   4. Attack (7.55..10.05s): brew boils crimson & swells violently; cork blasts off and sprays a high-pressure magenta-violet toxic laser torrent
//                             with whipped fluid splash lines and an FBM corrosive poison-mist detonation cloud
//   5. KO     (10.05..12.00s): glass spiderwebs with glowing fractures, shatters into luminous crystal shards, brew volatilizes into emerald smoke

import {
  clamp, lerp, seg, smooth, bump, ease, rand, Rng,
  noise, fbm, TAU, hex, fit, mix, fly, flyV, sparkle,
} from "../../core/index.js";
import { Grid, bubble, shadow, spring, bounce } from "./_lib.js";
import { spikes, star, brokenRing, makeCracks, drawCracks } from "../impacts/_lib.js";
import { bayer } from "../arcane/_lib.js";

// Primary ramp: deep alchemist glass -> rich jewel emerald -> luminous mint
const EMERALD = ["#051b14", "#083d24", "#0f7842", "#1dc464", "#54f28e", "#bcffcf", "#f0fff5"];
// Molten 24k gold swirl & alchemy spark ramp
const GOLD    = ["#281304", "#6e3808", "#b8680e", "#ee9e18", "#ffd230", "#fff088", "#ffffe6"];
// Pink-purple skull bubble & toxic magenta-violet laser ramp
const SKULL   = ["#1c0526", "#4c0e62", "#8e189e", "#cf26be", "#ff52dc", "#ff9ef0", "#fff0fc"];
// Berserk boiling crimson-magenta rage ramp
const RAGE    = ["#24040e", "#5e0922", "#ab123c", "#eb1e58", "#ff5882", "#ffadbe", "#fff2f6"];
// Fluorescent corrosive acid puddle & poison-fume ramp
const ACID    = ["#071f0e", "#114a1c", "#24942c", "#4ee238", "#9aff44", "#dcff8c", "#f8ffe0"];
// Transparent crystal-glass rim & shard ramp
const GLASS   = ["#102030", "#22425c", "#42789e", "#76b8dc", "#b8ecff", "#ebfbff"];
// Alchemist's cork-stopper hat ramp
const CORK    = ["#221209", "#472714", "#784624", "#ad6e3c", "#d89c62", "#f5cca0"];

const WHITE = hex("#ffffff");
const SHAD_COL = hex("#05040b");

export const meta = {
  id: "critters/alchemy-flask",
  name: "Alchemy flask",
  category: "critters",
  tags: ["critter", "monster", "alchemy", "potion", "bottle", "acid", "poison", "laser", "skull", "shatter"],
  desc: "Runaway alchemy flask: levitates sloshing emerald-gold brew, pops cork to spit skull bubbles into starlight, hops leaving sizzling acid, sprays toxic laser, shatters.",
  size: [364, 192],
  origin: [116, 144],
  fps: 30,
  duration: 12.0,
  loop: false,
  bg: "ground",
  seed: 19,
  options: { palette: EMERALD },
};

// Stage timeline — every state sustains multiple clear beats/cycles
const T_IDLE_END  = 2.35; // 0.00..2.35s: 3 full levitating breathe + slosh + bubble cycles
const T_QUIRK_END = 5.15; // 2.35..5.15s: cork pop, 5 skull bubbles -> rainbow starlight, cork re-cap
const T_MOVE_END  = 7.55; // 5.15..7.55s: touchdown + 4 wide elastic hops leaving 4 distinct acid puddles
const T_ATK_END   = 10.05; // 7.55..10.05s: crimson boil & swell, cork blast, sustained toxic laser + poison mist blast
const T_END       = 12.0; // 10.05..12.00s: spiderweb cracks, shard explosion + emerald smoke dissipation

const X_IDLE = -72;
const X_ATK  = 24;
const HOP_COUNT = 4; // -72 -> -48 -> -24 -> 0 -> +24 (24px spacing!)
const IMPACT_X = 166;
const IMPACT_Y = -12;

// Hero flask proportions (commanding silhouette at 1x)
const R_BULB  = 16.4;
const NECK_W  = 6.2;
const NECK_Y0 = -13.6;
const NECK_Y1 = -22.2;
const RIM_W   = 8.6;
const RIM_H   = 2.6;

/** Crisp pixel starlight cross + diagonal rays in rich multi-color hues. */
function drawStarburst(p, x, y, r, colCore, colRay, diag = true) {
  const cx = Math.round(x), cy = Math.round(y), ri = Math.max(1, Math.round(r));
  for (let i = -ri; i <= ri; i++) {
    const c = Math.abs(i) <= 1 ? colCore : colRay;
    p.px(cx + i, cy, c);
    p.px(cx, cy + i, c);
  }
  if (diag && ri >= 3) {
    const rd = Math.max(1, Math.round(ri * 0.58));
    for (let i = -rd; i <= rd; i++) {
      if (i === 0) continue;
      p.px(cx + i, cy + i, colRay);
      p.px(cx + i, cy - i, colRay);
    }
  }
  p.px(cx, cy, WHITE);
}

/** Closed-form liquid droplets with motion-vector streak tails & floor splash! */
function drawDroplets(p, t, list, colTail, colBody, colHead, colSplash) {
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    const age = t - d.t0;
    if (age < 0 || age > d.maxLife) continue;
    const [x, y] = fly(d.x, d.y, d.vx, d.vy, age, d.g, d.drag);
    if (y >= 0) {
      const [px, py] = fly(d.x, d.y, d.vx, d.vy, Math.max(0, age - 0.045), d.g, d.drag);
      if (py < 0.5) {
        p.px(Math.round(px - 2), -1, colSplash);
        p.px(Math.round(px + 2), -1, colSplash);
        p.px(Math.round(px), 0, colHead);
      }
      continue;
    }
    const [vx, vy] = flyV(d.vx, d.vy, age, d.g, d.drag);
    const sp = Math.hypot(vx, vy) || 1;
    const ux = vx / sp, uy = vy / sp;
    const tailLen = Math.min(6.5, 1.0 + sp * 0.036);
    p.line(x - ux * tailLen, y - uy * tailLen, x - ux * 0.8, y - uy * 0.8, colTail);
    if (d.s > 1.1) p.circle(x, y, 1.1, colBody);
    p.px(Math.round(x), Math.round(y), colHead);
  }
}

/** Crisp pixel-art glossy pink-purple skull bubble ("粉紫色的骷髅形状气泡"). */
function drawSkullBubble(p, cx, cy, scale, SK, wobble = 0, popWarn = 0) {
  const rx = 7.6 * scale * (1 + wobble * 0.08);
  const ry = 6.8 * scale * (1 - wobble * 0.08);
  if (rx < 1.6) return;

  const jawW = rx * 0.56;
  const jawTop = cy + ry * 0.42;
  const jawBot = cy + ry * 0.96;

  p.glow(cx, cy, rx * 1.35, SK[3], 0.24 + popWarn * 0.25);

  const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
  const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(jawBot + 1);

  const eyeOffX = rx * 0.37;
  const eyeY = cy + ry * 0.04;
  const eyeRX = Math.max(1.25, rx * 0.24);
  const eyeRY = Math.max(1.35, ry * 0.28);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const dCranium = dx * dx + dy * dy;
      const inCranium = dCranium <= 1.0;
      const inJaw = y >= cy + ry * 0.24 && y <= jawBot && Math.abs(x - cx) <= jawW;
      const cheekIndent = y > cy + ry * 0.34 && Math.abs(x - cx) > jawW && dCranium > 0.72;
      if ((!inCranium && !inJaw) || cheekIndent) continue;

      if (y >= jawBot - 1.35 && Math.abs(x - cx) <= jawW - 0.6) {
        const toothSlot = Math.round(((x - (cx - jawW)) / (jawW * 2)) * 4);
        if (toothSlot === 1 || toothSlot === 3) {
          p.px(x, y, SK[1]);
          continue;
        }
      }

      const dlx = (x - (cx - eyeOffX)) / eyeRX;
      const drx = (x - (cx + eyeOffX)) / eyeRX;
      const dey = (y - eyeY) / eyeRY;
      if (dlx * dlx + dey * dey <= 1.0 || drx * drx + dey * dey <= 1.0) {
        p.px(x, y, dCranium < 0.4 ? SK[0] : SK[1]);
        continue;
      }

      if (Math.abs(x - cx) <= 0.75 && y >= cy + ry * 0.26 && y <= cy + ry * 0.48) {
        p.px(x, y, SK[0]);
        continue;
      }

      const onCraniumRim = inCranium && dCranium > 0.74 && y < jawTop + 1;
      const onJawRim = !inCranium && (Math.abs(Math.abs(x - cx) - jawW) < 1.05 || y >= jawBot - 0.9);
      let col;
      if (popWarn > 0.45 && ((x + y) & 1) === 0) {
        col = SK[6];
      } else if (onCraniumRim || onJawRim) {
        col = dx + dy < -0.25 ? SK[5] : SK[4];
      } else if (dx < -0.24 && dy < -0.26 && dCranium < 0.56) {
        col = SK[6];
      } else if (dy < -0.15) {
        col = SK[3];
      } else {
        col = SK[2];
      }
      p.px(x, y, col);
    }
  }
  if (rx >= 4.5) {
    p.px(Math.round(cx - rx * 0.46), Math.round(cy - ry * 0.46), WHITE);
    p.px(Math.round(cx - rx * 0.34), Math.round(cy - ry * 0.54), SK[6]);
  }
}

/** Alchemist's cork-stopper wizard hat ("长着软木塞帽子"): plug + wide brim + buckled crown. */
function drawCorkHat(p, cx, cy, angle, scale, CK, GD) {
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const wPlugBot = 4.6 * scale, wPlugTop = 5.8 * scale;
  const wBrim = 10.2 * scale, wTip = 3.2 * scale;
  const hBot = 3.4 * scale, hTop = -9.4 * scale;
  const bound = Math.ceil(13 * scale);

  for (let dy = -bound; dy <= bound; dy++) {
    for (let dx = -bound; dx <= bound; dx++) {
      const lx = dx * ca + dy * sa;
      const ly = -dx * sa + dy * ca;
      if (ly < hTop || ly > hBot) continue;

      let halfW = 0;
      let zone = 0;
      let bentLx = lx;

      if (ly >= 0.4 * scale) {
        const u = (ly - 0.4 * scale) / (hBot - 0.4 * scale);
        halfW = lerp(wPlugTop, wPlugBot, u);
        zone = 0;
      } else if (ly >= -1.4 * scale) {
        halfW = wPlugTop + 0.8 * scale;
        zone = 1;
      } else if (ly >= -3.8 * scale) {
        const u = (-1.4 * scale - ly) / (2.4 * scale);
        halfW = lerp(wBrim * 0.88, wBrim, Math.sin(u * Math.PI));
        zone = 2;
      } else {
        const u = (-3.8 * scale - ly) / (-3.8 * scale - hTop);
        bentLx = lx + u * u * 2.2 * scale;
        halfW = lerp(wPlugTop * 1.15, wTip, ease.outQuad(u));
        zone = 3;
      }

      if (Math.abs(bentLx) > halfW) continue;
      const nx = bentLx / Math.max(0.8, halfW);
      const outline = Math.abs(bentLx) > halfW - 1.05 || ly < hTop + 0.95 || ly > hBot - 0.95;
      const pore = ((Math.round(bentLx * 1.4) * 19 + Math.round(ly * 1.6) * 31) & 15) === 0;

      let col;
      if (zone === 1) {
        if (Math.abs(bentLx) < 1.6 * scale) col = GD[5];
        else col = nx < -0.25 ? GD[4] : nx < 0.35 ? GD[3] : GD[1];
      } else if (outline) {
        col = nx < -0.25 ? CK[2] : CK[0];
      } else if (pore) {
        col = CK[1];
      } else if (zone === 2 && ly < -2.4 * scale && nx < 0.25) {
        col = CK[5];
      } else if (nx < -0.35) {
        col = CK[5];
      } else if (nx < 0.18) {
        col = CK[3];
      } else if (nx < 0.62) {
        col = CK[2];
      } else {
        col = CK[1];
      }
      p.px(Math.round(cx + dx), Math.round(cy + dy), col);
    }
  }
}

/** Crisp, elongated glowing crystal-glass shard with razor highlight & potion residue. */
function drawCrystalShard(p, cx, cy, len, wid, ang, colBody, colEdge, colCore, glowCol) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const r = Math.ceil(Math.max(len, wid) + 1);
  if (glowCol) p.glow(cx, cy, len * 1.15, glowCol, 0.20);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const u = dx * ca + dy * sa;
      const v = -dx * sa + dy * ca;
      const maxV = u < 0 ? wid * (1 + u / len) : wid * (1 - u / (len * 1.15));
      if (maxV <= 0 || Math.abs(v) > maxV) continue;
      const isEdge = Math.abs(v) > maxV - 0.95 || Math.abs(u) > len * 0.72;
      const col = u < -len * 0.15 && Math.abs(v) < 0.8 ? colCore : isEdge ? colEdge : colBody;
      p.px(Math.round(cx + dx), Math.round(cy + dy), col);
    }
  }
}

/** Whipped multi-pixel fluid splash stream with beaded droplets at tip ("魔药喷射时的流体飞溅线"). */
function drawFluidWhip(p, x0, y0, x1, y1, cx, cy, progress, thick, colOuter, colMid, colCore) {
  const u0 = clamp(progress - 0.52, 0, 1);
  const u1 = clamp(progress, 0, 1);
  if (u1 <= u0 + 0.02) return;
  const steps = 18;
  let tipX = x0, tipY = y0;
  // Pass 1: rich dark/mid liquid sheath
  for (let i = 0; i <= steps; i++) {
    const u = lerp(u0, u1, i / steps);
    const inv = 1 - u;
    const x = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
    const y = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
    const headFrac = i / steps;
    const rad = thick * Math.sin(headFrac * Math.PI * 0.85 + 0.15);
    if (rad >= 0.75) p.circle(x, y, rad + 0.55, colOuter);
    else p.px(Math.round(x), Math.round(y), colMid);
    if (i === steps) { tipX = x; tipY = y; }
  }
  // Pass 2: luminous potion core & specular liquid crest
  for (let i = 0; i <= steps; i++) {
    const u = lerp(u0, u1, i / steps);
    const inv = 1 - u;
    const x = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
    const y = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
    const headFrac = i / steps;
    const rad = thick * Math.sin(headFrac * Math.PI * 0.85 + 0.15);
    if (rad >= 0.75) p.circle(x, y, Math.max(0.7, rad * 0.58), headFrac > 0.55 ? colCore : colMid);
    else p.px(Math.round(x), Math.round(y), colCore);
  }
  const dx = x1 - cx, dy = y1 - cy, d = Math.hypot(dx, dy) || 1;
  const bx = tipX + (dx / d) * (2.8 + progress * 5.0);
  const by = tipY + (dy / d) * (2.8 + progress * 5.0);
  p.circle(bx, by, 1.5, colMid);
  p.px(Math.round(bx), Math.round(by), WHITE);
}

export function create(opts = {}) {
  const seed = opts.seed ?? meta.seed;
  const EM = fit(opts.palette ?? EMERALD, 7);
  const isCustom = opts.palette && opts.palette !== EMERALD;
  const tint = (ramp, amt) => (isCustom ? ramp.map((c, i) => mix(c, EM[Math.min(6, i)], amt)) : ramp);

  const GD = fit(tint(GOLD, 0.25), 7);
  const SK = fit(tint(SKULL, 0.2), 7);
  const RG = fit(tint(RAGE, 0.22), 7);
  const AC = fit(tint(ACID, 0.28), 7);
  const GL = fit(tint(GLASS, 0.2), 6);
  const CK = fit(CORK, 6);

  const STAR_HUES = isCustom
    ? [EM[5], EM[4], GD[4], SK[4], GL[4]]
    : [hex("#ffe448"), hex("#42f5ff"), hex("#ff4cd8"), hex("#58ff9a"), hex("#b570ff")];

  // ── Precomputed Stage 2 Skull Bubbles & Cork Pop Sparks ───────────────────────
  const rngQuirk = new Rng(seed + 101);
  const skullBubbles = Array.from({ length: 5 }, (_, i) => {
    const t0 = 2.58 + i * 0.37;
    const life = 0.74 + rngQuirk.range(-0.04, 0.06);
    const driftX = (i % 2 === 0 ? -1 : 1) * rngQuirk.range(6, 17) + rngQuirk.range(-3, 3);
    const riseH = rngQuirk.range(36, 54);
    const stars = Array.from({ length: 9 }, (__, k) => {
      const a = (k / 9) * TAU + rngQuirk.range(-0.18, 0.18);
      return {
        ang: a,
        spd: rngQuirk.range(24, 48),
        col: STAR_HUES[(k + i) % STAR_HUES.length],
        sz: rngQuirk.range(2.8, 4.6),
        diag: (k & 1) === 0,
      };
    });
    return {
      t0,
      tPop: t0 + life,
      driftX,
      riseH,
      wobbleFreq: rngQuirk.range(9.5, 13.5),
      wobblePhase: rngQuirk.range(0, TAU),
      scale: rngQuirk.range(0.96, 1.15),
      stars,
    };
  });

  const corkPopSparks = Array.from({ length: 22 }, (_, i) => {
    const a = -Math.PI / 2 + rngQuirk.range(-1.18, 1.18);
    const s = rngQuirk.range(28, 72);
    return {
      t0: 2.51 + rngQuirk.range(0, 0.03),
      life: rngQuirk.range(0.28, 0.50),
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      col: i % 3 === 0 ? GD[5] : SK[5],
    };
  });

  // ── Precomputed Stage 3 Hops & Acid Splash Droplets ───────────────────────────
  const hopData = [];
  const hopDroplets = [];
  const rngHop = new Rng(seed + 211);
  for (let i = 0; i < HOP_COUNT; i++) {
    const hs = 5.40 + i * 0.52;
    const he = hs + 0.52;
    const airEnd = hs + 0.36;
    const x0 = lerp(X_IDLE, X_ATK, i / HOP_COUNT);
    const x1 = lerp(X_IDLE, X_ATK, (i + 1) / HOP_COUNT);
    const hopH = 30 + (i % 2) * 5;
    hopData.push({ i, hs, he, airEnd, x0, x1, hopH, puddleX: x1, landT: airEnd });

    for (let k = 0; k < 14; k++) {
      const a = -Math.PI / 2 + rngHop.range(-1.12, 1.12);
      const spd = rngHop.range(34, 86);
      hopDroplets.push({
        t0: airEnd + rngHop.range(0, 0.03),
        maxLife: 0.72,
        x: x1 + rngHop.range(-4.5, 4.5),
        y: -2.0,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 8,
        g: 210,
        drag: 0.8,
        s: rngHop.chance(0.4) ? 1.4 : 1.0,
      });
    }
  }

  // ── Precomputed Stage 4 Toxic Laser Splash Streams, Droplets & Hit Stars ──────
  const rngAtk = new Rng(seed + 401);
  const rawCracks = makeCracks(rngAtk, 7, { len: [14, 34], maxY: 16, forks: 0.6 });
  // Offset cracks to IMPACT_X in local effect space so drawCracks needs zero Painter origin mutation!
  const impactCracks = rawCracks.map((c) => ({
    ...c,
    pts: c.pts.map(([x, y, d]) => [x + IMPACT_X, y + 1, d]),
    kids: c.kids.map((k) => k.map(([x, y, d]) => [x + IMPACT_X, y + 1, d])),
  }));

  const impactSpikeSets = [0, 1, 2].map((k) =>
    spikes(new Rng(seed + 420 + k * 19), 12, -Math.PI / 2, { len: [12, 22], w: [1.6, 2.4], fwd: 1.3, back: 0.0, jag: 0.65 })
  );

  // Sprite-Fusion broken-arc shockwave ring segments (never compass circles!)
  const makeRingSegs = (R, n) =>
    Array.from({ length: n }, (_, i) => ({
      a: (i / n) * TAU + R.range(-0.14, 0.14),
      gap: R.range(0.35, 0.72),
      dr: R.range(0.04, 0.24),
      w: R.range(0.8, 1.3),
    }));
  const ringSegs6 = makeRingSegs(new Rng(seed + 431), 6);
  const ringSegs8 = makeRingSegs(new Rng(seed + 449), 8);

  const laserDroplets = Array.from({ length: 110 }, (_, i) => {
    const fromSpout = i < 48;
    const t0 = 8.21 + rngAtk.range(0, 1.32);
    if (fromSpout) {
      const dir = rngAtk.sign();
      const a = dir * rngAtk.range(0.28, 1.05);
      const spd = rngAtk.range(54, 128);
      return {
        t0,
        maxLife: 0.85,
        x: X_ATK + 24 + rngAtk.range(-2, 4),
        y: -20 + rngAtk.range(-2.5, 2.5),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 14,
        g: 195,
        drag: 0.9,
        s: rngAtk.chance(0.45) ? 1.4 : 1.0,
      };
    }
    const a = -Math.PI / 2 + rngAtk.range(-1.32, 1.32);
    const spd = rngAtk.range(48, 136);
    return {
      t0,
      maxLife: 0.90,
      x: IMPACT_X + rngAtk.range(-12, 12),
      y: IMPACT_Y + rngAtk.range(-4, 6),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 18,
      g: 215,
      drag: 0.9,
      s: rngAtk.chance(0.48) ? 1.5 : 1.0,
    };
  });

  const spoutWhips = Array.from({ length: 28 }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const distX = rngAtk.range(28, 66);
    const liftY = side < 0 ? rngAtk.range(-32, -14) : rngAtk.range(8, 21);
    return {
      t0: 8.20 + (i / 28) * 1.26 + rngAtk.range(0, 0.03),
      dur: rngAtk.range(0.24, 0.34),
      dx: distX,
      dy: liftY,
      cx: distX * 0.48,
      cy: side < 0 ? liftY * 1.38 : liftY * 0.45,
      thick: rngAtk.range(1.3, 2.2),
    };
  });
  const impactWhips = Array.from({ length: 34 }, (_, i) => {
    const a = -Math.PI / 2 + rngAtk.range(-1.26, 1.26);
    const reach = rngAtk.range(26, 56);
    return {
      t0: 8.22 + (i / 34) * 1.28 + rngAtk.range(0, 0.03),
      dur: rngAtk.range(0.24, 0.36),
      dx: Math.cos(a) * reach,
      dy: Math.sin(a) * reach + 4,
      cx: Math.cos(a) * reach * 0.55,
      cy: Math.sin(a) * reach * 0.85 - 12,
      thick: rngAtk.range(1.4, 2.3),
    };
  });

  // ── Precomputed Stage 5 KO Shatter Shards, Splinters & Alchemical Embers ──────
  const T_SHATTER = 10.62;
  const rngShard = new Rng(seed + 607);
  const koStarSpikes = spikes(new Rng(seed + 603), 14, -Math.PI / 2, { len: [18, 30], w: [1.8, 2.6], fwd: 0.4, jag: 0.62 });

  const heroShards = Array.from({ length: 34 }, (_, i) => {
    const a = (i / 34) * TAU + rngShard.range(-0.1, 0.1);
    const spd = rngShard.range(48, 128);
    const startR = rngShard.range(3, R_BULB * 0.92);
    return {
      ox: Math.cos(a) * startR,
      oy: Math.sin(a) * startR,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd * 0.82 - rngShard.range(26, 62),
      len: rngShard.range(3.8, 7.6),
      wid: rngShard.range(1.4, 2.8),
      ang0: a + rngShard.range(-0.5, 0.5),
      spin: rngShard.sign() * rngShard.range(7, 16),
      tint: i % 4,
      life: rngShard.range(1.00, 1.26),
    };
  });

  const tinySplinters = Array.from({ length: 42 }, () => {
    const a = rngShard.range(0, TAU);
    const spd = rngShard.range(38, 118);
    return {
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd * 0.72 - rngShard.range(18, 48),
      life: rngShard.range(0.75, 1.20),
      gold: rngShard.chance(0.35),
    };
  });

  const koEmbers = Array.from({ length: 44 }, (_, i) => {
    const a = rngShard.range(0, TAU);
    const spd = rngShard.range(14, 68);
    return {
      delay: rngShard.range(0, 0.28),
      life: rngShard.range(0.62, 1.05),
      ox: Math.cos(a) * rngShard.range(2, 14),
      oy: Math.sin(a) * rngShard.range(2, 14),
      vx: Math.cos(a) * spd * 0.58,
      vy: Math.sin(a) * spd * 0.42 - rngShard.range(22, 52),
      gold: i % 3 === 0,
      star: i % 4 === 0,
    };
  });

  // Offscreen pixel grids: new Grid(x0, y0, w, h)
  const flaskGrid = new Grid(0, 0, 92, 92);
  const cloudGrid = new Grid(0, 0, 136, 118);
  const GW = 36, GH = 32, GCELL = 4;
  const fbmBufA = new Float32Array(GW * GH);
  const fbmBufB = new Float32Array(GW * GH);

  function bilerpGrid(buf, gx, gy) {
    const fx = gx / GCELL, fy = gy / GCELL;
    const ix = Math.max(0, Math.min(GW - 2, fx | 0));
    const iy = Math.max(0, Math.min(GH - 2, fy | 0));
    const ux = fx - ix, uy = fy - iy;
    const idx = iy * GW + ix;
    const a = buf[idx], b = buf[idx + 1];
    const c = buf[idx + GW], d = buf[idx + GW + 1];
    return a + (b - a) * ux + (c - a + (a - b - c + d) * ux) * uy;
  }

  return {
    draw(p, t) {
      if (t >= T_END) return;

      // ── 1. Choreograph Flask Monster Transform & State Parameters ──────────────
      let bx = X_IDLE;
      let by = -28;
      let sx = 1;
      let sy = 1;
      let tilt = 0;
      let bottleAlive = true;
      let corkAttached = true;
      let corkX = 0, corkY = 0, corkAng = 0, corkScale = 1, corkVisible = true;

      let sloshAngle = 0;
      let sloshAmp = 1.2;
      let rageMix = 0;
      let boilAmp = 0.25;
      let eyeMood = 0;
      let crackProgress = 0;

      if (t < T_IDLE_END) {
        // ── STAGE 1: IDLE (0.00..2.35s) — 3 sustained levitation + slosh + bubble cycles
        const cyc = (t / T_IDLE_END) * 3 * TAU;
        const bob = Math.sin(cyc);
        bx = X_IDLE + Math.sin(cyc * 0.5) * 2.2;
        by = -28 + bob * 4.2;
        sx = 1 + Math.sin(cyc + Math.PI * 0.5) * 0.045;
        sy = 1 - Math.sin(cyc + Math.PI * 0.5) * 0.045;
        tilt = Math.sin(cyc * 0.5) * 0.11;
        sloshAngle = -tilt * 1.45 + Math.sin(cyc - 0.55) * 0.24;
        sloshAmp = 1.65;
        boilAmp = 0.34 + 0.14 * (0.5 + 0.5 * bob);
      } else if (t < T_QUIRK_END) {
        // ── STAGE 2: ECO QUIRK (2.35..5.15s) — cork pops, 5 skull bubbles -> starlight, re-cap
        eyeMood = 1;
        const hover = Math.sin((t - T_IDLE_END) * 4.2);
        bx = X_IDLE;
        by = -27.5 + hover * 2.4;

        if (t < 2.51) {
          const u = seg(t, 2.35, 2.51);
          sx = lerp(1, 1.16, ease.inOutQuad(u));
          sy = lerp(1, 0.86, ease.inOutQuad(u));
          by += u * 2.6;
          boilAmp = 0.65;
        } else {
          const popKick = Math.max(0, 1 - (t - 2.51) / 0.22);
          let chug = 0;
          for (const sb of skullBubbles) {
            chug += bump(t, sb.t0 - 0.06, sb.t0 + 0.13);
          }
          const recapBump = bump(t, 4.94, 5.12);
          sx = 1 - popKick * 0.14 + chug * 0.09 + recapBump * 0.12;
          sy = 1 + popKick * 0.17 - chug * 0.08 - recapBump * 0.12;
          by -= popKick * 3.5 - recapBump * 2.5;
          tilt = Math.sin((t - 2.51) * 5.6) * 0.08;
          sloshAngle = Math.sin((t - 2.51) * 6.8) * 0.26;
          sloshAmp = 1.9;
          boilAmp = 0.55;
        }

        if (t >= 2.51 && t < 4.96) {
          corkAttached = false;
          if (t < 2.78) {
            const u = seg(t, 2.51, 2.78);
            corkX = bx + lerp(0, -21, ease.outCubic(u));
            corkY = by + NECK_Y1 + lerp(0, -18, ease.outBack(u, 1.6));
            corkAng = lerp(0, -0.78, ease.outCubic(u));
          } else if (t < 4.70) {
            const wt = t - 2.78;
            corkX = bx - 21 + Math.sin(wt * 4.6) * 2.4;
            corkY = by + NECK_Y1 - 15 + Math.sin(wt * 6.4) * 3.4;
            corkAng = -0.62 + Math.sin(wt * 5.2) * 0.22;
          } else {
            const u = seg(t, 4.70, 4.96);
            const arc = Math.sin(u * Math.PI) * -16;
            corkX = lerp(bx - 21, bx, ease.inOutQuad(u));
            corkY = lerp(by + NECK_Y1 - 15, by + NECK_Y1, ease.inQuad(u)) + arc;
            corkAng = lerp(-0.62, 0, ease.outBack(u, 1.3));
          }
        }
      } else if (t < T_MOVE_END) {
        // ── STAGE 3: MOVE (5.15..7.55s) — touchdown + 4 wide Q-elastic hops leaving 4 acid puddles
        if (t < 5.40) {
          const u = seg(t, 5.15, 5.40);
          bx = X_IDLE;
          by = lerp(-27.5, -R_BULB + 1.5, ease.inQuad(u));
          const sq = bump(t, 5.28, 5.40);
          sx = 1 + sq * 0.22;
          sy = 1 - sq * 0.20;
          sloshAmp = 1.8;
        } else {
          const h = hopData.find((d) => t >= d.hs && t < d.he) ?? hopData[HOP_COUNT - 1];
          if (t < h.airEnd) {
            const u = seg(t, h.hs, h.airEnd);
            bx = lerp(h.x0, h.x1, ease.inOutSine(u));
            const arc = 4 * u * (1 - u);
            by = -R_BULB + 1.0 - arc * h.hopH;
            const vyNorm = 1 - 2 * u;
            const stretch = Math.abs(vyNorm) * 0.20;
            sx = 1 - stretch * 0.72;
            sy = 1 + stretch;
            tilt = lerp(0.24, -0.20, u);
            sloshAngle = lerp(-0.42, 0.40, u);
            sloshAmp = 2.2;
          } else {
            const u = seg(t, h.airEnd, h.he);
            bx = h.x1;
            const sp = (1 - u) * Math.sin(u * Math.PI * 2.2);
            sx = 1 + 0.28 * (1 - u) * Math.cos(u * Math.PI * 1.5);
            sy = 1 - 0.25 * (1 - u) * Math.cos(u * Math.PI * 1.5);
            by = -R_BULB * sy + 1.2 - Math.max(0, sp) * 2.4;
            tilt = -0.14 * (1 - u);
            sloshAngle = Math.sin(u * TAU * 1.5) * 0.36 * (1 - u);
            sloshAmp = 2.5 * (1 - 0.4 * u);
          }
          boilAmp = 0.48;
        }
      } else if (t < T_ATK_END) {
        // ── STAGE 4: ATTACK (7.55..10.05s) — crimson boil & swell -> cork blast -> toxic laser deluge
        bx = X_ATK;
        if (t < 8.20) {
          eyeMood = 2;
          const u = seg(t, 7.55, 8.20);
          rageMix = smooth(0.0, 0.62, u);
          const swell = 1 + ease.inQuad(u) * 0.36 + Math.sin(t * 50) * 0.045 * u;
          sx = swell * (1 + Math.sin(t * 58) * 0.05 * u);
          sy = swell * (1 - Math.sin(t * 58) * 0.05 * u);
          const shk = u * u * 3.0;
          bx = X_ATK + noise(t * 42, seed + 5) * shk;
          by = lerp(-R_BULB + 1.2, -23, ease.outCubic(u)) + noise(t * 46, seed + 13) * shk;
          tilt = noise(t * 32, seed + 21) * 0.18 * u;
          sloshAngle = Math.sin(t * 36) * 0.42 * u;
          sloshAmp = 2.8 * u + 1.0;
          boilAmp = 1.0;
        } else if (t < 9.62) {
          eyeMood = 2;
          corkAttached = false;
          rageMix = 1.0;
          boilAmp = 1.0;

          const uStart = seg(t, 8.20, 8.33);
          const surge =
            bump(t, 8.20, 8.44) * 1.0 +
            bump(t, 8.64, 8.88) * 0.78 +
            bump(t, 9.08, 9.32) * 0.85;
          tilt = lerp(0.1, 1.36, ease.outBack(uStart, 1.35));
          const recoil = surge * 4.5 + Math.sin(t * 52) * 1.0;
          bx = X_ATK - recoil + 4;
          by = -22 + noise(t * 44, seed + 31) * 1.2;
          sx = 1.10 - surge * 0.09;
          sy = 1.15 + surge * 0.11;
          sloshAmp = 2.6;

          const ct = t - 8.20;
          if (ct < 1.32) {
            const cb = bounce(X_ATK + 20, -28, 128, -96, ct, 290, -2, 0.46);
            corkX = cb.x;
            corkY = cb.y;
            corkAng = 1.2 + (cb.rest ? 4.8 : ct * 15.5);
            corkScale = 0.94;
          } else {
            corkVisible = false;
          }
        } else {
          eyeMood = 3;
          corkAttached = false;
          corkVisible = false;
          const u = seg(t, 9.62, 10.05);
          rageMix = 1 - smooth(0.15, 0.92, u);
          tilt = lerp(1.36, 0.04, ease.outBack(u, 1.15));
          bx = lerp(X_ATK - 1, X_ATK, ease.outQuad(u));
          by = lerp(-22, -25, ease.inOutSine(u));
          const sw = spring(u, 2.2, 4.0);
          sx = 1 + sw * 0.10;
          sy = 1 - sw * 0.10;
          sloshAngle = (1 - u) * Math.sin(t * 20) * 0.36;
          sloshAmp = 1.6;
          boilAmp = lerp(0.8, 0.35, u);
        }
      } else {
        // ── STAGE 5: KO (10.05..12.00s) — spiderweb fractures -> shatter + emerald smoke volatilization
        eyeMood = 3;
        corkAttached = false;
        corkVisible = false;
        bx = X_ATK;
        if (t < T_SHATTER) {
          const u = seg(t, 10.05, T_SHATTER);
          crackProgress = ease.inQuad(u);
          const shk = 0.7 + u * 3.4;
          bx = X_ATK + noise(t * 58, seed + 71) * shk;
          by = -25 - ease.inQuad(u) * 3.5 + noise(t * 62, seed + 77) * shk;
          const swell = 1 + ease.inCubic(u) * 0.20;
          sx = swell * (1 + Math.sin(t * 66) * 0.045 * u);
          sy = swell * (1 - Math.sin(t * 66) * 0.045 * u);
          tilt = Math.sin(t * 42) * 0.13 * u;
          boilAmp = 0.9;
        } else {
          bottleAlive = false;
        }
      }

      // ── 2. Ground Layer: 4 Distinct Sizzling & Smoking Acid Puddles + Impact Crater ──
      for (const h of hopData) {
        if (t < h.landT) continue;
        const age = t - h.landT;
        const fade = t < 10.45 ? 1 : 1 - smooth(10.45, 11.78, t);
        if (fade <= 0.02) continue;

        const spread = ease.outBack(clamp(age / 0.20, 0, 1), 1.35);
        const pw = 8.4 * spread * fade; // ~16.8px wide vs 24px spacing -> 4 clearly separated puddles!
        if (pw < 1.2) continue;
        const px = h.puddleX;

        p.ellipse(px, 1, pw + 1.4, 2.5 * fade, AC[0]);
        p.ellipse(px, 1, pw, 1.9 * fade, AC[2]);
        p.ellipse(px, 1, pw * 0.72, 1.3 * fade, AC[4]);
        if (fade > 0.35) {
          p.line(px - pw * 0.44, 1, px + pw * 0.44, 1, AC[5]);
        }
        p.glow(px, 0, pw * 1.5, AC[4], 0.30 * fade);

        if (age < 0.22) {
          const cu = age / 0.22;
          const cw = lerp(3, pw * 1.15, ease.outQuad(cu));
          const ch = Math.sin(cu * Math.PI) * 8.5;
          for (let k = -2; k <= 2; k++) {
            const sxk = px + (k / 2) * cw;
            const syk = -ch * (1 - Math.abs(k) * 0.16);
            p.line(px + k * 2, 0, sxk, syk, AC[4]);
            p.px(Math.round(sxk), Math.round(syk), AC[6]);
          }
        }

        // Glossy sizzling acid blisters using critters/_lib bubble!
        for (let b = 0; b < 3; b++) {
          const bc = (age * 3.1 + b * 0.37 + h.i * 0.23) % 1;
          const bbx = px + (rand(seed, h.i * 19 + b, Math.floor(age * 3.1 + b * 0.37)) - 0.5) * pw * 1.35;
          if (bc < 0.72) {
            const br = (0.8 + bc * 1.2) * fade;
            bubble(p, bbx, -0.5, br, [WHITE, AC[5], AC[3], AC[1]], fade);
          } else if (fade > 0.35) {
            const pu = (bc - 0.72) / 0.28;
            p.px(Math.round(bbx - pu * 2), Math.round(-1 - pu * 3.5), AC[5]);
            p.px(Math.round(bbx + pu * 2), Math.round(-1 - pu * 3.0), AC[5]);
          }
        }

        // Volumetric curling fluorescent-green corrosive smoke plumes ("滋滋冒烟")
        if (fade > 0.18) {
          for (let w = 0; w < 2; w++) {
            const wc = (age * 1.55 + w * 0.5 + h.i * 0.19) % 1;
            const wx0 = px + (w === 0 ? -pw * 0.36 : pw * 0.34);
            const hMax = (22 + w * 6) * fade;
            const wyTop = -2 - wc * hMax;
            const steps = 9;
            for (let s = 0; s < steps; s++) {
              const su = s / steps;
              const yw = lerp(-1, wyTop, su);
              const sway = Math.sin(t * 7.5 + su * 4.5 + h.i * 2.1 + w * 3.1) * (1.2 + su * 2.8);
              const xw = wx0 + sway;
              const puffFade = (1 - wc * 0.60) * (1 - su * 0.40) * fade;
              if (puffFade < 0.18) continue;
              const col = su < 0.35 ? AC[5] : su < 0.72 ? AC[3] : AC[1];
              p.px(Math.round(xw), Math.round(yw), col);
              if (su > 0.18 && su < 0.78 && puffFade > 0.36) {
                p.px(Math.round(xw + (s & 1 ? 1 : -1)), Math.round(yw), AC[2]);
              }
            }
          }
        }
      }

      drawDroplets(p, t, hopDroplets, AC[2], AC[4], AC[6], AC[5]);

      // Attack target corrosive crater & glowing fractures on floor
      if (t >= 8.23 && t < 11.78) {
        const cIn = smooth(8.23, 8.46, t);
        const cFade = t < 10.25 ? 1 : 1 - smooth(10.25, 11.78, t);
        const ca = cIn * cFade;
        if (ca > 0.02) {
          const grow = clamp((t - 8.23) / 0.26, 0, 1);
          const heatK = t < 9.65 ? 1 : 1 - smooth(9.65, 10.85, t);
          drawCracks(
            p,
            impactCracks,
            (c) => c.len * grow,
            (d) => clamp(1 - d / 32, 0, 1) * heatK,
            [SK[6], SK[5], AC[4], SK[3]],
            SK[0],
            SK[2],
            ca
          );
          const cw = 28 * cIn * (0.68 + 0.32 * cFade);
          p.ellipse(IMPACT_X, 1, cw + 2, 3.0 * ca, SK[0]);
          p.ellipse(IMPACT_X, 1, cw, 2.2 * ca, SK[2]);
          p.ellipse(IMPACT_X, 1, cw * 0.74, 1.5 * ca, AC[3]);
          p.ellipse(IMPACT_X, 1, cw * 0.44, 1.0 * ca, SK[5]);
          p.glow(IMPACT_X, 0, Math.min(34, cw * 1.25), SK[4], 0.36 * ca);
        }
      }

      if (bottleAlive) {
        const hgt = clamp((-by - R_BULB) / 48, 0, 1);
        shadow(p, bx, 2, lerp(15.5, 8.5, hgt) * sx, lerp(3.2, 1.8, hgt), SHAD_COL, lerp(0.55, 0.26, hgt));
        const underCol = rageMix > 0.45 ? RG[4] : EM[4];
        p.glow(bx, 1, lerp(18, 9, hgt), underCol, lerp(0.24, 0.10, hgt));
      }

      // ── 3. Render Hero Transparent Glass Flask Monster onto Pixel Grid ─────────
      if (bottleAlive) {
        flaskGrid.clear();
        const gcx = 46, gcy = 52;
        const ca = Math.cos(-tilt), sa = Math.sin(-tilt);
        const invSx = 1 / sx, invSy = 1 / sy;

        const gravComp = tilt * 0.72;
        const effSlosh = sloshAngle - gravComp;
        const sSin = Math.sin(effSlosh), sCos = Math.cos(effSlosh);

        const fillLevel = lerp(3.2, 5.2, rageMix) + Math.sin(t * 4.5) * 0.6;
        const LCol = rageMix < 0.2 ? EM : rageMix > 0.8 ? RG : EM.map((c, i) => mix(c, RG[i], rageMix));
        const SCol = rageMix < 0.2 ? GD : rageMix > 0.8 ? SK : GD.map((c, i) => mix(c, SK[i], rageMix));
        const LInner = LCol.map((c) => mix(c, GL[4], 0.36));
        const SInner = SCol.map((c) => mix(c, GL[4], 0.36));

        const bound = Math.min(41, Math.ceil(26 * Math.max(sx, sy)));
        for (let py = gcy - bound; py <= gcy + bound; py++) {
          for (let px = gcx - bound; px <= gcx + bound; px++) {
            const dx = px - gcx, dy = py - gcy;
            const lx = (dx * ca - dy * sa) * invSx;
            const ly = (dx * sa + dy * ca) * invSy;

            const dBulb = Math.hypot(lx, ly);
            const inBulb = dBulb <= R_BULB;
            const inNeck = ly >= NECK_Y1 && ly <= NECK_Y0 + 3.6 && Math.abs(lx) <= NECK_W;
            const inRim = ly >= NECK_Y1 - RIM_H && ly <= NECK_Y1 + 0.9 && Math.abs(lx) <= RIM_W;
            if (!inBulb && !inNeck && !inRim) continue;

            let isOuterEdge = false;
            let isInnerGlass = false;
            if (inRim) {
              isOuterEdge = Math.abs(lx) >= RIM_W - 1.05 || ly <= NECK_Y1 - RIM_H + 0.95 || (ly >= NECK_Y1 - 0.1 && Math.abs(lx) > NECK_W);
              isInnerGlass = !isOuterEdge && Math.abs(lx) >= RIM_W - 2.0;
            } else if (inNeck && (!inBulb || ly < NECK_Y0 + 1.1)) {
              isOuterEdge = Math.abs(lx) >= NECK_W - 1.05;
              isInnerGlass = !isOuterEdge && Math.abs(lx) >= NECK_W - 1.95;
            } else {
              isOuterEdge = dBulb >= R_BULB - 1.12;
              isInnerGlass = !isOuterEdge && dBulb >= R_BULB - 2.25;
            }

            if (isOuterEdge) {
              let rcol;
              if (crackProgress > 0.5 && ((px + py) & 3) === 0) rcol = EM[5];
              else if (rageMix > 0.55) rcol = lx < -2 ? RG[5] : GL[3];
              else rcol = lx < -3 && ly < 2 ? GL[5] : lx < 4 ? GL[3] : GL[1];
              flaskGrid.set(px, py, rcol);
              continue;
            }

            const uPerp = lx * sCos - ly * sSin;
            const uGrav = lx * sSin + ly * sCos;
            const wave =
              Math.sin(uPerp * 0.30 + t * (5.2 + boilAmp * 14)) * sloshAmp * 0.9 +
              Math.cos(uPerp * 0.58 - t * (7.5 + boilAmp * 19)) * boilAmp * 1.4;
            const inLiquid = dBulb <= R_BULB - 1.2 && uGrav >= -fillLevel + wave;

            if (inLiquid) {
              const depth = uGrav - (-fillLevel + wave);
              if (depth < 1.35) {
                flaskGrid.set(px, py, depth < 0.62 ? LCol[6] : SCol[5]);
                continue;
              }
              if (crackProgress > 0.05) {
                const coreGlow = (1 - dBulb / R_BULB) * crackProgress;
                if (coreGlow > 0.52) {
                  flaskGrid.set(px, py, EM[6]);
                  continue;
                }
                flaskGrid.set(px, py, depth < 6 ? LCol[2] : LCol[1]);
                continue;
              }

              const strandPhase1 = Math.sin(ly * 0.36 + t * (3.6 + rageMix * 11)) * 5.6;
              const strandPhase2 = Math.cos(ly * 0.30 - t * (4.2 + rageMix * 13) + 1.8) * 6.2;
              const distRibbon1 = Math.abs(lx - strandPhase1);
              const distRibbon2 = Math.abs(lx - strandPhase2);

              let col;
              if (distRibbon1 < 1.65) {
                col = isInnerGlass ? SInner[5] : distRibbon1 < 0.75 ? SCol[5] : SCol[4];
              } else if (distRibbon2 < 1.45) {
                col = isInnerGlass ? SInner[4] : distRibbon2 < 0.65 ? SCol[4] : SCol[3];
              } else {
                const radial = dBulb / (R_BULB - 1.2);
                const highlight = lx < -2 && ly < 5 ? 0.18 : 0;
                const lum = clamp((1 - radial * 0.62) * 0.68 + highlight + (rageMix > 0.5 ? 0.16 : 0), 0, 1);
                const idx = lum > 0.76 ? 4 : lum > 0.52 ? 3 : lum > 0.28 ? 2 : 1;
                col = isInnerGlass ? LInner[idx] : LCol[idx];
              }
              flaskGrid.set(px, py, col);
            } else {
              const specCrescent =
                inBulb && dBulb > R_BULB * 0.58 && dBulb < R_BULB * 0.84 && lx < -3.2 && ly < -1.5;
              const neckSpec = inNeck && lx >= -NECK_W + 1.2 && lx <= -NECK_W + 2.3 && ly < NECK_Y0;
              if (specCrescent || neckSpec) {
                flaskGrid.set(px, py, GL[5]);
              } else if (isInnerGlass && lx < 0) {
                flaskGrid.set(px, py, GL[2]);
              } else if (rageMix > 0.42 && ((px ^ py) & 3) === 0 && inBulb) {
                flaskGrid.set(px, py, RG[1]);
              }
            }
          }
        }

        const nBub = rageMix > 0.4 ? 10 : 6;
        for (let b = 0; b < nBub; b++) {
          const spd = 0.85 + (b % 3) * 0.34 + boilAmp * 1.9;
          const cyc = (t * spd + b * 0.21) % 1;
          const blx = Math.sin(b * 2.4 + t * 3.1) * (R_BULB * 0.50 * (1 - cyc * 0.3));
          const bly = lerp(R_BULB * 0.68, -fillLevel + 1.2, cyc);
          if (Math.hypot(blx, bly) < R_BULB - 2.8) {
            const wx = gcx + (blx * sx * ca + bly * sy * sa);
            const wy = gcy + (-blx * sx * sa + bly * sy * ca);
            const br = rageMix > 0.5 ? (b % 2 === 0 ? 2 : 1) : (b % 3 === 0 ? 2 : 1);
            const rimC = rageMix > 0.5 ? RG[5] : GD[4];
            const hiC = rageMix > 0.5 ? RG[6] : WHITE;
            if (br >= 2) {
              for (let oy = -2; oy <= 2; oy++) {
                for (let ox = -2; ox <= 2; ox++) {
                  const d2 = ox * ox + oy * oy;
                  if (d2 <= 4 && d2 >= 2) flaskGrid.set(Math.round(wx + ox), Math.round(wy + oy), rimC);
                }
              }
              flaskGrid.set(Math.round(wx - 1), Math.round(wy - 1), hiC);
            } else {
              flaskGrid.set(Math.round(wx), Math.round(wy), rimC);
              flaskGrid.set(Math.round(wx), Math.round(wy - 1), hiC);
            }
          }
        }

        const blink =
          bump(t, 0.92, 1.05) > 0.5 ||
          bump(t, 2.02, 2.14) > 0.5 ||
          bump(t, 6.28, 6.39) > 0.5;
        const sockCol = rageMix > 0.5 ? RG[0] : EM[0];
        for (const side of [-1, 1]) {
          const elx = side * 5.0;
          const ely = 2.6;
          const ex = Math.round(gcx + (elx * sx * ca + ely * sy * sa));
          const ey = Math.round(gcy + (-elx * sx * sa + ely * sy * ca));
          if (blink) {
            for (let ox = -2; ox <= 2; ox++) flaskGrid.set(ex + ox, ey + 1, sockCol);
            flaskGrid.set(ex - 1, ey, GD[5]);
            flaskGrid.set(ex, ey, WHITE);
            flaskGrid.set(ex + 1, ey, GD[5]);
          } else if (eyeMood === 1) {
            // Happy "^ ^" quirk arcs with dark rim
            for (let ox = -1; ox <= 1; ox++) flaskGrid.set(ex + ox, ey + 1, sockCol);
            flaskGrid.set(ex - 1, ey, SK[6]);
            flaskGrid.set(ex, ey - 1, WHITE);
            flaskGrid.set(ex + 1, ey, SK[6]);
          } else if (eyeMood === 2) {
            // Fierce slanted crimson-white alchemy eyes!
            for (let oy = -2; oy <= 2; oy++)
              for (let ox = -2; ox <= 2; ox++)
                if (Math.abs(ox) + Math.abs(oy) <= 3) flaskGrid.set(ex + ox, ey + oy, sockCol);
            flaskGrid.set(ex - side, ey - 1, RG[5]);
            flaskGrid.set(ex, ey, WHITE);
            flaskGrid.set(ex + side, ey, WHITE);
            flaskGrid.set(ex, ey + 1, RG[6]);
          } else if (eyeMood === 3) {
            // Dizzy X eyes in KO!
            flaskGrid.set(ex - 1, ey - 1, EM[6]);
            flaskGrid.set(ex + 1, ey + 1, EM[6]);
            flaskGrid.set(ex - 1, ey + 1, EM[6]);
            flaskGrid.set(ex + 1, ey - 1, EM[6]);
            flaskGrid.set(ex, ey, WHITE);
          } else {
            // Crisp dark-rimmed luminous golden creature eyes!
            for (let oy = -2; oy <= 2; oy++)
              for (let ox = -1; ox <= 1; ox++)
                flaskGrid.set(ex + ox, ey + oy, sockCol);
            flaskGrid.set(ex - 2, ey, sockCol);
            flaskGrid.set(ex + 2, ey, sockCol);
            flaskGrid.set(ex, ey - 1, WHITE);
            flaskGrid.set(ex, ey, GD[5]);
            flaskGrid.set(ex, ey + 1, GD[4]);
          }
        }

        if (crackProgress > 0.02) {
          const nArms = 10;
          for (let c = 0; c < nArms; c++) {
            const baseA = (c / nArms) * TAU + 0.25;
            const maxR = (R_BULB - 0.5) * clamp(crackProgress * 1.28 - (c % 3) * 0.12, 0, 1);
            let cxp = gcx + Math.cos(baseA) * 1.5;
            let cyp = gcy + Math.sin(baseA) * 1.5;
            const steps = Math.ceil(maxR / 1.6);
            for (let s = 1; s <= steps; s++) {
              const jag = (rand(seed, c * 37 + s, 91) - 0.5) * 0.85;
              const nx = cxp + Math.cos(baseA + jag) * 1.75;
              const ny = cyp + Math.sin(baseA + jag) * 1.75;
              const ix = Math.round(nx), iy = Math.round(ny);
              flaskGrid.set(ix, iy, WHITE);
              flaskGrid.set(ix + 1, iy, crackProgress > 0.55 ? GD[5] : EM[5]);
              if (s === 5 && crackProgress > 0.42) {
                const fa = baseA + (c & 1 ? 0.68 : -0.68);
                for (let f = 1; f <= 4; f++) {
                  flaskGrid.set(
                    Math.round(nx + Math.cos(fa) * f * 1.6),
                    Math.round(ny + Math.sin(fa) * f * 1.6),
                    EM[6]
                  );
                }
              }
              cxp = nx;
              cyp = ny;
            }
          }
        }

        const auraCol = rageMix > 0.45 ? RG[4] : crackProgress > 0.2 ? EM[5] : EM[3];
        const auraR = Math.min(34, (R_BULB + 7) * Math.max(sx, sy));
        p.glow(bx, by, auraR, auraCol, 0.26 + rageMix * 0.24 + crackProgress * 0.28);

        // grid.draw(p, fade, dx, dy)!
        flaskGrid.draw(p, 1, Math.round(bx - gcx), Math.round(by - gcy));

        if (crackProgress > 0.42) {
          const rayAmt = smooth(0.42, 0.98, crackProgress);
          star(p, bx, by, koStarSpikes, 0.45 + rayAmt * 0.72, 0.48, [EM[3], EM[5], GD[5], WHITE], rayAmt * 0.85, 2.0);
          if (crackProgress > 0.72) {
            const brk = (crackProgress - 0.72) / 0.28;
            brokenRing(p, bx, by, R_BULB * sx * (1.05 + brk * 0.55), 1.6, ringSegs6, brk * 0.75, GD[5], WHITE, 0.9, 1, 1);
          }
        }

        if (t >= 7.58 && t < 8.20) {
          const bu = seg(t, 7.58, 8.20);
          if (bu > 0.22) {
            const pr = ((t - 7.58) * 3.8) % 1;
            brokenRing(p, bx, by, R_BULB * sx * (0.98 + pr * 0.75), 1.6, ringSegs6, 0.25 + pr * 0.7, RG[5], RG[3], 1 - pr * 0.5, 1, 1);
          }
          const neckTopX = bx + Math.sin(tilt) * (-NECK_Y1 * sy);
          const neckTopY = by + Math.cos(tilt) * (NECK_Y1 * sy);
          for (const sgn of [-1, 1]) {
            const jLen = (6 + bu * 12) * (0.7 + 0.3 * Math.sin(t * 48 + sgn));
            p.line(neckTopX + sgn * 5, neckTopY, neckTopX + sgn * (5 + jLen), neckTopY - 3 - bu * 4, RG[5]);
            p.px(Math.round(neckTopX + sgn * (5 + jLen)), Math.round(neckTopY - 3 - bu * 4), WHITE);
          }
        }

        if (t < T_IDLE_END) {
          for (let m = 0; m < 3; m++) {
            const mc = (t * 0.75 + m * 0.33) % 1;
            const mx = bx + Math.sin(t * 3.2 + m * 2.1) * (6 + mc * 6);
            const my = by + NECK_Y1 - 9 - mc * 18;
            if (mc < 0.85) {
              p.px(Math.round(mx), Math.round(my), m === 0 ? GD[5] : EM[5]);
            }
          }
        }

        if (corkAttached && corkVisible) {
          const cx = bx - (-NECK_Y1 * sy) * Math.sin(-tilt);
          const cy = by - (-NECK_Y1 * sy) * Math.cos(-tilt);
          drawCorkHat(p, cx, cy, tilt, (sx + sy) * 0.5, CK, GD);
        }
      }

      if (!corkAttached && corkVisible) {
        drawCorkHat(p, corkX, corkY, corkAng, corkScale, CK, GD);
      }

      // ── 4. Stage 2 Overlay: Cork "POP!" + 5 Pink-Purple Skull Bubbles -> Rainbow Starlight ──
      if (t >= 2.48 && t < 5.20) {
        if (t >= 2.51 && t < 2.74) {
          const pu = seg(t, 2.51, 2.74);
          const neckY = by + NECK_Y1 - 2;
          brokenRing(p, bx, neckY, lerp(3, 13, ease.outExpo(pu)), 1.6, ringSegs6, 0.2 + pu * 0.75, WHITE, SK[5], 1 - pu * 0.4, 0.75, 1);
          if (pu < 0.45) p.circle(bx, neckY, lerp(4.5, 1.0, pu / 0.45), SK[6]);
        }
        for (const sp of corkPopSparks) {
          const age = t - sp.t0;
          if (age < 0 || age > sp.life) continue;
          const [sx0, sy0] = fly(X_IDLE, -50, sp.vx, sp.vy, age, 95, 2.2);
          p.px(Math.round(sx0), Math.round(sy0), age < sp.life * 0.4 ? WHITE : sp.col);
        }

        if (t >= 4.95 && t < 5.14) {
          const cu = seg(t, 4.95, 5.14);
          const ny = by + NECK_Y1;
          for (let k = 0; k < 4; k++) {
            const a = -Math.PI * 0.15 - (k / 3) * Math.PI * 0.7;
            const d = lerp(4, 13, ease.outQuad(cu));
            drawStarburst(p, bx + Math.cos(a) * d, ny + Math.sin(a) * d, 2 * (1 - cu * 0.5), WHITE, GD[4], false);
          }
        }

        for (const sb of skullBubbles) {
          if (t < sb.t0) continue;
          const mouthX = bx;
          const mouthY = by + NECK_Y1 - 2;
          const popX = X_IDLE + sb.driftX;
          const popY = -50 - sb.riseH;

          if (t < sb.tPop) {
            const u = seg(t, sb.t0, sb.tPop);
            const grow = smooth(0, 0.18, u);
            const sway = Math.sin(u * Math.PI * 2.1 + sb.wobblePhase) * 4.5 * u;
            const sxp = lerp(mouthX, popX, ease.outSine(u)) + sway;
            const syp = lerp(mouthY, popY, ease.outQuad(u));
            const wob = Math.sin(t * sb.wobbleFreq + sb.wobblePhase);
            const warn = smooth(0.80, 1.0, u);
            drawSkullBubble(p, sxp, syp, sb.scale * (0.38 + 0.66 * grow) * (1 + warn * 0.16), SK, wob, warn);
          } else if (t < sb.tPop + 0.58) {
            const bu = seg(t, sb.tPop, sb.tPop + 0.58);
            if (bu < 0.24) {
              const ru = bu / 0.24;
              brokenRing(p, popX, popY, lerp(4, 15, ease.outExpo(ru)), 1.5, ringSegs6, 0.35 + ru * 0.6, SK[6], SK[4], 1 - ru * 0.4, 1, 1);
              sparkle(p, popX, popY, Math.round(lerp(5, 2, ru)), GD[5], WHITE, 0.5);
            }
            p.glow(popX, popY, lerp(18, 5, bu), SK[4], (1 - bu) * 0.36);

            for (let k = 0; k < sb.stars.length; k++) {
              const st = sb.stars[k];
              const distR = ease.outCubic(bu) * st.spd * 0.52;
              const stx = popX + Math.cos(st.ang) * distR;
              const sty = popY + Math.sin(st.ang) * distR + bu * bu * 7;
              const twinkle = 0.58 + 0.42 * Math.sin(t * 36 + k * 2.1);
              const rad = st.sz * (1 - bu * 0.68) * twinkle;
              if (rad >= 1.1) {
                drawStarburst(p, stx, sty, rad, WHITE, st.col, st.diag);
                p.glow(stx, sty, 4.5, st.col, 0.22 * (1 - bu));
              } else if (bu < 0.88) {
                p.px(Math.round(stx), Math.round(sty), st.col);
              }
            }
          }
        }
      }

      // ── 5. Stage 4 Overlay: High-Pressure Toxic Laser Torrent + Fluid Whips + FBM Poison Blast ──
      if (t >= 8.20 && t < 10.12) {
        const beamOn = t < 9.62;
        const spX = bx + Math.sin(tilt) * ((-NECK_Y1 + 2) * sy);
        const spY = by - Math.cos(tilt) * ((-NECK_Y1 + 2) * sy);

        // 5A. Organic Pixel-Art FBM Corrosive Poison-Mist Cloud ("腐蚀命中的毒雾炸裂结果特效")
        if (t >= 8.23) {
          const mIn = smooth(8.23, 8.38, t);
          const mOut = 1 - smooth(9.60, 10.10, t);
          const mEnv = mIn * mOut;

          if (mEnv > 0.03) {
            cloudGrid.clear();
            const ccx = 68, ccy = 88;
            const floorGY = ccy + 4;
            const riseShift = t > 9.55 ? (t - 9.55) * 26 : 0;
            const maxRX = 46 * (0.45 + 0.55 * mIn) * (1 + (1 - mOut) * 0.22);
            const maxRY = 50 * (0.40 + 0.60 * mIn) * (1 + (1 - mOut) * 0.26);

            const x0 = Math.max(2, Math.floor(ccx - maxRX - 6));
            const x1 = Math.min(cloudGrid.w - 3, Math.ceil(ccx + maxRX + 6));
            const y0 = Math.max(2, Math.floor(ccy - maxRY - 12 - riseShift));
            const y1 = Math.min(cloudGrid.h - 2, floorGY + 2);

            const cx0 = Math.max(0, (x0 / GCELL) | 0), cx1 = Math.min(GW - 1, ((x1 / GCELL) | 0) + 2);
            const cy0 = Math.max(0, (y0 / GCELL) | 0), cy1 = Math.min(GH - 1, ((y1 / GCELL) | 0) + 2);
            for (let cj = cy0; cj <= cy1; cj++) {
              const gy = cj * GCELL;
              for (let ci = cx0; ci <= cx1; ci++) {
                const gx = ci * GCELL;
                const wx = gx * 0.075 + fbm(gx * 0.05, gy * 0.05 + t * 2.4, seed + 501, 2) * 1.9;
                const wy = gy * 0.075 - t * 2.8 + fbm(gx * 0.05 + 9.3, gy * 0.05 - t * 2.1, seed + 509, 2) * 1.9;
                fbmBufA[cj * GW + ci] = 0.5 + 0.5 * fbm(wx, wy, seed + 521, 3);
                fbmBufB[cj * GW + ci] = 1 - Math.abs(fbm(wx * 1.15, wy * 1.15, seed + 531, 2));
              }
            }

            for (let gy = y0; gy <= y1; gy++) {
              for (let gx = x0; gx <= x1; gx++) {
                const dx = gx - ccx;
                const dy = gy - (ccy - riseShift * 0.55);
                const floorLip = floorGY + Math.round((bayer(gx, gy) - 0.35) * 2.4);
                if (gy > floorLip) continue;

                const normY = dy / maxRY;
                const groundSkirt = gy > floorGY - 10 ? 1 + ((gy - (floorGY - 10)) / 10) * 0.28 : 1.0;
                const widthBoost = (normY < -0.18 ? 1.15 : 0.96) * groundSkirt;
                const distNorm = Math.hypot(dx / (maxRX * widthBoost), normY);
                if (distNorm > 1.20) continue;

                const n = bilerpGrid(fbmBufA, gx, gy);
                const ridge = bilerpGrid(fbmBufB, gx, gy);

                const density = (1 - distNorm * 0.88) * 0.72 + n * 0.54 - (1 - mEnv) * 0.72;
                const dith = (bayer(gx, gy) - 0.5) * 0.18;
                const v = density + dith;
                if (v < 0.35) continue;

                const coreProx = clamp(1 - Math.hypot(dx / 28, (dy - 2) / 24) + (n - 0.5) * 0.48, 0, 1) * (t < 9.62 ? 1 : 0.32);
                const greenMix = clamp((1 - coreProx) * 1.15 + (n - 0.45) * 0.55, 0, 1);

                let col;
                if (coreProx > 0.72 && v > 0.72) {
                  col = WHITE;
                } else if (coreProx > 0.46) {
                  col = v > 0.74 ? SK[5] : v > 0.56 ? RG[4] : SK[3];
                } else if (ridge > 0.74 && v > 0.62) {
                  col = AC[5];
                } else if (greenMix > 0.56) {
                  col = v > 0.76 ? AC[4] : v > 0.58 ? AC[3] : v > 0.45 ? AC[2] : AC[1];
                } else {
                  col = v > 0.72 ? SK[4] : v > 0.54 ? SK[3] : v > 0.43 ? SK[2] : SK[1];
                }
                cloudGrid.set(gx, gy, col);
              }
            }

            p.glow(IMPACT_X, IMPACT_Y - 4, 30 * mEnv, SK[4], 0.38 * mEnv);
            cloudGrid.draw(p, 1, Math.round(IMPACT_X - ccx), Math.round(IMPACT_Y + 8 - ccy));
          }
        }

        // 5B. Thick High-Pressure Magenta-Violet Toxic Laser Torrent ("粗大的紫红色剧毒炼金激光洪流")
        // Drawn in 5 outer-to-inner passes so every concentric plasma band shines cleanly!
        if (beamOn) {
          const bIn = smooth(8.20, 8.28, t);
          const bOut = 1 - smooth(9.46, 9.62, t);
          const env = bIn * bOut;
          const surge =
            1 +
            0.34 * bump(t, 8.20, 8.46) +
            0.28 * bump(t, 8.64, 8.90) +
            0.30 * bump(t, 9.08, 9.34);

          const dx = IMPACT_X - spX;
          const dy = IMPACT_Y - spY;
          const len = Math.hypot(dx, dy);
          const ux = dx / len, uy = dy / len;
          const nx = -uy, ny = ux;

          p.glowLine(spX, spY, IMPACT_X, IMPACT_Y, 17 * env, SK[4], 0.48 * env);

          const steps = Math.ceil(len / 2.0);
          const beamLayers = [
            [1.24, SK[1]],
            [0.98, SK[2]],
            [0.74, RG[3]],
            [0.50, SK[4]],
            [0.27, WHITE],
          ];
          for (let li = 0; li < beamLayers.length; li++) {
            const [mult, lcol] = beamLayers[li];
            for (let i = 0; i <= steps; i++) {
              const u = i / steps;
              const d = u * len;
              const px = spX + ux * d;
              const py = spY + uy * d;
              const nozzleFlare = u < 0.10 ? lerp(0.54, 1.0, u / 0.10) : 1.0;
              const impactFlare = u > 0.85 ? lerp(1.0, 1.36, (u - 0.85) / 0.15) : 1.0;
              const peristalsis =
                1 +
                0.24 * Math.sin(d * 0.13 - t * 36) +
                0.15 * Math.cos(d * 0.25 - t * 50);
              const halfW = 7.8 * env * surge * nozzleFlare * impactFlare * peristalsis;
              p.circle(px, py, Math.max(1.2, halfW * mult), lcol);
            }
          }

          // Crisscrossing helical high-pressure alchemy strands wrapping over the beam!
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const d = u * len;
            const px = spX + ux * d;
            const py = spY + uy * d;
            const halfW = 7.8 * env * surge * (1 + 0.20 * Math.sin(d * 0.13 - t * 36));
            for (let s = 0; s < 2; s++) {
              const ph = d * 0.17 - t * 34 + s * Math.PI;
              if (Math.cos(ph) < -0.15) continue; // front pass wraps over core!
              const off = Math.sin(ph) * halfW * 1.06;
              p.circle(px + nx * off, py + ny * off, 1.45, s === 0 ? SK[6] : AC[5]);
            }
          }

          // Coaxial nozzle Mach pressure rings
          for (let r = 0; r < 2; r++) {
            const rc = ((t - 8.20) * 5.2 + r * 0.5) % 1;
            const rd = 3 + rc * 16;
            const rx = spX + ux * rd, ry = spY + uy * rd;
            const rr = (4.5 + rc * 8.5) * env;
            p.ellipse(rx, ry, rr * 0.40, rr, (ed) => (ed > 0.72 ? (rc < 0.5 ? SK[6] : SK[4]) : 0));
          }
          p.circle(spX + ux * 2, spY + uy * 2, 5.8 * env, SK[5]);
          p.circle(spX + ux * 2, spY + uy * 2, 3.2 * env, WHITE);
          p.circle(IMPACT_X, IMPACT_Y, 8.4 * env * surge, SK[5]);
          p.circle(IMPACT_X, IMPACT_Y, 4.8 * env * surge, WHITE);
        }

        // 5C. Whipped Fluid Splash Lines ("魔药喷射时的流体飞溅线") + Velocity-Streaked Droplets + Hit Stars
        for (const w of spoutWhips) {
          if (t < w.t0 || t > w.t0 + w.dur) continue;
          const u = (t - w.t0) / w.dur;
          drawFluidWhip(
            p,
            spX, spY,
            spX + w.dx, spY + w.dy,
            spX + w.cx, spY + w.cy,
            u, w.thick,
            SK[2], RG[4], SK[6]
          );
        }
        for (const w of impactWhips) {
          if (t < w.t0 || t > w.t0 + w.dur) continue;
          const u = (t - w.t0) / w.dur;
          drawFluidWhip(
            p,
            IMPACT_X, IMPACT_Y + 2,
            IMPACT_X + w.dx, IMPACT_Y + w.dy,
            IMPACT_X + w.cx, IMPACT_Y + w.cy,
            u, w.thick,
            SK[2], SK[4], AC[5]
          );
        }

        drawDroplets(p, t, laserDroplets, SK[3], RG[4], WHITE, AC[5]);

        if (t >= 8.23) {
          const pulses = [8.25, 8.66, 9.08];
          for (let k = 0; k < pulses.length; k++) {
            const pt = t - pulses[k];
            if (pt < 0 || pt > 0.36) continue;
            const u = pt / 0.36;
            const r = lerp(7, 36, ease.outExpo(u));
            brokenRing(
              p,
              IMPACT_X,
              IMPACT_Y,
              r,
              2.2,
              ringSegs8,
              0.25 + u * 0.72,
              u < 0.45 ? WHITE : SK[5],
              AC[4],
              1 - u * 0.45,
              1,
              1
            );
            if (u < 0.62) {
              const su = u / 0.62;
              star(
                p,
                IMPACT_X,
                IMPACT_Y,
                impactSpikeSets[k],
                0.50 + ease.outExpo(su) * 0.85,
                1 - su * 0.65,
                [SK[2], SK[4], AC[5], WHITE],
                1 - su * 0.5,
                3.0
              );
            }
          }
        }
      }

      // ── 6. Stage 5 KO Overlay: Shatter Flash, Glowing Crystal Shards & FBM Emerald Smoke ──
      if (t >= T_SHATTER) {
        const kt = t - T_SHATTER;
        const shatterDur = T_END - T_SHATTER;
        const ku = clamp(kt / shatterDur, 0, 1);

        if (kt < 0.30) {
          const fu = kt / 0.30;
          p.glow(X_ATK, -26, lerp(16, 44, ease.outExpo(fu)), EM[5], (1 - fu) * 0.8);
          brokenRing(p, X_ATK, -26, lerp(8, 50, ease.outExpo(fu)), 2.4, ringSegs8, 0.2 + fu * 0.78, WHITE, EM[5], 1 - fu * 0.45, 1, 1);
          brokenRing(p, X_ATK, -26, lerp(5, 32, ease.outCubic(fu)), 1.8, ringSegs6, 0.3 + fu * 0.65, GD[5], EM[4], 1 - fu * 0.5, 1, 1);
          if (fu < 0.52) {
            const su = fu / 0.52;
            star(
              p,
              X_ATK,
              -26,
              koStarSpikes,
              0.6 + ease.outExpo(su) * 1.1,
              1 - su * 0.7,
              [EM[2], EM[5], GD[5], WHITE],
              1 - su * 0.5,
              4.0
            );
          }
        }

        // Organic FBM Volatilized Emerald-Green Alchemical Smoke Cloud ("挥发成一团翠绿色的炼金烟雾彻底消散")
        if (ku < 0.94) {
          const sIn = smooth(0, 0.12, ku);
          const sFade = 1 - smooth(0.32, 0.93, ku);
          if (sFade > 0.02) {
            cloudGrid.clear();
            const ccx = 68, ccy = 78;
            const rise = kt * 28;
            const radX = lerp(20, 48, ease.outCubic(ku));
            const radY = lerp(18, 42, ease.outCubic(ku));

            const x0 = Math.max(2, Math.floor(ccx - radX - 4));
            const x1 = Math.min(cloudGrid.w - 3, Math.ceil(ccx + radX + 4));
            const y0 = Math.max(2, Math.floor(ccy - radY - 6));
            const y1 = Math.min(cloudGrid.h - 3, Math.ceil(ccy + radY + 6));

            const cx0 = Math.max(0, (x0 / GCELL) | 0), cx1 = Math.min(GW - 1, ((x1 / GCELL) | 0) + 2);
            const cy0 = Math.max(0, (y0 / GCELL) | 0), cy1 = Math.min(GH - 1, ((y1 / GCELL) | 0) + 2);
            for (let cj = cy0; cj <= cy1; cj++) {
              const gy = cj * GCELL;
              for (let ci = cx0; ci <= cx1; ci++) {
                const gx = ci * GCELL;
                const dx = gx - ccx, dy = gy - ccy;
                const rr = Math.hypot(dx, dy);
                const swirlA = Math.atan2(dy, dx) + (1 - rr / 52) * (0.8 + kt * 1.4);
                const sxw = Math.cos(swirlA) * rr * 0.075;
                const syw = Math.sin(swirlA) * rr * 0.075 - kt * 2.2;
                fbmBufA[cj * GW + ci] = 0.5 + 0.5 * fbm(sxw, syw, seed + 701, 3);
                fbmBufB[cj * GW + ci] = 0.5 + 0.5 * fbm(gx * 0.11 + 4.2, gy * 0.11 - kt * 3.1, seed + 719, 2);
              }
            }

            for (let gy = y0; gy <= y1; gy++) {
              for (let gx = x0; gx <= x1; gx++) {
                const dx = gx - ccx;
                const dy = gy - ccy;
                const distEll = Math.hypot(dx / radX, dy / radY);
                if (distEll > 1.2) continue;

                const n = bilerpGrid(fbmBufA, gx, gy);
                const n2 = bilerpGrid(fbmBufB, gx, gy);
                const hollow = smooth(0.38, 0.90, ku) * Math.max(0, 1 - distEll * 1.35) * 0.45;
                const density = (1 - distEll * 0.86) * 0.66 + n * 0.44 + n2 * 0.18 - hollow - (1 - sFade) * 0.78;
                const v = density + (bayer(gx, gy) - 0.5) * 0.17;
                if (v < 0.34) continue;

                let col;
                if (v > 0.80 && ku < 0.45) col = EM[6];
                else if (v > 0.68) col = n2 > 0.62 ? GD[4] : EM[5];
                else if (v > 0.54) col = EM[4];
                else if (v > 0.43) col = EM[3];
                else col = EM[2];
                cloudGrid.set(gx, gy, col);
              }
            }

            const smkX = X_ATK;
            const smkY = -26 - rise;
            p.glow(smkX, smkY, Math.min(34, radX * 0.85), EM[4], 0.32 * sIn * sFade);
            cloudGrid.draw(p, 1, Math.round(smkX - ccx), Math.round(smkY - ccy));
          }
        }

        for (const em of koEmbers) {
          const age = kt - em.delay;
          if (age < 0 || age > em.life) continue;
          const u = age / em.life;
          const [ex, ey] = fly(X_ATK + em.ox, -26 + em.oy, em.vx, em.vy, age, -22, 1.8);
          const col = em.gold ? (u < 0.45 ? GD[6] : GD[4]) : (u < 0.45 ? EM[6] : EM[4]);
          if (em.star && u < 0.72) {
            drawStarburst(p, ex, ey, 2 * (1 - u * 0.5), WHITE, col, false);
          } else {
            p.px(Math.round(ex), Math.round(ey), col);
          }
        }

        for (let i = 0; i < tinySplinters.length; i++) {
          const sp = tinySplinters[i];
          if (kt > sp.life) continue;
          const b = bounce(X_ATK, -26, sp.vx, sp.vy, kt, 235, -1, 0.44);
          const c = sp.gold ? GD[5] : GL[5];
          p.px(Math.round(b.x), Math.round(b.y), (i + Math.floor(kt * 24)) % 3 === 0 ? WHITE : c);
        }

        // 34 Hero luminous crystal-glass shards ("无数发光的玻璃残片") tumbling & bouncing!
        for (let i = 0; i < heroShards.length; i++) {
          const s = heroShards[i];
          if (kt > s.life) continue;
          const su = kt / s.life;
          const fade = 1 - smooth(0.72, 1.0, su);
          if (fade <= 0.04) continue;

          const b = bounce(X_ATK + s.ox, -26 + s.oy, s.vx, s.vy, kt, 240, -1.5, 0.48);
          const ang = b.rest ? s.ang0 + 2.1 : s.ang0 + s.spin * kt * (1 - b.hops * 0.14);

          const glint = Math.sin(kt * 26 + i * 1.9) > 0.5;
          const colBody = s.tint === 0 ? GL[3] : s.tint === 1 ? GD[3] : s.tint === 2 ? GL[4] : EM[3];
          const colEdge = glint ? WHITE : GL[5];
          const colCore = s.tint === 1 ? GD[5] : EM[5];
          const glowC = fade > 0.35 ? (s.tint === 1 ? GD[4] : EM[4]) : null;

          drawCrystalShard(
            p,
            b.x,
            b.y,
            s.len * (0.55 + 0.45 * fade),
            s.wid * (0.6 + 0.4 * fade),
            ang,
            colBody,
            colEdge,
            colCore,
            glowC
          );
        }
      }
    },
  };
}
