import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadEffect, renderFrames } from "../tools/lib/fxlib.mjs";

function stats(frame) {
  let colorPx = 0, lightPx = 0, rightHalfPx = 0;
  let redPx = 0, bluePx = 0, ironGreyPx = 0;
  const w = 384;
  for (let i = 0; i < frame.raw.length; i++) {
    const px = frame.raw[i];
    const lpx = frame.light[i];
    if ((lpx >>> 24) > 0) lightPx++;
    if ((px >>> 24) === 0) continue;
    colorPx++;
    if ((i % w) >= 200) rightHalfPx++;
    const r = px & 255, g = (px >>> 8) & 255, b = (px >>> 16) & 255;
    if (r >= 195 && b <= 130 && g <= 130) redPx++;
    if (b >= 195 && r <= 135 && g >= 120) bluePx++;
    if (Math.abs(r - g) < 28 && b >= r && r >= 85 && r <= 205) ironGreyPx++;
  }
  return { colorPx, lightPx, rightHalfPx, redPx, bluePx, ironGreyPx };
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

describe("critters/magnetic-pangolin", async () => {
  const fx = await loadEffect("critters/magnetic-pangolin");
  const { frames } = renderFrames(fx, { seed: 41 });

  it("declares expected metadata & timing for the 6-stage 12s sequence", () => {
    assert.equal(fx.meta.name, "Magnetic pangolin");
    assert.deepEqual(fx.meta.size, [384, 200]);
    assert.equal(fx.meta.duration, 12.0);
    assert.equal(fx.meta.fps, 30);
    assert.equal(frames.length, 361);
  });

  it("sustains Stage 1 Idle with red-blue magnet scales, U-magnet tail tip, and orbiting iron filings", () => {
    for (const fi of [6, 24, 48]) {
      const s = stats(frames[fi]);
      assert.ok(s.colorPx > 450, `Idle frame ${fi} sustains chunky pangolin silhouette (${s.colorPx})`);
      assert.ok(s.redPx > 40, `Idle frame ${fi} displays red magnet pole dorsal scales & tail (${s.redPx})`);
      assert.ok(s.bluePx > 40, `Idle frame ${fi} displays blue magnet pole dorsal scales & tail (${s.bluePx})`);
      assert.ok(s.lightPx > 150, `Idle frame ${fi} emits gentle magnetic glow`);
    }
  });

  it("sustains Stage 2 Eco Quirk nail snatch, iron lump ball coating, panic spin, and vigorous shake-off", () => {
    const idleS = stats(frames[20]);
    const clumpS = stats(frames[118]); // ~3.93s coated into round iron lump ball
    assert.ok(clumpS.ironGreyPx > idleS.ironGreyPx + 140, `Scrap iron ball packs dense metallic debris around body (${clumpS.ironGreyPx} vs ${idleS.ironGreyPx})`);
    assert.ok(clumpS.colorPx > idleS.colorPx + 60, `Coated iron ball enlarges visible scrap silhouette (${clumpS.colorPx})`);
  });

  it("sustains Stage 3 Move 'Magnetic Rail Glide' curled hop-rolls & twin glowing ground rail tracks", () => {
    const startMaxX = activeBounds(frames[154]).maxX;
    const endMaxX = activeBounds(frames[206]).maxX;
    assert.ok(endMaxX > startMaxX + 55, `Magnetic rail glide advances decisively across ground (${startMaxX} -> ${endMaxX})`);
    const mid = stats(frames[182]);
    assert.ok(mid.redPx > 40 && mid.bluePx > 40, `Spiral magnet ball & dual field tracks glow red & blue (${mid.redPx}, ${mid.bluePx})`);
  });

  it("executes Stage 4 Basic Attack as a plain, direct single roll-bonk without flashy extras", () => {
    const restMaxX = activeBounds(frames[213]).maxX;
    const ramBounds = activeBounds(frames[223]); // ~7.43s mid-roll forward bonk
    const ramStats = stats(frames[223]);
    assert.ok(ramBounds.maxX > restMaxX + 16, `Curled pangolin lunges forward to bonk straight ahead (${restMaxX} -> ${ramBounds.maxX})`);
    assert.equal(ramStats.rightHalfPx, 0, "Plain Basic Attack stays unadorned with zero projectile barrage or right-half beams");
  });

  it("executes Stage 5 Skill Attack with forepaw slam, red-blue dipole attraction pull/bind, and radial polarity-reversal blast", () => {
    const pullS = stats(frames[266]); // ~8.87s yanking & wrapping target in swirling iron filings
    assert.ok(pullS.rightHalfPx > 140, `Dipole traction lines & magnetized bound target extend into right zone (${pullS.rightHalfPx})`);
    assert.ok(pullS.redPx > 70 && pullS.bluePx > 70, "Strong dual red/blue magnetic field arcs wrap target");

    let peakBlastRight = 0, peakBlastColor = 0, peakBlastLight = 0;
    for (let fi = 282; fi <= 300; fi += 2) {
      const s = stats(frames[fi]);
      if (s.rightHalfPx > peakBlastRight) peakBlastRight = s.rightHalfPx;
      if (s.colorPx > peakBlastColor) peakBlastColor = s.colorPx;
      if (s.lightPx > peakBlastLight) peakBlastLight = s.lightPx;
    }
    assert.ok(peakBlastColor > 1500, `Polarity-reversal repulsion blast fills forward zone cleanly (${peakBlastColor})`);
    assert.ok(peakBlastRight > 650, `Forward crescent shockwaves & flung bound target sweep right battlefield (${peakBlastRight})`);
    assert.ok(peakBlastLight > 3500, `Magnetic storm shock ripple illuminates forward field (${peakBlastLight})`);
  });

  it("executes Stage 6 KO scale demagnetization, side slump, iron-filing scatter dissolve, and clean empty ending", () => {
    const demag = stats(frames[325]); // ~10.83s scales turning gray & dropping piece-by-piece
    const slump = stats(frames[342]); // ~11.40s slumped horizontally on side
    assert.ok(demag.ironGreyPx > 60, `Scales lose magnetism and turn metallic gray before falling (${demag.ironGreyPx})`);
    assert.ok(slump.colorPx > 140 && activeBounds(frames[342]).minY >= 128, `KO side-slump stays low & horizontal on ground`);

    for (const fi of [358, 359, 360]) {
      const end = stats(frames[fi]);
      assert.equal(end.colorPx, 0, `Frame ${fi} must have zero leftover color pixels`);
      assert.equal(end.lightPx, 0, `Frame ${fi} must have zero leftover light glow pixels`);
    }
  });

  it("renders deterministically for identical seed", () => {
    const r2 = renderFrames(fx, { seed: 41 });
    assert.deepEqual(r2.frames[284].raw, frames[284].raw);
  });
});
