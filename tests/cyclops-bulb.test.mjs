import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadEffect, renderFrames } from "../tools/lib/fxlib.mjs";

const W = 384;
const H = 200;

function stats(frame) {
  let colorPx = 0;
  let lightPx = 0;
  let warmYellowPx = 0;
  let brightWhitePx = 0;
  let darkSlatePx = 0;
  let farRightPx = 0;
  let scorchRowPx = 0;

  for (let i = 0; i < frame.raw.length; i++) {
    const px = frame.raw[i];
    const lpx = frame.light[i];
    if ((lpx & 0xffffff) !== 0) lightPx++;
    if ((px >>> 24) === 0) continue;
    colorPx++;
    const x = i % W;
    const y = Math.floor(i / W);
    if (x >= 205) farRightPx++;
    if (y >= 150 && y <= 154 && x >= 170 && x <= 280) scorchRowPx++;

    const r = px & 255;
    const g = (px >>> 8) & 255;
    const b = (px >>> 16) & 255;
    if (r >= 200 && g >= 165 && b <= 185) warmYellowPx++;
    if (r >= 242 && g >= 242 && b >= 220) brightWhitePx++;
    if (r <= 90 && g <= 105 && b >= r && b <= 165) darkSlatePx++;
  }
  return { colorPx, lightPx, warmYellowPx, brightWhitePx, darkSlatePx, farRightPx, scorchRowPx };
}

function activeBounds(frame) {
  let minX = W, maxX = -1, minY = H, maxY = -1;
  for (let i = 0; i < frame.raw.length; i++) {
    if ((frame.raw[i] >>> 24) === 0) continue;
    const x = i % W;
    const y = Math.floor(i / W);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}

function brightBounds(frame) {
  let minX = W, maxX = -1, minY = H, maxY = -1;
  for (let i = 0; i < frame.raw.length; i++) {
    const px = frame.raw[i];
    if ((px >>> 24) === 0) continue;
    const r = px & 255, g = (px >>> 8) & 255;
    if (r < 220 || g < 185) continue;
    const x = i % W, y = Math.floor(i / W);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}

describe("critters/cyclops-bulb", async () => {
  const fx = await loadEffect("critters/cyclops-bulb");
  const { frames } = renderFrames(fx, { seed: 1 });

  it("declares expected metadata & timing for the 6-stage 12s sequence", () => {
    assert.equal(fx.meta.name, "Cyclops bulb");
    assert.deepEqual(fx.meta.size, [384, 200]);
    assert.deepEqual(fx.meta.origin, [128, 152]);
    assert.equal(fx.meta.duration, 12.0);
    assert.equal(fx.meta.fps, 30);
    assert.equal(frames.length, 361);
  });

  it("sustains Stage 1 Idle with translucent glowing bulb, panning yellow eye, and floating motes", () => {
    for (const fi of [6, 22, 42]) {
      const s = stats(frames[fi]);
      assert.ok(s.colorPx > 500, `Idle frame ${fi} sustains bulb body & ground pool (${s.colorPx})`);
      assert.ok(s.warmYellowPx > 200, `Idle frame ${fi} sustains warm yellow glass & eye (${s.warmYellowPx})`);
      assert.ok(s.lightPx > 120, `Idle frame ${fi} emits warm ambient glow (${s.lightPx})`);
    }
    assert.notDeepEqual(frames[8].raw, frames[28].raw, "Idle eye pan and breathing glow animate visibly over time");
  });

  it("sustains Stage 2 Eco Quirk flicker, pitch blackout, self-kick, and snap relight", () => {
    const blackout = stats(frames[90]); // ~3.00s deep in blackout
    assert.ok(blackout.warmYellowPx < 15, `Blackout extinguishes yellow bulb glow (${blackout.warmYellowPx})`);
    assert.equal(blackout.lightPx, 0, "Blackout emits zero light");
    assert.ok(blackout.darkSlatePx > 250, `Darkened glass & surroundings remain visible during blackout (${blackout.darkSlatePx})`);

    const kick = frames[106]; // ~3.53s kicking base
    const relit = stats(frames[114]); // ~3.80s bright snap relight
    assert.notDeepEqual(frames[85].raw, kick.raw, "Eco Quirk blinks & foot kick animate inside darkness");
    assert.ok(relit.warmYellowPx > 320 && relit.lightPx > 200, `Relight burst snaps bulb brightly back on (${relit.warmYellowPx}, light=${relit.lightPx})`);
  });

  it("sustains Stage 3 Move hurried tiny-foot patter across the floor with wobbling light pool", () => {
    const startMaxX = brightBounds(frames[136]).maxX; // ~4.53s
    const endMaxX = brightBounds(frames[188]).maxX;   // ~6.27s
    assert.ok(endMaxX > startMaxX + 70, `Cyclops bulb shuffles cleanly forward across floor (${startMaxX} -> ${endMaxX})`);
  });

  it("executes Stage 4 Basic Attack as a plain direct body bump with only a tiny yellow flash", () => {
    const preMaxX = brightBounds(frames[194]).maxX;
    const bumpBounds = brightBounds(frames[202]); // ~6.73s impact step
    const bumpStats = stats(frames[202]);
    assert.ok(bumpBounds.maxX > preMaxX + 18, `Steps forward cleanly to bump target (${preMaxX} -> ${bumpBounds.maxX})`);
    assert.equal(bumpStats.farRightPx, 0, `Basic Attack stays compact & unadorned without wide beams or far-field splashes (${bumpStats.farRightPx})`);
  });

  it("executes Stage 5 Skill Attack with ~2s continuous sweeping laser beam & glowing floor scorch trail", () => {
    const beamFrames = [234, 248, 264, 280, 290]; // 7.80s .. 9.67s (~1.87s span inside 2.02s beam)
    const maxXs = beamFrames.map((fi) => brightBounds(frames[fi]).maxX);
    for (let i = 0; i < beamFrames.length; i++) {
      const s = stats(frames[beamFrames[i]]);
      assert.ok(s.brightWhitePx > 140 && s.lightPx > 650, `Beam frame ${beamFrames[i]} stays brightly lit continuously`);
    }
    assert.ok(maxXs[4] > maxXs[0] + 65, `Sweeping beam advances smoothly left-to-right (${maxXs.join(" -> ")})`);

    const lateScorch = stats(frames[296]); // ~9.87s after SNAP off
    assert.ok(lateScorch.scorchRowPx > 140, `Continuous glowing scorch track remains visibly etched on floor (${lateScorch.scorchRowPx})`);
  });

  it("executes Stage 6 KO filament snap blackout, backward tip, cracks, shatter dissolution, and clean empty ending", () => {
    const falling = stats(frames[340]); // ~11.33s pitch-black fallen bulb with cracks
    const fallBounds = activeBounds(frames[340]);
    assert.ok(falling.warmYellowPx < 10, `KO internal bulb turns completely dark (${falling.warmYellowPx})`);
    assert.ok(fallBounds.maxX - fallBounds.minX > fallBounds.maxY - fallBounds.minY, "KO bulb tips sideways onto the floor");

    const shattering = stats(frames[348]); // ~11.60s white wisps + sparkling glass shards
    assert.ok(shattering.colorPx > 15 && shattering.colorPx < 500, `KO dissolves into glass shards & vapour wisps (${shattering.colorPx})`);

    const end = stats(frames[360]);
    assert.equal(end.colorPx, 0, "One-shot KO ends completely clean with 0 pixels at t = duration");
    assert.equal(end.lightPx, 0, "One-shot KO ends with 0 light glow at t = duration");
  });

  it("renders deterministically for identical seed", () => {
    const r2 = renderFrames(fx, { seed: 1 });
    assert.deepEqual(r2.frames[264].raw, frames[264].raw);
  });
});
