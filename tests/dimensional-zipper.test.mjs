import test from "node:test";
import assert from "node:assert/strict";
import { createFrame, clearFrame, createFx } from "../src/core/index.js";
import * as zipper from "../src/fx/critters/dimensional-zipper.js";
import { effects } from "../src/fx/index.js";

function renderAt(seed = zipper.meta.options.seed, extraOpts = {}) {
  const [W, H] = zipper.meta.size;
  const [ox, oy] = zipper.meta.origin;
  const dt = 1 / zipper.meta.fps;
  const totalFrames = Math.round(zipper.meta.duration * zipper.meta.fps);
  const inst = createFx(zipper, { x: ox, y: oy, seed, ...extraOpts });
  const frame = createFrame(W, H);
  const snapshots = new Map();

  for (let i = 0; i <= totalFrames; i++) {
    clearFrame(frame);
    inst.draw(frame, "back");
    inst.draw(frame, "front");

    let colorPixels = 0;
    let lightPixels = 0;
    let brassGoldPixels = 0;
    let neonGreenPixels = 0;
    let purpleHandPixels = 0;
    let whiteCorePixels = 0;
    let spaceShardBluePixels = 0;
    let groundGoldDashPixels = 0;
    let minX = W, maxX = -1, minY = H, maxY = -1;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = frame.color[y * W + x];
        if ((c >>> 24) > 0) {
          colorPixels++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;

          const r = c & 0xff;
          const g = (c >>> 8) & 0xff;
          const b = (c >>> 16) & 0xff;

          if (r > 165 && g > 110 && b < 135) brassGoldPixels++;
          if (g > 155 && g > r + 45 && g > b + 35) neonGreenPixels++;
          if (r > 120 && b > 175 && g < 165) purpleHandPixels++;
          if (r > 240 && g > 240 && b > 240) whiteCorePixels++;
          if (b > 175 && g > 130 && b > r + 35) spaceShardBluePixels++;
          if (y >= oy - 4 && y <= oy + 5 && x >= 50 && x <= 195 && r > 165 && g > 110 && b < 140) {
            groundGoldDashPixels++;
          }
        }
        if ((frame.light[y * W + x] & 0xffffff) > 0) lightPixels++;
      }
    }

    snapshots.set(i, {
      t: i * dt,
      colorPixels,
      lightPixels,
      brassGoldPixels,
      neonGreenPixels,
      purpleHandPixels,
      whiteCorePixels,
      spaceShardBluePixels,
      groundGoldDashPixels,
      minX,
      maxX,
      minY,
      maxY,
      width: maxX >= minX ? maxX - minX + 1 : 0,
      height: maxY >= minY ? maxY - minY + 1 : 0,
      checksum: frame.color.reduce((acc, v, idx) => (acc + v * ((idx & 7) + 1)) | 0, 0),
    });
    inst.update(dt);
  }
  return snapshots;
}

test("critters/dimensional-zipper metadata, catalog registration, and clean one-shot lifecycle", () => {
  assert.equal(effects["critters/dimensional-zipper"], zipper);
  assert.equal(zipper.meta.name, "Dimensional zipper");
  assert.equal(zipper.meta.loop, false);
  assert.equal(zipper.meta.fps, 30);
  assert.equal(zipper.meta.bg, "ground");
  assert.ok(zipper.meta.duration > 0 && zipper.meta.duration <= 12);
  assert.ok(zipper.meta.desc.length < 180);

  const snaps = renderAt();
  const fLast = snaps.get(360);
  assert.equal(fLast.colorPixels, 0, "final frame at t=12.0s must dissolve cleanly with 0 color pixels");
  assert.equal(fLast.lightPixels, 0, "final frame at t=12.0s must dissolve cleanly with 0 light pixels");
});

test("critters/dimensional-zipper sustains all 5 distinct spatial-paradox stages", () => {
  const snaps = renderAt();

  // 1. Stage 1 Idle (0.00..2.35s): floating half-open brass zipper packed with neon-green void eyes
  const fIdleA = snaps.get(20);
  const fIdleB = snaps.get(52);
  assert.ok(fIdleA.brassGoldPixels > 180 && fIdleB.brassGoldPixels > 180, "idle shows shimmering brass zipper rails & teeth");
  assert.ok(fIdleA.neonGreenPixels > 110 && fIdleB.neonGreenPixels > 110, "idle void rift is packed with neon-green peeking eyes");
  assert.ok(fIdleA.maxX < 100, "idle hovers on the left side of the stage");

  // 2. Stage 2 Eco Quirk (2.35..5.20s): purple hand reaches out -> zips completely shut & pinches itself -> cracks narrow slit
  const fGrab = snaps.get(82);
  const fPinchA = snaps.get(106);
  const fPinchB = snaps.get(120);
  const fSlit = snaps.get(142);
  assert.ok(fGrab.purpleHandPixels > 35, "fluorescent purple void hand reaches down to grab pull-tab");
  assert.ok(fPinchA.neonGreenPixels <= 4, "when zipped completely shut during pinch shudder, interior green eyes are sealed");
  assert.ok(fPinchA.purpleHandPixels > 20 && fPinchB.purpleHandPixels > 20, "pinched purple hand shudders continuously for >1s");
  assert.ok(fSlit.neonGreenPixels > 25 && fSlit.width < fIdleA.width, "hurriedly cracks open a narrower slit to peek out");

  // 3. Stage 3 Move (5.20..7.45s): sinusoidal horizontal wave-swimming + persistent golden dashed floor afterimage
  const fMoveMid = snaps.get(184);
  const fMoveLate = snaps.get(210);
  assert.ok(fMoveLate.maxX > fIdleA.maxX + 85, "wave-swimming zipper advances rightward across the arena");
  assert.ok(fMoveMid.groundGoldDashPixels > 35 && fMoveLate.groundGoldDashPixels > 65, "leaves glowing golden dashed stitch trail on the ground");

  // 4. Stage 4 Attack (7.45..10.05s): colossal abyssal maw + 360-deg brass fangs + cold-gleam lines + space-shatter shards
  const fMaw = snaps.get(240);
  const fChomp1 = snaps.get(246);
  const fChomp3 = snaps.get(270);
  assert.ok(fMaw.width > 95 && fMaw.neonGreenPixels > 140, "rips open into a colossal abyssal maw filled with predator eyes");
  assert.ok(fChomp1.whiteCorePixels > 120 && fChomp3.whiteCorePixels > 120, "sustained chomp volleys unleash blazing cold-gleam slash arcs");
  assert.ok(fChomp1.spaceShardBluePixels > 45 && fChomp3.spaceShardBluePixels > 45, "cleaved space shatters into faceted dimensional shards");

  // 5. Stage 5 KO (10.05..12.00s): jammed teeth pop & bounce -> cloth suture -> snaps into horizontal white line & vanishes
  const fTeethPop = snaps.get(326);
  const fWhiteLine = snaps.get(344);
  assert.ok(fTeethPop.width > 90 && fTeethPop.brassGoldPixels > 120, "popped golden zipper teeth scatter & bounce wide across the floor");
  assert.ok(fWhiteLine.whiteCorePixels > 40 && fWhiteLine.neonGreenPixels === 0, "collapses cleanly into a razor-sharp horizontal white paradox line");
});

test("critters/dimensional-zipper is deterministic, seed-responsive, and supports 4-color palette overrides", () => {
  const a = renderAt(31);
  const b = renderAt(31);
  const c = renderAt(11);
  for (const fi of [0, 24, 82, 108, 184, 246, 326, 344, 360]) {
    assert.equal(a.get(fi).checksum, b.get(fi).checksum, `frame ${fi} must be deterministic`);
  }
  assert.notEqual(a.get(246).checksum, c.get(246).checksum, "different seeds vary space-shatter & spark patterns");

  const custom = renderAt(31, { palette: ["#160b29", "#4a1f8a", "#9c5cff", "#f0dcff"] });
  assert.ok(custom.get(24).colorPixels > 500, "4-color custom palette renders cleanly without step-index errors");
  assert.equal(custom.get(360).colorPixels, 0);
});
