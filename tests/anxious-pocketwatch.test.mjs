import test from "node:test";
import assert from "node:assert/strict";
import { createFrame, clearFrame, createFx } from "../src/core/index.js";
import * as watch from "../src/fx/critters/anxious-pocketwatch.js";
import { effects } from "../src/fx/index.js";

function renderAt(seed = watch.meta.options.seed) {
  const [W, H] = watch.meta.size;
  const [ox, oy] = watch.meta.origin;
  const dt = 1 / watch.meta.fps;
  const totalFrames = Math.round(watch.meta.duration * watch.meta.fps);
  const inst = createFx(watch, { x: ox, y: oy, seed });
  const frame = createFrame(W, H);
  const snapshots = new Map();

  for (let i = 0; i <= totalFrames; i++) {
    clearFrame(frame);
    inst.draw(frame, "back");
    inst.draw(frame, "front");

    let colorPixels = 0;
    let lightPixels = 0;
    let bluePixels = 0;
    let goldPixels = 0;
    let hitZoneColor = 0;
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
          if (b > r + 24) bluePixels++;
          if (r > b + 30 && g > b + 15) goldPixels++;
          // X_HIT = +66 -> canvas x = 120 + 66 = 186
          if (x >= 145) hitZoneColor++;
        }
        if ((frame.light[y * W + x] & 0xffffff) > 0) lightPixels++;
      }
    }

    snapshots.set(i, {
      t: i * dt,
      colorPixels,
      lightPixels,
      bluePixels,
      goldPixels,
      hitZoneColor,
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

test("critters/anxious-pocketwatch metadata, catalog registration, and clean one-shot lifecycle", () => {
  assert.equal(effects["critters/anxious-pocketwatch"], watch);
  assert.equal(watch.meta.loop, false);
  assert.equal(watch.meta.fps, 30);
  assert.ok(watch.meta.duration > 0 && watch.meta.duration <= 12);
  assert.ok(watch.meta.desc.length < 180);

  const snaps = renderAt();
  const fLast = snaps.get(360);
  assert.equal(fLast.colorPixels, 0, "final frame must dissolve cleanly with 0 color pixels");
  assert.equal(fLast.lightPixels, 0, "final frame must dissolve cleanly with 0 light pixels");
});

test("critters/anxious-pocketwatch renders all 5 distinct sustained stages smoothly", () => {
  const snaps = renderAt();

  // 1. Idle (t = 0.80s, frame 24): brass-geared blue-dial watch ticking + emitting time ripples
  const fIdle = snaps.get(24);
  assert.ok(fIdle.colorPixels > 700);
  assert.ok(fIdle.bluePixels > 250 && fIdle.goldPixels > 200, "idle shows eerie-blue dial and brass gear ring");
  assert.ok(fIdle.maxX < 100, "idle pocketwatch hovers cleanly at left spot");

  // 2. Eco Quirk (t = 3.20s, frame 96): alarm bells popped out & panic white steam puffing
  const fQuirk = snaps.get(96);
  assert.ok(fQuirk.lightPixels > fIdle.lightPixels, "panic quirk raises light output via alarm sparks & dial glow");

  // 3. Move (t = 6.60s, frame 198): unicycle rolling right leaving sparkling gold gear trail
  const fMove = snaps.get(198);
  assert.ok(fMove.maxX > fIdle.maxX + 20, "pocketwatch rolls forward across ground");
  assert.ok(fMove.goldPixels > fIdle.goldPixels + 60, "spinning golden gear afterimages enrich gold coverage");

  // 4. Attack & Stasis Freeze (t = 7.83s frame 235 launching + t = 8.67s frame 260 frozen at +66)
  const fFire = snaps.get(235);
  const fStasis = snaps.get(260);
  const fStasisLate = snaps.get(275);
  assert.ok(fFire.hitZoneColor > 100, "piercing golden clock hands & time-stop wave cross toward hit target");
  assert.ok(fStasis.hitZoneColor > 700, "stasis sphere & shattered gears suspend richly over +66");
  assert.ok(Math.abs(fStasis.hitZoneColor - fStasisLate.hitZoneColor) < 250, "frozen debris stays suspended during time freeze");

  // 5. KO Mainspring Snap, Gear Shower & Blue Shatter (t = 10.67s frame 320 & t = 11.20s frame 336)
  const f0 = snaps.get(0);
  const fKoBurst = snaps.get(320);
  const fKoSettle = snaps.get(336);
  assert.ok(fKoBurst.width > f0.width + 25 && fKoSettle.width > f0.width + 50, "sprung springs & flying brass gears erupt wide");
  assert.ok(fKoSettle.bluePixels < fIdle.bluePixels, "shattered dial glass dissipates into blue light");
});

test("critters/anxious-pocketwatch output is deterministic for a fixed seed", () => {
  const a = renderAt(29);
  const b = renderAt(29);
  for (const frameIdx of [0, 24, 96, 198, 235, 260, 320, 360]) {
    assert.equal(a.get(frameIdx).checksum, b.get(frameIdx).checksum);
  }
});
