import test from "node:test";
import assert from "node:assert/strict";
import { loadEffect, renderFrames } from "../tools/lib/fxlib.mjs";

function frameStats(f, w, h, ox, oy) {
  let count = 0;
  let sumX = 0;
  let sumY = 0;
  let minX = 9999;
  let maxX = -9999;
  let minY = 9999;
  let maxY = -9999;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const a = (f.raw[idx] >>> 24) & 255;
      const la = (f.light[idx] >>> 24) & 255;
      if (a > 0 || la > 0) {
        count++;
        const lx = x - ox;
        const ly = y - oy;
        sumX += lx;
        sumY += ly;
        if (lx < minX) minX = lx;
        if (lx > maxX) maxX = lx;
        if (ly < minY) minY = ly;
        if (ly > maxY) maxY = ly;
      }
    }
  }
  return {
    count,
    meanX: count ? sumX / count : 0,
    meanY: count ? sumY / count : 0,
    minX,
    maxX,
    minY,
    maxY,
  };
}

test("critters/storm-plump-tit sustains all 5 action states including lightning ball attack & pure KO dissolution", async () => {
  const fx = await loadEffect("critters/storm-plump-tit");
  assert.equal(fx.meta.duration, 12.0);
  assert.equal(fx.meta.fps, 30);
  assert.equal(fx.meta.loop, false);

  const [w, h] = fx.meta.size;
  const [ox, oy] = fx.meta.origin;
  const { frames } = renderFrames(fx);
  assert.equal(frames.length, 361);

  // Stage 1: Idle (0.00..2.20s)
  const sIdle = frameStats(frames[15], w, h, ox, oy);
  assert.ok(sIdle.count > 450, `Idle renders plump bird (${sIdle.count})`);
  assert.ok(sIdle.meanX < -55, `Idle bird near X_IDLE (${sIdle.meanX.toFixed(1)})`);

  // Stage 2: Eco Quirk (2.20..5.10s) — 2x puff + feather shake + lightning sneeze
  const sPuff = frameStats(frames[100], w, h, ox, oy);
  const sSneeze = frameStats(frames[141], w, h, ox, oy);
  assert.ok(sPuff.count > sIdle.count * 2.1, `2x puff-ball expands cleanly (${sPuff.count})`);
  assert.ok(sSneeze.maxX > sIdle.maxX + 14, "Lightning sneeze projects right of body");

  // Stage 3: Move (5.10..7.75s) — 4 belly-flop bounce cycles advancing forward
  const sEndMove = frameStats(frames[225], w, h, ox, oy);
  assert.ok(sEndMove.meanX > sIdle.meanX + 65, `Move hops forward (${sEndMove.meanX.toFixed(1)})`);

  // Stage 4: Attack (7.75..10.25s) — Lightning Ball charge (~8.30s) -> flight (~8.63s) -> plasma detonation (~8.93s)
  const sCharge = frameStats(frames[249], w, h, ox, oy); // 8.30s
  const sFly = frameStats(frames[259], w, h, ox, oy);    // 8.63s
  const sBurst = frameStats(frames[268], w, h, ox, oy);  // 8.93s
  assert.ok(sCharge.count > sIdle.count * 1.4, "Charging lightning ball swells brightly");
  assert.ok(sFly.maxX > 55, `Launched lightning ball flies forward (${sFly.maxX})`);
  assert.ok(sBurst.count > 1600 && sBurst.maxX > 130, `Lightning ball detonation fills target zone (${sBurst.count}, maxX=${sBurst.maxX})`);

  // Stage 5: KO (10.25..12.00s) — pure cyan/white fluff & core fade cleanly with zero muddy off-tint residue!
  const sShock = frameStats(frames[314], w, h, ox, oy);
  const sCore = frameStats(frames[333], w, h, ox, oy);
  const sEnd = frameStats(frames[360], w, h, ox, oy);
  assert.ok(sShock.count > sIdle.count * 1.4, "KO bristles before poofing");
  assert.ok(sCore.count > 250, "KO down-fluff & spinning cyan wind core visible");

  // Ensure late KO (11.50s = frame 345) only uses clean sky-cyan / pure-white palette (no warm/muddy off-tints!)
  const late = frames[345].raw;
  for (let i = 0; i < late.length; i++) {
    const c = late[i];
    if ((c >>> 24) === 0) continue;
    const rr = c & 255, gg = (c >>> 8) & 255, bb = (c >>> 16) & 255;
    assert.ok(bb >= rr && gg >= rr, `Late KO pixel (${rr},${gg},${bb}) stays pure sky-cyan/white`);
  }
  assert.equal(sEnd.count, 0, "Final frame 12.00s is 100% empty");
});
