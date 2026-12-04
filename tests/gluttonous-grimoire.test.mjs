import test from "node:test";
import assert from "node:assert/strict";
import { createFrame, clearFrame, painterFor, resolveOptions } from "../src/core/index.js";
import { effects } from "../src/fx/index.js";
import * as grimoire from "../src/fx/critters/gluttonous-grimoire.js";

function renderAt(fx, t, customOpts = {}) {
  const [w, h] = fx.meta.size;
  const [ox, oy] = fx.meta.origin;
  const opts = resolveOptions(fx.meta, customOpts);
  const inst = fx.create(opts);
  const steps = Math.round(t * 120);
  for (let i = 0; i < steps; i++) inst.update(1 / 120);
  const frame = createFrame(w, h);
  const p = painterFor(clearFrame(frame));
  p.place(ox, oy);
  inst.drawBack?.(p, t, opts);
  inst.draw(p, t, opts);
  return frame;
}

function regionStats(frame, x0, y0, x1, y1) {
  const { w, h, color, light } = frame;
  let colorCount = 0;
  let lightCount = 0;
  const cx0 = Math.max(0, Math.floor(x0));
  const cy0 = Math.max(0, Math.floor(y0));
  const cx1 = Math.min(w - 1, Math.floor(x1));
  const cy1 = Math.min(h - 1, Math.floor(y1));
  for (let y = cy0; y <= cy1; y++) {
    for (let x = cx0; x <= cx1; x++) {
      const idx = y * w + x;
      if ((color[idx] >>> 24) > 0) colorCount++;
      if ((light[idx] >>> 24) > 0) lightCount++;
    }
  }
  return { colorCount, lightCount };
}

test("critters/gluttonous-grimoire is registered with a complete one-shot effect contract", () => {
  assert.ok(effects["critters/gluttonous-grimoire"], "effect should be registered in src/fx/index.js");
  assert.equal(grimoire.meta.name, "Gluttonous grimoire");
  assert.equal(grimoire.meta.category, "critters");
  assert.equal(grimoire.meta.bg, "ground");
  assert.equal(grimoire.meta.duration, 12.0);
  assert.equal(grimoire.meta.fps, 30);
  assert.equal(grimoire.meta.loop, false);
  assert.deepEqual(grimoire.meta.size, [384, 208]);
  assert.deepEqual(grimoire.meta.origin, [150, 172]);
  assert.ok(grimoire.meta.desc.length > 40 && grimoire.meta.desc.length < 180, "desc should be a short single line");
  for (const tag of ["critter", "monster", "book", "grimoire", "glyph", "ink", "one-shot"]) {
    assert.ok(grimoire.meta.tags.includes(tag), `expected tag: ${tag}`);
  }
  for (const ramp of ["palette", "paper", "gold", "ink", "stone"]) {
    assert.equal(grimoire.meta.options[ramp].length, ramp === "palette" || ramp === "paper" || ramp === "gold" ? 7 : 6);
  }
});

test("all six states have readable silhouettes, detail and light", () => {
  // 1. Idle at 0.70 s: hovering book, gilt spine-eye lit, page stack and ribbon.
  const idle = regionStats(renderAt(grimoire, 0.7), 60, 80, 220, 180);
  assert.ok(idle.colorCount > 2500, `idle book should read (${idle.colorCount} pixels)`);
  assert.ok(idle.lightCount > 200, `golden eye and glints should glow (${idle.lightCount} light pixels)`);

  // 2. Quirk: tracking the string at 1.9 s, the swallow at 2.24 s, the landed glyphs at 3.3 s, the peek at 4.05 s.
  const tracking = renderAt(grimoire, 1.9);
  assert.ok(regionStats(tracking, 240, 60, 340, 160).lightCount > 60, "the drifting glyph string should be lit");
  const swallow = regionStats(renderAt(grimoire, 2.24), 60, 60, 300, 180);
  assert.ok(swallow.colorCount > 4000, `the gaping maw should be a big shape (${swallow.colorCount} pixels)`);
  assert.ok(swallow.lightCount > 1200, `the open maw should radiate light (${swallow.lightCount} light pixels)`);
  const landed = regionStats(renderAt(grimoire, 3.3), 60, 60, 300, 180);
  assert.ok(landed.colorCount > 3500, `the landed 大王 sentence should fill the floor lane (${landed.colorCount} pixels)`);
  assert.ok(regionStats(renderAt(grimoire, 4.05), 60, 60, 260, 180).colorCount > 3000, "the peek should show the book");

  // 3. Move at 4.9 s and 5.6 s: page-wings spread, body arc, letter afterimages.
  const flying = regionStats(renderAt(grimoire, 4.9), 60, 20, 300, 180);
  assert.ok(flying.colorCount > 5000, `flight should fill the lane with wings and body (${flying.colorCount} pixels)`);
  assert.ok(flying.lightCount > 1200, `wing fan and trail should carry light (${flying.lightCount} light pixels)`);
  const late = regionStats(renderAt(grimoire, 5.6), 60, 20, 320, 180);
  assert.ok(late.colorCount > 4500, `the flight should stay a big shape through the move (${late.colorCount} pixels)`);
  assert.ok(regionStats(renderAt(grimoire, 5.6), 60, 150, 340, 200).colorCount > 40, "the move should shed a trail near the floor");

  // 4. Attack: the body-maw bite at 6.6 s, then the bitten slate at 8.0 s.
  const bite = regionStats(renderAt(grimoire, 6.6), 100, 40, 340, 180);
  assert.ok(bite.colorCount > 4000, `the bite should be a wide silhouette (${bite.colorCount} pixels)`);
  assert.ok(bite.lightCount > 2000, `the bite should flash light (${bite.lightCount} light pixels)`);
  const slate = regionStats(renderAt(grimoire, 8.0), 150, 60, 383, 180);
  assert.ok(slate.colorCount > 3000, `the clamped slate and imprints should read (${slate.colorCount} pixels)`);

  // 5. Skill: writing 滑倒 at 8.9 s, the spreading pool at 9.6 s, the 坠落 boulder at 10.15 s.
  const writing = regionStats(renderAt(grimoire, 8.9), 60, 60, 300, 180);
  assert.ok(writing.lightCount > 1500, `the glowing ink should be bright (${writing.lightCount} light pixels)`);
  const pool = regionStats(renderAt(grimoire, 9.6), 60, 140, 300, 200);
  assert.ok(pool.colorCount > 800, `the ink pool should spread across the floor (${pool.colorCount} pixels)`);
  const boulder = regionStats(renderAt(grimoire, 10.15), 60, 60, 300, 200);
  assert.ok(boulder.colorCount > 4000, `the character boulder should dominate the frame (${boulder.colorCount} pixels)`);

  // 6. KO: the peel and gust at 11.3 s, then nothing left at the end of the one-shot.
  const collapse = regionStats(renderAt(grimoire, 11.3), 60, 100, 340, 200);
  assert.ok(collapse.colorCount > 900, `the collapsing book and ash heap should read (${collapse.colorCount} pixels)`);
  const last = renderAt(grimoire, 12.0);
  const end = regionStats(last, 0, 0, 383, 207);
  assert.equal(end.colorCount, 0, "a one-shot should end on an empty frame");
  assert.equal(end.lightCount, 0, "a one-shot should end without residue glow");
});

test("critters/gluttonous-grimoire is deterministic and honors palette and seed overrides", () => {
  const options = {
    seed: 23,
    palette: ["#100811", "#301521", "#5b2233", "#8a3a3a", "#b9654a", "#e09065", "#ffc79b"],
    paper: ["#171310", "#403528", "#7d6a4c", "#b9a173", "#dcc794", "#f2e5bd", "#fffceb"],
    gold: ["#2a1a06", "#6e460a", "#a87410", "#d8a422", "#f4cf50", "#fff0a2", "#fffbe0"],
    ink: ["#040308", "#0a0810", "#130f1a", "#1e1728", "#2e2340", "#4a3660"],
    stone: ["#0e0e12", "#1e1e26", "#34343f", "#52525f", "#727282", "#9c9cab"],
  };
  for (const t of [0.7, 2.24, 4.9, 6.6, 8.9, 9.6, 10.15, 11.3]) {
    const a = renderAt(grimoire, t, options);
    const b = renderAt(grimoire, t, options);
    assert.deepEqual(a.color, b.color, `color should be deterministic at t=${t}`);
    assert.deepEqual(a.light, b.light, `light should be deterministic at t=${t}`);
  }
  const seedA = renderAt(grimoire, 3.3, { seed: 3 });
  const seedB = renderAt(grimoire, 3.3, { seed: 3 });
  const seedC = renderAt(grimoire, 3.3, { seed: 41 });
  assert.deepEqual(seedA.color, seedB.color, "the same seed should reproduce exactly");
  assert.notDeepEqual(seedA.color, seedC.color, "a different seed should vary the scatter");
});
