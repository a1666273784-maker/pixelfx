import { PAL, rgb, mix, fit, clamp, lerp, ease, smooth, sparkle, TAU, WHITE } from "../../core/index.js";

export const meta = {
  id: "critters/cyclops-bulb",
  name: "Cyclops bulb",
  category: "critters",
  desc: "Minimalist cyclops bulb: bright glowing eye scan, blackout self-kick, patter walk sparks, direct bump, 2s sweeping scorch beam, and shatter KO.",
  author: "arena-agent",
  size: [384, 200],
  origin: [128, 152],
  fps: 30,
  duration: 12.0,
  loop: false,
  bg: "ground",
  options: { palette: PAL.volt, seed: 1 },
  tags: ["critter", "bulb", "cyclops", "laser", "scorch", "glass", "particles", "ko"],
};

const CW = 384;
const CH = 200;

// ---------------------------------------------------------------------------
// Deterministic hash helpers (pure seeded PRNG)
// ---------------------------------------------------------------------------
function hashU32(n) {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

function hash01(n) {
  return hashU32(n) / 4294967296;
}

// ---------------------------------------------------------------------------
// Structural palette colors (light/eye/beam/particles honor o.palette via fit)
// ---------------------------------------------------------------------------
const C_OUTLINE_LIT = rgb(52, 40, 22);
const C_OUTLINE_DARK = rgb(22, 26, 38);
const C_GLASS_DARK = rgb(34, 42, 64);
const C_GLASS_DARK_IN = rgb(20, 25, 40);
const C_GLASS_DEAD = rgb(14, 17, 26);
const C_GLASS_DARK_RIM = rgb(124, 148, 186);
const C_GLASS_DARK_SPEC = rgb(206, 230, 255);

const C_BASE_TOP = rgb(178, 186, 202);
const C_BASE_MID = rgb(124, 132, 148);
const C_BASE_SHAD = rgb(74, 80, 96);
const C_BASE_RIM = rgb(224, 232, 244);
const C_CONTACT_TIP = rgb(50, 54, 66);

const C_EYE_DARK_IRIS = rgb(76, 54, 34);
const C_EYE_DARK_PUPIL = rgb(212, 144, 48);
const C_EYE_LID_DARK = rgb(128, 96, 48);

const C_TARGET_LIGHT = rgb(118, 126, 148);
const C_TARGET_DARK = rgb(76, 82, 98);
const C_TARGET_RIM = rgb(44, 48, 60);

const C_VAPOUR = rgb(240, 246, 252);
const C_BLACK_SHADOW = rgb(8, 9, 14);
const C_CHAR = rgb(18, 12, 10);

// ---------------------------------------------------------------------------
// 6 sustained action stages across 12.0s @ 30fps (361 frames)
// ---------------------------------------------------------------------------
const T_IDLE_END = 1.65;
const T_QUIRK_END = 4.45;
const T_MOVE_END = 6.35;
const T_BASIC_END = 7.25;
const T_SKILL_END = 10.35;
const T_KO_END = 12.0;

const T_BEAM_ON = 7.72;
const T_BEAM_OFF = 9.74; // 2.02s continuous sweeping beam

const X_IDLE = -72;        // screen x = 56
const X_MID = 12;          // screen x = 140 (+84px travel)
const TARGET_X = 50;       // screen x = 178
const BEAM_X0 = 42;
const BEAM_X1 = 148;

// ---------------------------------------------------------------------------
// Minimalist pear light-bulb glass profile in bulb-local space
// ---------------------------------------------------------------------------
function bulbHalfWidth(ly) {
  if (ly < -38 || ly > -10) return -1;
  if (ly <= -23) {
    const dy = (ly + 25) / 13;
    return 13 * Math.sqrt(Math.max(0, 1 - dy * dy));
  }
  const u = (ly + 23) / 13;
  const su = u * u * (3 - 2 * u);
  return lerp(12.8, 5.6, su);
}

function makeParticles(seed) {
  const s0 = seed | 0;
  const shards = Array.from({ length: 24 }, (_, i) => {
    const ang = -Math.PI * 0.94 + (i / 23) * Math.PI * 0.88 + (hash01(i * 19 + 11 + s0) - 0.5) * 0.24;
    const spd = 22 + hash01(i * 31 + 29 + s0) * 38;
    return {
      ox: (hash01(i * 43 + 3 + s0) - 0.5) * 20,
      oy: -4 - hash01(i * 47 + 5 + s0) * 10,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd * 0.76 - 10,
      size: i % 3 === 0 ? 2 : 1,
      spinSpd: (hash01(i * 61 + 17 + s0) - 0.5) * 16,
      bright: 0.78 + hash01(i * 71 + 23 + s0) * 0.22,
      life: 0.30 + hash01(i * 83 + 41 + s0) * 0.14,
    };
  });
  const wisps = Array.from({ length: 14 }, (_, i) => ({
    ox: (hash01(i * 97 + 7 + s0) - 0.5) * 24,
    oy: -3 - hash01(i * 101 + 13 + s0) * 6,
    vx: (hash01(i * 109 + 19 + s0) - 0.5) * 12,
    vy: -(18 + hash01(i * 113 + 29 + s0) * 18),
    r0: 2.0 + hash01(i * 127 + 31 + s0) * 1.5,
    r1: 5.5 + hash01(i * 131 + 37 + s0) * 3.2,
    delay: hash01(i * 137 + 43 + s0) * 0.10,
    life: 0.28 + hash01(i * 149 + 53 + s0) * 0.10,
  }));
  const motes = Array.from({ length: 14 }, (_, i) => ({
    baseAng: (i / 14) * TAU,
    angSpd: 0.50 + hash01(i * 37 + 3 + s0) * 0.55,
    radX: 17 + hash01(i * 41 + 9 + s0) * 15,
    radY: 11 + hash01(i * 53 + 15 + s0) * 9,
    bobSpd: 1.5 + hash01(i * 59 + 21 + s0) * 1.1,
    phase: hash01(i * 67 + 27 + s0) * TAU,
    glint: i % 4 === 0,
  }));
  const relightMotes = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * TAU + (hash01(i * 13 + s0) - 0.5) * 0.25;
    const spd = 24 + hash01(i * 23 + 7 + s0) * 34;
    return {
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd * 0.82 - 8,
      life: 0.42 + hash01(i * 29 + 11 + s0) * 0.26,
      glint: i % 3 === 0,
    };
  });
  const chargeMotes = Array.from({ length: 18 }, (_, i) => ({
    ang0: (i / 18) * TAU + hash01(i * 41 + s0) * 0.3,
    r0: 28 + hash01(i * 43 + 5 + s0) * 16,
    phase: hash01(i * 53 + 9 + s0),
  }));
  return { shards, wisps, motes, relightMotes, chargeMotes };
}

function sampleState(t) {
  let stage = 1;
  let bodyX = X_IDLE;
  let bodyY = 0;
  let tilt = 0;
  let squashX = 1;
  let squashY = 1;

  let lightLevel = 0.96;
  let filamentSnapSpark = 0;
  let snapBurstAge = -1;
  let blackout = false;
  let blackoutDarkness = 0;
  let eyeLookX = 0;
  let eyeLookY = 0;
  let eyeOpen = 1;
  let eyeCharge = 0;
  let chargeU = 0;

  let footPhase = 0;
  let strideAmp = 0;
  let moveStepU = 0;
  let kickLifted = 0;
  let kickStrike = 0;
  let kickFlash = 0;
  let kickAge = -1;
  let flickerSparks = 0;
  let plantWide = 0;

  let haloStrength = 0.92;
  let haloJitterX = 0;
  let haloScale = 1;
  let moteVis = 1;
  let relightAge = -1;

  let targetVis = 0;
  let targetHitOffset = 0;
  let basicFlash = 0;
  let basicFlashPos = [TARGET_X - 3, -19];

  let beamActive = false;
  let beamHalfW = 0;
  let beamGroundX = BEAM_X0;
  let scorchHeadX = BEAM_X0;
  let scorchVis = 0;
  let scorchAgeEnd = 0;
  let beamSnapFlash = 0;
  let targetBurn = 0;

  let crackAmt = 0;
  let shatterAge = -1;
  let critterVis = 1;

  if (t < T_IDLE_END) {
    // Stage 1: Idle — stands calmly, bright glowing interior & motes, eye pans left/right
    stage = 1;
    const u = t / T_IDLE_END;
    bodyX = X_IDLE;
    bodyY = Math.sin(t * 2.6) * 0.45;
    squashY = 1 + Math.sin(t * 2.6) * 0.025;
    squashX = 1 / squashY;

    const scanPhase = ease.inOutSine(clamp(u * 2, 0, 1)) - ease.inOutSine(clamp(u * 2 - 1, 0, 1));
    eyeLookX = Math.sin((u * 1.15 - 0.1) * TAU) * 3.1 + (scanPhase - 0.5) * 0.5;
    eyeLookY = Math.cos(u * TAU) * 0.45;
    lightLevel = 0.92 + 0.22 * (0.5 + 0.5 * Math.sin(t * 2.8));
    haloStrength = 0.88 + 0.24 * (0.5 + 0.5 * Math.sin(t * 2.8));
  } else if (t < T_QUIRK_END) {
    // Stage 2: Eco Quirk — accelerating bright/dark flicker (with electrical sparks) ->
    // "SNAP" blackout -> bewildered blinks -> foot lift & self-kick (with sparks) ->
    // "SNAP" blazing bright relight burst & outward sparkle particles!
    stage = 2;
    const st = t - T_IDLE_END;
    bodyX = X_IDLE;

    if (st < 0.65) {
      const fu = st / 0.65;
      const freq = lerp(7.5, 29.0, fu * fu);
      const pulse = Math.sin(st * freq * Math.PI + fu * 5.0);
      const sharpOn = pulse > -0.15 + fu * 0.25;
      lightLevel = sharpOn ? lerp(1.02, 1.24, fu) : 0.06;
      blackout = !sharpOn;
      blackoutDarkness = blackout ? 0.34 : 0;
      eyeOpen = sharpOn ? 1 : 0.78;
      eyeLookX = Math.sin(st * 19) * 0.7;
      haloStrength = sharpOn ? 0.88 : 0.04;
      tilt = Math.sin(st * 24) * 0.04 * fu;
      moteVis = sharpOn ? 0.85 : 0.12;
      flickerSparks = fu;
    } else if (st < 2.0) {
      blackout = true;
      blackoutDarkness = smooth(0, 0.12, st - 0.65) * 0.62;
      lightLevel = 0;
      haloStrength = 0;
      moteVis = 0;
      const dt = st - 0.65;

      if (dt < 0.85) {
        eyeLookX = dt < 0.42 ? lerp(0, -2.5, smooth(0.05, 0.25, dt)) : lerp(-2.5, 2.3, smooth(0.42, 0.68, dt));
        eyeLookY = 0.2;
        const b1 = dt > 0.16 && dt < 0.30 ? Math.sin(((dt - 0.16) / 0.14) * Math.PI) : 0;
        const b2 = dt > 0.56 && dt < 0.72 ? Math.sin(((dt - 0.56) / 0.16) * Math.PI) : 0;
        eyeOpen = 1 - Math.max(b1, b2) * 0.94;
        tilt = Math.sin(dt * 4.2) * 0.04;
      } else {
        const ku = (dt - 0.85) / 0.50;
        eyeLookX = 0.8;
        eyeLookY = 1.6;
        eyeOpen = ku > 0.45 && ku < 0.75 ? 0.55 : 0.92;
        if (ku < 0.54) {
          const lu = ease.outCubic(ku / 0.54);
          kickLifted = lu;
          tilt = -0.14 * lu;
          bodyY = -1.6 * lu;
        } else if (ku < 0.76) {
          const su = (ku - 0.54) / 0.22;
          kickLifted = 1 - su;
          kickStrike = Math.sin(su * Math.PI);
          tilt = lerp(-0.14, 0.13, su);
          bodyY = -0.8 * (1 - su);
          if (su > 0.35 && su < 0.92) kickFlash = 1 - Math.abs(su - 0.62) / 0.30;
          if (dt >= 0.85 + 0.50 * 0.62) kickAge = dt - (0.85 + 0.50 * 0.62);
        } else {
          const ru = (ku - 0.76) / 0.24;
          tilt = 0.12 * (1 - ru);
          squashY = 1 - 0.08 * Math.sin(ru * Math.PI);
          squashX = 1 / squashY;
          kickAge = dt - (0.85 + 0.50 * 0.62);
        }
      }
    } else {
      const ru = st - 2.0;
      const snapPop = Math.exp(-ru * 6.5);
      blackout = false;
      relightAge = ru;
      lightLevel = 1.04 + snapPop * 0.45;
      haloStrength = 1.05 + snapPop * 0.65;
      haloScale = 1 + snapPop * 0.45;
      moteVis = smooth(0.0, 0.20, ru);
      tilt = Math.sin(ru * 17.5) * 0.14 * Math.exp(-ru * 2.6);
      squashY = 1 + Math.sin(ru * 15) * 0.12 * Math.exp(-ru * 3.0);
      squashX = 1 / squashY;
      bodyY = -Math.abs(Math.sin(ru * 10)) * 2.8 * Math.exp(-ru * 3.2);
      eyeLookX = 0.6;
      eyeLookY = -0.5 * snapPop;
    }
  } else if (t < T_MOVE_END) {
    // Stage 3: Move ("小灯碎步") — fast little feet patter, glowing wobbling floor halo & step-spark motes
    stage = 3;
    const st = t - T_QUIRK_END;
    const dur = T_MOVE_END - T_QUIRK_END;
    const u = clamp(st / dur, 0, 1);

    bodyX = lerp(X_IDLE, X_MID, ease.inOutSine(u));
    const speedProfile = Math.sin(u * Math.PI);
    const stepEnv = smooth(0, 0.08, u) * (1 - smooth(0.90, 1.0, u));

    footPhase = st * 24.5;
    strideAmp = stepEnv;
    moveStepU = stepEnv;
    const stepBounce = Math.abs(Math.sin(footPhase));
    bodyY = -stepBounce * 2.4 * stepEnv;
    tilt = 0.07 * speedProfile + Math.sin(footPhase) * 0.075 * stepEnv;
    squashY = 1 + (stepBounce - 0.5) * 0.09 * stepEnv;
    squashX = 1 / squashY;

    eyeLookX = 2.6;
    eyeLookY = (stepBounce - 0.5) * 0.35;

    const stepJitter = Math.sin(footPhase * 2.0 + 0.5) * 0.13 + Math.sin(st * 43) * 0.05;
    lightLevel = 1.00 + stepJitter * stepEnv;
    haloStrength = 0.96 + stepJitter * 1.65 * stepEnv;
    haloJitterX = Math.sin(footPhase) * 4.2 * stepEnv;
    haloScale = 1.00 + 0.14 * Math.sin(footPhase * 2) * stepEnv;
    moteVis = 1;
  } else if (t < T_BASIC_END) {
    // Stage 4: Basic Attack — plain step forward, direct body bump into target, tiny crisp yellow flash only
    stage = 4;
    const st = t - T_MOVE_END;
    const dur = T_BASIC_END - T_MOVE_END;
    const u = clamp(st / dur, 0, 1);

    targetVis = smooth(0.0, 0.14, u);
    eyeLookX = 2.8;
    eyeLookY = 0;
    lightLevel = 0.98;
    haloStrength = 0.88;

    if (u < 0.16) {
      const gu = u / 0.16;
      bodyX = lerp(X_MID, X_MID - 3, ease.outCubic(gu));
      tilt = -0.04 * gu;
      squashY = 1 - 0.05 * gu;
      squashX = 1 / squashY;
    } else if (u < 0.44) {
      const au = ease.outCubic((u - 0.16) / 0.28);
      bodyX = lerp(X_MID - 3, TARGET_X - 14, au);
      footPhase = au * Math.PI * 1.4;
      strideAmp = Math.sin(au * Math.PI) * 0.9;
      bodyY = -Math.sin(au * Math.PI) * 1.5;
      tilt = lerp(-0.04, 0.16, au);
      if (u > 0.37) {
        const hitU = (u - 0.37) / 0.07;
        squashX = 1 - 0.10 * hitU;
        squashY = 1 / squashX;
      }
    } else if (u < 0.62) {
      const iu = (u - 0.44) / 0.18;
      bodyX = lerp(TARGET_X - 14, TARGET_X - 19, ease.outCubic(iu));
      tilt = lerp(0.16, 0.03, iu);
      squashX = lerp(0.90, 1.03, ease.outCubic(iu));
      squashY = 1 / squashX;
      targetHitOffset = Math.sin(iu * Math.PI) * 3.0;
      basicFlash = clamp(1 - iu / 0.88, 0, 1);
      basicFlashPos = [TARGET_X - 3, -19];
    } else {
      const bu = smooth(0.62, 0.98, u);
      bodyX = lerp(TARGET_X - 19, X_MID, bu);
      footPhase = bu * Math.PI * 1.3;
      strideAmp = Math.sin(bu * Math.PI) * 0.75;
      tilt = lerp(0.03, 0, bu);
    }
  } else if (t < T_SKILL_END) {
    // Stage 5: Skill Attack — planted feet, converging charge particles, bright 2.02s sweeping beam,
    // glowing ground scorch track, scorching sparks & target burn, narrows thin and SNAPS out
    stage = 5;
    targetVis = 1;
    bodyX = X_MID;

    if (t < T_BEAM_ON) {
      const cu = clamp((t - T_BASIC_END) / (T_BEAM_ON - T_BASIC_END), 0, 1);
      chargeU = cu;
      plantWide = ease.outCubic(clamp(cu * 2.4, 0, 1));
      eyeCharge = ease.inCubic(cu);
      lightLevel = lerp(0.98, 1.28, eyeCharge);
      haloStrength = lerp(0.88, 1.25, eyeCharge);
      tilt = lerp(0, -0.10, ease.outCubic(cu));
      squashY = 1 - 0.06 * cu;
      squashX = 1 / squashY;
      bodyY = 0.6 * cu;
      eyeLookX = 2.6;
      eyeLookY = 0.25 * cu;
    } else if (t <= T_BEAM_OFF) {
      const bu = (t - T_BEAM_ON) / (T_BEAM_OFF - T_BEAM_ON);
      plantWide = 1;
      eyeCharge = 1;
      beamActive = true;
      eyeLookX = lerp(2.5, 3.2, bu);
      eyeLookY = 1.2;

      const sweepU = smooth(0.04, 0.91, bu);
      beamGroundX = lerp(BEAM_X0, BEAM_X1, sweepU);
      scorchHeadX = beamGroundX;
      scorchVis = 1;

      const punch = smooth(0.0, 0.05, bu);
      const narrow = 1 - ease.inCubic(smooth(0.88, 1.0, bu));
      const pulse = 1 + 0.05 * Math.sin(t * 48);
      beamHalfW = Math.max(0.85, 5.1 * punch * narrow * pulse);

      tilt = -0.11 + Math.sin(t * 58) * 0.015;
      bodyY = Math.sin(t * 52) * 0.25;
      lightLevel = 1.22 + 0.08 * Math.sin(t * 44);
      haloStrength = 1.22 + 0.12 * Math.sin(t * 36);

      const hitReach = smooth(TARGET_X - 8, TARGET_X + 6, beamGroundX);
      targetBurn = hitReach * (0.74 + 0.26 * Math.sin(t * 32));
      targetHitOffset = hitReach * Math.sin(t * 48) * 0.9;
    } else {
      const ru = clamp((t - T_BEAM_OFF) / (T_SKILL_END - T_BEAM_OFF), 0, 1);
      plantWide = 1 - smooth(0.35, 1.0, ru);
      beamSnapFlash = clamp(1 - ru / 0.22, 0, 1);
      tilt = lerp(-0.11, 0, ease.outBack(clamp(ru * 1.9, 0, 1)));
      lightLevel = lerp(1.06, 0.96, ru);
      haloStrength = lerp(1.02, 0.86, ru);
      eyeLookX = 2.6;
      eyeLookY = lerp(1.0, 0, smooth(0, 0.5, ru));

      scorchHeadX = BEAM_X1;
      scorchVis = 1 - smooth(0.68, 1.0, ru) * 0.22;
      scorchAgeEnd = t - T_BEAM_OFF;
      targetBurn = 0.62 * (1 - ru * 0.65);
    }
  } else {
    // Stage 6: KO — flicker -> filament snap sparks -> pitch-black glass ->
    // tips sideways onto ground -> cracks spread -> glass shards & smoke clear cleanly
    stage = 6;
    const st = t - T_SKILL_END;
    const dur = T_KO_END - T_SKILL_END;
    bodyX = X_MID;

    const carryFade = 1 - smooth(0.0, 0.32, st);
    targetVis = carryFade;
    scorchVis = carryFade * 0.72;
    scorchHeadX = BEAM_X1;
    scorchAgeEnd = t - T_BEAM_OFF;
    targetBurn = 0.24 * carryFade;

    if (st < 0.38) {
      const fu = st / 0.38;
      if (fu < 0.80) {
        const flk = Math.sin(fu * 34) + 0.55 * Math.cos(fu * 57);
        const on = flk > -0.18;
        lightLevel = on ? lerp(0.84, 0.36, fu) : 0.04;
        blackout = !on;
        haloStrength = on ? lerp(0.62, 0.16, fu) : 0;
        eyeOpen = on ? lerp(1.0, 0.52, fu) : 0.3;
        tilt = Math.sin(fu * 28) * 0.045;
      } else {
        blackout = true;
        lightLevel = 0;
        haloStrength = 0;
        eyeOpen = 0;
        filamentSnapSpark = clamp(1 - (fu - 0.80) / 0.16, 0, 1);
        snapBurstAge = (fu - 0.80) * 0.38;
      }
      moteVis = Math.max(0, 1 - fu * 1.4);
    } else if (st < 0.90) {
      const tu = (st - 0.38) / 0.52;
      blackout = true;
      lightLevel = -1;
      haloStrength = 0;
      moteVis = 0;
      const fall = ease.inCubic(tu);
      tilt = -fall * 1.53;
      bodyY = -fall * 11.2;
      crackAmt = smooth(0.62, 1.0, tu) * 0.45;
      if (st < 0.48) snapBurstAge = st - 0.30;
    } else if (st < 1.12) {
      const cu = (st - 0.90) / 0.22;
      blackout = true;
      lightLevel = -1;
      haloStrength = 0;
      moteVis = 0;
      tilt = -1.53;
      bodyY = -11.2 + Math.sin(cu * Math.PI * 2) * 0.45 * (1 - cu);
      crackAmt = lerp(0.45, 1.0, ease.outCubic(cu));
    } else {
      blackout = true;
      lightLevel = -1;
      haloStrength = 0;
      moteVis = 0;
      critterVis = 0;
      shatterAge = st - 1.12;
    }
    if (st >= dur - 0.04) {
      critterVis = 0;
    }
  }

  return {
    stage,
    bodyX,
    bodyY,
    tilt,
    squashX,
    squashY,
    lightLevel,
    filamentSnapSpark,
    snapBurstAge,
    blackout,
    blackoutDarkness,
    eyeLookX,
    eyeLookY,
    eyeOpen,
    eyeCharge,
    chargeU,
    footPhase,
    strideAmp,
    moveStepU,
    kickLifted,
    kickStrike,
    kickFlash,
    kickAge,
    flickerSparks,
    plantWide,
    haloStrength,
    haloJitterX,
    haloScale,
    moteVis,
    relightAge,
    targetVis,
    targetHitOffset,
    basicFlash,
    basicFlashPos,
    beamActive,
    beamHalfW,
    beamGroundX,
    scorchHeadX,
    scorchVis,
    scorchAgeEnd,
    beamSnapFlash,
    targetBurn,
    crackAmt,
    shatterAge,
    critterVis,
  };
}

// ---------------------------------------------------------------------------
// Painter Helpers
// ---------------------------------------------------------------------------
function drawRotatedEllipse(p, cx, cy, rx, ry, rot, col, a = 1) {
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const rMax = Math.ceil(Math.max(rx, ry)) + 1;
  p.each(cx - rMax, cy - rMax, cx + rMax, cy + rMax, (lx, ly, sx, sy) => {
    const dx = lx - cx;
    const dy = ly - cy;
    const u = (dx * cos + dy * sin) / rx;
    const v = (-dx * sin + dy * cos) / ry;
    const d2 = u * u + v * v;
    if (d2 <= 1) {
      const edge = d2 > 0.72 ? clamp((1 - d2) / 0.28, 0, 1) : 1;
      p.blendPx(sx, sy, col, a * edge);
    }
  });
}

function drawBlackoutShadow(p, cx, cy, strength) {
  if (strength <= 0.01) return;
  const rx = 50;
  const ry = 42;
  p.each(cx - rx, cy - ry, cx + rx, cy + ry, (lx, ly, sx, sy) => {
    const d = Math.hypot((lx - cx) / rx, (ly - cy) / ry);
    if (d >= 1) return;
    const fall = Math.pow(1 - d, 1.35);
    p.blendPx(sx, sy, C_BLACK_SHADOW, clamp(fall * strength, 0, 0.78));
  });
}

function drawGroundHalo(p, cx, strength, scaleX, C) {
  if (strength <= 0.01) return;
  const rx = 36 * scaleX;
  const ry = 6.0;
  p.each(cx - rx - 4, -7, cx + rx + 4, 7, (lx, ly, sx, sy) => {
    const d = Math.hypot((lx - cx) / rx, ly / ry);
    if (d >= 1) return;
    const fall = Math.pow(1 - d, 1.5);
    const col = d < 0.36 ? C[6] : d < 0.68 ? C[5] : C[4];
    p.blendPx(sx, sy, col, clamp(fall * strength * 0.46, 0, 0.78));
    p.add(sx, sy, col, clamp(fall * strength * 0.36, 0, 0.58));
  });
  p.glow(cx, 1, 38 * scaleX, C[4], clamp(strength * 0.42, 0, 0.68));
}

function drawPureBeam(p, ax, ay, bx, by, halfW, t, C) {
  const pad = Math.ceil(halfW * 2.4 + 8);
  const x0 = Math.floor(Math.min(ax, bx) - pad);
  const x1 = Math.ceil(Math.max(ax, bx) + pad);
  const y0 = Math.floor(Math.min(ay, by) - pad);
  const y1 = Math.min(3, Math.ceil(Math.max(ay, by) + pad));

  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const len = Math.sqrt(len2);

  p.each(x0, y0, x1, y1, (lx, ly, sx, sy) => {
    const proj = clamp(((lx - ax) * dx + (ly - ay) * dy) / len2, 0, 1);
    const cx = ax + dx * proj;
    const cy = ay + dy * proj;
    const d = Math.hypot(lx - cx, ly - cy);

    const wave = Math.sin(proj * len * 0.32 - t * 34) * 0.11;
    const effW = halfW * (1 + wave * (1 - proj * 0.3));
    if (d > effW * 2.35 + 3.5) return;

    const coreR = Math.max(0.8, effW * 0.45);
    const jacketR = effW;
    const auraR = effW * 2.3 + 3;

    if (d <= coreR) {
      p.blendPx(sx, sy, WHITE, 1);
      p.add(sx, sy, C[6], 0.25);
    } else if (d <= jacketR) {
      const u = (d - coreR) / Math.max(0.1, jacketR - coreR);
      const col = u < 0.55 ? mix(WHITE, C[5], u / 0.55) : mix(C[5], C[4], (u - 0.55) / 0.45);
      p.blendPx(sx, sy, col, lerp(1.0, 0.88, u));
      p.add(sx, sy, col, 0.22 * (1 - u));
    } else if (d <= auraR) {
      const u = (d - jacketR) / (auraR - jacketR);
      const fade = Math.pow(1 - u, 1.9) * 0.40;
      p.blendPx(sx, sy, C[4], fade);
      p.add(sx, sy, C[4], fade * 0.32);
    }
  });

  // Wide balanced beam halo (keeps white core + golden plasma jacket distinctly readable!)
  p.glowLine(ax, ay, bx, by, halfW * 3.0 + 7, C[4], 0.46);
}

function drawScorchTrack(p, xStart, xEnd, activeHeadX, vis, coolAge, t, C) {
  if (vis <= 0.01 || xEnd <= xStart) return;
  const span = Math.max(1, xEnd - xStart);

  p.each(xStart - 6, -3, xEnd + 6, 3, (lx, ly, sx, sy) => {
    if (lx < xStart - 2 || lx > xEnd + 2) return;
    const distFromHead = Math.max(0, activeHeadX - lx);
    const heat = clamp((1 - distFromHead / (span + 16)) * Math.exp(-coolAge * 0.78), 0, 1);
    const rowFade = Math.abs(ly) < 0.6 ? 1 : Math.abs(ly) < 1.6 ? 0.72 : 0.30;

    if (Math.abs(ly) <= 2.2) {
      p.blendPx(sx, sy, C_CHAR, clamp(vis * 0.80 * rowFade, 0, 0.88));
    }
    if (Math.abs(ly) <= 1.3 && heat > 0.04) {
      const speck = 0.86 + 0.14 * Math.sin(lx * 0.65 + coolAge * 8);
      const glowCol =
        heat > 0.72
          ? mix(C[5], WHITE, (heat - 0.72) / 0.28)
          : heat > 0.36
            ? mix(C[3], C[5], (heat - 0.36) / 0.36)
            : mix(C[2], C[4], heat / 0.36);
      const ga = clamp(vis * heat * speck * (Math.abs(ly) < 0.6 ? 1.0 : 0.68), 0, 1);
      p.blendPx(sx, sy, glowCol, ga);
      p.add(sx, sy, glowCol, ga * 0.62);
    }
  });

  // Soft radiant ground glow along the active glowing scorch track
  p.glowLine(xStart, 0, xEnd, 0, 11, C[4], clamp(vis * Math.exp(-coolAge * 0.9) * 0.45, 0, 0.55));

  // Rising glowing ember sparks drifting off the white-hot scorch trail
  const emberCount = 12;
  for (let i = 0; i < emberCount; i++) {
    const px = lerp(xStart + 3, xEnd - 1, (i + 0.5) / emberCount);
    const distFromHead = Math.max(0, activeHeadX - px);
    const localHeat = clamp((1 - distFromHead / (span + 14)) * Math.exp(-coolAge * 0.9), 0, 1);
    if (localHeat < 0.18) continue;
    const cyc = (t * (1.7 + hash01(i * 19 + 3) * 0.9) + hash01(i * 31 + 7)) % 1;
    const ex = px + Math.sin(cyc * 9 + i * 2) * 3.2;
    const ey = -1 - cyc * (10 + localHeat * 10);
    const ea = Math.sin(cyc * Math.PI) * localHeat * vis;
    if (ea > 0.08) {
      p.blend(Math.round(ex), Math.round(ey), cyc < 0.4 ? WHITE : C[5], ea);
      p.glow(ex, ey, 3.5, C[4], ea * 0.48);
    }
  }
}

function drawTargetPillar(p, xBase, vis, hitOffset, burnAmt, t, C) {
  if (vis <= 0.01) return;
  const cx = Math.round(xBase + hitOffset);
  const w = 8;
  const h = 21;

  p.each(cx - 7, -h - 3, cx + 7, 1, (lx, ly, sx, sy) => {
    const dx = lx - cx;
    const topHalfW = ly < -h + 3 ? Math.sqrt(Math.max(0, 1 - Math.pow((ly - (-h + 3)) / 3, 2))) * (w / 2) : w / 2;
    const inBody = Math.abs(dx) <= topHalfW && ly >= -h && ly <= 0;
    const isRim = !inBody && Math.abs(dx) <= topHalfW + 1 && ly >= -h - 1 && ly <= 0;

    if (isRim) {
      p.blendPx(sx, sy, C_TARGET_RIM, vis * 0.9);
      return;
    }
    if (!inBody) return;

    const bevel = dx < -1 ? C_TARGET_LIGHT : dx > 2 ? C_TARGET_RIM : C_TARGET_DARK;
    let col = bevel;
    if (burnAmt > 0.05) {
      const frontSide = clamp((-dx + 3) / 6, 0, 1);
      const midBand = clamp(1 - Math.abs(ly + 11) / 11, 0, 1);
      const heat = clamp(burnAmt * (0.50 + 0.50 * frontSide) * (0.55 + 0.45 * midBand), 0, 1);
      const heatCol = heat > 0.68 ? mix(C[5], WHITE, (heat - 0.68) / 0.32) : mix(C[2], C[5], heat / 0.68);
      col = mix(col, heatCol, clamp(heat * 0.94, 0, 0.96));
      p.add(sx, sy, heatCol, heat * 0.48 * vis);
    }
    p.blendPx(sx, sy, col, vis);
  });

  if (burnAmt > 0.20 && vis > 0.4) {
    p.glow(cx, -11, 18, C[4], burnAmt * vis * 0.58);
    for (let i = 0; i < 10; i++) {
      const cyc = (t * (1.9 + i * 0.22) + i * 0.23) % 1;
      const sx = cx - 1 + Math.sin(cyc * 7 + i * 2) * 5.5;
      const sy = -4 - (i % 4) * 4.5 - cyc * 16;
      const a = Math.sin(cyc * Math.PI) * burnAmt * vis;
      if (i % 2 === 0) {
        p.blend(Math.round(sx), Math.round(sy), cyc < 0.35 ? WHITE : C[5], a * 0.95);
        p.glow(sx, sy, 3, C[4], a * 0.42);
      } else {
        p.blend(Math.round(sx), Math.round(sy), C_VAPOUR, a * 0.45);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Draw Minimalist Cyclops Bulb Critter + Bright Radiant Bloom + Motes
// ---------------------------------------------------------------------------
function drawCyclopsBulb(p, s, t, C, parts) {
  if (s.critterVis <= 0.01) return;

  const bx = s.bodyX;
  const by = s.bodyY;
  const cos = Math.cos(s.tilt);
  const sin = Math.sin(s.tilt);
  const px = bx;
  const py = by - 2;

  const toWorld = (ux, uy) => {
    const sux = ux * s.squashX;
    const suy = (uy + 2) * s.squashY - 2;
    return [px + sux * cos - suy * sin, py + sux * sin + suy * cos];
  };

  // 1. Two tiny short stubby feet (ONLY 2 tiny short feet)
  const drawFoot = (fx, fy, strideX, strideY, isKicking = false) => {
    const [wx, wy] = toWorld(fx + strideX, fy + strideY);
    drawRotatedEllipse(p, wx, wy, isKicking ? 2.4 : 2.3, 1.6, s.tilt * 0.4, C_CONTACT_TIP, 1);
    const [ax, ay] = toWorld(fx * 0.82 + strideX * 0.45, -3.5 + strideY * 0.5);
    p.blend(Math.round((wx + ax) * 0.5), Math.round((wy + ay) * 0.5), C_BASE_SHAD, 1);
    p.blend(Math.round(wx), Math.round(wy - 0.6), C_BASE_MID, 0.85);
  };

  const fAmp = s.strideAmp;
  const fSpread = s.plantWide * 2.6;
  const lStrideX = Math.sin(s.footPhase) * 4.2 * fAmp - fSpread;
  const rStrideX = -Math.sin(s.footPhase) * 4.2 * fAmp + fSpread;
  const lLiftY = -Math.max(0, Math.cos(s.footPhase)) * 2.6 * fAmp;
  const rLiftY = -Math.max(0, -Math.cos(s.footPhase)) * 2.6 * fAmp;

  drawFoot(-3.4, -1.2, lStrideX, lLiftY);

  let kickDx = rStrideX;
  let kickDy = rLiftY;
  if (s.kickLifted > 0 || s.kickStrike > 0) {
    kickDx = s.kickLifted * 5.6 - s.kickStrike * 1.4;
    kickDy = -s.kickLifted * 5.0 - s.kickStrike * 4.6;
  }
  drawFoot(3.4, -1.2, kickDx, kickDy, s.kickLifted > 0.1 || s.kickStrike > 0.1);

  // 2. Translucent glass bulb body & metal screw cap base
  const isDeadBlack = s.lightLevel < 0;
  const litAmt = clamp(Math.max(0, s.lightLevel), 0, 1.35);
  const darkMode = s.blackout || litAmt < 0.16;

  const eyeCenterU = [s.eyeLookX * 0.42, -24.5 + s.eyeLookY * 0.35];

  p.each(bx - 42, by - 45, bx + 42, by + 5, (lx, ly, sx, sy) => {
    const dx = lx - px;
    const dy = ly - py;
    const rx = (dx * cos + dy * sin) / s.squashX;
    const ry = (-dx * sin + dy * cos + 2) / s.squashY - 2;

    if (ry >= -10 && ry <= -3.0) {
      const capHalfW = ry > -4.6 ? 4.1 : 5.4;
      if (Math.abs(rx) <= capHalfW + 0.9) {
        if (Math.abs(rx) > capHalfW || ry > -3.5) {
          p.blendPx(sx, sy, darkMode ? C_OUTLINE_DARK : C_OUTLINE_LIT, 1);
          return;
        }
        if (ry > -4.6) {
          p.blendPx(sx, sy, C_CONTACT_TIP, 1);
          return;
        }
        const threadWave = Math.sin((ry + 10) * 2.75);
        const shadeX = rx / capHalfW;
        let col = mix(C_BASE_MID, C_BASE_SHAD, clamp((shadeX + 0.3) * 0.65, 0, 1));
        if (shadeX < -0.25 && shadeX > -0.75) col = mix(col, C_BASE_RIM, 0.55);
        if (threadWave > 0.35) col = mix(col, C_BASE_TOP, 0.45);
        else if (threadWave < -0.45) col = mix(col, C_BASE_SHAD, 0.55);
        if (!darkMode && litAmt > 0.25 && ry < -7.5) {
          col = mix(col, C[5], 0.38 * clamp(litAmt, 0, 1));
        }
        p.blendPx(sx, sy, col, 1);
        return;
      }
    }

    const hw = bulbHalfWidth(ry);
    const hwUp = bulbHalfWidth(ry - 1);
    const hwDn = bulbHalfWidth(ry + 1);
    if (hw >= 0) {
      const inside = Math.abs(rx) <= hw;
      const onOutline =
        !inside &&
        ((Math.abs(rx) <= hw + 1.0 && ry >= -38 && ry <= -10) ||
          (hwUp >= 0 && Math.abs(rx) <= hwUp + 0.4) ||
          (hwDn >= 0 && Math.abs(rx) <= hwDn + 0.4));

      if (!inside && !onOutline) return;

      if (onOutline) {
        const rimCol = darkMode ? C_GLASS_DARK_RIM : mix(C_OUTLINE_LIT, C[6], 0.48 * clamp(litAmt, 0, 1));
        p.blendPx(sx, sy, rimCol, darkMode ? 0.75 : 0.92);
        return;
      }

      const edgeProx = clamp(1 - (hw - Math.abs(rx)) / 2.6, 0, 1);
      const dEye = Math.hypot(rx - eyeCenterU[0], ry - eyeCenterU[1]);
      const dFil = Math.abs(ry + 14.5 - Math.sin(rx * 1.9) * 1.15);
      const onFilament = Math.abs(rx) <= 4.3 && dFil < 0.72;

      if (isDeadBlack) {
        let col = mix(C_GLASS_DEAD, C_GLASS_DARK_IN, edgeProx * 0.45);
        if (rx < -3 && rx > -hw + 1.2 && ry < -20 && ry > -35 && edgeProx > 0.22 && edgeProx < 0.68) {
          col = mix(col, C_GLASS_DARK_SPEC, 0.35);
        }
        if (onFilament) col = rgb(30, 34, 46);
        p.blendPx(sx, sy, col, 0.92);
        return;
      }

      if (darkMode) {
        let col = mix(C_GLASS_DARK_IN, C_GLASS_DARK, edgeProx * 0.8 + (ry + 38) / 56);
        if (rx < -3 && rx > -hw + 1.2 && ry < -20 && ry > -35 && edgeProx > 0.22 && edgeProx < 0.68) {
          col = mix(col, C_GLASS_DARK_SPEC, 0.72);
        }
        if (onFilament) col = rgb(76, 62, 54);
        p.blendPx(sx, sy, col, 0.88);
        return;
      }

      // Crisp luminous internal glass glow (rich gold edge -> bright lemon interior -> crisp filament)
      const radialGlow = clamp(1 - dEye / 21, 0, 1);
      let col = mix(C[3], C[5], radialGlow * 0.85);
      col = mix(col, C[6], Math.max(0, radialGlow - 0.58) * 1.15 * Math.min(1.15, litAmt));

      if (edgeProx > 0.44) col = mix(col, C[6], (edgeProx - 0.44) * 0.88);
      if (rx < -3 && rx > -hw + 1.2 && ry < -20 && ry > -35 && edgeProx > 0.18 && edgeProx < 0.65) {
        col = mix(col, WHITE, 0.86);
      }
      if (onFilament) col = mix(C[6], WHITE, clamp(litAmt * 0.9, 0, 1));

      p.blendPx(sx, sy, col, lerp(0.86, 0.96, Math.max(edgeProx, radialGlow * 0.62)));
      p.add(sx, sy, C[4], clamp((0.06 + radialGlow * 0.10) * litAmt, 0, 0.22));
    }
  });

  // 3. Large Single Glowing Yellow Cyclops Eye
  if (!isDeadBlack) {
    const [ex, ey] = toWorld(eyeCenterU[0], eyeCenterU[1]);
    const eyeR = 6.2;
    const pupilOx = s.eyeLookX * 0.72;
    const pupilOy = s.eyeLookY * 0.55;

    p.each(ex - eyeR - 2, ey - eyeR - 2, ex + eyeR + 2, ey + eyeR + 2, (lx, ly, sx, sy) => {
      const dx = lx - ex;
      const dy = ly - ey;
      const dist = Math.hypot(dx, dy);
      if (dist > eyeR + 0.8) return;

      const localY = (-dx * sin + dy * cos) / Math.max(0.05, s.eyeOpen);
      const localX = dx * cos + dy * sin;
      if (Math.hypot(localX, localY) > eyeR) {
        if (s.eyeOpen < 0.94 && Math.abs(dy) <= 1.2 && dist <= eyeR - 0.5) {
          p.blendPx(sx, sy, darkMode ? C_EYE_LID_DARK : C[3], 0.95);
        }
        return;
      }

      if (dist > eyeR - 0.85) {
        p.blendPx(sx, sy, darkMode ? rgb(58, 48, 42) : C[3], 0.96);
        return;
      }

      const dPupil = Math.hypot(dx - pupilOx, dy - pupilOy);
      if (darkMode) {
        let col = dPupil < 1.9 ? C_EYE_DARK_PUPIL : C_EYE_DARK_IRIS;
        if (Math.hypot(dx + 1.8, dy + 2.0) < 1.2) col = rgb(178, 152, 112);
        p.blendPx(sx, sy, col, 0.96);
      } else {
        const chargeBoost = s.eyeCharge * 0.85;
        let col;
        if (dPupil < 2.2 + chargeBoost) {
          col = WHITE;
        } else if (dPupil < 4.4 + chargeBoost * 0.5) {
          col = mix(C[4], C[6], clamp((litAmt - 0.8) * 1.1 + s.eyeCharge * 0.55, 0, 0.85));
        } else {
          col = mix(C[3], C[4], clamp(litAmt * 0.72 + s.eyeCharge * 0.5, 0, 1));
        }
        if (Math.hypot(dx + 2.1, dy + 2.2) < 1.35) col = WHITE;
        p.blendPx(sx, sy, col, 1);
      }
    });
  }

  // 4. Glass fracture cracks strictly inside fallen KO bulb glass silhouette
  if (s.crackAmt > 0.02) {
    const crackBranches = [
      [[-2, -31], [1, -25], [-2, -20], [2, -15]],
      [[1, -25], [6, -22], [8, -19]],
      [[-2, -20], [-6, -17], [-7, -14]],
      [[-2, -31], [-7, -29], [-9, -25]],
    ];
    const maxSegs = Math.ceil(s.crackAmt * 12);
    let drawn = 0;
    for (const br of crackBranches) {
      for (let i = 0; i < br.length - 1; i++) {
        if (drawn >= maxSegs) break;
        const [ax, ay] = toWorld(br[i][0], br[i][1]);
        const [bx0, by0] = toWorld(br[i + 1][0], br[i + 1][1]);
        for (let k = 0; k <= 10; k++) {
          const u = k / 10;
          const ux = lerp(br[i][0], br[i + 1][0], u);
          const uy = lerp(br[i][1], br[i + 1][1], u);
          if (Math.abs(ux) > Math.max(0, bulbHalfWidth(uy) - 1.1)) continue;
          const cx = Math.round(lerp(ax, bx0, u));
          const cy = Math.round(lerp(ay, by0, u));
          p.blend(cx, cy, C_GLASS_DARK_SPEC, 0.94);
          p.blend(cx + 1, cy, C_OUTLINE_DARK, 0.65);
        }
        drawn++;
      }
    }
  }

  // 5. WIDE RADIANT AMBIENT LIGHT BLOOM (smooth volumetric glow around bulb without washing out eye)
  if (!darkMode && !isDeadBlack && litAmt > 0.25) {
    const [gx, gy] = toWorld(0, -24);
    const rOuter = 60 + Math.max(0, litAmt - 0.95) * 24 + s.eyeCharge * 14;
    p.glow(gx, gy, rOuter, C[4], clamp(0.38 * litAmt, 0, 0.50));
    p.glow(gx, gy, 32 + s.eyeCharge * 6, C[5], clamp(0.24 * litAmt, 0, 0.34));
  }

  // 6. Floating luminous motes & sparkle glints (Idle / Relight / Move / Skill)
  if (s.moteVis > 0.02 && !darkMode && !isDeadBlack) {
    for (let i = 0; i < parts.motes.length; i++) {
      const m = parts.motes[i];
      const ang = m.baseAng + t * m.angSpd;
      const mx = bx + Math.cos(ang) * m.radX;
      const my = by - 23 + Math.sin(ang) * m.radY + Math.sin(t * m.bobSpd + m.phase) * 2.4;
      if (my > 0) continue;
      const tw = 0.50 + 0.50 * (0.5 + 0.5 * Math.sin(t * 4.2 + m.phase));
      const a = tw * s.moteVis;
      const ix = Math.round(mx);
      const iy = Math.round(my);
      p.blend(ix, iy, WHITE, a * 0.95);
      p.blend(ix + 1, iy, C[5], a * 0.45);
      p.blend(ix - 1, iy, C[5], a * 0.45);
      p.blend(ix, iy - 1, C[5], a * 0.45);
      p.glow(mx, my, m.glint ? 6.5 : 4.2, C[5], a * 0.55);
      if (m.glint && tw > 0.80) {
        p.blend(ix, iy + 1, C[5], a * 0.45);
      }
    }
  }

  // 7. Stage 2 Eco Quirk particles: flicker sparks, kick sparks, and snap-relight burst!
  if (s.flickerSparks > 0.05) {
    const cnt = 6;
    for (let i = 0; i < cnt; i++) {
      const cyc = (t * 9.5 + i * 0.37) % 1;
      if (cyc > 0.48) continue;
      const u = cyc / 0.48;
      const a = (i / cnt) * TAU + Math.floor(t * 14) * 1.3;
      const r = lerp(5, 16, u);
      const sx0 = bx + Math.cos(a) * r;
      const sy0 = by - 9 + Math.sin(a) * r * 0.6;
      if (sy0 <= 0) {
        p.blend(Math.round(sx0), Math.round(sy0), u < 0.4 ? WHITE : C[5], (1 - u) * 0.95);
        p.glow(sx0, sy0, 4, C[5], (1 - u) * 0.65);
      }
    }
  }

  if (s.kickFlash > 0.02) {
    const [kx, ky] = toWorld(5.0, -6.5);
    sparkle(p, kx, ky, Math.round(3 * s.kickFlash) + 1, C[5], C[4], 0.85 * s.kickFlash);
  }

  if (s.kickAge >= 0 && s.kickAge < 0.36) {
    const [kx, ky] = toWorld(5.0, -6.5);
    const u = s.kickAge / 0.36;
    for (let i = 0; i < 8; i++) {
      const ang = -2.4 + (i / 7) * 2.2;
      const spd = 22 + hash01(i * 19 + 5) * 22;
      const sx0 = kx + Math.cos(ang) * spd * s.kickAge;
      const sy0 = ky + Math.sin(ang) * spd * s.kickAge + 45 * s.kickAge * s.kickAge;
      if (sy0 <= 0) {
        p.blend(Math.round(sx0), Math.round(sy0), u < 0.4 ? WHITE : C[5], clamp(1 - u, 0, 1));
        p.glow(sx0, sy0, 3.5, C[4], (1 - u) * 0.55);
      }
    }
  }

  if (s.relightAge >= 0 && s.relightAge < 0.72) {
    const [gx, gy] = toWorld(0, -23);
    if (s.relightAge < 0.16) {
      const fu = 1 - s.relightAge / 0.16;
      sparkle(p, gx, gy, Math.round(7 * fu), C[5], C[4], 0.70 * fu);
      p.glow(gx, gy, 56 + (1 - fu) * 22, C[5], fu * 0.58);
    }
    for (let i = 0; i < parts.relightMotes.length; i++) {
      const rm = parts.relightMotes[i];
      if (s.relightAge >= rm.life) continue;
      const u = s.relightAge / rm.life;
      const mx = gx + rm.vx * s.relightAge;
      const my = gy + rm.vy * s.relightAge + 14 * s.relightAge * s.relightAge;
      if (my > 0) continue;
      const a = 1 - ease.inCubic(u);
      p.blend(Math.round(mx), Math.round(my), u < 0.35 ? WHITE : C[5], a);
      p.glow(mx, my, rm.glint ? 6 : 4, C[5], a * 0.70);
    }
  }

  // 8. Stage 3 Move ("小灯碎步") step-dust & trailing floor spark motes
  if (s.moveStepU > 0.05) {
    for (let i = 0; i < 10; i++) {
      const cyc = (t * (3.8 + (i % 3) * 0.9) + i * 0.19) % 1;
      const px0 = bx - 4 - cyc * (16 + (i % 4) * 4);
      const py0 = -1 - Math.sin(cyc * Math.PI) * (5 + (i % 3) * 2.5);
      const a = Math.sin(cyc * Math.PI) * s.moveStepU;
      if (a > 0.06) {
        p.blend(Math.round(px0), Math.round(py0), i % 2 === 0 ? C[5] : C[6], a * 0.92);
        p.glow(px0, py0, 4, C[4], a * 0.52);
      }
    }
  }

  // 9. Stage 6 KO electrical filament snap sparks inside glass dome
  if (s.filamentSnapSpark > 0.02) {
    const [fx, fy] = toWorld(0, -15);
    sparkle(p, fx, fy, Math.round(4 * s.filamentSnapSpark) + 1, WHITE, C[5], 0.95 * s.filamentSnapSpark);
  }
  if (s.snapBurstAge >= 0 && s.snapBurstAge < 0.24) {
    const [fx, fy] = toWorld(0, -16);
    const u = s.snapBurstAge / 0.24;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const r = lerp(2, 11, ease.outCubic(u));
      const sx0 = fx + Math.cos(a) * r;
      const sy0 = fy + Math.sin(a) * r;
      p.blend(Math.round(sx0), Math.round(sy0), u < 0.4 ? WHITE : C[5], 1 - u);
      p.glow(sx0, sy0, 3.5, C[4], (1 - u) * 0.55);
    }
  }
}

// ---------------------------------------------------------------------------
// KO Dissolution: bright twinkling glass shards + residual micro-embers + vapour
// ---------------------------------------------------------------------------
function drawKOShatter(p, s, parts, C) {
  if (s.shatterAge < 0) return;
  const age = s.shatterAge;
  const cx = s.bodyX - 12;
  const cy = -8;

  if (age < 0.14) {
    const pa = 1 - age / 0.14;
    p.glow(cx, cy, 24 * (1 - age / 0.14) + 6, C_GLASS_DARK_SPEC, pa * 0.65);
  }

  for (let i = 0; i < parts.wisps.length; i++) {
    const w = parts.wisps[i];
    const wa = age - w.delay;
    if (wa <= 0 || wa >= w.life) continue;
    const u = wa / w.life;
    const wx = cx + w.ox + w.vx * wa + Math.sin(wa * 9 + i) * 2.0;
    const wy = cy + w.oy + w.vy * wa;
    if (wy > 1) continue;
    const r = lerp(w.r0, w.r1, ease.outCubic(u));
    const alpha = Math.sin(u * Math.PI) * 0.42 * (1 - u * 0.52);

    p.each(wx - r - 1, wy - r - 1, wx + r + 1, Math.min(1, wy + r + 1), (lx, ly, sx, sy) => {
      const d = Math.hypot(lx - wx, ly - wy);
      if (d < r) p.blendPx(sx, sy, C_VAPOUR, (1 - d / r) * alpha);
    });
  }

  for (let i = 0; i < parts.shards.length; i++) {
    const sh = parts.shards[i];
    if (age >= sh.life) continue;
    const u = age / sh.life;
    const sx0 = cx + sh.ox + sh.vx * age;
    let sy0 = cy + sh.oy + sh.vy * age + 0.5 * 82 * age * age;
    if (sy0 > -1) sy0 = -1 - Math.abs(sy0 + 1) * 0.38;
    const twinkle = 0.55 + 0.45 * Math.sin(age * sh.spinSpd + i);
    const a = clamp((1 - ease.inCubic(u)) * twinkle * sh.bright, 0, 1);
    const isWarmEmber = i % 5 === 0 && u < 0.65;
    const col = isWarmEmber ? C[5] : twinkle > 0.72 ? WHITE : C_GLASS_DARK_SPEC;
    const ix = Math.round(sx0);
    const iy = Math.round(sy0);
    p.blend(ix, iy, col, a);
    if (sh.size > 1) p.blend(ix + 1, iy, C_GLASS_DARK_RIM, a * 0.7);
    if (twinkle > 0.72 || isWarmEmber) {
      p.glow(sx0, sy0, 4.0, isWarmEmber ? C[4] : C_GLASS_DARK_SPEC, a * 0.48);
    }
  }
}

// ---------------------------------------------------------------------------
// Exported Pure FX Entry Point (draw(p, t, o))
// ---------------------------------------------------------------------------
export function draw(p, t, o) {
  if (t >= meta.duration - 1e-4) return;
  const C = fit(o?.palette ?? PAL.volt, 7);
  const parts = makeParticles(o?.seed ?? 1);
  const s = sampleState(t);

  // 1. Darken surroundings locally when Eco Quirk SNAPS off the lights
  if (s.blackout && s.stage === 2 && s.blackoutDarkness > 0.01) {
    drawBlackoutShadow(p, s.bodyX, -14, s.blackoutDarkness);
  }

  // 2. Radiant warm light pool cast across the brick floor beneath the bulb
  drawGroundHalo(p, s.bodyX + s.haloJitterX, s.haloStrength, s.haloScale, C);

  // 3. Continuous glowing ground scorch track + rising scorched embers
  drawScorchTrack(p, BEAM_X0, s.scorchHeadX, s.beamActive ? s.beamGroundX : s.scorchHeadX, s.scorchVis, s.scorchAgeEnd, t, C);

  // 4. Minimalist target post (Stages 4 & 5)
  drawTargetPillar(p, TARGET_X, s.targetVis, s.targetHitOffset, s.targetBurn, t, C);

  // 5. Minimalist Cyclops Bulb body + bright glowing eye + screw cap + tiny feet + particles
  drawCyclopsBulb(p, s, t, C, parts);

  // 6. KO shattering glass shards, embers & white vapour wisps
  drawKOShatter(p, s, parts, C);

  // 7. Basic Attack tiny direct contact yellow flash (plain & unadorned — zero extra FX)
  if (s.basicFlash > 0.02) {
    const [fx, fy] = s.basicFlashPos;
    const r = 5.8 * s.basicFlash + 1.4;
    p.each(fx - r - 1, fy - r - 1, fx + r + 1, fy + r + 1, (lx, ly, sx, sy) => {
      const d = Math.hypot(lx - fx, ly - fy);
      if (d <= r) {
        const u = d / r;
        const col = u < 0.45 ? WHITE : C[5];
        p.blendPx(sx, sy, col, clamp((1 - u) * s.basicFlash, 0, 1));
      }
    });
    p.glow(fx, fy, 12, C[5], s.basicFlash * 0.72);
  }

  // 8. Skill Attack: bright eye charge + converging motes + blazing sweeping beam + impact particles
  if (s.eyeCharge > 0.04 && s.stage === 5) {
    const cos = Math.cos(s.tilt);
    const sin = Math.sin(s.tilt);
    const px = s.bodyX;
    const py = s.bodyY - 2;
    const exU = s.eyeLookX * 0.42;
    const eyU = -24.5 + s.eyeLookY * 0.35;
    const ex = px + exU * cos - (eyU + 2) * sin;
    const ey = py + exU * sin + (eyU + 2) * cos - 2;

    // Crisp eye focus flare & converging charge particles (5A)
    p.glow(ex, ey, 26 + s.eyeCharge * 12, C[5], clamp(s.eyeCharge * 0.48, 0, 0.58));
    if (!s.beamActive && s.chargeU > 0.02) {
      for (let i = 0; i < parts.chargeMotes.length; i++) {
        const cm = parts.chargeMotes[i];
        const cu = clamp((s.chargeU - cm.phase * 0.25) / 0.75, 0, 1);
        if (cu <= 0 || cu >= 1) continue;
        const rad = lerp(cm.r0, 2, ease.inCubic(cu));
        const ang = cm.ang0 + cu * 2.2;
        const mx = ex + Math.cos(ang) * rad;
        const my = ey + Math.sin(ang) * rad * 0.75;
        if (my > 0) continue;
        const a = Math.sin(cu * Math.PI);
        p.blend(Math.round(mx), Math.round(my), cu > 0.6 ? WHITE : C[5], a);
        p.glow(mx, my, 4.5, C[5], a * 0.65);
      }
      if (s.chargeU > 0.45) {
        sparkle(p, ex + 2, ey, Math.round((s.chargeU - 0.45) * 11), C[5], C[4], s.eyeCharge * 0.65);
      }
    }

    if (s.beamActive) {
      drawPureBeam(p, ex + 3.2, ey + 0.8, s.beamGroundX, 0, s.beamHalfW, t, C);

      // Blazing ground laser impact flare & volumetric bloom
      const fr = s.beamHalfW * 2.4 + 3.0;
      p.each(s.beamGroundX - fr, -fr, s.beamGroundX + fr, 3, (lx, ly, sx, sy) => {
        const d = Math.hypot(lx - s.beamGroundX, ly * 1.35);
        if (d > fr) return;
        const u = d / fr;
        const col = u < 0.40 ? WHITE : u < 0.74 ? C[5] : C[4];
        const a = clamp(Math.pow(1 - u, 1.5), 0, 1);
        p.blendPx(sx, sy, col, a);
        p.add(sx, sy, col, a * 0.38);
      });
      p.glow(s.beamGroundX, -1, 32, C[5], 0.64);
      p.glow(ex + 2, ey, 24, C[6], 0.42);

      // Continuous molten impact sparks & bright drifting embers splashing off the sweeping laser point
      for (let i = 0; i < 14; i++) {
        const age = (t * 7.2 + i * 0.17) % 0.42;
        const ang = -0.20 - hash01(i * 17 + Math.floor(t * 18)) * 2.15;
        const spd = 28 + hash01(i * 29 + 5) * 44;
        const spx = s.beamGroundX + Math.cos(ang) * spd * age;
        const spy = -1 + Math.sin(ang) * spd * age + 78 * age * age;
        if (spy <= 1) {
          const a = clamp(1 - age / 0.42, 0, 1);
          p.blend(Math.round(spx), Math.round(spy), age < 0.16 ? WHITE : C[5], a);
          p.glow(spx, spy, 4, C[4], a * 0.58);
        }
      }
    }
  }

  // Final crisp SNAP star-flare pinch right as the beam extinguishes
  if (s.beamSnapFlash > 0.02) {
    sparkle(p, BEAM_X1, -1, Math.round(6 * s.beamSnapFlash) + 1, WHITE, C[5], s.beamSnapFlash * 0.95);
    p.glow(BEAM_X1, -1, 24 * s.beamSnapFlash + 4, C[5], s.beamSnapFlash * 0.85);
  }
}
