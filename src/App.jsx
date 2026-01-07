import { useState, useEffect, useMemo, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';

// Parse CSV and load airports
function parseAirportsCSV(text) {
  const lines = text.trim().split('\n');
  const airports = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    // Parse CSV with quoted fields
    const match = line.match(/^"([^"]+)","([^"]+)",([^,]*),("([^"]*)")?/);
    if (match) {
      const elevation = parseInt(match[3], 10);
      if (!isNaN(elevation)) {
        airports.push({
          icao: match[1],
          name: match[2],
          elevation: elevation,
          city: match[5] || match[4]?.replace(/"/g, '') || ''
        });
      }
    }
  }
  return airports;
}

// Parse runways CSV and create lookup by ident
function parseRunwaysCSV(text) {
  const lines = text.trim().split('\n');
  const runways = {};

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(/^"([^"]+)",(\d+),"([^"]*)"/);
    if (match) {
      const ident = match[1];
      const length = parseInt(match[2], 10);
      const surface = match[3];

      if (!runways[ident]) {
        runways[ident] = [];
      }
      runways[ident].push({ length, surface });
    }
  }

  // Sort each airport's runways by length (longest first)
  for (const ident in runways) {
    runways[ident].sort((a, b) => b.length - a.length);
  }

  return runways;
}

// Fuzzy search function
function fuzzySearch(query, airports) {
  if (!query || query.length < 2 || !airports.length) return [];
  const q = query.toLowerCase();

  return airports
    .map(airport => {
      const icaoMatch = airport.icao.toLowerCase().includes(q);
      const nameMatch = airport.name.toLowerCase().includes(q);
      const cityMatch = airport.city?.toLowerCase().includes(q);

      // Score based on match quality
      let score = 0;
      if (airport.icao.toLowerCase() === q) score = 100;
      else if (airport.icao.toLowerCase().startsWith(q)) score = 90;
      else if (icaoMatch) score = 70;
      else if (airport.city?.toLowerCase().startsWith(q)) score = 60;
      else if (nameMatch) score = 50;
      else if (cityMatch) score = 40;

      return { ...airport, score };
    })
    .filter(a => a.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}

export default function PA20PerformanceCalculator() {
  const [airports, setAirports] = useState([]);
  const [runways, setRunways] = useState({});
  const [airportSearch, setAirportSearch] = useState('');
  const [showAirportDropdown, setShowAirportDropdown] = useState(false);
  const [selectedAirport, setSelectedAirport] = useState(null);
  const [selectedRunway, setSelectedRunway] = useState(null);
  const searchRef = useRef(null);

  // Load airports and runways from CSV on mount
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}airports.csv`)
      .then(res => res.text())
      .then(text => setAirports(parseAirportsCSV(text)))
      .catch(err => console.error('Failed to load airports:', err));

    fetch(`${import.meta.env.BASE_URL}us-runways.csv`)
      .then(res => res.text())
      .then(text => setRunways(parseRunwaysCSV(text)))
      .catch(err => console.error('Failed to load runways:', err));
  }, []);

  const [inputs, setInputs] = useState({
    fieldElevation: 0,
    actualRunwayLength: 3000,
    altimeterSetting: 29.92,
    temperature: 59,
    dewpoint: 45,
    aircraftWeight: 1950,
    windComponent: 0,
    runwaySurface: 'paved'
  });

  const [results, setResults] = useState({
    pressureAltitude: 0,
    densityAltitude: 0,
    performanceRatio: 1,
    effectiveRunwayLength: 3000,
    maxSafeWeight: 1950,
    takeoffRoll: 1320,
    takeoffOver50: 1725,
    landingRoll: 600,
    landingOver50: 1440,
    climbRate: 690,
    relativeHumidity: 60,
    weightRatio: 1,
    runwaySafetyMargin: 100
  });

  const [chartData, setChartData] = useState([]);
  const [tempChartData, setTempChartData] = useState([]);

  const aircraftData = {
    model: "PA-20 Pacer",
    maxGrossWeight: 1950,
    emptyWeight: 1100,
    basePerformance: {
      takeoffRoll: 1320,
      takeoffOver50: 1725,
      landingRoll: 600,
      landingOver50: 1440,
      climbRate: 690
    }
  };

  // Airport search results
  const airportResults = useMemo(() =>
    fuzzySearch(airportSearch, airports),
    [airportSearch, airports]
  );

  // Handle click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowAirportDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    calculatePerformance();
    generateChartData();
    generateTempChartData();
  }, [inputs]);

  const selectAirport = (airport) => {
    setSelectedAirport(airport);
    setAirportSearch(`${airport.icao} - ${airport.name}`);

    // Look up runways for this airport
    const airportRunways = runways[airport.icao] || [];
    const longestRunway = airportRunways[0];

    // Map surface types to our dropdown values
    const mapSurface = (surface) => {
      if (!surface) return 'paved';
      const s = surface.toUpperCase();
      if (s.includes('ASPH') || s.includes('CON') || s.includes('PEM')) return 'paved';
      if (s.includes('TURF') || s.includes('GRASS') || s.includes('GRS')) return 'grass_dry';
      if (s.includes('GRVL') || s.includes('GVL') || s.includes('GRAVEL')) return 'paved';
      return 'paved';
    };

    setSelectedRunway(longestRunway || null);
    setInputs(prev => ({
      ...prev,
      fieldElevation: airport.elevation,
      actualRunwayLength: longestRunway?.length || prev.actualRunwayLength,
      runwaySurface: longestRunway ? mapSurface(longestRunway.surface) : prev.runwaySurface
    }));
    setShowAirportDropdown(false);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setInputs(prev => ({
      ...prev,
      [name]: name === 'runwaySurface' ? value : parseFloat(value) || 0
    }));
  };

  const calculatePerformance = () => {
    const { fieldElevation, actualRunwayLength, altimeterSetting, temperature, dewpoint, aircraftWeight, windComponent, runwaySurface } = inputs;

    const pressureAltitude = fieldElevation + ((29.92 - altimeterSetting) * 1000);
    const standardTemp = 59 - (3.57 * pressureAltitude / 1000);
    const tempDeviation = temperature - standardTemp;
    let densityAltitude = pressureAltitude + (118.8 * tempDeviation / 1.8);

    const satVaporPressure = (temp) => {
      const tempC = (temp - 32) * 5/9;
      return 6.112 * Math.exp((17.67 * tempC) / (tempC + 243.5));
    };

    const actualVaporPressure = satVaporPressure(dewpoint);
    const maxVaporPressure = satVaporPressure(temperature);
    const relativeHumidity = Math.min(100, (actualVaporPressure / maxVaporPressure) * 100);

    const weightRatio = aircraftWeight / aircraftData.maxGrossWeight;
    const daEffect = 1 + (densityAltitude / 1000) * 0.12;
    const weightEffect = Math.pow(weightRatio, 2);
    const takeoffFactor = daEffect * weightEffect;
    const performanceRatio = 1 / takeoffFactor;
    const effectiveRunwayLength = actualRunwayLength * performanceRatio;

    let windFactor = 1;
    if (windComponent > 0) {
      windFactor = 1 - (windComponent / 9) * 0.1;
    } else {
      windFactor = 1 + (Math.abs(windComponent) / 2) * 0.1;
    }

    const surfaceFactors = { 'paved': 1.0, 'grass_dry': 1.15, 'grass_wet': 1.25 };
    const surfaceFactor = surfaceFactors[runwaySurface] || 1.0;

    const takeoffRoll = aircraftData.basePerformance.takeoffRoll * takeoffFactor * windFactor * surfaceFactor;
    const takeoffOver50 = aircraftData.basePerformance.takeoffOver50 * takeoffFactor * windFactor * surfaceFactor;

    const landingFactor = 1 + (densityAltitude / 1000) * 0.05;
    const landingWeightEffect = Math.pow(weightRatio, 1.5);

    const landingRoll = aircraftData.basePerformance.landingRoll * landingFactor * landingWeightEffect * surfaceFactor;
    const landingOver50 = aircraftData.basePerformance.landingOver50 * landingFactor * landingWeightEffect * surfaceFactor;

    const climbRateFactor = Math.pow(0.92, densityAltitude / 1000);
    const climbRate = aircraftData.basePerformance.climbRate * climbRateFactor / weightRatio;

    const maxAllowableTakeoffFactor = actualRunwayLength / (aircraftData.basePerformance.takeoffOver50 * windFactor * surfaceFactor);
    const maxWeightSquaredRatio = maxAllowableTakeoffFactor / daEffect;
    const maxWeightRatio = Math.sqrt(Math.max(0, maxWeightSquaredRatio));
    const maxSafeWeight = Math.min(aircraftData.maxGrossWeight, aircraftData.maxGrossWeight * maxWeightRatio);

    const requiredRunway = Math.max(takeoffOver50, landingOver50);
    const runwaySafetyMargin = ((actualRunwayLength / requiredRunway) - 1) * 100;

    setResults({
      pressureAltitude: Math.round(pressureAltitude),
      densityAltitude: Math.round(densityAltitude),
      performanceRatio,
      effectiveRunwayLength: Math.round(effectiveRunwayLength),
      maxSafeWeight: Math.round(maxSafeWeight),
      takeoffRoll: Math.round(takeoffRoll),
      takeoffOver50: Math.round(takeoffOver50),
      landingRoll: Math.round(landingRoll),
      landingOver50: Math.round(landingOver50),
      climbRate: Math.round(Math.max(0, climbRate)),
      relativeHumidity,
      weightRatio,
      runwaySafetyMargin
    });
  };

  const generateChartData = () => {
    const { fieldElevation, temperature, windComponent, runwaySurface, altimeterSetting } = inputs;
    const pressureAltitude = fieldElevation + ((29.92 - altimeterSetting) * 1000);
    const standardTemp = 59 - (3.57 * pressureAltitude / 1000);
    const tempDeviation = temperature - standardTemp;
    const currentDA = pressureAltitude + (118.8 * tempDeviation / 1.8);
    const daEffect = 1 + (currentDA / 1000) * 0.12;

    let windFactor = 1;
    if (windComponent > 0) windFactor = 1 - (windComponent / 9) * 0.1;
    else windFactor = 1 + (Math.abs(windComponent) / 2) * 0.1;

    const surfaceFactors = { 'paved': 1.0, 'grass_dry': 1.15, 'grass_wet': 1.25 };
    const surfaceFactor = surfaceFactors[runwaySurface] || 1.0;

    const data = [];
    for (let weight = aircraftData.emptyWeight + 200; weight <= aircraftData.maxGrossWeight; weight += 50) {
      const weightRatio = weight / aircraftData.maxGrossWeight;
      const weightEffect = Math.pow(weightRatio, 2);
      const takeoffFactor = daEffect * weightEffect * windFactor * surfaceFactor;

      data.push({
        weight,
        takeoffRoll: Math.round(aircraftData.basePerformance.takeoffRoll * takeoffFactor),
        takeoffOver50: Math.round(aircraftData.basePerformance.takeoffOver50 * takeoffFactor)
      });
    }
    setChartData(data);
  };

  const generateTempChartData = () => {
    const { fieldElevation, aircraftWeight, windComponent, runwaySurface, altimeterSetting } = inputs;
    const pressureAltitude = fieldElevation + ((29.92 - altimeterSetting) * 1000);

    let windFactor = 1;
    if (windComponent > 0) windFactor = 1 - (windComponent / 9) * 0.1;
    else windFactor = 1 + (Math.abs(windComponent) / 2) * 0.1;

    const surfaceFactors = { 'paved': 1.0, 'grass_dry': 1.15, 'grass_wet': 1.25 };
    const surfaceFactor = surfaceFactors[runwaySurface] || 1.0;

    const weightRatio = aircraftWeight / aircraftData.maxGrossWeight;
    const weightEffect = Math.pow(weightRatio, 2);

    const data = [];
    for (let temp = 0; temp <= 110; temp += 5) {
      const standardTemp = 59 - (3.57 * pressureAltitude / 1000);
      const tempDeviation = temp - standardTemp;
      const densityAlt = pressureAltitude + (118.8 * tempDeviation / 1.8);
      const daEffect = 1 + (densityAlt / 1000) * 0.12;
      const takeoffFactor = daEffect * weightEffect * windFactor * surfaceFactor;

      data.push({
        temperature: temp,
        takeoffRoll: Math.round(aircraftData.basePerformance.takeoffRoll * takeoffFactor),
        takeoffOver50: Math.round(aircraftData.basePerformance.takeoffOver50 * takeoffFactor),
        densityAltitude: Math.round(densityAlt)
      });
    }
    setTempChartData(data);
  };

  const getStatusColor = (margin) => {
    if (margin > 50) return { bg: 'bg-emerald-500', text: 'text-white', border: 'border-emerald-600', label: 'Good' };
    if (margin > 25) return { bg: 'bg-amber-400', text: 'text-amber-900', border: 'border-amber-500', label: 'Adequate' };
    if (margin > 0) return { bg: 'bg-orange-400', text: 'text-orange-900', border: 'border-orange-500', label: 'Marginal' };
    return { bg: 'bg-red-500', text: 'text-white', border: 'border-red-600', label: 'Too Short' };
  };

  const statusColors = getStatusColor(results.runwaySafetyMargin);

  return (
    <div className="min-h-screen bg-slate-50" style={{ fontFamily: 'Inter, system-ui, -apple-system, sans-serif' }}>
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-2.5 flex items-center justify-between">
          <div>
            <h1 className="text-base font-semibold text-slate-800 tracking-tight">
              PA-20 Pacer Performance
            </h1>
            <p className="text-xs text-slate-400">150hp Lycoming O-320</p>
          </div>
          <div className="h-6 w-6 rounded bg-gradient-to-br from-teal-400 to-teal-600" />
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-4 space-y-3">

        {/* Airport Search */}
        <section className="bg-white rounded-lg border border-slate-200/60 p-3">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">
            Airport
          </label>
          <div className="relative" ref={searchRef}>
            <input
              type="text"
              value={airportSearch}
              onChange={(e) => {
                setAirportSearch(e.target.value);
                setShowAirportDropdown(true);
                setSelectedAirport(null);
              }}
              onFocus={() => setShowAirportDropdown(true)}
              placeholder="Search by identifier, name, or city..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition-shadow bg-slate-50/50"
            />
            {showAirportDropdown && airportResults.length > 0 && (
              <div className="absolute z-20 w-full mt-1 bg-white border border-slate-200 rounded-md shadow-lg overflow-hidden">
                {airportResults.map((airport) => (
                  <button
                    key={airport.icao}
                    onClick={() => selectAirport(airport)}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 border-b border-slate-100 last:border-0 transition-colors text-sm"
                  >
                    <span className="font-mono font-semibold text-teal-600">{airport.icao}</span>
                    <span className="text-slate-600 ml-2">{airport.name}</span>
                    <span className="text-slate-400 text-xs ml-2">{airport.city}</span>
                    <span className="float-right text-slate-500 text-xs tabular-nums">{airport.elevation.toLocaleString()} ft</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {selectedAirport && (
            <div className="mt-2 flex items-center gap-3 text-xs">
              <span className="text-slate-500">
                Select runway:
              </span>
              {runways[selectedAirport.icao]?.length > 1 && (
                <select
                  className="px-2 py-1 border border-slate-200 rounded text-xs bg-white focus:ring-1 focus:ring-teal-500"
                  value={selectedRunway?.length || ''}
                  onChange={(e) => {
                    const rwy = runways[selectedAirport.icao].find(r => r.length === parseInt(e.target.value));
                    if (rwy) {
                      setSelectedRunway(rwy);
                      const mapSurface = (surface) => {
                        if (!surface) return 'paved';
                        const s = surface.toUpperCase();
                        if (s.includes('ASPH') || s.includes('CON') || s.includes('PEM')) return 'paved';
                        if (s.includes('TURF') || s.includes('GRASS') || s.includes('GRS')) return 'grass_dry';
                        return 'paved';
                      };
                      setInputs(prev => ({
                        ...prev,
                        actualRunwayLength: rwy.length,
                        runwaySurface: mapSurface(rwy.surface)
                      }));
                    }
                  }}
                >
                  {runways[selectedAirport.icao].map((rwy, i) => (
                    <option key={i} value={rwy.length}>
                      {rwy.length.toLocaleString()} ft ({rwy.surface})
                    </option>
                  ))}
                </select>
              )}
              {runways[selectedAirport.icao]?.length === 1 && (
                <span className="text-slate-500">
                  Rwy: <span className="font-medium text-slate-700 tabular-nums">{runways[selectedAirport.icao][0].length.toLocaleString()} ft</span>
                  <span className="text-slate-400 ml-1">({runways[selectedAirport.icao][0].surface})</span>
                </span>
              )}
            </div>
          )}
        </section>

        {/* Flight Conditions */}
        <section className="bg-white rounded-lg border border-slate-200/60 p-3">
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Conditions</h2>

          <div className="grid grid-cols-4 gap-2">
            <div>
              <label className="block text-[10px] font-medium text-slate-400 mb-1">Elevation</label>
              <div className="relative">
                <input
                  type="number"
                  name="fieldElevation"
                  value={inputs.fieldElevation}
                  onChange={handleInputChange}
                  className="w-full px-2 py-1.5 text-sm tabular-nums border border-slate-200 rounded focus:ring-1 focus:ring-teal-500 focus:border-teal-500 bg-slate-50/50"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 text-[10px]">ft</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-medium text-slate-400 mb-1">Temp</label>
              <div className="relative">
                <input
                  type="number"
                  name="temperature"
                  value={inputs.temperature}
                  onChange={handleInputChange}
                  className="w-full px-2 py-1.5 text-sm tabular-nums border border-slate-200 rounded focus:ring-1 focus:ring-teal-500 focus:border-teal-500 bg-slate-50/50"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 text-[10px]">°F</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-medium text-slate-400 mb-1">Weight</label>
              <div className="relative">
                <input
                  type="number"
                  name="aircraftWeight"
                  value={inputs.aircraftWeight}
                  onChange={handleInputChange}
                  className="w-full px-2 py-1.5 text-sm tabular-nums border border-slate-200 rounded focus:ring-1 focus:ring-teal-500 focus:border-teal-500 bg-slate-50/50"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 text-[10px]">lb</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-medium text-slate-400 mb-1">Runway</label>
              <div className="relative">
                <input
                  type="number"
                  name="actualRunwayLength"
                  value={inputs.actualRunwayLength}
                  onChange={handleInputChange}
                  className="w-full px-2 py-1.5 text-sm tabular-nums border border-slate-200 rounded focus:ring-1 focus:ring-teal-500 focus:border-teal-500 bg-slate-50/50"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 text-[10px]">ft</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-medium text-slate-400 mb-1">Wind</label>
              <div className="relative">
                <input
                  type="number"
                  name="windComponent"
                  value={inputs.windComponent}
                  onChange={handleInputChange}
                  className="w-full px-2 py-1.5 text-sm tabular-nums border border-slate-200 rounded focus:ring-1 focus:ring-teal-500 focus:border-teal-500 bg-slate-50/50"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 text-[10px]">kt</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-medium text-slate-400 mb-1">Surface</label>
              <select
                name="runwaySurface"
                value={inputs.runwaySurface}
                onChange={handleInputChange}
                className="w-full px-2 py-1.5 text-sm border border-slate-200 rounded focus:ring-1 focus:ring-teal-500 focus:border-teal-500 bg-slate-50/50"
              >
                <option value="paved">Paved</option>
                <option value="grass_dry">Grass</option>
                <option value="grass_wet">Wet Grass</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-medium text-slate-400 mb-1">Altimeter</label>
              <div className="relative">
                <input
                  type="number"
                  name="altimeterSetting"
                  value={inputs.altimeterSetting}
                  onChange={handleInputChange}
                  step="0.01"
                  className="w-full px-2 py-1.5 text-sm tabular-nums border border-slate-200 rounded focus:ring-1 focus:ring-teal-500 focus:border-teal-500 bg-slate-50/50"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 text-[10px]">"Hg</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-medium text-slate-400 mb-1">Dewpoint</label>
              <div className="relative">
                <input
                  type="number"
                  name="dewpoint"
                  value={inputs.dewpoint}
                  onChange={handleInputChange}
                  className="w-full px-2 py-1.5 text-sm tabular-nums border border-slate-200 rounded focus:ring-1 focus:ring-teal-500 focus:border-teal-500 bg-slate-50/50"
                />
                <span className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 text-[10px]">°F</span>
              </div>
            </div>
          </div>
        </section>

        {/* Atmospheric Conditions */}
        <section className="bg-white rounded-lg border border-slate-200/60 p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div>
                <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wide">Pressure Alt</p>
                <p className="text-lg font-semibold text-slate-700 tabular-nums">{results.pressureAltitude.toLocaleString()} <span className="text-xs text-slate-400 font-normal">ft</span></p>
              </div>
              <div>
                <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wide">Density Alt</p>
                <p className="text-lg font-semibold text-slate-700 tabular-nums">{results.densityAltitude.toLocaleString()} <span className="text-xs text-slate-400 font-normal">ft</span></p>
              </div>
              <div>
                <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wide">Humidity</p>
                <p className="text-lg font-semibold text-slate-700 tabular-nums">{results.relativeHumidity.toFixed(0)}<span className="text-xs text-slate-400 font-normal">%</span></p>
              </div>
            </div>
          </div>
        </section>

        {/* Safety Status */}
        <section className={`rounded-lg p-3 ${statusColors.bg}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`text-2xl font-bold ${statusColors.text} tabular-nums`}>
                {results.runwaySafetyMargin > 0 ? '+' : ''}{results.runwaySafetyMargin.toFixed(0)}%
              </div>
              <div>
                <p className={`text-sm font-semibold ${statusColors.text}`}>{statusColors.label}</p>
                <p className={`text-xs ${statusColors.text} opacity-75`}>runway margin</p>
              </div>
            </div>
            <div className={`text-right ${statusColors.text}`}>
              <p className="text-xl font-bold tabular-nums">{results.maxSafeWeight.toLocaleString()} <span className="text-sm font-normal opacity-75">lb</span></p>
              <p className="text-xs opacity-75">max weight</p>
            </div>
          </div>
          {inputs.aircraftWeight > results.maxSafeWeight && (
            <p className="mt-2 text-xs font-semibold bg-white/20 rounded px-2 py-1 inline-block">
              Weight exceeds max by {(inputs.aircraftWeight - results.maxSafeWeight).toLocaleString()} lb
            </p>
          )}
        </section>

        {/* Performance Results */}
        <section className="bg-white rounded-lg border border-slate-200/60 p-3">
          <div className="grid grid-cols-3 gap-3">
            {/* Takeoff */}
            <div className="space-y-2">
              <h3 className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Takeoff</h3>
              <div className="space-y-1">
                <div className="bg-slate-50 rounded px-2 py-1.5">
                  <p className="text-base font-semibold text-slate-700 tabular-nums">{results.takeoffRoll.toLocaleString()} <span className="text-xs text-slate-400 font-normal">ft</span></p>
                  <p className="text-[10px] text-slate-400">Ground Roll</p>
                </div>
                <div className="bg-slate-50 rounded px-2 py-1.5">
                  <p className="text-base font-semibold text-slate-700 tabular-nums">{results.takeoffOver50.toLocaleString()} <span className="text-xs text-slate-400 font-normal">ft</span></p>
                  <p className="text-[10px] text-slate-400">Over 50ft</p>
                </div>
              </div>
            </div>

            {/* Landing */}
            <div className="space-y-2">
              <h3 className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Landing</h3>
              <div className="space-y-1">
                <div className="bg-slate-50 rounded px-2 py-1.5">
                  <p className="text-base font-semibold text-slate-700 tabular-nums">{results.landingRoll.toLocaleString()} <span className="text-xs text-slate-400 font-normal">ft</span></p>
                  <p className="text-[10px] text-slate-400">Ground Roll</p>
                </div>
                <div className="bg-slate-50 rounded px-2 py-1.5">
                  <p className="text-base font-semibold text-slate-700 tabular-nums">{results.landingOver50.toLocaleString()} <span className="text-xs text-slate-400 font-normal">ft</span></p>
                  <p className="text-[10px] text-slate-400">Over 50ft</p>
                </div>
              </div>
            </div>

            {/* Climb */}
            <div className="space-y-2">
              <h3 className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Climb</h3>
              <div className="bg-slate-50 rounded px-2 py-1.5">
                <p className="text-base font-semibold text-slate-700 tabular-nums">{results.climbRate.toLocaleString()}</p>
                <p className="text-[10px] text-slate-400">ft/min</p>
              </div>
            </div>
          </div>
        </section>

        {/* Weight Chart */}
        <section className="bg-white rounded-lg border border-slate-200/60 p-3">
          <div className="flex items-baseline justify-between mb-2">
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Weight vs Takeoff Distance</h2>
            <p className="text-[10px] text-slate-400">
              DA {results.densityAltitude.toLocaleString()} ft
            </p>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="weight"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                  label={{ value: 'Weight (lb)', position: 'insideBottom', offset: -2, fontSize: 9, fill: '#94a3b8' }}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                  width={45}
                  domain={[0, (dataMax) => Math.max(dataMax, inputs.actualRunwayLength) * 1.1]}
                  label={{ value: 'Distance (ft)', angle: -90, position: 'insideLeft', offset: 10, fontSize: 9, fill: '#94a3b8' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'white',
                    border: '1px solid #e2e8f0',
                    borderRadius: '4px',
                    fontSize: '11px',
                    boxShadow: '0 2px 4px rgb(0 0 0 / 0.05)'
                  }}
                  formatter={(value) => `${value.toLocaleString()} ft`}
                  labelFormatter={(label) => `${label} lb`}
                />
                <ReferenceLine y={inputs.actualRunwayLength} stroke="#14b8a6" strokeWidth={1.5} strokeDasharray="4 2" label={{ value: 'Runway', position: 'right', fontSize: 9, fill: '#14b8a6' }} />
                <Line type="monotone" dataKey="takeoffRoll" stroke="#64748b" strokeWidth={1.5} dot={false} name="Ground Roll" />
                <Line type="monotone" dataKey="takeoffOver50" stroke="#ef4444" strokeWidth={1.5} dot={false} name="Over 50ft" />
                <Legend wrapperStyle={{ fontSize: '10px' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Temperature Chart */}
        <section className="bg-white rounded-lg border border-slate-200/60 p-3">
          <div className="flex items-baseline justify-between mb-2">
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Temperature vs Takeoff Distance</h2>
            <p className="text-[10px] text-slate-400">
              {inputs.fieldElevation.toLocaleString()} ft elev, {inputs.aircraftWeight.toLocaleString()} lb
            </p>
          </div>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={tempChartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="temperature"
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                  label={{ value: 'Temperature (°F)', position: 'insideBottom', offset: -2, fontSize: 9, fill: '#94a3b8' }}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                  width={45}
                  domain={[0, (dataMax) => Math.max(dataMax, inputs.actualRunwayLength) * 1.1]}
                  label={{ value: 'Distance (ft)', angle: -90, position: 'insideLeft', offset: 10, fontSize: 9, fill: '#94a3b8' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'white',
                    border: '1px solid #e2e8f0',
                    borderRadius: '4px',
                    fontSize: '11px',
                    boxShadow: '0 2px 4px rgb(0 0 0 / 0.05)'
                  }}
                  formatter={(value) => `${value.toLocaleString()} ft`}
                  labelFormatter={(label) => `${label}°F`}
                />
                <ReferenceLine y={inputs.actualRunwayLength} stroke="#14b8a6" strokeWidth={1.5} strokeDasharray="4 2" label={{ value: 'Runway', position: 'right', fontSize: 9, fill: '#14b8a6' }} />
                <Line type="monotone" dataKey="takeoffRoll" stroke="#64748b" strokeWidth={1.5} dot={false} name="Ground Roll" />
                <Line type="monotone" dataKey="takeoffOver50" stroke="#ef4444" strokeWidth={1.5} dot={false} name="Over 50ft" />
                <Legend wrapperStyle={{ fontSize: '10px' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Disclaimer */}
        <section className="bg-amber-50/50 border border-amber-200/50 rounded-lg p-3">
          <p className="text-[10px] text-amber-700 leading-relaxed">
            <span className="font-semibold">Planning use only.</span> Add FAA margins (50% TO, 60% LDG). Assumes proper technique. Slope not included. Consult POH for actual operations.
          </p>
        </section>

      </main>

      <footer className="border-t border-slate-100 mt-6">
        <div className="max-w-2xl mx-auto px-4 py-3 text-center text-[10px] text-slate-300">
          PA-20 Pacer Performance Calculator
        </div>
      </footer>
    </div>
  );
}
