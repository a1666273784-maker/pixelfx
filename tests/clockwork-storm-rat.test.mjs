import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadEffect, renderFrames } from "../tools/lib/fxlib.mjs";

function stats(frame) {
  let colorPx = 0, lightPx = 0;
  let warmPx = 0, cyanPx = 0, goldPx = 0, rightHalfPx = 0;
  const w = 384;
  for (let i = 0; i < frame.raw.length; i++) {
    const px = frame.raw[i];
    const lpx = frame.light[i];
    if ((lpx >>> 24) > 0) lightPx++;
    if ((px >>> 24) === 0) continue;
    colorPx++;
    const x = i % w;
    if (x >= 200) rightHalfPx++;
    const r = px & 255, g = (px >>> 8) & 255, b = (px >>> 16) & 255;
    if (r >= 200 && g <= 155 && b <= 80) warmPx++;
    if (r >= 185 && g >= 145 && b <= 140) goldPx++;
    if (b >= 195 && g >= 145) cyanPx++;
  }
  return { colorPx, lightPx, warmPx, cyanPx, goldPx, rightHalfPx };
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

describe("critters/clockwork-storm-rat", async () => {
  const fx = await loadEffect("critters/clockwork-storm-rat");
  const { frames } = renderFrames(fx, { seed: 23 });

  it("declares expected metadata & timing for the 5-stage 12s sequence", () => {
    assert.equal(fx.meta.name, "Clockwork storm rat");
    assert.deepEqual(fx.meta.size, [384, 200]);
    assert.equal(fx.meta.duration, 12.0);
    assert.equal(fx.meta.fps, 30);
    assert.equal(frames.length, 361);
  });

  it("sustains Stage 1 Idle with brass body, rotating golden key, and crackling magnet sphere", () => {
    for (const fi of [6, 24, 48]) {
      const s = stats(frames[fi]);
      assert.ok(s.colorPx > 140, `Idle frame ${fi} has strong silhouette (${s.colorPx})`);
      assert.ok(s.cyanPx > 25, `Idle frame ${fi} shows crackling blue-white magnet sphere`);
      assert.ok(s.goldPx > 25, `Idle frame ${fi} shows brass/golden windup armor & key`);
    }
  });

  it("sustains Stage 2 Eco Quirk winding, aerial spinning top, and dizzy spiral recovery", () => {
    const wind = stats(frames[75]);    // ~2.50s cranking key behind back
    const spinTop = stats(frames[108]); // ~3.60s spinning top launched in air
    const dizzy = stats(frames[135]);   // ~4.50s dizzy spiral eyes & chest pat
    assert.ok(wind.colorPx > 140);
    assert.ok(spinTop.colorPx > 160 && spinTop.cyanPx > 35);
    assert.ok(activeBounds(frames[108]).minY < activeBounds(frames[75]).minY, "Spinning top launches upward into the air");
    assert.ok(dizzy.goldPx > 20 && dizzy.colorPx > 130);
  });

  it("sustains Stage 3 Move gear street-racing with orange-red friction sparks & blue-white magnetic wheel-rut", () => {
    const startX = activeBounds(frames[160]).maxX;
    const mid = stats(frames[195]);
    const endX = activeBounds(frames[220]).maxX;
    assert.ok(endX > startX + 25, `Gear-racing hamster advances rightward across the floor (${startX} -> ${endX})`);
    assert.ok(mid.warmPx >= 4, `Emits bright orange-red friction sparks behind the gear wheel (got ${mid.warmPx})`);
    assert.ok(mid.cyanPx > 50, `Leaves blue-white magnetic ruts and magnet orb glow (got ${mid.cyanPx})`);
  });

  it("sustains Stage 4 Attack magnet-storm railgun barrage & dense right-side EMP detonations", () => {
    let peakRight = 0, peakCyan = 0;
    for (let fi = 250; fi <= 295; fi += 5) {
      const s = stats(frames[fi]);
      if (s.rightHalfPx > peakRight) peakRight = s.rightHalfPx;
      if (s.cyanPx > peakCyan) peakCyan = s.cyanPx;
    }
    assert.ok(peakRight > 350, `Dense magnet-storm bolts & EMP detonations fill the right target zone (peakRight=${peakRight})`);
    assert.ok(peakCyan > 500, `High-energy blue-white storm bolts, lasers & air-slices read strongly (peakCyan=${peakCyan})`);
  });

  it("executes Stage 5 KO key snap, smoke/topple, golden gear scatter & clean zero-residue dissipation", () => {
    const burst = stats(frames[340]); // ~11.33s golden scattered gears & blue-white sparks
    assert.ok(burst.goldPx > 25, `KO burst scatters golden gears (${burst.goldPx})`);
    assert.ok(burst.cyanPx > 15, `KO burst includes blue-white sparks (${burst.cyanPx})`);
    for (const fi of [358, 359, 360]) {
      const end = stats(frames[fi]);
      assert.equal(end.colorPx, 0, `Frame ${fi} must have zero leftover color pixels`);
      assert.equal(end.lightPx, 0, `Frame ${fi} must have zero leftover light glow pixels`);
    }
  });

  it("renders deterministically for identical seed", () => {
    const r2 = renderFrames(fx, { seed: 23 });
    assert.deepEqual(r2.frames[275].raw, frames[275].raw);
  });
});
