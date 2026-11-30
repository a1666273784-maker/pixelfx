import test from "node:test";
import assert from "node:assert/strict";
import { createFrame, clearFrame, createFx } from "../src/core/index.js";
import * as flask from "../src/fx/critters/alchemy-flask.js";
import { effects } from "../src/fx/index.js";

function renderAt(seed = flask.meta.seed, extraOpts = {}) {
  const [W, H] = flask.meta.size;
  const [ox, oy] = flask.meta.origin;
  const dt = 1 / flask.meta.fps;
  const totalFrames = Math.round(flask.meta.duration * flask.meta.fps);
  const inst = createFx(flask, { x: ox, y: oy, seed, ...extraOpts });
  const frame = createFrame(W, H);
  const snapshots = new Map();

  for (let i = 0; i <= totalFrames; i++) {
    clearFrame(frame);
    inst.draw(frame, "back");
    inst.draw(frame, "front");

    let colorPixels = 0;
    let lightPixels = 0;
    let emeraldPixels = 0;
    let goldPixels = 0;
    let magentaPixels = 0;
    let crimsonPixels = 0;
    let groundAcidPixels = 0;
    let hitZonePixels = 0;
    let minX = W, maxX = -1, minY = H, maxY = -1;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = frame.color[y * W + x];
        if ((c >>> 24) > 0) {
          colorPixels++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;

          const r = c & 0xff;
          const g = (c >>> 8) & 0xff;
          const b = (c >>> 16) & 0xff;

          if (g > r + 35 && g > b + 20) emeraldPixels++;
          if (r > 180 && g > 130 && b < 110) goldPixels++;
          if (r > 140 && b > 140 && g < 120) magentaPixels++;
          if (r > 170 && g < 110 && b < 140) crimsonPixels++;
          // Acid puddles along ground around y = oy - 6 .. oy + 4, x = 55 .. 155
          if (y >= oy - 12 && y <= oy + 4 && x >= 50 && x <= 155 && g > r + 25) groundAcidPixels++;
          // Impact & laser zone to the right of bottle (x >= 180)
          if (x >= 180) hitZonePixels++;
        }
        if ((frame.light[y * W + x] & 0xffffff) > 0) lightPixels++;
      }
    }

    snapshots.set(i, {
      t: i * dt,
      colorPixels,
      lightPixels,
      emeraldPixels,
      goldPixels,
      magentaPixels,
      crimsonPixels,
      groundAcidPixels,
      hitZonePixels,
      minX,
      maxX,
      minY,
      maxY,
      width: maxX >= minX ? maxX - minX + 1 : 0,
      height: maxY >= minY ? maxY - minY + 1 : 0,
      checksum: frame.color.reduce((acc, v, idx) => (acc + v * ((idx & 7) + 1)) | 0, 0),
    });
    inst.update(dt);
  }
  return snapshots;
}

test("critters/alchemy-flask metadata, catalog registration, and clean one-shot lifecycle", () => {
  assert.equal(effects["critters/alchemy-flask"], flask);
  assert.equal(flask.meta.id, "critters/alchemy-flask");
  assert.equal(flask.meta.category, "critters");
  assert.equal(flask.meta.loop, false);
  assert.equal(flask.meta.fps, 30);
  assert.equal(flask.meta.bg, "ground");
  assert.ok(flask.meta.duration > 0 && flask.meta.duration <= 12);
  assert.ok(flask.meta.desc.length < 180);

  const snaps = renderAt();
  const fLast = snaps.get(360);
  assert.equal(fLast.colorPixels, 0, "final frame at t=12.0s must be completely empty (0 color pixels)");
  assert.equal(fLast.lightPixels, 0, "final frame at t=12.0s must be completely empty (0 light pixels)");
});

test("critters/alchemy-flask sustains all 5 distinct alchemical creature stages", () => {
  const snaps = renderAt();

  // 1. Stage 1 Idle (0.00..2.35s): levitating transparent flask with braided emerald & gold brew
  const fIdleA = snaps.get(24);
  const fIdleB = snaps.get(54);
  assert.ok(fIdleA.colorPixels > 550 && fIdleB.colorPixels > 550);
  assert.ok(fIdleA.emeraldPixels > 200 && fIdleA.goldPixels > 55, "idle displays both emerald brew and golden alchemy swirl");
  assert.ok(fIdleA.maxX < 80, "idle flask hovers cleanly on the left side of the stage");

  // 2. Stage 2 Eco Quirk (2.35..5.15s): cork pops, pink-purple skull bubbles rise & burst into starlight
  const fQuirkA = snaps.get(96);
  const fQuirkB = snaps.get(123);
  assert.ok(fQuirkA.magentaPixels > 70 && fQuirkB.magentaPixels > 70, "pink-purple skull bubbles sustain across quirk window");
  assert.ok(fQuirkB.minY < fIdleA.minY - 18, "skull bubbles & rainbow starlight rise well above the bottle neck");

  // 3. Stage 3 Move (5.15..7.55s): 4 elastic hops leaving sizzling fluorescent-green acid puddles
  const fMoveMid = snaps.get(186);
  const fMoveEnd = snaps.get(222);
  assert.ok(fMoveEnd.maxX > fIdleA.maxX + 75, "hopping flask advances ~96px across the ground");
  assert.ok(fMoveMid.groundAcidPixels > 40 && fMoveEnd.groundAcidPixels > 120, "each landing adds persistent sizzling green acid puddles");

  // 4. Stage 4 Attack (7.55..10.05s): crimson boil & swell -> sustained toxic laser torrent + poison mist blast
  const fBoil = snaps.get(242);
  const fLaserA = snaps.get(261);
  const fLaserB = snaps.get(278);
  assert.ok(fBoil.crimsonPixels > 240, "internal potion boils into berserk crimson light while swelling");
  assert.ok(fLaserA.hitZonePixels > 1500 && fLaserB.hitZonePixels > 1500, "thick toxic laser, splash whips & poison-mist blast sustain across attack");

  // 5. Stage 5 KO (10.05..12.00s): spiderweb fractures -> crystal shard shatter & emerald smoke volatilization
  const fCrack = snaps.get(314);
  const fShatter = snaps.get(330);
  const fSmokeFade = snaps.get(345);
  assert.ok(fCrack.colorPixels > 600, "pre-shatter glass flask shudders with glowing spiderweb fractures");
  assert.ok(fShatter.emeraldPixels > 800 && fShatter.width > 80, "shatter bursts crystal shards & emerald alchemical smoke cloud");
  assert.ok(fSmokeFade.colorPixels > 30 && fSmokeFade.colorPixels < fShatter.colorPixels, "smoke & shards dissipate progressively toward empty end");
});

test("critters/alchemy-flask is deterministic, seed-responsive, and supports 4-color palette overrides", () => {
  const a = renderAt(19);
  const b = renderAt(19);
  const c = renderAt(7);
  for (const fi of [0, 24, 96, 186, 242, 268, 330, 360]) {
    assert.equal(a.get(fi).checksum, b.get(fi).checksum, `frame ${fi} must be deterministic`);
  }
  assert.notEqual(a.get(268).checksum, c.get(268).checksum, "different seeds vary splash/mist patterns");

  const custom = renderAt(19, { palette: ["#091326", "#1d4c8c", "#4aa3ff", "#d8f2ff"] });
  assert.ok(custom.get(24).colorPixels > 500, "4-color custom palette renders cleanly without step-index errors");
  assert.equal(custom.get(360).colorPixels, 0);
});
