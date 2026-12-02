import test from "node:test";
import assert from "node:assert/strict";
import { createFrame, clearFrame, createFx } from "../src/core/index.js";
import * as penguinFx from "../src/fx/critters/shaved-ice-penguin.js";
import { effects } from "../src/fx/index.js";

function stepAllFrames(seed = penguinFx.meta.options.seed) {
  const [W, H] = penguinFx.meta.size;
  const [ox, oy] = penguinFx.meta.origin;
  const dt = 1 / penguinFx.meta.fps;
  const totalFrames = Math.round(penguinFx.meta.duration * penguinFx.meta.fps);
  const inst = createFx(penguinFx, { x: ox, y: oy, seed });
  const frame = createFrame(W, H);
  const stats = [];
  const snapshots = {};

  for (let f = 0; f <= totalFrames; f++) {
    clearFrame(frame);
    inst.draw(frame, "back");
    inst.draw(frame, "front");

    let colorPixels = 0;
    let lightPixels = 0;
    let highCherryPixels = 0;
    let breathPixels = 0;
    let wakePixels = 0;
    let vortexPixels = 0;
    let targetStormPixels = 0;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = frame.color[y * W + x];
        if ((c >>> 24) > 0) {
          colorPixels++;
          if (x >= ox - 72 && x <= ox - 45 && y >= oy - 104 && y <= oy - 58) highCherryPixels++;
          if (x >= ox - 54 && x <= ox - 18 && y >= oy - 34 && y <= oy - 4) breathPixels++;
          if (x >= ox - 68 && x <= ox - 10 && y >= oy - 12 && y <= oy + 5) wakePixels++;
          if (x >= ox - 18 && x <= ox + 42 && y >= oy - 82 && y <= oy - 20) vortexPixels++;
          if (x >= ox + 95 && x < W && y >= oy - 68 && y <= oy + 12) targetStormPixels++;
        }
        if ((frame.light[y * W + x] & 0xffffff) > 0) lightPixels++;
      }
    }

    stats.push({
      colorPixels,
      lightPixels,
      highCherryPixels,
      breathPixels,
      wakePixels,
      vortexPixels,
      targetStormPixels,
    });

    if ([24, 114, 144, 192, 238, 268, 326, 360].includes(f)) {
      snapshots[f] = new Uint32Array(frame.color);
    }

    if (f < totalFrames) inst.update(dt);
  }

  return { stats, snapshots };
}

test("critters/shaved-ice-penguin is registered in catalog with valid ground-critter metadata", () => {
  assert.equal(effects["critters/shaved-ice-penguin"], penguinFx);
  assert.equal(penguinFx.meta.bg, "ground");
  assert.equal(penguinFx.meta.loop, false);
  assert.equal(penguinFx.meta.duration, 12.0);
  assert.equal(penguinFx.meta.fps, 30);
  assert.deepEqual(penguinFx.meta.size, [388, 196]);
  assert.deepEqual(penguinFx.meta.origin, [116, 150]);
  assert.ok(penguinFx.meta.desc.length < 180);
});

test("critters/shaved-ice-penguin renders deterministically across identical seeds", () => {
  const runA = stepAllFrames(707);
  const runB = stepAllFrames(707);
  for (const f of [24, 114, 144, 192, 238, 268, 326, 360]) {
    assert.deepEqual(runA.snapshots[f], runB.snapshots[f], `frame ${f} mismatch`);
  }
});

test("critters/shaved-ice-penguin sustains all 5 stages and clears cleanly at 12.0s", () => {
  const { stats } = stepAllFrames();

  // Stage 1 Idle (frames 0..70): sustained chubby penguin + glowing magic ice-cup + cold mist & snowflakes
  assert.ok(stats[15].colorPixels > 300 && stats[55].colorPixels > 300, "Idle sustained across multiple cycles");
  assert.ok(stats[15].lightPixels > 100, "Idle magic ice-cup glow active");

  // Stage 2 Eco Quirk (frames 71..155): sky-high cherry spike (~frame 114) & ice-chip white breath (~frame 144)
  assert.ok(stats[114].highCherryPixels > 20, "High-spiked frozen red cherry visible overhead");
  assert.ok(stats[144].breathPixels > 80, "Billowing white breath cloud with ice chips visible");

  // Stage 3 Move (frames 156..226): sustained high-speed curling & twin crystalline curling wake (~frame 192)
  assert.ok(stats[192].wakePixels > 150, "Twin crystalline curling ice-wave wake active");

  // Stage 4 Attack (frames 227..303): blinding frost blender tornado (~frame 238) -> shotgun-blizzard & ice pillars (~frame 268)
  assert.ok(stats[238].vortexPixels > 400, "Blinding ice-blue blender frost tornado active");
  assert.ok(stats[268].targetStormPixels > 600 && stats[288].targetStormPixels > 600, "Sustained ice-pillar hit eruptions active");

  // Stage 5 KO (frames 304..360): shattered cup + frozen statue (~frame 326), snow-mist (~frame 348), clean end (frame 360)
  assert.ok(stats[326].colorPixels > 300, "Shattered ice-cup blocks & frozen penguin statue active");
  assert.ok(stats[348].colorPixels > 60, "Snow-mist dissolution active");
  assert.equal(stats[360].colorPixels, 0, "Final frame at 12.0s clears cleanly to 0 color pixels");
  assert.equal(stats[360].lightPixels, 0, "Final frame at 12.0s clears cleanly to 0 light pixels");
});
