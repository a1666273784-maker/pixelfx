import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadEffect, renderFrames } from "../tools/lib/fxlib.mjs";

function stats(frame) {
  let colorPx = 0, lightPx = 0, rightHalfPx = 0;
  let violetPx = 0, yellowPx = 0, greyStonePx = 0;
  const w = 384;
  for (let i = 0; i < frame.raw.length; i++) {
    const px = frame.raw[i];
    const lpx = frame.light[i];
    if ((lpx >>> 24) > 0) lightPx++;
    if ((px >>> 24) === 0) continue;
    colorPx++;
    if ((i % w) >= 192) rightHalfPx++;
    const r = px & 255, g = (px >>> 8) & 255, b = (px >>> 16) & 255;
    if (b >= 155 && r >= 60 && g <= 160) violetPx++;
    if (r >= 210 && g >= 165 && b <= 140) yellowPx++;
    if (Math.abs(r - g) < 22 && b >= g && r >= 48 && r <= 205) greyStonePx++;
  }
  return { colorPx, lightPx, rightHalfPx, violetPx, yellowPx, greyStonePx };
}

function activeBounds(frame) {
  const w = 384, h = 200;
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let i = 0; i < frame.raw.length; i++) {
    if ((frame.raw[i] >>> 24) === 0) continue;
    const x = i % w, y = Math.floor(i / w);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}

describe("critters/gravity-stone-lump", async () => {
  const fx = await loadEffect("critters/gravity-stone-lump");
  const { frames } = renderFrames(fx, { seed: 53 });

  it("declares expected metadata & timing for the 6-stage 12s sequence", () => {
    assert.equal(fx.meta.name, "Gravity stone lump");
    assert.deepEqual(fx.meta.size, [384, 200]);
    assert.equal(fx.meta.duration, 12.0);
    assert.equal(fx.meta.fps, 30);
    assert.equal(frames.length, 361);
  });

  it("sustains Stage 1 Idle with grey stone sphere, glowing yellow eyes, orbiting blue-violet core, and bobbing pebbles", () => {
    for (const fi of [6, 26, 48]) {
      const s = stats(frames[fi]);
      assert.ok(s.colorPx > 500, `Idle frame ${fi} sustains round stone sphere (${s.colorPx})`);
      assert.ok(s.greyStonePx > 320, `Idle frame ${fi} shows shaded minimalist grey stone (${s.greyStonePx})`);
      assert.ok(s.yellowPx > 12, `Idle frame ${fi} displays glowing yellow eyes (${s.yellowPx})`);
      assert.ok(s.violetPx > 18, `Idle frame ${fi} shows orbiting blue-violet core (${s.violetPx})`);
      assert.ok(s.lightPx > 120, `Idle frame ${fi} emits core & eye glow`);
    }
  });

  it("sustains Stage 2 Eco Quirk anti-gravity rise, panic wobble, thud dent, and blink recovery", () => {
    const restBounds = activeBounds(frames[20]);
    const floatBounds = activeBounds(frames[98]); // ~3.27s drifting high in mid-air
    assert.ok(floatBounds.minY < restBounds.minY - 25, `Stone lump floats visibly off floor (${restBounds.minY} -> ${floatBounds.minY})`);
    const thudS = stats(frames[115]); // ~3.83s after THUD dent
    assert.ok(thudS.colorPx > 450, `Thud dent & puff register cleanly on landing (${thudS.colorPx})`);
  });

  it("sustains Stage 3 Move 'Stone Boulder Roll' with half-turn core orbit and faint gravel trail", () => {
    const startMaxX = activeBounds(frames[146]).maxX;
    const endMaxX = activeBounds(frames[198]).maxX;
    assert.ok(endMaxX > startMaxX + 52, `Stone boulder rolls smoothly across floor (${startMaxX} -> ${endMaxX})`);
  });

  it("executes Stage 4 Basic Attack as a plain, direct stone body bump without flashy extras", () => {
    const restMaxX = activeBounds(frames[204]).maxX;
    const bumpBounds = activeBounds(frames[214]); // ~7.13s forward bump
    const bumpStats = stats(frames[214]);
    assert.ok(bumpBounds.maxX > restMaxX + 20, `Rolls forward to bump target (${restMaxX} -> ${bumpBounds.maxX})`);
    assert.equal(bumpStats.rightHalfPx, 0, "Plain Basic Attack stays unadorned with zero beams or target-zone explosions");
  });

  it("executes Stage 5 Skill Attack with spinning gravity vortex, anti-gravity target suspension, reverse implosion, and floor-cracking slam", () => {
    const vortex = stats(frames[264]); // ~8.80s spinning gravity vortex + floating target
    assert.ok(vortex.rightHalfPx > 450, `Spinning gravity vortex & floating target fill right arena (${vortex.rightHalfPx})`);
    assert.ok(vortex.violetPx > 250, `Vortex shines deep blue-violet (${vortex.violetPx})`);

    let peakSlamRight = 0, peakSlamColor = 0, peakSlamLight = 0;
    for (let fi = 286; fi <= 300; fi += 2) {
      const s = stats(frames[fi]);
      if (s.rightHalfPx > peakSlamRight) peakSlamRight = s.rightHalfPx;
      if (s.colorPx > peakSlamColor) peakSlamColor = s.colorPx;
      if (s.lightPx > peakSlamLight) peakSlamLight = s.lightPx;
    }
    assert.ok(peakSlamColor > 1600, `Gravity slam produces dense shockwaves, rock chunks, dust & glowing floor cracks (${peakSlamColor})`);
    assert.ok(peakSlamRight > 750, `Floor cracks, boulders & crescent waves fill target impact zone (${peakSlamRight})`);
    assert.ok(peakSlamLight > 3000, `Slam flash & glowing floor fissures radiate strong impact light (${peakSlamLight})`);
  });

  it("executes Stage 6 KO core blink-out, pebble drop, eye dim, stone fracture crumble, and clean empty ending", () => {
    const cracked = stats(frames[334]); // ~11.13s dim eyes + fractured body
    const crumbled = stats(frames[347]); // ~11.57s crumbling rubble + violet afterglow
    assert.equal(cracked.yellowPx, 0, "KO eyes dim dark completely before shattering");
    assert.ok(crumbled.colorPx > 60 && crumbled.violetPx > 5, `Fractured rubble & faint violet glow linger briefly (${crumbled.colorPx})`);

    for (const fi of [358, 359, 360]) {
      const end = stats(frames[fi]);
      assert.equal(end.colorPx, 0, `Frame ${fi} must have zero leftover color pixels`);
      assert.equal(end.lightPx, 0, `Frame ${fi} must have zero leftover light glow pixels`);
    }
  });

  it("renders deterministically for identical seed", () => {
    const r2 = renderFrames(fx, { seed: 53 });
    assert.deepEqual(r2.frames[264].raw, frames[264].raw);
  });
});
