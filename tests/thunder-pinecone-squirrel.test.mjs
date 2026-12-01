import test from "node:test";
import assert from "node:assert/strict";
import { createFrame, clearFrame, createFx } from "../src/core/index.js";
import * as squirrelFx from "../src/fx/critters/thunder-pinecone-squirrel.js";
import { effects } from "../src/fx/index.js";

function stepAllFrames(seed = squirrelFx.meta.options.seed) {
  const [W, H] = squirrelFx.meta.size;
  const [ox, oy] = squirrelFx.meta.origin;
  const dt = 1 / squirrelFx.meta.fps;
  const totalFrames = Math.round(squirrelFx.meta.duration * squirrelFx.meta.fps);
  const inst = createFx(squirrelFx, { x: ox, y: oy, seed });
  const frame = createFrame(W, H);
  const stats = [];

  for (let f = 0; f <= totalFrames; f++) {
    clearFrame(frame);
    inst.draw(frame, "back");
    inst.draw(frame, "front");

    let colorPixels = 0;
    let lightPixels = 0;
    let rutPixels = 0;
    let minX = W, maxX = -1;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = frame.color[y * W + x];
        if ((c >>> 24) > 0) {
          colorPixels++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y >= oy && y <= oy + 4 && x >= ox - 76 && x <= ox + 20) {
            rutPixels++;
          }
        }
        if ((frame.light[y * W + x] & 0xffffff) > 0) lightPixels++;
      }
    }

    stats.push({ colorPixels, lightPixels, rutPixels, minX, maxX });
    if (f < totalFrames) inst.update(dt);
  }

  return { stats, finalSnap: new Uint32Array(frame.color) };
}

test("critters/thunder-pinecone-squirrel is registered in catalog with valid ground-critter metadata", () => {
  assert.equal(effects["critters/thunder-pinecone-squirrel"], squirrelFx);
  assert.equal(squirrelFx.meta.bg, "ground");
  assert.equal(squirrelFx.meta.loop, false);
  assert.equal(squirrelFx.meta.duration, 12.0);
  assert.equal(squirrelFx.meta.fps, 30);
  assert.ok(squirrelFx.meta.desc.length < 180, "desc must stay under 180 chars");
  const ratio = squirrelFx.meta.size[0] / squirrelFx.meta.size[1];
  assert.ok(ratio < 1.72 || ratio > 1.83, `Aspect ratio ${ratio} must avoid 16:9 screen window`);
});

test("critters/thunder-pinecone-squirrel animates all 5 sustained stages and clears cleanly at 12.0s", () => {
  const { stats } = stepAllFrames();
  const idle = stats[36];          // 1.20s: Idle hugging giant golden pinecone & bobbing lightning tail
  const quirkFlash = stats[106];   // 3.53s: Instant lightning flash-step teleport catch
  const quirkNoseRub = stats[138]; // 4.60s: Sustained proud nose-rubbing
  const circusRoll = stats[210];   // 7.00s: Circus Ball-Walking + sizzling golden-lightning wheel-rut
  const gatling = stats[275];      // 9.17s: Gatling pinecone-shell barrage + Mach lines + thunder storm
  const koTopple = stats[339];     // 11.30s: Spiky rigid squirrel flat on its back + split extinguished pinecone
  const koSparks = stats[347];     // 11.57s: Golden electric spark burst dissolution
  const end = stats[360];          // 12.00s: 100% empty

  assert.ok(idle.colorPixels > 320, `Expected visible Idle squirrel & giant pinecone, got ${idle.colorPixels}`);
  assert.ok(quirkFlash.colorPixels > 550, `Expected visible Quirk flash-step bolt & catch, got ${quirkFlash.colorPixels}`);
  assert.ok(quirkNoseRub.colorPixels > 320, `Expected sustained Quirk nose-rubbing pose, got ${quirkNoseRub.colorPixels}`);
  assert.ok(circusRoll.colorPixels > 450, `Expected visible Move circus ball-walk, got ${circusRoll.colorPixels}`);
  assert.ok(circusRoll.rutPixels > 120, `Expected sizzling golden-lightning wheel-rut on floor, got ${circusRoll.rutPixels}`);
  assert.ok(gatling.colorPixels > 1200, `Expected dense Gatling barrage & thunder explosions, got ${gatling.colorPixels}`);
  assert.ok(gatling.maxX > idle.maxX + 190, `Expected Gatling barrage to reach far across target zone (${gatling.maxX} vs ${idle.maxX})`);
  assert.ok(koTopple.colorPixels > 320, `Expected visible KO stiff-topple squirrel & split pinecone, got ${koTopple.colorPixels}`);
  assert.ok(koSparks.colorPixels > 80, `Expected visible KO golden spark burst, got ${koSparks.colorPixels}`);
  assert.equal(end.colorPixels, 0, "Final frame color buffer must be 0 pixels");
  assert.equal(end.lightPixels, 0, "Final frame light buffer must be 0 pixels");
});

test("critters/thunder-pinecone-squirrel is deterministic for identical seeds", () => {
  const [W, H] = squirrelFx.meta.size;
  const [ox, oy] = squirrelFx.meta.origin;
  const dt = 1 / squirrelFx.meta.fps;

  const sampleFrame = (target) => {
    const inst = createFx(squirrelFx, { x: ox, y: oy, seed: 37 });
    const frame = createFrame(W, H);
    for (let f = 0; f <= target; f++) {
      clearFrame(frame);
      inst.draw(frame, "back");
      inst.draw(frame, "front");
      if (f < target) inst.update(dt);
    }
    return new Uint32Array(frame.color);
  };

  assert.deepEqual(sampleFrame(275), sampleFrame(275));
});
