import test from "node:test";
import assert from "node:assert/strict";
import { createFrame, clearFrame, createFx } from "../src/core/index.js";
import * as seal from "../src/fx/critters/royal-wax-seal.js";
import { effects } from "../src/fx/index.js";

function renderTimeline(seed = seal.meta.options.seed) {
  const [W, H] = seal.meta.size;
  const [ox, oy] = seal.meta.origin;
  const dt = 1 / seal.meta.fps;
  const totalFrames = Math.round(seal.meta.duration * seal.meta.fps);
  const inst = createFx(seal, { x: ox, y: oy, seed });
  const frame = createFrame(W, H);
  const snaps = new Map();

  for (let i = 0; i <= totalFrames; i++) {
    clearFrame(frame);
    inst.draw(frame, "back");
    inst.draw(frame, "front");

    let colorPixels = 0;
    let lightPixels = 0;
    let hotWaxPixels = 0;
    let coolStonePixels = 0;
    let minX = W, maxX = -1, minY = H, maxY = -1;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const idx = y * W + x;
        const c = frame.color[idx];
        const a = (c >>> 24) & 0xff;
        if (a > 0) {
          colorPixels++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          const r = c & 0xff;
          const g = (c >>> 8) & 0xff;
          const b = (c >>> 16) & 0xff;
          if (r >= b + 45 && r > 120) hotWaxPixels++;
          else if (Math.abs(r - b) < 25 && Math.abs(g - b) < 25 && r >= 25 && r <= 185) coolStonePixels++;
        }
        if ((frame.light[idx] >>> 24) > 0) lightPixels++;
      }
    }

    snaps.set(i, {
      colorPixels,
      lightPixels,
      hotWaxPixels,
      coolStonePixels,
      minX, maxX, minY, maxY,
      raw: Uint32Array.from(frame.color),
    });

    if (i < totalFrames) inst.update(dt);
  }
  return snaps;
}

test("critters/royal-wax-seal is registered in catalog with expected metadata", () => {
  assert.ok("critters/royal-wax-seal" in effects);
  assert.deepEqual(seal.meta.size, [336, 196]);
  assert.deepEqual(seal.meta.origin, [152, 150]);
  assert.equal(seal.meta.duration, 12.0);
  assert.equal(seal.meta.loop, false);
  assert.equal(seal.meta.fps, 30);
  assert.equal(seal.meta.bg, "ground");
});

test("critters/royal-wax-seal renders all 5 sustained stages within bounds and fades cleanly", () => {
  const [W, H] = seal.meta.size;
  const snaps = renderTimeline();
  const at = (sec) => snaps.get(Math.round(sec * seal.meta.fps));

  for (const [idx, s] of snaps) {
    if (s.colorPixels > 0) {
      assert.ok(s.minX >= 0 && s.maxX < W, `Frame ${idx} x within [0, ${W}) (got ${s.minX}..${s.maxX})`);
      assert.ok(s.minY >= 0 && s.maxY < H, `Frame ${idx} y within [0, ${H}) (got ${s.minY}..${s.maxY})`);
    }
  }

  // Stage 1 Idle (0.00..2.15s): molten crimson-gold wax & carved black-gold handle active
  const idlePx = at(1.0);
  assert.ok(idlePx.hotWaxPixels > 350, "Idle shows molten crimson-gold wax body");

  // Stage 2 Eco Quirk (2.15..5.20s): crooked floor mark + disdain glare + stretchy wax tongue
  assert.ok(at(4.0).hotWaxPixels > 380, "Eco Quirk tongue reach & crooked stamp rendered");

  // Stage 3 Move (5.20..7.80s): golden crown floor stamps & pulled wax strands
  assert.ok(at(6.6).hotWaxPixels > 450, "Move stamp & gooey pull rendered");

  // Stage 4 Attack (7.80..10.35s): 10x boiled wax mass + meteor slam + crystal wax spikes
  assert.ok(at(8.5).hotWaxPixels > idlePx.hotWaxPixels * 2.1, "Attack boils & swells wax dramatically before leap");
  const slam = at(9.1);
  assert.ok(slam.hotWaxPixels > 1200 && slam.lightPixels > 4500, "Attack meteor slam unleashes massive shockwaves & 360° wax splashes");
  assert.ok(at(9.8).hotWaxPixels > 900, "Attack solidified crystalline wax spike ring persists");

  // Stage 5 KO (10.35..12.00s): wax cools to dull gray stone lump, shatters, and clears completely at t=12.0s
  assert.ok(at(10.7).coolStonePixels > 250, "KO cools molten wax into matte brittle stone lump");
  const last = snaps.get(Math.round(seal.meta.duration * seal.meta.fps));
  assert.equal(last.colorPixels, 0, "Final frame has zero color pixels");
  assert.equal(last.lightPixels, 0, "Final frame has zero light pixels");
});

test("critters/royal-wax-seal renders deterministically for same seed", () => {
  const a = renderTimeline(29);
  const b = renderTimeline(29);
  for (const f of [0, 75, 120, 198, 273, 326, 360]) {
    assert.deepEqual(a.get(f).raw, b.get(f).raw, `Frame ${f} matches across runs`);
  }
});
