import { Municipality } from './types';

export const MUNICIPALITY_COORDS: Record<Municipality, { lat: number; lon: number }> = {
  'E.B. Magalona': { lat: 10.88, lon: 122.97 },
  'Silay City': { lat: 10.80, lon: 122.96 },
  'Victorias City': { lat: 10.90, lon: 123.07 },
  'Cadiz City': { lat: 10.96, lon: 123.31 },
};

export interface LunarReading {
  lunarPhase: string;
  lunarCoeff: number;
  illuminationPct: number;
}

/**
 * Pure astronomical synodic calculation (zero external API keys, works offline).
 * Reference New Moon: 2000-01-06T18:14:00Z, Synodic Period: 29.53058867 days.
 */
export function computeLunarPhase(dateStr: string): LunarReading {
  const targetMs = new Date(`${dateStr}T12:00:00Z`).getTime();
  const refNewMoonMs = Date.UTC(2000, 0, 6, 18, 14, 0);
  const synodicPeriodMs = 29.53058867 * 24 * 60 * 60 * 1000;

  let cyclePos = ((targetMs - refNewMoonMs) % synodicPeriodMs) / synodicPeriodMs;
  if (cyclePos < 0) cyclePos += 1;

  // Illumination percentage (0% at New Moon, 100% at Full Moon)
  const illuminationPct = Math.round(((1 - Math.cos(2 * Math.PI * cyclePos)) / 2) * 100);

  if (cyclePos < 0.07 || cyclePos >= 0.93) {
    return { lunarPhase: 'New Moon', lunarCoeff: 1.18, illuminationPct };
  }
  if (cyclePos >= 0.43 && cyclePos <= 0.57) {
    return { lunarPhase: 'Full Moon', lunarCoeff: 1.18, illuminationPct };
  }
  if (cyclePos >= 0.18 && cyclePos <= 0.32) {
    return { lunarPhase: 'First Quarter', lunarCoeff: 0.95, illuminationPct };
  }
  if (cyclePos >= 0.68 && cyclePos <= 0.82) {
    return { lunarPhase: 'Last Quarter', lunarCoeff: 0.95, illuminationPct };
  }
  if (cyclePos < 0.43) {
    const label = cyclePos < 0.18 ? 'Waxing Crescent' : 'Waxing Gibbous';
    return { lunarPhase: label, lunarCoeff: cyclePos > 0.32 ? 1.08 : 1.0, illuminationPct };
  }
  const label = cyclePos < 0.68 ? 'Waning Gibbous' : 'Waning Crescent';
  return { lunarPhase: label, lunarCoeff: cyclePos < 0.68 ? 1.08 : 1.0, illuminationPct };
}

export interface LiveDailyMarineDay {
  date: string;
  tidalRangeM: number;
  maxWaveM: number;
  tideType: 'Spring Tide' | 'Moderate Tide' | 'Neap Tide';
  tideIndex: number;
  lunarPhase: string;
  lunarCoeff: number;
  illuminationPct: number;
  weatherStatus: string;
  weatherCoeff: number;
  source: 'Open-Meteo Marine + Astronomical Lunar' | 'Astronomical + Local Fallback';
}

interface CacheEntry {
  fetchedAt: number;
  days: LiveDailyMarineDay[];
}

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const marineCache = new Map<Municipality, CacheEntry>();

function classifyTide(tidalRangeM: number): {
  tideType: 'Spring Tide' | 'Moderate Tide' | 'Neap Tide';
  tideIndex: number;
} {
  if (tidalRangeM >= 1.55) {
    return { tideType: 'Spring Tide', tideIndex: 1.22 };
  }
  if (tidalRangeM >= 1.05) {
    return { tideType: 'Moderate Tide', tideIndex: 1.0 };
  }
  return { tideType: 'Neap Tide', tideIndex: 0.85 };
}

function classifyWaveWeather(maxWaveM: number): {
  weatherStatus: string;
  weatherCoeff: number;
} {
  if (maxWaveM >= 1.2) {
    return {
      weatherStatus: `Moderate Coastal Swells (${maxWaveM.toFixed(2)}m waves)`,
      weatherCoeff: 0.8,
    };
  }
  return {
    weatherStatus: `Calm Coastal Waters (${maxWaveM.toFixed(2)}m waves)`,
    weatherCoeff: 1.05,
  };
}

/**
 * Fetches 7-day free hourly sea_level_height_msl & wave_height from Open-Meteo Marine API
 * (no API key required, free non-commercial tier) and combines with astronomical lunar phase.
 * Falls back gracefully to deterministic astronomical schedule if offline.
 */
export async function fetchLiveMarineForecast(
  municipality: Municipality
): Promise<LiveDailyMarineDay[]> {
  const cached = marineCache.get(municipality);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.days;
  }

  const coords = MUNICIPALITY_COORDS[municipality] || MUNICIPALITY_COORDS['E.B. Magalona'];
  const url = `https://marine-api.open-meteo.com/v1/marine?latitude=${coords.lat}&longitude=${coords.lon}&hourly=sea_level_height_msl,wave_height&forecast_days=7&timezone=Asia%2FManila`;

  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(3500),
      cache: 'no-store',
    });

    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }

    const json = await res.json();
    const times: string[] = json?.hourly?.time || [];
    const heights: (number | null)[] = json?.hourly?.sea_level_height_msl || [];
    const waves: (number | null)[] = json?.hourly?.wave_height || [];

    const byDate: Record<string, { heights: number[]; waves: number[] }> = {};
    for (let i = 0; i < times.length; i++) {
      const dateStr = times[i].split('T')[0];
      if (!byDate[dateStr]) byDate[dateStr] = { heights: [], waves: [] };
      if (typeof heights[i] === 'number') byDate[dateStr].heights.push(heights[i] as number);
      if (typeof waves[i] === 'number') byDate[dateStr].waves.push(waves[i] as number);
    }

    const days: LiveDailyMarineDay[] = Object.keys(byDate)
      .sort()
      .slice(0, 7)
      .map((dateStr) => {
        const hArr = byDate[dateStr].heights;
        const wArr = byDate[dateStr].waves;

        const minH = hArr.length ? Math.min(...hArr) : 0.4;
        const maxH = hArr.length ? Math.max(...hArr) : 1.7;
        const tidalRangeM = parseFloat(Math.max(0.4, maxH - minH).toFixed(2));
        const maxWaveM = wArr.length ? parseFloat(Math.max(...wArr).toFixed(2)) : 0.3;

        const tide = classifyTide(tidalRangeM);
        const lunar = computeLunarPhase(dateStr);
        const weather = classifyWaveWeather(maxWaveM);

        return {
          date: dateStr,
          tidalRangeM,
          maxWaveM,
          tideType: tide.tideType,
          tideIndex: tide.tideIndex,
          lunarPhase: lunar.lunarPhase,
          lunarCoeff: lunar.lunarCoeff,
          illuminationPct: lunar.illuminationPct,
          weatherStatus: weather.weatherStatus,
          weatherCoeff: weather.weatherCoeff,
          source: 'Open-Meteo Marine + Astronomical Lunar',
        };
      });

    if (days.length > 0) {
      marineCache.set(municipality, { fetchedAt: Date.now(), days });
      return days;
    }
    throw new Error('Empty Open-Meteo response');
  } catch {
    // Graceful offline deterministic fallback for next 7 calendar days
    const fallbackDays: LiveDailyMarineDay[] = [];
    const now = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      const lunar = computeLunarPhase(dateStr);
      const isSpring = lunar.lunarCoeff >= 1.15;
      const isNeap = lunar.lunarCoeff <= 0.95;

      fallbackDays.push({
        date: dateStr,
        tidalRangeM: isSpring ? 1.75 : isNeap ? 0.9 : 1.3,
        maxWaveM: 0.35,
        tideType: isSpring ? 'Spring Tide' : isNeap ? 'Neap Tide' : 'Moderate Tide',
        tideIndex: isSpring ? 1.22 : isNeap ? 0.85 : 1.0,
        lunarPhase: lunar.lunarPhase,
        lunarCoeff: lunar.lunarCoeff,
        illuminationPct: lunar.illuminationPct,
        weatherStatus: 'Calm Coastal Waters (Offline Astronomical Fallback)',
        weatherCoeff: 1.05,
        source: 'Astronomical + Local Fallback',
      });
    }
    return fallbackDays;
  }
}
