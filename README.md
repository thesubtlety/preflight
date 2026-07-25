# PA-20 Pacer Performance Calculator

A React-based web application for calculating takeoff, landing, and climb performance for the Piper PA-20 Pacer (150hp) aircraft. Designed to help pilots make informed go/no-go decisions based on current conditions.

## Features

- **Real-time performance calculations** - Instantly updates as you change inputs
- **Atmospheric calculations** - Pressure altitude, density altitude, relative humidity
- **Takeoff/landing distances** - Ground roll and over-50ft obstacle clearance
- **Climb rate prediction** - Adjusted for altitude and weight
- **Runway analysis** - Safety margins and maximum allowable weight
- **Interactive charts** - Visualize weight and temperature effects
- **Multiple surface types** - Paved, dry grass, wet grass
- **Airport fuzzy search** - Search by identifier, name, or city to auto-populate field elevation

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run the performance model tests
npm test

# Build for production
npm run build
```

Then open http://localhost:5173 in your browser.

## Project Layout

| File | Purpose |
|------|---------|
| `src/performance.js` | The entire performance model. Pure functions, no React. |
| `src/performance.test.js` | Unit tests for the model. |
| `src/App.jsx` | UI only — reads results from the model, renders them. |

All numbers a pilot sees come from a single `computePerformance()` call, and both charts come from the same `computeDistances()` used for the headline figures, so the charts and the readout cannot disagree.

## Aircraft Data

| Parameter | Value |
|-----------|-------|
| Model | PA-20 Pacer |
| Engine | Lycoming O-320 (150 hp) |
| Max Gross Weight | 1,950 lbs |
| Empty Weight | 1,100 lbs |
| Fuel Capacity | 36 gallons (216 lbs) |

### Base Performance (Sea Level, Standard Day, Max Gross)

| Metric | Value |
|--------|-------|
| Takeoff Ground Roll | 1,320 ft |
| Takeoff Over 50ft | 1,725 ft |
| Landing Ground Roll | 600 ft |
| Landing Over 50ft | 1,440 ft |
| Rate of Climb | 690 ft/min |

**Verify these against your own POH.** Every output scales directly off them, so an
error here propagates to everything else. Gross weight in particular varies between
PA-20 variants and STCs.

## Input Parameters

| Input | Description | Default |
|-------|-------------|---------|
| Field Elevation | Airport elevation in feet MSL | 0 |
| Temperature | Outside air temperature in °F | 59 |
| Aircraft Weight | Total takeoff weight in lbs | 1,950 |
| Runway Length | Available runway in feet | 3,000 |
| Runway Surface | Paved, Grass (Dry), or Grass (Wet) | Paved |
| Wind Component | Headwind (+) or tailwind (-) in knots | 0 |
| Altimeter Setting | Current altimeter in inches Hg | 29.92 |
| Dewpoint | Dewpoint temperature in °F | 45 |

Inputs are parsed and clamped to sane ranges before use, so a cleared or half-typed
field cannot produce a nonsense result. A weight below empty weight is flagged and
the calculation falls back to empty weight.

## How the Math Works

### 1. Pressure Altitude

Adjusts field elevation for non-standard atmospheric pressure:

```
Pressure Altitude = Field Elevation + ((29.92 - Altimeter Setting) × 1000)
```

For every 0.1" Hg below standard (29.92), pressure altitude increases by 100 ft.

### 2. Density Altitude

Accounts for temperature deviation from the International Standard Atmosphere (ISA):

```
Standard Temp = 59°F - (3.57 × Pressure Altitude / 1000)
Temp Deviation = Actual Temp - Standard Temp
Density Altitude = Pressure Altitude + (66 × Temp Deviation)
```

The 66 ft/°F factor comes from the standard formula: `118.8 × (deviation in °C)`, converted to Fahrenheit by dividing by 1.8.

### 3. Relative Humidity

Uses the Magnus formula to calculate saturation vapor pressure:

```
e_s(T) = 6.112 × exp((17.67 × T_celsius) / (T_celsius + 243.5))

Relative Humidity = (e_s(dewpoint) / e_s(temperature)) × 100
```

Humidity is displayed for pilot awareness but is **not** used in the performance
calculations. Note that it is not captured by density altitude either — the density
altitude formula above assumes dry air. On a hot, humid day the true density altitude
is some hundreds of feet higher than the figure shown.

### 4. Density Altitude Effect

Distances scale with the ISA density ratio σ rather than linearly with density altitude:

```
σ(DA) = (1 - 6.87535e-6 × DA)^4.2559

Takeoff factor = σ^-3.12      (DA ≥ 0)      Landing factor = σ^-1.6   (DA ≥ 0)
                 σ^-2.08      (DA < 0)                       σ^-1.0   (DA < 0)
```

**These are ground-roll exponents.** They are calibrated so that the *total* over-50
distance — ground roll plus the air segment, which carries its own climb penalty (§5) —
lands on the published anchors: **1.12× at 1,000 ft DA** (the familiar 12%-per-1,000-ft
rule) and **2.00× at 6,000 ft DA** (distance doubles). Solving the two anchors
independently gives 3.17 and 3.07, so one constant fits both; 3.12 splits them.

Calibrating the exponent against total distance and then *also* applying the climb
penalty charges the same effect twice — it overshoots by 15% at 6,000 ft DA and 35% at
11,000 ft. Any change to the air-segment treatment in §5 must re-derive these exponents.
`src/performance.test.js` asserts the anchors against total distance for this reason.

A linear "12% per 1,000 ft" matches the first anchor but badly undershoots the second —
it predicts 1.72 where the rule of thumb says 2.0.

Below ISA the exponent is smaller, and derived rather than fitted. The hot-side value is
an empirical fit over the hot-and-high range, where it absorbs effects that do not run
backwards — chiefly a normally aspirated engine losing power faster than density falls.
First principles instead: liftoff TAS² scales as 1/σ and thrust roughly with σ, so total
distance goes as σ^-2 to σ^-2.4. 2.08 is the ground-roll exponent that puts the total at
σ^-2.3.

Both branches pass through exactly 1.0 at ISA, so a standard day returns the book
numbers unchanged. This only matters when density altitude itself is negative — a cold
day at a high field still has a positive DA and is credited in full.

### 5. Takeoff Performance

Ground roll and the air segment are computed separately, because they degrade for
different reasons:

```
Takeoff Over 50ft = Ground Roll + Air Distance
```

**Ground roll:**
```
Ground Roll = 1320 × DensityFactor × WeightFactor × WindFactor × SurfaceFactor
```

**Air distance** (base 1725 - 1320 = 405 ft) carries an extra penalty, because clearing
50 ft depends on climb gradient, which collapses faster with altitude than acceleration
does. Runway surface does not apply — grass adds rolling drag, but not once you are off
the ground:
```
Air Distance = 405 × DensityFactor × WeightFactor × WindFactor × (1 / ClimbFactor)
```

**Weight effect:**
```
Weight Factor = (Aircraft Weight / Max Gross Weight)²
```
Distance is proportional to weight squared because:
- Rotation speed ∝ √Weight
- Ground roll ∝ V² / acceleration
- Acceleration ∝ 1/Weight (at constant thrust)
- Therefore: Distance ∝ Weight²

**Wind effect:**
```
Headwind:  Wind Factor = 1 - (min(wind, 30) / 9) × 0.1    // 10% reduction per 9 kts
Tailwind:  Wind Factor = 1 + (wind / 2) × 0.1             // 10% increase per 2 kts
```
Tailwind penalty is asymmetrically larger than headwind benefit. The headwind credit is
capped at 30 kts — the rule is only validated over a modest range, and uncapped it would
reach zero distance at 90 kts.

**Surface Effect (ground roll only):**
| Surface | Takeoff | Landing |
|---------|---------|---------|
| Paved | 1.00 | 1.00 |
| Grass (Dry) | 1.15 | 1.30 |
| Grass (Wet) | 1.25 | 2.00 |

Landing penalties are larger because grass does not merely add rolling drag, it removes
braking. Wet grass roughly halves the achievable braking coefficient.

### 6. Landing Performance

Same two-segment structure, with the base air distance being 1440 - 600 = 840 ft:

```
Ground Roll   = 600 × DensityFactor × WeightFactor × WindFactor × SurfaceFactor
Air Distance  = 840 × DensityFactor × WeightFactor × WindFactor
Weight Factor = (Weight Ratio)^1.5     // Exponent 1.5 (vs 2.0 for takeoff)
```

**Wind applies to landing as well as takeoff.** A 10 kt tailwind adds 50% to the landing
distance — the case this tool most needs to catch.

### 7. Climb Rate

```
Climb Rate = Base Climb Rate × ClimbFactor / Weight Ratio

ClimbFactor = 0.92^(DA/1000)   (DA ≥ 0)     // ~8% loss per 1,000 ft
              σ(DA)            (DA < 0)      // climb tracks excess power
```

Lighter aircraft climb better (dividing by weight ratio < 1 increases climb rate).

### 8. Maximum Safe Weight

The heaviest weight whose **required** runway — takeoff or landing, whichever is longer —
still fits. Solved numerically by bisection over the range [empty weight, max gross],
because the two segments no longer share a single invertible exponent.

Solving both constraints matters: takeoff distance falls off as weight², landing as
weight^1.5, so at light weights **landing** becomes the binding constraint. A closed-form
inversion of the takeoff equation alone would miss this.

If the runway is too short even at empty weight, the app reports "too short at any weight"
rather than a maximum weight below what the aeroplane weighs empty.

### 9. Runway Safety Margin

Percentage of extra runway beyond what's required:

```
Required Runway = max(Takeoff Over 50ft, Landing Over 50ft)
Safety Margin = ((Runway Length / Required Runway) - 1) × 100%
```

## Output Values

| Output | Description |
|--------|-------------|
| Pressure Altitude | Altitude in standard atmosphere with same pressure |
| Density Altitude | Effective altitude for aircraft performance |
| Takeoff Ground Roll | Distance to lift off |
| Takeoff Over 50ft | Distance to clear a 50ft obstacle |
| Landing Ground Roll | Distance from touchdown to stop |
| Landing Over 50ft | Distance from 50ft to full stop |
| Rate of Climb | Vertical speed capability in ft/min |
| Maximum Safe Weight | Heaviest weight for available runway |
| Safety Margin | Percentage of runway buffer |

## Charts

### Weight vs Runway Requirements
Shows how takeoff distance increases with aircraft weight at current conditions. The intersection of the "Takeoff Over 50ft" line with "Available Runway" indicates maximum safe weight — subject to the caveat in §8 that landing may bind first at light weights.

### Temperature vs Runway Requirements
Visualizes how takeoff distance increases with temperature. Helps pilots determine maximum temperature for safe operations or plan for cooler departure times.

## Tests

`npm test` runs the model's unit tests. They cover the atmospheric formulas, the
calibration points of the density model, continuity across ISA, the two-segment
distance split, surface and wind handling, the max-weight solve round-tripping, input
validation, and monotonicity (more weight, heat, or altitude must never produce a
shorter distance).

## Technology Stack

- **React** - UI framework with hooks
- **Recharts** - Interactive charting library
- **Tailwind CSS** - Utility-first styling
- **Vitest** - Unit tests for the performance model

## Safety Disclaimers

- These calculations are approximations for flight planning purposes only
- Base values assume typical pilot technique, not test pilot performance
- FAA recommends adding 50% margin for takeoff, 60% for landing
- Surface conditions, pilot technique, and aircraft condition vary significantly
- Runway slope is not accounted for (add ~10% per 1% upslope)
- Humidity is not factored into density altitude
- Always consult the official POH for actual flight operations
- Consider obstacles, terrain, and go-around requirements
- When in doubt, don't go

## References

- ISA (International Standard Atmosphere) model
- FAA Advisory Circular AC 61-23C (Pilot's Handbook of Aeronautical Knowledge)
- Piper PA-20 Pilot Operating Handbook
- Koch Chart methodology for density altitude effects
