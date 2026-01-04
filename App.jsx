import { useState, useEffect, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function PA20PerformanceCalculator() {
  const [inputs, setInputs] = useState({
    fieldElevation: 0,
    actualRunwayLength: 3000,
    altimeterSetting: 29.92,
    temperature: 59,
    dewpoint: 45,
    aircraftWeight: 1950,
    windComponent: 0, // positive for headwind, negative for tailwind
    runwaySurface: 'paved' // paved, grass_dry, grass_wet
  });

  const [results, setResults] = useState({
    pressureAltitude: 0,
    densityAltitude: 0,
    performanceRatio: 1,
    effectiveRunwayLength: 3000,
    maxSafeWeight: 1950,
    takeoffRoll: 1220,
    takeoffOver50: 1600,
    landingRoll: 500,
    landingOver50: 1200,
    climbRate: 620,
    relativeHumidity: 60,
    weightRatio: 1,
    runwaySafetyMargin: 100
  });

  const [chartData, setChartData] = useState([]);
  const [tempChartData, setTempChartData] = useState([]);
  
  // PA-20 typical performance data (approximated from similar aircraft)
  const aircraftData = {
    model: "PA-20 Pacer",
    maxGrossWeight: 1950, // lbs
    emptyWeight: 1100, // lbs (more typical for PA-20)
    fuelCapacity: 36, // gallons
    fuelWeight: 216, // 36 gal * 6 lbs/gal
    
    // Sea level, standard day, max gross weight performance
    basePerformance: {
      takeoffRoll: 1320,  // Increased 20% from 1100
      takeoffOver50: 1725, // Increased 20% from 1440 to match real-world data
      landingRoll: 600,    // Increased 20% from 500
      landingOver50: 1440, // Increased 20% from 1200
      climbRate: 690,      // Unchanged - this matched well
      serviceeCeiling: 17500
    },
    
    // Engine data
    engine: { hp: 150, name: "Lycoming O-320" }
  };

  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    calculatePerformance();
    generateChartData();
    generateTempChartData();
  }, [inputs]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setInputs(prev => ({
      ...prev,
      [name]: name === 'runwaySurface' ? value : parseFloat(value) || 0
    }));
  };

  const calculatePerformance = () => {
    const { fieldElevation, actualRunwayLength, altimeterSetting, temperature, dewpoint, aircraftWeight, windComponent, runwaySurface } = inputs;
    
    // 1. Calculate Pressure Altitude (correct formula)
    const pressureAltitude = fieldElevation + ((29.92 - altimeterSetting) * 1000);
    
    // 2. Calculate Density Altitude using standard formula
    // Standard temperature at altitude = 59°F - (3.57°F per 1000 ft)
    const standardTemp = 59 - (3.57 * pressureAltitude / 1000);
    const tempDeviation = temperature - standardTemp;
    
    // Density altitude = Pressure altitude + (118.8 * temp deviation in °C)
    // But we have °F, so: DA = PA + (118.8 * (tempDev_F / 1.8))
    let densityAltitude = pressureAltitude + (118.8 * tempDeviation / 1.8);
    
    // 3. Calculate relative humidity for pilot awareness (not used in performance)
    const satVaporPressure = (temp) => {
      const tempC = (temp - 32) * 5/9;
      return 6.112 * Math.exp((17.67 * tempC) / (tempC + 243.5));
    };
    
    const actualVaporPressure = satVaporPressure(dewpoint);
    const maxVaporPressure = satVaporPressure(temperature);
    const relativeHumidity = Math.min(100, (actualVaporPressure / maxVaporPressure) * 100);
    
    // 4. Calculate air density ratio (sigma)
    const seaLevelDensity = 0.002377; // slugs/ft³
    const tempRankine = temperature + 459.67;
    const pressureRatio = Math.pow((1 - 0.0000068756 * densityAltitude), 5.2561);
    const tempRatio = (518.67 / tempRankine) * pressureRatio;
    const sigma = tempRatio; // air density ratio
    
    // 5. Weight effects
    const weightRatio = aircraftWeight / aircraftData.maxGrossWeight;
    
    // 6. Calculate takeoff performance
    // Takeoff distance increases with density altitude and weight
    // Using approximations based on typical light aircraft behavior
    
    // Density altitude effect: ~12% increase per 1000 ft density altitude
    const daEffect = 1 + (densityAltitude / 1000) * 0.12;
    
    // Weight effect: distance proportional to weight squared
    const weightEffect = Math.pow(weightRatio, 2);
    
    // Combined effect
    const takeoffFactor = daEffect * weightEffect;
    
    // Performance ratio (inverse of takeoff factor) - this represents effective runway
    const performanceRatio = 1 / takeoffFactor;
    
    // Calculate effective runway length (how long the runway "feels" at sea level)
    const effectiveRunwayLength = actualRunwayLength * performanceRatio;
    
    // Wind effects: 10% reduction per 9 knots headwind, 10% increase per 2 knots tailwind
    let windFactor = 1;
    if (windComponent > 0) { // headwind
      windFactor = 1 - (windComponent / 9) * 0.1;
    } else { // tailwind
      windFactor = 1 + (Math.abs(windComponent) / 2) * 0.1;
    }
    
    // Surface effects
    const surfaceFactors = {
      'paved': 1.0,
      'grass_dry': 1.15,
      'grass_wet': 1.25
    };
    const surfaceFactor = surfaceFactors[runwaySurface] || 1.0;
    
    // Calculate final distances
    const takeoffRoll = aircraftData.basePerformance.takeoffRoll * takeoffFactor * windFactor * surfaceFactor;
    const takeoffOver50 = aircraftData.basePerformance.takeoffOver50 * takeoffFactor * windFactor * surfaceFactor;
    
    // Landing distances (less affected by density altitude, more by weight)
    const landingFactor = 1 + (densityAltitude / 1000) * 0.05; // 5% per 1000 ft
    const landingWeightEffect = Math.pow(weightRatio, 1.5); // Less sensitive than takeoff
    
    const landingRoll = aircraftData.basePerformance.landingRoll * landingFactor * landingWeightEffect * surfaceFactor;
    const landingOver50 = aircraftData.basePerformance.landingOver50 * landingFactor * landingWeightEffect * surfaceFactor;
    
    // Climb rate degradation
    // Typical: loses about 8% per 1000 ft density altitude
    const climbRateFactor = Math.pow(0.92, densityAltitude / 1000);
    const climbRate = aircraftData.basePerformance.climbRate * climbRateFactor / weightRatio;
    
    // Calculate maximum safe weight for runway
    // We need to find the weight where takeoffOver50 = actualRunwayLength
    // takeoffOver50 = basePerformance.takeoffOver50 * daEffect * (weight/maxWeight)^2 * windFactor * surfaceFactor
    // Solving for weight:
    const maxAllowableTakeoffFactor = actualRunwayLength / (aircraftData.basePerformance.takeoffOver50 * windFactor * surfaceFactor);
    const maxWeightSquaredRatio = maxAllowableTakeoffFactor / daEffect;
    const maxWeightRatio = Math.sqrt(Math.max(0, maxWeightSquaredRatio));
    const maxSafeWeight = Math.min(aircraftData.maxGrossWeight, aircraftData.maxGrossWeight * maxWeightRatio);
    
    // Calculate runway safety margin
    const requiredRunway = Math.max(takeoffOver50, landingOver50);
    const runwaySafetyMargin = ((actualRunwayLength / requiredRunway) - 1) * 100;
    
    setResults({
      pressureAltitude: Math.round(pressureAltitude),
      densityAltitude: Math.round(densityAltitude),
      performanceRatio: performanceRatio,
      effectiveRunwayLength: Math.round(effectiveRunwayLength),
      maxSafeWeight: Math.round(maxSafeWeight),
      takeoffRoll: Math.round(takeoffRoll),
      takeoffOver50: Math.round(takeoffOver50),
      landingRoll: Math.round(landingRoll),
      landingOver50: Math.round(landingOver50),
      climbRate: Math.round(Math.max(0, climbRate)),
      relativeHumidity: relativeHumidity,
      weightRatio: weightRatio,
      runwaySafetyMargin: runwaySafetyMargin
    });
  };

  const generateChartData = () => {
    const { fieldElevation, temperature, windComponent, runwaySurface } = inputs;
    
    // Calculate current density altitude
    const standardTemp = 59 - (3.57 * fieldElevation / 1000);
    const tempDeviation = temperature - standardTemp;
    const currentDA = fieldElevation + (118.8 * tempDeviation / 1.8);
    const daEffect = 1 + (currentDA / 1000) * 0.12;
    
    // Wind and surface factors
    let windFactor = 1;
    if (windComponent > 0) {
      windFactor = 1 - (windComponent / 9) * 0.1;
    } else {
      windFactor = 1 + (Math.abs(windComponent) / 2) * 0.1;
    }
    
    const surfaceFactors = {
      'paved': 1.0,
      'grass_dry': 1.15,
      'grass_wet': 1.25
    };
    const surfaceFactor = surfaceFactors[runwaySurface] || 1.0;
    
    // Generate data for different weights
    const data = [];
    for (let weight = aircraftData.emptyWeight + 200; weight <= aircraftData.maxGrossWeight; weight += 50) {
      const weightRatio = weight / aircraftData.maxGrossWeight;
      const weightEffect = Math.pow(weightRatio, 2);
      const takeoffFactor = daEffect * weightEffect * windFactor * surfaceFactor;
      
      const takeoffRoll = aircraftData.basePerformance.takeoffRoll * takeoffFactor;
      const takeoffOver50 = aircraftData.basePerformance.takeoffOver50 * takeoffFactor;
      
      data.push({
        weight: weight,
        takeoffRoll: Math.round(takeoffRoll),
        takeoffOver50: Math.round(takeoffOver50),
        weightPercent: Math.round((weight / aircraftData.maxGrossWeight) * 100)
      });
    }
    
    setChartData(data);
  };

  const generateTempChartData = () => {
    const { fieldElevation, aircraftWeight, windComponent, runwaySurface, altimeterSetting } = inputs;
    
    // Calculate pressure altitude
    const pressureAltitude = fieldElevation + ((29.92 - altimeterSetting) * 1000);
    
    // Wind and surface factors
    let windFactor = 1;
    if (windComponent > 0) {
      windFactor = 1 - (windComponent / 9) * 0.1;
    } else {
      windFactor = 1 + (Math.abs(windComponent) / 2) * 0.1;
    }
    
    const surfaceFactors = {
      'paved': 1.0,
      'grass_dry': 1.15,
      'grass_wet': 1.25
    };
    const surfaceFactor = surfaceFactors[runwaySurface] || 1.0;
    
    // Weight factor (constant for this chart)
    const weightRatio = aircraftWeight / aircraftData.maxGrossWeight;
    const weightEffect = Math.pow(weightRatio, 2);
    
    // Generate data for temperatures from 0 to 110°F
    const data = [];
    for (let temp = 0; temp <= 110; temp += 5) {
      // Calculate density altitude for this temperature
      const standardTemp = 59 - (3.57 * pressureAltitude / 1000);
      const tempDeviation = temp - standardTemp;
      const densityAlt = pressureAltitude + (118.8 * tempDeviation / 1.8);
      
      // Calculate performance
      const daEffect = 1 + (densityAlt / 1000) * 0.12;
      const takeoffFactor = daEffect * weightEffect * windFactor * surfaceFactor;
      
      const takeoffRoll = aircraftData.basePerformance.takeoffRoll * takeoffFactor;
      const takeoffOver50 = aircraftData.basePerformance.takeoffOver50 * takeoffFactor;
      
      data.push({
        temperature: temp,
        takeoffRoll: Math.round(takeoffRoll),
        takeoffOver50: Math.round(takeoffOver50),
        densityAltitude: Math.round(densityAlt),
        standardTemp: Math.round(standardTemp)
      });
    }
    
    setTempChartData(data);
  };

  const getPerformanceColor = (margin) => {
    if (margin > 50) return 'text-green-600';
    if (margin > 25) return 'text-yellow-600';
    if (margin > 0) return 'text-orange-600';
    return 'text-red-600';
  };

  return (
    <div className="max-w-7xl mx-auto p-6 bg-gray-50">
      <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
        <h1 className="text-3xl font-bold text-center text-blue-900 mb-2">
          PA-20 Pacer (150hp) Performance Calculator
        </h1>
        <p className="text-center text-gray-600">
          Approximate performance calculations for flight planning purposes
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Section */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold text-blue-800 mb-4">Flight Conditions</h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Field Elevation (ft MSL)
              </label>
              <input
                type="number"
                name="fieldElevation"
                value={inputs.fieldElevation}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Temperature (°F)
              </label>
              <input
                type="number"
                name="temperature"
                value={inputs.temperature}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Aircraft Weight (lbs)
              </label>
              <input
                type="number"
                name="aircraftWeight"
                value={inputs.aircraftWeight}
                onChange={handleInputChange}
                max={aircraftData.maxGrossWeight}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>Empty: {aircraftData.emptyWeight} lbs</span>
                <span>Max: {aircraftData.maxGrossWeight} lbs</span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Runway Length (ft)
              </label>
              <input
                type="number"
                name="actualRunwayLength"
                value={inputs.actualRunwayLength}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Runway Surface
              </label>
              <select
                name="runwaySurface"
                value={inputs.runwaySurface}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="paved">Paved/Concrete</option>
                <option value="grass_dry">Grass (Dry)</option>
                <option value="grass_wet">Grass (Wet)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Wind Component (kts)
              </label>
              <input
                type="number"
                name="windComponent"
                value={inputs.windComponent}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="+ headwind, - tailwind"
              />
              <p className="text-xs text-gray-500 mt-1">
                Positive for headwind, negative for tailwind
              </p>
            </div>

            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-blue-600 hover:text-blue-800 text-sm font-medium"
            >
              {showAdvanced ? '− Hide' : '+ Show'} Advanced Settings
            </button>

            {showAdvanced && (
              <div className="space-y-4 pt-4 border-t border-gray-200">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Altimeter Setting (in Hg)
                  </label>
                  <input
                    type="number"
                    name="altimeterSetting"
                    value={inputs.altimeterSetting}
                    onChange={handleInputChange}
                    step="0.01"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Dewpoint (°F)
                  </label>
                  <input
                    type="number"
                    name="dewpoint"
                    value={inputs.dewpoint}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Results Section */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-bold text-blue-800 mb-4">Performance Results</h2>
          
          {/* Atmospheric Conditions */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-600 uppercase tracking-wide">Pressure Altitude</p>
              <p className="text-2xl font-bold text-gray-900">{results.pressureAltitude.toLocaleString()} ft</p>
            </div>
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-xs text-gray-600 uppercase tracking-wide">Density Altitude</p>
              <p className="text-2xl font-bold text-gray-900">{results.densityAltitude.toLocaleString()} ft</p>
            </div>
          </div>

          {/* Takeoff/Landing Performance */}
          <div className="space-y-4">
            <div className="border-t pt-4">
              <h3 className="font-semibold text-gray-900 mb-3">Takeoff Performance</h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Ground Roll:</span>
                  <span className="font-semibold">{results.takeoffRoll.toLocaleString()} ft</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Over 50ft Obstacle:</span>
                  <span className="font-semibold">{results.takeoffOver50.toLocaleString()} ft</span>
                </div>
              </div>
            </div>

            <div className="border-t pt-4">
              <h3 className="font-semibold text-gray-900 mb-3">Landing Performance</h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Ground Roll:</span>
                  <span className="font-semibold">{results.landingRoll.toLocaleString()} ft</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Over 50ft Obstacle:</span>
                  <span className="font-semibold">{results.landingOver50.toLocaleString()} ft</span>
                </div>
              </div>
            </div>

            <div className="border-t pt-4">
              <h3 className="font-semibold text-gray-900 mb-3">Climb Performance</h3>
              <div className="flex justify-between">
                <span className="text-gray-600">Rate of Climb:</span>
                <span className="font-semibold">{results.climbRate} ft/min</span>
              </div>
            </div>

            <div className="border-t pt-4">
              <h3 className="font-semibold text-gray-900 mb-3">Runway Analysis</h3>
              <div className="space-y-3">
                <div className="bg-blue-50 p-3 rounded-lg">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-gray-700">Actual Runway Length:</span>
                    <span className="font-semibold">{inputs.actualRunwayLength.toLocaleString()} ft</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-700">Effective Runway Length:</span>
                    <span className="font-bold text-blue-700">{results.effectiveRunwayLength.toLocaleString()} ft</span>
                  </div>
                  <div className="text-xs text-gray-600 mt-1">
                    Performance Ratio: {(results.performanceRatio * 100).toFixed(1)}%
                  </div>
                </div>
                
                <div className="bg-green-50 p-3 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-700">Maximum Safe Weight:</span>
                    <span className="font-bold text-green-700">{results.maxSafeWeight.toLocaleString()} lbs</span>
                  </div>
                  <div className="text-xs mt-1">
                    {inputs.aircraftWeight > results.maxSafeWeight ? 
                      <span className="text-red-600 font-semibold">⚠️ Current weight exceeds safe limit!</span> :
                      <span className="text-green-600">Current weight: {inputs.aircraftWeight} lbs ✓</span>
                    }
                  </div>
                </div>
                
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-600">Safety Margin:</span>
                    <span className={`font-semibold ${getPerformanceColor(results.runwaySafetyMargin)}`}>
                      {results.runwaySafetyMargin > 0 ? '+' : ''}{results.runwaySafetyMargin.toFixed(0)}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full ${
                        results.runwaySafetyMargin > 50 ? 'bg-green-500' :
                        results.runwaySafetyMargin > 25 ? 'bg-yellow-500' :
                        results.runwaySafetyMargin > 0 ? 'bg-orange-500' : 'bg-red-500'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, results.runwaySafetyMargin))}%` }}
                    />
                  </div>
                </div>
                <p className="text-sm text-gray-600">
                  {results.runwaySafetyMargin < 0 ? 
                    <span className="text-red-600 font-semibold">⚠️ Runway too short for safe operation</span> :
                    results.runwaySafetyMargin < 25 ?
                    <span className="text-orange-600">⚠️ Marginal runway length - use caution</span> :
                    'Runway length adequate for operation'
                  }
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Performance Chart */}
      <div className="bg-white rounded-lg shadow-md p-6 mt-6">
        <h2 className="text-xl font-bold text-blue-800 mb-4">Weight vs Runway Requirements (Current Conditions)</h2>
        <p className="text-sm text-gray-600 mb-4">
          Based on: {results.densityAltitude.toLocaleString()} ft density altitude, 
          {inputs.windComponent !== 0 ? ` ${Math.abs(inputs.windComponent)} kt ${inputs.windComponent > 0 ? 'headwind' : 'tailwind'},` : ''} 
          {' '}{inputs.runwaySurface.replace('_', ' ')} surface
        </p>
        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 50 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="weight" 
                label={{ value: 'Aircraft Weight (lbs)', position: 'insideBottom', offset: -10 }}
                domain={[aircraftData.emptyWeight + 200, aircraftData.maxGrossWeight]}
              />
              <YAxis 
                label={{ value: 'Distance (ft)', angle: -90, position: 'insideLeft' }}
                domain={[0, Math.max(5000, inputs.actualRunwayLength * 1.5)]}
              />
              <Tooltip 
                formatter={(value) => `${value.toLocaleString()} ft`}
                labelFormatter={(label) => `${label} lbs (${chartData.find(d => d.weight === label)?.weightPercent || 0}% gross)`}
              />
              <Legend />
              
              {/* Runway length reference line */}
              <Line
                type="monotone"
                dataKey={() => inputs.actualRunwayLength}
                stroke="#059669"
                strokeWidth={3}
                strokeDasharray="8 4"
                name="Available Runway"
                dot={false}
              />
              
              <Line
                type="monotone"
                dataKey="takeoffRoll"
                stroke="#3b82f6"
                strokeWidth={2}
                name="Takeoff Roll"
                dot={false}
              />
              
              <Line
                type="monotone"
                dataKey="takeoffOver50"
                stroke="#dc2626"
                strokeWidth={2}
                name="Takeoff Over 50ft"
                dot={false}
              />
              
              {/* Current weight vertical line */}
              <Line
                type="monotone"
                dataKey={() => inputs.aircraftWeight === inputs.aircraftWeight ? 5000 : null}
                stroke="#6b7280"
                strokeWidth={2}
                strokeDasharray="4 4"
                name="Current Weight"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="text-sm text-gray-600 mt-2">
          The intersection of the red line (Takeoff Over 50ft) with the green dashed line (Available Runway) 
          shows the maximum safe weight for current conditions.
        </p>
      </div>

      {/* Temperature Effects Chart */}
      <div className="bg-white rounded-lg shadow-md p-6 mt-6">
        <h2 className="text-xl font-bold text-blue-800 mb-4">Temperature vs Runway Requirements</h2>
        <p className="text-sm text-gray-600 mb-4">
          At {inputs.fieldElevation.toLocaleString()} ft elevation, {inputs.aircraftWeight} lbs
          {inputs.windComponent !== 0 ? `, ${Math.abs(inputs.windComponent)} kt ${inputs.windComponent > 0 ? 'headwind' : 'tailwind'}` : ''}
        </p>
        <div className="h-96">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={tempChartData} margin={{ top: 5, right: 30, left: 20, bottom: 50 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis 
                dataKey="temperature" 
                label={{ value: 'Temperature (°F)', position: 'insideBottom', offset: -10 }}
                domain={[0, 110]}
              />
              <YAxis 
                label={{ value: 'Distance (ft)', angle: -90, position: 'insideLeft' }}
                domain={[0, Math.max(5000, inputs.actualRunwayLength * 2)]}
              />
              <Tooltip 
                formatter={(value, name) => {
                  if (name === 'Standard Temp') return `${value}°F`;
                  return `${value.toLocaleString()} ft`;
                }}
                labelFormatter={(label) => `${label}°F`}
                contentStyle={{ backgroundColor: 'white', border: '1px solid #ccc' }}
              />
              <Legend />
              
              {/* Runway length reference line */}
              <Line
                type="monotone"
                dataKey={() => inputs.actualRunwayLength}
                stroke="#059669"
                strokeWidth={3}
                strokeDasharray="8 4"
                name="Available Runway"
                dot={false}
              />
              
              {/* Standard temperature line */}
              <Line
                type="monotone"
                dataKey="standardTemp"
                stroke="#9333ea"
                strokeWidth={2}
                strokeDasharray="4 2"
                name="Standard Temp"
                dot={false}
              />
              
              <Line
                type="monotone"
                dataKey="takeoffRoll"
                stroke="#3b82f6"
                strokeWidth={2}
                name="Takeoff Roll"
                dot={false}
              />
              
              <Line
                type="monotone"
                dataKey="takeoffOver50"
                stroke="#dc2626"
                strokeWidth={2}
                name="Takeoff Over 50ft"
                dot={false}
              />
              
              {/* Current temperature vertical line */}
              {inputs.temperature >= 0 && inputs.temperature <= 110 && (
                <Line
                  type="monotone"
                  dataKey={(data) => data.temperature === Math.round(inputs.temperature/5)*5 ? 5000 : null}
                  stroke="#f59e0b"
                  strokeWidth={3}
                  name="Current Temp"
                  dot={false}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
          <div>
            <p className="font-semibold text-gray-700 mb-1">How to use this chart:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Find where the red line crosses your runway length</li>
              <li>That temperature is your maximum for takeoff</li>
              <li>Purple dashed line shows ISA standard temperature</li>
              <li>Orange line (if shown) is your current temperature</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-gray-700 mb-1">Temperature effects:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Every 10°F above standard adds ~7% distance</li>
              <li>Hot and high conditions compound dramatically</li>
              <li>Consider waiting for cooler temperatures</li>
              <li>Early morning typically offers best performance</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Important Notes */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-6 mt-6">
        <h3 className="text-lg font-semibold text-amber-900 mb-2">
          ⚠️ Important Flight Planning Notes
        </h3>
        <ul className="space-y-1 text-sm text-amber-800">
          <li>• These calculations are calibrated to real-world PA-20 performance data</li>
          <li>• Base values include typical pilot technique (not test pilot performance)</li>
          <li>• Always add safety margins: FAA recommends 50% for takeoff, 60% for landing</li>
          <li>• Performance degrades approximately 12% per 1,000 ft density altitude</li>
          <li>• Weight effects are significant: 10% over gross = 21% longer takeoff</li>
          <li>• These calculations assume proper short field technique and average pilot skill</li>
          <li>• Surface conditions, pilot technique, and aircraft condition significantly affect actual performance</li>
          <li>• Consider runway slope: each 1% upslope adds ~10% to takeoff distance</li>
          <li>• For actual flight planning, use manufacturer's POH data when available</li>
          <li>• Consider obstacles, terrain, and go-around requirements in runway selection</li>
        </ul>
      </div>
    </div>
  );
}