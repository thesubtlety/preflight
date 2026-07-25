// Performance model for the PA-20 Pacer (150 hp).
//
// Everything here is pure — no React, no DOM — so the numbers that a pilot sees
// can be unit tested. The UI is responsible for rendering only.
//
// Distances are modelled in two segments, because the ground run and the air
// segment degrade for different reasons:
//
//   over-50 distance = ground roll + air distance
//
// Runway surface changes rolling friction and braking, so it applies to the
// ground roll only. Density altitude hurts the air segment more than the ground
// run, because the climb gradient collapses faster than acceleration does.

export const AIRCRAFT = {
  model: 'PA-20 Pacer',
  maxGrossWeight: 1950,
  emptyWeight: 1100,
  basePerformance: {
    takeoffRoll: 1320,
    takeoffOver50: 1725,
    landingRoll: 600,
    landingOver50: 1440,
    climbRate: 690,
  },
};

const ISA_SEA_LEVEL_TEMP_F = 59;
const ISA_LAPSE_F_PER_1000FT = 3.57; // 1.98 degC/1000 ft
const DA_FT_PER_DEG_C = 118.8;
const STANDARD_ALTIMETER = 29.92;

// Distance scales as (density ratio)^-exponent.
//
// IMPORTANT: these are GROUND ROLL exponents, calibrated so that the *total*
// over-50 distance — ground roll plus the air segment, which carries its own
// climb-gradient penalty below — lands on the published anchors: 1.12x at
// 1,000 ft DA (the 12%-per-1,000-ft rule of thumb this model was originally
// built on) and 2.00x at 6,000 ft DA (distance doubles). Calibrating the
// exponent against total distance and then *also* applying the climb penalty
// charges the same effect twice: it overshoots by 15% at 6,000 ft DA and 35%
// at 11,000 ft. Any change to the air-segment treatment must re-derive these.
//
// Solving the two anchors independently gives 3.17 and 3.07, so a single
// constant fits both; 3.12 splits them (1.118x and 2.016x).
const TAKEOFF_DENSITY_EXPONENT = 3.12;

// Below ISA the exponent is smaller, and derived rather than fitted. The value
// above is an empirical fit over the hot/high range, where it absorbs effects
// that do not run backwards — most of all the way a normally aspirated engine's
// power falls off faster than density does. Extrapolating it into cold air
// claims a far larger credit than is supportable. First principles instead:
// liftoff TAS-squared scales as 1/sigma and thrust scales roughly with sigma,
// so total distance goes as sigma^-2 to sigma^-2.4. 2.08 is the ground-roll
// exponent that puts the total at sigma^-2.3.
//
// Note this only differs from the hot-side curve when DA itself is negative. A
// cold day at a high field still has a positive DA and is credited in full.
const TAKEOFF_SUB_ISA_EXPONENT = 2.08;

// Landing is far less density sensitive: touchdown speed rises with altitude but
// braking friction does not care about air density. 1.6 reproduces the previous
// 5%-per-1,000-ft calibration near sea level without misbehaving at the extremes.
const LANDING_DENSITY_EXPONENT = 1.6;

// Below ISA: ground roll goes as V_td^2, i.e. 1/sigma, and the air segment as
// TAS, i.e. sigma^-0.5. About 1.0 overall.
const LANDING_SUB_ISA_EXPONENT = 1.0;

const TAKEOFF_WEIGHT_EXPONENT = 2.0; // V_lof^2 / acceleration, both linear in weight
const LANDING_WEIGHT_EXPONENT = 1.5;

const CLIMB_DECAY_PER_1000FT = 0.92;

// Standard POH wind note: reduce distances 10% per 9 kt of headwind, increase
// them 10% per 2 kt of tailwind. The headwind credit is capped because the note
// is only validated over a modest range, and because an uncapped credit reaches
// zero distance at 90 kt.
const MAX_HEADWIND_CREDIT_KT = 30;

export const TAKEOFF_SURFACE_FACTORS = {
  paved: 1.0,
  grass_dry: 1.15,
  grass_wet: 1.25,
};

// Landing penalties are larger than takeoff penalties: grass does not just add
// rolling drag, it removes braking. Wet grass roughly halves the achievable
// braking coefficient, so the ground roll roughly doubles.
export const LANDING_SURFACE_FACTORS = {
  paved: 1.0,
  grass_dry: 1.3,
  grass_wet: 2.0,
};

const DEFAULT_SURFACE = 'grass_dry';

// Inputs are clamped rather than trusted. A blank number field, a half-typed
// altimeter setting, or a pasted value can otherwise produce Infinity or
// negative distances downstream.
const LIMITS = {
  fieldElevation: [-1500, 20000],
  actualRunwayLength: [0, 30000],
  altimeterSetting: [25, 32],
  temperature: [-80, 140],
  dewpoint: [-80, 140],
  aircraftWeight: [AIRCRAFT.emptyWeight, 4000],
  windComponent: [-30, 60],
};

export const DEFAULT_INPUTS = {
  fieldElevation: 0,
  actualRunwayLength: 3000,
  altimeterSetting: STANDARD_ALTIMETER,
  temperature: 59,
  dewpoint: 45,
  aircraftWeight: AIRCRAFT.maxGrossWeight,
  windComponent: 0,
  runwaySurface: 'paved',
};

const clamp = (value, [min, max]) => Math.min(max, Math.max(min, value));

function toNumber(value, fallback) {
  const parsed = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function normalizeInputs(raw = {}) {
  const out = { runwaySurface: raw.runwaySurface || DEFAULT_INPUTS.runwaySurface };
  for (const key of Object.keys(LIMITS)) {
    out[key] = clamp(toNumber(raw[key], DEFAULT_INPUTS[key]), LIMITS[key]);
  }
  return out;
}

/** FAA field-elevation approximation: 1,000 ft per inch of mercury. */
export function pressureAltitude(fieldElevation, altimeterSetting) {
  return fieldElevation + (STANDARD_ALTIMETER - altimeterSetting) * 1000;
}

export function isaTempF(pressureAlt) {
  return ISA_SEA_LEVEL_TEMP_F - (ISA_LAPSE_F_PER_1000FT * pressureAlt) / 1000;
}

export function densityAltitude(pressureAlt, temperatureF) {
  const deviationC = (temperatureF - isaTempF(pressureAlt)) / 1.8;
  return pressureAlt + DA_FT_PER_DEG_C * deviationC;
}

/** ISA density ratio (sigma) at a given density altitude. Valid below ISA too. */
export function densityRatio(densityAlt) {
  return Math.pow(1 - 6.87535e-6 * densityAlt, 4.2559);
}

/**
 * Distance penalty for density altitude.
 *
 * Uses a shallower exponent below ISA than above it — see the exponent
 * definitions above. Both branches pass through 1.0 at ISA, so a standard day
 * always returns exactly the book numbers. The previous linear form extrapolated
 * a 70% reduction at -30 degF, roughly three times the plausible benefit.
 */
export function densityFactor(densityAlt, exponentAbove, exponentBelow = exponentAbove) {
  const exponent = densityAlt >= 0 ? exponentAbove : exponentBelow;
  return Math.pow(densityRatio(densityAlt), -exponent);
}

/**
 * Climb performance versus density altitude. Above ISA this is the calibrated
 * 8%-per-1,000-ft decay. Below ISA, climb rate is taken as proportional to
 * density, since rate of climb tracks excess power — a smaller credit than
 * running the 0.92 decay backwards would give.
 */
export function climbDensityFactor(densityAlt) {
  if (densityAlt >= 0) return Math.pow(CLIMB_DECAY_PER_1000FT, densityAlt / 1000);
  return densityRatio(densityAlt);
}

export function windFactor(windComponentKt) {
  if (windComponentKt > 0) {
    const credited = Math.min(windComponentKt, MAX_HEADWIND_CREDIT_KT);
    return 1 - (credited / 9) * 0.1;
  }
  return 1 + (Math.abs(windComponentKt) / 2) * 0.1;
}

/** Magnus/Bolton saturation vapour pressure, hPa, from degrees Fahrenheit. */
export function saturationVaporPressure(tempF) {
  const tempC = ((tempF - 32) * 5) / 9;
  return 6.112 * Math.exp((17.67 * tempC) / (tempC + 243.5));
}

export function relativeHumidity(temperatureF, dewpointF) {
  const ratio = saturationVaporPressure(dewpointF) / saturationVaporPressure(temperatureF);
  return Math.min(100, Math.max(0, ratio * 100));
}

/** Maps an FAA surface code to one of our three categories. */
export function normalizeSurface(surface) {
  if (!surface) return DEFAULT_SURFACE;
  const s = String(surface).toUpperCase();
  if (/WATER|SNOW|ICE|MUD/.test(s)) return 'grass_wet';
  const unpaved = /TURF|GRASS|GRS|SOD|DIRT|GRVL|GVL|GRAVEL|SAND|CORAL/.test(s);
  if (/ASPH|CONC|PEM|BITUM|TARMAC|MACADAM/.test(s) && !unpaved) return 'paved';
  // Gravel, dirt, unrecognised codes and mixed surfaces all fall through to
  // grass: guessing "paved" for an unknown surface is the optimistic direction.
  return DEFAULT_SURFACE;
}

/**
 * Distances, climb and margins for one set of conditions.
 * Does not solve for maximum weight — see computePerformance.
 */
export function computeDistances(raw) {
  const inputs = normalizeInputs(raw);
  const base = AIRCRAFT.basePerformance;

  const pressureAlt = pressureAltitude(inputs.fieldElevation, inputs.altimeterSetting);
  const densityAlt = densityAltitude(pressureAlt, inputs.temperature);

  const weightRatio = inputs.aircraftWeight / AIRCRAFT.maxGrossWeight;
  const wind = windFactor(inputs.windComponent);
  const takeoffSurface =
    TAKEOFF_SURFACE_FACTORS[inputs.runwaySurface] ?? TAKEOFF_SURFACE_FACTORS[DEFAULT_SURFACE];
  const landingSurface =
    LANDING_SURFACE_FACTORS[inputs.runwaySurface] ?? LANDING_SURFACE_FACTORS[DEFAULT_SURFACE];

  // Takeoff. The air segment carries an extra penalty because clearing 50 ft
  // depends on climb gradient, which decays faster with density altitude than
  // ground acceleration does. Surface never touches the air segment.
  const takeoffDensity = densityFactor(densityAlt, TAKEOFF_DENSITY_EXPONENT, TAKEOFF_SUB_ISA_EXPONENT);
  const takeoffWeight = Math.pow(weightRatio, TAKEOFF_WEIGHT_EXPONENT);
  const climbFactor = climbDensityFactor(densityAlt);
  const takeoffCommon = takeoffDensity * takeoffWeight * wind;

  const takeoffRoll = base.takeoffRoll * takeoffCommon * takeoffSurface;
  const takeoffAir = (base.takeoffOver50 - base.takeoffRoll) * takeoffCommon * (1 / climbFactor);
  const takeoffOver50 = takeoffRoll + takeoffAir;

  // Landing. Wind applies here too — a tailwind landing is the case this tool
  // most needs to catch, and the previous model ignored it entirely.
  const landingDensity = densityFactor(densityAlt, LANDING_DENSITY_EXPONENT, LANDING_SUB_ISA_EXPONENT);
  const landingWeight = Math.pow(weightRatio, LANDING_WEIGHT_EXPONENT);
  const landingCommon = landingDensity * landingWeight * wind;

  const landingRoll = base.landingRoll * landingCommon * landingSurface;
  const landingAir = (base.landingOver50 - base.landingRoll) * landingCommon;
  const landingOver50 = landingRoll + landingAir;

  const climbRate = Math.max(0, (base.climbRate * climbFactor) / weightRatio);

  const requiredRunway = Math.max(takeoffOver50, landingOver50);
  const runwaySafetyMargin =
    inputs.actualRunwayLength > 0 ? (inputs.actualRunwayLength / requiredRunway - 1) * 100 : -100;

  return {
    inputs,
    pressureAltitude: pressureAlt,
    densityAltitude: densityAlt,
    relativeHumidity: relativeHumidity(inputs.temperature, inputs.dewpoint),
    takeoffRoll,
    takeoffOver50,
    landingRoll,
    landingOver50,
    climbRate,
    requiredRunway,
    runwaySafetyMargin,
  };
}

/**
 * Heaviest weight whose *required* runway — takeoff or landing, whichever is
 * longer — still fits. Solved numerically because the two segments no longer
 * share a single invertible exponent, and because the binding constraint can
 * switch between takeoff and landing (a headwind shrinks takeoff faster than
 * landing, so landing can become the limit).
 *
 * The search is bounded by empty weight: reporting a "maximum weight" below the
 * weight of the empty aeroplane is not a usable answer, so that case is returned
 * as runwayTooShort instead.
 */
export function solveMaxSafeWeight(raw) {
  const inputs = normalizeInputs(raw);
  const { emptyWeight, maxGrossWeight } = AIRCRAFT;

  const fits = (weight) =>
    computeDistances({ ...inputs, aircraftWeight: weight }).requiredRunway <=
    inputs.actualRunwayLength;

  if (!fits(emptyWeight)) return { maxSafeWeight: emptyWeight, runwayTooShort: true };
  if (fits(maxGrossWeight)) return { maxSafeWeight: maxGrossWeight, runwayTooShort: false };

  let low = emptyWeight;
  let high = maxGrossWeight;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (fits(mid)) low = mid;
    else high = mid;
  }
  return { maxSafeWeight: low, runwayTooShort: false };
}

export function computePerformance(raw) {
  const results = computeDistances(raw);
  const { maxSafeWeight, runwayTooShort } = solveMaxSafeWeight(raw);
  // Compared against what was typed, not the clamped value, so the UI can say
  // "that is below empty weight" instead of silently substituting a number.
  const enteredWeight = toNumber(raw?.aircraftWeight, DEFAULT_INPUTS.aircraftWeight);
  return {
    ...results,
    maxSafeWeight,
    runwayTooShort,
    weightBelowEmpty: enteredWeight < AIRCRAFT.emptyWeight,
    weightAboveGross: enteredWeight > AIRCRAFT.maxGrossWeight,
  };
}

/** Takeoff distance against weight, at the current conditions. */
export function takeoffWeightCurve(raw) {
  const inputs = normalizeInputs(raw);
  const data = [];
  for (let weight = AIRCRAFT.emptyWeight; weight <= AIRCRAFT.maxGrossWeight; weight += 50) {
    const r = computeDistances({ ...inputs, aircraftWeight: weight });
    data.push({
      weight,
      takeoffRoll: Math.round(r.takeoffRoll),
      takeoffOver50: Math.round(r.takeoffOver50),
    });
  }
  return data;
}

/** Takeoff distance against temperature, at the current elevation and weight. */
export function takeoffTemperatureCurve(raw) {
  const inputs = normalizeInputs(raw);
  const data = [];
  for (let temperature = 0; temperature <= 110; temperature += 5) {
    const r = computeDistances({ ...inputs, temperature });
    data.push({
      temperature,
      takeoffRoll: Math.round(r.takeoffRoll),
      takeoffOver50: Math.round(r.takeoffOver50),
      densityAltitude: Math.round(r.densityAltitude),
    });
  }
  return data;
}
