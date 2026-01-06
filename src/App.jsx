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

function fuzzySearch(query, airports) {
  if (!query || query.length < 2) return [];
  const q = query.toLowerCase();
  return airports
    .map(airport => {
      let score = 0;
      if (airport.icao.toLowerCase() === q) score = 100;
      else if (airport.icao.toLowerCase().startsWith(q)) score = 90;
      else if (airport.icao.toLowerCase().includes(q)) score = 70;
      else if (airport.city.toLowerCase().startsWith(q)) score = 60;
      else if (airport.name.toLowerCase().includes(q)) score = 50;
      else if (airport.city.toLowerCase().includes(q)) score = 40;
      else if (airport.state.toLowerCase() === q) score = 30;
      return { ...airport, score };
    })
    .filter(a => a.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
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

  const airportResults = useMemo(() => fuzzySearch(airportSearch, AIRPORTS), [airportSearch]);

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
    if (windComponent > 0) windFactor = 1 - (windComponent / 9) * 0.1;
    else windFactor = 1 + (Math.abs(windComponent) / 2) * 0.1;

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

  const getStatusInfo = (margin) => {
    if (margin > 50) return { label: 'Good', color: 'from-emerald-500 to-green-600', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' };
    if (margin > 25) return { label: 'Adequate', color: 'from-amber-400 to-yellow-500', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' };
    if (margin > 0) return { label: 'Marginal', color: 'from-orange-500 to-red-500', bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' };
    return { label: 'Unsafe', color: 'from-red-600 to-red-700', bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' };
  };

  const status = getStatusInfo(results.runwaySafetyMargin);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      {/* Hero Header */}
      <header className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900" />
        <div className="absolute inset-0 opacity-20" style={{backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%239C92AC\' fill-opacity=\'0.4\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")'}} />
        <div className="relative max-w-4xl mx-auto px-6 py-12">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
              <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white tracking-tight">PA-20 Pacer</h1>
              <p className="text-slate-400 text-sm">Performance Calculator</p>
            </div>
          </div>
          <p className="mt-4 text-slate-300 max-w-xl">
            Calculate takeoff, landing, and climb performance for your 150hp Lycoming O-320 powered Pacer.
          </p>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 -mt-6 pb-16 space-y-6">
        {/* Airport Search Card */}
        <section className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-xl shadow-slate-200/50 border border-white/50 p-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-slate-800">Select Airport</h2>
          </div>

          <div className="relative" ref={searchRef}>
            <div className="relative">
              <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={airportSearch}
                onChange={(e) => { setAirportSearch(e.target.value); setShowAirportDropdown(true); setSelectedAirport(null); }}
                onFocus={() => setShowAirportDropdown(true)}
                placeholder="Search by identifier, name, or city..."
                className="w-full pl-12 pr-4 py-4 text-lg bg-slate-50 border-2 border-slate-200 rounded-2xl focus:border-violet-400 focus:ring-4 focus:ring-violet-100 transition-all outline-none"
              />
            </div>
            {showAirportDropdown && airportResults.length > 0 && (
              <div className="absolute z-30 w-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
                {airportResults.map((airport, i) => (
                  <button
                    key={airport.icao}
                    onClick={() => selectAirport(airport)}
                    className={`w-full px-5 py-4 text-left hover:bg-violet-50 flex items-center justify-between transition-colors ${i !== airportResults.length - 1 ? 'border-b border-slate-100' : ''}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-violet-600 bg-violet-100 px-2 py-1 rounded-lg text-sm">{airport.icao}</span>
                      <div>
                        <p className="font-medium text-slate-700">{airport.name}</p>
                        <p className="text-sm text-slate-400">{airport.city}, {airport.state}</p>
                      </div>
                    </div>
                    <span className="text-slate-500 font-medium">{airport.elevation.toLocaleString()} ft</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {selectedAirport && (
            <div className="mt-4 flex items-center gap-2 text-sm">
              <span className="text-slate-500">Field elevation:</span>
              <span className="font-bold text-slate-700">{selectedAirport.elevation.toLocaleString()} ft MSL</span>
            </div>
          )}
        </section>

        {/* Conditions Input Card */}
        <section className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-xl shadow-slate-200/50 border border-white/50 p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-slate-800">Flight Conditions</h2>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {[
              { name: 'fieldElevation', label: 'Field Elevation', unit: 'ft', value: inputs.fieldElevation },
              { name: 'temperature', label: 'Temperature', unit: '°F', value: inputs.temperature },
              { name: 'aircraftWeight', label: 'Weight', unit: 'lbs', value: inputs.aircraftWeight },
              { name: 'actualRunwayLength', label: 'Runway', unit: 'ft', value: inputs.actualRunwayLength },
              { name: 'windComponent', label: 'Wind', unit: 'kts', value: inputs.windComponent, hint: '+ head / - tail' },
              { name: 'altimeterSetting', label: 'Altimeter', unit: 'inHg', value: inputs.altimeterSetting, step: 0.01 },
              { name: 'dewpoint', label: 'Dewpoint', unit: '°F', value: inputs.dewpoint },
            ].map(field => (
              <div key={field.name} className="space-y-2">
                <label className="block text-sm font-medium text-slate-600">{field.label}</label>
                <div className="relative">
                  <input
                    type="number"
                    name={field.name}
                    value={field.value}
                    onChange={handleInputChange}
                    step={field.step}
                    className="w-full px-4 py-3 pr-12 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100 transition-all outline-none font-medium"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-medium">{field.unit}</span>
                </div>
                {field.hint && <p className="text-xs text-slate-400">{field.hint}</p>}
              </div>
            ))}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-600">Surface</label>
              <select
                name="runwaySurface"
                value={inputs.runwaySurface}
                onChange={handleInputChange}
                className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl focus:border-cyan-400 focus:ring-4 focus:ring-cyan-100 transition-all outline-none font-medium appearance-none cursor-pointer"
              >
                <option value="paved">Paved</option>
                <option value="grass_dry">Grass (Dry)</option>
                <option value="grass_wet">Grass (Wet)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Status Banner */}
        <section className={`relative overflow-hidden rounded-3xl shadow-xl ${status.bg} border-2 ${status.border}`}>
          <div className={`absolute inset-0 bg-gradient-to-r ${status.color} opacity-10`} />
          <div className="relative p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className={`w-3 h-3 rounded-full bg-gradient-to-r ${status.color} animate-pulse`} />
                <span className={`text-sm font-semibold uppercase tracking-wider ${status.text}`}>{status.label} Margin</span>
              </div>
              <p className={`text-4xl font-bold ${status.text}`}>
                {results.runwaySafetyMargin > 0 ? '+' : ''}{results.runwaySafetyMargin.toFixed(0)}%
              </p>
              <p className={`text-sm ${status.text} opacity-75 mt-1`}>runway safety margin</p>
            </div>
            <div className="text-right">
              <p className={`text-sm font-medium ${status.text} opacity-75`}>Maximum Safe Weight</p>
              <p className={`text-5xl font-bold ${status.text}`}>{results.maxSafeWeight.toLocaleString()}</p>
              <p className={`text-sm ${status.text} opacity-75`}>lbs</p>
            </div>
          </div>
          {inputs.aircraftWeight > results.maxSafeWeight && (
            <div className="bg-red-600 text-white px-8 py-3 font-semibold">
              Warning: Current weight ({inputs.aircraftWeight} lbs) exceeds maximum safe weight!
            </div>
          )}
        </section>

        {/* Atmospheric Display */}
        <section className="grid grid-cols-3 gap-4">
          {[
            { label: 'Pressure Altitude', value: results.pressureAltitude, unit: 'ft', gradient: 'from-slate-600 to-slate-700' },
            { label: 'Density Altitude', value: results.densityAltitude, unit: 'ft', gradient: 'from-indigo-600 to-violet-700' },
            { label: 'Relative Humidity', value: results.relativeHumidity.toFixed(0), unit: '%', gradient: 'from-cyan-600 to-blue-700' },
          ].map(item => (
            <div key={item.label} className={`bg-gradient-to-br ${item.gradient} rounded-2xl p-6 text-white shadow-lg`}>
              <p className="text-white/70 text-sm font-medium">{item.label}</p>
              <p className="text-3xl font-bold mt-1">{typeof item.value === 'number' ? item.value.toLocaleString() : item.value}<span className="text-lg font-normal text-white/70 ml-1">{item.unit}</span></p>
            </div>
          ))}
        </section>

        {/* Performance Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Takeoff */}
          <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-xl shadow-slate-200/50 border border-white/50 p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-400 to-blue-500 flex items-center justify-center">
                <svg className="w-5 h-5 text-white rotate-45" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </div>
              <h3 className="font-semibold text-slate-700">Takeoff</h3>
            </div>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-slate-500">Ground Roll</p>
                <p className="text-2xl font-bold text-sky-600">{results.takeoffRoll.toLocaleString()} <span className="text-base font-normal text-slate-400">ft</span></p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Over 50ft Obstacle</p>
                <p className="text-2xl font-bold text-sky-600">{results.takeoffOver50.toLocaleString()} <span className="text-base font-normal text-slate-400">ft</span></p>
              </div>
            </div>
          </div>

          {/* Landing */}
          <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-xl shadow-slate-200/50 border border-white/50 p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-400 to-purple-500 flex items-center justify-center">
                <svg className="w-5 h-5 text-white -rotate-45" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </div>
              <h3 className="font-semibold text-slate-700">Landing</h3>
            </div>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-slate-500">Ground Roll</p>
                <p className="text-2xl font-bold text-violet-600">{results.landingRoll.toLocaleString()} <span className="text-base font-normal text-slate-400">ft</span></p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Over 50ft Obstacle</p>
                <p className="text-2xl font-bold text-violet-600">{results.landingOver50.toLocaleString()} <span className="text-base font-normal text-slate-400">ft</span></p>
              </div>
            </div>
          </div>

          {/* Climb */}
          <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-xl shadow-slate-200/50 border border-white/50 p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-green-500 flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
              <h3 className="font-semibold text-slate-700">Climb</h3>
            </div>
            <div>
              <p className="text-sm text-slate-500">Rate of Climb</p>
              <p className="text-3xl font-bold text-emerald-600">{results.climbRate.toLocaleString()} <span className="text-base font-normal text-slate-400">ft/min</span></p>
            </div>
          </div>
        </section>

        {/* Charts */}
        <section className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-xl shadow-slate-200/50 border border-white/50 p-8">
          <h3 className="text-lg font-semibold text-slate-800 mb-2">Weight vs Distance Required</h3>
          <p className="text-sm text-slate-500 mb-6">At {results.densityAltitude.toLocaleString()} ft density altitude</p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="weight" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={{ stroke: '#cbd5e1' }} tickLine={{ stroke: '#cbd5e1' }} />
                <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={{ stroke: '#cbd5e1' }} tickLine={{ stroke: '#cbd5e1' }} />
                <Tooltip contentStyle={{ backgroundColor: 'white', border: 'none', borderRadius: '12px', boxShadow: '0 10px 40px -10px rgba(0,0,0,0.2)' }} formatter={(v) => `${v.toLocaleString()} ft`} labelFormatter={(l) => `${l} lbs`} />
                <ReferenceLine y={inputs.actualRunwayLength} stroke="#10b981" strokeWidth={2} strokeDasharray="8 4" label={{ value: 'Runway', fill: '#10b981', fontSize: 12 }} />
                <Line type="monotone" dataKey="takeoffRoll" stroke="#0ea5e9" strokeWidth={3} dot={false} name="Ground Roll" />
                <Line type="monotone" dataKey="takeoffOver50" stroke="#ef4444" strokeWidth={3} dot={false} name="Over 50ft" />
                <Legend />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-xl shadow-slate-200/50 border border-white/50 p-8">
          <h3 className="text-lg font-semibold text-slate-800 mb-2">Temperature vs Distance Required</h3>
          <p className="text-sm text-slate-500 mb-6">At {inputs.fieldElevation.toLocaleString()} ft elevation, {inputs.aircraftWeight.toLocaleString()} lbs</p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={tempChartData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="temperature" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={{ stroke: '#cbd5e1' }} tickLine={{ stroke: '#cbd5e1' }} unit="°F" />
                <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={{ stroke: '#cbd5e1' }} tickLine={{ stroke: '#cbd5e1' }} />
                <Tooltip contentStyle={{ backgroundColor: 'white', border: 'none', borderRadius: '12px', boxShadow: '0 10px 40px -10px rgba(0,0,0,0.2)' }} formatter={(v, n) => [`${v.toLocaleString()} ft`, n]} labelFormatter={(l) => `${l}°F`} />
                <ReferenceLine y={inputs.actualRunwayLength} stroke="#10b981" strokeWidth={2} strokeDasharray="8 4" />
                <Line type="monotone" dataKey="takeoffRoll" stroke="#0ea5e9" strokeWidth={3} dot={false} name="Ground Roll" />
                <Line type="monotone" dataKey="takeoffOver50" stroke="#ef4444" strokeWidth={3} dot={false} name="Over 50ft" />
                <Line type="monotone" dataKey="densityAltitude" stroke="#8b5cf6" strokeWidth={2} strokeDasharray="4 2" dot={false} name="Density Alt" />
                <Legend />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Disclaimer */}
        <section className="bg-amber-50/80 backdrop-blur-sm rounded-2xl border border-amber-200/50 p-6">
          <div className="flex gap-3">
            <svg className="w-6 h-6 text-amber-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div>
              <h4 className="font-semibold text-amber-800 mb-2">Flight Planning Use Only</h4>
              <ul className="text-sm text-amber-700 space-y-1">
                <li>Add safety margins: 50% takeoff, 60% landing per FAA recommendations</li>
                <li>Performance assumes proper technique and average pilot skill</li>
                <li>Always consult the official POH for actual operations</li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-slate-900 text-slate-400 py-8">
        <div className="max-w-4xl mx-auto px-6 text-center text-sm">
          <p>PA-20 Pacer Performance Calculator</p>
          <p className="mt-1 text-slate-500">For flight planning purposes only</p>
        </div>
      </footer>
    </div>
  );
}
