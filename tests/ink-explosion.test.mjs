import test from "node:test";
import assert from "node:assert/strict";

import { createFrame, clearFrame, createFx, composite } from "../src/core/index.js";
import { effects } from "../src/fx/index.js";
import * as inkExplosion from "../src/fx/explosions/ink-explosion.js";

const FPS = 30;
const META = inkExplosion.meta;
const [W, H] = META.size;
const [OX, OY] = META.origin;

function renderAt(t, { seed = 5, palette } = {}) {
  const inst = createFx(inkExplosion, { x: OX, y: OY, seed, ...(palette ? { palette } : {}) });
  const frame = createFrame(W, H);
  for (let i = 0; i < Math.round(t * FPS); i++) inst.update(1 / FPS);
  clearFrame(frame);
  inst.draw(frame);
  return frame;
}

const all = (f) => f.color.reduce((n, c) => n + (c ? 1 : 0), 0);
const lit = (f) => f.light.reduce((n, c) => n + (c ? 1 : 0), 0);
const inBox = (f, x0, y0, x1, y1) => {
  let n = 0;
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.floor(y1)); y++)
    for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, Math.floor(x1)); x++) if (f.color[y * W + x]) n++;
  return n;
};
const ring = (f, r0, r1) => {
  let n = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.hypot(x - OX, y - OY);
      if (d >= r0 && d <= r1 && f.color[y * W + x]) n++;
    }
  return n;
};

test("explosions/ink-explosion is registered as a one-shot ink splash on a dark stage", () => {
  assert.equal(effects["explosions/ink-explosion"], inkExplosion);
  assert.equal(META.name, "Ink explosion");
  assert.equal(META.loop, false);
  assert.equal(META.fps, 30);
  assert.deepEqual(META.size, [320, 240]);
  assert.deepEqual(META.origin, [160, 122]);
  assert.ok(META.duration > 2 && META.duration <= 6, `duration is ${META.duration}`);
  assert.ok(META.desc.length >= 12 && META.desc.length <= 180, `desc is ${META.desc.length} chars`);
  for (const tag of ["explosion", "ink", "one-shot"]) assert.ok(META.tags.includes(tag), `tags should include ${tag}`);
  // no paper: the effect is its own light, and the backdrop is only what the preview puts behind it
  assert.equal(META.bg, "dark");
});

test("explosions/ink-explosion starts from nothing: ink is drawn in, forms a bead, and only then bursts", () => {
  // 1. the stage is empty, and stays empty of ink while the dark gathers itself
  assert.equal(all(renderAt(0)), 0, "nothing is drawn at t=0");
  assert.ok(all(renderAt(0.1)) < 60, "and next to nothing in the first frames: the first motes of ink, no more");
  assert.ok(all(renderAt(0.2)) < 300, `at 0.2 s it is a scatter of motes, not a mass (got ${all(renderAt(0.2))} px)`);

  const charge = renderAt(0.5);
  assert.ok(lit(charge) > 1500, `the gathering has to be seen: light behind the bead (got ${lit(charge)} px)`);
  assert.ok(all(charge) > 200, `there should be a bead of ink by now (got ${all(charge)} px)`);
  assert.ok(all(charge) < 1400, `a bead, not a puddle (got ${all(charge)} px)`);
  // most of the ink on the stage is the bead itself: nothing has been spilled or laid down yet
  const bead = inBox(charge, OX - 22, OY - 22, OX + 22, OY + 22);
  assert.ok(bead > 280, `the bead is drawn (got ${bead} px)`);
  assert.ok(bead > all(charge) * 0.35, `the bead is most of the ink on the stage (${bead} of ${all(charge)} px)`);

  // 2. the burst: a few frames on, the ink covers several times the bead
  const burst = renderAt(0.56);
  assert.ok(all(burst) > all(charge) * 3, `the splash should blow out (${all(charge)} -> ${all(burst)})`);
  assert.ok(inBox(burst, OX - 30, OY - 30, OX + 30, OY + 30) > 1400, "the heart of the splash is a solid mass");
  assert.ok(lit(burst) > lit(charge) * 2, `and it flashes (${lit(charge)} -> ${lit(burst)} light px)`);

  // 3. the splash tears into fingers and throws droplets well clear of the heart
  const spread = renderAt(1.2);
  assert.ok(ring(spread, 60, 140) > 250, `ink is thrown clear of the heart (got ${ring(spread, 60, 140)} px)`);
  assert.ok(all(spread) > inBox(spread, OX - 50, OY - 50, OX + 50, OY + 50), "more ink is outside the heart than in it");

  // 4. it comes apart and is gone: nothing is left behind, and nothing at the duration
  const peak = renderAt(0.9);
  assert.ok(all(renderAt(2.4)) < all(peak) * 0.4, "the splash should be most of the way gone by 2.4 s");
  assert.equal(all(renderAt(3.2)), 0, "it ends empty before its duration");
  assert.equal(lit(renderAt(3.2)), 0, "and takes its light with it");
  assert.equal(all(renderAt(META.duration)), 0, "empty at the duration");
});

test("explosions/ink-explosion keeps a clean alpha: solid ink, no haze, nothing to composite over", () => {
  const peak = renderAt(0.9);
  for (let i = 0; i < peak.color.length; i++) {
    const c = peak.color[i];
    if (c) assert.equal(c >>> 24, 255, "every pixel of ink is opaque: no washes, no translucent mist");
  }
  // over a flat backdrop of the effect's own, an alpha composite is either nothing or solid ink or light
  const out = new Uint8ClampedArray(W * H * 4);
  composite(peak, out, null);
  let soft = 0, solid = 0;
  for (let i = 3; i < out.length; i += 4) {
    if (out[i] === 0) continue;
    solid++;
    if (out[i] !== 255) soft++; // the light buffer adds where it glows
  }
  assert.ok(solid > 2000, `the effect draws on a transparent frame (${solid} px)`);
  assert.ok(soft < solid * 0.4, `most of it is opaque ink, not glow (${soft} of ${solid} px soft)`);
  assert.equal(lit(renderAt(0)), 0, "there is no light before the ink starts");
});

test("explosions/ink-explosion is seeded, and takes a custom palette", () => {
  assert.deepEqual(renderAt(1.2).color, renderAt(1.2).color, "the same seed draws the same frame");

  const a = renderAt(1.2, { seed: 5 });
  const b = renderAt(1.2, { seed: 11 });
  let differs = 0;
  for (let i = 0; i < a.color.length; i++) if (a.color[i] !== b.color[i]) differs++;
  assert.ok(differs > 500, `another seed throws a different splash (${differs} px differ)`);

  const violet = renderAt(1.2, { palette: ["#14081c", "#2a1038", "#4a1c60", "#7a3c98", "#a86cc4", "#d0a0e4"] });
  let recolored = 0;
  for (let i = 0; i < a.color.length; i++) if (a.color[i] !== violet.color[i]) recolored++;
  assert.ok(recolored > 1000, `a custom palette recolors the ink (${recolored} px)`);
});
