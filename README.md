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

# Build for production
npm run build
```

Then open http://localhost:5173 in your browser.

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

Note: Humidity is displayed for pilot awareness but not used in performance calculations (its effect is captured in density altitude).

### 4. Takeoff Performance

Performance degradation factors are applied multiplicatively:

**Density Altitude Effect:**
```
DA Factor = 1 + (Density Altitude / 1000) × 0.12
```
Approximately 12% increase in distance per 1,000 ft density altitude.

**Weight Effect:**
```
Weight Factor = (Aircraft Weight / Max Gross Weight)²
```
Distance is proportional to weight squared because:
- Rotation speed ∝ √Weight
- Ground roll ∝ V² / acceleration
- Acceleration ∝ 1/Weight (at constant thrust)
- Therefore: Distance ∝ Weight²

**Wind Effect:**
```
Headwind:  Wind Factor = 1 - (wind / 9) × 0.1    // 10% reduction per 9 kts
Tailwind:  Wind Factor = 1 + (wind / 2) × 0.1    // 10% increase per 2 kts
```
Tailwind penalty is asymmetrically larger than headwind benefit.

**Surface Effect:**
| Surface | Factor |
|---------|--------|
| Paved | 1.00 |
| Grass (Dry) | 1.15 |
| Grass (Wet) | 1.25 |

**Final Calculation:**
```
Takeoff Distance = Base Distance × DA Factor × Weight Factor × Wind Factor × Surface Factor
```

### 5. Landing Performance

Landing is less sensitive to density altitude and weight:

```
DA Factor = 1 + (Density Altitude / 1000) × 0.05     // 5% per 1000 ft (vs 12% for takeoff)
Weight Factor = (Weight Ratio)^1.5                   // Exponent 1.5 (vs 2.0 for takeoff)
```

### 6. Climb Rate

Exponential degradation with altitude, inversely proportional to weight:

```
Climb Rate = Base Climb Rate × (0.92)^(DA/1000) / Weight Ratio
```

Loses approximately 8% climb capability per 1,000 ft density altitude. Lighter aircraft climb better (dividing by weight ratio < 1 increases climb rate).

### 7. Maximum Safe Weight

Solves the takeoff equation backwards to find the weight where takeoff distance equals runway length:

```
Max Takeoff Factor = Runway Length / (Base Distance × Wind Factor × Surface Factor)
Max Weight Ratio = √(Max Takeoff Factor / DA Factor)
Max Safe Weight = min(Max Gross Weight, Max Gross Weight × Max Weight Ratio)
```

### 8. Runway Safety Margin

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
| Effective Runway Length | How long the runway "feels" at sea level |
| Maximum Safe Weight | Heaviest weight for available runway |
| Safety Margin | Percentage of runway buffer |

## Charts

### Weight vs Runway Requirements
Shows how takeoff distance increases with aircraft weight at current conditions. The intersection of the "Takeoff Over 50ft" line with "Available Runway" indicates maximum safe weight.

### Temperature vs Runway Requirements
Visualizes how takeoff distance increases with temperature. Helps pilots determine maximum temperature for safe operations or plan for cooler departure times.

## Technology Stack

- **React** - UI framework with hooks (useState, useEffect)
- **Recharts** - Interactive charting library
- **Tailwind CSS** - Utility-first styling

## Safety Disclaimers

- These calculations are approximations for flight planning purposes only
- Base values assume typical pilot technique, not test pilot performance
- FAA recommends adding 50% margin for takeoff, 60% for landing
- Surface conditions, pilot technique, and aircraft condition vary significantly
- Runway slope is not accounted for (add ~10% per 1% upslope)
- Always consult the official POH for actual flight operations
- Consider obstacles, terrain, and go-around requirements
- When in doubt, don't go

## References

- ISA (International Standard Atmosphere) model
- FAA Advisory Circular AC 61-23C (Pilot's Handbook of Aeronautical Knowledge)
- Piper PA-20 Pilot Operating Handbook
- Koch Chart methodology for density altitude effects
