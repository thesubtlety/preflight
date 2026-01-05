import { useState, useEffect, useMemo, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';

// Airport data for fuzzy search
const AIRPORTS = [
  { icao: "KDEN", name: "Denver International", city: "Denver", state: "CO", elevation: 5431 },
  { icao: "KBOI", name: "Boise Air Terminal", city: "Boise", state: "ID", elevation: 2871 },
  { icao: "KSLC", name: "Salt Lake City International", city: "Salt Lake City", state: "UT", elevation: 4227 },
  { icao: "KLAS", name: "Harry Reid International", city: "Las Vegas", state: "NV", elevation: 2181 },
  { icao: "KPHX", name: "Phoenix Sky Harbor", city: "Phoenix", state: "AZ", elevation: 1135 },
  { icao: "KSEA", name: "Seattle-Tacoma International", city: "Seattle", state: "WA", elevation: 433 },
  { icao: "KPDX", name: "Portland International", city: "Portland", state: "OR", elevation: 31 },
  { icao: "KSFO", name: "San Francisco International", city: "San Francisco", state: "CA", elevation: 13 },
  { icao: "KLAX", name: "Los Angeles International", city: "Los Angeles", state: "CA", elevation: 128 },
  { icao: "KSAN", name: "San Diego International", city: "San Diego", state: "CA", elevation: 17 },
  { icao: "KORD", name: "O'Hare International", city: "Chicago", state: "IL", elevation: 672 },
  { icao: "KDFW", name: "Dallas/Fort Worth International", city: "Dallas", state: "TX", elevation: 607 },
  { icao: "KIAH", name: "George Bush Intercontinental", city: "Houston", state: "TX", elevation: 97 },
  { icao: "KATL", name: "Hartsfield-Jackson Atlanta", city: "Atlanta", state: "GA", elevation: 1026 },
  { icao: "KMIA", name: "Miami International", city: "Miami", state: "FL", elevation: 8 },
  { icao: "KJFK", name: "John F Kennedy International", city: "New York", state: "NY", elevation: 13 },
  { icao: "KBOS", name: "Boston Logan International", city: "Boston", state: "MA", elevation: 20 },
  { icao: "KMSP", name: "Minneapolis-St Paul International", city: "Minneapolis", state: "MN", elevation: 841 },
  { icao: "KCOS", name: "Colorado Springs Municipal", city: "Colorado Springs", state: "CO", elevation: 6187 },
  { icao: "KASE", name: "Aspen-Pitkin County", city: "Aspen", state: "CO", elevation: 7820 },
  { icao: "KEGE", name: "Eagle County Regional", city: "Eagle", state: "CO", elevation: 6548 },
  { icao: "KGJT", name: "Grand Junction Regional", city: "Grand Junction", state: "CO", elevation: 4858 },
  { icao: "KAPA", name: "Centennial", city: "Denver", state: "CO", elevation: 5885 },
  { icao: "KBJC", name: "Rocky Mountain Metropolitan", city: "Broomfield", state: "CO", elevation: 5673 },
  { icao: "KFNL", name: "Northern Colorado Regional", city: "Fort Collins", state: "CO", elevation: 5016 },
  { icao: "KGUC", name: "Gunnison-Crested Butte Regional", city: "Gunnison", state: "CO", elevation: 7680 },
  { icao: "KTEX", name: "Telluride Regional", city: "Telluride", state: "CO", elevation: 9070 },
  { icao: "KLMO", name: "Vance Brand", city: "Longmont", state: "CO", elevation: 5055 },
  { icao: "7S3", name: "Stark's Twin Oaks Airpark", city: "Hillsboro", state: "OR", elevation: 200 },
  { icao: "S39", name: "Prineville Airport", city: "Prineville", state: "OR", elevation: 3250 },
  { icao: "S21", name: "Sunriver Airport", city: "Sunriver", state: "OR", elevation: 4164 },
  { icao: "4S2", name: "Hood River Airport", city: "Hood River", state: "OR", elevation: 631 },
  { icao: "S33", name: "Madras Municipal", city: "Madras", state: "OR", elevation: 3065 },
  { icao: "KMFR", name: "Rogue Valley International", city: "Medford", state: "OR", elevation: 1335 },
  { icao: "KRDM", name: "Redmond Municipal", city: "Redmond", state: "OR", elevation: 3080 },
  { icao: "KEUG", name: "Mahlon Sweet Field", city: "Eugene", state: "OR", elevation: 374 },
  { icao: "KBDN", name: "Bend Municipal", city: "Bend", state: "OR", elevation: 3460 },
  { icao: "KSLE", name: "McNary Field", city: "Salem", state: "OR", elevation: 214 },
  { icao: "KHIO", name: "Portland-Hillsboro", city: "Hillsboro", state: "OR", elevation: 208 },
  { icao: "KTTD", name: "Portland-Troutdale", city: "Troutdale", state: "OR", elevation: 39 },
  { icao: "U77", name: "Spanish Fork-Springville", city: "Spanish Fork", state: "UT", elevation: 4527 },
  { icao: "KOGD", name: "Ogden-Hinckley", city: "Ogden", state: "UT", elevation: 4473 },
  { icao: "KPVU", name: "Provo Municipal", city: "Provo", state: "UT", elevation: 4497 },
  { icao: "KSGU", name: "St George Regional", city: "St George", state: "UT", elevation: 2941 },
  { icao: "KCNY", name: "Moab Canyonlands", city: "Moab", state: "UT", elevation: 4557 },
  { icao: "KBTM", name: "Bert Mooney", city: "Butte", state: "MT", elevation: 5550 },
  { icao: "KBZN", name: "Bozeman Yellowstone International", city: "Bozeman", state: "MT", elevation: 4473 },
  { icao: "KGPI", name: "Glacier Park International", city: "Kalispell", state: "MT", elevation: 2977 },
  { icao: "KMSO", name: "Missoula Montana", city: "Missoula", state: "MT", elevation: 3206 },
  { icao: "KHLN", name: "Helena Regional", city: "Helena", state: "MT", elevation: 3877 },
  { icao: "KGTF", name: "Great Falls International", city: "Great Falls", state: "MT", elevation: 3680 },
  { icao: "KBIL", name: "Billings Logan International", city: "Billings", state: "MT", elevation: 3652 },
  { icao: "KSUN", name: "Friedman Memorial", city: "Hailey", state: "ID", elevation: 5320 },
  { icao: "KTWF", name: "Magic Valley Regional", city: "Twin Falls", state: "ID", elevation: 4154 },
  { icao: "KLWS", name: "Lewiston-Nez Perce County", city: "Lewiston", state: "ID", elevation: 1442 },
  { icao: "KIDA", name: "Idaho Falls Regional", city: "Idaho Falls", state: "ID", elevation: 4744 },
  { icao: "KPIH", name: "Pocatello Regional", city: "Pocatello", state: "ID", elevation: 4452 },
  { icao: "KCOE", name: "Coeur d'Alene Airport", city: "Coeur d'Alene", state: "ID", elevation: 2320 },
  { icao: "KJAC", name: "Jackson Hole", city: "Jackson", state: "WY", elevation: 6451 },
  { icao: "KCPR", name: "Casper-Natrona County", city: "Casper", state: "WY", elevation: 5350 },
  { icao: "KCYS", name: "Cheyenne Regional", city: "Cheyenne", state: "WY", elevation: 6159 },
  { icao: "KRKS", name: "Rock Springs-Sweetwater", city: "Rock Springs", state: "WY", elevation: 6764 },
  { icao: "KCOD", name: "Yellowstone Regional", city: "Cody", state: "WY", elevation: 5102 },
  { icao: "KDCA", name: "Ronald Reagan Washington National", city: "Washington", state: "DC", elevation: 15 },
  { icao: "KIAD", name: "Washington Dulles International", city: "Washington", state: "DC", elevation: 313 },
];

// Fuzzy search function
function fuzzySearch(query, airports) {
  if (!query || query.length < 2) return [];
  const q = query.toLowerCase();

  return airports
    .map(airport => {
      const icaoMatch = airport.icao.toLowerCase().includes(q);
      const nameMatch = airport.name.toLowerCase().includes(q);
      const cityMatch = airport.city.toLowerCase().includes(q);
      const stateMatch = airport.state.toLowerCase() === q;

      // Score based on match quality
      let score = 0;
      if (airport.icao.toLowerCase() === q) score = 100;
      else if (airport.icao.toLowerCase().startsWith(q)) score = 90;
      else if (icaoMatch) score = 70;
      else if (airport.city.toLowerCase().startsWith(q)) score = 60;
      else if (nameMatch) score = 50;
      else if (cityMatch) score = 40;
      else if (stateMatch) score = 30;

      return { ...airport, score };
    })
    .filter(a => a.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}

export default function PA20PerformanceCalculator() {
  const [airportSearch, setAirportSearch] = useState('');
  const [showAirportDropdown, setShowAirportDropdown] = useState(false);
  const [selectedAirport, setSelectedAirport] = useState(null);
  const searchRef = useRef(null);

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
    fuzzySearch(airportSearch, AIRPORTS),
    [airportSearch]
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
    setInputs(prev => ({ ...prev, fieldElevation: airport.elevation }));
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
    if (margin > 50) return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' };
    if (margin > 25) return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' };
    if (margin > 0) return { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' };
    return { bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' };
  };

  const statusColors = getStatusColor(results.runwaySafetyMargin);

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Header */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <h1 className="text-xl font-semibold text-stone-800 tracking-tight">
            PA-20 Pacer Performance
          </h1>
          <p className="text-sm text-stone-500">150hp Lycoming O-320</p>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-8">

        {/* Airport Search */}
        <section className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm">
          <label className="block text-sm font-medium text-stone-600 mb-2">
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
              className="w-full px-4 py-3 text-lg border border-stone-300 rounded-xl focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-shadow"
            />
            {showAirportDropdown && airportResults.length > 0 && (
              <div className="absolute z-20 w-full mt-2 bg-white border border-stone-200 rounded-xl shadow-lg overflow-hidden">
                {airportResults.map((airport) => (
                  <button
                    key={airport.icao}
                    onClick={() => selectAirport(airport)}
                    className="w-full px-4 py-3 text-left hover:bg-stone-50 border-b border-stone-100 last:border-0 transition-colors"
                  >
                    <span className="font-mono font-semibold text-sky-600">{airport.icao}</span>
                    <span className="text-stone-600 ml-2">{airport.name}</span>
                    <span className="text-stone-400 text-sm ml-2">{airport.city}, {airport.state}</span>
                    <span className="float-right text-stone-500 text-sm">{airport.elevation.toLocaleString()} ft</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {selectedAirport && (
            <p className="mt-2 text-sm text-stone-500">
              Field elevation: <span className="font-semibold text-stone-700">{selectedAirport.elevation.toLocaleString()} ft MSL</span>
            </p>
          )}
        </section>

        {/* Flight Conditions */}
        <section className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-800 mb-6">Flight Conditions</h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">Field Elevation</label>
              <div className="relative">
                <input
                  type="number"
                  name="fieldElevation"
                  value={inputs.fieldElevation}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm">ft</span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">Temperature</label>
              <div className="relative">
                <input
                  type="number"
                  name="temperature"
                  value={inputs.temperature}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm">°F</span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">Aircraft Weight</label>
              <div className="relative">
                <input
                  type="number"
                  name="aircraftWeight"
                  value={inputs.aircraftWeight}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm">lbs</span>
              </div>
              <p className="text-xs text-stone-400 mt-1">{aircraftData.emptyWeight} – {aircraftData.maxGrossWeight} lbs</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">Runway Length</label>
              <div className="relative">
                <input
                  type="number"
                  name="actualRunwayLength"
                  value={inputs.actualRunwayLength}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm">ft</span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">Wind Component</label>
              <div className="relative">
                <input
                  type="number"
                  name="windComponent"
                  value={inputs.windComponent}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm">kts</span>
              </div>
              <p className="text-xs text-stone-400 mt-1">+ headwind / − tailwind</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">Surface</label>
              <select
                name="runwaySurface"
                value={inputs.runwaySurface}
                onChange={handleInputChange}
                className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-sky-500 bg-white"
              >
                <option value="paved">Paved</option>
                <option value="grass_dry">Grass (Dry)</option>
                <option value="grass_wet">Grass (Wet)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">Altimeter</label>
              <div className="relative">
                <input
                  type="number"
                  name="altimeterSetting"
                  value={inputs.altimeterSetting}
                  onChange={handleInputChange}
                  step="0.01"
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm">inHg</span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">Dewpoint</label>
              <div className="relative">
                <input
                  type="number"
                  name="dewpoint"
                  value={inputs.dewpoint}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2.5 border border-stone-300 rounded-lg focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 text-sm">°F</span>
              </div>
            </div>
          </div>
        </section>

        {/* Atmospheric Conditions */}
        <section className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-800 mb-4">Atmospheric Conditions</h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-4 bg-stone-50 rounded-xl">
              <p className="text-2xl font-bold text-stone-800">{results.pressureAltitude.toLocaleString()}</p>
              <p className="text-sm text-stone-500">Pressure Alt (ft)</p>
            </div>
            <div className="text-center p-4 bg-stone-50 rounded-xl">
              <p className="text-2xl font-bold text-stone-800">{results.densityAltitude.toLocaleString()}</p>
              <p className="text-sm text-stone-500">Density Alt (ft)</p>
            </div>
            <div className="text-center p-4 bg-stone-50 rounded-xl">
              <p className="text-2xl font-bold text-stone-800">{results.relativeHumidity.toFixed(0)}%</p>
              <p className="text-sm text-stone-500">Rel. Humidity</p>
            </div>
          </div>
        </section>

        {/* Safety Status */}
        <section className={`rounded-2xl border-2 p-6 ${statusColors.bg} ${statusColors.border}`}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className={`text-lg font-semibold ${statusColors.text}`}>
                {results.runwaySafetyMargin < 0 ? 'Runway Too Short' :
                 results.runwaySafetyMargin < 25 ? 'Marginal' :
                 results.runwaySafetyMargin < 50 ? 'Adequate' : 'Good Margin'}
              </h2>
              <p className={`text-sm ${statusColors.text} opacity-80`}>
                {results.runwaySafetyMargin > 0 ? '+' : ''}{results.runwaySafetyMargin.toFixed(0)}% runway margin
              </p>
            </div>
            <div className={`text-right ${statusColors.text}`}>
              <p className="text-3xl font-bold">{results.maxSafeWeight.toLocaleString()}</p>
              <p className="text-sm opacity-80">max safe weight (lbs)</p>
            </div>
          </div>
          {inputs.aircraftWeight > results.maxSafeWeight && (
            <p className="mt-4 text-red-700 font-semibold">
              Current weight ({inputs.aircraftWeight} lbs) exceeds maximum safe weight!
            </p>
          )}
        </section>

        {/* Performance Results */}
        <section className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-800 mb-6">Performance</h2>

          <div className="space-y-6">
            {/* Takeoff */}
            <div>
              <h3 className="text-sm font-medium text-stone-500 uppercase tracking-wide mb-3">Takeoff</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-sky-50 rounded-xl border border-sky-100">
                  <p className="text-2xl font-bold text-sky-700">{results.takeoffRoll.toLocaleString()} ft</p>
                  <p className="text-sm text-sky-600">Ground Roll</p>
                </div>
                <div className="p-4 bg-sky-50 rounded-xl border border-sky-100">
                  <p className="text-2xl font-bold text-sky-700">{results.takeoffOver50.toLocaleString()} ft</p>
                  <p className="text-sm text-sky-600">Over 50ft Obstacle</p>
                </div>
              </div>
            </div>

            {/* Landing */}
            <div>
              <h3 className="text-sm font-medium text-stone-500 uppercase tracking-wide mb-3">Landing</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-violet-50 rounded-xl border border-violet-100">
                  <p className="text-2xl font-bold text-violet-700">{results.landingRoll.toLocaleString()} ft</p>
                  <p className="text-sm text-violet-600">Ground Roll</p>
                </div>
                <div className="p-4 bg-violet-50 rounded-xl border border-violet-100">
                  <p className="text-2xl font-bold text-violet-700">{results.landingOver50.toLocaleString()} ft</p>
                  <p className="text-sm text-violet-600">Over 50ft Obstacle</p>
                </div>
              </div>
            </div>

            {/* Climb */}
            <div>
              <h3 className="text-sm font-medium text-stone-500 uppercase tracking-wide mb-3">Climb</h3>
              <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100 inline-block">
                <p className="text-2xl font-bold text-emerald-700">{results.climbRate.toLocaleString()} ft/min</p>
                <p className="text-sm text-emerald-600">Rate of Climb</p>
              </div>
            </div>
          </div>
        </section>

        {/* Weight Chart */}
        <section className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-800 mb-2">Weight vs Distance</h2>
          <p className="text-sm text-stone-500 mb-6">
            At {results.densityAltitude.toLocaleString()} ft density altitude
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis
                  dataKey="weight"
                  tick={{ fontSize: 12, fill: '#78716c' }}
                  axisLine={{ stroke: '#d6d3d1' }}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#78716c' }}
                  axisLine={{ stroke: '#d6d3d1' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'white',
                    border: '1px solid #e7e5e4',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }}
                  formatter={(value) => `${value.toLocaleString()} ft`}
                  labelFormatter={(label) => `${label} lbs`}
                />
                <ReferenceLine y={inputs.actualRunwayLength} stroke="#059669" strokeWidth={2} strokeDasharray="8 4" />
                <Line type="monotone" dataKey="takeoffRoll" stroke="#0ea5e9" strokeWidth={2} dot={false} name="Ground Roll" />
                <Line type="monotone" dataKey="takeoffOver50" stroke="#dc2626" strokeWidth={2} dot={false} name="Over 50ft" />
                <Legend />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-stone-400 mt-4 text-center">
            Green dashed line = available runway ({inputs.actualRunwayLength.toLocaleString()} ft)
          </p>
        </section>

        {/* Temperature Chart */}
        <section className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-800 mb-2">Temperature vs Distance</h2>
          <p className="text-sm text-stone-500 mb-6">
            At {inputs.fieldElevation.toLocaleString()} ft elevation, {inputs.aircraftWeight.toLocaleString()} lbs
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={tempChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis
                  dataKey="temperature"
                  tick={{ fontSize: 12, fill: '#78716c' }}
                  axisLine={{ stroke: '#d6d3d1' }}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: '#78716c' }}
                  axisLine={{ stroke: '#d6d3d1' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'white',
                    border: '1px solid #e7e5e4',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                  }}
                  formatter={(value, name) => {
                    if (name === 'Density Alt') return `${value.toLocaleString()} ft`;
                    return `${value.toLocaleString()} ft`;
                  }}
                  labelFormatter={(label) => `${label}°F`}
                />
                <ReferenceLine y={inputs.actualRunwayLength} stroke="#059669" strokeWidth={2} strokeDasharray="8 4" />
                <Line type="monotone" dataKey="takeoffRoll" stroke="#0ea5e9" strokeWidth={2} dot={false} name="Ground Roll" />
                <Line type="monotone" dataKey="takeoffOver50" stroke="#dc2626" strokeWidth={2} dot={false} name="Over 50ft" />
                <Line type="monotone" dataKey="densityAltitude" stroke="#a855f7" strokeWidth={1} strokeDasharray="4 2" dot={false} name="Density Alt" />
                <Legend />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Disclaimer */}
        <section className="bg-amber-50 border border-amber-200 rounded-2xl p-6">
          <h3 className="font-semibold text-amber-800 mb-2">Flight Planning Use Only</h3>
          <ul className="text-sm text-amber-700 space-y-1">
            <li>• Add safety margins: 50% takeoff, 60% landing (FAA recommendation)</li>
            <li>• Performance assumes proper technique and average pilot skill</li>
            <li>• Runway slope not included (add ~10% per 1% upslope)</li>
            <li>• Always consult the official POH for actual operations</li>
          </ul>
        </section>

      </main>

      <footer className="border-t border-stone-200 bg-white mt-12">
        <div className="max-w-3xl mx-auto px-4 py-6 text-center text-sm text-stone-400">
          PA-20 Pacer Performance Calculator
        </div>
      </footer>
    </div>
  );
}
