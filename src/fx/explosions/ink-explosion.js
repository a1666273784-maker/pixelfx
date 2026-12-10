// An ink bomb: an air burst, not a stain on a page.
//
// Nothing is on the stage. Ink is drawn out of the dark — motes spiral in and are swallowed by a bead that
// swells and trembles, and bursts. The splash snaps open into gouts, clots are thrown off it, droplets fly
// and split, the body frays away from its own rim and all of it is gone. Nothing is left behind.
//
// Ink is a black liquid, so it is drawn the way this library draws dark things: a near-black body, a wet
// rim along the side that catches the light, a violet sheen where the surface turns, and light in the
// light buffer. The light is put down first — a gathering glow, then the flash of the burst, then the
// backlight the ink lives against — and the ink is then cut out of it, so the body of the splash is a hole
// in its own flash rather than a shape drawn on top of one. That is what makes a black liquid read at all,
// and it is why the effect needs no paper behind it: over a transparent canvas the light alone carries it.
//
// There is no backdrop, no wash and no dithered haze in the color buffer: every pixel is solid ink or
// empty, so the alpha is clean. The only dithering is in the light, where it is a fade and not a texture.
//
// The body of the splash is a radius function of the angle, stroked round its outline rather than cut out
// of it (a threshold band leaves a dashed edge wherever the edge runs shallow). Gouts are filled from
// cross sections along their own axis and fall away to a point; droplets are drawn as ink in flight with
// one lit pixel each. Everything is fitted to the canvas: ink thrown past the edge is ink nobody sees.
// The droplet sprites are in the manner of Sprite Fusion's open-source blood,
// https://www.spritefusion.com/pixel-art-vfx/blood, MIT License, Copyright (c) 2026 Hugo Duprez.
import { Rng, fit, clamp, smooth, ease, noise, TAU } from "../../core/index.js";

// Ink: black-violet in the body, wet violet as it thins, lavender-white where the light catches it.
const INK = ["#040309", "#08060f", "#0e0b1a", "#161129", "#241a45", "#3f2c72", "#7b5cbe", "#d9c6ff"];

export const meta = {
  name: "Ink explosion",
  desc: "Ink is drawn out of nothing into a trembling bead, then bursts: the splash tears into gouts, droplets fly and split, and the whole thing comes apart into the dark.",
  tags: ["explosion", "ink", "splash", "splatter", "liquid", "impact", "one-shot"],
  size: [320, 240],
  origin: [160, 122],
  duration: 3.4,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: INK, seed: 5 },
};

const GATHER = 0.52; // the bead is whole here, and bursts
const CY = 0; // the heart of it
const G = 150; // ink is heavy, but it is thrown flat
const N = 160; // angular samples in an ink outline
const LX = -0.62; // the light comes from the top left: the only shading here is which side catches it
const LY = -0.78;

// ---- shapes --------------------------------------------------------------------------------------------

/**
 * Build an ink outline into tab: base radius, plus a lobe for every { a, len, w } that comes to a point,
 * wobbled by noise. ang turns the whole thing, scale stretches every lobe. wob is a fraction of the radius
 * and jit an absolute one, so a small blot can be ragged where a big one has to stay smooth.
 */
function outline(tab, base, arms, seed, ang, scale, wob = 0.1, jit = 0) {
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    let r = base;
    for (let k = 0; k < arms.length; k++) {
      const m = arms[k];
      let d = a - (m.a + ang);
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const u = d / m.w;
      if (u > 1 || u < -1) continue;
      // straight sides to a point, with the tip a little blunted so it is not a needle
      const f = 1 - (u < 0 ? -u : u);
      r += m.len * scale * Math.sqrt(f) * (0.55 + 0.45 * f);
    }
    tab[i] = r * (1 + wob * noise(i * 0.21 + seed, seed) + wob * 0.4 * noise(i * 0.53 + seed * 2, seed + 4)) + jit * (noise(i * 1.1 + seed * 3, seed + 11) - 0.5);
  }
}

// the N angles of an outline, and their sines and cosines, baked once
const CA = new Float32Array(N), SA = new Float32Array(N);
for (let i = 0; i < N; i++) (CA[i] = Math.cos((i / N) * TAU)), (SA[i] = Math.sin((i / N) * TAU));

// one angular sample of an outline, wrapping round
const idx = (a) => {
  const i = Math.round((a / TAU) * N);
  return ((i % N) + N) % N;
};

/**
 * The angle of a pixel, to within a third of a degree: ink has no interest in counting radians, and
 * Math.atan2 called a hundred thousand times a frame is most of the cost of drawing the splash.
 */
function fastAngle(y, x) {
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
  let a;
  if (ax >= ay) {
    const t = ay / ax;
    a = t / (1 + 0.28125 * t * t);
  } else {
    const t = ax / ay;
    a = 1.5707963 - t / (1 + 0.28125 * t * t);
  }
  if (x < 0) a = 3.14159265 - a;
  return y < 0 ? -a : a;
}

/**
 * A tongue of ink torn out of a clot, filled and edged in one pass. A distance test along its own axis is
 * a few operations a pixel; a polygon is a loop over its edges for every pixel of its box, and there are a
 * dozen tongues on the screen at once.
 */
function inkTongue(p, x, y, ca, sa, r0, len, w0, hook, c, rim, tone, lit) {
  const nx = -sa, ny = ca, L = r0 + len * 1.04;
  // Cross sections along the axis, a pixel apart: a tongue is long and thin, and shading its square box
  // costs ten times the pixels it covers.
  for (let u = r0; u <= L; u += 0.9) {
    const t = clamp((u - r0) / len), hw = w0 * Math.pow(1 - t, 0.75);
    if (hw < 0.45) break;
    const off = hook * t * t, ox = x + ca * u + nx * off, oy = y + sa * u + ny * off;
    const dark = lit > 0 ? rim : tone, bright = lit > 0 ? tone : rim, w = hw;
    p.line(ox + nx * hw, oy + ny * hw, ox - nx * hw, oy - ny * hw, (v) => {
      const e = (v < 0.5 ? v : 1 - v) * 2 * w;
      return e < 1.2 ? (v < 0.5 ? bright : dark) : c;
    });
  }
}

/**
 * A broad dome of light in the light buffer, one pixel in two: at a hundred pixels across p.glow is most
 * of a frame's budget, and a checker of light reads the same — the painter dithers every other fade it
 * draws, so a dithered dome is in the house style as well.
 */
function dome(p, x, y, R, c, k) {
  if (R < 1 || k <= 0.004) return;
  const cx = p.toX(x, y), cy = p.toY(x, y);
  const x0 = Math.floor(cx - R), x1 = Math.ceil(cx + R), y0 = Math.floor(cy - R), y1 = Math.ceil(cy + R);
  for (let sy = y0; sy <= y1; sy++) {
    const dy = (sy + 0.5 - cy) / R;
    for (let sx = x0; sx <= x1; sx++) {
      if ((sx ^ sy) & 1) continue;
      const dx = (sx + 0.5 - cx) / R, d = dx * dx + dy * dy;
      if (d >= 1) continue;
      const f = 1 - Math.sqrt(d);
      p.add(sx, sy, c, 2 * f * f * k);
    }
  }
}

// ---- the effect ----------------------------------------------------------------------------------------

export function create(o) {
  const C = fit(o.palette, 8);
  const R = new Rng(o.seed);

  const clots = []; // the heart of the splash and every clot thrown off it
  const drops = []; // ink in flight { x, y, vx, vy, r, life, age, split }
  const motes = []; // the ink being drawn in out of the dark { x, y, vx, vy, r, py }
  let t = 0;
  let fired = false;
  let moteAcc = 0;
  let flash = 0; // the light of the burst, in the light buffer
  let splashR = 0; // how far the body of the splash reaches this frame: droplets inside it are not drawn
  let amb = 0; // how much light is behind the ink this frame: it is what a black liquid is read against
  let inkX0 = 44, inkY0 = -44, inkX1 = 44, inkY1 = 44; // the bounds of the ink drawn this frame
  // the body colors, as the frame stores them: rgb() builds a signed int32 and the buffer reads unsigned
  const B0 = C[0] >>> 0, B1 = C[1] >>> 0, B2 = C[2] >>> 0;

  // where the bead is, and how big, at time tt — nothing at all until the ink starts gathering
  function beadAt(tt) {
    const u = clamp((tt - 0.06) / (GATHER - 0.06)), shud = u > 0.66 ? (u - 0.66) * 2.6 : 0;
    return {
      x: shud ? Math.sin(tt * 63) * shud : 0,
      y: CY + 3 * (1 - u) + (shud ? Math.cos(tt * 55) * shud : 0),
      r: Math.max(0, 13.4 * Math.pow(u, 1.35)) * (1 + 0.045 * Math.sin(tt * 29)),
    };
  }

  // how fast ink may leave a point and still end up on the canvas: flat drag spends vx/1.6 of reach,
  // gravity spends vy²/2G of rise. anything faster is ink thrown off the edge of the world
  function fitThrow(x, y, vx, vy) {
    const room = Math.max(5, 148 - Math.abs(x)), rise = Math.max(4, 104 - Math.abs(y));
    const okX = 1.5 * room, okY = Math.sqrt(2 * G * rise) * 0.9;
    const s = Math.min(1, Math.abs(vx) > okX ? okX / Math.abs(vx) : 1, Math.abs(vy) > okY ? okY / Math.abs(vy) : 1);
    return [vx * s, vy * s];
  }

  function addDrop(x, y, vx, vy, r, life, born = 0) {
    const v = fitThrow(x, y, vx, vy);
    drops.push({ x, y, vx: v[0], vy: v[1], r, life, age: 0, born, split: false });
  }

  function addSpike(parent, a, r0, len, w0, bead) {
    const q = { a, r0, len, w0, bead, ca: Math.cos(a), sa: Math.sin(a), hook: 0 };
    (parent.spikes ||= []).push(q);
    return q;
  }

  /** A clot of ink: a lumpy body with its own tongues, baked once and drawn every frame. */
  function addClot(x, y, base, opts) {
    const m = {
      x, y, vx: opts.vx || 0, vy: opts.vy || 0, base, t0: opts.t0, life: opts.life,
      extend: opts.extend || 0.07, born: opts.born || 0, recede: opts.recede || 0.45,
      spin: opts.spin || 0, drag: opts.drag || 0, g: opts.g || 0,
      tab: new Float32Array(N), thin: new Float32Array(N), seed: R.range(0, 100), spikes: [],
      arms: opts.arms, holes: opts.holes || [],
    };
    outline(m.tab, base, m.arms, m.seed, 0, 1, base > 14 ? 0.055 : 0.1, base > 14 ? 1.2 : 0.5);
    // one noise lookup per angle instead of per pixel: the sheen patches are read from this table
    for (let i = 0; i < N; i++) m.thin[i] = 0.5 * (noise((i / N) * TAU * 1.6 + m.seed * 2, m.seed + 6) + noise((i / N) * TAU * 2.4 + m.seed, m.seed));
    clots.push(m);
    return m;
  }

  function release() {
    // the heart: a lumpy core with the gouts torn out of it
    const core = addClot(0, CY, 29, {
      t0: GATHER, life: 1.8, extend: 0.05, born: 0.55, recede: 0.72, spin: R.range(-0.22, 0.22),
      arms: Array.from({ length: 7 }, (_, i) => ({
        a: R.range(0, TAU), w: R.range(0.4, 0.9), len: R.range(2, 9),
      })),
      holes: Array.from({ length: 4 }, () => ({ x: R.range(-0.5, 0.5), y: R.range(-0.5, 0.5), r: R.range(0.14, 0.36) })),
    });
    // the gouts: clustered towards one side, uneven, two of them thrown far — the shape of a thrown splash
    const sig = R.range(0, TAU);
    for (let i = 0; i < 9; i++) {
      const near = Math.abs(Math.atan2(Math.sin(sig - (i / 9) * TAU), Math.cos(sig - (i / 9) * TAU))) < 1.5;
      const far = i % 3 === 1;
      const gout = addSpike(core, (i / 9) * TAU + R.range(-0.3, 0.3), R.range(0.25, 0.6),
        (far ? R.range(2.3, 3.5) : R.range(0.8, 1.7)) * (near ? 1.1 : 0.86),
        (far ? R.range(5.5, 8) : R.range(7, 10.5)) * (near ? 1.1 : 0.9),
        R.chance(0.22) ? R.range(1.0, 1.9) : 0);
      gout.hook = R.range(-0.055, 0.055);
      gout.len = Math.min(gout.len, (gout.w0 * 6.4) / core.base);
    }
    // clots flung off it, each with one tongue of its own
    for (let i = 0; i < 5; i++) {
      const a = R.range(0, TAU), sp = R.range(130, 260), d = R.range(22, 38);
      const m = addClot(Math.cos(a) * d, CY + Math.sin(a) * d, R.range(5.5, 9), {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t0: GATHER + R.range(0, 0.05), life: R.range(0.7, 1.2),
        extend: 0.09, born: 0.35, recede: 0.6, spin: R.range(-0.9, 0.9), drag: 3.4, g: 260,
        arms: Array.from({ length: 3 }, () => ({ a: R.range(0, TAU), len: R.range(0.4, 1.8), w: R.range(0.4, 0.9) })),
      });
      addSpike(m, R.range(0, TAU), 0.5, R.range(0.5, 1.1), R.range(1.4, 2.8 * (m.base > 7 ? 1.5 : 1)), 0.6);
    }

    // droplets: a shell torn out of the splash, the heavy globs, and the finest spray
    for (let i = 0; i < 64; i++) {
      const a = R.range(0, TAU), d = R.range(8, 32);
      const sp = (95 + 270 * (0.2 + 0.8 * noise(a * 2.2 + 7, o.seed))) * R.range(0.6, 1.2);
      addDrop(Math.cos(a) * d, CY + Math.sin(a) * d, Math.cos(a) * sp, Math.sin(a) * sp, R.range(1.8, 3.8), R.range(1.2, 2.6), R.range(0, 0.07));
    }
    for (let i = 0; i < 12; i++) {
      const a = R.range(0, TAU), sp = R.range(70, 190);
      addDrop(Math.cos(a) * 15, CY + Math.sin(a) * 15, Math.cos(a) * sp, Math.sin(a) * sp, R.range(2.6, 4.8), R.range(1.3, 2.7), R.range(0, 0.05));
    }
    for (let i = 0; i < 26; i++) {
      const a = R.range(0, TAU), sp = R.range(190, 380);
      addDrop(R.range(-6, 6), CY + R.range(-6, 6), Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.9, 1.5), R.range(0.5, 1.1), R.range(0.02, 0.12));
    }
    flash = 1;
  }

  return {
    update(dt) {
      t += dt;
      if (!fired && t >= GATHER) (fired = true), release();
      flash = Math.max(0, flash - dt * 5.5);

      if (t < GATHER) {
        // ink is drawn out of the dark: motes appear at the edge of the stage and spiral into the bead
        const b = beadAt(t), u = t / GATHER;
        for (moteAcc += dt * (16 + 46 * u); moteAcc > 1; moteAcc--) {
          const a = R.range(0, TAU), d = R.range(60, 135);
          motes.push({ x: Math.cos(a) * d, y: CY + Math.sin(a) * d * 0.8, vx: 0, vy: 0, r: R.range(0.9, 2.6), px: 0, py: 0 });
        }
        for (let i = motes.length - 1; i >= 0; i--) {
          const q = motes[i], dx = b.x - q.x, dy = b.y - q.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
          q.px = q.x;
          q.py = q.y;
          const a = 240 + 1100 * (1 - Math.min(1, d / 150));
          // a swirl, so they fall in rather than slide in
          q.vx += ((dx / d) - (dy / d) * 0.55) * a * dt;
          q.vy += ((dy / d) + (dx / d) * 0.55) * a * dt;
          q.vx -= q.vx * 1.5 * dt;
          q.vy -= q.vy * 1.5 * dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          if (d < b.r + 1.2) motes.splice(i, 1);
        }
      } else motes.length = 0;

      // droplets: thrown out, dragged to a stop, splitting once when they slow, then shrinking away
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.age += dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vx -= d.vx * 1.7 * dt;
        d.vy -= d.vy * 1.7 * dt + G * dt;
        const sp = Math.sqrt(d.vx * d.vx + d.vy * d.vy);
        if (!d.split && d.r > 2.2 && sp < 60 && d.age > 0.2) {
          // a heavy drop of ink comes apart into two smaller ones
          d.split = true;
          for (let k = 0; k < 2; k++) {
            const a = R.range(0, TAU), s = R.range(30, 70);
            addDrop(d.x, d.y, Math.cos(a) * s, Math.sin(a) * s, d.r * 0.55, d.life * 0.7);
          }
        }
        if (d.age > d.life || Math.abs(d.x) > 150 || Math.abs(d.y) > 110) drops.splice(i, 1);
      }

      // clots: thrown out fast, dragged to a stop
      for (let i = clots.length - 1; i >= 0; i--) {
        const m = clots[i];
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.vx -= m.vx * m.drag * dt;
        m.vy -= m.vy * m.drag * dt + m.g * dt;
        // a clot that reaches the edge stops there and dries: nothing is drawn off the canvas
        if (m.x < -140) (m.x = -140), (m.vx = 0);
        else if (m.x > 140) (m.x = 140), (m.vx = 0);
        if (m.y < -104) (m.y = -104), (m.vy = 0);
        else if (m.y > 104) (m.y = 104), (m.vy = 0);
        if (t - m.t0 > m.life) clots.splice(i, 1);
      }
    },

    draw(p) {
      if (t <= 0) return;
      // The light of it, in the light buffer, before a drop of ink is drawn: nothing in the frame, then
      // light gathering, then the flash of the burst, then the backlight the ink is seen against. On a
      // transparent canvas this light is what the eye gets, so the effect reads over any backdrop.
      let bb = null; // the bounds of the ink: known once it is drawn, not before
      if (t < GATHER) {
        const b = beadAt(t), u = t / GATHER;
        amb = 0.1 + 0.46 * u * u;
        const R = b.r + 9 + 15 * u;
        p.glow(b.x, b.y, R, C[6], amb);
        p.glow(b.x, b.y, R * 0.4, C[7], 0.14 * u);
        bb = [b.x - R - 2, b.y - R - 2, b.x + R + 2, b.y + R + 2];
      } else {
        const u = t - GATHER, f = Math.max(0, 1 - u / 0.3);
        const e = 1 - f;
        const res = 0.16 * (1 - smooth(0.5, 2.05, u));
        amb = 0.5 * f * f + res;
        if (f > 0.01) {
          dome(p, 0, CY, 88 + 40 * e, C[6], 0.4 * f * f + res);
          dome(p, 0, CY, 62 + 30 * e, C[7], 0.5 * f * f);
          p.glow(0, CY, 26 + 16 * e, C[7], 0.66 * f * f * f);

        } else if (res > 0.012) {
          // the backlight that stays: a halo round the edge of the splash, so a black liquid keeps a
          // line of light on it for as long as it lives
          const S = splashR || 30;
          dome(p, 0, CY, S * 1.62, C[6], res * 1.3);
          p.glow(0, CY, S * 0.9, C[5], res * 0.5);
        }
      }

      // the ink is drawn on top of it, and then takes the light away where it is solid: the flash does
      // not shine through the body of the splash, it is cut out of it
      if (t < GATHER) {
        drawMotes(p, C, t);
        const b = beadAt(t);
        if (b.r > 0.7) drawBead(p, b.x, b.y, b.r, C, 0.4 + 0.6 * (t / GATHER));
      }
      else {
        splashR = 0;
        for (const m of clots) drawClot(p, m, C, t);
        for (const d of drops) {
          if (d.age < d.born) continue;
          if (d.x * d.x + (d.y - CY) * (d.y - CY) < splashR * splashR) continue;
          drawDrop(p, d, C);
        }
      }
      if (amb > 0.02) {
        const k = bb || [inkX0, inkY0, inkX1, inkY1];
        block(p, k[0], k[1], k[2], k[3]);
      }
    },
  };

  // ---- drawing -----------------------------------------------------------------------------------------

  /** Solid ink is a hole in the light: clear the light where the body of the splash is. */
  function block(p, x0, y0, x1, y1) {
    const L = p.L, Cc = p.C, w = p.w, ox = p.ox, oy = p.oy;
    p.each(x0, y0, x1, y1, (x, y, sx, sy) => {
      const i = (sy - oy) * w + (sx - ox);
      if (!L[i]) return;
      const c = Cc[i];
      if (c === B0 || c === B1 || c === B2) L[i] = 0;
    });
  }

  /** Where a bead of ink sits on its outline, in the frame of its clot. */
  function drawBead(p, x, y, r, C, lit = 1) {
    if (r < 0.6) return;
    p.shade(x - r - 3, y - r - 3, x + r + 3, y + r + 3, (px, py, out) => {
      const dx = px - x, dy = py - y, d = Math.sqrt(dx * dx + dy * dy);
      // a bead of ink is not a sphere: three lobes, so it swells and lolls as it is drawn in
      const a = fastAngle(dy, dx), rr = r * (1 + 0.1 * Math.sin(a * 3 + 1.7) + 0.06 * Math.sin(a * 5 - 0.6));
      if (d > rr + 1) return;
      if (d > rr - 0.8) {
        if (r < 2.4) return C[1];
        const f = (dx * LX + dy * LY) / (rr || 1);
        return f > 0.6 ? C[5] : C[1];
      }
      const sx = dx + r * 0.34, sy = dy + r * 0.36;
      if (r > 2.4 && sx * sx + sy * sy < (r * 0.24) ** 2) return C[5];
      if (r > 3 && d > rr * 0.6) return C[0];
      return C[1];
    });
  }


  function drawMotes(p, C, t) {
    for (const q of motes) {
      const sp = Math.sqrt(q.vx * q.vx + q.vy * q.vy);
      const c = q.r > 1.7 ? C[4] : C[3];
      if (sp > 30) {
        // a mote streaks as the dark pulls it in
        const ux = q.vx / sp, uy = q.vy / sp, L = Math.min(9, sp * 0.02) + q.r * 1.6;
        p.line(q.x - ux * L, q.y - uy * L, q.x, q.y, C[3]);
        p.line(q.x - ux * L * 0.6, q.y - uy * L * 0.6, q.x, q.y, C[4]);
      }
      p.circle(q.x, q.y, q.r, c);
      if (q.r > 1.2) p.px(q.x - 0.4, q.y - 0.5, C[6]);
    }
  }

  function drawClot(p, m, C, t) {
    const u = t - m.t0;
    if (u < 0 || u > m.life) return;
    const grow = m.born + (1 - m.born) * ease.outExpo(clamp(u / m.extend));
    const recede = 1 - m.recede * smooth(m.life * 0.45, m.life, u);
    const scale = grow * recede;
    const core = m.base * scale;
    if (core < 0.8) return;
    const dying = smooth(0.5, 1, u / m.life);
    outline(m.tab, core, m.arms, m.seed, m.spin * u, scale, m.base > 14 ? 0.055 : 0.1, m.base > 14 ? 1.2 : 0.5);
    for (let i = 0; i < N; i++) m.thin[i] = noise((i / N) * TAU * 2.2 + m.seed + m.spin * u * 2, m.seed + 6);

    let maxR = 0;
    for (let i = 0; i < N; i++) if (m.tab[i] > maxR) maxR = m.tab[i];
    const cx = m.x, cy = m.y, box = maxR + 3;
    if (m.base > 14 && cx * cx + cy * cy < 1) {
      splashR = Math.max(splashR, maxR * 0.92);
      (inkX0 = cx - box), (inkY0 = cy - box), (inkX1 = cx + box), (inkY1 = cy + box);
    }
    for (let i = 0; i < m.spikes.length; i++) {
      const aa = m.spikes[i].a + m.spin * u;
      m.spikes[i].ca = Math.cos(aa);
      m.spikes[i].sa = Math.sin(aa);
    }

    // the gouts first, so their roots are buried in the body and only the torn part of them shows
    for (const q of m.spikes) {
      const r0 = q.r0 * core, len = q.len * core;
      if (len < 2) continue;
      const hw0 = Math.max(2, q.w0 * (0.5 + 0.5 * scale)), hook = (q.hook || 0) * len;
      const tone = amb > 0.26 ? C[3] : C[2];
      const lx = LX * -q.sa + LY * q.ca;
      inkTongue(p, cx, cy, q.ca, q.sa, r0, len, hw0, hook, C[0], tone, lx > 0 ? C[5] : C[4], lx);
    }

    p.shade(cx - box, cy - box, cx + box, cy + box, (x, y, out) => {
      const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
      if (d2 > box * box) return;
      const ang = fastAngle(dy, dx), lim = m.tab[idx(ang)];
      const e = lim - Math.sqrt(d2);
      if (e <= 0) return;
      // the splash frays as it dies: noise eats it away from the rim in
      if (dying > 0.35) {
        const n = m.thin[idx(ang)] * 0.5 + 0.5;
        if (n < (dying - 0.35) * 1.7) return;
        for (let h = 0; h < m.holes.length; h++) {
          const ho = m.holes[h], hr = ho.r * core * smooth(0.45, 1, dying);
          if (hr > 1 && (dx - ho.x * maxR) ** 2 + (dy - ho.y * maxR) ** 2 < hr * hr) return;
        }
      }
      // the ink body, with the light catching the side of it that faces the light
      const lit = (dx * LX + dy * LY) / (Math.sqrt(d2) || 1);
      const rb = lit > amb * 2.6 ? lit : amb * 2.6;
      const thin = m.thin[idx(ang)];
      // The body: the light bleeds a little way into the ink from the rim, and deeper in it is solid.
      // The dither only touches the two boundaries, so the ink stays ink and not a dithered haze.
      const rr = 1 - e / lim, k = rr + (thin - 0.5) * 0.12 + (lit > 0.35 ? 0.06 : 0);
      if (k > 0.86) out.c = C[2];
      else if (k > 0.62) out.c = C[1];
      else out.c = C[0];
    });

    // The rim is stroked, segment by segment round the outline: a pixel drawn where the radius crosses a
    // threshold leaves the edge dashed wherever the edge runs shallow, and a dashed edge is not ink.
    let rx = cx + m.tab[0], ry = cy;
    for (let i = 1; i <= N; i++) {
      const j = i === N ? 0 : i, ex = cx + CA[j] * m.tab[j], ey = cy + SA[j] * m.tab[j];
      const lit = CA[j] * LX + SA[j] * LY;
      if (m.base < 12 && lit < 0.62) { (rx = ex), (ry = ey); continue; }
      p.line(rx, ry, ex, ey, lit > 0.24 ? C[6] : C[5]);
      // two pixels of light on the lit side: the edge of a liquid is not one pixel thick
      if (lit > 0.4) p.line(rx - CA[j] * 1.8, ry - SA[j] * 1.8, ex - CA[j] * 1.8, ey - SA[j] * 1.8, C[4]);
      (rx = ex), (ry = ey);
    }

    // the sheen: a broken line of light held a little way inside the lit edge, where thick ink turns over
    let hx = 0, hy = 0, hOn = false;
    for (let j = 0; j < N; j++) {
      const lit = CA[j] * LX + SA[j] * LY, rr = m.tab[j] - 2.4 - (m.thin[j] > 0.3 ? 1 : 0);
      if (lit < 0.5 || rr < 1.4) { hOn = false; continue; }
      const ex = cx + CA[j] * rr, ey = cy + SA[j] * rr;
      if (hOn) p.line(hx, hy, ex, ey, m.thin[j] > 0.32 ? 0 : lit > 0.72 ? C[4] : C[3]);
      (hx = ex), (hy = ey), (hOn = true);
    }

    // the beads of ink left hanging on the tips of the gouts
    for (const q of m.spikes) {
      const r0 = q.r0 * core, len = q.len * core;
      if (len < 2 || !q.bead) continue;
      const rr = r0 + len, bx = cx + q.ca * rr, by = cy + q.sa * rr, br = Math.max(0.8, q.bead * grow * (1 - recede * 0.4));
      drawBead(p, bx, by, br, C, 1 - dying);
    }
  }

  function drawDrop(p, d, C) {
    if (d.age < d.born) return;
    const left = 1 - clamp(d.age / d.life);
    const r = d.r * (0.35 + 0.65 * Math.min(1, left * 2.2));
    if (r < 0.5 || !left) return;
    const sp = Math.sqrt(d.vx * d.vx + d.vy * d.vy), ux = sp ? d.vx / sp : 0, uy = sp ? d.vy / sp : 0;
    // a fast droplet smears back into a tail of ink, thinning to nothing behind it
    if (sp > 110 && r > 1.2) {
      const L = Math.min(11, sp * 0.02) + r * 1.5, nx = -uy, ny = ux;
      for (let u = r * 0.4; u <= L; u += 0.9) {
        const t = (u - r * 0.4) / (L - r * 0.4), w = r * 0.8 * (1 - t * t);
        if (w < 0.4) break;
        p.line(d.x - ux * u + nx * w, d.y - uy * u + ny * w, d.x - ux * u - nx * w, d.y - uy * u - ny * w, C[1]);
      }
    }
    p.shade(d.x - r - 2, d.y - r - 2, d.x + r + 2, d.y + r + 2, (x, y, out) => {
      const dx = x - d.x, dy = y - d.y, dd = Math.sqrt(dx * dx + dy * dy);
      if (dd > r + 0.9) return;
      if (r > 2.8 && dd > r - 0.7) return (dx * LX + dy * LY) / r > 0.25 ? C[5] : C[3];
      const gx = dx + r * 0.3, gy = dy + r * 0.32;
      if (gx * gx + gy * gy < (r * 0.34) ** 2) return C[6];
      if (r > 2.2 && dx * dx + dy * dy > (r * 0.72) ** 2) return C[2];
      return C[0];
    });

  }
}
