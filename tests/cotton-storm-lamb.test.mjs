import test from "node:test";
import assert from "node:assert/strict";
import { createFrame, clearFrame, createFx } from "../src/core/index.js";
import * as lambFx from "../src/fx/critters/cotton-storm-lamb.js";
import { effects } from "../src/fx/index.js";

function stepAllFrames(seed = lambFx.meta.options.seed) {
  const [W, H] = lambFx.meta.size;
  const [ox, oy] = lambFx.meta.origin;
  const dt = 1 / lambFx.meta.fps;
  const totalFrames = Math.round(lambFx.meta.duration * lambFx.meta.fps);
  const inst = createFx(lambFx, { x: ox, y: oy, seed });
  const frame = createFrame(W, H);
  const stats = [];
  const snapshots = {};

  for (let f = 0; f <= totalFrames; f++) {
    clearFrame(frame);
    inst.draw(frame, "back");
    inst.draw(frame, "front");

    let colorPixels = 0;
    let lightPixels = 0;
    let bubbleRegion = 0;
    let rutPixels = 0;
    let supercellPixels = 0;
    let targetStormPixels = 0;
    let heroPixels = 0;
    let heroYSum = 0;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = frame.color[y * W + x];
        if ((c >>> 24) > 0) {
          colorPixels++;
          if (x >= ox - 66 && x <= ox - 18 && y >= oy - 45 && y < oy) {
            heroPixels++;
            heroYSum += y;
          }
          if (x >= ox - 24 && x <= ox - 4 && y >= oy - 44 && y <= oy - 20) bubbleRegion++;
          if (x >= ox - 60 && x <= ox + 6 && y >= oy - 2 && y <= oy + 4) rutPixels++;
          if (x >= ox - 80 && x <= ox + 160 && y >= oy - 118 && y <= oy - 35) supercellPixels++;
          if (x >= ox + 65 && x < W && y >= oy - 48 && y <= oy + 8) targetStormPixels++;
        }
        if ((frame.light[y * W + x] & 0xffffff) > 0) lightPixels++;
      }
    }

    stats.push({
      colorPixels,
      lightPixels,
      bubbleRegion,
      rutPixels,
      supercellPixels,
      targetStormPixels,
      heroCenterY: heroPixels ? heroYSum / heroPixels : 0,
    });

    if ([5, 15, 20, 105, 162, 202, 268, 334, 348, 360].includes(f)) {
      snapshots[f] = new Uint32Array(frame.color);
    }

    if (f < totalFrames) inst.update(dt);
  }

  return { stats, snapshots };
}

test("critters/cotton-storm-lamb is registered in catalog with valid ground-critter metadata", () => {
  assert.equal(effects["critters/cotton-storm-lamb"], lambFx);
  assert.equal(lambFx.meta.bg, "ground");
  assert.equal(lambFx.meta.loop, false);
  assert.equal(lambFx.meta.duration, 12.0);
  assert.equal(lambFx.meta.fps, 30);
  assert.deepEqual(lambFx.meta.size, [308, 166]);
  assert.deepEqual(lambFx.meta.origin, [100, 120]);
  assert.ok(lambFx.meta.desc.length < 180);
});

test("critters/cotton-storm-lamb renders deterministically across identical seeds", () => {
  const runA = stepAllFrames(909);
  const runB = stepAllFrames(909);
  for (const f of [5, 15, 20, 105, 162, 202, 268, 334, 348, 360]) {
    assert.deepEqual(runA.snapshots[f], runB.snapshots[f], `frame ${f} mismatch`);
  }
});

test("critters/cotton-storm-lamb sustains all 6 action states, keeps basic attack plain, and clears at 12.0s", () => {
  const { stats } = stepAllFrames();

  // Stage 1 Idle (frames 0..55): sustained hovering lamb + mini raincloud + fleece sparks
  assert.ok(stats[15].colorPixels > 320 && stats[45].colorPixels > 320, "Idle sustained across multiple hover cycles");
  assert.ok(Math.abs(stats[5].heroCenterY - stats[15].heroCenterY) > 5.5, "Idle hover has visible lift, squash and settling motion");

  // Stage 2 Eco Quirk (frames 56..130): 3 hops -> sleeping on cloud puffs + thunder bubble (~f 105) -> frizz wake (~f 116)
  assert.ok(stats[105].bubbleRegion > 70, "Inflating thunder snot-bubble visible while sleeping");
  assert.ok(stats[116].colorPixels > 450, "Frizzed wool & POP sparks active on wake-up");

  // Stage 3 Move (frames 131..193): sustained Cloud Roly-Poly rolling + raindrop & electric wheel-rut (~f 175)
  assert.ok(stats[175].rutPixels > 80, "Raindrop & crackling electric wheel-rut active behind rolling cloud-ball");

  // Stage 4 Basic Attack (frames 194..238): plain, grounded horn-butt with zero flashy far-zone VFX!
  assert.ok(stats[202].colorPixels > 300 && stats[224].colorPixels > 300, "2 plain horn-butt strikes sustained");
  assert.equal(stats[202].targetStormPixels, 0, "Basic attack stays plain with zero far-target storm clutter");

  // Stage 5 Skill Attack (frames 239..310): giant boiling cumulonimbus + dense hail & lightning storm barrage
  assert.ok(stats[268].supercellPixels > 1800, "Giant boiling cumulonimbus supercell expanded overhead");
  assert.ok(stats[268].targetStormPixels > 600 && stats[290].targetStormPixels > 600, "Sustained hail & lightning storm impacts");

  // Stage 6 KO (frames 311..360): upside-down 4-hooves-up lamb (~f 334), spreading white cloud (~f 348), clean end (f 360)
  assert.ok(stats[334].colorPixels > 320, "Upside-down 4-hooves-up singed lamb & shrunken grey cloud active");
  assert.ok(stats[348].colorPixels > 100, "Spreading white cloud & stray static sparks active");
  assert.equal(stats[360].colorPixels, 0, "Final frame at 12.0s clears cleanly to 0 color pixels");
  assert.equal(stats[360].lightPixels, 0, "Final frame at 12.0s clears cleanly to 0 light pixels");
});
