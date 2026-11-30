import test from "node:test";
import assert from "node:assert/strict";
import { createFrame, clearFrame, createFx } from "../src/core/index.js";
import * as needle from "../src/fx/critters/void-embroidery-needle.js";
import { effects } from "../src/fx/index.js";

function renderTimeline(seed = needle.meta.options.seed) {
  const [W, H] = needle.meta.size;
  const [ox, oy] = needle.meta.origin;
  const dt = 1 / needle.meta.fps;
  const totalFrames = Math.round(needle.meta.duration * needle.meta.fps);
  const inst = createFx(needle, { x: ox, y: oy, seed });
  const frame = createFrame(W, H);
  const snaps = new Map();

  for (let i = 0; i <= totalFrames; i++) {
    clearFrame(frame);
    inst.draw(frame, "back");
    inst.draw(frame, "front");

    let colorPixels = 0;
    let lightPixels = 0;
    let silverPixels = 0;
    let crimsonPixels = 0;
    let floorSeamPixels = 0;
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
          if (r >= g + 35 && r >= b + 20) crimsonPixels++;
          else if (b >= r + 15 && b >= g) silverPixels++;
          if (y >= oy - 3 && y <= oy + 3 && r >= g + 25) floorSeamPixels++;
        }
        if ((frame.light[idx] >>> 24) > 0) lightPixels++;
      }
    }

    snaps.set(i, {
      colorPixels,
      lightPixels,
      silverPixels,
      crimsonPixels,
      floorSeamPixels,
      minX, maxX, minY, maxY,
      raw: Uint32Array.from(frame.color),
    });

    if (i < totalFrames) inst.update(dt);
  }
  return snaps;
}

test("critters/void-embroidery-needle is registered in catalog with expected metadata", () => {
  assert.ok("critters/void-embroidery-needle" in effects);
  assert.deepEqual(needle.meta.size, [320, 184]);
  assert.deepEqual(needle.meta.origin, [148, 140]);
  assert.equal(needle.meta.duration, 12.0);
  assert.equal(needle.meta.loop, false);
  assert.equal(needle.meta.fps, 30);
  assert.equal(needle.meta.bg, "ground");
});

test("critters/void-embroidery-needle sustains all 5 stages within bounds and fades out cleanly", () => {
  const [W, H] = needle.meta.size;
  const snaps = renderTimeline();
  const at = (sec) => snaps.get(Math.round(sec * needle.meta.fps));

  for (const [idx, s] of snaps) {
    if (s.colorPixels > 0) {
      assert.ok(s.minX >= 0 && s.maxX < W, `Frame ${idx} x within [0, ${W}) (got ${s.minX}..${s.maxX})`);
      assert.ok(s.minY >= 0 && s.maxY < H, `Frame ${idx} y within [0, ${H}) (got ${s.minY}..${s.maxY})`);
    }
  }

  // Stage 1 Idle (0.00..2.20s): mithril shaft + crimson eye + floating crimson thread
  for (const s of [0.0, 0.8, 1.8]) {
    const f = at(s);
    assert.ok(f.silverPixels > 30, `Idle silver needle rendered at t=${s}`);
    assert.ok(f.crimsonPixels > 30, `Idle crimson thread & eye rendered at t=${s}`);
  }

  // Stage 2 Eco Quirk (1.70..5.05s): fluid eye scratch + bowknot tie both distinct and populated
  assert.ok(at(2.7).silverPixels > 30 && at(2.7).crimsonPixels > 25, "Eco Quirk eye scratch active");
  assert.ok(at(4.35).crimsonPixels > 60, "Eco Quirk bowknot active");

  // Stage 3 Move (5.05..7.55s): earth sewing leaves bright glowing X seams on ground y=0
  assert.ok(at(6.5).floorSeamPixels > 25, "Move leaves glowing crimson X seams on ground");

  // Stage 4 Attack (7.55..10.15s): 3D geometric cutting web and massive blood-crimson detonation
  assert.ok(at(8.6).crimsonPixels > 800, "Attack 3D web spans rich crimson threads");
  assert.ok(at(9.05).crimsonPixels > 900 && at(9.05).lightPixels > 3000, "Attack detonation releases massive crimson energy blast");

  // Stage 5 KO (10.15..12.00s): thread scatters into crimson fluff motes before clearing cleanly at t = 12.0s
  assert.ok(at(10.85).crimsonPixels > 200, "KO scatters crimson fluff motes");
  const last = snaps.get(Math.round(needle.meta.duration * needle.meta.fps));
  assert.equal(last.colorPixels, 0, "Final frame has zero color pixels");
  assert.equal(last.lightPixels, 0, "Final frame has zero light pixels");
});

test("critters/void-embroidery-needle is deterministic per seed", () => {
  const a = renderTimeline(53);
  const b = renderTimeline(53);
  for (const f of [0, 81, 195, 255, 268, 324, 360]) {
    assert.deepEqual(a.get(f).raw, b.get(f).raw, `Frame ${f} deterministic`);
  }
});
