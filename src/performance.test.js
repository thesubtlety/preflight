import { describe, it, expect } from 'vitest';
import {
  AIRCRAFT,
  computeDistances,
  computePerformance,
  densityAltitude,
  densityFactor,
  densityRatio,
  isaTempF,
  normalizeSurface,
  pressureAltitude,
  relativeHumidity,
  solveMaxSafeWeight,
  takeoffTemperatureCurve,
  takeoffWeightCurve,
  windFactor,
} from './performance';

/** Sea level, standard day, max gross, paved, calm. */
const SL = {
  fieldElevation: 0,
  altimeterSetting: 29.92,
  temperature: 59,
  dewpoint: 45,
  aircraftWeight: 1950,
  windComponent: 0,
  runwaySurface: 'paved',
  actualRunwayLength: 3000,
};

const at = (overrides) => computeDistances({ ...SL, ...overrides });

describe('atmosphere', () => {
  it('adds 1,000 ft of pressure altitude per inch below standard', () => {
    expect(pressureAltitude(0, 29.92)).toBe(0);
    expect(pressureAltitude(0, 28.92)).toBeCloseTo(1000, 6);
    expect(pressureAltitude(1500, 30.42)).toBeCloseTo(1000, 6);
  });

  it('uses the ISA lapse rate of 1.98 degC per 1,000 ft', () => {
    expect(isaTempF(0)).toBeCloseTo(59, 6);
    expect(isaTempF(5000)).toBeCloseTo(41.15, 6);
  });

  it('equals pressure altitude on a standard day', () => {
    expect(densityAltitude(0, 59)).toBeCloseTo(0, 6);
    expect(densityAltitude(5000, isaTempF(5000))).toBeCloseTo(5000, 6);
  });

  it('adds about 66 ft per degree F of deviation', () => {
    expect(densityAltitude(0, 60) - densityAltitude(0, 59)).toBeCloseTo(66, 1);
  });

  it('computes relative humidity from the Magnus formula', () => {
    expect(relativeHumidity(59, 59)).toBeCloseTo(100, 6);
    expect(relativeHumidity(59, 45)).toBeCloseTo(59.67, 1);
  });

  it('never reports humidity above 100% when dewpoint exceeds temperature', () => {
    expect(relativeHumidity(50, 70)).toBe(100);
  });
});

/**
 * On a standard day, density altitude equals field elevation, so this gives a
 * clean way to probe a specific DA without hitting the temperature clamps.
 */
const atDensityAltitude = (da) => at({ fieldElevation: da, temperature: isaTempF(da) });

describe('density altitude calibration', () => {
  // These assert on TOTAL over-50 distance, not on densityFactor alone. The
  // published anchors describe total distance, and the exponent is only one of
  // two things acting on it — the air segment also carries a climb penalty.
  // Testing the exponent in isolation let a double-count of that penalty ship:
  // the exponent hit 1.12 and 2.00 exactly while the total overshot by 15% at
  // 6,000 ft DA and 35% at 11,000 ft.
  it('increases total takeoff distance 12% at 1,000 ft DA', () => {
    const factor = atDensityAltitude(1000).takeoffOver50 / AIRCRAFT.basePerformance.takeoffOver50;
    expect(factor).toBeCloseTo(1.12, 2);
  });

  it('doubles total takeoff distance at 6,000 ft DA', () => {
    const factor = atDensityAltitude(6000).takeoffOver50 / AIRCRAFT.basePerformance.takeoffOver50;
    expect(factor).toBeCloseTo(2.0, 1);
    // The old linear model gave only 1.72 here — the error this replaces.
    expect(factor).toBeGreaterThan(1.72);
  });

  it('does not charge the climb penalty twice at high DA', () => {
    // Regression guard: with the exponent mis-calibrated against total distance
    // and the climb penalty also applied, DA 11,000 came out at 4.92x.
    const factor = atDensityAltitude(11000).takeoffOver50 / AIRCRAFT.basePerformance.takeoffOver50;
    expect(factor).toBeLessThan(4.0);
    expect(factor).toBeGreaterThan(3.5);
  });

  it('keeps landing calibrated to about 5% per 1,000 ft', () => {
    const factor = atDensityAltitude(1000).landingOver50 / AIRCRAFT.basePerformance.landingOver50;
    expect(factor).toBeCloseTo(1.05, 2);
  });

  it('credits cold air, matching the derived sigma^-2.3 for total distance', () => {
    for (const temperature of [32, 0, -30]) {
      const r = at({ temperature });
      const total = r.takeoffOver50 / AIRCRAFT.basePerformance.takeoffOver50;
      const derived = Math.pow(densityRatio(r.densityAltitude), -2.3);
      expect(total).toBeCloseTo(derived, 3);
    }
  });
});

describe('density factor', () => {
  it('is exactly 1.0 at ISA', () => {
    expect(densityRatio(0)).toBeCloseTo(1, 6);
    expect(densityFactor(0, 3.12, 2.08)).toBe(1);
  });

  it('credits cold air below ISA', () => {
    expect(densityFactor(-2000, 3.12, 2.08)).toBeLessThan(1);
    expect(densityFactor(-3894, 3.12, 2.08)).toBeCloseTo(0.7915, 3);
  });

  it('credits cold air less than the hot-side exponent would, and less than the old linear model', () => {
    const da = -3894; // sea level, 0 degF
    const credited = densityFactor(da, 3.12, 2.08);
    expect(credited).toBeGreaterThan(densityFactor(da, 3.12, 3.12)); // 0.704 extrapolated
    expect(credited).toBeGreaterThan(1 + (da / 1000) * 0.12); // 0.533 from the old model
  });

  it('is continuous through ISA, despite the change of exponent', () => {
    // The two branches meet at 1.0, so the curve has a kink in slope but no jump.
    expect(densityFactor(-0.001, 3.12, 2.08)).toBeCloseTo(densityFactor(0.001, 3.12, 2.08), 6);
    expect(densityFactor(-1, 3.12, 2.08)).toBeCloseTo(1, 3);
    expect(densityFactor(1, 3.12, 2.08)).toBeCloseTo(1, 3);
  });

  it('keeps landing less density sensitive than takeoff, in both directions', () => {
    expect(densityFactor(5000, 1.6, 1.0)).toBeLessThan(densityFactor(5000, 3.12, 2.08));
    expect(densityFactor(-5000, 1.6, 1.0)).toBeGreaterThan(densityFactor(-5000, 3.12, 2.08));
  });
});

describe('wind', () => {
  it('applies the standard POH note in both directions', () => {
    expect(windFactor(0)).toBe(1);
    expect(windFactor(9)).toBeCloseTo(0.9, 6);
    expect(windFactor(-2)).toBeCloseTo(1.1, 6);
  });

  it('caps the headwind credit so distance can never reach zero', () => {
    expect(windFactor(90)).toBe(windFactor(30));
    expect(windFactor(200)).toBeGreaterThan(0.6);
  });

  it('leaves the tailwind penalty uncapped', () => {
    expect(windFactor(-20)).toBeGreaterThan(windFactor(-10));
  });
});

describe('base case', () => {
  it('reproduces the book numbers exactly at sea level, standard, max gross', () => {
    const r = at({});
    expect(r.takeoffRoll).toBeCloseTo(AIRCRAFT.basePerformance.takeoffRoll, 6);
    expect(r.takeoffOver50).toBeCloseTo(AIRCRAFT.basePerformance.takeoffOver50, 6);
    expect(r.landingRoll).toBeCloseTo(AIRCRAFT.basePerformance.landingRoll, 6);
    expect(r.landingOver50).toBeCloseTo(AIRCRAFT.basePerformance.landingOver50, 6);
    expect(r.climbRate).toBeCloseTo(AIRCRAFT.basePerformance.climbRate, 6);
  });
});

describe('landing responds to wind', () => {
  it('lengthens the landing distance with a tailwind', () => {
    expect(at({ windComponent: -10 }).landingOver50).toBeGreaterThan(at({}).landingOver50);
  });

  it('shortens the landing distance with a headwind', () => {
    expect(at({ windComponent: 20 }).landingOver50).toBeLessThan(at({}).landingOver50);
  });

  it('applies the same 10%-per-2-kt tailwind penalty as takeoff', () => {
    const calm = at({});
    const tail = at({ windComponent: -2 });
    expect(tail.landingOver50 / calm.landingOver50).toBeCloseTo(1.1, 6);
    expect(tail.takeoffOver50 / calm.takeoffOver50).toBeCloseTo(1.1, 6);
  });
});

describe('cold weather', () => {
  it('credits cold air at sea level without overstating it', () => {
    const cold = at({ temperature: -30 });
    expect(cold.densityAltitude).toBeCloseTo(-5874, 0);
    // The old linear model predicted a 389 ft ground roll here — a 70% credit.
    expect(cold.takeoffRoll).toBeCloseTo(930, 0);
    expect(cold.takeoffRoll / AIRCRAFT.basePerformance.takeoffRoll).toBeGreaterThan(0.6);
    expect(cold.climbRate).toBeGreaterThan(AIRCRAFT.basePerformance.climbRate);
  });

  it('credits a cold day at a high field, where DA is still positive', () => {
    const coldHigh = at({ fieldElevation: 6000, temperature: 0 });
    const standardHigh = at({ fieldElevation: 6000, temperature: isaTempF(6000) });
    expect(coldHigh.densityAltitude).toBeGreaterThan(0);
    expect(coldHigh.takeoffRoll).toBeLessThan(standardHigh.takeoffRoll * 0.82);
  });

  it('improves smoothly with falling temperature, with no discontinuity at ISA', () => {
    const temps = [-40, -20, 0, 20, 40, 59, 80, 100];
    const distances = temps.map((t) => at({ temperature: t }).takeoffOver50);
    expect(distances.every((v, i) => i === 0 || v > distances[i - 1])).toBe(true);
    const climbs = temps.map((t) => at({ temperature: t }).climbRate);
    expect(climbs.every((v, i) => i === 0 || v < climbs[i - 1])).toBe(true);
  });

  it('returns exactly the book numbers on a standard day', () => {
    expect(at({ temperature: 59 }).takeoffOver50).toBeCloseTo(
      AIRCRAFT.basePerformance.takeoffOver50,
      6
    );
  });
});

describe('over-50 distance', () => {
  it('degrades faster than the ground roll as density altitude rises', () => {
    const sl = at({});
    const high = at({ fieldElevation: 5000, temperature: 90 });
    const slAirShare = (sl.takeoffOver50 - sl.takeoffRoll) / sl.takeoffOver50;
    const highAirShare = (high.takeoffOver50 - high.takeoffRoll) / high.takeoffOver50;
    expect(highAirShare).toBeGreaterThan(slAirShare);
  });

  it('never falls below the ground roll', () => {
    for (const fieldElevation of [0, 3000, 6000, 9000]) {
      const r = at({ fieldElevation });
      expect(r.takeoffOver50).toBeGreaterThan(r.takeoffRoll);
      expect(r.landingOver50).toBeGreaterThan(r.landingRoll);
    }
  });
});

describe('surface', () => {
  it('penalises the ground roll but not the air segment', () => {
    const paved = at({});
    const grass = at({ runwaySurface: 'grass_dry' });
    expect(grass.takeoffRoll / paved.takeoffRoll).toBeCloseTo(1.15, 6);
    const pavedAir = paved.takeoffOver50 - paved.takeoffRoll;
    const grassAir = grass.takeoffOver50 - grass.takeoffRoll;
    expect(grassAir).toBeCloseTo(pavedAir, 6);
  });

  it('penalises landing more than takeoff, because grass removes braking', () => {
    const paved = at({});
    const wet = at({ runwaySurface: 'grass_wet' });
    const takeoffPenalty = wet.takeoffRoll / paved.takeoffRoll;
    const landingPenalty = wet.landingRoll / paved.landingRoll;
    expect(landingPenalty).toBeGreaterThan(takeoffPenalty);
    expect(landingPenalty).toBeCloseTo(2.0, 6);
  });

  it('maps FAA surface codes, defaulting unknown surfaces to grass', () => {
    expect(normalizeSurface('ASPH')).toBe('paved');
    expect(normalizeSurface('CONC')).toBe('paved');
    expect(normalizeSurface('TURF')).toBe('grass_dry');
    expect(normalizeSurface('GRVL')).toBe('grass_dry');
    expect(normalizeSurface('DIRT')).toBe('grass_dry');
    expect(normalizeSurface('MATS')).toBe('grass_dry');
    expect(normalizeSurface('SOMETHING-ELSE')).toBe('grass_dry');
    expect(normalizeSurface('')).toBe('grass_dry');
    expect(normalizeSurface(undefined)).toBe('grass_dry');
  });

  it('treats a mixed paved/unpaved runway as unpaved', () => {
    expect(normalizeSurface('ASPH-TURF')).toBe('grass_dry');
  });

  it('treats water, snow and ice as the worst category available', () => {
    expect(normalizeSurface('WATER')).toBe('grass_wet');
    expect(normalizeSurface('SNOW')).toBe('grass_wet');
  });
});

describe('maximum safe weight', () => {
  it('round-trips: at the solved weight, required runway equals the runway', () => {
    for (const c of [
      { actualRunwayLength: 1600 },
      { actualRunwayLength: 2000, fieldElevation: 5000, temperature: 80 },
      { actualRunwayLength: 1800, runwaySurface: 'grass_wet' },
    ]) {
      const inputs = { ...SL, ...c };
      const { maxSafeWeight, runwayTooShort } = solveMaxSafeWeight(inputs);
      expect(runwayTooShort).toBe(false);
      const r = computeDistances({ ...inputs, aircraftWeight: maxSafeWeight });
      expect(r.requiredRunway).toBeCloseTo(inputs.actualRunwayLength, 2);
    }
  });

  it('is limited by landing when landing is the binding constraint', () => {
    // Takeoff falls off as weight^2 and landing as weight^1.5, so at light
    // weights landing becomes the longer of the two. The old closed-form solve
    // only ever inverted the takeoff equation and missed this entirely.
    const inputs = { ...SL, actualRunwayLength: 800 };
    const { maxSafeWeight } = solveMaxSafeWeight(inputs);
    const r = computeDistances({ ...inputs, aircraftWeight: maxSafeWeight });
    expect(r.landingOver50).toBeGreaterThan(r.takeoffOver50);
    expect(r.landingOver50).toBeCloseTo(inputs.actualRunwayLength, 2);
    expect(r.takeoffOver50).toBeLessThan(inputs.actualRunwayLength);
  });

  it('is limited by landing on a wet grass strip', () => {
    const inputs = { ...SL, actualRunwayLength: 1800, runwaySurface: 'grass_wet' };
    const { maxSafeWeight } = solveMaxSafeWeight(inputs);
    const r = computeDistances({ ...inputs, aircraftWeight: maxSafeWeight });
    expect(r.landingOver50).toBeGreaterThan(r.takeoffOver50);
  });

  it('never reports a maximum weight below the empty weight', () => {
    const r = computePerformance({ ...SL, actualRunwayLength: 400 });
    expect(r.runwayTooShort).toBe(true);
    expect(r.maxSafeWeight).toBeGreaterThanOrEqual(AIRCRAFT.emptyWeight);
  });

  it('caps at max gross when the runway is long', () => {
    const r = computePerformance({ ...SL, actualRunwayLength: 20000 });
    expect(r.maxSafeWeight).toBe(AIRCRAFT.maxGrossWeight);
    expect(r.runwayTooShort).toBe(false);
  });
});

describe('input handling', () => {
  it('never produces Infinity or NaN from a blank or zero weight', () => {
    for (const aircraftWeight of ['', 0, null, undefined, NaN, 'abc']) {
      const r = computePerformance({ ...SL, aircraftWeight });
      for (const key of ['takeoffOver50', 'landingOver50', 'climbRate', 'runwaySafetyMargin', 'maxSafeWeight']) {
        expect(Number.isFinite(r[key])).toBe(true);
      }
    }
  });

  it('falls back to max gross for a blank weight, which is the conservative guess', () => {
    expect(computeDistances({ ...SL, aircraftWeight: '' }).inputs.aircraftWeight).toBe(
      AIRCRAFT.maxGrossWeight
    );
  });

  it('flags a weight below empty weight instead of silently using it', () => {
    const r = computePerformance({ ...SL, aircraftWeight: 800 });
    expect(r.weightBelowEmpty).toBe(true);
    expect(r.inputs.aircraftWeight).toBe(AIRCRAFT.emptyWeight);
  });

  it('flags a weight above max gross but still calculates it', () => {
    const r = computePerformance({ ...SL, aircraftWeight: 2200 });
    expect(r.weightAboveGross).toBe(true);
    expect(r.inputs.aircraftWeight).toBe(2200);
  });

  it('survives absurd input without producing a non-finite result', () => {
    const r = computePerformance({
      fieldElevation: 1e9,
      altimeterSetting: 0,
      temperature: 1e6,
      dewpoint: -1e6,
      aircraftWeight: -50,
      windComponent: 1e4,
      actualRunwayLength: -100,
      runwaySurface: 'lava',
    });
    for (const [key, value] of Object.entries(r)) {
      if (key !== 'inputs' && typeof value === 'number') {
        expect(Number.isFinite(value)).toBe(true);
      }
    }
  });

  it('treats an unknown surface as grass rather than paved', () => {
    const unknown = computeDistances({ ...SL, runwaySurface: 'lava' });
    const grass = at({ runwaySurface: 'grass_dry' });
    expect(unknown.takeoffRoll).toBeCloseTo(grass.takeoffRoll, 6);
  });
});

describe('monotonicity', () => {
  const increasing = (values) => values.every((v, i) => i === 0 || v > values[i - 1]);

  it('requires more runway as weight increases', () => {
    expect(increasing([1100, 1400, 1700, 1950].map((w) => at({ aircraftWeight: w }).takeoffOver50))).toBe(true);
  });

  it('requires more runway as temperature increases', () => {
    expect(increasing([59, 70, 85, 100].map((t) => at({ temperature: t }).takeoffOver50))).toBe(true);
  });

  it('requires more runway as elevation increases', () => {
    expect(increasing([0, 2000, 5000, 8000].map((e) => at({ fieldElevation: e }).takeoffOver50))).toBe(true);
  });

  it('climbs worse as density altitude increases', () => {
    const climbs = [0, 2000, 5000, 8000].map((e) => at({ fieldElevation: e }).climbRate);
    expect(climbs.every((v, i) => i === 0 || v < climbs[i - 1])).toBe(true);
  });
});

describe('charts', () => {
  it('agrees with the headline numbers', () => {
    const point = takeoffWeightCurve(SL).find((d) => d.weight === 1950);
    expect(point.takeoffOver50).toBe(Math.round(at({}).takeoffOver50));

    const tempPoint = takeoffTemperatureCurve(SL).find((d) => d.temperature === 90);
    expect(tempPoint.takeoffOver50).toBe(Math.round(at({ temperature: 90 }).takeoffOver50));
  });

  it('covers the full flyable weight range so the runway crossing is visible', () => {
    const curve = takeoffWeightCurve(SL);
    expect(curve[0].weight).toBe(AIRCRAFT.emptyWeight);
    expect(curve[curve.length - 1].weight).toBe(AIRCRAFT.maxGrossWeight);
  });
});
