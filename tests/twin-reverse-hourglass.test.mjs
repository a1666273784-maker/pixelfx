import test from "node:test";
import assert from "node:assert/strict";
import { createFrame, clearFrame, createFx } from "../src/core/index.js";
import * as hourglass from "../src/fx/critters/twin-reverse-hourglass.js";
import { effects } from "../src/fx/index.js";

function renderAt(seed = hourglass.meta.options.seed, extraOpts = {}) {
  const [W, H] = hourglass.meta.size;
  const [ox, oy] = hourglass.meta.origin;
  const dt = 1 / hourglass.meta.fps;
  const totalFrames = Math.round(hourglass.meta.duration * hourglass.meta.fps);
  const inst = createFx(hourglass, { x: ox, y: oy, seed, ...extraOpts });
  const frame = createFrame(W, H);
  const snapshots = new Map();

  // Idle center canvas x (`ox + (-72) = 56`), waist air-gap y (`oy - 46 = 102`)
  const idleCX = ox - 72;
  const idleWaistY = oy - 46;
  const atkCX = ox + 30;

  for (let i = 0; i <= totalFrames; i++) {
    clearFrame(frame);
    inst.draw(frame, "back");
    inst.draw(frame, "front");

    let colorPixels = 0;
    let lightPixels = 0;
    let goldSandPixels = 0;
    let voidPurplePixels = 0;
    let crystalCyanPixels = 0;
    let idleWaistPixels = 0;
    let floorPrintPixels = 0;
    let moundPixels = 0;
    let sumX = 0;
    let upperSumX = 0, upperCount = 0;
    let lowerSumX = 0, lowerCount = 0;
    let minX = W, maxX = -1, minY = H, maxY = -1;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = frame.color[y * W + x];
        if ((c >>> 24) > 0) {
          colorPixels++;
          sumX += x;
          if (y <= oy - 50) { upperSumX += x; upperCount++; }
          if (y >= oy - 24 && y <= oy) { lowerSumX += x; lowerCount++; }
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;

          const r = c & 0xff;
          const g = (c >>> 8) & 0xff;
          const b = (c >>> 16) & 0xff;

          if (r > 190 && g > 120 && b < 150) goldSandPixels++;
          if (b > 135 && r > 80 && g < 150 && b > g + 25) voidPurplePixels++;
          if (b > 175 && g > 140 && b > r + 25) crystalCyanPixels++;

          if (Math.abs(x - idleCX) <= 8 && Math.abs(y - idleWaistY) <= 5) {
            idleWaistPixels++;
          }
          if (y >= oy - 3 && y <= oy + 6 && x >= ox - 92 && x <= ox + 50) {
            floorPrintPixels++;
          }
          if (y >= oy - 16 && y <= oy + 1 && Math.abs(x - atkCX) <= 32 && r > 150 && g > 85) {
            moundPixels++;
          }
        }
        if ((frame.light[y * W + x] & 0xffffff) > 0) lightPixels++;
      }
    }

    snapshots.set(i, {
      t: i * dt,
      colorPixels,
      lightPixels,
      goldSandPixels,
      voidPurplePixels,
      crystalCyanPixels,
      idleWaistPixels,
      floorPrintPixels,
      moundPixels,
      meanX: colorPixels > 0 ? sumX / colorPixels : 0,
      upperMeanX: upperCount > 0 ? upperSumX / upperCount : 0,
      lowerMeanX: lowerCount > 0 ? lowerSumX / lowerCount : 0,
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

test("critters/twin-reverse-hourglass metadata, gallery aspect safety, and clean wind-swept lifecycle", () => {
  assert.equal(effects["critters/twin-reverse-hourglass"], hourglass);
  assert.equal(hourglass.meta.name, "Twin reverse hourglass");
  assert.equal(hourglass.meta.loop, false);
  assert.equal(hourglass.meta.fps, 30);
  assert.equal(hourglass.meta.bg, "ground");
  assert.equal(hourglass.meta.duration, 12.0);
  assert.ok(hourglass.meta.desc.length < 180);

  // Guard against gallery/app.js 16:9 screen-wipe classification
  const [W, H] = hourglass.meta.size;
  assert.ok(Math.abs(W / H - 16 / 9) >= 0.06, "aspect ratio must stay outside gallery 16:9 isScreen window");

  const snaps = renderAt();
  // Active throughout all 5 stages before dissolving cleanly to 0 at 12.0s
  for (const fi of [10, 45, 78, 92, 114, 165, 204, 239, 260, 285, 310, 332, 345]) {
    const s = snaps.get(fi);
    assert.ok(s.colorPixels > 0, `expected visible pixels at frame ${fi} (t=${s.t.toFixed(2)}s)`);
    assert.ok(s.minX >= 2 && s.maxX <= W - 3, `horizontal clipping at frame ${fi}: [${s.minX}, ${s.maxX}]`);
    assert.ok(s.minY >= 2 && s.maxY <= H - 3, `vertical clipping at frame ${fi}: [${s.minY}, ${s.maxY}]`);
  }

  const endFrame = snaps.get(360);
  assert.equal(endFrame.colorPixels, 0, "expected 0 color pixels after desert wind blows the sand mound away");
  assert.equal(endFrame.lightPixels, 0, "expected 0 light pixels at t=duration");
});

test("critters/twin-reverse-hourglass 5-stage choreography: reverse helix, 1s cutoff & chime, split-cone slingshot skim, clean blade sandstorm, and dune wind-dissolve", () => {
  const snaps = renderAt();

  // Stage 1 Idle (0.00..2.30s): Crystal cyan cones + braided gold & void-purple reverse sand stream in waist
  const idle = snaps.get(36); // t = 1.20s
  assert.ok(idle.goldSandPixels > 80, "expected starlight gold sand in Idle");
  assert.ok(idle.voidPurplePixels > 30, "expected dark-purple void sand in Idle");
  assert.ok(idle.crystalCyanPixels > 40, "expected translucent cyan crystal cones in Idle");
  assert.ok(idle.idleWaistPixels > 12, "expected reverse sand helix bridging the open-air waist in Idle");

  // Stage 2 Eco Quirk (2.30..4.92s): Full ~1s stream cutoff (t=2.50s empty waist -> t=3.00s clacked chime rings -> t=3.80s geyser eruption)
  const cutoffGap = snaps.get(75); // t = 2.50s (sand stream snapped off into thin air!)
  assert.ok(cutoffGap.idleWaistPixels < idle.idleWaistPixels * 0.35, `expected open waist during sand cutoff, got ${cutoffGap.idleWaistPixels} vs ${idle.idleWaistPixels}`);
  const chimeWave = snaps.get(90); // t = 3.00s (wind-chime soundwave rings & musical notes expanding)
  assert.ok(chimeWave.width > idle.width + 12, "expected wind-chime ripple rings & notes to expand width beyond Idle cones");
  const geyser = snaps.get(114); // t = 3.80s (violent upward geyser eruption)
  assert.ok(geyser.idleWaistPixels > idle.idleWaistPixels, "expected sand geyser eruption to thicken waist column");

  // Stage 3 Move (5.14..7.58s): Split-Cone Sand-Tether Slingshot & Sand-Skim across 3 strides + dry sand drifts
  const scoutStretch = snaps.get(163); // t = 5.43s (Upper Cone scouts ahead while Lower Cone anchors on ground!)
  assert.ok(
    scoutStretch.upperMeanX > scoutStretch.lowerMeanX + 18,
    `expected Upper Cone to scout ahead of Lower Cone on diagonal sand tether, got upper=${scoutStretch.upperMeanX.toFixed(1)} vs lower=${scoutStretch.lowerMeanX.toFixed(1)}`,
  );
  const m0 = snaps.get(155); // t = 5.17s (start of Stride 1)
  const m1 = snaps.get(178); // t = 5.93s (after Stride 1)
  const m2 = snaps.get(201); // t = 6.70s (after Stride 2)
  const m3 = snaps.get(225); // t = 7.50s (after Stride 3)
  assert.ok(m1.meanX > m0.meanX + 18, "Stride 1 should advance hourglass rightward");
  assert.ok(m2.meanX > m1.meanX + 15, "Stride 2 should advance hourglass further rightward");
  assert.ok(m3.meanX > m2.meanX + 14, "Stride 3 should reach attack zone");
  assert.ok(m3.floorPrintPixels > m0.floorPrintPixels + 80, "expected dry granular gold-and-violet sand drifts along the floor");

  // Stage 4 Attack (7.56..10.05s): Inward cone crush -> wide 360-deg chrono-sandstorm + spinning blades + star-sand bursts
  const stormPeak = snaps.get(255); // t = 8.50s
  assert.ok(stormPeak.width > 145, `expected wide sweeping sandstorm & star-sand blade bursts, got width=${stormPeak.width}`);
  assert.ok(stormPeak.goldSandPixels > 300 && stormPeak.voidPurplePixels > 250, "expected rich dual gold & violet sandstorm + blades");

  // Stage 5 KO (10.05..12.00s): Crystal shatter -> golden sand waterfall -> sculpted dune -> rightward wind dispersal
  const shatter = snaps.get(312); // t = 10.40s (crystal shards flying & waterfall starting)
  assert.ok(shatter.crystalCyanPixels > 120, "expected shattered translucent crystal shards");
  const duneReady = snaps.get(334); // t = 11.13s (golden sand mound piled on floor)
  assert.ok(duneReady.moundPixels > 220, `expected piled golden sand mound on ground, got ${duneReady.moundPixels}`);
  const windBlown = snaps.get(348); // t = 11.60s (wind blowing sand grains rightward)
  assert.ok(windBlown.meanX > duneReady.meanX + 12, "expected invisible wind to sweep dissolving sand grains rightward");
});

test("critters/twin-reverse-hourglass seed determinism and custom option recoloring", () => {
  const runA = renderAt(29);
  const runB = renderAt(29);
  const runDiffSeed = renderAt(77);

  for (const fi of [30, 90, 170, 255, 325]) {
    assert.equal(runA.get(fi).checksum, runB.get(fi).checksum, `determinism mismatch at frame ${fi}`);
  }
  assert.notEqual(runA.get(255).checksum, runDiffSeed.get(255).checksum, "different seed should vary storm/burst randomness");

  const recolored = renderAt(29, {
    palette: ["#041e18", "#0a4638", "#127a62", "#1eb892", "#4ef0c4", "#98ffdf", "#d6fff2", "#ffffff"],
  });
  assert.notEqual(runA.get(36).checksum, recolored.get(36).checksum, "custom palette option should recolor sand");
});
