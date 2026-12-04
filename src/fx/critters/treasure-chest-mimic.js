import {
  Particles,
  Bits,
  Lights,
  P,
  B,
  Rng,
  fit,
  hex,
  clamp,
  smooth,
  seg,
  ease,
  lerp,
  sparkle,
  TAU,
  WHITE,
} from "../../core/index.js";
import { Layer, coin as drawCoin, glint, pool } from "../pickups/_lib.js";
import { shadow } from "./_lib.js";

export const meta = {
  id: "critters/treasure-chest-mimic",
  name: "Jeweled treasure chest mimic",
  category: "critters",
  desc: "A gold-and-gem treasure chest with a proper back hinge, heavy gravity-driven hops, a clean snapping bite, a forward coin spit, and a final spill of gold and jewels.",
  author: "arena-agent",
  tags: ["critter", "monster", "mimic", "treasure", "chest", "gold", "gem", "jewel", "one-shot"],
  size: [384, 200],
  origin: [128, 152],
  fps: 30,
  duration: 12.0,
  loop: false,
  bg: "ground",
  options: {
    palette: ["#281006", "#60300b", "#a65d12", "#d4871b", "#f2b934", "#ffe16c", "#fff3b5", "#ffffff"],
    wood: ["#1b0d0a", "#3b1b12", "#66331d", "#8e4a27", "#b96835", "#d88c4d", "#f2bd79"],
    gold: ["#482406", "#87500d", "#bd7510", "#e9a91f", "#ffd34d", "#fff0a2"],
    metal: ["#32140d", "#69301a", "#9e4926", "#cf7037", "#f1a45d", "#ffdc9a"],
    seed: 37,
  },
};

// Six sustained states over twelve seconds. Every lid motion stays attached to its rear hinge.
const T_QUIRK = 2.05;
const T_MOVE = 4.55;
const T_BASIC = 6.70;
const T_SKILL = 8.15;
const T_KO = 10.30;
const T_END = meta.duration;

const Q_BUTTERFLY = 2.42;
const Q_CRACK = 2.96;
const Q_SNAP = 3.22;
const Q_HOPS = 3.40;
const Q_HOPS_END = 4.08;
const Q_COINS = 3.82;
const Q_REEL = 4.03;
const Q_REEL_END = 4.48;

const BASIC_LAUNCH = T_BASIC + 0.22;
const BASIC_BITE = T_BASIC + 0.66;
const BASIC_CLOSE = T_BASIC + 0.92;

const SKILL_OPEN = T_SKILL + 0.30;
const SKILL_SPIT = T_SKILL + 0.63;
const SKILL_CLOSE = T_SKILL + 1.30;
const SKILL_SETTLE = T_SKILL + 1.58;

const KO_LOCK = T_KO + 0.08;
const KO_OPEN = T_KO + 0.26;
const KO_SPILL = T_KO + 0.34;
const KO_BREAK = 11.34;

const X_IDLE = -68;
const X_MID = -4;
const X_BASIC = 9;
const X_SKILL = 7;
const X_TARGET_BASIC = 48;
const X_TARGET_SKILL = 104;
const SKILL_MUZZLE_X = X_SKILL + 31;
const SKILL_COIN_SPEED = 200;
const SKILL_HIT = SKILL_SPIT + (X_TARGET_SKILL - SKILL_MUZZLE_X) / SKILL_COIN_SPEED;
const SKILL_HIT_END = SKILL_HIT + 0.44;
const GRAVITY = 390;

const INK = hex("#1c0b09");
const MOUTH = hex("#210914");
const MOUTH_VELVET = hex("#642033");
const TOOTH = hex("#fff1d5");
const TARGET_DARK = hex("#152630");
const TARGET_MID = hex("#4a7780");
const TARGET_LIT = hex("#9dd4ca");
const BUTTERFLY_DARK = hex("#49345a");
const BUTTERFLY_A = hex("#70dbe2");
const BUTTERFLY_B = hex("#d68dff");
const BUTTERFLY_BODY = hex("#f5dfff");

const GEM_RUBY = ["#3d1021", "#a91d48", "#f14873", "#ffdce6"].map(hex);
const GEM_SAPPHIRE = ["#081b3a", "#1455a0", "#53bdff", "#d4f4ff"].map(hex);
const GEM_EMERALD = ["#092c24", "#148260", "#52e5a4", "#d0ffeb"].map(hex);
const GEM_AMETHYST = ["#28113f", "#7540ad", "#c18aff", "#f0dcff"].map(hex);
const GEMS = [GEM_RUBY, GEM_SAPPHIRE, GEM_EMERALD, GEM_AMETHYST];

const X0 = -128;
const X1 = 256;
const Y0 = -148;
const Y1 = 44;

function safeGlow(p, x, y, r, c, k) {
  const maxR = Math.min(r, x - X0 + 2, X1 - x + 2, y - Y0 + 2, Y1 - y + 2);
  if (maxR > 1.5 && k > 0.01) p.glow(x, y, Math.min(r, maxR), c, k);
}

function ballistic(u, height) {
  const q = clamp(u);
  return -4 * height * q * (1 - q);
}

function lidPoint(open) {
  const a = -clamp(open, 0, 1.02) * 1.06;
  const hx = -29, hy = -28, ca = Math.cos(a), sa = Math.sin(a);
  return (u, v) => [hx + u * ca - v * sa, hy + u * sa + v * ca];
}

function drawGem(p, x, y, r, ramp) {
  const w = r * 0.78, h = r * 0.72;
  p.poly([
    [x, y - r], [x + w, y - h], [x + r * 0.72, y + h * 0.52],
    [x, y + r], [x - r * 0.72, y + h * 0.52], [x - w, y - h],
  ], ramp[0]);
  p.poly([
    [x, y - r + 1], [x + w - 1, y - h + 1], [x + r * 0.58, y + h * 0.42],
    [x, y + r - 1], [x - r * 0.58, y + h * 0.42], [x - w + 1, y - h + 1],
  ], (px, py) => py < y - r * 0.28 ? (px < x ? ramp[3] : ramp[2]) : px < x - r * 0.22 ? ramp[2] : py > y + r * 0.35 ? ramp[0] : ramp[1]);
}

function drawBase(p, gold, wood, copper, open, t) {
  const top = -28, bottom = -3;
  p.poly([
    [-32, top + 2], [25, top], [32, top + 5], [32, bottom - 4],
    [28, bottom], [-28, bottom], [-32, bottom - 4],
  ], INK);
  p.poly([[-30, top + 4], [25, top + 3], [29, top + 7], [29, bottom - 4], [-28, bottom - 2], [-30, bottom - 5]], wood[2]);
  p.poly([[-28, top + 4], [24, top + 4], [24, bottom - 5], [-28, bottom - 5]], gold[2]);

  // Broad gold plates, dark seams, restrained engraved lines.
  p.poly([[-25, top + 6], [22, top + 6], [22, -8], [-25, -8]], gold[3]);
  p.line(-25, top + 7, 22, top + 7, gold[5]);
  p.line(-25, -9, 22, -9, gold[1]);
  p.line(-22, -20, 19, -20, gold[4]);
  p.line(-19, -11, 14, -11, gold[2]);
  p.rect(-29, top + 4, 4, 18, gold[4]);
  p.rect(21, top + 4, 4, 18, gold[3]);
  p.line(-30, top + 3, 25, top + 3, gold[5]);
  p.line(-27, bottom - 4, 27, bottom - 4, gold[4]);
  for (const x of [-27, 23]) {
    p.dot(x, top + 7, gold[5]);
    p.dot(x, bottom - 7, gold[5]);
  }

  // A row of small, bright stones set into the front plate.
  const faceGems = [
    [-19, -15, 3.2, GEM_RUBY], [-9, -15, 3.0, GEM_EMERALD],
    [1, -15, 3.6, GEM_SAPPHIRE], [11, -15, 3.0, GEM_AMETHYST],
    [20, -15, 3.2, GEM_RUBY],
  ];
  for (let i = 0; i < faceGems.length; i++) {
    const [x, y, r, ramp] = faceGems[i];
    drawGem(p, x, y, r, ramp);
    if ((t * 1.35 + i * 0.47) % 2.7 < 0.10) glint(p, x - 0.5, y - 1.5, 2, ramp[3], 0.66, WHITE);
  }

  // The mouth is a recessed velvet cavity cut into the chest, not a floating lid.
  if (open > 0.10) {
    const gape = 2 + 13 * clamp(open);
    const lipY = top + gape;
    p.poly([[-28, top + 1], [25, top + 1], [23, lipY], [-26, lipY]], INK);
    p.poly([[-25, top + 3], [22, top + 3], [20, lipY - 1], [-23, lipY - 1]], MOUTH);
    p.poly([[-22, top + 4], [19, top + 4], [18, lipY - 2], [-21, lipY - 2]], MOUTH_VELVET);
    p.line(-27, top + 2, 23, top + 2, gold[5]);
    if (open > 0.34) {
      for (const x of [2, 9, 16, 22]) p.tri(x - 1.2, lipY, x + 1.2, lipY, x, lipY - 3.0, TOOTH);
    }
  }

  // Copper hasp and its dark key slot remain centered on the front seam.
  p.rect(-5, top - 1, 10, 8, INK);
  p.rect(-4, top, 8, 6, copper[3]);
  p.line(-3, top + 1, 3, top + 1, copper[5]);
  p.px(0, top + 3, copper[0]);
  p.px(0, top + 4, copper[0]);
}

function drawLid(p, gold, wood, copper, open, t, hasp = true) {
  const point = lidPoint(open);
  // A shallow domed silhouette gives the chest a softer crown while keeping a rigid rear hinge.
  const outer = [
    point(0, 0), point(60, 0), point(60, -3), point(58, -7), point(54, -10),
    point(48, -13), point(40, -15), point(30, -16), point(20, -15),
    point(12, -13), point(6, -10), point(2, -6),
  ];
  p.poly(outer, INK);
  p.poly([
    point(2, -1), point(57, -1), point(57, -4), point(53, -8),
    point(47, -11), point(40, -13), point(30, -14), point(20, -13),
    point(12, -11), point(6, -8), point(3, -4),
  ], gold[2]);
  p.line(...point(4, -3), ...point(56, -3), gold[1]);
  p.line(...point(4, -7), ...point(12, -12), gold[5]);
  p.line(...point(12, -12), ...point(30, -15), gold[5]);
  p.line(...point(30, -15), ...point(48, -12), gold[5]);
  p.line(...point(48, -12), ...point(56, -7), gold[5]);
  p.line(...point(59, -7), ...point(60, -1), gold[4]);
  for (const u of [5, 55]) p.line(...point(u, -7), ...point(u, -2), gold[4]);

  // A curved row of faceted stones follows the rounded crown.
  const lidGems = [
    [8, -7.5, 3.0, GEM_EMERALD], [19, -11.0, 3.2, GEM_RUBY],
    [30, -12.5, 4.2, GEM_SAPPHIRE], [41, -11.0, 3.2, GEM_AMETHYST],
    [52, -7.5, 3.0, GEM_EMERALD],
  ];
  for (let i = 0; i < lidGems.length; i++) {
    const [u, v, r, ramp] = lidGems[i];
    const [x, y] = point(u, v);
    drawGem(p, x, y, r, ramp);
    if ((t * 1.7 + i * 0.39) % 2.35 < 0.11) glint(p, x, y - 1, 2, ramp[3], 0.56, WHITE);
  }

  if (open > 0.36) {
    for (const u of [38, 46, 53]) {
      const a = point(u - 1.2, -0.5);
      const b = point(u + 1.2, -0.5);
      const c = point(u, 3.0);
      p.tri(a[0], a[1], b[0], b[1], c[0], c[1], TOOTH);
    }
  }

  if (hasp) {
    const lock = [point(26, -1), point(34, -1), point(34, 5), point(26, 5)];
    p.poly(lock, INK);
    p.poly([point(27, -0.5), point(33, -0.5), point(33, 4), point(27, 4)], copper[3]);
    const [kx, ky] = point(30, 1.5);
    p.px(kx, ky, copper[0]);
    p.px(kx, ky + 1, copper[0]);
    p.px(kx + 1, ky + 1, copper[5]);
  }
}

function drawHinges(p, copper) {
  // A visible hinge barrel straddles the fixed rear pivot so the lid never reads as a loose plank.
  p.poly([[-34, -33], [-27, -32], [-27, -24], [-33, -24]], INK);
  p.rect(-32, -31, 4, 6, copper[3]);
  p.line(-31, -31, -31, -25, copper[5]);
  p.circle(-29, -28, 2.2, copper[5]);
  p.dot(-29, -28, WHITE);
  for (const y of [-17, -9]) {
    p.rect(-32, y, 4, 4, INK);
    p.rect(-31, y + 1, 3, 2, copper[3]);
    p.dot(-30, y + 1, copper[5]);
  }
}

function drawButterfly(p, x, y, flap, alpha = 1) {
  const wing = 2.0 + Math.abs(Math.sin(flap)) * 2.0;
  p.ellipse(x - 4, y - 0.5, 3.2, wing, BUTTERFLY_DARK, alpha);
  p.ellipse(x + 4, y - 0.5, 3.2, wing, BUTTERFLY_DARK, alpha);
  p.ellipse(x - 3, y + 2, 2.3, 1.6, BUTTERFLY_DARK, alpha);
  p.ellipse(x + 3, y + 2, 2.3, 1.6, BUTTERFLY_DARK, alpha);
  p.ellipse(x - 4, y - 0.8, 1.9, wing * 0.62, BUTTERFLY_A, alpha);
  p.ellipse(x + 4, y - 0.8, 1.9, wing * 0.62, BUTTERFLY_B, alpha);
  p.ellipse(x - 3, y + 2, 1.3, 0.8, BUTTERFLY_A, alpha);
  p.ellipse(x + 3, y + 2, 1.3, 0.8, BUTTERFLY_B, alpha);
  p.line(x, y - 3, x, y + 3, BUTTERFLY_BODY, alpha);
  p.line(x, y - 2, x - 2.4, y - 4, BUTTERFLY_DARK, alpha);
  p.line(x, y - 2, x + 2.4, y - 4, BUTTERFLY_DARK, alpha);
}

function drawTarget(p, x, footY, t, tilt = 0, bounce = 0) {
  // A tiny faceless training dummy clarifies the bite and coin impact without giving the chest eyes.
  const y = footY - bounce;
  p.ellipse(x, 0, 6.5, 2.2, INK);
  p.beam(x - 2, y - 7, x - 3.5, y - 1, 3.2, TARGET_DARK);
  p.beam(x + 2, y - 7, x + 3.5, y - 1, 3.2, TARGET_DARK);
  p.beam(x - 4, y - 13, x - 7, y - 8, 2.6, TARGET_DARK);
  p.beam(x + 4, y - 13, x + 7, y - 9, 2.6, TARGET_DARK);
  p.ellipse(x, y - 12, 4.8, 6.0, TARGET_DARK);
  p.ellipse(x - 0.6, y - 12.3, 3.6, 4.7, TARGET_MID);
  p.line(x - 2.6, y - 11, x + 2.7, y - 11, TARGET_LIT);
  p.circle(x, y - 20, 4.5, TARGET_DARK);
  p.circle(x - 0.4, y - 20.2, 3.4, TARGET_LIT);
  p.line(x - 3.5, y - 16, x + 3.8, y - 15.4, hex("#c9784e"));
  if (tilt) p.line(x - 2, y - 23, x + 2, y - 23 + tilt * 2, TARGET_DARK);
}

function withChestTransform(p, x, y, tilt, draw) {
  const tx = p.tx, ty = p.ty, flip = p.fx < 0, angle = Math.atan2(p.sn, p.cs);
  const sx = p.toX(x, y), sy = p.toY(x, y);
  p.place(sx, sy, flip, angle + tilt);
  try { draw(); }
  finally { p.place(tx, ty, flip, angle); }
}

function chestStateAt(t) {
  const s = {
    x: X_IDLE, y: 0, tilt: 0, open: 0, glow: 0.58,
    squash: 0, bodyVisible: true, hasp: true, butterfly: false,
    targetMode: "none", targetX: 0, targetY: 0, targetTilt: 0, targetBounce: 0,
  };

  if (t < T_QUIRK) {
    const breath = Math.sin(t * TAU * 1.25);
    s.y = -0.35 + 0.35 * breath;
    s.open = 0;
    s.glow = 0.55 + 0.12 * (0.5 + 0.5 * Math.sin(t * 5.2));
    return s;
  }

  if (t < T_MOVE) {
    s.open = 0;
    s.glow = 0.42;
    s.butterfly = t >= Q_BUTTERFLY && t < Q_SNAP + 0.20;
    if (t >= Q_CRACK && t < Q_SNAP) {
      s.open = 0.16 * smooth(Q_CRACK, Q_SNAP - 0.08, t);
      s.glow = 0.68;
    } else if (t >= Q_SNAP && t < Q_SNAP + 0.10) {
      s.open = 0.22 * (1 - smooth(Q_SNAP, Q_SNAP + 0.10, t));
    }
    if (t >= Q_HOPS && t < Q_HOPS_END) {
      const u = (t - Q_HOPS) / (Q_HOPS_END - Q_HOPS);
      const cycle = (u * 2) % 1;
      const height = Math.floor(u * 2) === 0 ? 8 : 10;
      s.y = ballistic(cycle, height);
      s.squash = 0.18 * Math.exp(-Math.pow(cycle / 0.075, 2)) + 0.20 * Math.exp(-Math.pow((cycle - 0.96) / 0.06, 2));
      s.tilt = -0.04 + 0.10 * cycle;
      s.open = 0;
      s.glow = 0.56;
    }
    if (t >= Q_HOPS_END) {
      const u = smooth(Q_HOPS_END, T_MOVE, t);
      s.open = 0;
      s.y = lerp(0, 0.15, u);
    }
    return s;
  }

  if (t < T_BASIC) {
    const moveU = seg(T_MOVE, T_BASIC, t);
    const progress = moveU * 3;
    const cycle = Math.min(2, Math.floor(progress));
    const phase = cycle === 2 && progress >= 3 ? 1 : progress - cycle;
    const heights = [23, 27, 22];
    const takeoff = 0.10, landAt = 0.92;
    const flight = clamp((phase - takeoff) / (landAt - takeoff));
    const x0 = lerp(X_IDLE, X_MID, cycle / 3);
    const x1 = lerp(X_IDLE, X_MID, (cycle + 1) / 3);

    // Crouch, rise on a gravity arc, land, then compress before the next takeoff.
    s.x = phase < takeoff ? x0 : phase < landAt ? lerp(x0, x1, flight) : x1;
    if (phase < takeoff) s.y = 2.4 * smooth(0, takeoff, phase);
    else if (phase < landAt) s.y = 2.4 * (1 - flight) + ballistic(flight, heights[cycle]);
    else s.y = 0;
    const takeoffSquash = 0.30 * Math.exp(-Math.pow((phase - 0.04) / 0.055, 2));
    const landingProgress = smooth(landAt, 1, phase);
    const finalHop = cycle === 2;
    const landingSquash = 0.30 * (finalHop ? 1 - landingProgress : landingProgress);
    s.squash = Math.max(takeoffSquash, landingSquash);
    if (phase < takeoff) s.tilt = lerp(0, -0.12, smooth(0, takeoff, phase));
    else if (phase < landAt) s.tilt = lerp(-0.12, 0.16, flight);
    else s.tilt = lerp(0.16, finalHop ? 0 : -0.12, landingProgress);
    s.open = 0;
    s.glow = 0.46;
    return s;
  }

  if (t < T_SKILL) {
    s.x = t < BASIC_LAUNCH ? X_MID : lerp(X_MID, X_BASIC, ease.outCubic(seg(BASIC_LAUNCH, BASIC_BITE, t)));
    s.glow = 0.16;
    if (t < BASIC_LAUNCH) {
      const wind = smooth(T_BASIC, BASIC_LAUNCH, t);
      s.y = 1.5 * wind;
      s.squash = 0.22 * wind;
      s.open = 0;
    } else if (t < BASIC_BITE) {
      const u = seg(BASIC_LAUNCH, BASIC_BITE, t);
      s.y = ballistic(u, 14);
      s.tilt = -0.08 + 0.13 * u;
      s.open = 0;
    } else if (t < BASIC_CLOSE) {
      s.x = X_BASIC;
      s.open = 0.98 * (1 - smooth(BASIC_BITE, BASIC_CLOSE, t));
      s.squash = 0.12 * smooth(BASIC_BITE, BASIC_BITE + 0.06, t);
      s.tilt = 0.04;
    } else {
      const q = smooth(BASIC_CLOSE, T_SKILL, t);
      s.x = lerp(X_BASIC, X_MID, q);
      s.y = 1.0 * Math.sin(q * Math.PI);
      s.open = 0;
      s.glow = 0.22;
    }
    if (t >= T_BASIC + 0.12 && t < BASIC_CLOSE + 0.12) {
      const hit = smooth(BASIC_BITE, BASIC_BITE + 0.18, t);
      s.targetMode = "basic";
      s.targetX = X_TARGET_BASIC + 8 * hit;
      s.targetY = -2.5 * Math.sin(clamp((t - BASIC_BITE) / 0.18) * Math.PI);
      s.targetTilt = 0.15 * hit;
      s.targetBounce = 1.2 * Math.sin(clamp((t - BASIC_BITE) / 0.18) * Math.PI);
    }
    return s;
  }

  if (t < T_KO) {
    s.x = X_SKILL;
    s.open = 0;
    s.glow = 0.28;
    if (t < SKILL_OPEN) {
      const q = smooth(T_SKILL, SKILL_OPEN, t);
      s.y = 1.2 * (1 - q);
      s.squash = 0.16 * (1 - q);
      s.open = lerp(0, 0.30, q);
      s.glow = 0.30 + 0.40 * q;
    } else if (t < SKILL_SPIT) {
      const q = smooth(SKILL_OPEN, SKILL_SPIT, t);
      s.open = lerp(0.30, 0.98, q);
      s.glow = 0.72 + 0.18 * q;
    } else if (t < SKILL_CLOSE) {
      const q = smooth(SKILL_SPIT + 0.10, SKILL_CLOSE, t);
      s.open = lerp(0.98, 0.18, q);
      s.y = -1.2 * (1 - smooth(SKILL_SPIT, SKILL_SPIT + 0.16, t));
      s.tilt = -0.08 * (1 - q);
      s.glow = 0.96 * (1 - 0.28 * q);
    } else {
      const q = smooth(SKILL_CLOSE, SKILL_SETTLE, t);
      s.open = lerp(0.18, 0, q);
      s.y = 0.25 * Math.sin(q * Math.PI);
      s.glow = lerp(0.68, 0.30, q);
    }
    if (t >= T_SKILL + 0.18 && t < SKILL_HIT_END) {
      const age = Math.max(0, t - SKILL_HIT);
      const kick = smooth(SKILL_HIT, SKILL_HIT + 0.045, t) * (1 - smooth(SKILL_HIT + 0.22, SKILL_HIT + 0.43, t));
      const bounce = Math.sin(clamp(age / 0.24) * Math.PI);
      s.targetMode = "skill";
      s.targetX = X_TARGET_SKILL + 18 * kick;
      s.targetY = -7 * bounce;
      s.targetTilt = 0.55 * kick;
      s.targetBounce = 3.5 * bounce;
    }
    return s;
  }

  const q = smooth(T_KO, KO_OPEN, t);
  s.x = X_SKILL;
  s.open = t < KO_OPEN ? lerp(0, 0.92, q) : 0.88 + 0.025 * Math.sin(t * 8);
  s.glow = 0.34 * (1 - smooth(T_KO, T_KO + 0.62, t));
  s.hasp = t < KO_LOCK;
  s.tilt = t < KO_BREAK ? 0.02 + 0.06 * smooth(KO_OPEN, KO_BREAK, t) : 0;
  s.y = t < KO_BREAK ? 0.25 * Math.sin(t * 11) : 0;
  s.bodyVisible = t < KO_BREAK;
  return s;
}

function drawShard(bits, rng, x, y, count, colors, speed = 1) {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI * 0.5 + rng.range(-1.20, 1.20);
    const v = rng.range(36, 128) * speed;
    bits.add({
      kind: B.SHARD, x: x + rng.range(-3, 3), y: y + rng.range(-2, 2),
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - rng.range(10, 34),
      g: 0.80, drag: 0.28, bounce: 0.22, life: rng.range(0.32, 0.62),
      a: rng.range(0, TAU), va: rng.range(-12, 12), s: rng.range(1.0, 2.4), c: rng.pick(colors),
    });
  }
}

export function create(o) {
  const C = fit(o.palette, 8);
  const W = fit(o.wood, 7);
  const G = fit(o.gold, 6);
  const M = fit(o.metal, 6);
  const R = new Rng(o.seed);
  const floor = () => 0;
  const ps = new Particles({ rng: R, ground: floor, sparks: [WHITE, C[6], C[5], G[4]], haze: G[2] });
  const bits = new Bits({ ground: floor });
  const lights = new Lights();
  const coinLayer = new Layer(16, 16);
  const coins = [];
  const tracks = [];
  let t = 0;
  let moteAcc = 0;
  let koCoinAcc = 0;
  let biteDone = false;
  let spitDone = false;
  let skillImpactDone = false;
  let lockDone = false;
  let breakDone = false;

  function addCoin(x, y, vx, vy, role = "loot", life = 1.2) {
    if (coins.length >= 64) coins.shift();
    coins.push({
      x, y, vx, vy, age: 0, life, max: life, r: R.range(3.0, 3.8),
      spin: R.range(0, TAU), vSpin: R.sign() * R.range(7, 15),
      rest: false, bounce: 0, role, caught: false, gone: false, glintOff: R.range(0, 1),
    });
  }

  function popSparks(x, y, count, ramp, speed = 1) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * 0.5 + R.range(-0.9, 0.9);
      const v = R.range(34, 92) * speed;
      ps.spawn(P.SPARK, x, y, Math.cos(a) * v, Math.sin(a) * v - 12, R.range(0.16, 0.32), R.pick(ramp), R.range(0.7, 1.25));
    }
  }

  return {
    update(dt) {
      const prev = t;
      t += dt;
      if (t >= T_END - 1e-4) {
        coins.length = 0; tracks.length = 0;
        ps.list.length = 0; bits.list.length = 0; lights.list.length = 0;
        return;
      }
      const s = chestStateAt(t);

      // Idle seam motes are sparse; each gem also catches a timed glint in the draw pass.
      if (t < T_QUIRK) {
        moteAcc += dt * 3.2;
        while (moteAcc >= 1) {
          moteAcc -= 1;
          const x = s.x + R.range(-23, 24);
          ps.spawn(R.chance(0.38) ? P.STAR : P.EMBER, x, -27 + R.range(-2, 2), R.range(-5, 5), -R.range(8, 20), R.range(0.36, 0.68), R.pick([G[4], G[5], C[6]]), R.range(0.55, 1.0));
        }
      }

      // The butterfly's empty snap is followed by two heavy, footless hops and a brief magnetic coin return.
      if (prev < Q_COINS && t >= Q_COINS) {
        const q = chestStateAt(t);
        for (let i = 0; i < 3; i++) addCoin(q.x + R.range(-8, 15), -25, R.range(-14, 16), -R.range(54, 88), "quirk", 1.3);
      }

      // Three gravity arcs across the floor; every landing leaves a faint gold pressure-glint and a dust puff.
      const moveDuration = T_BASIC - T_MOVE;
      for (let i = 0; i < 3; i++) {
        const land = T_MOVE + moveDuration * (i + 0.94) / 3;
        if (prev < land && t >= land) {
          const st = chestStateAt(land);
          tracks.push({ x: st.x, age: 0, max: 1.1, col: G[4] });
          ps.spawn(P.DUST, st.x, -1, -R.range(7, 20), -R.range(8, 18), R.range(0.24, 0.4), W[3], R.range(1.3, 2.1));
          ps.spawn(P.STAR, st.x + 2, -3, 0, -10, 0.22, G[5], 0.8);
          lights.add(st.x, -2, 13, G[4], 0.26, 0.12);
        }
      }

      // One restrained contact accent for the direct bite; no beam or burst cloud.
      if (!biteDone && t >= BASIC_BITE) {
        biteDone = true;
        lights.add(X_BASIC + 30, -14, 13, G[4], 0.28, 0.12);
        popSparks(X_BASIC + 31, -15, 3, [G[4], G[5], C[6]], 0.52);
      }

      // A compact, level stream of coins; every projectile keeps a fixed horizontal trajectory.
      if (!spitDone && t >= SKILL_SPIT) {
        spitDone = true;
        const sx = SKILL_MUZZLE_X;
        lights.add(sx + 8, -22, 27, G[4], 0.46, 0.18);
        lights.add(sx + 8, -22, 13, WHITE, 0.30, 0.10);
        for (let i = 0; i < 8; i++) {
          addCoin(sx - i * 3.8, -22, SKILL_COIN_SPEED, 0, "skill", 0.76);
        }
        popSparks(sx + 5, -22, 5, [WHITE, G[5], G[4], C[6]], 0.82);
      }

      // A hard contact flash and radial gold sparks make the coin hit read as a damaging impact.
      if (!skillImpactDone && t >= SKILL_HIT) {
        skillImpactDone = true;
        const ix = X_TARGET_SKILL, iy = -20;
        lights.add(ix, iy, 38, G[5], 0.82, 0.22);
        lights.add(ix, iy, 19, WHITE, 0.76, 0.10);
        for (let i = 0; i < 10; i++) {
          const a = i * TAU / 10 + R.range(-0.09, 0.09);
          const v = R.range(42, 86);
          ps.spawn(P.SPARK, ix, iy, Math.cos(a) * v, Math.sin(a) * v, R.range(0.18, 0.34), R.pick([WHITE, G[5], G[4], C[6]]), R.range(0.95, 1.45));
        }
        ps.spawn(P.STAR, ix, iy, 0, 0, 0.16, WHITE, 1.5);
      }

      // KO opens the real hinge, breaks the copper lock, spills treasure, then sheds a few bright plate shards.
      if (!lockDone && t >= KO_LOCK) {
        lockDone = true;
        lights.add(X_SKILL, -28, 24, M[4], 0.62, 0.16);
        popSparks(X_SKILL, -27, 6, [M[3], M[4], G[5], WHITE], 0.72);
        drawShard(bits, R, X_SKILL, -27, 2, [M[2], M[3], M[4]], 0.56);
      }
      if (t >= KO_SPILL && t < KO_BREAK) {
        koCoinAcc += dt * 13;
        while (koCoinAcc >= 1) {
          koCoinAcc -= 1;
          addCoin(X_SKILL + R.range(-12, 17), -19 + R.range(-4, 2), R.range(-40, 62), -R.range(48, 108), "ko", R.range(0.92, 1.35));
        }
      }
      if (!breakDone && t >= KO_BREAK) {
        breakDone = true;
        lights.add(X_SKILL, -13, 40, G[4], 0.52, 0.22);
        drawShard(bits, R, X_SKILL, -17, 7, [W[3], W[4], G[2], G[3], G[4]], 0.9);
        drawShard(bits, R, X_SKILL, -31, 3, [GEM_RUBY[2], GEM_SAPPHIRE[2], GEM_EMERALD[2], GEM_AMETHYST[2]], 0.7);
        popSparks(X_SKILL, -16, 6, [G[4], G[5], C[6], WHITE], 0.78);
        for (let i = 0; i < 8; i++) {
          const a = R.range(-Math.PI, 0), v = R.range(18, 60);
          ps.spawn(P.MOTE, X_SKILL + R.range(-12, 12), -10, Math.cos(a) * v, Math.sin(a) * v - 8, R.range(0.38, 0.68), R.pick([G[4], G[5], GEM_RUBY[2], GEM_SAPPHIRE[2]]), R.range(0.65, 1.15));
        }
      }

      // Coin motion is ballistic with one damped ground bounce; the quirk coins arc gently back into the chest.
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.age += dt;
        if (c.gone) {
          c.life -= dt;
          if (c.life <= 0) coins.splice(i, 1);
          continue;
        }
        if (c.role === "skill") {
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.spin += c.vSpin * dt;
          c.life -= dt;
          if (c.life <= 0) c.gone = true;
          continue;
        }
        if (c.role === "quirk" && t >= Q_REEL) {
          if (!c.caught) {
            c.caught = true;
            c.catchX = c.x;
            c.catchY = c.y;
          }
          const u = smooth(Q_REEL, Q_REEL_END, t);
          c.x = lerp(c.catchX, X_IDLE + 15, u);
          c.y = lerp(c.catchY, -23, u) - Math.sin(u * Math.PI) * 5;
          c.spin += c.vSpin * dt;
          if (t >= Q_REEL_END) c.gone = true;
          continue;
        }
        if (!c.rest) {
          c.vy += GRAVITY * dt;
          c.vx -= c.vx * 0.36 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.spin += c.vSpin * dt;
          if (c.y >= -2.0 && c.vy > 0) {
            c.y = -2.0;
            c.bounce++;
            lights.add(c.x, -2, 7, G[4], 0.20, 0.10);
            if (c.vy > 72 && c.bounce < 2) {
              c.vy = -c.vy * 0.28;
              c.vx *= 0.60;
              ps.spawn(P.STAR, c.x, -3, 0, -8, 0.16, WHITE, 0.62);
            } else {
              c.rest = true;
              c.vx = 0;
              c.vy = 0;
            }
          }
        } else {
          c.spin += c.vSpin * dt * Math.exp(-c.age * 2.4);
        }
        c.life -= dt;
        if (c.life <= 0) c.gone = true;
      }

      for (let i = tracks.length - 1; i >= 0; i--) {
        tracks[i].age += dt;
        if (tracks[i].age >= tracks[i].max || t >= T_BASIC) tracks.splice(i, 1);
      }
      ps.update(dt);
      bits.update(dt);
      lights.update(dt);
    },

    drawBack(p) {
      if (t >= T_END - 1e-4) return;
      const s = chestStateAt(t);
      if (s.bodyVisible) {
        const lift = clamp(-s.y / 24);
        shadow(p, s.x, 0, 58 - lift * 18, 5.2 - lift * 2.1, INK, 0.44 - lift * 0.12);
        pool(p, s.x + 1, -1, 33, 7, G[4], 0.16 * s.glow);
        safeGlow(p, s.x + 1, -25 + s.y, 24, G[4], 0.16 * s.glow);
        safeGlow(p, s.x + 1, -24 + s.y, 10, G[5], 0.10 * s.glow);
        if (s.open > 0.24) safeGlow(p, s.x + 7, -28 + s.y, 27, G[5], 0.18 * s.glow * s.open);
        else p.glowLine(s.x - 27, -28 + s.y, s.x + 25, -28 + s.y, 4.2, G[5], 0.20 * s.glow);
      }
      for (const tr of tracks) {
        const k = clamp(1 - tr.age / tr.max);
        p.ellipse(tr.x, -1.2, 5.2 * k, 2.0 * k, tr.col, 0.58 * k);
        p.blend(tr.x, -2, G[5], 0.54 * k);
        safeGlow(p, tr.x, -1, 9, G[4], 0.18 * k);
      }
      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 1e-4) return;
      const s = chestStateAt(t);

      if (s.targetMode === "basic" || s.targetMode === "skill") {
        drawTarget(p, s.targetX, s.targetY, t, s.targetTilt, s.targetBounce);
      }

      if (s.bodyVisible) {
        withChestTransform(p, s.x, s.y, s.tilt, () => {
          drawBase(p, G, W, M, s.open, t);
          drawLid(p, G, W, M, s.open, t, s.hasp);
          drawHinges(p, M);
        });
      }

      // The jewel butterfly lands on the closed lid, flutters away from the harmless snap, then vanishes.
      if (s.butterfly) {
        const u = smooth(Q_BUTTERFLY, Q_CRACK, t);
        const flee = t < Q_SNAP ? 0 : clamp((t - Q_SNAP) / 0.19);
        const bx = lerp(s.x + 27, s.x + 4, u) + flee * 15;
        const by = lerp(-53, -43, u) - flee * 11 + (t > Q_CRACK ? Math.sin(t * 34) * 0.35 : 0);
        drawButterfly(p, bx, by, t * 34, 1 - 0.18 * flee);
      }

      // Coins remain distinct; only the attacking stream receives a restrained horizontal motion streak.
      for (const c of coins) {
        if (c.gone || c.life < 0.08) continue;
        if (c.role === "skill") {
          p.glowLine(c.x - 10, c.y, c.x - 3, c.y, 1.8, G[4], 0.20);
          p.line(c.x - 9, c.y, c.x - 4, c.y, G[5]);
        }
        drawCoin(coinLayer, p, c.x, c.y, c.r, 0, c.spin, C, c.bounce === 0 && c.age < 0.035, 1, true);
        if (c.rest) {
          safeGlow(p, c.x, c.y, 3.8, G[5], 0.08 * clamp(c.life / 0.22));
          if ((t * 1.1 + c.glintOff) % 1 < 0.12) glint(p, c.x - 1, c.y - 1, 2, G[5], 0.48, WHITE);
        }
      }

      bits.draw(p);
      ps.draw(p, "front");
      lights.draw(p);
      if (t >= SKILL_SPIT && t < SKILL_SPIT + 0.12) {
        const k = 1 - smooth(SKILL_SPIT, SKILL_SPIT + 0.12, t);
        sparkle(p, X_SKILL + 34, -22, 4.2 * k, G[5], WHITE, 0.58 * k);
      }
    },
  };
}
