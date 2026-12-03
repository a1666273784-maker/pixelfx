import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadEffect, renderFrames } from "../tools/lib/fxlib.mjs";

function stats(frame) {
  let colorPx = 0, lightPx = 0, rightHalfPx = 0;
  let goldPx = 0, glassPx = 0, whitePx = 0;
  const w = 384;
  for (let i = 0; i < frame.raw.length; i++) {
    const px = frame.raw[i];
    const lpx = frame.light[i];
    if ((lpx >>> 24) > 0) lightPx++;
    if ((px >>> 24) === 0) continue;
    colorPx++;
    if ((i % w) >= 200) rightHalfPx++;
    const r = px & 255, g = (px >>> 8) & 255, b = (px >>> 16) & 255;
    if (r >= 220 && g >= 220 && b >= 220) whitePx++;
    if (r >= 190 && g >= 135 && b <= 150) goldPx++;
    if (b >= 170 && g >= 140 && r <= 185) glassPx++;
  }
  return { colorPx, lightPx, rightHalfPx, goldPx, glassPx, whitePx };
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

describe("critters/quicksand-hourglass-turtle", async () => {
  const fx = await loadEffect("critters/quicksand-hourglass-turtle");
  const { frames } = renderFrames(fx, { seed: 27 });

  it("declares expected metadata & timing for the 6-stage 12s sequence", () => {
    assert.equal(fx.meta.name, "Quicksand hourglass turtle");
    assert.deepEqual(fx.meta.size, [384, 200]);
    assert.equal(fx.meta.duration, 12.0);
    assert.equal(fx.meta.fps, 30);
    assert.equal(frames.length, 361);
  });

  it("sustains Stage 1 Idle with oversized glowing hourglass shell, dripping golden sand, and time dust", () => {
    for (const fi of [6, 24, 48]) {
      const s = stats(frames[fi]);
      assert.ok(s.colorPx > 500, `Idle frame ${fi} sustains turtle + oversized hourglass (${s.colorPx})`);
      assert.ok(s.goldPx > 140, `Idle frame ${fi} shows bright golden sand reservoir & turtle tone`);
      assert.ok(s.glassPx > 25, `Idle frame ${fi} renders translucent luminous hourglass glass rim`);
      assert.ok(s.lightPx > 500, `Idle frame ${fi} emits gentle hourglass & time-dust glow`);
    }
  });

  it("sustains Stage 2 Eco Quirk hourglass flip, backward turtle walk, reverse-flying autumn leaves, and dazed recovery", () => {
    const rev = stats(frames[95]);    // ~3.17s leaves flying back upward onto branch
    const stun = stats(frames[132]);  // ~4.40s upright startled pause
    assert.ok(activeBounds(frames[95]).minY < 102, "Reverse-flying autumn leaves & upper branch span high in upper-left sky");
    assert.ok(rev.colorPx > stun.colorPx + 60, `Mid-reversal adds tree branch & reverse-flying leaves (${rev.colorPx} vs ${stun.colorPx})`);
  });

  it("sustains Stage 3 Move 'Hourglass Tread' tank advancement with paddling paws & golden sand tracks", () => {
    const startMaxX = activeBounds(frames[154]).maxX;
    const endMaxX = activeBounds(frames[206]).maxX;
    assert.ok(endMaxX > startMaxX + 55, `Hourglass tank turtle creeps steadily forward (${startMaxX} -> ${endMaxX})`);
    const mid = stats(frames[182]);
    assert.ok(mid.goldPx > 200, `Rushing hourglass sand & trailing golden tread tracks shimmer cleanly (${mid.goldPx})`);
  });

  it("executes Stage 4 Basic Attack with plain, direct forward neck stretch & single chomp", () => {
    const restMaxX = activeBounds(frames[212]).maxX;
    const biteBounds = activeBounds(frames[223]); // ~7.43s extended neck bite
    const biteStats = stats(frames[223]);
    assert.ok(biteBounds.maxX > restMaxX + 12, `Neck stretches visibly forward to bite target (${restMaxX} -> ${biteBounds.maxX})`);
    assert.equal(biteStats.rightHalfPx, 0, "Plain Basic Attack stays unadorned without long-range beams or target explosions");
  });

  it("executes Stage 5 Skill Attack with spinning hourglass charge, Sandstorm Gatling barrage, time-stasis, and dense sand bursts", () => {
    const spin = stats(frames[254]); // ~8.47s tucked high-speed hourglass spin
    assert.ok(spin.colorPx > 600 && spin.goldPx > 220, "Tucked hourglass spins violently with condensed golden charge");

    let peakRight = 0, peakColor = 0, peakLight = 0;
    for (let fi = 266; fi <= 298; fi += 4) {
      const s = stats(frames[fi]);
      if (s.rightHalfPx > peakRight) peakRight = s.rightHalfPx;
      if (s.colorPx > peakColor) peakColor = s.colorPx;
      if (s.lightPx > peakLight) peakLight = s.lightPx;
    }
    assert.ok(peakColor > 1600, `Sandstorm Gatling barrage fills canvas with golden sand blades, streams & blasts (${peakColor})`);
    assert.ok(peakRight > 900, `Dense sandstorm shockwaves & stasis explosions detonate in right target zone (${peakRight})`);
    assert.ok(peakLight > 4500, `Intense golden glow lights time-stasis field & sandstorm detonations (${peakLight})`);
  });

  it("executes Stage 6 KO crack drain, stiff side topple, shatter, sand-mound wind dissolve, and clean empty ending", () => {
    const drain = stats(frames[322]); // ~10.73s cracked shell draining sand onto floor
    const mound = stats(frames[345]); // ~11.50s settled fine golden sand mound blowing in wind
    assert.ok(drain.goldPx > 120, `Cracked hourglass drains bright golden sand onto ground (${drain.goldPx})`);
    assert.ok(mound.goldPx > 45 && mound.colorPx > 70, `Body dissolves into golden sand mound blown by wind (${mound.colorPx})`);

    for (const fi of [358, 359, 360]) {
      const end = stats(frames[fi]);
      assert.equal(end.colorPx, 0, `Frame ${fi} must have zero leftover color pixels`);
      assert.equal(end.lightPx, 0, `Frame ${fi} must have zero leftover light glow pixels`);
    }
  });

  it("renders deterministically for identical seed", () => {
    const r2 = renderFrames(fx, { seed: 27 });
    assert.deepEqual(r2.frames[278].raw, frames[278].raw);
  });
});
