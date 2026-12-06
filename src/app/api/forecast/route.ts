import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { Species, Municipality } from '@/lib/types';
import { FORECAST_COMMODITIES, getCommodity } from '@/lib/commodities';
import { computeHarvestForecast } from '@/lib/forecastingEngine';
import { computeLunarPhase, fetchLiveMarineForecast, LiveDailyMarineDay } from '@/lib/marineTelemetry';
import { requireAuth } from '@/lib/auth';
import { isSpecies } from '@/lib/validation';

export const dynamic = 'force-dynamic';

const MUNICIPALITIES: Municipality[] = [
  'E.B. Magalona',
  'Silay City',
  'Victorias City',
  'Cadiz City',
];

export async function GET(request: Request) {
  const auth = await requireAuth(['COOPERATIVE_OFFICER', 'MSME_OPERATOR', 'BFAR_ANALYST']);
  if (auth.errorResponse) return auth.errorResponse;
  const { user } = auth;

  try {
    const { searchParams } = new URL(request.url);
    const speciesParam = searchParams.get('species') || 'BLUE_SWIMMING_CRAB';
    if (speciesParam !== 'ALL' && !isSpecies(speciesParam)) {
      return NextResponse.json({ success: false, error: 'Unsupported species.' }, { status: 400 });
    }
    if (speciesParam !== 'ALL' && !getCommodity(speciesParam).forecastReady) {
      return NextResponse.json(
        { success: false, error: 'Forecast profile is not configured for this product.' },
        { status: 422 }
      );
    }
    const selectedSpecies = speciesParam as Species | 'ALL';
    const requestedMunicipality = searchParams.get('municipality');

    // Enforce Option A & facility isolation:
    // - COOPERATIVE_OFFICER: locked strictly to own municipality (403 on other municipalities)
    // - MSME_OPERATOR: scoped to assigned plant's municipality by default (403 on other municipalities)
    // - BFAR_ANALYST: corridor-wide access
    let selectedMunicipality = requestedMunicipality || 'ALL';
    if (user.role === 'COOPERATIVE_OFFICER' || user.role === 'MSME_OPERATOR') {
      if (
        requestedMunicipality &&
        requestedMunicipality !== 'ALL' &&
        requestedMunicipality !== user.municipality
      ) {
        return NextResponse.json(
          {
            success: false,
            error: `Access denied. Your account is scoped exclusively to ${user.municipality}.`,
          },
          { status: 403 }
        );
      }
      selectedMunicipality = user.municipality || 'E.B. Magalona';
    }

    // 1. Check settings
    const settings = await prisma.systemSetting.findMany();
    const settingsMap = Object.fromEntries(settings.map((s) => [s.key, s.value]));

    const preset = settingsMap['simulation_preset'] || 'NORMAL_AMIHAN';
    const isGaleWarningOverride =
      settingsMap['gale_warning_override'] === 'true' || preset === 'PAGASA_GALE_WARNING';

    // 2. Fetch environmental conditions (past + 7-day forward schedules)
    const envConditions = await prisma.environmentalCondition.findMany({
      orderBy: { date: 'asc' },
    });

    // 3. Fetch catch batches
    const allCatches = await prisma.catchBatch.findMany({
      orderBy: { harvestDate: 'asc' },
    });

    // Group catches by date, municipality, and species
    const dailyMap: Record<string, Record<string, Record<string, number>>> = {};
    const datesSet = new Set<string>();

    allCatches.forEach((batch) => {
      const d = batch.harvestDate;
      datesSet.add(d);
      if (!dailyMap[d]) dailyMap[d] = {};
      if (!dailyMap[d][batch.dockMunicipality]) dailyMap[d][batch.dockMunicipality] = {};
      if (!dailyMap[d][batch.dockMunicipality][batch.species]) {
        dailyMap[d][batch.dockMunicipality][batch.species] = 0;
      }
      dailyMap[d][batch.dockMunicipality][batch.species] += batch.weightKg;
    });

    const sortedDates = Array.from(datesSet).sort();
    const todayStr = new Date().toISOString().split('T')[0];
    const latestDate = sortedDates[sortedDates.length - 1] || todayStr;
    const latestDateObj = new Date(`${latestDate}T00:00:00Z`);
    const last7Dates = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(latestDateObj);
      date.setUTCDate(date.getUTCDate() - (6 - index));
      return date.toISOString().split('T')[0];
    });

    // Collect forward 7 days from seeded EnvironmentalCondition schedules,
    // and dynamically synthesize any missing future days so forwardSeries never goes empty.
    const envDatesSet = new Set<string>(envConditions.map((e) => e.date));
    const forwardDates = Array.from(envDatesSet)
      .filter((d) => d > latestDate)
      .sort()
      .slice(0, 7);

    if (forwardDates.length < 7) {
      const anchor = new Date(`${latestDate}T00:00:00Z`);
      for (let step = 1; step <= 14 && forwardDates.length < 7; step++) {
        const nextD = new Date(anchor);
        nextD.setUTCDate(nextD.getUTCDate() + step);
        const nextStr = nextD.toISOString().split('T')[0];
        if (!forwardDates.includes(nextStr)) {
          forwardDates.push(nextStr);
        }
      }
      forwardDates.sort();
    }

    const municipalForecasts: any[] = [];
    let totalProjectedYieldKg = 0;
    let totalRequiredIceSlurryKg = 0;
    let totalColdBoxesNeeded = 0;

    const munisToProcess =
      selectedMunicipality === 'ALL'
        ? MUNICIPALITIES
        : [selectedMunicipality as Municipality];

    const speciesList: Species[] =
      selectedSpecies === 'ALL'
        ? FORECAST_COMMODITIES.map((commodity) => commodity.code)
        : [selectedSpecies as Species];

    // If LIVE_MARINE_API is active, fetch free 7-day Open-Meteo Marine + Astronomical Lunar telemetry
    const liveMarineMap: Partial<Record<Municipality, LiveDailyMarineDay[]>> = {};
    if (preset === 'LIVE_MARINE_API') {
      const results = await Promise.all(
        munisToProcess.map(async (muni) => ({
          muni,
          days: await fetchLiveMarineForecast(muni),
        }))
      );
      for (const r of results) {
        liveMarineMap[r.muni] = r.days;
      }
    }

    const resolveEnvForDate = (muni: Municipality, dateStr: string, applyTodayPreset: boolean) => {
      if (preset === 'LIVE_MARINE_API' && applyTodayPreset && liveMarineMap[muni]?.[0]) {
        const liveToday = liveMarineMap[muni]![0];
        return {
          tideIndex: liveToday.tideIndex,
          tideType: liveToday.tideType,
          lunarCoeff: liveToday.lunarCoeff,
          lunarPhase: liveToday.lunarPhase,
          weatherCoeff: isGaleWarningOverride ? 0.0 : liveToday.weatherCoeff,
          weatherStatus: isGaleWarningOverride
            ? 'PAGASA Gale Warning Active'
            : liveToday.weatherStatus,
        };
      }

      const astroLunar = computeLunarPhase(dateStr);
      const env = envConditions.find((e) => e.municipality === muni && e.date === dateStr) || {
        tideIndex: astroLunar.lunarCoeff >= 1.15 ? 1.22 : astroLunar.lunarCoeff <= 0.95 ? 0.85 : 1.0,
        tideType:
          astroLunar.lunarCoeff >= 1.15
            ? 'Spring Tide'
            : astroLunar.lunarCoeff <= 0.95
            ? 'Neap Tide'
            : 'Moderate Tide',
        lunarCoeff: astroLunar.lunarCoeff,
        lunarPhase: astroLunar.lunarPhase,
        weatherCoeff: 1.05,
        weatherStatus: 'Calm/Fair',
      };

      let tideIndex = env.tideIndex;
      let tideType = env.tideType;
      let lunarCoeff = env.lunarCoeff;
      let lunarPhase = env.lunarPhase;
      let weatherCoeff = env.weatherCoeff;
      let weatherStatus = env.weatherStatus;

      if (applyTodayPreset) {
        if (preset === 'SPRING_TIDE_FULL_MOON') {
          tideIndex = 1.22;
          tideType = 'Spring Tide';
          lunarCoeff = 1.18;
          lunarPhase = 'Full Moon Peak';
          weatherCoeff = 1.05;
          weatherStatus = 'Calm / Spring Tide Waters';
        } else if (preset === 'NORMAL_AMIHAN') {
          tideIndex = 1.0;
          tideType = 'Moderate Tide';
          lunarCoeff = 0.95;
          lunarPhase = 'Quarter Moon';
          weatherCoeff = 1.05;
          weatherStatus = 'Normal Amihan (Calm/Fair)';
        }
      }

      if (isGaleWarningOverride && applyTodayPreset) {
        weatherCoeff = 0.0;
        weatherStatus = 'PAGASA Gale Warning Active';
      }

      return { tideIndex, tideType, lunarCoeff, lunarPhase, weatherCoeff, weatherStatus };
    };

    for (const muni of munisToProcess) {
      for (const sp of speciesList) {
        const dailyCatches7Days = last7Dates.map((d) => dailyMap[d]?.[muni]?.[sp] || 0);
        const env = resolveEnvForDate(muni, latestDate, true);

        const forecast = computeHarvestForecast({
          date: latestDate,
          municipality: muni,
          species: sp,
          historical7DayDailyCatches: dailyCatches7Days,
          tideIndex: env.tideIndex,
          tideType: env.tideType,
          lunarCoeff: env.lunarCoeff,
          lunarPhase: env.lunarPhase,
          weatherCoeff: env.weatherCoeff,
          weatherStatus: env.weatherStatus,
          isGaleWarningOverride,
        });

        const actualToday = dailyMap[latestDate]?.[muni]?.[sp] || 0;
        forecast.actualYieldKg = parseFloat(actualToday.toFixed(1));

        municipalForecasts.push(forecast);
        totalProjectedYieldKg += forecast.predictedYieldKg;
        totalRequiredIceSlurryKg += forecast.requiredIceSlurryKg;
        totalColdBoxesNeeded += forecast.coldBoxes50LNeeded;
      }
    }

    // 7-Day Historical Backtest Series (Actual vs. Predicted)
    const chartSeries = last7Dates.map((d) => {
      let actualTotal = 0;
      let predictedTotal = 0;
      let iceTotal = 0;

      for (const muni of munisToProcess) {
        for (const sp of speciesList) {
          const actual = dailyMap[d]?.[muni]?.[sp] || 0;
          actualTotal += actual;

          const historySlice = Array.from({ length: 7 }, (_, offset) => {
            const date = new Date(`${d}T00:00:00Z`);
            date.setUTCDate(date.getUTCDate() - (6 - offset));
            const histDate = date.toISOString().split('T')[0];
            return dailyMap[histDate]?.[muni]?.[sp] || 0;
          });

          const env = resolveEnvForDate(muni, d, d === latestDate);
          const isDayGale = isGaleWarningOverride && d === latestDate;

          const f = computeHarvestForecast({
            date: d,
            municipality: muni,
            species: sp,
            historical7DayDailyCatches: historySlice,
            tideIndex: env.tideIndex,
            tideType: env.tideType,
            lunarCoeff: env.lunarCoeff,
            lunarPhase: env.lunarPhase,
            weatherCoeff: isDayGale ? 0.0 : env.weatherCoeff,
            weatherStatus: isDayGale ? 'PAGASA Gale Warning' : env.weatherStatus,
            isGaleWarningOverride: isDayGale,
          });

          predictedTotal += f.predictedYieldKg;
          iceTotal += f.requiredIceSlurryKg;
        }
      }

      return {
        date: d.slice(5),
        fullDate: d,
        actualKg: parseFloat(actualTotal.toFixed(1)),
        predictedKg: parseFloat(predictedTotal.toFixed(1)),
        iceSlurryKg: parseFloat(iceTotal.toFixed(1)),
        isGale: isGaleWarningOverride && d === latestDate,
      };
    });

    // 7-Day Forward Outlook Series (uses Live Open-Meteo + Lunar when LIVE_MARINE_API is active, otherwise seeded EnvironmentalCondition schedule)
    const rollingHistory: Record<string, Record<string, number[]>> = {};
    for (const muni of munisToProcess) {
      rollingHistory[muni] = {};
      for (const sp of speciesList) {
        rollingHistory[muni][sp] = last7Dates.map((d) => dailyMap[d]?.[muni]?.[sp] || 0);
      }
    }

    const activeForwardDates =
      preset === 'LIVE_MARINE_API' && liveMarineMap[munisToProcess[0]]?.length
        ? liveMarineMap[munisToProcess[0]]!.map((d) => d.date)
        : forwardDates;

    const forwardSeries = activeForwardDates.map((d, dayIdx) => {
      let predictedTotal = 0;
      let iceTotal = 0;
      let boxesTotal = 0;
      let dayTide = 'Moderate Tide';
      let dayLunar = 'Quarter Moon';

      for (const muni of munisToProcess) {
        for (const sp of speciesList) {
          const history = rollingHistory[muni][sp];
          const liveDay = preset === 'LIVE_MARINE_API' ? liveMarineMap[muni]?.[dayIdx] : undefined;
          const env = liveDay
            ? {
                tideIndex: liveDay.tideIndex,
                tideType: liveDay.tideType,
                lunarCoeff: liveDay.lunarCoeff,
                lunarPhase: liveDay.lunarPhase,
                weatherCoeff: liveDay.weatherCoeff,
                weatherStatus: liveDay.weatherStatus,
              }
            : resolveEnvForDate(muni, d, false);
          dayTide = `${env.tideType} (${env.tideIndex}x)`;
          dayLunar = `${env.lunarPhase} (${env.lunarCoeff}x)`;

          const f = computeHarvestForecast({
            date: d,
            municipality: muni,
            species: sp,
            historical7DayDailyCatches: history,
            tideIndex: env.tideIndex,
            tideType: env.tideType,
            lunarCoeff: env.lunarCoeff,
            lunarPhase: env.lunarPhase,
            weatherCoeff: isGaleWarningOverride ? 0.0 : env.weatherCoeff,
            weatherStatus: isGaleWarningOverride ? 'PAGASA Gale Warning' : env.weatherStatus,
            isGaleWarningOverride,
          });

          predictedTotal += f.predictedYieldKg;
          iceTotal += f.requiredIceSlurryKg;
          boxesTotal += f.coldBoxes50LNeeded;

          // Slide forward window using baseline WMA if storm-halted, or predicted yield
          rollingHistory[muni][sp] = [
            ...history.slice(1),
            isGaleWarningOverride ? f.wmaCatch : f.predictedYieldKg,
          ];
        }
      }

      return {
        date: d.slice(5),
        fullDate: d,
        predictedKg: parseFloat(predictedTotal.toFixed(1)),
        iceSlurryKg: parseFloat(iceTotal.toFixed(1)),
        coldBoxes: boxesTotal,
        tideLabel: dayTide,
        lunarLabel: dayLunar,
        isGale: isGaleWarningOverride,
      };
    });

    const iceMultiplierLabel =
      selectedSpecies === 'ALL'
        ? 'Product-specific settings'
        : `${getCommodity(selectedSpecies).iceMultiplier.toFixed(1)}x`;

    const firstLive =
      preset === 'LIVE_MARINE_API' ? liveMarineMap[munisToProcess[0]]?.[0] : undefined;

    return NextResponse.json({
      success: true,
      data: {
        simulationPreset: preset,
        isGaleWarningOverride,
        latestDate,
        iceMultiplierLabel,
        liveTelemetry: firstLive
          ? {
              source: firstLive.source,
              tidalRangeM: firstLive.tidalRangeM,
              maxWaveM: firstLive.maxWaveM,
              illuminationPct: firstLive.illuminationPct,
              tideType: firstLive.tideType,
              lunarPhase: firstLive.lunarPhase,
            }
          : null,
        summary: {
          totalProjectedYieldKg: parseFloat(totalProjectedYieldKg.toFixed(1)),
          totalRequiredIceSlurryKg: parseFloat(totalRequiredIceSlurryKg.toFixed(1)),
          totalColdBoxesNeeded,
          dispatchLeadTimeAlert: totalProjectedYieldKg >= 150,
        },
        forecasts: municipalForecasts,
        chartSeries,
        forwardSeries,
      },
    });
  } catch (error: any) {
    console.error('Error in /api/forecast:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
