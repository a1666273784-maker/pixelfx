// Twin Reverse Hourglass Monster ("critters/twin-reverse-hourglass" — 逆流双生沙漏小怪物):
// 1. Idle (0.00..2.30s): Two separate levitating translucent crystal cones with NO glass neck connecting them; across
//    the open mid-air gap, an anti-gravity upward-spiraling double helix of radiant starlight-gold sand and dark-purple
//    void sand braids them into a mystical hourglass silhouette.
// 2. Eco Quirk (2.30..4.95s): The connecting sand stream abruptly cuts off for a full second (2.48..3.53s) — the upper
//    crystal cone drops "CLACK!" onto the lower crystal cone, radiating crisp translucent wind-chime ripple rings &
//    musical chime notes, before a high-pressure sand geyser erupts upward to blast the upper cone back into place.
// 3. Move (4.95..7.56s): Innovative "Split-Cone Sand-Tether Slingshot & Sand-Skim" gait across 3 rhythmic strides
//    (-72 -> -38 -> -4 -> +30) leveraging its glass-free anatomy: the upper crystal cone scouts forward first,
//    stretching the reverse sand helix into a taut diagonal S-tether, then snaps & reels the lower crystal cone forward
//    in a low sand-plowing skim across the ground, leaving dry granular gold-and-violet desert sand drifts & grains.
// 4. Attack (7.56..10.05s): Both crystal cones violently compress & collide inward, unleashing a clean, cohesive
//    3D gold-and-violet chrono-sandstorm with smooth unbroken gold/violet air-cleaving streamer lines ("金紫流光破空线"),
//    16 solid razor crescent quicksand scimitars ("流沙刀刃"), and 12 crisp Star-Sand Burst hit detonations ("星砂爆裂").
// 5. KO (10.05..12.00s): Both crystal cones fracture and shatter simultaneously into 38 tumbling translucent crystal
//    shards; the unbound golden sand pours down like a waterfall to pile into a sculpted dry sand dune on the floor,
//    which is then peeled and blown completely away by an invisible desert wind by 12.00s.
// Builds on ../moves/hourglass-rewind-heal.js, ../melee/_lib.js, ./quicksand-mimic.js, ../ice/_lib.js, and
// ../spawn/disintegrate.js (adapted from Sprite Fusion's open-source VFX, MIT License, Copyright (c) 2026 Hugo Duprez).
import {
  Particles,
  Lights,
  P,
  Rng,
  fit,
  flare,
  clamp,
  smooth,
  seg,
  ease,
  lerp,
  mix,
  rand,
  TAU,
  WHITE,
} from "../../core/index.js";
import { shadow } from "./_lib.js";
import { Panes } from "../ice/_lib.js";
import { swing, onSwing, smear } from "../melee/_lib.js";
import { spikes, star, brokenRing } from "../impacts/_lib.js";

export const meta = {
  name: "Twin reverse hourglass",
  desc: "Two glass-free crystal cones linked by an upward gold-violet sand helix chime on cutoff, slingshot-skim leaving dry sand drifts, unleash a blade storm, shatter, and blow away.",
  tags: ["critter", "monster", "hourglass", "sand", "crystal", "time", "sandstorm", "void", "gold", "one-shot"],
  size: [364, 192],
  origin: [128, 148],
  duration: 12.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    // 8-step Radiant Starlight Gold Sand & Chrono-Blade ramp
    palette: ["#281405", "#5c2f0c", "#9e5614", "#dc8a1e", "#fac43c", "#ffea82", "#fff9d2", "#ffffff"],
    // 7-step Deep Void-Purple Sand & Abyssal Vortex ramp
    voidSand: ["#090316", "#1d093d", "#3c1478", "#6d25c7", "#a654ff", "#daa4ff", "#f6e8ff"],
    // 8-step Translucent Astral Quartz-Crystal Cone & Shard ramp (8 steps for `Panes.draw`)
    crystal: ["#071526", "#102d4c", "#1d5584", "#368ec4", "#6ad0f8", "#b2f0ff", "#e4fbff", "#ffffff"],
    seed: 29,
  },
};

// Safe interior bounds inside [364, 192] with origin [128, 148] -> x in [-128..235], y in [-148..43]
const X_MIN = -120, X_MAX = 227, Y_MIN = -140, Y_MAX = 36;

// Stage choreography timestamps (12.00s, 360 frames — every stage sustains & loops richly!)
const T_QUIRK = 2.30;
const T_CUTOFF = 2.48;         // Reverse sand stream abruptly snaps off!
const T_CLACK = 2.72;          // Upper crystal cone drops & clacks onto lower cone -> wind-chime rings & notes!
const T_GEYSER = 3.53;         // Full 1.05s stream cutoff ends -> violent sand geyser blasts upper cone back up!
const T_QUIRK_SETTLE = 4.42;
const T_PRE_MOVE = 4.92;       // Smooth touchdown onto the desert floor to begin Split-Cone Sand-Tether strides!
const T_MOVE = 5.14;           // 3 full Split-Cone Sand-Tether Slingshot & Sand-Skim strides (5.14..7.48s)
const STRIDE_SPAN = 0.78;      // 3 strides * 0.78s = 2.34s -> ends at 7.48s
const T_ATK = 7.58;
const T_CRUSH = 7.98;          // Both cones violently crush & collide inward -> clean blade-sandstorm detonates!
const SURGE_TIMES = [8.02, 8.44, 8.86, 9.28]; // 4 sustained chrono-sandstorm & blade-volley surges!
const T_STORM_END = 9.72;
const T_KO = 10.05;
const T_SHATTER = 10.24;       // Both crystal cones shatter simultaneously into translucent crystal shards!
const T_WATERFALL_END = 10.98; // Dense golden sand waterfall finishes piling into a sculpted dry sand dune
const T_WIND0 = 11.08;         // Invisible desert wind begins peeling & blowing the sand dune away
const T_END = meta.duration;

// Spatial anchors & crystal cone dimensions
const X_IDLE = -72;
const STRIDE_DX = 34;                 // -72 -> -38 -> -4 -> +30 (X_ATK = +30)
const X_ATK = X_IDLE + 3 * STRIDE_DX; // +30
const Y_HOVER_MID = -46;              // Midpoint of hourglass in floating Idle/Quirk
const Y_ATK = -52;                    // Midpoint of hourglass in Stage 4 Attack
const CONE_H = 24.0;                  // Height of each crystal cone from flat base to pointed tip
const CONE_R_BASE = 17.5;             // Outer radius of each cone's flat base
const CONE_R_TIP = 2.2;               // Radius of each cone's pointed apex (open air between them!)
const GAP_IDLE = 24.0;                // Wide 24px glass-free air gap between the two pointed crystal tips!

// Smooth unbroken luminous ribbon line (`p.blend`, ZERO noisy stipple holes!)
function drawSmoothRibbonLine(p, x0, y0, x1, y1, colCore, colEdge, alpha = 1) {
  if (alpha <= 0.04) return;
  const dx = x1 - x0, dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist * 1.8));
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = x0 + dx * u, y = y0 + dy * u;
    if (x < X_MIN || x > X_MAX || y < Y_MIN || y > Y_MAX) continue;
    const arch = Math.sin(u * Math.PI);
    p.blend(x, y, arch > 0.45 ? colCore : colEdge, alpha * (0.55 + 0.45 * arch));
    if (arch > 0.4) p.light(x, y, colEdge, alpha * 0.28 * arch);
  }
}

// Delicate pixel-art Wind-Chime Musical Note / Crystal Chime Bell glyph ("清脆风铃声")
function drawChimeNote(p, cx, cy, isDouble, colMain, colHi, alpha) {
  if (alpha <= 0.12) return;
  const x = Math.round(cx), y = Math.round(cy);
  if (x < X_MIN + 6 || x > X_MAX - 6 || y < Y_MIN + 8 || y > Y_MAX - 4) return;

  for (let dy = 0; dy <= 1; dy++) {
    for (let dx = -1; dx <= 0; dx++) {
      p.blend(x + dx, y + dy, dx === -1 && dy === 0 ? colHi : colMain, alpha);
    }
  }
  for (let s = 0; s <= 5; s++) {
    p.blend(x, y - s, s >= 4 ? colHi : colMain, alpha);
  }
  if (isDouble) {
    p.blend(x + 1, y - 5, colHi, alpha);
    p.blend(x + 2, y - 6, colHi, alpha);
    p.blend(x + 3, y - 6, colHi, alpha);
    for (let s = 1; s <= 6; s++) p.blend(x + 3, y - s, colMain, alpha);
    for (let dy = -1; dy <= 0; dy++) {
      for (let dx = 2; dx <= 3; dx++) {
        p.blend(x + dx, y + dy, dx === 2 && dy === -1 ? colHi : colMain, alpha);
      }
    }
  } else {
    p.blend(x + 1, y - 5, colHi, alpha);
    p.blend(x + 2, y - 4, colMain, alpha);
    p.blend(x + 2, y - 3, colMain, alpha);
  }
  p.light(x + 1, y - 2, colMain, 0.30 * alpha);
}

// Render one floating translucent faceted Crystal Cone (NO glass connecting it to its twin!):
// Base center at `(bx, by)`, pointed tip at `(tx, ty)`, with squash `wScale` and optional spirit eyes on upper cone!
function drawCrystalCone(p, bx, by, tx, ty, sandFill, wScale, hasEyes, eyeMood, lookDir, crackK, flashHot, G, V, CR, t) {
  const dx = tx - bx, dy = ty - by;
  const H = Math.hypot(dx, dy) || 1;
  const ux = dx / H, uy = dy / H; // unit vector from flat base -> pointed apex
  const nx = -uy, ny = ux;        // unit perpendicular across cone width
  const rBase = CONE_R_BASE * wScale;

  const x0 = Math.max(X_MIN, Math.floor(Math.min(bx, tx) - rBase - 3));
  const x1 = Math.min(X_MAX, Math.ceil(Math.max(bx, tx) + rBase + 3));
  const y0 = Math.max(Y_MIN, Math.floor(Math.min(by, ty) - rBase - 3));
  const y1 = Math.min(Y_MAX, Math.ceil(Math.max(by, ty) + rBase + 3));

  if (sandFill > 0.08) {
    const gx = bx + ux * H * 0.32;
    const gy = by + uy * H * 0.32;
    p.glow(gx, gy, 13, G[4], 0.16 * sandFill + flashHot * 0.18);
  }

  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const rx = px - bx, ry = py - by;
      const h = rx * ux + ry * uy; // 0 at flat base -> H at pointed tip
      if (h < -1.6 || h > H + 1.2) continue;

      const u = clamp(h / H, 0, 1);
      const halfW = lerp(rBase, CONE_R_TIP, Math.pow(u, 0.88));
      const s = rx * nx + ry * ny;
      const as = Math.abs(s);

      // Engraved astral golden-crystal base rim (`h in [-1.5 .. 1.6]`)
      if (h >= -1.5 && h <= 1.6 && as <= rBase + 1.4) {
        const isCapRim = as > rBase + 0.2 || h < -0.6;
        const isGem = Math.abs(s) < 2.2 && Math.abs(h) < 0.9;
        const colCap = flashHot > 0.55
          ? WHITE
          : isGem
            ? CR[6]
            : isCapRim
              ? G[1]
              : s < -rBase * 0.25
                ? G[6]
                : s < rBase * 0.35
                  ? G[4]
                  : G[2];
        p.px(px, py, colCap);
        continue;
      }

      if (h < 0 || as > halfW + 0.6) continue;

      const edgeDist = halfW - as;
      const normS = s / Math.max(1, halfW);
      const isOuterWall = edgeDist < 1.05 || h > H - 1.1;
      const isFacetRib = Math.abs(normS + 0.36) < 0.09 || Math.abs(normS - 0.40) < 0.08;

      const wave = 0.04 * Math.sin(s * 0.45 + t * 5.5);
      const inSand = sandFill > 0.03 && edgeDist >= 1.2 && (u <= sandFill * 0.80 + wave);

      if (isOuterWall) {
        const litSide = (px - (bx + tx) * 0.5) * -0.65 + (py - (by + ty) * 0.5) * -0.75 > 0;
        const c = flashHot > 0.5 ? WHITE : litSide ? CR[6] : CR[2];
        p.px(px, py, c);
        if (litSide && edgeDist < 0.6) p.light(px, py, CR[5], 0.14);
      } else if (inSand) {
        // Granular per-pixel dry sand texture inside the crystal cone!
        const grainJitter = (rand(px + 200, py + 200, 11) - 0.5) * 0.22;
        const swirlBand = Math.sin(h * 0.42 + s * 0.28 - t * 4.2) + grainJitter;
        const isSurface = Math.abs(u - (sandFill * 0.80 + wave)) < 0.07;
        let colSand;
        if (flashHot > 0.45 || isSurface) {
          colSand = swirlBand > 0.15 ? G[6] : V[5];
        } else if (swirlBand > -0.18) {
          colSand = normS < -0.15 ? G[5] : normS < 0.35 ? G[4] : G[2];
        } else {
          colSand = normS < 0 ? V[4] : V[2];
        }
        if (isFacetRib) colSand = mix(colSand, CR[6], 0.40);
        p.px(px, py, colSand);
      } else {
        if (isFacetRib) {
          p.blend(px, py, CR[6], 0.58);
        } else {
          const glassCol = normS < -0.2 ? CR[4] : CR[2];
          p.blend(px, py, glassCol, 0.27);
        }
      }

      // Pre-shatter stress fractures racing across both crystal cones (`9.75..10.24s`)
      if (crackK > 0.04) {
        const crVal = Math.abs(Math.sin(h * 0.52 + s * 0.48) * Math.cos(h * 0.31 - s * 0.67));
        if (crVal < 0.09 * crackK) {
          p.px(px, py, crackK > 0.6 ? WHITE : CR[6]);
          p.light(px, py, G[5], 0.30 * crackK);
        }
      }
    }
  }

  // Luminous Temporal-Spirit Eyes peering from inside the upper crystal cone!
  if (hasEyes) {
    const eCenterX = bx + ux * H * 0.46 + lookDir * 1.6;
    const eCenterY = by + uy * H * 0.46;
    for (const side of [-1, 1]) {
      const ex = Math.round(eCenterX + nx * side * 4.2);
      const ey = Math.round(eCenterY + ny * side * 4.2);
      if (eyeMood === 1) {
        p.px(ex, ey, WHITE);
        p.px(ex, ey - 1, G[6]);
        p.px(ex + side, ey, CR[6]);
      } else if (eyeMood === 2) {
        p.px(ex, ey, WHITE);
        p.px(ex + side, ey - 1, G[6]);
        p.px(ex - side, ey, V[5]);
      } else {
        const blink = Math.sin(t * 2.7) > 0.94;
        if (!blink) {
          p.px(ex, ey, WHITE);
          p.px(ex, ey + 1, CR[6]);
        } else {
          p.px(ex, ey, CR[5]);
        }
      }
      p.light(ex, ey, G[5], 0.30);
    }
  }

  // Pointed crystal apex gem glint!
  p.px(Math.round(tx), Math.round(ty), WHITE);
  p.light(tx, ty, CR[5], 0.26);
}

// Render the Anti-Gravity Upward-Spiraling Double Helix of Starlight-Gold & Void-Purple Sand
// Supports BOTH vertical hover AND curved elastic S-tether stretching during Split-Cone Move (`sBow`)!
function drawReverseSandHelix(p, x0, y0, x1, y1, flowStrength, geyserBoost, sBow, t, G, V) {
  if (flowStrength <= 0.03) return;
  const dx = x1 - x0, dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  if (dist < 1.5) return;
  const ux = dx / dist, uy = dy / dist;
  const nx = -uy, ny = ux;

  const midX = (x0 + x1) * 0.5, midY = (y0 + y1) * 0.5;
  p.glow(midX, midY, 13 + geyserBoost * 8, G[4], (0.22 + geyserBoost * 0.20) * flowStrength);
  p.glow(midX, midY, 9 + geyserBoost * 5, V[4], 0.18 * flowStrength);

  const steps = Math.max(18, Math.ceil(dist * 2.5));
  // Stretch thins the helix waist slightly like a taut elastic sand-rope!
  const stretchThin = clamp(26 / Math.max(22, dist), 0.65, 1.05);
  const ampBase = (3.8 * stretchThin + geyserBoost * 3.0) * flowStrength;

  // Phase `- t * 11.2` makes waves travel strictly UPWARD from bottom cone tip (`u=0`) to top cone tip (`u=1`)!
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const waist = (0.64 + 0.56 * Math.pow(Math.abs(u - 0.5) * 2, 1.3)) * (1 + geyserBoost * 0.50 * Math.sin(u * Math.PI));
    const amp = ampBase * waist;
    const phi = u * TAU * (1.75 + Math.max(0, (dist - 24) * 0.03)) - t * (11.2 + geyserBoost * 8.5);

    // Graceful S-curve bow when Upper Cone scouts ahead of Lower Cone!
    const bowOff = sBow * Math.sin(u * TAU);
    const cx = lerp(x0, x1, u) + nx * bowOff;
    const cy = lerp(y0, y1, u) + ny * bowOff;

    const sinGold = Math.sin(phi);
    const cosGold = Math.cos(phi);
    const sinVoid = -sinGold;

    const strands = cosGold >= 0
      ? [
          { off: sinVoid * amp, isGold: false, front: false },
          { off: sinGold * amp, isGold: true, front: true },
        ]
      : [
          { off: sinGold * amp, isGold: true, front: false },
          { off: sinVoid * amp, isGold: false, front: true },
        ];

    if (geyserBoost > 0.25) {
      const rCore = geyserBoost * 1.30;
      for (let w = -rCore; w <= rCore; w += 0.6) {
        const px = Math.round(cx + nx * w), py = Math.round(cy + ny * w);
        if (px >= X_MIN && px <= X_MAX && py >= Y_MIN && py <= Y_MAX) {
          p.px(px, py, Math.abs(w) < 0.45 ? WHITE : G[6]);
        }
      }
    }

    for (const st of strands) {
      const sx = cx + nx * st.off;
      const sy = cy + ny * st.off;
      const rStrand = (st.front ? 1.45 : 1.1) * stretchThin * (1 + geyserBoost * 0.38) * flowStrength;

      for (let w = -rStrand; w <= rStrand; w += 0.5) {
        const px = Math.round(sx + nx * w);
        const py = Math.round(sy + ny * w);
        if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
        const aw = Math.abs(w) / Math.max(0.5, rStrand);
        let col;
        if (st.isGold) {
          col = aw < 0.36 ? (geyserBoost > 0.3 || st.front ? WHITE : G[6]) : aw < 0.75 ? G[5] : G[3];
        } else {
          col = aw < 0.38 ? (st.front ? V[5] : V[4]) : aw < 0.78 ? V[3] : V[1];
        }
        p.px(px, py, col);
        if (aw < 0.40) p.light(px, py, st.isGold ? G[5] : V[4], 0.16 * flowStrength);
      }
    }

    // Sparse upward-rising orbiting sand grains right beside the helix
    if (i % 4 === 0) {
      const grainU = (u + t * (1.85 + geyserBoost * 1.4)) % 1;
      const gAng = grainU * TAU * 2.4 + i;
      const gRad = amp + 2.4 + (i % 3) * 1.2 + geyserBoost * 2.5;
      const bOffG = sBow * Math.sin(grainU * TAU);
      const gx = Math.round(lerp(x0, x1, grainU) + nx * (bOffG + Math.sin(gAng) * gRad));
      const gy = Math.round(lerp(y0, y1, grainU) + ny * (bOffG + Math.sin(gAng) * gRad));
      if (gx >= X_MIN && gx <= X_MAX && gy >= Y_MIN && gy <= Y_MAX) {
        p.px(gx, gy, (i & 1) === 0 ? G[6] : V[5]);
      }
    }
  }

  // 2 subtle upward-floating anti-gravity astral sand-ringlets rising along the open-air waist!
  for (let ri = 0; ri < 2; ri++) {
    const ru = (t * 0.95 + ri * 0.5) % 1;
    const rAlpha = Math.sin(ru * Math.PI) * flowStrength * 0.65;
    if (rAlpha > 0.15) {
      const bOff = sBow * Math.sin(ru * TAU);
      const rcx = lerp(x0, x1, ru) + nx * bOff;
      const rcy = lerp(y0, y1, ru) + ny * bOff;
      const radW = (7.2 + 2.2 * Math.sin(ru * Math.PI)) * stretchThin + geyserBoost * 2.6;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU + t * 4 * (ri === 0 ? 1 : -1);
        const rxp = rcx + nx * Math.cos(a) * radW + ux * Math.sin(a) * 1.6;
        const ryp = rcy + ny * Math.cos(a) * radW + uy * Math.sin(a) * 1.6;
        if (rxp >= X_MIN && rxp <= X_MAX && ryp >= Y_MIN && ryp <= Y_MAX) {
          p.blend(rxp, ryp, (k + ri) % 2 === 0 ? G[6] : V[5], rAlpha);
        }
      }
    }
  }
}

// Authentic Dry Granular Desert Sand Drift & Plowed Mini-Dune ("干爽颗粒感金紫交错沙堆与沙痕")
// NO wet `p.glow` puddle! Renders a sculpted dry mini sand-heap pushed up by the skimming cone + loose 1px sand grains!
function drawDrySandDrift(p, spot, age, fade, G, V) {
  const pop = ease.outQuad(clamp(age / 0.14));
  const alpha = pop * fade;
  if (alpha <= 0.05) return;

  // 1. Sculpted dry mini sand-dune ridge pushed ahead (`+x`) & along the sides of the crystal rim (matte 3D sand relief!)
  for (const hp of spot.heapCols) {
    const hNow = Math.round(hp.h * pop);
    if (hNow < 1) continue;
    const px = Math.round(spot.x + hp.dx);
    const topY = Math.round(hp.baseY - hNow);
    for (let py = topY; py <= Math.round(hp.baseY); py++) {
      if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
      const isCrest = py === topY;
      const grainRand = rand(px + 300, py + 300, 19);
      const useGold = grainRand < 0.22 ? !spot.goldDom : spot.goldDom;
      let col;
      if (useGold) {
        col = isCrest ? (hp.lit ? G[5] : G[4]) : hp.lit ? (grainRand > 0.5 ? G[4] : G[3]) : (grainRand > 0.5 ? G[2] : G[1]);
      } else {
        col = isCrest ? (hp.lit ? V[4] : V[3]) : hp.lit ? (grainRand > 0.5 ? V[3] : V[2]) : V[1];
      }
      if (alpha >= 0.88) p.px(px, py, col);
      else p.blend(px, py, col, alpha);
    }
  }

  // 2. Porous dry crescent rim grains
  for (const g of spot.ridgeGrains) {
    const px = Math.round(spot.x + g.dx * pop);
    const py = Math.round(g.dy);
    if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
    const col = g.isGold ? G[g.shade] : V[g.shade];
    if (alpha >= 0.88) p.px(px, py, col);
    else p.blend(px, py, col, alpha);
  }

  // 3. Loose scattered individual 1px dry sand specks sprayed around the rim & skim wake!
  for (const sg of spot.looseGrains) {
    if (age < sg.delay) continue;
    const gPop = clamp((age - sg.delay) / 0.12);
    const px = Math.round(spot.x + lerp(sg.dx0, sg.dx, ease.outQuad(gPop)));
    const py = Math.round(sg.dy);
    if (px < X_MIN || px > X_MAX || py < Y_MIN || py > Y_MAX) continue;
    const col = sg.isGold ? G[sg.shade] : V[sg.shade];
    p.blend(px, py, col, alpha * sg.a);
  }
}

// Smooth Solid Sculpted Crescent Quicksand Scimitar Blade using `melee/_lib.js` `smear` (ZERO noisy stipple!)
// `sw.a0` is pre-wrapped to `[0..TAU)` so `u` spans cleanly `0 .. span` with bold scimitar thickness!
function drawOrbitCrescentBlade(p, sw, span, W, Ramp, alpha, half) {
  if (alpha <= 0.05) return;
  const n = Ramp.length;
  smear(
    p,
    sw,
    0,
    span,
    W,
    (uu, r, out) => {
      const v = clamp(uu / span, 0, 1); // 0 = razor tail -> 1 = needle leading tip
      const belly = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.78)), 0.65);
      const w = W * belly;
      if (w < 0.5) return;
      const q = (sw.R - r) / w; // 0 = outer razor cutting edge -> 1 = inner concave spine
      if (q < 0 || q > 1) return;

      // Crisp WHITE outer cutting bevel -> bright sculpted gold/violet sand blade -> deep inner spine!
      let ci;
      if (q < 0.24 && v > 0.18) ci = n - 1;
      else if (q < 0.52) ci = n - 2;
      else if (q < 0.80) ci = Math.max(1, n - 3);
      else ci = 1;

      out.c = Ramp[ci];
      out.a = alpha * Math.min(1, v / 0.10) * Math.min(1, (1 - v) / 0.06);
    },
    half,
  );
}

// Clean, Cohesive Star-Sand Burst Hit Result Explosion ("沙刃命中的星砂爆裂结果特效" — zero confetti clutter!)
function drawStarSandBurst(p, bx, by, age, dur, spikeSet, ringSegs, G, V, seedIdx) {
  if (age >= -0.07 && age < 0) {
    // Sleek outward-slicing sand-blade light streak striking `(bx, by)`!
    const uFly = (age + 0.07) / 0.07;
    const sx0 = lerp(X_ATK, bx, Math.max(0, uFly - 0.40));
    const sy0 = lerp(Y_ATK, by, Math.max(0, uFly - 0.40));
    const sx1 = lerp(X_ATK, bx, uFly);
    const sy1 = lerp(Y_ATK, by, uFly);
    const isGold = (seedIdx & 1) === 0;
    drawSmoothRibbonLine(p, sx0, sy0, sx1, sy1, WHITE, isGold ? G[5] : V[5], 0.95);
    return;
  }

  const u = age / dur;
  if (u < 0 || u >= 1) return;
  const fade = 1 - smooth(0.45, 1.0, u);
  const goldDom = (seedIdx & 1) === 0;

  // 1. Crisp 6-point Blade-Strike Star & Clean Unbroken Shock-Arc (`jitter = 0` — no scattered noise!)
  if (u < 0.36) {
    const us = u / 0.36;
    flare(p, bx, by, 12 * (1 - us), 0.68 * (1 - us), [WHITE, goldDom ? G[6] : V[5], goldDom ? G[4] : V[3]]);
    star(
      p,
      bx,
      by,
      spikeSet,
      0.72 + 0.62 * ease.outQuart(us),
      1 - us * 0.72,
      [V[2], V[5], G[5], WHITE],
      1 - us * 0.85,
      2.0,
    );
  }
  if (u < 0.46) {
    // 2 smooth `p.blend` crescent shock-arcs expanding around the hit (ZERO dithered stipple dots!)
    const ur = u / 0.46;
    const rad = 5 + 17 * ease.outQuart(ur);
    const syArc = by >= -8 ? 0.34 : 0.85;
    const arcAlpha = (1 - ur) * 0.82;
    for (const baseA of [0.3, Math.PI + 0.3]) {
      for (let s = 0; s <= 14; s++) {
        const a = baseA + (s / 14) * 1.45 + ur * 0.6;
        const env = Math.sin((s / 14) * Math.PI) * arcAlpha;
        const wx = bx + Math.cos(a) * rad;
        const wy = by + Math.sin(a) * rad * syArc;
        if (wx >= X_MIN + 2 && wx <= X_MAX - 2 && wy >= Y_MIN + 2 && wy <= Y_MAX - 2) {
          p.blend(wx, wy, goldDom ? G[6] : V[5], env);
        }
      }
    }
  }

  // 2. Cohesive Constellation of 8 crisp 4-point Star-Sand crystal gems (`p.blend` smooth fade, zero stipple!)
  p.glow(bx, by, 14 * (1 - u * 0.35), goldDom ? G[5] : V[4], 0.30 * fade);
  const nStars = 8;
  for (let i = 0; i < nStars; i++) {
    const a = (i / nStars) * TAU + rand(seedIdx, i, 3) * 0.32;
    const dist = (3 + 19 * ease.outQuart(u)) * (0.68 + 0.45 * rand(seedIdx, i, 7));
    const gx = Math.round(bx + Math.cos(a) * dist);
    const gy = clamp(Math.round(by + Math.sin(a) * dist * 0.82 + 10 * u * u), Y_MIN + 6, 2);
    if (gx < X_MIN + 4 || gx > X_MAX - 4) continue;

    const isGold = (i + seedIdx) % 2 === 0;
    const cBright = isGold ? G[6] : V[5];
    const cMid = isGold ? G[4] : V[4];
    const twinkle = 0.55 + 0.45 * Math.sin(age * 36 + i * 2.1);
    const sa = fade * twinkle;

    if (i % 2 === 0 && sa > 0.22) {
      // Crisp 5-pixel Star-Sand gem
      p.blend(gx - 1, gy, cBright, sa);
      p.blend(gx + 1, gy, cBright, sa);
      p.blend(gx, gy - 1, cBright, sa);
      p.blend(gx, gy + 1, cBright, sa);
      p.blend(gx, gy, WHITE, Math.min(1, sa * 1.2));
      p.light(gx, gy, cBright, 0.35 * sa);
    } else if (sa > 0.18) {
      p.blend(gx, gy, cBright, sa);
      p.blend(gx - 1, gy, cMid, sa * 0.65);
    }
  }
}

export function create(o) {
  const G = fit(o.palette, 8);
  const V = fit(o.voidSand, 7);
  const CR = fit(o.crystal, 8);
  const R = new Rng(o.seed);
  const floor = () => 0;

  const goldBladeRamp = [G[1], G[2], G[4], G[5], G[6], WHITE];
  const voidBladeRamp = [V[1], V[2], V[3], V[4], V[5], WHITE];

  const ps = new Particles({
    rng: R,
    ground: floor,
    sparks: [WHITE, G[6], G[4], V[4]],
    haze: G[4],
  });
  const lights = new Lights();
  const panes = new Panes({
    ground: floor,
    onLand: (q, x, y) => {
      if (R.chance(0.42)) {
        ps.spawn(P.SPARK, x, y - 1, R.range(-32, 32), -R.range(22, 58), R.range(0.14, 0.26), CR[6], 1);
      }
    },
  });

  const ringSegs6 = Array.from({ length: 6 }, (_, i) => ({
    a: (i / 6) * TAU + R.range(-0.1, 0.1),
    gap: R.range(0.26, 0.44),
    dr: R.range(0.04, 0.16),
    w: R.range(0.88, 1.18),
  }));

  // Stage 3 Move: Pre-build 4 Dry Granular Desert Sand Drifts & Plowed Mini-Dunes ("干爽沙砾质感的金紫交错沙印")
  // Each spot has dry wind-rippled mini sand-heaps + porous crescent rim grains + scattered 1px dry sand specks!
  const sandDriftSpots = [
    { x: X_IDLE, tBorn: T_PRE_MOVE + 0.18, goldDom: true, hasWake: false },
    { x: X_IDLE + STRIDE_DX, tBorn: T_MOVE + 0.64 * STRIDE_SPAN, goldDom: false, hasWake: true },
    { x: X_IDLE + 2 * STRIDE_DX, tBorn: T_MOVE + 1.64 * STRIDE_SPAN, goldDom: true, hasWake: true },
    { x: X_ATK, tBorn: T_MOVE + 2.64 * STRIDE_SPAN, goldDom: false, hasWake: true },
  ].map((sp) => {
    // 2 small dry pyramidal sand heaps pushed up on the left & forward-right rim of the crystal cone (`height 2..4px`)
    const heapCols = [];
    for (const [cxOff, hw, maxH, baseY] of [[11.5, 6.5, 3.8, 1.5], [-10.5, 5.0, 2.8, 2.0]]) {
      for (let d = -Math.ceil(hw); d <= Math.ceil(hw); d++) {
        const u = Math.abs(d) / hw;
        if (u >= 1) continue;
        const h = maxH * (1 - u * u) + (R.chance(0.3) ? -0.5 : 0);
        if (h >= 0.9) {
          heapCols.push({ dx: cxOff + d, baseY, h, lit: d <= 0 });
        }
      }
    }

    const ridgeGrains = [];
    // Porous crescent sand-rim around the crystal cone's circular edge (center stays open bare stone!)
    for (let i = 0; i < 58; i++) {
      const ang = R.chance(0.62) ? R.range(-1.35, 1.35) : R.range(0, TAU);
      const radSpread = R.range(0.80, 1.12);
      const dx = Math.cos(ang) * 15.6 * radSpread + (Math.cos(ang) > 0 ? R.range(0, 2.4) : 0);
      const dy = 1.2 + Math.sin(ang) * 3.0 * radSpread;
      const isGold = sp.goldDom ? R.chance(0.76) : R.chance(0.24);
      const shade = dy < 0.8
        ? (isGold ? R.pick([5, 4, 4]) : R.pick([4, 3]))
        : (isGold ? R.pick([4, 3, 2, 1]) : R.pick([3, 2, 1]));
      ridgeGrains.push({ dx, dy, isGold, shade });
    }

    const looseGrains = [];
    // Scattered individual 1px sand grains sprayed around the outer rim + along the `-x` skim path!
    for (let i = 0; i < 48; i++) {
      const inWake = sp.hasWake && i < 20;
      const dx = inWake
        ? -R.range(14, STRIDE_DX - 4)
        : Math.cos(R.range(0, TAU)) * R.range(16.8, 23.5) + R.range(-1, 3.0);
      const dy = inWake
        ? R.range(-0.4, 3.5)
        : 1.2 + Math.sin(R.range(0, TAU)) * R.range(3.0, 5.0);
      const isGold = (i % 4 === 0) ? !sp.goldDom : sp.goldDom;
      const shade = isGold ? R.pick([5, 4, 3, 2]) : R.pick([4, 3, 2]);
      looseGrains.push({
        dx0: dx * 0.55,
        dx,
        dy,
        delay: R.range(0, 0.08),
        a: R.range(0.65, 1.0),
        isGold,
        shade,
      });
    }
    return { ...sp, heapCols, ridgeGrains, looseGrains };
  });

  // Stage 4 Attack: 10 Smooth Translucent Vortex Wind-Veils (`p.blend`, replaces noisy stippled dust bands!)
  const vortexVeils = Array.from({ length: 10 }, (_, i) => ({
    ang0: (i / 10) * TAU,
    r: 30 + (i % 5) * 11.5,
    sy: R.range(0.28, 0.48),
    rot: R.range(-0.22, 0.22),
    yOff: lerp(-30, 28, i / 9),
    omega: R.range(6.5, 9.5),
    span: R.range(1.1, 1.65),
    isGold: i % 2 === 0,
  }));

  // Stage 4 Attack: 18 Sleek Unbroken Gold & Violet Air-Cleaving Streamer Ribbons ("流沙风暴旋转时的金紫流光破空线")
  const stormStreamers = Array.from({ length: 18 }, (_, i) => ({
    ang0: (i / 18) * TAU,
    r: 28 + (i % 6) * 11.5 + R.range(-2, 2),
    sy: R.range(0.26, 0.58),
    tilt: R.range(-0.36, 0.36),
    yOff: lerp(-32, 30, (i % 9) / 8),
    omega: R.range(8.8, 13.2) * (i % 4 === 0 ? -1 : 1),
    arcSpan: R.range(0.75, 1.25),
    isGold: i % 2 === 0,
  }));

  // Stage 4 Attack: 20 Bold, Razor-Sharp Crescent Quicksand Scimitar Blades ("数十道锋利的流沙刀刃高速旋转切割")
  const sandBlades = Array.from({ length: 20 }, (_, i) => ({
    ang0: (i / 20) * TAU + R.range(-0.08, 0.08),
    rOrbit: 26 + (i % 5) * 13.5 + R.range(-2, 2),
    sy: R.range(0.45, 0.72),
    rot: R.range(-0.36, 0.36),
    yOff: lerp(-28, 26, (i % 10) / 9),
    omega: R.range(7.8, 11.5) * (i % 3 === 0 ? -1 : 1),
    span: R.range(0.62, 0.88),
    W: R.range(6.2, 8.8),
    isGold: i % 2 === 0,
  }));

  // Stage 4 Attack: 12 Focused, Clean Star-Sand Burst Hit Detonations ("沙刃命中的星砂爆裂结果特效")
  const starBursts = Array.from({ length: 12 }, (_, i) => {
    const wave = Math.floor(i / 3);
    const slot = i % 3;
    const t0 = SURGE_TIMES[Math.min(3, wave)] + slot * 0.095 + R.range(0, 0.02);
    const baseAngs = [
      [-2.72, 0.22, 1.22],
      [-0.45, 2.85, 1.92],
      [-2.48, -0.25, 1.15],
      [0.36, 2.68, 1.98],
    ][wave];
    const ang = baseAngs[slot] + R.range(-0.08, 0.08);
    const rad = R.range(68, 96);
    const isFloorHit = slot === 2;
    return {
      t0,
      dur: R.range(0.38, 0.48),
      bx: clamp(X_ATK + Math.cos(ang) * rad * 1.04, X_MIN + 22, X_MAX - 22),
      by: isFloorHit ? -2 : clamp(Y_ATK + Math.sin(ang) * rad * 0.56, Y_MIN + 22, -12),
      spikeSet: spikes(R, 6, ang, { len: [11, 19], w: [1.3, 1.9], fwd: 0.72, back: 0.42, jag: 0.50 }),
    };
  });

  // Stage 5 KO: 360 Unbound Waterfall Sand Grains pouring down like a golden curtain (`10.24..10.98s`)
  const waterfallGrains = Array.from({ length: 360 }, (_, i) => {
    const fromUpper = i < 200;
    const coneFrac = R.range(0, 1);
    const halfSpan = lerp(CONE_R_BASE * 0.95, 3.0, coneFrac);
    const xRel = R.range(-halfSpan, halfSpan);
    const yStart = fromUpper
      ? lerp(-86, -60, coneFrac) + R.range(-2, 2)
      : lerp(-12, -38, coneFrac) + R.range(-2, 2);
    return {
      delay: R.range(0, 0.24) + Math.max(0, (-yStart - 14) / 340),
      x0: X_ATK + xRel,
      y0: yStart,
      vx: xRel * R.range(-0.15, 0.45) + R.range(-6, 6),
      vy0: R.range(16, 64),
      g: R.range(480, 720),
      isGold: i % 5 !== 0,
      bright: R.chance(0.32),
    };
  });

  // Stage 5 KO: Sculpted Dry Desert Sand Dune + 240 Wind-Blown Erosion Sand Grains
  const MOUND_HW = 32;
  const MOUND_H = 15.5;
  const moundHeightAt = (dx) => {
    const norm = dx / MOUND_HW;
    if (Math.abs(norm) >= 1) return 0;
    const u = norm < 0 ? Math.abs(norm) * 0.96 : norm * 1.03;
    if (u >= 1) return 0;
    return MOUND_H * Math.pow(1 - Math.pow(u, 1.55), 1.32);
  };

  const windGrains = Array.from({ length: 240 }, (_, i) => {
    const dx = R.range(-MOUND_HW * 0.94, MOUND_HW * 0.94);
    const hMax = moundHeightAt(dx);
    const dy = -R.range(0.4, Math.max(1.2, hMax));
    const peelOrder = clamp((dx + MOUND_HW) / (2 * MOUND_HW) * 0.66 + (1 + dy / MOUND_H) * 0.34 + R.range(-0.07, 0.07));
    const tLaunch = lerp(T_WIND0 + 0.02, T_WIND0 + 0.48, peelOrder);
    const life = clamp(R.range(0.32, 0.54), 0.16, T_END - 0.07 - tLaunch);
    return {
      x0: X_ATK + dx,
      y0: dy,
      tLaunch,
      life,
      vx: R.range(85, 185),
      vy: -R.range(6, 42),
      swirlFreq: R.range(9, 16),
      swirlAmp: R.range(2.2, 6.0),
      ph: R.range(0, TAU),
      isGold: i % 5 !== 0,
    };
  });

  // Simulation state triggers
  let t = 0;
  let idleAcc = 0;
  let skimAcc = 0;
  let stormMoteAcc = 0;
  let firedCutoff = false;
  let firedClack = false;
  let firedGeyser = false;
  const firedSkimStops = [false, false, false];
  let firedCrush = false;
  let firedShatter = false;

  return {
    update(dt) {
      t += dt;

      // Ambient rising anti-gravity stardust motes in Idle & Quirk
      if (t < T_PRE_MOVE && !(t >= T_CUTOFF && t < T_GEYSER)) {
        idleAcc += dt * (t >= T_GEYSER && t < T_QUIRK_SETTLE ? 32 : 7);
        while (idleAcc >= 1) {
          idleAcc -= 1;
          ps.spawn(
            P.MOTE,
            X_IDLE + R.range(-12, 12),
            Y_HOVER_MID + R.range(-16, 18),
            R.range(-12, 12),
            -R.range(22, 54),
            R.range(0.40, 0.70),
            R.chance(0.7) ? G[6] : V[5],
            R.range(0.7, 1.0),
          );
        }
      }

      // Stage 2 Quirk: Cutoff sputter, Clack chime glints, & Geyser fountain burst!
      if (!firedCutoff && t >= T_CUTOFF) {
        firedCutoff = true;
        for (let i = 0; i < 8; i++) {
          ps.spawn(P.GRIT, X_IDLE + R.range(-3, 3), Y_HOVER_MID + R.range(-8, 8), R.range(-42, 42), R.range(-12, 22), R.range(0.14, 0.24), i % 2 ? G[5] : V[4], 1);
        }
      }
      if (!firedClack && t >= T_CLACK) {
        firedClack = true;
        lights.add(X_IDLE, Y_HOVER_MID + 10, 34, CR[6], 0.50, 0.26);
        for (let i = 0; i < 10; i++) {
          const a = R.range(0, TAU), sp = R.range(30, 82);
          ps.spawn(P.STAR, X_IDLE, Y_HOVER_MID + 10, Math.cos(a) * sp, Math.sin(a) * sp - 10, R.range(0.28, 0.46), i % 2 ? CR[6] : G[6], R.range(0.8, 1.2));
        }
      }
      if (!firedGeyser && t >= T_GEYSER) {
        firedGeyser = true;
        lights.add(X_IDLE, Y_HOVER_MID, 42, G[5], 0.54, 0.28);
        for (let i = 0; i < 20; i++) {
          const a = -Math.PI * 0.5 + R.range(-0.52, 0.52), sp = R.range(68, 165);
          ps.spawn(P.SPARK, X_IDLE + R.range(-3, 3), Y_HOVER_MID + 10, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.22, 0.42), i % 3 === 0 ? V[5] : G[6], 1);
        }
      }

      // Stage 3 Move: Dry saltating desert sand spray (`P.GRIT`) kicked up as the Lower Cone skims across the floor!
      if (t >= T_MOVE && t < T_MOVE + 3 * STRIDE_SPAN) {
        const moveAge = t - T_MOVE;
        const si = Math.min(2, Math.floor(moveAge / STRIDE_SPAN));
        const uS = (moveAge - si * STRIDE_SPAN) / STRIDE_SPAN;
        const xStart = X_IDLE + si * STRIDE_DX;
        const xEnd = xStart + STRIDE_DX;

        if (uS >= 0.40 && uS <= 0.78) {
          // Lower Cone is skimming rapidly along the desert floor! Spray dry `P.GRIT` sand grains behind & ahead!
          const uSkim = seg(uS, 0.40, 0.78);
          const curBotX = lerp(xStart, xEnd, ease.outBack(uSkim, 1.12));
          skimAcc += dt * 42;
          while (skimAcc >= 1) {
            skimAcc -= 1;
            const isGold = R.chance(0.72);
            ps.spawn(
              P.GRIT,
              curBotX + R.range(-12, 14),
              -1,
              R.range(-48, -14),
              -R.range(18, 56),
              R.range(0.22, 0.42),
              isGold ? R.pick([G[5], G[4], G[3]]) : R.pick([V[4], V[3]]),
              1,
            );
          }
        }

        const tStop = T_MOVE + (si + 0.72) * STRIDE_SPAN;
        if (!firedSkimStops[si] && t >= tStop) {
          firedSkimStops[si] = true;
          // Crisp forward dry sand-plow spray (`P.GRIT` — bounces on floor like real sand grains!)
          for (let k = 0; k < 14; k++) {
            const fwd = R.chance(0.72) ? 1 : -1;
            ps.spawn(
              P.GRIT,
              xEnd + fwd * R.range(6, 15),
              -1,
              fwd * R.range(20, 68),
              -R.range(18, 58),
              R.range(0.24, 0.46),
              (k + si) % 3 === 0 ? V[4] : R.pick([G[5], G[4], G[3]]),
              1,
            );
          }
        }
      }

      // Stage 4 Attack: Clean crush flash + very sparse, cohesive rising motes (NO noisy confetti spam!)
      if (!firedCrush && t >= T_CRUSH) {
        firedCrush = true;
        lights.add(X_ATK, Y_ATK, 72, G[5], 0.50, 0.26);
        lights.add(X_ATK, Y_ATK, 44, V[4], 0.42, 0.24);
      }
      if (t >= T_CRUSH && t < T_STORM_END) {
        stormMoteAcc += dt * 7;
        while (stormMoteAcc >= 1) {
          stormMoteAcc -= 1;
          const a = R.range(0, TAU), rad = R.range(24, 68);
          ps.spawn(
            P.MOTE,
            X_ATK + Math.cos(a) * rad,
            clamp(Y_ATK + Math.sin(a) * rad * 0.48, Y_MIN + 16, -6),
            -Math.sin(a) * 45,
            -R.range(18, 38),
            R.range(0.24, 0.42),
            R.chance(0.6) ? G[5] : V[5],
            0.9,
          );
        }
      }

      // Stage 5 KO: Simultaneous Shatter of BOTH Crystal Cones into 38 Translucent `Panes` Shards!
      if (!firedShatter && t >= T_SHATTER) {
        firedShatter = true;
        lights.add(X_ATK, -72, 48, CR[6], 0.56, 0.24);
        lights.add(X_ATK, -24, 48, CR[6], 0.56, 0.24);
        for (const coneCY of [-72, -24]) {
          for (let i = 0; i < 19; i++) {
            const sc = i < 7 ? R.range(5.4, 7.8) : R.range(3.2, 5.2);
            const pts = i % 2 === 0
              ? [[0, -sc * 0.9], [sc * 0.65, sc * 0.45], [-sc * 0.62, sc * 0.55]]
              : [[0, -sc * 0.85], [sc * 0.58, 0], [0, sc * 0.80], [-sc * 0.58, 0.1]];
            const a = R.range(0, TAU);
            const sp = R.range(52, 152);
            const ox = Math.cos(a) * R.range(3, 14);
            const oy = Math.sin(a) * R.range(3, 10);
            panes.add({
              pts,
              x: X_ATK + ox,
              y: coneCY + oy,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp * 0.70 - R.range(24, 72),
              a: R.range(0, TAU),
              va: R.range(-12, 12),
              f: R.range(0, Math.PI),
              vf: R.range(7, 15),
              lit: R.range(0.45, 1.0),
              g: 0.74,
              drag: 0.45,
              bounce: 0.38,
              life: R.range(0.84, 1.24),
            });
          }
        }
      }

      panes.update(dt);
      ps.update(dt);
      lights.update(dt);
    },

    drawBack(p, tt) {
      if (tt >= T_END) return;

      // 1. Ground shadow beneath the hourglass / dune
      if (tt < T_WIND0 + 0.46) {
        let shX = X_IDLE, shRx = 18, shRy = 3.8, shA = 0.44;
        if (tt >= T_MOVE && tt < T_ATK) {
          const uAll = clamp((tt - T_MOVE) / (3 * STRIDE_SPAN));
          shX = lerp(X_IDLE, X_ATK, uAll);
          shRx = 20;
        } else if (tt >= T_ATK && tt < T_KO) {
          shX = X_ATK;
          const stormK = smooth(T_CRUSH - 0.05, T_CRUSH + 0.12, tt) * (1 - smooth(T_STORM_END - 0.15, T_STORM_END + 0.1, tt));
          shRx = lerp(19, 60, stormK);
          shRy = lerp(3.8, 7.2, stormK);
        } else if (tt >= T_KO) {
          shX = X_ATK;
          const windFade = 1 - smooth(T_WIND0, T_WIND0 + 0.46, tt);
          shRx = 28 * windFade;
          shA = 0.44 * windFade;
        }
        if (shRx > 1) shadow(p, shX, 2, shRx, shRy, V[0], shA);
      }

      // 2. Stage 3 Move: Dry Granular Gold & Violet Sand Drifts & Scattered Sand Grains on the Floor!
      if (tt >= T_PRE_MOVE + 0.16 && tt < 8.45) {
        const driftFade = 1 - smooth(7.92, 8.42, tt);
        for (const spot of sandDriftSpots) {
          if (tt >= spot.tBorn) {
            drawDrySandDrift(p, spot, tt - spot.tBorn, driftFade, G, V);
          }
        }
      }

      // 3. Stage 4 Attack (FAR HALF `sin < 0` in `drawBack` — clean, smooth 3D depth, ZERO noisy dots!):
      if (tt >= T_CRUSH && tt < T_STORM_END + 0.18) {
        const stormIn = ease.outQuart(clamp((tt - T_CRUSH) / 0.15));
        const stormOut = 1 - smooth(T_STORM_END - 0.16, T_STORM_END + 0.18, tt);
        const stormK = stormIn * stormOut;

        // Silky-smooth translucent hourglass cyclone funnel column (`p.blend` radial falloff — ZERO checkerboard dots!)
        for (let py = -94; py <= 0; py += 1) {
          const uH = clamp((-py) / 94);
          const waist = 0.45 + 0.62 * Math.pow(Math.abs(uH - 0.50) * 2, 1.3);
          const hw = 40 * waist * stormK;
          if (hw < 2) continue;
          const cxScan = X_ATK + Math.sin(uH * 5.0 - tt * 13) * 4.5 * stormK;
          const bandMix = 0.5 + 0.5 * Math.sin(uH * 10 - tt * 14);
          const col = bandMix > 0.5 ? G[3] : V[2];
          const peakA = (0.15 + 0.09 * Math.sin(uH * Math.PI)) * stormK;
          const xL = Math.max(X_MIN, Math.floor(cxScan - hw));
          const xR = Math.min(X_MAX, Math.ceil(cxScan + hw));
          for (let px = xL; px <= xR; px++) {
            const q = (px - cxScan) / hw;
            const falloff = 1 - q * q;
            if (falloff > 0.04) p.blend(px, py, col, peakA * falloff);
          }
        }

        // Smooth translucent vortex wind-veils (`p.blend`, far half)
        for (const vv of vortexVeils) {
          const sw = swing({ cx: X_ATK, cy: Y_ATK + vv.yOff * stormK, R: vv.r * stormK, sy: vv.sy, rot: vv.rot, a0: vv.ang0 + vv.omega * (tt - T_CRUSH), dir: -1 });
          const col = vv.isGold ? G[4] : V[3];
          for (let s = 0; s <= 24; s++) {
            const u = (s / 24) * vv.span;
            const g = sw.a0 + sw.dir * u;
            if (Math.sin(g) >= 0) continue;
            const [wx, wy] = onSwing(sw, sw.R, u);
            if (wy > 2 || wy < Y_MIN + 8) continue;
            const env = Math.sin((s / 24) * Math.PI) * 0.24 * stormK;
            p.blend(wx, wy, col, env);
            p.blend(wx, wy + 1, col, env * 0.7);
          }
        }

        // Far-half Sleek Unbroken Gold & Violet Air-Cleaving Streamer Ribbons (`sin(ang) < 0`)
        for (const st of stormStreamers) {
          const dir = st.omega >= 0 ? 1 : -1;
          const headA = st.ang0 + st.omega * (tt - T_CRUSH);
          if (Math.sin(headA) >= 0) continue;
          const r = st.r * stormK;
          const cTilt = Math.cos(st.tilt), sTilt = Math.sin(st.tilt);
          const segSteps = 10;
          let prevX = 0, prevY = 0;
          for (let s = 0; s <= segSteps; s++) {
            const a = headA - dir * (s / segSteps) * st.arcSpan;
            const lx = Math.cos(a) * r, ly = Math.sin(a) * r * st.sy;
            const wx = X_ATK + lx * cTilt - ly * sTilt;
            const wy = clamp(Y_ATK + st.yOff * stormK + lx * sTilt + ly * cTilt, Y_MIN + 8, 3);
            if (s > 0) {
              drawSmoothRibbonLine(
                p,
                prevX,
                prevY,
                wx,
                wy,
                st.isGold ? G[6] : V[5],
                st.isGold ? G[4] : V[3],
                (1 - s / segSteps) * stormK * 0.72,
              );
            }
            prevX = wx;
            prevY = wy;
          }
        }

        // Far-half Solid Sculpted Crescent Quicksand Scimitar Blades (`half = -1`)
        for (const sb of sandBlades) {
          const dir = sb.omega >= 0 ? 1 : -1;
          const tailA = ((sb.ang0 + sb.omega * (tt - T_CRUSH) - dir * sb.span) % TAU + TAU) % TAU;
          const sw = swing({
            cx: X_ATK,
            cy: clamp(Y_ATK + sb.yOff * stormK, Y_MIN + 18, -10),
            R: sb.rOrbit * stormK,
            sy: sb.sy,
            rot: sb.rot,
            a0: tailA,
            dir,
          });
          drawOrbitCrescentBlade(p, sw, sb.span, sb.W * 0.88, sb.isGold ? goldBladeRamp : voidBladeRamp, 0.82 * stormK, -1);
        }
      }

      ps.draw(p, "back");
    },

    draw(p, tt) {
      if (tt >= T_END) return;

      lights.draw(p);

      // =========================================================================
      // STAGES 1–4 & KO PRE-SHATTER (0.00 .. 10.24s):
      // TWIN FLOATING CRYSTAL CONES + ANTI-GRAVITY REVERSE DUAL-SAND HELIX
      // =========================================================================
      if (tt < T_SHATTER) {
        // Independent coordinates & orientations for Upper Cone (`top`) and Lower Cone (`bot`)!
        // Because NO glass connects them, Upper Cone can scout ahead & reel Lower Cone forward in Stage 3!
        let topBaseX = X_IDLE, topBaseY = Y_HOVER_MID - (GAP_IDLE * 0.5 + CONE_H);
        let topTilt = 0; // tilt around vertical: + leans top cone's pointed tip backward / head forward
        let botBaseX = X_IDLE, botBaseY = Y_HOVER_MID + (GAP_IDLE * 0.5 + CONE_H);
        let botTilt = 0;
        let coneHScale = 1.0;
        let coneWScale = 1.0;
        let topSand = 0.44;
        let botSand = 0.50;
        let flowStrength = 1.0;
        let geyserBoost = 0.0;
        let sBow = 0.0;
        let crackK = 0.0;
        let flashHot = 0.0;
        let eyeMood = 0;
        let lookDir = 0;

        if (tt < T_QUIRK) {
          // STAGE 1 IDLE (0.00..2.30s): 3 gentle counter-breathing anti-gravity float cycles!
          const ph = (tt / T_QUIRK) * TAU * 3;
          const cy = Y_HOVER_MID + Math.sin(ph) * 2.8;
          const gap = GAP_IDLE + Math.sin(ph - 0.8) * 2.4;
          const sway = Math.sin(ph * 0.5) * 0.045;
          topBaseX = X_IDLE + Math.sin(sway) * (gap * 0.5 + CONE_H);
          topBaseY = cy - Math.cos(sway) * (gap * 0.5 + CONE_H);
          botBaseX = X_IDLE - Math.sin(sway) * (gap * 0.5 + CONE_H);
          botBaseY = cy + Math.cos(sway) * (gap * 0.5 + CONE_H);
          topTilt = sway;
          botTilt = sway;
          topSand = 0.46 + 0.08 * Math.sin(ph);
          botSand = 0.50 - 0.08 * Math.sin(ph);
        } else if (tt < T_PRE_MOVE) {
          // STAGE 2 ECO QUIRK (2.30..4.92s):
          // Cutoff for 1.05s (2.48..3.53s) -> Upper Cone drops "CLACK!" onto Lower Cone + Wind-Chime rings/notes -> Geyser!
          const cy = Y_HOVER_MID + Math.sin(tt * 2.6) * 1.3;
          let gap = GAP_IDLE;
          let lowerShift = 0;
          let upperAskew = 0;

          if (tt < T_CUTOFF) {
            const u = seg(tt, T_QUIRK, T_CUTOFF);
            flowStrength = (Math.floor(u * 6) % 2 === 0) ? 1 - u * 0.5 : 0.22;
            gap = GAP_IDLE + u * 1.5;
            eyeMood = 1;
          } else if (tt < T_CLACK) {
            flowStrength = 0;
            eyeMood = 1;
            const uDrop = seg(tt, T_CUTOFF + 0.05, T_CLACK);
            gap = GAP_IDLE * (1 - ease.inQuad(uDrop));
            topSand = 0.48;
            botSand = 0.48;
          } else if (tt < T_GEYSER) {
            flowStrength = 0;
            eyeMood = 1;
            const ageC = tt - T_CLACK;
            const hop1 = ageC < 0.18 ? Math.sin((ageC / 0.18) * Math.PI) * 5.4 : 0;
            const hop2 = ageC >= 0.18 && ageC < 0.32 ? Math.sin(((ageC - 0.18) / 0.14) * Math.PI) * 2.2 : 0;
            gap = hop1 + hop2;
            upperAskew = 0.17 * Math.exp(-ageC * 2.2) * Math.cos(ageC * 18);
            lowerShift = ageC < 0.10 ? Math.sin((ageC / 0.10) * Math.PI) * 2.2 : 0;
            flashHot = smooth(T_GEYSER - 0.18, T_GEYSER, tt) * 0.52;
            topSand = 0.46;
            botSand = 0.52;
          } else if (tt < T_QUIRK_SETTLE) {
            const uG = seg(tt, T_GEYSER, T_QUIRK_SETTLE);
            flowStrength = 1.0;
            geyserBoost = (1 - smooth(0.38, 1.0, uG)) * 1.45;
            gap = lerp(0, GAP_IDLE, ease.outBack(clamp(uG / 0.60), 2.15));
            upperAskew = Math.sin(uG * TAU * 2) * 0.12 * (1 - uG);
            flashHot = (1 - clamp(uG / 0.25)) * 0.45;
            topSand = lerp(0.36, 0.54, uG);
            botSand = lerp(0.56, 0.44, uG);
          } else {
            const uS = seg(tt, T_QUIRK_SETTLE, T_PRE_MOVE);
            gap = GAP_IDLE + Math.sin(uS * TAU) * 1.4;
            topSand = 0.50;
            botSand = 0.46;
          }

          botBaseX = X_IDLE;
          botBaseY = cy + gap * 0.5 + lowerShift + CONE_H;
          const aTipY = cy - gap * 0.5;
          topTilt = upperAskew;
          topBaseX = X_IDLE + Math.sin(upperAskew) * CONE_H;
          topBaseY = aTipY - Math.cos(upperAskew) * CONE_H;
        } else if (tt < T_MOVE) {
          // Smooth touchdown onto the desert floor (`botBaseY -> 0`) right before Split-Cone Stride #1!
          const uT = seg(tt, T_PRE_MOVE, T_MOVE);
          const gap = lerp(GAP_IDLE, 20.0, ease.inOutQuad(uT));
          botBaseX = X_IDLE;
          botBaseY = lerp(Y_HOVER_MID + GAP_IDLE * 0.5 + CONE_H, 0, ease.inQuad(uT));
          topBaseX = X_IDLE;
          topBaseY = botBaseY - (2 * CONE_H + gap);
          lookDir = uT;
        } else if (tt < T_ATK) {
          // =========================================================================
          // STAGE 3 MOVE (5.14..7.58s): INNOVATIVE "SPLIT-CONE SAND-TETHER SLINGSHOT & SAND-SKIM"
          // Because NO glass connects the cones, Upper Cone scouts +34px ahead stretching the
          // reverse sand helix into a taut diagonal S-tether, then snaps & reels Lower Cone
          // skimming across the desert floor (`y = 0`), plowing dry granular sand drifts!
          // =========================================================================
          const moveAge = tt - T_MOVE;
          const totalMove = 3 * STRIDE_SPAN;
          lookDir = 1.4;

          if (moveAge <= totalMove) {
            const si = Math.min(2, Math.floor(moveAge / STRIDE_SPAN));
            const uS = (moveAge - si * STRIDE_SPAN) / STRIDE_SPAN; // 0..1 per stride
            const xStart = X_IDLE + si * STRIDE_DX;
            const xEnd = xStart + STRIDE_DX;

            if (uS < 0.42) {
              // Beat 1: Upper Cone glides & lunges forward (`xStart -> xEnd`), stretching the diagonal sand tether!
              const uScout = uS / 0.42;
              topBaseX = lerp(xStart, xEnd, ease.outCubic(uScout));
              topBaseY = -68 - Math.sin(uScout * Math.PI) * 9.5;
              topTilt = Math.sin(uScout * Math.PI) * 0.24 + 0.06 * uScout;

              // Lower Cone stays planted on the floor, trembling slightly as sand-tether tension builds!
              const tension = smooth(0.55, 1.0, uScout);
              botBaseX = xStart + tension * 2.0 + Math.sin(tt * 65) * 0.8 * tension;
              botBaseY = 0;
              botTilt = tension * 0.12;
              sBow = Math.sin(uScout * Math.PI) * 5.2;
              topSand = lerp(0.42, 0.58, uScout);
              botSand = lerp(0.54, 0.38, uScout);
            } else if (uS < 0.80) {
              // Beat 2: Taut Reverse-Sand Tether SNAPS bright & reels Lower Cone skimming rapidly across the sand!
              const uReel = seg(uS, 0.42, 0.80);
              topBaseX = xEnd + Math.sin(uReel * Math.PI) * 2.2;
              topBaseY = -68 + Math.sin(uReel * Math.PI) * 3.5;
              topTilt = (1 - uReel) * 0.10 - Math.sin(uReel * Math.PI) * 0.08;

              // Snappy slingshot skim with slight pendulum overshoot (`ease.outBack`), skimming 0..3.5px off the sand!
              botBaseX = lerp(xStart + 2.0, xEnd, ease.outBack(uReel, 1.15));
              botBaseY = -Math.sin(uReel * Math.PI) * 3.2;
              botTilt = -Math.sin(uReel * Math.PI) * 0.26; // aerodynamic skim tilt!
              sBow = -Math.sin(uReel * Math.PI) * 3.4;
              geyserBoost = Math.sin(uReel * Math.PI) * 0.65;
              flashHot = (1 - clamp(uReel / 0.35)) * 0.32;
              topSand = lerp(0.58, 0.44, uReel);
              botSand = lerp(0.38, 0.52, uReel);

              // Sleek horizontal speed-skim sand-wind lines behind the skimming Lower Cone!
              const skimAlpha = Math.sin(uReel * Math.PI) * 0.78;
              drawSmoothRibbonLine(p, botBaseX - 24, -3, botBaseX - 6, -3, G[6], G[4], skimAlpha);
              drawSmoothRibbonLine(p, botBaseX - 19, -9, botBaseX - 5, -9, V[5], V[3], skimAlpha * 0.8);
            } else {
              // Beat 3: Crisp dry settle & re-alignment at `xEnd` before next scout lunge!
              const uSet = seg(uS, 0.80, 1.0);
              const settleBounce = Math.sin(uSet * Math.PI);
              topBaseX = xEnd;
              topBaseY = -68 + settleBounce * 1.8;
              botBaseX = xEnd;
              botBaseY = 0;
              coneWScale = 1 + 0.05 * settleBounce;
              coneHScale = 1 - 0.05 * settleBounce;
              topSand = 0.44;
              botSand = 0.52;
            }
          } else {
            // Smooth levitation up into Stage 4 Attack hover at `X_ATK = +30` (`7.48..7.58s`)
            const uRise = seg(tt, T_MOVE + totalMove, T_ATK);
            botBaseX = X_ATK;
            topBaseX = X_ATK;
            const cy = lerp(-34, Y_ATK, ease.outQuad(uRise));
            const gap = lerp(20.0, GAP_IDLE, uRise);
            topBaseY = cy - (gap * 0.5 + CONE_H);
            botBaseY = cy + (gap * 0.5 + CONE_H);
          }
        } else if (tt < T_KO) {
          // STAGE 4 ATTACK (7.58..10.05s):
          // Brief pull-apart -> Extreme inward crush & collision -> Clean Chrono-Sandstorm & Crescent Blades!
          const cx = X_ATK + (tt >= T_ATK + 0.16 && tt < T_STORM_END ? Math.sin(tt * 78) * 1.2 : 0);
          const cy = Y_ATK;
          let gap = GAP_IDLE;
          let spinTilt = 0;
          eyeMood = 2;

          if (tt < T_ATK + 0.16) {
            const uPre = seg(tt, T_ATK, T_ATK + 0.16);
            gap = lerp(GAP_IDLE, 29.0, ease.outQuad(uPre));
          } else if (tt < T_CRUSH) {
            const uC = seg(tt, T_ATK + 0.16, T_CRUSH);
            gap = lerp(29.0, -2.5, ease.inQuart(uC));
            const crushSquash = smooth(0.55, 1.0, uC);
            coneHScale = 1 - 0.18 * crushSquash;
            coneWScale = 1 + 0.16 * crushSquash;
            flashHot = uC * 0.68;
            geyserBoost = uC * 0.9;
            topSand = 0.55;
            botSand = 0.55;
          } else if (tt < T_STORM_END) {
            const stormPulse = Math.sin((tt - T_CRUSH) * 22);
            gap = 6.5 + stormPulse * 2.2;
            coneHScale = 0.94;
            coneWScale = 1.05;
            spinTilt = Math.sin((tt - T_CRUSH) * 10) * 0.10;
            flashHot = 0.20 + 0.16 * Math.abs(stormPulse);
            geyserBoost = 1.05;
            topSand = 0.30;
            botSand = 0.30;
          } else {
            const uR = seg(tt, T_STORM_END, T_KO);
            gap = lerp(7.0, 19.0, ease.outQuad(uR));
            crackK = uR * 0.48;
            flowStrength = 1 - uR * 0.35;
          }

          const effH = CONE_H * coneHScale;
          topTilt = spinTilt;
          botTilt = spinTilt;
          topBaseX = cx + Math.sin(spinTilt) * (gap * 0.5 + effH);
          topBaseY = cy - Math.cos(spinTilt) * (gap * 0.5 + effH);
          botBaseX = cx - Math.sin(spinTilt) * (gap * 0.5 + effH);
          botBaseY = cy + Math.cos(spinTilt) * (gap * 0.5 + effH);
        } else {
          // STAGE 5 KO PRE-SHATTER (10.05..10.24s): Violent shudder as glowing fractures consume both crystal cones!
          const uK = seg(tt, T_KO, T_SHATTER);
          const cx = X_ATK + Math.sin(tt * 115) * 2.8 * uK;
          const cy = -48;
          const tilt = Math.sin(tt * 85) * 0.08 * uK;
          topTilt = tilt;
          botTilt = tilt;
          topBaseX = cx + Math.sin(tilt) * (9.5 + CONE_H);
          topBaseY = cy - Math.cos(tilt) * (9.5 + CONE_H);
          botBaseX = cx - Math.sin(tilt) * (9.5 + CONE_H);
          botBaseY = cy + Math.cos(tilt) * (9.5 + CONE_H);
          crackK = 0.48 + 0.52 * uK;
          flashHot = uK * 0.85;
          flowStrength = 1 - uK * 0.45;
          eyeMood = 1;
        }

        const effConeH = CONE_H * coneHScale;
        // Upper Cone points DOWNWARD (`+cos(topTilt)`) from its flat ceiling `(topBaseX, topBaseY)`!
        const topTipX = topBaseX - Math.sin(topTilt) * effConeH;
        const topTipY = topBaseY + Math.cos(topTilt) * effConeH;
        // Lower Cone points UPWARD (`-cos(botTilt)`) from its flat base `(botBaseX, botBaseY)`!
        const botTipX = botBaseX + Math.sin(botTilt) * effConeH;
        const botTipY = botBaseY - Math.cos(botTilt) * effConeH;

        // 1. Draw the Anti-Gravity Reverse-Flowing Gold & Purple Sand Helix (vertical OR diagonal S-tether!)
        if (flowStrength > 0.03 && Math.hypot(topTipX - botTipX, topTipY - botTipY) > 1.5) {
          const streamEndX = lerp(topTipX, topBaseX, 0.34);
          const streamEndY = lerp(topTipY, topBaseY, 0.34);
          drawReverseSandHelix(p, botTipX, botTipY, streamEndX, streamEndY, flowStrength, geyserBoost, sBow, tt, G, V);
        }

        // 2. Draw BOTH Separate Translucent Faceted Crystal Cones!
        drawCrystalCone(p, botBaseX, botBaseY, botTipX, botTipY, botSand, coneWScale, false, 0, 0, crackK, flashHot, G, V, CR, tt);
        drawCrystalCone(p, topBaseX, topBaseY, topTipX, topTipY, topSand, coneWScale, true, eyeMood, lookDir, crackK, flashHot, G, V, CR, tt);

        // 3. Stage 2 Eco Quirk: Crisp Wind-Chime Soundwave Rings & Floating Musical Chime Notes (`2.72..3.53s`)!
        if (tt >= T_CLACK && tt < T_GEYSER + 0.10) {
          const chimeBeats = [T_CLACK, T_CLACK + 0.24, T_CLACK + 0.48];
          for (let bi = 0; bi < chimeBeats.length; bi++) {
            const ageB = tt - chimeBeats[bi];
            if (ageB >= 0 && ageB < 0.46) {
              const uB = ageB / 0.46;
              const rad = 5 + (25 + bi * 5) * ease.outCubic(uB);
              brokenRing(
                p,
                X_IDLE,
                botTipY,
                rad,
                1.4 * (1 - uB * 0.6),
                ringSegs6,
                0.18 + uB * 0.55,
                CR[7],
                G[5],
                (1 - uB) * 0.92,
                0.78,
                0,
              );
              for (const side of [-1, 1]) {
                const nxNote = X_IDLE + side * (12 + 18 * ease.outQuad(uB));
                const nyNote = botTipY - 2 - 15 * uB + Math.sin(ageB * 20 + bi) * 1.8;
                drawChimeNote(
                  p,
                  nxNote,
                  nyNote,
                  (bi + (side > 0 ? 1 : 0)) % 2 === 0,
                  side < 0 ? CR[5] : G[5],
                  WHITE,
                  (1 - smooth(0.55, 1.0, uB)) * 0.95,
                );
              }
            }
          }
        }

        // 4. Stage 4 Crush Singularity Pressure Jets (`7.76..8.02s`) right as the two crystal cones slam together!
        if (tt >= T_ATK + 0.18 && tt < T_CRUSH + 0.04) {
          const uP = seg(tt, T_ATK + 0.18, T_CRUSH);
          const jetLen = 14 + 38 * ease.inCubic(uP);
          drawSmoothRibbonLine(p, X_ATK - jetLen, Y_ATK, X_ATK + jetLen, Y_ATK, WHITE, G[5], 0.95);
          drawSmoothRibbonLine(p, X_ATK - jetLen * 0.72, Y_ATK - 4, X_ATK + jetLen * 0.72, Y_ATK + 4, V[6], V[4], 0.88);
          drawSmoothRibbonLine(p, X_ATK - jetLen * 0.72, Y_ATK + 4, X_ATK + jetLen * 0.72, Y_ATK - 4, G[6], G[4], 0.88);
        }
      }

      // =========================================================================
      // STAGE 4 ATTACK (NEAR HALF `sin >= 0` + STAR-SAND BURST HIT DETONATIONS):
      // Clean, Cohesive Chrono-Sandstorm, Smooth Streamer Ribbons & Solid Blades!
      // =========================================================================
      if (tt >= T_CRUSH && tt < T_STORM_END + 0.24) {
        const stormIn = ease.outQuart(clamp((tt - T_CRUSH) / 0.15));
        const stormOut = 1 - smooth(T_STORM_END - 0.16, T_STORM_END + 0.18, tt);
        const stormK = stormIn * stormOut;

        // Initial outward detonation shockwave crescents (`p.blend` — zero stipple dots!)
        const detAge = tt - T_CRUSH;
        if (detAge >= 0 && detAge < 0.24) {
          const uD = detAge / 0.24;
          const radD = 10 + 76 * ease.outQuart(uD);
          for (const baseA of [0.2, 2.3, 4.4]) {
            for (let s = 0; s <= 22; s++) {
              const a = baseA + (s / 22) * 1.45;
              const env = Math.sin((s / 22) * Math.PI) * (1 - uD) * 0.92;
              p.blend(X_ATK + Math.cos(a) * radD, Y_ATK + Math.sin(a) * radD * 0.56, s < 6 ? WHITE : G[6], env);
            }
          }
        }

        if (stormK > 0.03) {
          // Smooth swirling perspective ground vortex ribbons (`quicksand-mimic` recipe — ZERO stipple dots!)
          for (let gi = 0; gi < 6; gi++) {
            const a0 = (gi / 6) * TAU + (tt - T_CRUSH) * 12;
            const rx = (28 + (gi % 3) * 18) * stormK;
            const isGold = gi % 2 === 0;
            for (let s = 0; s <= 18; s++) {
              const u = s / 18;
              const a = a0 - u * 1.35;
              const gx = X_ATK + Math.cos(a) * rx;
              const gy = 1.5 + Math.sin(a) * rx * 0.16;
              const col = u < 0.25 ? (isGold ? G[6] : V[5]) : (isGold ? G[4] : V[3]);
              p.blend(gx, gy, col, (1 - u) * 0.78 * stormK);
            }
          }

          // Smooth translucent vortex wind-veils (`p.blend`, near half `sin >= 0`)
          for (const vv of vortexVeils) {
            const sw = swing({ cx: X_ATK, cy: Y_ATK + vv.yOff * stormK, R: vv.r * stormK, sy: vv.sy, rot: vv.rot, a0: vv.ang0 + vv.omega * (tt - T_CRUSH), dir: -1 });
            const col = vv.isGold ? G[5] : V[4];
            for (let s = 0; s <= 26; s++) {
              const u = (s / 26) * vv.span;
              const g = sw.a0 + sw.dir * u;
              if (Math.sin(g) < 0) continue;
              const [wx, wy] = onSwing(sw, sw.R, u);
              if (wy > 2 || wy < Y_MIN + 8) continue;
              const env = Math.sin((s / 26) * Math.PI) * 0.30 * stormK;
              p.blend(wx, wy, col, env);
              p.blend(wx, wy + 1, col, env * 0.75);
            }
          }

          // Near-half Sleek Unbroken Gold & Violet Air-Cleaving Streamer Ribbons ("金紫流光破空线", `sin >= 0`)
          for (const st of stormStreamers) {
            const dir = st.omega >= 0 ? 1 : -1;
            const headA = st.ang0 + st.omega * (tt - T_CRUSH);
            if (Math.sin(headA) < 0) continue;
            const r = st.r * stormK;
            const cTilt = Math.cos(st.tilt), sTilt = Math.sin(st.tilt);
            const segSteps = 10;
            let prevX = 0, prevY = 0;
            for (let s = 0; s <= segSteps; s++) {
              const a = headA - dir * (s / segSteps) * st.arcSpan;
              const lx = Math.cos(a) * r, ly = Math.sin(a) * r * st.sy;
              const wx = X_ATK + lx * cTilt - ly * sTilt;
              const wy = clamp(Y_ATK + st.yOff * stormK + lx * sTilt + ly * cTilt, Y_MIN + 8, 3);
              if (s > 0) {
                drawSmoothRibbonLine(
                  p,
                  prevX,
                  prevY,
                  wx,
                  wy,
                  s <= 2 ? WHITE : (st.isGold ? G[6] : V[5]),
                  st.isGold ? G[4] : V[4],
                  (1 - s / segSteps) * stormK * 0.94,
                );
              }
              prevX = wx;
              prevY = wy;
            }
          }

          // Near-half Solid Sculpted Crescent Quicksand Scimitar Blades ("锋利的流沙刀刃高速旋转切割", `half = 1`)
          for (const sb of sandBlades) {
            const dir = sb.omega >= 0 ? 1 : -1;
            const tailA = ((sb.ang0 + sb.omega * (tt - T_CRUSH) - dir * sb.span) % TAU + TAU) % TAU;
            const sw = swing({
              cx: X_ATK,
              cy: clamp(Y_ATK + sb.yOff * stormK, Y_MIN + 18, -10),
              R: sb.rOrbit * stormK,
              sy: sb.sy,
              rot: sb.rot,
              a0: tailA,
              dir,
            });
            drawOrbitCrescentBlade(p, sw, sb.span, sb.W, sb.isGold ? goldBladeRamp : voidBladeRamp, stormK, 1);
          }
        }

        // 12 Focused, Clean Constellation Star-Sand Burst Hit Detonations ("沙刃命中的星砂爆裂结果特效")!
        for (let bi = 0; bi < starBursts.length; bi++) {
          const sb = starBursts[bi];
          const age = tt - sb.t0;
          if (age >= -0.07 && age < sb.dur) {
            drawStarSandBurst(p, sb.bx, sb.by, age, sb.dur, sb.spikeSet, ringSegs6, G, V, bi + 1);
          }
        }
      }

      // =========================================================================
      // STAGE 5 KO (10.24 .. 12.00s):
      // SHATTERED TRANSLUCENT CRYSTAL PANES + DENSE GOLDEN SAND WATERFALL ->
      // SCULPTED DRY DESERT SAND DUNE -> SWEPT AWAY BY AN INVISIBLE WIND!
      // =========================================================================
      if (tt >= T_SHATTER) {
        const shAge = tt - T_SHATTER;
        if (shAge < 0.14) {
          const uS = shAge / 0.14;
          flare(p, X_ATK, -72, 18 * (1 - uS), 0.60 * (1 - uS), [WHITE, CR[6], CR[4]]);
          flare(p, X_ATK, -24, 18 * (1 - uS), 0.60 * (1 - uS), [WHITE, CR[6], CR[4]]);
        }

        // 5B. Unbound Sky-Full of Golden & Void Sand Waterfall ("失去束缚的漫天金沙如瀑布般瞬间倾泻")
        if (tt < T_WATERFALL_END + 0.12) {
          const veilK = smooth(T_SHATTER, T_SHATTER + 0.08, tt) * (1 - smooth(T_WATERFALL_END - 0.30, T_WATERFALL_END, tt));
          if (veilK > 0.04) {
            p.glowLine(X_ATK, -80, X_ATK, -4, 16, G[4], 0.20 * veilK);
          }

          for (const wg of waterfallGrains) {
            const age = shAge - wg.delay;
            if (age < 0) {
              if (shAge < 0.18) {
                p.px(Math.round(wg.x0), Math.round(wg.y0), wg.isGold ? G[6] : V[5]);
              }
              continue;
            }
            const gx = wg.x0 + wg.vx * age;
            const gy = wg.y0 + wg.vy0 * age + 0.5 * wg.g * age * age;
            const groundStopY = -moundHeightAt(gx - X_ATK) * clamp((tt - T_SHATTER - 0.10) / 0.56);
            if (gy >= groundStopY) continue;

            const vyNow = wg.vy0 + wg.g * age;
            const streak = clamp(vyNow * 0.024, 1, 6.0);
            const colHead = wg.bright ? WHITE : (wg.isGold ? G[6] : V[5]);
            const colTail = wg.isGold ? G[4] : V[3];
            p.line(gx, gy - streak, gx, gy, colTail, 0.90);
            p.px(Math.round(gx), Math.round(gy), colHead);
            if (wg.bright) p.light(gx, gy, wg.isGold ? G[5] : V[4], 0.16);
          }
        }

        // 5C. Sculpted Dry Granular Desert Sand Dune on the Ground ("在地面堆成一座小沙丘") -> Eroded by Wind!
        const moundGrow = ease.outCubic(clamp((tt - (T_SHATTER + 0.09)) / 0.58));
        if (moundGrow > 0.02 && tt < T_WIND0 + 0.54) {
          const peelProgress = tt < T_WIND0 ? -0.1 : seg(tt, T_WIND0, T_WIND0 + 0.52) * 1.22;

          for (let dx = -MOUND_HW; dx <= MOUND_HW; dx++) {
            const hCol = moundHeightAt(dx) * moundGrow;
            if (hCol < 0.6) continue;
            const px = Math.round(X_ATK + dx);
            const topY = -Math.round(hCol);

            for (let py = topY; py <= 1; py++) {
              const normX = (dx + MOUND_HW) / (2 * MOUND_HW);
              const normY = 1 + py / Math.max(1, MOUND_H);
              const cellPeelKey = normX * 0.66 + normY * 0.34 + 0.08 * (rand(dx + 40, py + 40, 5) - 0.5);
              if (cellPeelKey < peelProgress) continue;

              const onPeelEdge = peelProgress > 0 && (cellPeelKey - peelProgress) < 0.07;
              const isCrest = py <= topY + 1;
              const grainTex = rand(dx + 50, py + 50, o.seed);
              const isVoidGrain = grainTex < 0.18;

              let col;
              if (onPeelEdge) {
                col = G[6];
              } else if (isVoidGrain) {
                col = dx < 0 ? V[4] : V[2];
              } else if (isCrest) {
                col = dx <= 2 ? G[6] : G[4];
              } else if (dx < -2) {
                col = grainTex > 0.62 ? G[5] : G[4];
              } else if (dx < 9) {
                col = grainTex > 0.58 ? G[4] : G[3];
              } else {
                col = grainTex > 0.5 ? G[2] : G[1];
              }
              p.px(px, py, col);
            }
          }
        }

        // 5D. Translucent Shattered Crystal `Panes` Shards Tumbling & Skidding on the Floor!
        panes.draw(p, CR);

        // 5E. Smooth S-Curve Desert Wind Wisps + Wind-Blown Dissolving Sand Grains ("随后被无形的风一吹彻底消散")!
        if (tt >= T_WIND0) {
          const windEnv = smooth(T_WIND0, T_WIND0 + 0.12, tt) * (1 - smooth(T_END - 0.28, T_END - 0.05, tt));
          if (windEnv > 0.04) {
            for (let wi = 0; wi < 4; wi++) {
              const uW = ((tt - T_WIND0) * 2.1 + wi * 0.24) % 1;
              const cxW = lerp(X_ATK - 32, X_ATK + 96, uW);
              const baseY = -4 - wi * 5.2;
              const wAlpha = Math.sin(uW * Math.PI) * windEnv * 0.45;
              if (wAlpha > 0.06) {
                for (let s = -16; s <= 16; s++) {
                  const wx = cxW + s;
                  const wy = baseY + Math.sin((cxW + s) * 0.08 + wi) * 2.4;
                  if (wx >= X_MIN + 4 && wx <= X_MAX - 4) {
                    p.blend(wx, wy, wi % 2 === 0 ? CR[6] : G[6], wAlpha * (1 - Math.abs(s) / 17));
                  }
                }
              }
            }
          }

          for (const wg of windGrains) {
            const age = tt - wg.tLaunch;
            if (age < 0 || age >= wg.life) continue;
            const u = age / wg.life;
            const accel = 1 + 0.88 * u;
            const gx = wg.x0 + wg.vx * age * accel;
            const gy = wg.y0 + wg.vy * age + Math.sin(age * wg.swirlFreq + wg.ph) * wg.swirlAmp * u;
            if (gx < X_MIN + 4 || gx > X_MAX - 4 || gy < Y_MIN + 4 || gy > Y_MAX - 4) continue;

            const alpha = 1 - smooth(0.50, 1.0, u);
            const col = u < 0.12 ? G[6] : wg.isGold ? (u < 0.55 ? G[5] : G[4]) : (u < 0.55 ? V[4] : V[3]);
            p.blend(gx, gy, col, alpha);
          }
        }
      }

      ps.draw(p, "front");
    },
  };
}
