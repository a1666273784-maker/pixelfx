import test from "node:test";
import assert from "node:assert/strict";
import { createFrame, clearFrame, createFx } from "../src/core/index.js";
import * as spirit from "../src/fx/critters/sundial-gear-spirit.js";
import { effects } from "../src/fx/index.js";

function renderAt(seed = spirit.meta.options.seed) {
  const [W, H] = spirit.meta.size;
  const [ox, oy] = spirit.meta.origin;
  const dt = 1 / spirit.meta.fps;
  const totalFrames = Math.round(spirit.meta.duration * spirit.meta.fps);
  const inst = createFx(spirit, { x: ox, y: oy, seed });
  const frame = createFrame(W, H);
  const snapshots = new Map();

  for (let i = 0; i <= totalFrames; i++) {
    clearFrame(frame);
    inst.draw(frame, "back");
    inst.draw(frame, "front");

    let colorPixels = 0;
    let lightPixels = 0;
    let goldPixels = 0;
    let violetBluePixels = 0;
    let hitZoneColor = 0;
    let floorStampPixels = 0;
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
          if (r > b + 30 && g >= b) goldPixels++;
          if (b > g + 10) violetBluePixels++;
          if (x >= 145) hitZoneColor++;
          if (y >= oy - 3 && y <= oy + 5) floorStampPixels++;
        }
        if ((frame.light[y * W + x] & 0xffffff) > 0) lightPixels++;
      }
    }

    snapshots.set(i, {
      t: i * dt,
      colorPixels,
      lightPixels,
      goldPixels,
      violetBluePixels,
      hitZoneColor,
      floorStampPixels,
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

test("critters/sundial-gear-spirit metadata, catalog registration, and clean one-shot lifecycle", () => {
  assert.equal(effects["critters/sundial-gear-spirit"], spirit);
  assert.equal(spirit.meta.loop, false);
  assert.equal(spirit.meta.fps, 30);
  assert.ok(spirit.meta.duration > 0 && spirit.meta.duration <= 12);
  assert.ok(spirit.meta.desc.length < 180);

  const snaps = renderAt();
  const fLast = snaps.get(360);
  assert.equal(fLast.colorPixels, 0, "final frame must dissolve cleanly with 0 color pixels");
  assert.equal(fLast.lightPixels, 0, "final frame must dissolve cleanly with 0 light pixels");
});

test("critters/sundial-gear-spirit renders all 5 distinct sustained stages smoothly", () => {
  const snaps = renderAt();

  // 1. Idle (t = 0.80s, frame 24): 3 nested gold armillary rings + swirling cosmic nebula + falling stardust
  const fIdle = snaps.get(24);
  assert.ok(fIdle.colorPixels > 900);
  assert.ok(fIdle.goldPixels > 450 && fIdle.violetBluePixels > 250, "idle shows nested gold rings and cosmic nebula");
  assert.ok(fIdle.maxX < 105, "idle spirit floats at left station");

  // 2. Eco Quirk: Reverse w/ golden ghost trails (t = 3.20s, frame 96) + 1s stationary pause (t = 4.67s, frame 140 vs t = 4.97s, frame 149)
  const fQuirkRev = snaps.get(96);
  const fPause1 = snaps.get(140);
  const fPause2 = snaps.get(149);
  assert.ok(fQuirkRev.goldPixels > fIdle.goldPixels + 250, "counter-clockwise afterimages enrich golden rings");
  assert.ok(Math.abs(fPause1.goldPixels - fPause2.goldPixels) < 40, "1-second pause holds rings cleanly motionless");

  // 3. Move (t = 6.80s, frame 204): upright golden chariot wheel rolling forward stamping Roman floor medallions
  const fMove = snaps.get(204);
  assert.ok(fMove.maxX > fIdle.maxX + 35, "merged golden wheel rolls forward across arena");
  assert.ok(fMove.floorStampPixels > fIdle.floorStampPixels + 40, "stamped glowing Roman medallions persist along floor wake");

  // 4. Attack & Starburst Hit (t = 8.20s frame 246 starburst shockwave + rays, t = 8.50s frame 255 crystal shards at +68)
  const fBurst = snaps.get(246);
  const fShards = snaps.get(255);
  assert.ok(fBurst.lightPixels > fIdle.lightPixels * 2, "blinding sun detonation and sunburst shockwave surge light energy");
  assert.ok(fBurst.hitZoneColor > 600, "golden starburst rays & focused beam blast into hit target");
  assert.ok(fShards.hitZoneColor > 400 && fShards.violetBluePixels > 200, "cosmic star-shards scatter brightly at +68");

  // 5. KO: Ring fracture (t = 10.60s frame 318) -> pinpoint -> glass shatter (t = 11.27s frame 338)
  const fKoRings = snaps.get(318);
  const fKoPinpoint = snaps.get(330);
  const fKoShatter = snaps.get(338);
  assert.ok(fKoRings.width > 45, "fractured golden ring pieces scatter across floor");
  assert.ok(fKoPinpoint.colorPixels < fKoRings.colorPixels, "central nebula collapses tightly inward to a pinpoint star");
  assert.ok(fKoShatter.lightPixels > fKoPinpoint.lightPixels * 0.7 && fKoShatter.violetBluePixels > 100, "nebula shatters like glass into glowing cosmic shards");
});

test("critters/sundial-gear-spirit output is deterministic for a fixed seed", () => {
  const a = renderAt(37);
  const b = renderAt(37);
  for (const frameIdx of [0, 24, 96, 140, 204, 246, 318, 338, 360]) {
    assert.equal(a.get(frameIdx).checksum, b.get(frameIdx).checksum);
  }
});
