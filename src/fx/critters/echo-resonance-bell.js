// Echo resonance bell critter (`critters/echo-resonance-bell` — 回音共鸣铃小怪物):
// 1. Idle (0.00..2.25s): An ancient patina-bronze and emerald-jade spirit bell inscribed with glowing cyan runes gently sways its cyan sound-spirit clapper, radiating faint water-ripple soundwaves.
// 2. Eco Quirk (2.25..5.25s): The inner spirit joyfully taps the bell wall twice, shaking loose glowing 3D cyan musical note symbols that dance around the bell before fading.
// 3. Move (5.25..7.25s): Bell tilts its mouth backward, blasting pulsed supersonic air-bursts to jet-dash low across the arena while plowing translucent air-ripple wake dents across the ground.
// 4. Attack (7.25..9.95s): Bell spins rapidly as its core turns blinding gold-cyan, hammering the walls before unleashing 6 radial 360-degree razor-sharp feathered gold-cyan sonic scythe blades with jagged air-distortion refraction arcs and a simultaneous 360-degree omnidirectional high-frequency sonic detonation.
// 5. KO (9.95..12.00s): Huge glowing fracture cracks split the bell alongside jagged dissonant distortion waves before the bronze-and-jade bell shatters explosively into emerald-green and bronze dust cleanly by 12.00s.
// Builds on ./weeping-wisp.js, ./astrolabe-eye.js, ./aurora-moth.js, ../melee/sword-slash.js, ../explosions/plasma-explosion.js, and ../arcane/mana-burst.js
// (adapted from Sprite Fusion's open-source VFX, MIT License, Copyright (c) 2026 Hugo Duprez).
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
  bolt,
  clamp,
  smooth,
  seg,
  ease,
  lerp,
  rng,
  TAU,
  WHITE,
} from "../../core/index.js";
import { shadow } from "./_lib.js";

export const meta = {
  name: "Echo resonance bell",
  desc: "A bronze-and-jade rune bell sways its cyan clapper with ripples, rings 3D notes, jet-dashes plowing air dents, unleashes 360-deg sonic blades & shock bursts, then shatters.",
  tags: ["critter", "monster", "bell", "sonic", "jade", "bronze", "soundwave", "one-shot"],
  size: [320, 184],
  origin: [120, 136],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 8-step Rich Antique Patina Bronze ramp
    palette: ["#0c0a04", "#1d180b", "#332b16", "#504422", "#726232", "#9c8948", "#ccb770", "#fff4c8"],
    // 6-step Vibrant Emerald Jade Inlay & Light Dust ramp
    jade: ["#041812", "#083e2c", "#10744e", "#20b47c", "#54e8ad", "#c8ffeb"],
    // 6-step Ethereal Cyan Sound-Spirit Core, Runes & Ripples ramp
    sonic: ["#04242c", "#0a586e", "#189cc0", "#42dcff", "#a4f6ff", "#ffffff"],
    // 6-step Crisp High-Frequency Gold-Cyan Sonic Razor ramp (cool deep cyan wake -> blazing gold mid-arc -> white razor rim)
    goldSonic: ["#0a3a4a", "#1686a2", "#3cdcf0", "#ffd428", "#fff084", "#ffffff"],
    seed: 41,
  },
};

const T_QUIRK = 2.25;
const T_TAP1 = 2.40;
const T_TAP2 = 2.82;
const T_MOVE = 5.25;
const T_JET0 = 5.52;
const T_JET_END = 6.98;
const T_ATK = 7.25;
const T_DET = 7.92;
const T_HIT360 = 8.12;
const T_POST = 9.40;
const T_KO = 9.95;
const T_SHATTER = 10.68;
const T_END = meta.duration;

const X_IDLE = -66;
const Y_IDLE = -26;
// Centered horizontally enough in the 320x184 frame (120 + 24 = 144) so full 360-degree sonic blades & blasts read symmetrically on ALL sides!
const X_ATK = 24;
const Y_ATK = -42;

const NOTE_SINGLE = [
  "...####",
  "...##.#",
  "...#..#",
  "...#...",
  "..##...",
  "#####..",
  "#####..",
  ".###...",
];

const NOTE_BEAM = [
  "..#######",
  "..#######",
  "..#.....#",
  "..#.....#",
  ".###..###",
  "####.####",
  ".##...##.",
];

const CLANG_TIMES = [7.35, 7.50, 7.64, 7.76, 7.86];

function bellStateAt(t) {
  let x = X_IDLE;
  let cy = Y_IDLE;
  let tilt = 0;
  let spinPhase = 0;
  let clapperX = 0;
  let clapperY = 10.5;
  let clapperHot = 0;
  let runePulse = 0.5 + 0.5 * Math.sin(t * 4.2);
  let crackK = 0;
  let jetMix = 0;
  let gone = false;

  if (t < T_QUIRK) {
    const u = t / T_QUIRK;
    cy = Y_IDLE + Math.sin(u * TAU * 1.5) * 2.4;
    const sw = Math.sin(t * 4.4);
    clapperX = sw * 5.2;
    tilt = -sw * 0.06;
  } else if (t < T_MOVE) {
    cy = Y_IDLE + Math.sin(t * 3.8) * 1.8;
    if (t < 3.15) {
      const hit1 = Math.exp(-Math.pow((t - T_TAP1) / 0.11, 2));
      const hit2 = Math.exp(-Math.pow((t - T_TAP2) / 0.11, 2));
      if (t < 2.62) {
        clapperX = lerp(-2.5, 7.2, smooth(T_QUIRK, T_TAP1, t)) - (t > T_TAP1 ? smooth(T_TAP1, 2.62, t) * 4.0 : 0);
      } else {
        clapperX = lerp(3.2, -7.2, smooth(2.62, T_TAP2, t)) + (t > T_TAP2 ? smooth(T_TAP2, 3.15, t) * 7.2 : 0);
      }
      tilt = hit1 * 0.24 - hit2 * 0.26;
      runePulse = Math.max(runePulse, hit1 * 0.95, hit2 * 0.95);
    } else {
      clapperX = Math.sin(t * 5.2) * 3.6;
      tilt = Math.sin(t * 2.6) * 0.07;
    }
  } else if (t < T_ATK) {
    const tiltIn = ease.outBack(seg(t, T_MOVE, T_JET0), 1.3);
    const tiltOut = smooth(T_JET_END, T_ATK, t);
    jetMix = clamp(tiltIn) * (1 - tiltOut);
    if (t < T_JET0) {
      x = X_IDLE;
      cy = lerp(Y_IDLE, -19, ease.inOutCubic(seg(t, T_MOVE, T_JET0)));
    } else if (t < T_JET_END) {
      const u = seg(t, T_JET0, T_JET_END);
      x = lerp(X_IDLE, X_ATK, ease.inOutQuad(u));
      cy = -19 + Math.sin(u * TAU * 4.0) * 1.4;
    } else {
      const u = seg(t, T_JET_END, T_ATK);
      x = X_ATK;
      cy = lerp(-19, Y_ATK, ease.outBack(u, 1.4));
    }
    tilt = -0.62 * jetMix;
    clapperX = -5.4 * jetMix + Math.sin(t * 16) * 1.4 * jetMix;
    clapperY = 9.5 - 1.2 * jetMix;
    runePulse = 0.65 + 0.35 * Math.sin(t * 18);
  } else if (t < T_KO) {
    x = X_ATK;
    if (t < T_DET) {
      const u = seg(t, T_ATK, T_DET);
      cy = Y_ATK - 4.0 * ease.outCubic(u);
      spinPhase = u * u * 32.0;
      clapperHot = smooth(0.05, 0.75, u);
      const clangAmp = Math.sin(u * TAU * 7.5);
      clapperX = clangAmp * (6.8 + 1.8 * u);
      tilt = clangAmp * 0.14 * u;
      runePulse = 0.8 + 0.2 * Math.sin(t * 32);
    } else if (t < T_POST) {
      const dAge = t - T_DET;
      const rec = Math.exp(-dAge * 2.1);
      cy = Y_ATK - 4.0 * rec;
      spinPhase = 32.0 + dAge * 14.0 * rec;
      clapperHot = rec;
      clapperX = Math.sin(t * 12) * 5.0 * rec;
      tilt = -0.18 * Math.exp(-dAge * 5.5) * Math.sin(dAge * 18);
      x = X_ATK;
    } else {
      const u = seg(t, T_POST, T_KO);
      cy = lerp(Y_ATK, -34, smooth(0, 0.5, u)) + Math.sin(u * TAU * 1.5) * 1.5;
      clapperX = Math.sin(t * 4.5) * 4.2;
      tilt = -clapperX * 0.012;
    }
  } else if (t < T_SHATTER) {
    const ku = seg(t, T_KO, T_SHATTER);
    const jitter = smooth(0.15, 1.0, ku);
    x = X_ATK + Math.sin(t * 115) * 2.4 * jitter;
    cy = -34 + Math.cos(t * 98) * 1.8 * jitter;
    tilt = Math.sin(t * 42) * 0.22 * jitter;
    crackK = smooth(0.05, 0.98, ku);
    clapperX = Math.sin(t * 60) * 6.0;
    clapperHot = 0.08 + 0.20 * jitter;
    runePulse = 0.85;
  } else {
    gone = true;
  }

  return { x, cy, tilt, spinPhase, clapperX, clapperY, clapperHot, runePulse, crackK, jetMix, gone };
}

function bellHalfW(ly) {
  if (ly < -13.5) return 2.8;
  if (ly < -11.0) return lerp(2.8, 7.8, (ly + 13.5) / 2.5);
  if (ly < 2.5) return lerp(7.8, 9.6, (ly + 11.0) / 13.5);
  const flareU = (ly - 2.5) / 9.0;
  return lerp(9.6, 14.0, flareU * flareU * 0.65 + flareU * 0.35);
}

function drawSpiritBell(p, st, Bz, Jd, Sn, Gd, t, backPass) {
  if (st.gone) return;
  const cx = st.x;
  const cy = st.cy;
  const ca = Math.cos(st.tilt);
  const sa = Math.sin(st.tilt);

  const toWorld = (lx, ly) => [cx + lx * ca - ly * sa, cy + lx * sa + ly * ca];
  const toLocal = (wx, wy) => {
    const dx = wx - cx, dy = wy - cy;
    return [dx * ca + dy * sa, -dx * sa + dy * ca];
  };

  if (backPass) {
    for (let ly = 7.5; ly <= 12.6; ly += 0.7) {
      const hw = bellHalfW(11.0) * 0.86;
      for (let lx = -hw; lx <= hw; lx += 0.8) {
        const ell = Math.hypot(lx / hw, (ly - 10.6) / 2.8);
        if (ell <= 1.0) {
          const [wx, wy] = toWorld(lx, ly);
          p.px(wx, wy, ell < 0.68 ? Bz[0] : Bz[1]);
        }
      }
    }
    return;
  }

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const lx = Math.cos(a) * 3.0;
    const ly = -16.0 + Math.sin(a) * 2.4;
    if (Math.hypot(lx, ly + 16.0) > 1.3) {
      const [wx, wy] = toWorld(lx, ly);
      p.px(wx, wy, lx < 0 ? Bz[6] : Bz[3]);
    }
  }
  const [jx, jy] = toWorld(0, -14.2);
  p.disc(jx, jy, 1.9, st.clapperHot > 0.5 ? Gd[3] : Jd[4], 0.95);
  p.blend(jx - 0.5, jy - 0.5, WHITE, 0.85);

  const minX = Math.floor(cx - 21), maxX = Math.ceil(cx + 21);
  const minY = Math.floor(cy - 18), maxY = Math.ceil(cy + 16);

  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const [lx, ly] = toLocal(px, py);
      if (ly < -13.5 || ly > 11.4) continue;
      const hw = bellHalfW(ly);
      if (Math.abs(lx) > hw + 0.45) continue;

      if (ly > 9.4 && Math.abs(lx) < hw * 0.78) {
        const lipY = 9.4 + Math.sqrt(Math.max(0, 1 - (lx / (hw * 0.84)) ** 2)) * 2.1;
        if (ly > lipY) continue;
      }

      const nx = clamp(lx / Math.max(1, hw), -1, 1);
      const nz = Math.sqrt(Math.max(0.04, 1 - nx * nx));
      const ny = -0.22;
      const diff = clamp(-0.56 * nx + -0.60 * ny + 0.57 * nz, -0.5, 1);
      const spec = Math.pow(clamp(-0.34 * nx + -0.38 * ny + 0.86 * nz, 0, 1), 22);

      const isUpperBand = ly >= -5.8 && ly <= -4.7;
      const isLowerBand = ly >= 2.1 && ly <= 3.1;
      const isJadeBelt = ly > -4.7 && ly < 2.1;
      const isRimLip = ly > 9.0;
      const isEdge = Math.abs(lx) > hw - 0.85 || ly < -12.8;

      const phi = Math.atan2(nx, nz) + st.spinPhase;
      const runeCol = ((phi * 4 / TAU) % 1 + 1) % 1;
      const inUpperRune = ly >= -10.5 && ly <= -6.8 && (Math.abs(runeCol - 0.5) < 0.14 || (Math.abs(ly + 8.6) < 0.58 && Math.abs(runeCol - 0.5) < 0.28));
      const inJadeGlyph = isJadeBelt && (Math.abs(((phi * 5 / TAU) % 1 + 1) % 1 - 0.5) < 0.12) && Math.abs(ly + 1.3) < 1.5;

      let onCrack = false;
      let nearCrack = false;
      if (st.crackK > 0.04) {
        const c1 = Math.abs((lx - (ly + 7) * 0.45) + Math.sin(ly * 1.15) * 1.8);
        const c2 = Math.abs((lx + (ly - 1) * 0.58) - Math.cos(ly * 1.25) * 1.7);
        const c3 = Math.abs(lx - 1.5 + Math.sin(ly * 0.9) * 2.1);
        const reach = -13 + st.crackK * 27;
        const w1 = 0.55 + st.crackK * 0.72;
        if (ly < reach && (c1 < w1 || (st.crackK > 0.25 && c2 < w1 * 0.9) || (st.crackK > 0.52 && c3 < w1 * 0.85))) {
          onCrack = true;
        } else if (ly < reach + 1 && (c1 < w1 + 1.1 || (st.crackK > 0.25 && c2 < w1 + 1.0))) {
          nearCrack = true;
        }
      }

      if (onCrack) {
        p.px(px, py, st.crackK > 0.48 ? WHITE : Sn[4]);
        continue;
      }
      if (nearCrack) {
        p.px(px, py, Bz[0]);
        continue;
      }

      let col;
      if (isEdge) {
        col = Bz[0];
      } else if (inUpperRune || inJadeGlyph) {
        const gPulse = st.clapperHot > 0.45 ? Gd[3] : (st.runePulse > 0.65 ? Sn[4] : Sn[3]);
        col = st.clapperHot > 0.78 ? WHITE : gPulse;
      } else if (isJadeBelt) {
        const jVal = 0.44 + 0.46 * diff + 0.42 * spec;
        if (spec > 0.82) col = Jd[5];
        else if (jVal > 0.76) col = Jd[4];
        else if (jVal > 0.50) col = Jd[3];
        else if (jVal > 0.26) col = Jd[2];
        else col = Jd[1];
      } else {
        const bVal = 0.36 + 0.42 * diff + 0.45 * spec + (isUpperBand || isLowerBand || isRimLip ? 0.14 : 0);
        if (spec > 0.88) col = WHITE;
        else if (bVal > 0.82) col = Bz[6];
        else if (bVal > 0.64) col = Bz[5];
        else if (bVal > 0.46) col = Bz[4];
        else if (bVal > 0.30) col = Bz[3];
        else if (bVal > 0.16) col = Bz[2];
        else col = Bz[1];
      }

      p.px(px, py, col);
    }
  }

  p.glow(cx, cy - 4, 22, st.clapperHot > 0.55 ? Gd[3] : Sn[2], 0.20 + 0.20 * st.runePulse);
}

function drawClapperSpirit(p, st, Sn, Gd, t) {
  if (st.gone) return;
  const ca = Math.cos(st.tilt), sa = Math.sin(st.tilt);
  const wx = st.x + st.clapperX * ca - st.clapperY * sa;
  const wy = st.cy + st.clapperX * sa + st.clapperY * ca;

  const r = 3.2 + 0.6 * st.clapperHot + 0.3 * Math.sin(t * 14);
  const ramp = st.clapperHot > 0.45 ? [Gd[1], Gd[2], Gd[3], Gd[4], WHITE] : Sn;
  p.disc(wx, wy, r + 1.5, ramp[2], 0.42);
  p.circle(wx, wy, r, ramp[3]);
  p.circle(wx, wy, r * 0.66, ramp[4]);
  p.circle(wx - 0.5, wy - 0.5, Math.max(1.0, r * 0.36), WHITE);
  p.glow(wx, wy, 15 + 8 * st.clapperHot, ramp[3], 0.52 + 0.35 * st.clapperHot);
}

function draw3dMusicNote(p, note, Sn, alpha) {
  if (alpha <= 0.03) return;
  const sprite = note.beam ? NOTE_BEAM : NOTE_SINGLE;
  const h = sprite.length;
  const w = sprite[0].length;
  const ox = Math.round(note.x - w * 0.5);
  const oy = Math.round(note.y - h * 0.5);

  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (sprite[r][c] !== "#") continue;
      p.blend(ox + c + 1, oy + r + 1, Sn[1], alpha * 0.88);
      const col = r <= 1 && c <= 3 ? WHITE : (r + c) % 3 === 0 ? Sn[4] : Sn[3];
      p.blend(ox + c, oy + r, col, alpha);
    }
  }
  p.glow(note.x, note.y, 11, Sn[3], 0.46 * alpha);
}

function drawSdfRing(p, cx, cy, r, sy, thick, col, alpha, X0, X1, Y0, Y1) {
  if (r < 1.5 || alpha <= 0.02) return;
  const ry = Math.max(1.5, r * sy);
  const minX = Math.max(X0, Math.floor(cx - r - thick - 1));
  const maxX = Math.min(X1, Math.ceil(cx + r + thick + 1));
  const minY = Math.max(Y0, Math.floor(cy - ry - thick - 1));
  const maxY = Math.min(Y1, Math.ceil(cy + ry + thick + 1));

  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const nx = (px - cx) / r;
      const ny = (py - cy) / ry;
      const ell = Math.hypot(nx, ny);
      if (ell < 0.02) continue;
      const grad = Math.hypot(nx / r, ny / ry) / ell;
      const dPx = Math.abs(ell - 1.0) / Math.max(1e-4, grad);
      if (dPx < thick) {
        p.blend(px, py, col, alpha * (1 - dPx / thick));
      }
    }
  }
}

// `sword-slash.js`-grade RAZOR-SHARP FEATHERED SONIC BLADE ARC (Lines & light, ZERO solid painted color blocks!)
// Drawn radially along expanding shock shell at angle `ang` with:
//   - 1-2px blazing WHITE razor rim (`q < 0.16`)
//   - Bright GOLD-CYAN harmonic energy edge (`q < 0.45`)
//   - Steeply feathered translucent acoustic wake striations (`q in 0.45..1.0`, fading alpha cleanly to 0!)
//   - Secondary thinner trailing harmonic echo blade + crackling jagged air-distortion refraction zig-zags!
function drawRazorSonicWave(p, cx, cy, R, ang, span, W, ageU, Gd, Sn, alpha, t, bladeIdx, X0, X1, Y0, Y1) {
  if (R < 4 || W < 0.5 || alpha <= 0.03) return;
  const halfSpan = span * 0.5;
  const minX = Math.max(X0, Math.floor(cx - R - 3));
  const maxX = Math.min(X1, Math.ceil(cx + R + 3));
  const minY = Math.max(Y0, Math.floor(cy - R - 3));
  const maxY = Math.min(Y1, Math.ceil(cy + R + 3));

  for (let py = minY; py <= maxY; py++) {
    for (let px = minX; px <= maxX; px++) {
      const dx = px - cx, dy = py - cy;
      const r = Math.hypot(dx, dy);
      if (r > R + 0.6 || r < R - W - 2.0) continue;

      const dAng = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - ang), Math.cos(Math.atan2(dy, dx) - ang)));
      if (dAng > halfSpan) continue;

      const v = 1 - dAng / halfSpan; // 1 at blade apex, 0 at razor tips
      const localW = W * Math.pow(Math.sin(v * Math.PI * 0.5), 0.72);
      if (localW < 0.4) continue;

      const q = (R - r) / localW;
      if (q < 0 || q > 1) continue;

      // Harmonic concentric interference lines inside the feathered wake (`高频声波干涉纹理`, not flat block!)
      const striation = Math.sin(q * 15.0 + dAng * 4.0);
      if (q > 0.50 && striation < -0.15) continue;

      let col;
      if (q < 0.17 && ageU < 0.65) col = WHITE;
      else if (q < 0.38) col = Gd[4];
      else if (q < 0.60) col = Gd[3];
      else if (q < 0.80) col = Gd[2];
      else col = Gd[1];

      // Sharp razor rim fading smoothly into translucent mist tail (`v` tip taper + `1 - q` trail fade!)
      const trailA = Math.pow(1 - q, 1.35) * (q < 0.25 ? 1.0 : 0.76);
      const tipA = Math.min(1, v * 2.4);
      p.blend(px, py, col, alpha * trailA * tipA);
    }
  }

  // Secondary thinner echo blade just inside the primary shock rim (`sword-slash` echo layer!)
  const R2 = R - W * 0.92 - 2.0;
  if (R2 > 6) {
    const steps = Math.max(16, Math.ceil(R2 * span * 0.75));
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = ang + (u - 0.5) * span * 0.78;
      const ex = cx + Math.cos(a) * R2;
      const ey = cy + Math.sin(a) * R2;
      if (ex > X0 && ex < X1 && ey > Y0 && ey < Y1) {
        p.blend(ex, ey, Math.sin(u * Math.PI) > 0.65 ? Gd[4] : Gd[2], alpha * 0.78 * Math.sin(u * Math.PI));
      }
    }
  }

  // Sharp air-distortion refraction zig-zags (`音波刃扩散时的空气扭曲折线`) crackling across outer air edge!
  const rSeed = rng(709, bladeIdx, Math.floor(t * 26));
  for (let side = -1; side <= 1; side += 2) {
    const aStart = ang + side * halfSpan * 0.62;
    const x0 = cx + Math.cos(aStart) * (R + 1.5);
    const y0 = cy + Math.sin(aStart) * (R + 1.5);
    const x1 = clamp(cx + Math.cos(aStart + side * 0.14) * Math.max(4, R - 16), X0 + 4, X1 - 4);
    const y1 = clamp(cy + Math.sin(aStart + side * 0.14) * Math.max(4, R - 16), Y0 + 4, Y1 - 4);
    const zPath = bolt(rSeed, x0, y0, x1, y1, { jag: 0.44, depth: 3 });
    for (let k = 1; k < zPath.length; k++) {
      p.line(zPath[k - 1][0], zPath[k - 1][1], zPath[k][0], zPath[k][1], k === 1 ? WHITE : Gd[2], alpha * 0.88);
    }
  }

  // Tip sparkle & tight glow at the blade apex
  const ax = cx + Math.cos(ang) * R, ay = cy + Math.sin(ang) * R;
  if (ax > X0 + 4 && ax < X1 - 4 && ay > Y0 + 4 && ay < Y1 - 4) {
    if (ageU < 0.5) sparkle(p, ax, ay, 4.5 * (1 - ageU), WHITE, Gd[3], alpha * 0.7);
    p.glow(ax, ay, 14, Gd[3], 0.32 * alpha);
  }
}

// Jagged dissonant distortion wave ring (`刺耳的失真波纹`) & 360° high-frequency standing-wave shell
function drawDistortionRing(p, cx, cy, rBase, amp, col1, col2, alpha, phase, X0, X1, Y0, Y1) {
  if (rBase < 2 || alpha <= 0.03) return;
  const pts = [];
  const segs = 40;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * TAU;
    const jag = ((i % 2 === 0 ? 1 : -1) * 0.65 + Math.sin(a * 7 + phase) * 0.5) * amp;
    const rr = rBase + jag;
    pts.push([clamp(cx + Math.cos(a) * rr, X0 + 2, X1 - 2), clamp(cy + Math.sin(a) * rr, Y0 + 2, Y1 - 2)]);
  }
  for (let i = 1; i < pts.length; i++) {
    const col = i % 2 === 0 ? col1 : col2;
    p.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], col, alpha);
  }
}

export function create(o) {
  const Bz = fit(o.palette, 8);
  const Jd = fit(o.jade, 6);
  const Sn = fit(o.sonic, 6);
  const Gd = fit(o.goldSonic, 6);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const [CW, CH] = meta.size;
  const [OX, OY] = meta.origin;
  const X0 = -OX + 4, X1 = CW - OX - 4, Y0 = -OY + 4, Y1 = CH - OY - 4;

  const ps = new Particles({
    rng: R,
    ground: floor,
    sparks: [WHITE, Gd[4], Gd[3], Gd[2], Jd[4]],
    haze: Jd[3],
  });
  const bits = new Bits({ ground: floor });
  const lights = new Lights();

  const ripples = [];
  const notes = [];
  const floorDents = [];
  const distWaves = [];

  // 6 SYMMETRIC 360-DEGREE HIGH-FREQUENCY SONIC SCYTHES (every 60 deg around the spinning bell!)
  const sonicBlades = Array.from({ length: 6 }, (_, i) => ({
    a: (i / 6) * TAU + 0.25,
    speed: 148,
    span: 0.92,
    thick: 8.5,
    delay: (i % 2) * 0.02,
  }));

  // 6 OMNIDIRECTIONAL 360-DEGREE IMPACT BURST NODES matching all 6 blade directions (`360度无死角命中音爆炸裂`)!
  const hitNodes360 = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * TAU + 0.25;
    return {
      x: X_ATK + Math.cos(a) * 62,
      y: clamp(Y_ATK + Math.sin(a) * 44, Y0 + 14, -4),
      a,
    };
  });

  let t = 0;
  let idleWaveAcc = 0;
  let tap1Done = false;
  let tap2Done = false;
  let jetBlastAcc = 0;
  let clangIdx = 0;
  let detDone = false;
  let hit360Done = false;
  let koDist1Done = false;
  let koDist2Done = false;
  let shatterDone = false;
  let koDustAcc = 0;

  const spawnNote = (dir, idx) => {
    notes.push({
      ang: (idx / 4) * TAU + dir * 0.4,
      r: 10,
      rTarget: 23 + (idx % 2) * 5,
      yOff: -8 + (idx % 3) * 6,
      vAng: 2.6 + (idx % 2) * 0.5,
      beam: idx % 2 === 1,
      age: 0,
      max: 1.85,
      x: X_IDLE,
      y: Y_IDLE,
    });
  };

  return {
    update(dt) {
      t += dt;
      const st = bellStateAt(t);

      // 1. IDLE: Faint water-ripple soundwaves radiating from gently swinging clapper
      if (t < T_QUIRK || (t >= T_POST && t < T_KO)) {
        idleWaveAcc += dt * 1.9;
        if (idleWaveAcc >= 1) {
          idleWaveAcc -= 1;
          ripples.push({ x: st.x + st.clapperX * 0.5, y: st.cy + 10, r: 4, maxR: 34, sy: 0.58, thick: 1.6, age: 0, max: 0.85, col: Sn[3], alpha: 0.65 });
        }
      }

      // 2. ECO QUIRK: Cheerful dual tap -> dancing glowing 3D cyan musical notes
      if (!tap1Done && t >= T_TAP1) {
        tap1Done = true;
        lights.add(st.x + 6, st.cy + 8, 34, Sn[4], 0.85, 0.22);
        ripples.push({ x: st.x + 6, y: st.cy + 8, r: 5, maxR: 30, sy: 0.85, thick: 1.8, age: 0, max: 0.45, col: Sn[4], alpha: 0.85 });
        spawnNote(1, 0);
        spawnNote(1, 1);
      }
      if (!tap2Done && t >= T_TAP2) {
        tap2Done = true;
        lights.add(st.x - 6, st.cy + 8, 38, Sn[4], 0.90, 0.24);
        ripples.push({ x: st.x - 6, y: st.cy + 8, r: 5, maxR: 32, sy: 0.85, thick: 1.8, age: 0, max: 0.45, col: WHITE, alpha: 0.88 });
        spawnNote(-1, 2);
        spawnNote(-1, 3);
      }
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        n.age += dt;
        n.ang += n.vAng * dt;
        n.r = lerp(n.r, n.rTarget, Math.min(1, dt * 4.5));
        n.x = st.x + Math.cos(n.ang) * n.r;
        n.y = st.cy + n.yOff + Math.sin(n.ang * 2.0) * 5.0 + Math.sin(n.ang) * 4.0;
        if (R.chance(10 * dt)) {
          ps.spawn(P.STAR, n.x, n.y, R.range(-8, 8), -R.range(8, 22), 0.35, Sn[4], 0.9);
        }
        if (n.age >= n.max) {
          for (let k = 0; k < 4; k++) {
            ps.spawn(P.MOTE, n.x, n.y, R.range(-18, 18), R.range(-18, 12), 0.35, Sn[4], 0.8);
          }
          notes.splice(i, 1);
        }
      }

      // 3. MOVE: Backward sonic-jet blasts propelling dash + persistent floor air-ripple dents
      if (t >= T_JET0 && t < T_JET_END) {
        jetBlastAcc += dt * 7.8;
        while (jetBlastAcc >= 1) {
          jetBlastAcc -= 1;
          const ca = Math.cos(st.tilt), sa = Math.sin(st.tilt);
          const mx = st.x + (-10 * sa);
          const my = st.cy + (10 * ca);
          ripples.push({ x: mx - 4, y: my + 2, r: 3, maxR: 23, sy: 0.72, thick: 2.2, age: 0, max: 0.36, col: Sn[4], alpha: 0.90 });
          floorDents.push({ x: st.x - 4, age: 0, max: 1.45, rMax: 16 });
          lights.add(mx - 4, my + 2, 26, Sn[3], 0.70, 0.16);
          for (let k = 0; k < 6; k++) {
            ps.spawn(P.MOTE, mx, my, -R.range(52, 118), R.range(-10, 26), 0.28, R.pick([WHITE, Sn[4], Jd[4]]), 1.15);
          }
        }
      }
      for (let i = floorDents.length - 1; i >= 0; i--) {
        floorDents[i].age += dt;
        if (floorDents[i].age >= floorDents[i].max) floorDents.splice(i, 1);
      }

      // 4. ATTACK: Accelerating clang strikes -> 360° Feathered Razor Sonic Blades -> 360° OMNIDIRECTIONAL High-Frequency Hit Bursts!
      while (clangIdx < CLANG_TIMES.length && t >= CLANG_TIMES[clangIdx]) {
        const rightHit = clangIdx % 2 === 0;
        clangIdx++;
        lights.add(st.x + (rightHit ? 8 : -8), st.cy + 6, 38, Gd[3], 0.92, 0.16);
        ripples.push({ x: st.x, y: st.cy + 2, r: 6, maxR: 42, sy: 0.78, thick: 2.0, age: 0, max: 0.34, col: Gd[4], alpha: 0.90 });
        for (let k = 0; k < 10; k++) {
          const a = R.range(0, TAU);
          ps.spawn(P.SPARK, st.x, st.cy + 6, Math.cos(a) * R.range(50, 125), Math.sin(a) * R.range(40, 105), 0.24);
        }
      }

      if (!detDone && t >= T_DET) {
        detDone = true;
        lights.add(X_ATK, Y_ATK, 96, Gd[3], 0.96, 0.45);
        lights.add(X_ATK, Y_ATK, 48, WHITE, 0.98, 0.18);
        ripples.push({ x: X_ATK, y: Y_ATK, r: 8, maxR: 88, sy: 0.86, thick: 2.8, age: 0, max: 0.56, col: WHITE, alpha: 0.95 });
        for (let i = 0; i < 42; i++) {
          const a = R.range(0, TAU), sp = R.range(95, 240);
          ps.spawn(P.SPARK, X_ATK, Y_ATK, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.24, 0.55));
        }
      }

      if (!hit360Done && t >= T_HIT360) {
        hit360Done = true;
        // Omnidirectional 360-degree high-frequency sonic bursts around ALL 6 directions + floor shockwave!
        lights.add(X_ATK, Y_ATK, 104, Gd[3], 0.86, 0.72);
        ripples.push({ x: X_ATK, y: 0.5, r: 16, maxR: 92, sy: 0.22, thick: 2.8, age: 0, max: 0.65, col: Gd[4], alpha: 0.94 });
        ripples.push({ x: X_ATK, y: Y_ATK, r: 44, maxR: 86, sy: 0.88, thick: 2.2, age: 0, max: 0.50, col: WHITE, alpha: 0.90 });
        for (const hn of hitNodes360) {
          lights.add(hn.x, hn.y, 44, Gd[3], 0.90, 0.44);
          lights.add(hn.x, hn.y, 24, WHITE, 0.96, 0.16);
          for (let k = 0; k < 12; k++) {
            const a = hn.a + R.range(-0.95, 0.95), sp = R.range(56, 165);
            ps.spawn(k % 2 ? P.SPARK : P.STAR, hn.x, hn.y, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.32, 0.78), R.pick([WHITE, Gd[4], Gd[3], Gd[2]]), R.range(1.2, 2.2));
          }
          for (let k = 0; k < 5; k++) {
            const a = hn.a + R.range(-0.8, 0.8), sp = R.range(42, 118);
            bits.add({
              kind: B.SHARD, x: hn.x, y: hn.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 28,
              g: 0.72, drag: 0.48, bounce: 0.30, life: R.range(0.48, 0.88), a: R.range(0, TAU), va: R.range(-18, 18), s: R.range(1.6, 2.9), c: R.pick([WHITE, Gd[3], Gd[2]]),
            });
          }
        }
      }

      // 5. KO: Harsh distortion waves + widening bell cracks -> Explosive shatter into bronze & jade dust!
      if (!koDist1Done && t >= T_KO + 0.18) {
        koDist1Done = true;
        lights.add(st.x, st.cy, 36, Sn[4], 0.56, 0.22);
        distWaves.push({ x: st.x, y: st.cy, age: 0, max: 0.46, rMax: 50, phase: 1.2 });
      }
      if (!koDist2Done && t >= T_KO + 0.44) {
        koDist2Done = true;
        lights.add(st.x, st.cy, 44, Sn[3], 0.62, 0.20);
        distWaves.push({ x: st.x, y: st.cy, age: 0, max: 0.42, rMax: 58, phase: 3.7 });
      }
      for (let i = distWaves.length - 1; i >= 0; i--) {
        distWaves[i].age += dt;
        if (distWaves[i].age >= distWaves[i].max) distWaves.splice(i, 1);
      }

      if (!shatterDone && t >= T_SHATTER) {
        shatterDone = true;
        lights.add(X_ATK, -34, 92, Jd[4], 0.98, 0.75);
        lights.add(X_ATK, -34, 76, Bz[5], 0.90, 0.85);
        lights.add(X_ATK, -34, 46, WHITE, 0.98, 0.22);

        for (let i = 0; i < 38; i++) {
          const a = R.range(0, TAU), sp = R.range(38, 165);
          const isJade = i % 3 === 0;
          bits.add({
            kind: i % 2 === 0 ? B.CHUNK : B.SHARD,
            x: X_ATK + R.range(-8, 8),
            y: -34 + R.range(-8, 8),
            vx: Math.cos(a) * sp * 1.15,
            vy: Math.sin(a) * sp * 0.75 - R.range(24, 78),
            g: 0.78,
            drag: 0.36,
            bounce: 0.38,
            life: R.range(0.62, 1.06),
            a: R.range(0, TAU),
            va: R.range(-18, 18),
            s: R.range(2.2, 4.2),
            c: isJade ? R.pick([Jd[4], Jd[3], WHITE]) : R.pick([Bz[6], Bz[5], Bz[4]]),
          });
        }
        for (let i = 0; i < 98; i++) {
          const a = R.range(0, TAU), sp = R.range(18, 140);
          const col = i % 2 === 0 ? R.pick([Jd[5], Jd[4], Jd[3]]) : R.pick([Bz[6], Bz[5], Bz[4]]);
          ps.spawn(
            i % 3 === 0 ? P.STAR : P.MOTE,
            X_ATK + R.range(-10, 10),
            -34 + R.range(-10, 10),
            Math.cos(a) * sp,
            Math.sin(a) * sp * 0.78 - R.range(10, 42),
            R.range(0.55, 1.12),
            col,
            R.range(1.1, 2.3)
          );
        }
      }

      if (t >= T_SHATTER && t < T_END - 0.55) {
        koDustAcc += dt * 42;
        while (koDustAcc >= 1) {
          koDustAcc -= 1;
          ps.spawn(
            P.FLAKE,
            X_ATK + R.range(-46, 46),
            -34 + R.range(-26, 18),
            R.range(-14, 14),
            -R.range(14, 34),
            R.range(0.32, 0.55),
            R.pick([Jd[4], Bz[5], Jd[5], Bz[6]]),
            R.range(0.9, 1.6)
          );
        }
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].age += dt;
        if (ripples[i].age >= ripples[i].max) ripples.splice(i, 1);
      }

      bits.update(dt);
      for (let i = bits.list.length - 1; i >= 0; i--) {
        if (t > T_END - 0.16 || bits.list[i].x < X0 + 6 || bits.list[i].x > X1 - 6) bits.list.splice(i, 1);
      }
      ps.update(dt);
      if (t >= T_END - 0.10) ps.list.length = 0;
      cullParticles(ps, X0, Y0, X1, Y1);
      lights.update(dt);
    },

    drawBack(p) {
      if (t >= T_END - 0.02) return;
      const st = bellStateAt(t);

      if (!st.gone) {
        shadow(p, st.x, 1, 14, 2.4, Bz[0], 0.50);
        p.glow(st.x, 0, 18, st.clapperHot > 0.55 ? Gd[3] : Sn[2], 0.22);
      }

      const koFadeAll = 1 - smooth(T_SHATTER, T_END - 0.25, t);
      for (const fd of floorDents) {
        const u = fd.age / fd.max;
        const a = (1 - smooth(0.35, 1.0, u)) * 0.80 * koFadeAll;
        const r = 4 + fd.rMax * ease.outCubic(Math.min(1, u * 2.2));
        drawSdfRing(p, fd.x, 0.5, r, 0.25, 2.1, Sn[4], a, X0, X1, Y0, Y1);
        drawSdfRing(p, fd.x - 2, 0.5, r * 0.62, 0.25, 1.2, WHITE, a * 0.65, X0, X1, Y0, Y1);
      }

      for (const n of notes) {
        if (Math.sin(n.ang) < 0) {
          const nf = (1 - smooth(0.75, 1.0, n.age / n.max)) * 0.88;
          draw3dMusicNote(p, n, Sn, nf);
        }
      }

      drawSpiritBell(p, st, Bz, Jd, Sn, Gd, t, true);
      ps.draw(p, "back");
    },

    draw(p) {
      if (t >= T_END - 0.02) return;
      const st = bellStateAt(t);

      if (st.jetMix > 0.2 && !st.gone) {
        const ca = Math.cos(st.tilt), sa = Math.sin(st.tilt);
        const mx = st.x - 12 * sa;
        const my = st.cy + 12 * ca;
        p.beam(mx, my, mx - 18 * st.jetMix, my + 7 * st.jetMix, 3.2 * st.jetMix, (u) => (u < 0.35 ? WHITE : Sn[4]), 0.68 * st.jetMix);
      }

      drawClapperSpirit(p, st, Sn, Gd, t);
      drawSpiritBell(p, st, Bz, Jd, Sn, Gd, t, false);

      for (const n of notes) {
        if (Math.sin(n.ang) >= 0) {
          const nf = (1 - smooth(0.75, 1.0, n.age / n.max)) * 0.98;
          draw3dMusicNote(p, n, Sn, nf);
        }
      }

      for (const rp of ripples) {
        const u = rp.age / rp.max;
        const r = lerp(rp.r, rp.maxR, ease.outCubic(u));
        const a = (1 - u) * rp.alpha;
        drawSdfRing(p, rp.x, rp.y, r, rp.sy, rp.thick, rp.col, a, X0, X1, Y0, Y1);
      }

      // 4. Stage 4 Attack: 6 Symmetrical 360-degree Feathered Razor Sonic Blades (`sword-slash` crisp lines + light, NO blobs!)
      if (t >= T_DET && t < T_KO) {
        const q = t - T_DET;
        if (q < 0.30) {
          const fk = 1 - q / 0.30;
          flare(p, X_ATK, Y_ATK, 54 * fk, fk * 0.98, [Gd[1], Gd[2], Gd[3], WHITE]);
        }

        for (let i = 0; i < sonicBlades.length; i++) {
          const sb = sonicBlades[i];
          const bAge = q - sb.delay;
          if (bAge < 0 || bAge > 0.56) continue;
          const bu = bAge / 0.56;
          const rCur = 14 + ease.outCubic(bu) * 74;
          const aBlade = (1 - smooth(0.45, 1.0, bu)) * 0.96;
          drawRazorSonicWave(p, X_ATK, Y_ATK, rCur, sb.a, sb.span, sb.thick * (1 - bu * 0.35), bu, Gd, Sn, aBlade, t, i, X0, X1, Y0, Y1);
        }
      }

      // 360-degree Omnidirectional High-Frequency Sonic Detonation (`360度无死角四周命中音爆炸裂`!)
      if (t >= T_HIT360 && t < T_KO) {
        const dtH = t - T_HIT360;
        if (dtH < 0.54) {
          const sk = 1 - dtH / 0.54;
          // 6 radial high-frequency starburst detonation nodes & shock-lances across ALL 360° (no bubble rings!)
          for (let i = 0; i < hitNodes360.length; i++) {
            const hn = hitNodes360[i];
            if (dtH < 0.32) {
              const fn = 1 - dtH / 0.32;
              flare(p, hn.x, hn.y, 32 * fn, fn * 0.96, [Gd[2], Gd[3], WHITE]);
            }
            for (let s = 0; s < 3; s++) {
              const ang = hn.a + (s - 1) * 0.58 + dtH * 1.4;
              const L = 12 + dtH * 28;
              p.beam(
                clamp(hn.x - Math.cos(ang) * L * 0.4, X0 + 2, X1 - 2),
                clamp(hn.y - Math.sin(ang) * L * 0.4, Y0 + 2, Y1 - 2),
                clamp(hn.x + Math.cos(ang) * L, X0 + 2, X1 - 2),
                clamp(hn.y + Math.sin(ang) * L, Y0 + 2, Y1 - 2),
                1.5 * sk + 0.4,
                sk > 0.55 ? WHITE : s === 1 ? Gd[3] : Gd[2],
                sk * 0.94
              );
            }
          }
          // Dual concentric 360-degree jagged standing-wave air-distortion spheres enclosing the entire sonic dome!
          drawDistortionRing(p, X_ATK, Y_ATK, 50 + 38 * ease.outCubic(dtH / 0.54), 4.4 * sk, WHITE, Gd[3], sk * 0.92, t * 28, X0, X1, Y0, Y1);
          drawDistortionRing(p, X_ATK, Y_ATK, 34 + 36 * ease.outCubic(dtH / 0.54), 3.0 * sk, Gd[3], Gd[2], sk * 0.72, -t * 22 + 1.1, X0, X1, Y0, Y1);
        }
      }

      for (const dw of distWaves) {
        const u = dw.age / dw.max;
        const r = 10 + dw.rMax * ease.outCubic(u);
        drawDistortionRing(p, dw.x, dw.y, r, 4.4 * (1 - u * 0.38), WHITE, Sn[3], (1 - u) * 0.94, t * 35 + dw.phase, X0, X1, Y0, Y1);
      }

      const koBitFade = 1 - smooth(T_END - 0.45, T_END - 0.08, t);
      for (const b of bits.list) {
        const bf = clamp(b.life / 0.25) * (t > T_SHATTER ? koBitFade : 1);
        p.disc(b.x, b.y, b.s * 0.72, b.c || Jd[4], bf);
        p.blend(Math.round(b.x), Math.round(b.y), WHITE, bf * 0.85);
      }

      if (t >= T_SHATTER && t < T_SHATTER + 0.34) {
        const sk = 1 - (t - T_SHATTER) / 0.34;
        flare(p, X_ATK, -34, 50 * sk, sk * 0.96, [Jd[3], Bz[5], WHITE]);
        drawSdfRing(p, X_ATK, -34, 8 + 46 * (1 - sk), 1.0, 2.4, Jd[4], sk * 0.90, X0, X1, Y0, Y1);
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
