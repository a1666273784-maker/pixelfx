import test from "node:test";
import assert from "node:assert/strict";
import { loadEffect, renderFrames } from "../tools/lib/fxlib.mjs";

function frameStats(f, w, h, ox, oy) {
  let count = 0;
  let sumY = 0;
  let maxY = -9999;
  let minX = 9999;
  let maxX = -9999;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const a = (f.color[idx] >>> 24) & 255;
      const la = (f.light[idx] >>> 24) & 255;
      if (a > 0 || la > 0) {
        count++;
        const ly = y - oy;
        const lx = x - ox;
        sumY += ly;
        if (ly > maxY) maxY = ly;
        if (lx < minX) minX = lx;
        if (lx > maxX) maxX = lx;
      }
    }
  }
  return { count, meanY: count ? sumY / count : 0, maxY, minX, maxX };
}

test("critters/silhouette-tailor sustains all 5 distinct Gothic scissor stages with floor-dashes, X-shatter, and clean KO", async () => {
  const fx = await loadEffect("critters/silhouette-tailor");
  assert.equal(fx.meta.duration, 12.0);
  assert.equal(fx.meta.fps, 30);
  assert.equal(fx.meta.loop, false);

  const [w, h] = fx.meta.size;
  const [ox, oy] = fx.meta.origin;
  const { frames } = renderFrames(fx);
  assert.equal(frames.length, 361);

  // Stage 1: Idle (0.00..2.30s -> frames 0..68) — upright hovering silhouette
  for (const fi of [0, 24, 48, 66]) {
    const s = frameStats(frames[fi], w, h, ox, oy);
    assert.ok(s.count > 450, `Idle frame ${fi} should draw scissor critter (${s.count})`);
    assert.ok(s.maxY <= 4, `Idle frame ${fi} stays above ground (${s.maxY})`);
  }

  // Stage 2: Eco Quirk (2.30..5.25s -> frames 69..157) — pulls paper & carves doll expanding rightward footprint
  const sIdle = frameStats(frames[15], w, h, ox, oy);
  const sCarve = frameStats(frames[108], w, h, ox, oy); // ~3.60s
  assert.ok(sCarve.maxX > sIdle.maxX + 4, "Eco Quirk paper-doll extends visibly right of idle stance");

  // Stage 3: Move (5.25..7.70s -> frames 157..231) — glides rightward leaving silver floor cut-dashes
  const sMidMove = frameStats(frames[198], w, h, ox, oy); // ~6.60s
  const sEndMove = frameStats(frames[225], w, h, ox, oy); // ~7.50s
  assert.ok(sEndMove.maxX > sIdle.maxX + 55, `Move should glide significantly forward (${sEndMove.maxX} vs ${sIdle.maxX})`);
  assert.ok(sMidMove.minX < -20, "Silver tailoring dashed trail persists behind moving scissors");

  // Stage 4: Attack (7.70..10.35s -> frames 231..310) — spinning plasma top & colossal X-slash shatter peak
  const sSpin = frameStats(frames[264], w, h, ox, oy);   // ~8.80s
  const sXSlash = frameStats(frames[282], w, h, ox, oy); // ~9.40s
  assert.ok(sSpin.count > 900, `Spinning plasma cross-top should be intense (${sSpin.count})`);
  assert.ok(sXSlash.count > 1200, `Giant X-slash + space-shatter should burst boldly (${sXSlash.count})`);
  assert.ok(sXSlash.maxX > 85, `X-slash reaches deep into target arena (${sXSlash.maxX})`);

  // Stage 5: KO (10.35..12.00s -> frames 310..360) — halves fall flat, scatter into paper confetti, and end clean
  const sFlat = frameStats(frames[333], w, h, ox, oy);   // ~11.10s (both halves resting on floor)
  const sScraps = frameStats(frames[342], w, h, ox, oy); // ~11.40s (fluttering black scraps)
  const sEnd = frameStats(frames[360], w, h, ox, oy);    // 12.00s
  assert.ok(sFlat.meanY > -15, `Fallen halves rest low near ground (meanY=${sFlat.meanY.toFixed(1)})`);
  assert.ok(sScraps.count > 150, `KO paper scraps visibly scatter (${sScraps.count})`);
  assert.equal(sEnd.count, 0, "Final frame 12.00s ends completely empty");
});
