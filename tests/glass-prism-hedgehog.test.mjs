import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadEffect, renderFrames } from "../tools/lib/fxlib.mjs";

function stats(frame) {
  let colorPx = 0, lightPx = 0, rightHalfPx = 0;
  let redPx = 0, cyanPx = 0, goldPx = 0, violetPx = 0, whitePx = 0;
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
    if (r >= 200 && g <= 130 && b <= 130) redPx++;
    if (r >= 190 && g >= 165 && b <= 125) goldPx++;
    if (b >= 190 && g >= 160 && r <= 170) cyanPx++;
    if (r >= 170 && b >= 185 && g <= 165) violetPx++;
  }
  return { colorPx, lightPx, rightHalfPx, redPx, cyanPx, goldPx, violetPx, whitePx };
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

describe("critters/glass-prism-hedgehog", async () => {
  const fx = await loadEffect("critters/glass-prism-hedgehog");
  const { frames } = renderFrames(fx, { seed: 31 });

  it("declares expected metadata & timing for the 6-stage 12s sequence", () => {
    assert.equal(fx.meta.name, "Glass prism hedgehog");
    assert.deepEqual(fx.meta.size, [384, 200]);
    assert.equal(fx.meta.duration, 12.0);
    assert.equal(fx.meta.fps, 30);
    assert.equal(frames.length, 361);
  });

  it("sustains Stage 1 Idle with prism rainbow mantle, sunbeam glow, and wandering caustic spots", () => {
    for (const fi of [5, 24, 50]) {
      const s = stats(frames[fi]);
      assert.ok(s.colorPx > 140, `Idle frame ${fi} sustains hedgehog + prism mantle (${s.colorPx})`);
      assert.ok(s.lightPx > 150, `Idle frame ${fi} sustains sunbeam + rainbow caustics glow (${s.lightPx})`);
      assert.ok(s.goldPx > 15 && s.cyanPx > 10, `Idle frame ${fi} renders multicolored dorsal crystals`);
    }
  });

  it("sustains Stage 2 Eco Quirk rainbow dot projection, circular spin chase, stunned '?' tilt, and crystal shake", () => {
    const chase = stats(frames[84]);    // ~2.80s chasing rainbow floor dot
    const stunned = stats(frames[120]); // ~4.00s stunned '?' tilt
    const shake = stats(frames[141]);   // ~4.70s proud crystal shake
    assert.ok(chase.colorPx > 150 && chase.lightPx > 1000, "Chase phase renders bright rainbow projection & dot glow");
    assert.ok(stunned.goldPx > 25 && stunned.colorPx > 800, "Stunned phase shows golden '?' mark above tilted head");
    assert.ok(stunned.goldPx > shake.goldPx, "Stunned '?' bubble adds bright gold pixels over settled shake");
    assert.ok(shake.colorPx > 700 && shake.cyanPx > 30);
  });

  it("sustains Stage 3 Move brisk quadruped walking rightward with subtle paw crystal glints", () => {
    const startBounds = activeBounds(frames[154]);
    const midBounds = activeBounds(frames[176]);
    const endBounds = activeBounds(frames[200]);
    assert.ok(endBounds.maxX > startBounds.maxX + 40, `Walking hedgehog advances cleanly rightward (${startBounds.maxX} -> ${endBounds.maxX})`);
    assert.ok(midBounds.minX > startBounds.minX + 10, "Normal quadruped walk keeps compact body silhouette without spinning wheel halo");
    const s = stats(frames[176]);
    assert.ok(s.colorPx > 700 && s.colorPx < 1050, `Normal walk renders crisp hedgehog silhouette + paws (${s.colorPx})`);
  });

  it("executes Stage 4 Basic Attack by shooting ONE crisp faceted crystal spike straight to target", () => {
    const shot = stats(frames[223]); // ~7.43s single flying crystal spike in flight
    const hit = stats(frames[229]);  // ~7.63s clean single target impact
    assert.ok(shot.rightHalfPx > 10 && shot.rightHalfPx < 180, `Basic Attack shoots a single compact crystal projectile (${shot.rightHalfPx} right-side px)`);
    assert.ok(hit.rightHalfPx > 5 && hit.rightHalfPx < 200, `Basic Attack lands a modest, unadorned single crystal hit (${hit.rightHalfPx})`);
    assert.ok(hit.lightPx < 1500, `Plain Basic Attack stays crisp without over-the-top skill fireworks (${hit.lightPx})`);
  });

  it("executes Stage 5 Skill Attack with sequential crystal charge links, silky rainbow laser web, and dense shatter impacts", () => {
    const charge = stats(frames[252]); // ~8.40s upright crystal sequential linking
    assert.ok(charge.whitePx > 8 && charge.lightPx > 500, `Skill charge links upright prisms with bright light conduits`);

    let peakRight = 0, peakColor = 0, peakLight = 0;
    for (let fi = 265; fi <= 295; fi += 5) {
      const s = stats(frames[fi]);
      if (s.rightHalfPx > peakRight) peakRight = s.rightHalfPx;
      if (s.colorPx > peakColor) peakColor = s.colorPx;
      if (s.lightPx > peakLight) peakLight = s.lightPx;
    }
    assert.ok(peakColor > 2200, `Skill Attack unleashes dramatic silky rainbow laser web (${peakColor})`);
    assert.ok(peakRight > 1200, `Dense crystal-light shatter burst impacts ignite right target zone (${peakRight})`);
    assert.ok(peakLight > 4500, `Intense spectral glow accompanies multi-prism array barrage (${peakLight})`);
  });

  it("executes Stage 6 KO sequential crack/dim, side topple, floor shatter, rising rainbow motes, and clean empty ending", () => {
    const normal = stats(frames[314]);  // ~10.47s beginning of KO
    const dimmed = stats(frames[332]);  // ~11.07s all crystals dimmed & curled before topple
    assert.ok(dimmed.cyanPx < normal.cyanPx, `Crystals dim as sequential cracks spread (${normal.cyanPx} -> ${dimmed.cyanPx})`);
    assert.ok(dimmed.goldPx < normal.goldPx, `Warm gold/amber prism glow extinguishes as KO deepens (${normal.goldPx} -> ${dimmed.goldPx})`);

    const burst = stats(frames[345]); // ~11.50s shattered crystal floor + rising 7-color motes
    assert.ok(burst.colorPx > 120 && burst.lightPx > 800, `KO shatter scatters colorful shards and rising rainbow motes (${burst.colorPx}, ${burst.lightPx})`);
    assert.ok(activeBounds(frames[345]).minY < 130, "Rising 7-color motes float upward across the canvas");

    for (const fi of [358, 359, 360]) {
      const end = stats(frames[fi]);
      assert.equal(end.colorPx, 0, `Frame ${fi} must have zero leftover color pixels`);
      assert.equal(end.lightPx, 0, `Frame ${fi} must have zero leftover light glow pixels`);
    }
  });

  it("renders deterministically for identical seed", () => {
    const r2 = renderFrames(fx, { seed: 31 });
    assert.deepEqual(r2.frames[275].raw, frames[275].raw);
  });
});
