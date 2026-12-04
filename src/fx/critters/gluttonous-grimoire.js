// The Gluttonous Grimoire ("critters/gluttonous-grimoire" — 【噬页书怪小怪物特效】):
// A hovering old leather spellbook with a golden eye set into its spine. Six sustained states over 12 s:
//   1. IDLE: it floats, breathing; its leaves flip like small wings, glowing characters seep out of the pages and
//      drift back in, the stitched mouth at its seam smacks twice, the bookmark ribbon wags like a tail, and the
//      golden eye blinks and glances around.
//   2. QUIRK: it tracks a drifting string of characters, gapes and swallows them whole, swells up savouring the
//      mouthful, burps, and spits a spray of garbled glyphs. The glyphs tumble down and land spelling 大王 — then
//      one last stray dot lands beside the 王 and the book reads its own typo (大玉): mortified, it inhales the dot
//      back, slams its cover shut, blushes, and a moment later cracks the cover open a sliver to peek out.
//   3. MOVE: legless page-wing flight. Both covers snap wide open and the leaves inside fan out as wings that
//      beat; the book rides a wave up and down, shedding falling letter afterimages and paper scraps.
//   4. ATTACK: it rears, gapes its whole body into one maw of page-corner teeth, lunges, clamps a floating slate
//      and bites down three times — each bite stamps a black glyph imprint into the slate with a cracking burst —
//      then spits the slate out with a spray of ink.
//   5. SKILL: it opens to a page and writes 滑倒 in glowing ink that pours off the page and floods the floor as a
//      spreading pool of black ink; it flips to a fresh page and writes 坠落, and a boulder built of characters
//      falls out of the sky into the pool; then it slams shut and inhales every last character back in.
//   6. KO: the golden eye gutters out, the leaves peel away one by one and crumble to ash, the cover sinks shut,
//      the spine splits, the book collapses into a heap of loose pages that a gust lifts into motes of glowing
//      characters.
// Built on the core toolkit (Particles / Bits / Lights) and the critters' Layer and shadow helpers; the glyph
// brush, the ink pool, the imprint bursts and the character boulder are written for this effect.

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
  hash,
  sparkle,
  mix,
  TAU,
  WHITE,
} from "../../core/index.js";
import { Layer, pool as lightPool } from "../pickups/_lib.js";
import { shadow } from "./_lib.js";

export const meta = {
  id: "critters/gluttonous-grimoire",
  name: "Gluttonous grimoire",
  category: "critters",
  desc: "A leather spellbook eats a floating sentence, burps a typo, flies on page-wings, bites a slate, floods the floor with ink, and scatters into light.",
  author: "arena-agent",
  tags: ["critter", "monster", "book", "grimoire", "glyph", "text", "ink", "typography", "one-shot"],
  size: [384, 208],
  origin: [150, 172],
  fps: 30,
  duration: 12.0,
  loop: false,
  bg: "ground",
  options: {
    // worn oxblood leather: deepest shadow -> lit edge
    palette: ["#150a0f", "#2e1219", "#521f27", "#7a302e", "#a65340", "#cf8156", "#eeb684"],
    // foxed parchment
    paper: ["#191411", "#463a2d", "#857252", "#c0a87c", "#e4cfa0", "#f7ebc4", "#fffce8"],
    // gilt fittings
    gold: ["#2a1a06", "#6e460a", "#a87410", "#d8a422", "#f4cf50", "#fff0a2", "#fffbe0"],
    // the ink
    ink: ["#040308", "#0a0810", "#130f1a", "#1e1728", "#2e2340", "#4a3660"],
    // the slate target
    stone: ["#0e0e12", "#1e1e26", "#34343f", "#52525f", "#727282", "#9c9cab"],
    seed: 7,
  },
};

// ---------------------------------------------------------------- timeline
const T_QUIRK = 1.80;
const T_MOVE = 4.30;
const T_ATK = 5.90;
const T_SKILL = 8.10;
const T_KO = 10.35;
const T_END = meta.duration;

// quirk beats
const Q_TRACK = 1.90;
const Q_GAPE = 2.08;
const Q_EAT = 2.24;
const Q_CHEW = 2.32;
const Q_GULP = 2.60;
const Q_BURP = 2.72;
const Q_SPIT = 2.84;
const Q_SETTLE = 3.08;
const Q_TYPO = 3.44;
const Q_DOT = 3.60;
const Q_SUCK = 3.76;
const Q_SHUT = 3.90;
const Q_PEEK = 4.06;

// move beats
const M_LAUNCH = 4.46;
const M_BRAKE = 5.66;

// attack beats
const A_REAR = 5.94;
const A_LUNGE = 6.20;
const A_SNAP1 = 6.36;
const A_OPEN2 = 6.48;
const A_SNAP2 = 6.58;
const A_OPEN3 = 6.70;
const A_SNAP3 = 6.80;
const A_STRAIN = 6.88;
const A_SPIT = 7.28;
const A_DONE = 8.10;

// skill beats
const S_PAGE = 8.22;
const S_WRITE = 8.38;
const S_CAST = 8.96;
const S_SPLASH = 9.06;
const S_FLIP = 9.44;
const S_WRITE2 = 9.60;
const S_CONDENSE = 9.74;
const S_DROP = 9.90;
const S_IMPACT = 10.20;
const S_SHUT = 10.24;

// ko beats
const K_DIM = 10.40;
const K_PEEL = 10.54;
const K_CLOSE = 10.88;
const K_SPLIT = 10.98;
const K_FALL = 11.10;
const K_WIND = 11.30;
const K_GONE = 11.96;

// ---------------------------------------------------------------- places (local px, floor is y = 0)
const X_IDLE = -80;
const X_MOVE_END = 4;
const X_ATK = 44;
const X_SKILL = 10;
const X_KO = 34;
const BOOK_Y = -68;      // the book's centre hovers this high
const SLATE_X = 106;     // the drifting slate the book bites
const SLATE_Y = -54;
const POOL_X = 104;      // the ink pool
const ROCK_X = 104;      // where the word-boulder lands
const SCALE = 1.22;

// ---------------------------------------------------------------- brush glyphs (16 x 16 stroke charts)
// A stroke is [x0, y0, x1, y1, width]; the brush lays discs along it, so the shapes read at 6 px and at 40.
const STROKES = {
  "大": [[2.4, 6.2, 13.6, 6.2, 2.1], [8.6, 2.4, 4.6, 14.2, 2.0], [8.6, 6.2, 13.2, 14.2, 2.0]],
  "王": [[3.0, 3.0, 13.0, 3.0, 1.8], [8.0, 3.0, 8.0, 14.0, 1.7], [4.6, 8.0, 11.4, 8.0, 1.5], [2.6, 14.0, 13.4, 14.0, 1.8]],
  "玉": [[3.0, 3.0, 13.0, 3.0, 1.8], [8.0, 3.0, 8.0, 14.0, 1.7], [4.6, 8.0, 11.4, 8.0, 1.5], [2.6, 14.0, 13.4, 14.0, 1.8], [12.4, 10.4, 13.3, 11.4, 2.0]],
  "滑": [
    [3.0, 4.0, 4.0, 5.0, 1.6], [2.5, 7.5, 3.8, 8.6, 1.6], [4.3, 10.5, 2.8, 13.2, 1.6],
    [7.0, 3.0, 14.0, 3.0, 1.5], [7.5, 3.0, 7.5, 8.0, 1.5], [13.5, 3.0, 13.5, 8.0, 1.5], [8.5, 5.4, 12.5, 5.4, 1.2],
    [7.0, 8.0, 14.0, 8.0, 1.5], [7.5, 8.0, 7.5, 13.2, 1.5], [13.5, 8.0, 13.5, 13.2, 1.5],
    [7.5, 10.5, 13.5, 10.5, 1.2], [7.5, 12.4, 13.5, 12.4, 1.2], [13.5, 13.2, 12.3, 14.3, 1.4],
  ],
  "倒": [
    [4.2, 3.0, 1.8, 8.0, 1.8], [3.2, 5.0, 3.2, 14.0, 1.8],
    [6.0, 3.5, 12.0, 3.5, 1.6], [11.5, 3.5, 7.8, 6.6, 1.6], [7.5, 6.6, 10.6, 6.6, 1.5],
    [9.0, 6.6, 9.0, 14.0, 1.6], [6.5, 10.0, 11.5, 10.0, 1.5], [6.0, 14.0, 12.0, 14.0, 1.6],
    [13.4, 4.6, 13.4, 12.6, 1.6], [13.4, 12.6, 12.2, 14.0, 1.4],
  ],
  "坠": [
    [2.2, 2.5, 2.2, 13.8, 1.5],
    [3.6, 3.6, 5.0, 3.6, 1.3], [5.0, 3.6, 5.0, 6.0, 1.3], [5.0, 6.0, 3.6, 6.0, 1.3],
    [3.6, 7.6, 5.0, 7.6, 1.3], [5.0, 7.6, 5.0, 10.0, 1.3], [5.0, 10.0, 3.6, 10.0, 1.3],
    [7.0, 2.8, 9.6, 8.6, 1.7], [12.6, 2.8, 9.6, 8.6, 1.7],
    [6.2, 10.3, 13.3, 10.3, 1.7], [9.8, 10.3, 9.8, 15.0, 1.7], [6.0, 15.0, 13.6, 15.0, 1.6],
  ],
  "落": [
    [2.0, 2.5, 14.0, 2.5, 1.7], [4.8, 0.6, 4.8, 4.4, 1.5], [11.4, 0.6, 11.4, 4.4, 1.5],
    [2.9, 7.2, 3.9, 8.2, 1.5], [2.3, 10.0, 3.5, 11.0, 1.5], [4.2, 12.5, 2.9, 14.0, 1.5],
    [7.0, 6.0, 12.4, 7.6, 1.7], [11.6, 7.6, 8.4, 10.8, 1.7],
    [8.6, 11.0, 13.6, 11.0, 1.5], [8.8, 11.0, 8.8, 15.0, 1.5], [13.4, 11.0, 13.4, 15.0, 1.5], [8.6, 15.0, 13.6, 15.0, 1.5],
  ],
};

// Garbled glyphs: seeded stroke soup, the letters a book hiccups up.
function garbageGlyphs(seed, n) {
  const R = new Rng(seed);
  return Array.from({ length: n }, () => {
    const out = [], k = R.int(2, 4);
    for (let i = 0; i < k; i++) {
      const horiz = R.chance(0.62);
      const x = R.range(3, 11), y = R.range(3, 12), d = R.range(3.5, 8);
      out.push(horiz
        ? [x, y, clamp(x + d, 2, 14), y + R.range(-1.4, 1.4), R.range(1.3, 1.9)]
        : [x, y, x + R.range(-1.4, 1.4), clamp(y + d, 2, 14), R.range(1.3, 1.9)]);
    }
    return out;
  });
}
const GARBAGE = garbageGlyphs(211, 12);
const TRAIL_GLYPHS = garbageGlyphs(977, 16);

// ---------------------------------------------------------------- small tools
const pulse = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * seg(t, a, b)));
const rotP = (x, y, px, py, a) => {
  const c = Math.cos(a), s = Math.sin(a), dx = x - px, dy = y - py;
  return [px + dx * c - dy * s, py + dx * s + dy * c];
};
function strip(a, b, wa, wb) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  const px = -dy / L, py = dx / L;
  return [
    [a[0] + px * wa, a[1] + py * wa], [b[0] + px * wb, b[1] + py * wb],
    [b[0] - px * wb, b[1] - py * wb], [a[0] - px * wa, a[1] - py * wa],
  ];
}
// outward normal of a point on a ring (rings run seam -> fore -> seam, clockwise on the back... so nudge away
// from the centroid: robust whatever the winding)
function outward(pts, i, cen) {
  const dx = pts[i][0] - cen[0], dy = pts[i][1] - cen[1], L = Math.hypot(dx, dy) || 1;
  return [dx / L, dy / L];
}
function qpt(Q, u, v) {
  const tx = Q[0][0] + (Q[1][0] - Q[0][0]) * u, ty = Q[0][1] + (Q[1][1] - Q[0][1]) * u;
  const bx = Q[3][0] + (Q[2][0] - Q[3][0]) * u, by = Q[3][1] + (Q[2][1] - Q[3][1]) * u;
  return [tx + (bx - tx) * v, ty + (by - ty) * v];
}
function roundedRect(x0, y0, x1, y1, r, segs = 2) {
  const pts = [];
  const corner = (cx, cy, a0) => {
    for (let i = 0; i <= segs; i++) {
      const a = a0 + (i / segs) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  corner(x1 - r, y0 + r, -Math.PI / 2);
  corner(x1 - r, y1 - r, 0);
  corner(x0 + r, y1 - r, Math.PI / 2);
  corner(x0 + r, y0 + r, Math.PI);
  return pts;
}
function blinkAt(t, list) {
  let k = 0;
  for (const t0 of list) k = Math.max(k, 1 - clamp(Math.abs(t - t0) / 0.07));
  return k;
}
// Draw a stroke chart at (x, y), `size` px tall, in one color: a brush, not a font.
function brushGlyph(p, strokes, x, y, size, c, a = 1, xf = null) {
  const k = size / 16, pt = xf ?? ((px, py) => [px, py]);
  for (const [x0, y0, x1, y1, w] of strokes) {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * k));
    for (let i = 0; i <= n; i++) {
      const u = i / n, wx = x + (x0 + (x1 - x0) * u) * k, wy = y + (y0 + (y1 - y0) * u) * k;
      const ww = (w * (0.66 + 0.34 * Math.sin(Math.PI * Math.min(1, u * 1.4 + 0.04)))) * 0.5 * k;
      const [sx, sy] = pt(wx, wy);
      if (ww <= 0.55) p.dot(sx, sy, c, a);
      else p.disc(sx, sy, Math.max(0.6, ww), c, a);
    }
  }
}
// The same chart as filled quads, for imprints and letters cut from stone.
function glyphQuads(strokes, x, y, size) {
  const k = size / 16, out = [];
  for (const [x0, y0, x1, y1, w] of strokes) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const r = w * 0.5 * k * 0.96;
    out.push([[x + x0 * k + nx * r, y + y0 * k + ny * r], [x + x1 * k + nx * r, y + y1 * k + ny * r],
      [x + x1 * k - nx * r, y + y1 * k - ny * r], [x + x0 * k - nx * r, y + y0 * k - ny * r]]);
  }
  return out;
}

// ---------------------------------------------------------------- palette bindings
function colors(o) {
  return {
    L: fit(o.palette, 7), P: fit(o.paper, 7), G: fit(o.gold, 7), I: fit(o.ink, 6), S: fit(o.stone, 6),
    ribbon: hex("#a51a34"), ribbonHi: hex("#e86474"), ash: hex("#6b635a"), ember: hex("#e8742a"),
    bile: hex("#9ad06a"), bileHot: hex("#eaf7c0"),
  };
}

// bounded glow: never let light run off the canvas (a cut glow shows as a box in a game)
const X0 = -150, X1 = 232, Y0 = -180, Y1 = 40;
function safeGlow(p, x, y, r, c, k) {
  if (k <= 0.01 || r < 1.4) return;
  const m = Math.min(r, x - X0 + 2, X1 - x + 2, y - Y0 + 2, Y1 - y + 2);
  if (m > 1.4) p.glow(x, y, Math.min(r, m), c, k);
}

// ===================================================================== the book
// Seen from its fore edge: a thick cream page block closed between two thin leather covers, the spine band at the
// left with the golden eye in it. The mouth is a wedge cut between the two halves of the page block, so the book
// opens like a jaw: the upper half lifts and swings, the lower half drops a little.
const HINGE = [0, 0];
const SPINE_X = -18, FORE_X = 44;
const EYE = [-11, -1];
const GAPE_MAX = 19;

const rotPoly = (pts, a, st) => pts.map(([x, y]) => {
  const [rx, ry] = rotP(x, y, HINGE[0], HINGE[1], a);
  return [rx * st.sx, ry * st.sy];
});
const mid2 = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const centroidOf = (pts) => [pts.reduce((s, q) => s + q[0], 0) / pts.length, pts.reduce((s, q) => s + q[1], 0) / pts.length];
const inset = (pts, cen, k) => pts.map(([x, y]) => [x + (cen[0] - x) * k, y + (cen[1] - y) * k]);
// a slab with a chamfered fore end: six points, because polys are cheap only when they are small
function slab(x1, y0, y1, x0 = -2, r = 4) {
  return [[x0, y0], [x1 - r, y0], [x1, y0 + r], [x1, y1 - r], [x1 - r, y1], [x0, y1]];
}

// the page block half: a thick stack of foxed leaves whose fore edge bellies out in the middle, so every page
// line is a slightly different length and the block reads as paper, not as a plank
function drawPages(p, C, pts, map) {
  const ys = pts.map((q) => q[1]);
  const top = Math.min(...ys), bot = Math.max(...ys);
  const rows = Math.max(4, Math.round((bot - top) * 1.15));
  const foreAt = (u) => FORE_X - 0.8 - 2.6 * Math.sin(Math.PI * clamp(u));
  for (let i = 0; i < rows; i++) {
    const u = i / Math.max(1, rows - 1);
    const y = lerp(top + 0.5, bot - 0.5, u);
    const a = map(1, y), b = map(foreAt(u), y);
    const shade = i % 2 ? C.P[4] : C.P[5];
    p.line(a[0], a[1], b[0], b[1], shade, 1);
    // the cut fore edge of every few leaves catches a highlight
    if (i % 5 === 0) {
      const c = map(foreAt(u) - 0.6, y);
      p.dot(c[0], c[1], C.P[6], 0.85);
    }
  }
  // shadow where the block tucks under the cover, and the dark spine end
  const s1 = map(1, top + 0.6), s2 = map(foreAt(0) - 1, top + 0.6);
  p.line(s1[0], s1[1], s2[0], s2[1], C.P[6], 0.85);
  const d1 = map(1, bot - 0.6), d2 = map(foreAt(1) - 1, bot - 0.6);
  p.line(d1[0], d1[1], d2[0], d2[1], C.P[2], 0.9);
  const k1 = map(0.6, top + 1), k2 = map(0.6, bot - 1);
  p.line(k1[0], k1[1], k2[0], k2[1], C.I[2], 0.5);
  // a couple of dog-eared leaves at the fore edge
  const e1 = map(foreAt(0.32) - 1, lerp(top, bot, 0.32)), e2 = map(foreAt(0.32) - 4, lerp(top, bot, 0.32));
  p.line(e1[0], e1[1], e2[0], e2[1], C.P[2], 0.75);
}

// a leather cover hugging one face of the page block: a band of leather, drawn as rows (filled polys over a wide
// area are the one thing that costs real time in this painter)
function drawCover(p, C, pts, map, opts = {}) {
  const ys = pts.map((q) => q[1]);
  const top = Math.min(...ys), bot = Math.max(...ys);
  const up = !!opts.up;
  const rows = Math.max(3, Math.round(bot - top));
  for (let i = 0; i < rows; i++) {
    const y = lerp(top + 0.5, bot - 0.5, i / Math.max(1, rows - 1));
    const k = i / Math.max(1, rows - 1);
    const outer = up ? 1 - k : k; // 1 at the outer face
    const col = outer > 0.82 ? C.L[5] : outer > 0.55 ? C.L[4] : outer > 0.25 ? C.L[3] : C.L[2];
    const a1 = map(-3.6, y), a2 = map(FORE_X + 1.2, y);
    p.line(a1[0], a1[1], a2[0], a2[1], col, 1);
  }
  // a lit outer edge and a shadowed inner edge
  const oy = up ? top + 0.8 : bot - 0.8;
  const o1 = map(-1.5, oy), o2 = map(FORE_X - 4, oy);
  p.line(o1[0], o1[1], o2[0], o2[1], C.L[6], 0.9);
  const iy = up ? bot - 0.6 : top + 0.6;
  const i1 = map(-1.5, iy), i2 = map(FORE_X - 4, iy);
  p.line(i1[0], i1[1], i2[0], i2[1], C.I[0], 0.9);
  // leather grain
  for (let i = 0; i < 5; i++) {
    const h = hash(i * 13 + 5, Math.round(top));
    const gy = lerp(top + 1.2, bot - 1.2, 0.25 + ((h >> 8) % 600) / 1100);
    const xa = lerp(-2, FORE_X - 12, (h % 900) / 900);
    const a = map(xa, gy), b2 = map(xa + 4 + (h % 4), gy);
    p.line(a[0], a[1], b2[0], b2[1], (h & 1) ? C.L[3] : C.L[5], 0.6);
  }
  // the gilt guard at the fore edge
  const guardY = up ? top : bot;
  const g1 = map(FORE_X - 5, guardY + (up ? 0.7 : -0.7)), g2 = map(FORE_X + 1.2, guardY + (up ? 0.7 : -0.7));
  p.line(g1[0], g1[1], g2[0], g2[1], C.G[3], 1);
  const g3 = map(FORE_X - 5, guardY + (up ? 2.0 : -2.0)), g4 = map(FORE_X + 1.2, guardY + (up ? 2.0 : -2.0));
  p.line(g3[0], g3[1], g4[0], g4[1], C.G[1], 0.9);
  const g5 = map(FORE_X - 2, guardY);
  p.dot(g5[0], g5[1], C.G[5], 0.95);
  // a gilt band near the spine
  const b1 = map(-2.6, top + 1.2), b2v = map(-2.6, bot - 1.2);
  p.line(b1[0], b1[1], b2v[0], b2v[1], C.G[2], 0.8);
  const b3 = map(-4.0, top + 1.2), b4 = map(-4.0, bot - 1.2);
  p.line(b3[0], b3[1], b4[0], b4[1], C.G[1], 0.6);
  if (opts.title) {
    const c = map(19, oy + (up ? 0.4 : -0.4));
    p.dot(c[0], c[1], C.G[4], 0.95);
    p.dot(c[0] - 1.2, c[1], C.G[3], 0.7);
    p.dot(c[0] + 1.2, c[1], C.G[3], 0.7);
    const l1 = map(12, oy), l2 = map(16, oy);
    p.line(l1[0], l1[1], l2[0], l2[1], C.G[3], 0.8);
    const l3 = map(22, oy), l4 = map(26, oy);
    p.line(l3[0], l3[1], l4[0], l4[1], C.G[3], 0.8);
  }
}

// the eye in the spine: gilt bezel, parchment sclera, gold iris, ink slit, a hot glint
function drawEye(p, C, st, t) {
  const x = EYE[0], y = EYE[1];
  p.ellipse(x, y, 9.4, 8.8, C.I[0], 1);
  p.ellipse(x, y, 8.4, 7.8, C.G[2], 1);
  p.ellipse(x, y - 0.4, 7.4, 6.9, C.G[3], 1);
  p.ring(x, y, 8.7, 1.2, C.G[4], 0.95);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.25;
    p.dot(x + Math.cos(a) * 10.6, y + Math.sin(a) * 9.8, C.G[4], 0.85);
  }
  const k = clamp(st.eye), ry = 5.2 * k;
  if (k > 0.06) {
    p.ellipse(x, y, 6.1, ry + 1.7, C.I[1], 1);
    p.ellipse(x, y, 5.4, ry, (nx, ny) => (ny < -0.2 ? C.P[6] : ny > 0.55 ? C.P[3] : C.P[5]), 1);
    const ix = x + st.look[0] * 2.1, iy = y + st.look[1] * Math.max(0, ry - 1.6) * 0.85;
    p.ellipse(ix, iy, 3.5, Math.min(ry, 3.5), C.G[2], 1);
    p.ellipse(ix, iy, 2.7, Math.min(ry, 2.7), C.G[4], 1);
    p.ellipse(ix, iy, 1.4, Math.max(0.6, Math.min(ry * 0.9, 2.6)), C.G[0], 1);
    p.ellipse(ix, iy, 0.8, Math.max(0.5, Math.min(ry * 0.72, 2.1)), C.I[0], 1);
    p.dot(ix - 1.9, iy - 1.9, WHITE, clamp(k * 0.95));
    p.dot(ix + 1.7, iy + 2.0, C.G[6], 0.55);
    safeGlow(p, x, y, 18, C.G[3], 0.24 * st.glow * k);
    safeGlow(p, ix, iy, 8, C.G[5], 0.32 * st.glow * k);
    p.dot(x - 5.7, y - ry - 0.9, C.G[4]);
    p.dot(x + 5.7, y - ry - 0.9, C.G[4]);
  } else {
    p.line(x - 5.4, y, x + 5.4, y, C.G[3], 1);
    p.line(x - 4.0, y - 1.3, x + 4.0, y - 1.3, C.G[1], 0.9);
    p.line(x - 4.0, y + 1.5, x + 4.0, y + 1.5, C.G[1], 0.45);
    p.dot(x + 5.2, y - 1.3, C.G[4], 0.6);
  }
  const lids = st.lids ?? 0;
  if (lids > 0.03 && k > 0.1) {
    const lh = ry * lids;
    p.rect(x - 6.1, y - ry - 1.7, 12.2, lh, C.G[1], 1);
    p.line(x - 6.1, y - ry - 1.7 + lh, x + 6.1, y - ry - 1.7 + lh, C.G[4], 0.9);
    p.line(x - 6.1, y - ry - 1.7, x + 6.1, y - ry - 1.7, C.G[3], 0.6);
  }
  if ((st.blush ?? 0) > 0.05) {
    p.disc(x, y + 9.5, 9, C.ribbon, 0.15 * st.blush);
    safeGlow(p, x, y + 10, 16, C.ribbon, 0.16 * st.blush);
  }
}

// spine: a leather barrel with raised gilt bands, the eye riding on top
function drawSpine(p, C, st, half, t) {
  const x0 = SPINE_X, x1 = -1.5;
  const y0 = -half - 5.4, y1 = half + 5.4;
  p.poly([[x0, y0 + 4], [x1, y0 + 1], [x1, y1 - 1], [x0, y1 - 4], [x0 - 3, y1 - 9], [x0 - 3, y0 + 9]], C.L[3]);
  // the rounded back: a lit stripe, a mid stripe, a shaded rim
  p.line(x0 + 2.6, y0 + 5, x0 + 2.6, y1 - 5, C.L[5], 0.9);
  p.line(x0 + 5.0, y0 + 7, x0 + 5.0, y1 - 7, C.L[2], 0.85);
  p.line(x1 - 0.6, y0 + 2, x1 - 0.6, y1 - 2, C.L[0], 1);
  p.line(x0, y0 + 4, x1, y0 + 1, C.L[0], 0.9);
  p.line(x0, y1 - 4, x1, y1 - 1, C.L[0], 0.9);
  p.line(x0 - 3, y0 + 9, x0 - 3, y1 - 9, C.L[1], 0.9);
  for (const v of [0.10, 0.24, 0.76, 0.90]) {
    const yy = lerp(y0 + 1, y1 - 1, v);
    p.line(x0 + 1.6, yy - 0.9, x1 - 0.8, yy - 0.6, C.G[3], 0.9);
    p.line(x0 + 1.6, yy + 0.9, x1 - 0.8, yy + 0.6, C.G[1], 0.9);
  }
  drawEye(p, C, st, t);
}

// the seam clasp and the bookmark ribbon hanging off the spine like a tail
function drawSeamAndRibbon(p, C, st, half, t) {
  const closed = 1 - clamp(st.open / 0.12);
  const smk = clamp(st.smack);
  if (closed > 0.5) {
    // the seal: a leather band across the fore edge with a copper hasp
    const x = FORE_X - 1;
    const bands = 1.2 + 2.0 * smk;
    p.line(4, -bands, x, -bands, C.P[6], 0.85);
    p.line(4, bands, x, bands, C.L[0], 0.95);
    p.poly([[x - 2.6, -5.4], [x + 3.2, -4.2], [x + 3.2, 4.2], [x - 2.6, 5.4]], C.G[2], 1);
    p.line(x - 2.6, -5.4, x + 3.2, -4.2, C.G[4], 0.95);
    p.line(x - 2.6, -5.4, x - 2.6, 5.4, C.G[4], 0.9);
    p.dot(x + 0.4, 0, C.G[6], 1);
    p.dot(x + 0.4, -2.6, C.G[3], 0.7);
    if (smk > 0.12) {
      p.line(7, 0, x - 5, 0, C.I[1], 0.8 * smk);
      p.line(9, 1.6, x - 7, 1.6, C.I[3], 0.45 * smk);
    }
  }
  const root = [SPINE_X + 2, half + 3];
  const stream = st.ribbon ?? 0.3;
  const n = 9, pts = [[root[0], root[1]]];
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const sway = Math.sin(t * 5.0 - u * 3.6) * (2.6 + u * 3.8) * (0.45 + stream * 0.8);
    pts.push([root[0] + sway * (0.35 + u * 0.65) + stream * u * u * 12, root[1] + u * (16 + 5 * stream)]);
  }
  for (let i = 1; i <= n; i++) {
    const u = i / n, w = lerp(2.7, 1.2, u);
    p.poly(strip(pts[i - 1], pts[i], w, i === n ? 1.0 : w), u > 0.86 ? C.G[3] : u > 0.7 ? C.G[2] : C.ribbon);
  }
  p.line(pts[0][0] + 0.9, pts[0][1], pts[n][0] + 0.9, pts[n][1], C.ribbonHi, 0.5);
  p.line(pts[0][0] - 1.0, pts[0][1], pts[n][0] - 1.0, pts[n][1], mix(C.ribbon, C.I[0], 0.5), 0.45);
}

// the maw: the wedge between the two halves, slashed with page-corner teeth
function drawMaw(p, C, st, upSeam, loSeam, tip, t) {
  const A = st.open;
  if (A < 0.02) return;
  const hinge = [HINGE[0] * st.sx, HINGE[1] * st.sy];
  const mouth = [hinge, upSeam[0], upSeam[1], tip, loSeam[1], loSeam[0]];
  const rad = Math.max(20, Math.hypot(tip[0] - hinge[0], tip[1] - hinge[1]));
  const dark = (x, y) => (Math.hypot(x - hinge[0], y - hinge[1]) / rad < 0.52 ? C.I[0] : C.I[1]);
  p.poly(mouth, dark);
  // ribbed gullet pulling deep toward the hinge
  for (let i = 0; i < 4; i++) {
    const u = 0.24 + i * 0.17;
    const ay = lerp(hinge[1], upSeam[0][1], u), by = lerp(hinge[1], loSeam[0][1], u);
    p.line(lerp(hinge[0], upSeam[0][0], u), ay, lerp(hinge[0], loSeam[0][0], u), by, i % 2 ? C.I[1] : C.I[2], 0.55);
  }
  // wet inner lips
  p.line(hinge[0], hinge[1], upSeam[1][0], upSeam[1][1], C.ribbon, 0.55);
  p.line(hinge[0], hinge[1], loSeam[1][0], loSeam[1][1], C.ribbon, 0.55);
  if (st.mouthGlow > 0.03) {
    const gx = lerp(hinge[0], tip[0], 0.34);
    const hot = st.bile ? C.bile : C.ember;
    // the throat glow: a small pixel area, so a real falloff is affordable here — bright at the core, soaking
    // away into the gullet, so it reads as depth rather than as a sticker on the dark
    const core = st.bile ? C.bileHot : C.G[5];
    p.disc(gx, 0, 8.5 * st.mouthGlow, (d) => mix(hot, core, Math.pow(1 - d, 2.6) * (st.bile ? 0.75 : 0.9)),
      (d) => (0.95 - 0.62 * d) * st.mouthGlow);
    safeGlow(p, gx, 0, 26, hot, 0.4 * st.mouthGlow);
  }
  const tn = st.tongue ?? 0;
  if (tn > 0.03) {
    const base = [lerp(hinge[0], tip[0], 0.4), 1.5];
    const tp = [lerp(base[0], tip[0], 0.5 * tn), base[1] - 5.5 * tn + Math.sin(t * 16) * 2 * tn];
    p.poly(strip(base, tp, 3.3 * tn, 1.0 * tn), C.ribbon, 1);
    p.line(base[0], base[1], tp[0], tp[1], C.ribbonHi, 0.6);
  }
  // page-corner teeth on both lips
  const grow = clamp((A - 0.18) / 0.45);
  const mash = clamp(st.biteShut ?? 0);
  const teeth = (A0, A1, dir) => {
    for (let i = 0; i < 4; i++) {
      const u0 = (i + 0.10) / 4, u1 = (i + 0.56) / 4;
      const a = [lerp(A0[0], A1[0], u0), lerp(A0[1], A1[1], u0)];
      const b = [lerp(A0[0], A1[0], u1), lerp(A0[1], A1[1], u1)];
      const h = (4.6 + (i % 2) * 2.0) * grow * (1 - 0.55 * mash);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const tp = [mx + 0.4, my + dir * h];
      p.line(a[0], a[1], b[0], b[1], C.I[0], 1);
      p.line(a[0], a[1], tp[0], tp[1], C.I[0], 1);
      p.line(b[0], b[1], tp[0], tp[1], C.I[0], 1);
      p.line(a[0] + 0.4, a[1] + dir * 0.5, lerp(a[0], tp[0], 0.85), lerp(a[1], tp[1], 0.85), C.P[5], 1);
      p.line(b[0] - 0.4, b[1] + dir * 0.5, lerp(b[0], tp[0], 0.85), lerp(b[1], tp[1], 0.85), C.P[4], 1);
      p.line(mx - 0.4, my, lerp(mx, tp[0], 0.55), lerp(my, tp[1], 0.55), WHITE, 0.7);
    }
  }; teeth(upSeam[0], upSeam[1], 1); teeth(loSeam[1], loSeam[0], -1);
}

// the spread: the open page it reads from, ruled and (when casting) written in glowing ink
function drawSpread(p, C, st, t, half) {
  if (st.page < 0) return;
  const k = clamp((st.open - 0.14) / 0.30);
  if (k <= 0.02) return;
  const hh = (2 + 17 * clamp(k * 1.2)) * st.sy;
  const Q = [[2, -hh * 0.9], [44, -hh], [44, hh], [2, hh * 0.9]];
  p.poly(Q, C.P[4]);
  p.poly([qpt(Q, 0.5, 0.02), qpt(Q, 0.98, 0.02), qpt(Q, 0.98, 0.98), qpt(Q, 0.5, 0.98)], C.P[5]);
  p.poly([qpt(Q, 0.455, 0.01), qpt(Q, 0.545, 0.01), qpt(Q, 0.545, 0.99), qpt(Q, 0.455, 0.99)], C.P[2], 0.9);
  p.line(Q[0][0], Q[0][1], Q[1][0], Q[1][1], C.P[6], 0.95);
  p.line(Q[3][0], Q[3][1], Q[2][0], Q[2][1], C.P[2], 0.95);
  p.line(Q[1][0], Q[1][1], Q[2][0], Q[2][1], C.P[3], 0.95);
  for (let i = 1; i < 6; i++) {
    const v = 0.12 + (i / 7) * 0.76;
    for (const [u0, u1] of [[0.04, 0.42], [0.58, 0.96]]) {
      const a = qpt(Q, u0, v), b = qpt(Q, u1, v);
      p.line(a[0], a[1], b[0], b[1], C.P[3], 0.3);
    }
  }
  const text = st.page === 0 ? ["滑", "倒"] : ["坠", "落"];
  const wr = clamp(st.writing ?? 0);
  const gs = Math.min(20, hh * 1.15);
  for (let i = 0; i < 2; i++) {
    const done = clamp(wr * 2 - i);
    if (done <= 0.02) continue;
    const c0 = qpt(Q, i === 0 ? 0.25 : 0.74, 0.5);
    const gx = c0[0] - gs / 2, gy = c0[1] - gs / 2;
    brushGlyph(p, STROKES[text[i]], gx + 0.9, gy + 1.0, gs, C.P[2], 0.55 * done);
    brushGlyph(p, STROKES[text[i]], gx, gy, gs, mix(C.I[0], C.G[4], 0.18), 1);
    safeGlow(p, c0[0], c0[1], gs * 1.5, C.G[3], 0.30 * done * (0.6 + 0.4 * Math.sin(t * 7)));
    for (let s2 = 0; s2 < 3; s2++) {
      const ang = t * 2.6 + s2 * 2.1 + i * 1.7;
      p.dot(c0[0] + Math.cos(ang) * gs * 0.9, c0[1] + Math.sin(ang * 1.3) * gs * 0.65, C.G[5], 0.55 * done);
    }
  }
  if (wr > 0.98) {
    const q = qpt(Q, 0.5, 0.5);
    safeGlow(p, q[0], q[1], 40, C.G[3], 0.14);
  }
}

// page wings for flight: a plume of cream leaves from the spine, one filled fan per side plus feather lines
function drawWings(p, C, st, t) {
  const fan = clamp(st.fan ?? 0);
  if (fan < 0.02) return;
  const flap = st.flap ?? 0;
  const root = [SPINE_X - 1, 0];
  for (let side = -1; side <= 1; side += 2) {
    const tips = [];
    for (let i = 0; i < 5; i++) {
      const u = i / 4;
      const beat = Math.sin(flap + i * 0.5 + (side > 0 ? 0.55 : 0));
      const a0 = side < 0 ? Math.PI * (1.10 + u * 0.30) : Math.PI * (0.90 - u * 0.30);
      const ang = a0 + beat * (0.12 + u * 0.10);
      const reach = (30 + u * 40) * fan;
      const bx = root[0] - u * 3, by = root[1] + side * (2 + u * 3);
      tips.push([bx + Math.cos(ang) * reach, by + Math.sin(ang) * reach * 0.92, bx, by, u]);
    }
    const env = [tips[0][3], tips[0][4] === undefined ? 0 : 0];
    const poly = [];
    for (const q of tips) poly.push([q[0], q[1]]);
    for (let i = tips.length - 1; i >= 0; i--) poly.push([tips[i][2] + 4 * fan, tips[i][3] - side * 5 * fan]);
    p.poly(poly, side < 0 ? C.P[4] : C.P[5], 0.97);
    for (const q of tips) {
      p.line(q[2], q[3], q[0], q[1], side < 0 ? C.P[6] : C.P[3], 0.85);
      p.line(lerp(q[2], q[0], 0.5), lerp(q[3], q[1], 0.5) + side * 2, q[0], q[1], side < 0 ? C.P[2] : C.P[4], 0.7);
      p.dot(q[0], q[1], C.P[6], 0.8);
    }
  }
}

// the whole creature
function drawBook(p, C, st, t) {
  const A = st.open;
  const gap = 1.2 + GAPE_MAX * A;
  const half = 20 + 3 * A; drawWings(p, C, st, t);
  const upRot = -A * 0.26, loRot = A * 0.15;
  const mk = (rot) => (x, y) => {
    const [rx, ry] = rotP(x, y, HINGE[0], HINGE[1], rot);
    return [rx * st.sx, ry * st.sy];
  };
  const upMap = mk(upRot), loMap = mk(loRot);
  const upPages = slab(FORE_X, -half, -gap, -2, 4);
  const upCover = slab(FORE_X + 1.5, -half - 5.4, -half + 0.4, -4, 5);
  const loPages = slab(FORE_X, gap, half, -2, 4);
  const loCover = slab(FORE_X + 1.5, half - 0.4, half + 5.4, -4, 5);
  const upSeam = [[4, -gap], [FORE_X - 2, -gap]].map((q) => upMap(q[0], q[1]));
  const loSeam = [[4, gap], [FORE_X - 2, gap]].map((q) => loMap(q[0], q[1]));
  const tip = mk(0)(FORE_X - 1, 0);
  if (A > 0.02) {
    const back = [[-1.5, -half], [2, -half], [2, half], [-1.5, half]].map((q) => upMap(q[0], q[1]));
    p.poly(back, C.P[3]);
  } drawCover(p, C, loCover, loMap); drawPages(p, C, loPages, loMap); drawMaw(p, C, st, upSeam, loSeam, tip, t); drawSpread(p, C, st, t, half); drawPages(p, C, upPages, upMap); drawCover(p, C, upCover, upMap, { up: true, title: true }); drawSpine(p, C, st, half, t); drawSeamAndRibbon(p, C, st, half, t);
}

// =================================================================== state of the book at time t
// Pure in t: every pose, opening and glance is closed-form, so the draw pass is deterministic.
function bookStateAt(t) {
  const s = {
    x: X_IDLE, y: BOOK_Y, tilt: -0.04, sx: SCALE, sy: SCALE,
    open: 0, eye: 1, lids: 0, look: [0.3, 0], glow: 0.7, smack: 0, ribbon: 0.30,
    fan: 0, flap: 0, mouthGlow: 0, tongue: 0, biteShut: 0, blush: 0,
    page: -1, writing: 0, split: 0, bile: false, air: 0, fade: 1, hide: 0,
  };
  const bob = Math.sin(t * 1.75) * 3.2 + Math.sin(t * 0.73 + 1.2) * 1.2;
  const breath = Math.sin(t * 1.35) * 0.02;
  const smacks = [0.46, 0.80, 1.40, 1.58];
  const blinks = [1.06, 3.22, 5.34, 7.92, 9.62];

  // ------------------------------------------------ 1. idle
  if (t < T_QUIRK) {
    s.x = X_IDLE + Math.sin(t * 0.55) * 3.4;
    s.y = BOOK_Y + bob;
    s.tilt = -0.04 + Math.sin(t * 1.05) * 0.04;
    s.smack = Math.max(0, ...smacks.map((t0) => pulse(t, t0 - 0.10, t0 + 0.10)));
    s.eye = 1 - blinkAt(t, blinks) * 0.95;
    s.look = [0.3 + Math.sin(t * 0.62) * 0.28, Math.sin(t * 0.44) * 0.2];
    s.ribbon = 0.32 + Math.sin(t * 1.4) * 0.1;
    s.fan = 0.0;
    s.flap = t * 7.5;
    s.sy = SCALE * (1 + breath);
    s.sx = SCALE * (1 - breath * 0.5);
    return s;
  }

  // ------------------------------------------------ 2. quirk
  if (t < T_MOVE) {
    s.ribbon = 0.34;
    s.fan = 0.30 * pulse(t, Q_SPIT, Q_SETTLE);
    s.flap = t * 8;
    s.y = BOOK_Y + bob * 0.55 - 3 * pulse(t, Q_GAPE, Q_EAT) - 2 * pulse(t, Q_GULP, Q_BURP);
    const drift = smooth(T_QUIRK, Q_EAT, t);
    s.x = X_IDLE + Math.sin(clamp(t - T_QUIRK) * 0.6) * 1.6 + 6 * drift;
    s.eye = 1 - blinkAt(t, [2.10, 4.10]) * 0.9;
    if (t < Q_GAPE) {
      s.tilt = -0.04 - 0.10 * smooth(T_QUIRK, Q_GAPE, t);
      s.look = [lerp(0.3, 0.98, smooth(T_QUIRK, Q_GAPE, t)), -0.3];
      s.open = 0.06 * smooth(T_QUIRK, Q_GAPE, t);
      s.glow = 0.85;
    } else if (t < Q_CHEW) {
      s.look = [0.95, -0.25];
      s.open = t < Q_EAT
        ? lerp(0.06, 0.80, ease.outQuart(seg(Q_GAPE, Q_EAT, t)))
        : lerp(0.80, 0, ease.outCubic(seg(Q_EAT, Q_EAT + 0.07, t)));
      s.sy = SCALE * (1 + 0.2 * pulse(t, Q_EAT, Q_EAT + 0.2));
      s.sx = SCALE * (1 + 0.1 * pulse(t, Q_EAT, Q_EAT + 0.2));
      s.glow = 0.95;
      s.tilt = -0.14 + 0.12 * seg(Q_GAPE, Q_EAT, t);
    } else if (t < Q_GULP) {
      const c = (t - Q_CHEW) / (Q_GULP - Q_CHEW);
      s.open = 0.02 + 0.09 * Math.abs(Math.sin(c * Math.PI * 3.2));
      s.smack = 0.55 + 0.45 * Math.sin(t * 30);
      s.eye = 0.45 - 0.3 * Math.sin(c * Math.PI);
      s.lids = 0.5 + 0.2 * Math.sin(c * Math.PI);
      s.look = [0.2, 0.5];
      s.sy = SCALE * (1 + 0.07 * Math.sin(c * Math.PI * 6.4));
      s.sx = SCALE * (1 - 0.15 * Math.sin(c * Math.PI));
      s.ribbon = 0.42;
      s.glow = 0.8;
      s.tongue = 0.3;
    } else if (t < Q_SPIT) {
      const u = seg(Q_GULP, Q_BURP, t);
      s.open = 0.02 + 0.24 * ease.outBack(u);
      s.sy = SCALE * (1 + 0.15 * u);
      s.sx = SCALE * (1 + 0.09 * u);
      s.eye = 0.1;
      s.lids = 0.75;
      s.look = [0.1, 0.4];
      s.mouthGlow = 0.85 * u;
      s.glow = 0.9;
      s.tilt = -0.02 + 0.06 * u;
    } else if (t < Q_SETTLE) {
      const u = seg(Q_BURP, Q_SETTLE, t), kick = 1 - ease.outCubic(clamp(u / 0.2));
      s.open = 0.28 + 0.34 * kick;
      s.x += 5 * pulse(u, 0, 0.35);
      s.sy = SCALE * (1 + 0.09 * kick);
      s.sx = SCALE * (1 + 0.05 * kick);
      s.eye = 0.7;
      s.lids = 0.3;
      s.mouthGlow = 0.5 * kick;
      s.bile = true;
      s.tilt = 0.07 - 0.04 * u;
      s.ribbon = 0.75;
    } else if (t < Q_TYPO) {
      const u = seg(Q_SETTLE, Q_TYPO, t);
      s.open = 0.04 + 0.03 * Math.sin(u * Math.PI * 2);
      s.look = [0.95, 0.45];
      s.eye = 1 - blinkAt(t, [3.26]) * 0.9;
      s.tilt = 0.02 + 0.05 * u;
      s.glow = 0.6;
    } else if (t < Q_SUCK) {
      const u = seg(Q_TYPO, Q_SUCK, t);
      s.look = [0.95, 0.5];
      s.eye = 1 - 0.12 * Math.sin(u * Math.PI * 6);
      s.open = 0.08 - 0.06 * u;
      s.x += 2.6 * Math.sin(clamp((t - Q_DOT) / 0.09) * Math.PI);
      s.glow = 0.72 + 0.4 * u;
      s.tilt = 0.06;
      s.blush = 0.85 * u;
    } else if (t < Q_PEEK) {
      const u = seg(Q_SUCK, Q_SHUT, t);
      s.open = lerp(0.02, 0, u);
      s.sy = SCALE * (1 - 0.1 * u);
      s.sx = SCALE * (1 + 0.05 * u);
      s.lids = 0.6;
      s.look = [0.2, 0.6];
      s.tilt = 0.06 + 0.05 * u;
      s.x += 1.8 * smooth(Q_SHUT, Q_SHUT + 0.14, t) * Math.sin(t * 12);
      s.glow = 0.5;
      s.ribbon = 0.18;
      s.blush = 0.85;
    } else {
      const u = seg(Q_PEEK, T_MOVE, t);
      s.open = 0.05 * smooth(Q_PEEK, Q_PEEK + 0.12, t);
      s.look = [0.9, -0.15];
      s.eye = 1 - blinkAt(t, [T_MOVE - 0.04]) * 0.9;
      s.lids = 0.35;
      s.tilt = 0.06 - 0.03 * u;
      s.glow = 0.55;
      s.blush = 0.7 * (1 - u);
      s.x = X_IDLE + 4 * smooth(Q_PEEK, T_MOVE, t);
      s.ribbon = 0.22;
    }
    return s;
  }

  // ------------------------------------------------ 3. move: page-wing flight
  if (t < T_ATK) {
    const u = seg(T_MOVE, M_BRAKE, t);
    s.x = lerp(X_IDLE, X_MOVE_END, ease.inOutSine(u)) + Math.sin(t * 3.4) * 2.6;
    s.y = BOOK_Y - 22 - Math.sin(u * Math.PI * 3.2) * 11 - 9 * pulse(t, T_MOVE, M_LAUNCH);
    s.tilt = -0.16 + u * 0.3 + Math.sin(t * 4.2) * 0.05;
    s.flap = t * 10.4;
    s.fan = 1.0 - 0.12 * Math.sin(t * 10.4);
    s.ribbon = 0.95;
    s.eye = 1 - blinkAt(t, [4.72, 5.38]) * 0.9;
    s.look = [0.8, 0.1];
    s.glow = 0.9;
    s.open = 0.18 + 0.16 * Math.max(0, Math.sin(t * 10.4));
    if (t > M_BRAKE) {
      const b = seg(M_BRAKE, T_ATK, t);
      s.y += 12 * b;
      s.tilt = lerp(0.14, 0.05, b);
      s.fan = 1.0 - 0.75 * b;
      s.sy = SCALE * (1 + 0.08 * b);
      s.ribbon = 0.95 - 0.2 * b;
      s.open *= 1 - b;
    }
    return s;
  }

  // ------------------------------------------------ 4. attack: the whole book as a maw
  if (t < T_SKILL) {
    const u = seg(T_ATK, A_DONE, t);
    s.x = lerp(X_MOVE_END, X_ATK, smooth(T_ATK, A_LUNGE, t));
    s.look = [0.95, 0];
    s.ribbon = 0.9 - u * 0.4;
    s.glow = 0.95;
    s.bile = true;
    if (t < A_LUNGE) {
      const w = smooth(A_REAR, A_LUNGE, t);
      s.y = BOOK_Y - 6 + 6 * w;
      s.tilt = -0.05 - 0.46 * w;
      s.open = 0.08 + 0.62 * w;
      s.sy = SCALE * (1 + 0.1 * w);
      s.sx = SCALE * (1 - 0.04 * w);
      s.mouthGlow = 0.6 + 0.4 * w;
      s.fan = 0.5 - 0.35 * w;
      s.tongue = 0.5 * w;
      s.eye = 1.0;
    } else if (t < A_SNAP1 + 0.06) {
      const l = seg(A_LUNGE, A_SNAP1, t);
      s.y = BOOK_Y + 2 - 7 * Math.sin(l * Math.PI);
      s.tilt = lerp(-0.51, 0.18, ease.outCubic(l));
      s.open = l < 0.8 ? lerp(0.7, 1.0, l / 0.8) : lerp(1.0, 0.0, ease.inCubic((l - 0.8) / 0.2));
      s.biteShut = clamp((l - 0.82) / 0.18);
      s.mouthGlow = 1;
      s.sx = SCALE * (1 + 0.1 * Math.sin(l * Math.PI));
      s.sy = SCALE * (1 - 0.08 * Math.sin(l * Math.PI));
      s.fan = 0.26;
      s.eye = 0.35;
      s.lids = 0.6;
    } else {
      const snaps = [[A_SNAP1, A_OPEN2], [A_SNAP2, A_OPEN3], [A_SNAP3, A_STRAIN]];
      let open = 0, shut = 0;
      for (const [tn, to] of snaps) {
        if (t < to) {
          const w = Math.sin(Math.PI * clamp((t - tn) / (to - tn)));
          open = Math.max(open, 0.8 * w);
          shut = Math.max(shut, 1 - w);
        }
      }
      const strain = smooth(A_STRAIN, A_SPIT, t);
      s.open = open * (1 - strain);
      s.biteShut = shut * (1 - strain);
      s.tilt = 0.18 - 0.08 * strain + 0.035 * Math.sin(t * 12);
      s.x += 2.4 * Math.sin(t * 26) * clamp(shut) + 3.0 * pulse(t, A_SNAP1, A_SNAP1 + 0.08) + 3.4 * pulse(t, A_SNAP2, A_SNAP2 + 0.08) + 4.4 * pulse(t, A_SNAP3, A_SNAP3 + 0.08);
      s.sy = SCALE * (1 - 0.1 * clamp(shut));
      s.sx = SCALE * (1 + 0.06 * clamp(shut));
      s.eye = 0.28 + 0.2 * Math.sin(t * 8);
      s.lids = 0.55;
      s.mouthGlow = 0.8 + 0.2 * Math.sin(t * 9);
      if (t >= A_SPIT) {
        const h = seg(A_SPIT, A_SPIT + 0.3, t), back = h < 0.7 ? h / 0.7 : 1 - (h - 0.7) / 0.3;
        s.x -= 6 * back;
        s.sy += 0.06 * back;
        s.tilt = -0.12 * back + 0.12 * Math.max(0, h - 0.68);
        s.open = 0.14 + 0.6 * Math.max(0, h - 0.66) * (1 - Math.max(0, h - 0.66) / 0.34);
        s.eye = 0.9;
        s.lids = 0.1;
        s.mouthGlow = 0.9;
      }
    }
    return s;
  }

  // ------------------------------------------------ 5. skill: write, pour, and drop a word
  if (t < T_KO) {
    s.x = lerp(X_ATK, X_SKILL, smooth(T_SKILL, S_CAST, t));
    s.y = BOOK_Y + bob * 0.5 - 4 * smooth(S_CAST, S_SPLASH, t);
    s.tilt = -0.02 + 0.10 * smooth(S_CAST, S_SPLASH, t) - 0.06 * smooth(S_FLIP, S_IMPACT, t);
    s.look = [0.25, 0.5];
    s.eye = 1;
    s.glow = 0.78;
    s.ribbon = 0.35;
    if (t < S_PAGE) {
      const w = smooth(T_SKILL, S_PAGE, t);
      s.open = 0.4 * w;
      s.page = 0;
      s.glow += 0.2 * w;
    } else if (t < S_FLIP) {
      const write = seg(S_WRITE, S_CAST, t);
      s.open = 0.4 + 0.1 * Math.sin(t * 2.2) - 0.12 * smooth(S_CAST, S_SPLASH, t);
      s.page = 0;
      s.writing = clamp(write);
      s.glow = 1.0 + 0.5 * smooth(S_CAST - 0.08, S_CAST, t) * (1 - smooth(S_CAST, S_SPLASH, t));
      s.tilt += 0.04 * Math.sin(t * 3);
    } else if (t < S_IMPACT) {
      const flip = smooth(S_FLIP, S_WRITE2, t);
      s.open = 0.38 * (1 - 0.25 * flip) + 0.08;
      s.page = 1;
      s.writing = clamp(seg(S_WRITE2 - 0.04, S_DROP, t));
      s.glow = 0.88 + 0.35 * pulse(t, S_WRITE2, S_IMPACT);
      s.tilt += -0.03 * Math.sin(t * 2.4);
      s.eye = 1 - 0.1 * Math.sin(t * 6);
      s.look = [0.4, -0.4];
      s.fan = 0.22 * pulse(t, S_FLIP, S_WRITE2);
    } else {
      const u = seg(S_IMPACT, S_IMPACT + 0.09, t);
      s.open = 0.36 * (1 - ease.outCubic(u));
      s.page = -1;
      s.x += 3.4 * Math.sin((t - S_IMPACT) * 40) * (1 - u);
      s.sy = SCALE * (1 + 0.06 * (1 - u) * Math.sin(t * 30));
      s.eye = 1 - 0.85 * pulse(t, S_IMPACT, S_IMPACT + 0.2);
      s.glow = 1.0 - smooth(S_IMPACT, T_KO, t);
      s.ribbon = 0.6;
    }
    return s;
  }

  // ------------------------------------------------ 6. ko: gutter, peel, split, scatter
  const ko = t - T_KO;
  const sink = smooth(K_CLOSE, K_FALL, t);
  s.x = X_KO + Math.sin(ko * 0.8) * 1.6 - 4 * sink;
  s.ribbon = 0.3 - 0.25 * sink;
  s.open = 0.05 * (1 - smooth(K_DIM, K_CLOSE, t)) + 0.22 * smooth(K_SPLIT, K_FALL, t);
  s.glow = 0.6 * (1 - smooth(K_DIM, K_CLOSE, t));
  s.eye = 1 - smooth(K_DIM, K_DIM + 0.55, t) * 1.08 + 0.09 * Math.sin(t * 46) * pulse(t, K_DIM, K_CLOSE);
  s.lids = 0.8 * smooth(K_DIM + 0.34, K_CLOSE, t);
  s.look = [0.15, 0.75];
  s.tilt = 0.02 + 0.26 * smooth(K_CLOSE, K_FALL, t) + 0.14 * smooth(K_FALL, K_GONE, t);
  s.y = BOOK_Y + 34 * sink + 16 * smooth(K_FALL, K_GONE, t);
  s.sy = SCALE * (1 - 0.12 * sink);
  s.sx = SCALE * (1 + 0.18 * sink);
  s.split = smooth(K_SPLIT, K_SPLIT + 0.24, t);
  s.hide = smooth(K_FALL, K_FALL + 0.20, t);
  s.fade = 1 - smooth(K_FALL - 0.02, K_FALL + 0.16, t);
  s.glow += 0.4 * pulse(t, K_DIM, K_DIM + 0.2);
  return s;
}

// ===================================================================== effect
export function create(o) {
  const C = colors(o);
  const ORX = o.x ?? meta.origin[0], ORY = o.y ?? meta.origin[1]; // the effect's origin in frame space
  const R = new Rng(o.seed);
  const floor = () => 0;
  const ps = new Particles({ rng: R, ground: floor, sparks: [WHITE, C.G[5], C.G[4], C.ember], haze: C.I[4] });
  const bits = new Bits({ ground: floor });
  const lights = new Lights();
  let t = 0;
  const marks = new Set();
  const once = (k) => (marks.has(k) ? false : (marks.add(k), true));

  // the apple it bites
  const slate = { x: SLATE_X, y: SLATE_Y, rot: -0.05, vx: 0, vy: 0, gone: false };
  const stamps = [];
  const stampGlyphs = [STROKES["大"], STROKES["王"], STROKES["玉"]];

  // the typo it lands
  const typo = [
    { glyph: STROKES["大"], x: 62, size: 34, at: Q_SETTLE + 0.20, rot: -0.04 },
    { glyph: STROKES["王"], x: 100, size: 36, at: Q_SETTLE + 0.28, rot: 0.05 },
  ];
  const dot = { x: 130, at: Q_DOT };

  // the floating sentence it eats
  const sentence = [
    { ch: "大", x: 26, y: -74, ph: 0.0, s: 20 },
    { ch: "王", x: 46, y: -82, ph: 1.2, s: 22 },
    { ch: "玉", x: 66, y: -73, ph: 2.4, s: 20 },
    { ch: "落", x: 86, y: -81, ph: 3.6, s: 22 },
  ];
  const glyphOf = { "大": STROKES["大"], "王": STROKES["王"], "玉": STROKES["玉"], "落": STROKES["落"] };

  // the burp's garbage
  const garb = Array.from({ length: 10 }, (_, i) => {
    const r = new Rng(o.seed * 31 + i * 613);
    return { glyph: GARBAGE[i % GARBAGE.length], vx: r.range(40, 150), vy: r.range(-100, -30), size: r.range(7, 13), spin: r.range(-10, 10), seed: r.next() };
  });

  // the flight's falling letter afterimages
  const trail = Array.from({ length: 26 }, (_, i) => {
    const r = new Rng(o.seed * 17 + i * 7919);
    const born = lerp(T_MOVE + 0.08, M_BRAKE, (i + r.next() * 0.9) / 26);
    const u = seg(T_MOVE, M_BRAKE, born);
    return {
      born, x: lerp(X_IDLE, X_MOVE_END, ease.inOutSine(u)) + r.range(-30, 6), y: -r.range(30, 86),
      vx: r.range(-24, 4), vy: r.range(-2, 10), life: r.range(0.75, 1.5),
      glyph: TRAIL_GLYPHS[i % TRAIL_GLYPHS.length], size: r.range(5, 10),
    };
  });

  // the boulder of characters
  const rockGlyphs = Array.from({ length: 10 }, (_, i) => {
    const r = new Rng(o.seed * 53 + i * 331);
    return { glyph: i === 0 ? STROKES["坠"] : GARBAGE[i % GARBAGE.length], ox: r.range(-14, 14), oy: r.range(-18, 18), size: r.range(7, 13) };
  });

  // the heap of loose pages and the gust
  const heaps = Array.from({ length: 9 }, (_, i) => {
    const r = new Rng(o.seed * 71 + i * 197);
    return { x: X_KO + r.range(-24, 26), y: r.range(-8, 1), w: r.range(10, 18), h: r.range(2.4, 4.6), born: K_FALL + i * 0.04 };
  });
  const gust = Array.from({ length: 34 }, (_, i) => {
    const r = new Rng(o.seed * 91 + i * 419);
    return { x0: X_KO + r.range(-32, 32), y0: -r.range(0, 16), born: K_WIND + r.next() * 0.45, vx: r.range(30, 100), vy: r.range(-48, -12), size: r.range(5, 11), glyph: TRAIL_GLYPHS[(i * 3) % TRAIL_GLYPHS.length] };
  });

  let moteAcc = 0, trailAcc = 0, ashAcc = 0, gustAcc = 0, inkAcc = 0, poolR = 0;

  // -------------------------------------------------------------- update
  function update(dt) {
    const prev = t;
    t += dt;
    if (t >= T_END - 1e-4) {
      ps.list.length = 0; bits.list.length = 0; lights.list.length = 0;
      return;
    }
    const s = bookStateAt(t);
    const at = (x, y) => rotP(s.x + x, s.y + y, s.x, s.y, s.tilt);

    // idle: glowing characters seep out of the leaves and hang about
    if (t < T_QUIRK) {
      moteAcc += dt * 8;
      while (moteAcc >= 1) {
        moteAcc -= 1;
        const a = R.range(-2.8, -0.4), d = R.range(18, 42);
        const [mx, my] = at(Math.cos(a) * d * 0.7 + 10, Math.sin(a) * d * 0.55 + 2);
        ps.spawn(R.chance(0.45) ? P.FLAKE : P.EMBER, mx, my, R.range(-10, 14), R.range(-16, -3), R.range(0.8, 1.6), R.pick([C.G[4], C.G[5], C.P[6], C.ember]), R.range(0.5, 1.1));
      }
    }
    // quirk: it eats; the sentence bursts into sparks
    if (prev < Q_EAT && t >= Q_EAT) {
      const m = at(26, -4);
      lights.add(m[0], m[1], 26, C.G[4], 0.6, 0.16);
      for (let i = 0; i < 12; i++) {
        const a = R.range(0, TAU), v = R.range(20, 90);
        ps.spawn(P.SPARK, m[0], m[1], Math.cos(a) * v, Math.sin(a) * v, R.range(0.18, 0.42), R.pick([WHITE, C.G[5], C.P[5]]), R.range(0.7, 1.2));
      }
    }
    // burp: a green-tinged belch, then a spray of garbled glyphs
    if (prev < Q_BURP && t >= Q_BURP) {
      const m = at(24, 0);
      lights.add(m[0], m[1], 32, C.bile, 0.5, 0.18);
      lights.add(m[0], m[1], 16, C.I[3], 0.5, 0.12);
      for (let i = 0; i < 14; i++) {
        const a = R.range(-1.2, 0.2), v = R.range(30, 120);
        ps.spawn(P.MOTE, m[0], m[1], Math.cos(a) * v, Math.sin(a) * v - 20, R.range(0.3, 0.7), R.pick([C.I[1], C.I[2], C.I[3], C.P[4]]), R.range(0.8, 1.6));
      }
    }
    if (prev < Q_SPIT && t >= Q_SPIT) {
      for (let i = 0; i < 8; i++) {
        const m = at(26, -2);
        const a = R.range(-1.2, 0.2), v = R.range(50, 140);
        ps.spawn(P.SPARK, m[0], m[1], Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.35), R.pick([C.I[2], C.I[3], C.G[4]]), 0.9);
      }
    }
    // the typo lands
    for (const g of typo) {
      if (prev < g.at && t >= g.at) {
        lights.add(g.x, -4, 26, C.I[3], 0.5, 0.2);
        for (let i = 0; i < 6; i++) ps.spawn(P.DUST, g.x + R.range(-6, 26), -1, R.range(-24, 24), -R.range(4, 14), R.range(0.24, 0.44), C.P[2], R.range(1.0, 1.8));
      }
    }
    if (prev < Q_DOT && t >= Q_DOT) {
      lights.add(dot.x, -6, 14, C.G[4], 0.4, 0.16);
      ps.spawn(P.STAR, dot.x, -8, 0, -8, 0.2, WHITE, 0.7);
    }
    if (prev < Q_TYPO && t >= Q_TYPO) {
      // the eye catches the typo: a heartbeat of light climbs the spine
      for (let i = 0; i < 6; i++) ps.spawn(P.EMBER, s.x - 9, s.y - 4, R.range(-22, 6), -R.range(4, 26), R.range(0.3, 0.7), C.ribbon, 0.7);
    }
    if (prev < Q_SUCK && t >= Q_SUCK) {
      lights.add(dot.x, -8, 20, C.G[4], 0.45, 0.18);
    }
    // move: the wings throw paper and air
    if (t >= T_MOVE && t < T_ATK) {
      trailAcc += dt * 34;
      while (trailAcc >= 1) {
        trailAcc -= 1;
        const hx = lerp(X_IDLE, X_MOVE_END, ease.inOutSine(seg(T_MOVE, M_BRAKE, t)));
        const px = hx - R.range(10, 50), py = -R.range(24, 96);
        if (R.chance(0.55)) ps.spawn(P.MOTE, px, py, R.range(-30, 4), R.range(-4, 14), R.range(0.3, 0.7), R.pick([C.P[5], C.P[4], C.G[4]]), R.range(0.55, 1.2));
        else bits.add({ kind: B.CHUNK, x: px, y: py, vx: R.range(-24, 4), vy: R.range(-8, 12), g: 40, drag: 1.5, bounce: 0.1, life: R.range(0.6, 1.3), a: R.range(0, TAU), va: R.range(-8, 8), s: R.range(0.8, 1.6), c: R.pick([C.P[4], C.P[3], C.P[2]]) });
      }
      if (R.chance(dt * 14)) {
        const hx = lerp(X_IDLE, X_MOVE_END, ease.inOutSine(seg(T_MOVE, M_BRAKE, t)));
        lights.add(hx - 16, -56, 26, C.G[3], 0.15, 0.1);
      }
      if (prev < M_BRAKE && t >= M_BRAKE) {
        for (let i = 0; i < 12; i++) ps.spawn(P.DUST, s.x + R.range(-18, 24), -2, R.range(-36, 24), -R.range(4, 18), R.range(0.3, 0.55), C.P[2], R.range(1.2, 2.4));
        lights.add(s.x, -6, 28, C.G[3], 0.3, 0.16);
      }
    }
    // attack
    if (prev < A_REAR && t >= A_REAR) lights.add(s.x + 8, s.y - 6, 30, C.I[3], 0.4, 0.2);
    if (prev < A_LUNGE && t >= A_LUNGE) {
      lights.add(s.x + 24, s.y, 42, C.I[2], 0.6, 0.16);
      lights.add(s.x + 24, s.y, 20, C.G[4], 0.5, 0.1);
      for (let i = 0; i < 14; i++) {
        const a = R.range(-0.8, 0.5), v = R.range(40, 160);
        ps.spawn(P.MOTE, s.x + 30, s.y - 4, Math.cos(a) * v, Math.sin(a) * v, R.range(0.25, 0.6), R.pick([C.I[1], C.I[2], C.P[3]]), R.range(0.8, 1.6));
      }
    }
    for (let i = 0; i < 3; i++) {
      const bt = [A_SNAP1, A_SNAP2, A_SNAP3][i];
      if (prev < bt && t >= bt) biteBurst(i);
    }
    if (prev < A_SPIT && t >= A_SPIT) spitSlate();
    // skill
    if (prev < S_CAST && t >= S_CAST) {
      const m = at(24, -2);
      lights.add(m[0], m[1], 36, C.G[4], 0.7, 0.16);
      for (let i = 0; i < 12; i++) {
        const a = -0.6 + i * 0.1, v = R.range(40, 120);
        ps.spawn(P.SPARK, m[0], m[1], Math.cos(a) * v, Math.sin(a) * v, R.range(0.16, 0.4), R.pick([C.I[2], C.I[3], C.G[4], WHITE]), R.range(0.7, 1.3));
      }
    }
    if (prev < S_SPLASH && t >= S_SPLASH) inkBurst();
    if (prev < S_IMPACT && t >= S_IMPACT) rockImpact();
    // ko
    koUpdate(prev, s, at, dt);
    poolR = t >= S_SPLASH ? (20 + 62 * smooth(S_SPLASH, S_SPLASH + 0.3, t)) * (1 - smooth(S_IMPACT + 0.35, T_KO, t) * 0.85) * (1 - smooth(K_CLOSE, K_FALL + 0.1, t)) : 0;

    ps.update(dt);
    bits.update(dt);
    lights.update(dt);
  }

  function biteBurst(i) {
    const gy = SLATE_Y - 2 + i * 11;
    lights.add(SLATE_X - 4, gy, 36, C.I[2], 0.8, 0.16);
    lights.add(SLATE_X - 4, gy, 18, WHITE, 0.6, 0.08);
    for (let k = 0; k < 16; k++) {
      const a = R.range(0, TAU), v = R.range(40, 150);
      ps.spawn(P.SPARK, SLATE_X + R.range(-8, 8), gy + R.range(-5, 5), Math.cos(a) * v, Math.sin(a) * v, R.range(0.16, 0.36), R.pick([C.I[2], C.I[3], C.G[4], WHITE]), R.range(0.7, 1.3));
    }
    stamps.push({ glyph: stampGlyphs[i], at: t, size: 17 + i * 1.5, id: i });
  }

  function spitSlate() {
    if (slate.gone) return;
    slate.gone = true;
    slate.vx = 190;
    slate.vy = -150;
    const s = bookStateAt(t);
    lights.add(s.x + 30, s.y, 30, C.I[2], 0.65, 0.2);
    for (let i = 0; i < 30; i++) {
      const a = R.range(-0.7, 0.4), v = R.range(80, 220);
      ps.spawn(P.MOTE, s.x + 32, s.y - 2, Math.cos(a) * v, Math.sin(a) * v - 10, R.range(0.3, 0.8), R.pick([C.I[1], C.I[2], C.I[3], C.I[4]]), R.range(0.8, 1.9));
    }
    for (let i = 0; i < 10; i++) {
      const a = R.range(-0.6, 0.4), v = R.range(60, 180);
      ps.spawn(P.SPARK, s.x + 32, s.y - 2, Math.cos(a) * v, Math.sin(a) * v, R.range(0.18, 0.4), R.pick([C.I[3], C.G[4], C.P[4]]), R.range(0.8, 1.3));
    }
  }

  function inkBurst() {
    lights.add(POOL_X, -2, 50, C.G[4], 0.7, 0.24);
    lights.add(POOL_X, -2, 26, C.I[3], 0.7, 0.2);
    for (let i = 0; i < 20; i++) {
      const a = -Math.PI + R.range(-0.45, 0.45), v = R.range(40, 170);
      ps.spawn(P.SPARK, POOL_X + R.range(-8, 8), -2, Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.7), R.pick([C.I[2], C.I[3], C.G[4], WHITE]), R.range(0.9, 1.6));
    }
    for (let i = 0; i < 16; i++) ps.spawn(P.MOTE, POOL_X + R.range(-26, 26), -1, R.range(-80, 80), -R.range(20, 110), R.range(0.4, 0.9), R.pick([C.I[1], C.I[2]]), R.range(0.8, 1.7));
    for (let i = 0; i < 12; i++) {
      bits.add({ kind: B.SHARD, x: POOL_X + R.range(-16, 16), y: -3, vx: R.range(-70, 70), vy: -R.range(30, 130), g: 620, drag: 0.2, bounce: 0.2, life: R.range(0.4, 0.8), a: R.range(0, TAU), va: R.range(-10, 10), s: R.range(1, 2.2), c: R.pick([C.I[1], C.I[2], C.I[3]]) });
    }
  }

  function rockImpact() {
    const ix = ROCK_X, iy = -16;
    lights.add(ix, iy, 84, C.I[2], 0.9, 0.26);
    lights.add(ix, iy, 44, C.G[4], 0.8, 0.18);
    lights.add(ix, iy, 24, WHITE, 0.7, 0.1);
    for (let i = 0; i < 34; i++) {
      const a = R.range(0, TAU), v = R.range(50, 210);
      ps.spawn(P.SPARK, ix, iy, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.5), R.pick([WHITE, C.I[3], C.I[4], C.G[4]]), R.range(0.8, 1.6));
    }
    for (let i = 0; i < 20; i++) {
      const a = R.range(-Math.PI, 0.4), v = R.range(40, 170);
      ps.spawn(P.MOTE, ix + R.range(-18, 18), iy, Math.cos(a) * v, Math.sin(a) * v, R.range(0.4, 0.9), R.pick([C.I[1], C.I[2], C.P[4]]), R.range(1, 2.2));
    }
    for (let i = 0; i < 16; i++) {
      const a = -Math.PI + R.range(-0.5, 0.5), v = R.range(40, 160);
      ps.spawn(P.MOTE, ix + R.range(-26, 26), -2, Math.cos(a) * v, Math.sin(a) * v, R.range(0.4, 0.8), R.pick([C.I[0], C.I[1], C.I[2]]), R.range(1.2, 2.4));
    }
    ps.spawn(P.STAR, ix, iy, 0, 0, 0.2, WHITE, 1.9);
    for (let i = 0; i < 10; i++) {
      bits.add({ kind: B.SHARD, x: ix + R.range(-12, 12), y: iy + R.range(-10, 10), vx: R.range(-100, 100), vy: -R.range(20, 130), g: 620, drag: 0.2, bounce: 0.3, life: R.range(0.4, 0.9), a: R.range(0, TAU), va: R.range(-10, 10), s: R.range(1, 2.6), c: R.pick([C.I[1], C.I[2], C.I[3]]) });
    }
  }

  function koUpdate(prev, s, at, dt) {
    if (prev < K_DIM + 0.3 && t >= K_DIM + 0.3) {
      for (let i = 0; i < 10; i++) ps.spawn(P.EMBER, s.x - 6, s.y - 2, R.range(-18, 12), -R.range(6, 24), R.range(0.3, 0.7), R.pick([C.G[4], C.ember]), 0.7);
    }
    if (t >= K_PEEL && t < K_CLOSE + 0.25) {
      const per = 0.07, n = Math.floor((t - K_PEEL) / per), n0 = Math.floor((prev - K_PEEL) / per);
      for (let i = Math.max(0, n0); i < Math.min(n, 20); i++) {
        const p0 = at(R.range(-14, 22), R.range(-24, 22));
        ps.spawn(P.FIRE, p0[0], p0[1], R.range(-10, 10), -R.range(2, 16), R.range(0.2, 0.45), C.ember, R.range(0.7, 1.5), 0, 1);
        bits.add({ kind: B.CHUNK, x: p0[0], y: p0[1], vx: R.range(-20, 20), vy: -R.range(2, 20), g: 90, drag: 1.2, bounce: 0.1, life: R.range(0.5, 1.1), a: R.range(0, TAU), va: R.range(-8, 8), s: R.range(0.8, 1.8), c: R.pick([C.P[3], C.P[2], C.ash]) });
        lights.add(p0[0], p0[1], 12, C.ember, 0.3, 0.12);
      }
    }
    if (prev < K_SPLIT && t >= K_SPLIT) {
      lights.add(s.x + 4, s.y, 46, C.ember, 0.6, 0.22);
      lights.add(s.x + 4, s.y, 22, WHITE, 0.5, 0.1);
      for (let i = 0; i < 12; i++) ps.spawn(P.SPARK, s.x + 4 + R.range(-8, 8), s.y + R.range(-18, 18), R.range(-90, 90), R.range(-90, 40), R.range(0.2, 0.5), R.pick([WHITE, C.ember, C.G[4]]), R.range(0.8, 1.4));
    }
    if (t >= K_FALL && t < K_WIND) {
      ashAcc += dt * 24;
      while (ashAcc >= 1) {
        ashAcc -= 1;
        const x = s.x + R.range(-20, 22);
        ps.spawn(R.chance(0.35) ? P.FIRE : P.FLAKE, x, -R.range(1, 22), R.range(-8, 8), -R.range(2, 12), R.range(0.4, 0.9), R.chance(0.4) ? C.ember : R.pick([C.ash, C.P[2], C.I[2]]), R.range(0.6, 1.3));
      }
    }
    if (t >= K_WIND) {
      gustAcc += dt * 50;
      while (gustAcc >= 1) {
        gustAcc -= 1;
        const x = s.x + R.range(-36, 38), y = -R.range(1, 18);
        const a = -0.28 + R.range(-0.22, 0.22), v = R.range(30, 120);
        ps.spawn(P.EMBER, x, y, Math.cos(a) * v, Math.sin(a) * v - 36, R.range(0.6, 1.5), R.pick([C.G[4], C.G[5], C.P[5], WHITE]), R.range(0.6, 1.4));
        if (R.chance(0.3)) lights.add(x, y - 6, 16, C.G[4], 0.2, 0.16);
      }
    }
  }

  // -------------------------------------------------------------- the scene's furniture
  // the floor: a wet stone slab the ink pool soaks into
  function drawFloor(p) {
    p.rect(X0, 0, X1 - X0 - 2, 12, C.I[1], 0.5);
    p.line(X0, 0.5, X1 - 2, 0.5, mix(C.S[3], C.I[2], 0.5), 0.55);
    for (let x = -140; x < 208; x += 26) {
      p.line(x, 0, x + 4, 11, C.I[0], 0.4);
      p.line(x + 13, 0, x + 17, 11, C.I[0], 0.3);
    }
  }
  // the ink pool: a spreading black puddle with a wet rim and glints
  function drawPool(p, t) {
    if (poolR < 1) return;
    const R2 = poolR, x = POOL_X, wob = (a) => 1 + 0.06 * Math.sin(a * 3 + t * 2.1) + 0.04 * Math.sin(a * 5 - t * 3.3);
    p.ellipse(x, -1.0, R2 * 1.34, R2 * 0.38, C.I[0], 0.55);
    p.ellipse(x, -1.8, R2 * 1.14, R2 * 0.29, C.I[0], 0.95);
    p.ellipse(x, -2.6, R2 * 0.98, R2 * 0.23, C.I[1], 1);
    p.ellipse(x, -3.0, R2 * 0.74, R2 * 0.15, mix(C.I[1], C.I[2], 0.7), 0.8);
    // a wet lip of light where the ink meets the stone
    p.ellipse(x, -0.9, R2 * 1.12, R2 * 0.30, mix(C.I[2], C.S[3], 0.5), 0.5);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU, w = wob(a);
      const px = x + Math.cos(a) * R2 * 1.18 * w, py = -1.8 + Math.sin(a) * R2 * 0.32 * w;
      p.dot(px, py, i % 4 ? C.I[2] : mix(C.I[1], C.S[3], 0.45), 0.5);
      if (i % 5 === 0) p.dot(px * 1.0 + Math.cos(a) * 2, py + 1.2, C.I[1], 0.6);
    }
    // a glossy wet sheen sweeping across the surface
    for (let i = 0; i < 3; i++) {
      const a0 = t * 0.6 + i * 2.1;
      const cx2 = x + Math.cos(a0) * R2 * 0.42, cy2 = -2.6 + Math.sin(a0) * R2 * 0.09;
      p.line(cx2 - 6 + Math.sin(t * 2 + i), cy2, cx2 + 5, cy2 - 0.8, C.I[4], 0.5);
      p.line(cx2 - 3, cy2 - 1.4, cx2 + 2, cy2 - 1.8, C.I[3], 0.45);
    }
    safeGlow(p, x, -3, R2 * 1.5, C.I[3], 0.13);
    for (let i = 0; i < 4; i++) {
      const a = t * 0.7 + i * 1.9, gx = x + Math.cos(a) * R2 * 0.6, gy = -3.6 + Math.sin(a * 1.3) * R2 * 0.12;
      if (Math.sin(t * 3 + i * 2) > 0.4) p.line(gx - 2, gy, gx + 2, gy, C.S[4], 0.5);
    }
  }
  // the slate it bites: a hanging rune-slab that shows whatever it is fed
  function drawSlate(p, t) {
    if (slate.gone) return;
    const x = slate.x, y = slate.y, w = 26, h = 34;
    p.poly(roundedRect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, 5, 1), C.S[1]);
    p.poly(roundedRect(x - w / 2 + 1.6, y - h / 2 + 1.6, x + w / 2 - 1.6, y + h / 2 - 1.6, 4, 1), C.S[3]);
    p.poly(roundedRect(x - w / 2 + 3.2, y - h / 2 + 3.2, x + w / 2 - 3.2, y + h / 2 - 3.2, 3, 1), C.S[2]);
    p.line(x - w / 2 + 2, y - h / 2 + 2, x + w / 2 - 4, y - h / 2 + 2, C.S[5], 0.8);
    // its chain up out of frame
    p.line(x, y - h / 2, x - 1, y - h / 2 - 14, C.S[2], 0.9);
    for (let i = 0; i < 5; i++) p.dot(x + Math.sin(i * 2) * 1.2, y - h / 2 - 3 - i * 3, C.S[4], 0.8);
    // struck runes and the black imprint stamps
    for (let i = 0; i < 3; i++) {
      const gy = y - 9 + i * 9.5;
      p.line(x - 6, gy, x + 6, gy + 1, C.S[1], 0.5);
    }
    for (const s of stamps) {
      const age = t - s.at;
      if (age < 0) continue;
      const k = clamp(age / 0.16);
      const gy = y - 9 + s.id * 9.5 - 8;
      for (const q of glyphQuads(s.glyph, x - 8.5, gy, 17)) p.poly(q, C.I[0], 0.95);
      // cracks radiating out of the stamp, cut into the stone
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + s.id * 0.7;
        const L = (5 + i * 2.2) * k;
        const cx0 = x + Math.cos(a) * 4, cy0 = gy + 8.5 + Math.sin(a) * 4;
        p.line(cx0, cy0, cx0 + Math.cos(a) * L * 0.55, cy0 + Math.sin(a) * L * 0.55, C.I[0], 0.85 * k);
        p.line(cx0 + Math.cos(a) * L * 0.55, cy0 + Math.sin(a) * L * 0.55, cx0 + Math.cos(a + 0.5) * L, cy0 + Math.sin(a + 0.5) * L, C.I[0], 0.7 * k);
      }
      if (age < 0.34) {
        const b = 1 - age / 0.34;
        p.ring(x, gy + 8, 9 + (1 - b) * 18, 1.6, C.I[2], 0.75 * b);
        p.ring(x, gy + 8, 13 + (1 - b) * 26, 1.2, C.S[4], 0.55 * b);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + 0.8;
          p.dot(x + Math.cos(a) * (12 + (1 - b) * 16), gy + 8 + Math.sin(a) * (12 + (1 - b) * 16), WHITE, 0.8 * b);
        }
      }
    }
    safeGlow(p, x, y, 20, C.S[4], 0.1);
  }
  // the word-boulder: a mass of characters packed into a falling rock
  function drawRock(p, t) {
    const fall0 = S_CONDENSE, fall1 = S_IMPACT;
    if (t < fall0 || t > fall1 + 0.22 || !rockAlive(t)) return;
    let x = ROCK_X, y = -150, scl = 1;
    if (t < fall1) {
      const u = ease.inQuad(seg(fall0, fall1, t));
      y = lerp(-150, -22, u);
      scl = lerp(0.55, 1, clamp(u * 2.4));
      x = ROCK_X + Math.sin(t * 9) * 1.2;
    } else {
      const u = seg(fall1, fall1 + 0.22, t);
      scl = 1 + u * 0.22;
      y = -22 + u * 4;
    }
    const R0 = 15 * scl;
    p.disc(x, y, R0 * 1.06, C.I[1], 1);
    p.ellipse(x - 2, y - 2, R0 * 0.92, R0 * 0.88, C.I[2], 1);
    p.ellipse(x - 4, y - 5, R0 * 0.6, R0 * 0.55, C.I[3], 0.8);
    for (const g of rockGlyphs) {
      const gx = x + g.ox * scl, gy = y + g.oy * scl * 0.9;
      if (Math.hypot(gx - x, gy - y) > R0 * 0.92) continue;
      for (const q of glyphQuads(g.glyph, gx - 4, gy - 5, 10 * scl)) p.poly(q, mix(C.I[0], C.G[4], 0.55), 0.9);
    }
    p.line(x - R0 * 0.7, y - R0 * 0.75, x + R0 * 0.2, y - R0 * 0.95, C.S[4], 0.5);
    safeGlow(p, x, y, R0 * 2.2, C.I[3], 0.2);
    if (t > fall1) {
      const u = seg(fall1, fall1 + 0.22, t);
      p.ring(x, y, 12 + u * 44, 2.2, C.I[4], 0.7 * (1 - u));
    }
  }
  // the bits of the typo, the drifting sentence, the flight trail, the heap and the gust
  function drawSentence(p, t) {
    if (t < T_QUIRK - 0.6 || t > Q_EAT + 0.02) return;
    const alive = t < Q_EAT ? 1 : 0;
    if (!alive) return;
    const approach = smooth(T_QUIRK - 0.6, Q_EAT, t);
    for (const g of sentence) {
      const x = lerp(g.x + 120, g.x + 34, approach) + Math.sin(t * 2 + g.ph) * 2.4;
      const y = g.y + Math.sin(t * 1.7 + g.ph * 1.4) * 3.6 - 6 * approach;
      const fade = 1 - 0.55 * approach;
      for (const q of glyphQuads(glyphOf[g.ch], x - g.s / 2, y - g.s / 2, g.s)) p.poly(q, mix(C.I[2], C.G[4], 0.35 * fade), 0.95);
      brushGlyph(p, glyphOf[g.ch], x - g.s / 2, y - g.s / 2, g.s, C.G[5], 0.9);
      safeGlow(p, x, y, g.s * 1.1, C.G[3], 0.18);
    }
  }
  function drawTypo(p, t) {
    if (t < Q_SETTLE + 0.1) return;
    const suck = smooth(Q_SUCK, Q_SHUT, t);
    for (const g of typo) {
      if (t < g.at) continue;
      const land = clamp((t - g.at) / 0.18);
      const y = -1 - 20 * (1 - ease.outBounce(land));
      const fade = 1 - suck;
      if (fade <= 0.02) continue;
      for (const q of glyphQuads(g.glyph, g.x - g.size / 2, y - g.size, g.size)) p.poly(q, C.I[1], 0.9 * fade);
      brushGlyph(p, g.glyph, g.x - g.size / 2, y - g.size, g.size, C.I[0], fade);
      if (land < 1) p.line(g.x - g.size / 2, y, g.x + g.size / 2, y, C.I[0], 0.5 * (1 - land));
    }
    if (t >= dot.at) {
      const suckD = smooth(Q_SUCK, Q_SUCK + 0.1, t);
      const dx = lerp(dot.x, typo[1].x + typo[1].size * 0.72, suckD);
      const dy = lerp(-14, -12, suckD);
      p.disc(dx, dy, 2.6, C.I[0], 1 - suckD * 0.6);
      safeGlow(p, dx, dy, 8, C.G[4], 0.3 * (1 - suckD));
    }
  }
  function drawTrail(p, t) {
    if (t < T_MOVE || t > M_BRAKE + 1.5) return;
    for (const g of trail) {
      if (t < g.born) continue;
      const age = t - g.born, k = 1 - age / g.life;
      if (k <= 0) continue;
      const x = g.x + g.vx * age, y = g.y + g.vy * age;
      brushGlyph(p, g.glyph, x - g.size / 2, y - g.size / 2, g.size, mix(C.P[5], C.G[4], 0.5), 0.55 * k);
    }
  }
  function rockAlive(t) {
    return t >= S_CONDENSE && t <= S_IMPACT + 0.24;
  }
  function drawHeapAndGust(p, t) {
    if (t < K_FALL || t >= T_END - 1e-4) return;
    // the heap of loose pages it collapses into
    const spread = smooth(K_FALL, K_GONE, t);
    for (const h of heaps) {
      if (t < h.born) continue;
      const x = h.x + Math.sin(t * 3 + h.x) * spread * 2, y = h.y;
      p.poly([[x - h.w / 2, y], [x - h.w / 2 + 3, y - h.h], [x + h.w / 2, y - h.h * 1.2], [x + h.w / 2 - 2, y + 1]], C.P[4], 0.9 - spread * 0.5);
      p.line(x - h.w / 2, y, x + h.w / 2 - 2, y + 1, C.P[2], 0.7 - spread * 0.4);
      p.line(x - h.w / 2 + 3, y - h.h, x + h.w / 2, y - h.h * 1.2, C.P[6], 0.5);
    }
    for (const g of gust) {
      if (t < g.born) continue;
      const age = t - g.born, k = 1 - age / 1.1;
      if (k <= 0) continue;
      const x = g.x0 + g.vx * age, y = g.y0 + g.vy * age + 12 * age * age;
      brushGlyph(p, g.glyph, x - g.size / 2, y - g.size / 2, g.size, mix(C.G[4], WHITE, 0.4), 0.85 * k);
      safeGlow(p, x, y, g.size * 1.4, C.G[4], 0.22 * k);
    }
  }

  // -------------------------------------------------------------- draw
  function drawBack(p, t) {
    if (t >= T_END - 1e-4) return;
    drawFloor(p);
    drawPool(p, t);
    ps.draw(p, "back");
  }

  function draw(p, t) {
    if (t >= T_END - 1e-4) return;
    const s = bookStateAt(t);
    const shake = t > A_SNAP1 && t < A_SPIT ? Math.sin(t * 90) * 1.2 : 0;

    drawTrail(p, t);
    drawSentence(p, t);
    drawTypo(p, t);
    drawHeapAndGust(p, t);

    // the book, placed at its pose
    if ((s.hide ?? 0) < 0.55) {
      p.place(ORX + s.x + shake, ORY + s.y, false, s.tilt);
      p.fade = 1;
      drawBook(p, C, s, t);
      p.fade = 1;
      p.place(ORX, ORY, false, 0);
    }
    drawPeeledLeaves(p, t);

    drawSlate(p, t);
    drawRock(p, t);
    bits.draw(p);
    ps.draw(p, "front");
    lights.draw(p);
    drawSplits(p, s, t);
  }

  // the leaves peel off one by one, flutter down, and burn away to ash as they land
  function drawPeeledLeaves(p, t) {
    if (t < K_PEEL - 0.05 || t > K_WIND + 0.5) return;
    const s = bookStateAt(Math.min(t, T_KO + 0.05));
    for (let i = 0; i < 9; i++) {
      const r0 = new Rng(o.seed * 137 + i * 977);
      const born = K_PEEL + i * 0.055;
      if (t < born) continue;
      const age = t - born;
      const life = 0.75 + r0.next() * 0.5;
      const k = clamp(1 - age / life);
      if (k <= 0) continue;
      const drift = r0.range(-16, 26);
      const x0 = X_KO - 6 + r0.range(-10, 14), y0 = BOOK_Y + r0.range(-6, 18);
      const vy = r0.range(14, 40);
      const x = x0 + drift * age + Math.sin(age * 9 + i) * 7;
      const y = Math.min(-2, y0 + vy * age * 1.9);
      const w = 12 + (i % 3) * 3, h = 3.2 + (i % 2) * 1.4;
      const tilt = Math.sin(age * 7 + i) * 0.5;
      const burnt = clamp((age - life * 0.45) / (life * 0.55));
      const col = burnt > 0.75 ? C.ash : burnt > 0.4 ? mix(C.P[3], C.ash, (burnt - 0.4) / 0.35) : (i % 2 ? C.P[5] : C.P[4]);
      const ca = Math.cos(tilt), sa = Math.sin(tilt);
      const quad = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([qx, qy]) => [x + qx * ca - qy * sa, y + qx * sa + qy * ca]);
      p.poly(quad, col, k);
      p.line(quad[0][0], quad[0][1], quad[1][0], quad[1][1], burnt > 0.4 ? C.ash : C.P[6], 0.85 * k);
      if (burnt > 0.15 && burnt < 0.95) {
        safeGlow(p, x, y, 10, C.ember, 0.4 * k);
        p.dot(x + r0.range(-4, 4), y - 1, C.ember, 0.8 * k);
      }
      if (y >= -3) {
        // landed: a little pile of ash that the gust takes
        if (k > 0.15) p.disc(x, -1.5, 3 + (1 - k) * 4, C.ash, 0.35 * k);
      }
    }
  }

  function drawSplits(p, s, t) {
    if (t < K_SPLIT) return;
    const u = smooth(K_SPLIT, K_SPLIT + 0.3, t);
    const fore = 26 * s.sx;
    for (let i = 0; i < 4; i++) {
      const ang = -0.2 + i * 0.16 + u * (i % 2 ? 0.5 : -0.35);
      const d = u * (6 + i * 3);
      const a = [s.x + HINGE[0] + Math.cos(ang) * fore * (0.35 + i * 0.16), s.y + Math.sin(ang) * 8 - d * 0.4];
      const b = [a[0] - 10 - i * 2, a[1] + 5 + d * 0.5];
      p.line(a[0], a[1], b[0], b[1], mix(C.P[4], C.ash, u), 0.8 * (1 - u * 0.55));
      p.line(a[0], a[1] + 1.2, b[0], b[1] + 1.2, C.P[2], 0.5 * (1 - u * 0.6));
    }
  }

  return { update, draw, drawBack };
}
