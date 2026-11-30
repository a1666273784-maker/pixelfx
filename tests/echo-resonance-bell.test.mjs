import test from "node:test";
import assert from "node:assert/strict";
import { createFrame, clearFrame, createFx } from "../src/core/index.js";
import * as bell from "../src/fx/critters/echo-resonance-bell.js";
import { effects } from "../src/fx/index.js";

function renderAt(seed = bell.meta.options.seed) {
  const [W, H] = bell.meta.size;
  const [ox, oy] = bell.meta.origin;
  const dt = 1 / bell.meta.fps;
  const totalFrames = Math.round(bell.meta.duration * bell.meta.fps);
  const inst = createFx(bell, { x: ox, y: oy, seed });
  const frame = createFrame(W, H);
  const snapshots = new Map();

  for (let i = 0; i <= totalFrames; i++) {
    clearFrame(frame);
    inst.draw(frame, "back");
    inst.draw(frame, "front");

    let colorPixels = 0;
    let lightPixels = 0;
    let cyanJadePixels = 0;
    let goldBronzePixels = 0;
    let leftBurstPixels = 0;
    let rightBurstPixels = 0;
    let floorDentPixels = 0;
    let minX = W, maxX = -1, minY = H, maxY = -1;

    // Centered attack is at X_ATK = +24 -> canvas x = 120 + 24 = 144
    const cxAtk = ox + 24;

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
          if (g > r + 15 || b > r + 15) cyanJadePixels++;
          if (r > b + 20 && g > b) goldBronzePixels++;
          if (x < cxAtk - 26) leftBurstPixels++;
          if (x > cxAtk + 26) rightBurstPixels++;
          if (y >= oy - 3 && y <= oy + 5) floorDentPixels++;
        }
        if ((frame.light[y * W + x] & 0xffffff) > 0) lightPixels++;
      }
    }

    snapshots.set(i, {
      t: i * dt,
      colorPixels,
      lightPixels,
      cyanJadePixels,
      goldBronzePixels,
      leftBurstPixels,
      rightBurstPixels,
      floorDentPixels,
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

test("critters/echo-resonance-bell metadata, catalog registration, and clean one-shot lifecycle", () => {
  assert.equal(effects["critters/echo-resonance-bell"], bell);
  assert.equal(bell.meta.loop, false);
  assert.equal(bell.meta.fps, 30);
  assert.ok(bell.meta.duration > 0 && bell.meta.duration <= 12);
  assert.ok(bell.meta.desc.length < 180);

  const snaps = renderAt();
  const fLast = snaps.get(360);
  assert.equal(fLast.colorPixels, 0, "final frame must dissolve cleanly with 0 color pixels");
  assert.equal(fLast.lightPixels, 0, "final frame must dissolve cleanly with 0 light pixels");
});

test("critters/echo-resonance-bell renders all 5 distinct sustained stages smoothly", () => {
  const snaps = renderAt();

  // 1. Idle (t = 0.33s frame 10 bell body, t = 1.00s frame 30 water-ripple soundwave)
  const fIdleBase = snaps.get(10);
  const fIdle = snaps.get(30);
  assert.ok(fIdleBase.colorPixels > 500 && fIdle.cyanJadePixels > fIdleBase.cyanJadePixels + 250, "idle shows bronze-jade bell radiating water-ripple soundwaves");
  assert.ok(fIdle.maxX < 95, "idle bell floats at left perch");

  // 2. Eco Quirk (t = 3.50s, frame 105): glowing 3D cyan musical notes dancing around the bell
  const fQuirk = snaps.get(105);
  assert.ok(fQuirk.width > fIdleBase.width + 20 && fQuirk.cyanJadePixels > fIdleBase.cyanJadePixels + 100, "orbiting 3D cyan musical notes widen silhouette & cyan energy");
  assert.ok(fQuirk.lightPixels > fIdle.lightPixels + 400, "glowing 3D notes raise light output");

  // 3. Move (t = 6.80s, frame 204): jet-dashing right while plowing translucent air-ripple dents along ground
  const fMove = snaps.get(204);
  assert.ok(fMove.maxX > fIdleBase.maxX + 45, "tilted bell rockets forward across low arena");
  assert.ok(fMove.floorDentPixels > fIdle.floorDentPixels + 350, "acoustic jet blast plows air-ripple wake dents across floor");

  // 4. Attack & 360-deg Omnidirectional Sonic Burst (t = 8.17s, frame 245): balanced left & right sonic bursts
  const fAtk = snaps.get(245);
  assert.ok(fAtk.lightPixels > fIdle.lightPixels * 2, "360-deg sonic detonation surges light output");
  assert.ok(fAtk.leftBurstPixels > 700 && fAtk.rightBurstPixels > 700, "360-degree omnidirectional sonic blades & starburst hits erupt equally left and right");
  assert.ok(fAtk.width > 130 && fAtk.height > 120, "360-degree sonic dome fills full radial arena cleanly");

  // 5. KO: Cracks + distortion ripples (t = 10.40s frame 312) -> Shatter emerald-green & bronze dust (t = 10.93s frame 328)
  const fKoCrack = snaps.get(312);
  const fKoShatter = snaps.get(328);
  assert.ok(fKoCrack.width > 55, "jagged dissonant distortion waves expand around cracking bell");
  assert.ok(fKoShatter.colorPixels > 600 && fKoShatter.cyanJadePixels > 200 && fKoShatter.goldBronzePixels > 150, "bell shatters into emerald-jade & antique-bronze dust cloud");
});

test("critters/echo-resonance-bell output is deterministic for a fixed seed", () => {
  const a = renderAt(41);
  const b = renderAt(41);
  for (const frameIdx of [0, 30, 105, 204, 245, 312, 328, 360]) {
    assert.equal(a.get(frameIdx).checksum, b.get(frameIdx).checksum);
  }
});
