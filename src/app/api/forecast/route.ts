import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { Species, Municipality } from '@/lib/types';
import { computeHarvestForecast } from '@/lib/forecastingEngine';

export const dynamic = 'force-dynamic';

const MUNICIPALITIES: Municipality[] = [
  'E.B. Magalona',
  'Silay City',
  'Victorias City',
  'Cadiz City',
];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const selectedSpecies = (searchParams.get('species') as Species) || 'BLUE_SWIMMING_CRAB';
    const selectedMunicipality = searchParams.get('municipality') || 'ALL';

    // 1. Check settings
    const settings = await prisma.systemSetting.findMany();
    const settingsMap = Object.fromEntries(settings.map((s) => [s.key, s.value]));

    const preset = settingsMap['simulation_preset'] || 'NORMAL_AMIHAN';
    const isGaleWarningOverride = settingsMap['gale_warning_override'] === 'true' || preset === 'PAGASA_GALE_WARNING';

    // 2. Fetch environmental conditions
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
    const last7Dates = sortedDates.slice(-7);
    const latestDate = sortedDates[sortedDates.length - 1] || '2026-11-19';

    const municipalForecasts: any[] = [];
    let totalProjectedYieldKg = 0;
    let totalRequiredIceSlurryKg = 0;
    let totalColdBoxesNeeded = 0;

    const munisToProcess =
      selectedMunicipality === 'ALL'
        ? MUNICIPALITIES
        : [selectedMunicipality as Municipality];

    const speciesList: Species[] =
      selectedSpecies === ('ALL' as any)
        ? ['BLUE_SWIMMING_CRAB', 'OYSTER']
        : [selectedSpecies];

    for (const muni of munisToProcess) {
      for (const sp of speciesList) {
        // Collect 7 daily catches
        const dailyCatches7Days = last7Dates.map((d) => {
          return dailyMap[d]?.[muni]?.[sp] || 0;
        });

        // Find environmental condition for this municipality on latest date
        let env = envConditions.find(
          (e) => e.municipality === muni && e.date === latestDate
        ) || {
          tideIndex: 1.0,
          tideType: 'Moderate Tide',
          lunarCoeff: 1.18,
          lunarPhase: 'Full Moon',
          weatherCoeff: 1.05,
          weatherStatus: 'Calm/Fair',
        };

        // Apply interactive preset adjustments
        let effectiveTideIndex = env.tideIndex;
        let effectiveTideType = env.tideType;
        let effectiveLunarCoeff = env.lunarCoeff;
        let effectiveLunarPhase = env.lunarPhase;
        let effectiveWeatherCoeff = env.weatherCoeff;
        let effectiveWeatherStatus = env.weatherStatus;

        if (preset === 'SPRING_TIDE_FULL_MOON') {
          effectiveTideIndex = 1.22;
          effectiveTideType = 'Spring Tide';
          effectiveLunarCoeff = 1.18;
          effectiveLunarPhase = 'Full Moon Peak';
          effectiveWeatherCoeff = 1.05;
          effectiveWeatherStatus = 'Calm / Spring Tide Waters';
        } else if (isGaleWarningOverride) {
          effectiveWeatherCoeff = 0.00;
          effectiveWeatherStatus = 'PAGASA Gale Warning Active';
        }

        const forecast = computeHarvestForecast({
          date: latestDate,
          municipality: muni,
          species: sp,
          historical7DayDailyCatches: dailyCatches7Days,
          tideIndex: effectiveTideIndex,
          tideType: effectiveTideType,
          lunarCoeff: effectiveLunarCoeff,
          lunarPhase: effectiveLunarPhase,
          weatherCoeff: effectiveWeatherCoeff,
          weatherStatus: effectiveWeatherStatus,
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

    // Generate 7-Day Composed / Area Chart Series
    const chartSeries = last7Dates.map((d) => {
      let actualTotal = 0;
      let predictedTotal = 0;

      for (const muni of munisToProcess) {
        for (const sp of speciesList) {
          const actual = dailyMap[d]?.[muni]?.[sp] || 0;
          actualTotal += actual;

          const historySlice = sortedDates
            .slice(Math.max(0, sortedDates.indexOf(d) - 6), sortedDates.indexOf(d) + 1)
            .map((histDate) => dailyMap[histDate]?.[muni]?.[sp] || 0);

          let env = envConditions.find(
            (e) => e.municipality === muni && e.date === d
          ) || {
            tideIndex: 1.0,
            tideType: 'Moderate Tide',
            lunarCoeff: 1.0,
            lunarPhase: 'Quarter Moon',
            weatherCoeff: 1.0,
            weatherStatus: 'Fair',
          };

          const isDayGale = isGaleWarningOverride && d === latestDate;

          const f = computeHarvestForecast({
            date: d,
            municipality: muni,
            species: sp,
            historical7DayDailyCatches: historySlice,
            tideIndex: (preset === 'SPRING_TIDE_FULL_MOON' && d === latestDate) ? 1.22 : env.tideIndex,
            tideType: (preset === 'SPRING_TIDE_FULL_MOON' && d === latestDate) ? 'Spring Tide' : env.tideType,
            lunarCoeff: (preset === 'SPRING_TIDE_FULL_MOON' && d === latestDate) ? 1.18 : env.lunarCoeff,
            lunarPhase: (preset === 'SPRING_TIDE_FULL_MOON' && d === latestDate) ? 'Full Moon' : env.lunarPhase,
            weatherCoeff: isDayGale ? 0.00 : env.weatherCoeff,
            weatherStatus: isDayGale ? 'PAGASA Gale Warning' : env.weatherStatus,
            isGaleWarningOverride: isDayGale,
          });

          predictedTotal += f.predictedYieldKg;
        }
      }

      return {
        date: d.slice(5), // MM-DD
        fullDate: d,
        actualKg: parseFloat(actualTotal.toFixed(1)),
        predictedKg: parseFloat(predictedTotal.toFixed(1)),
        iceSlurryKg: parseFloat((predictedTotal * 1.35).toFixed(1)),
        isGale: isGaleWarningOverride && d === latestDate,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        simulationPreset: preset,
        isGaleWarningOverride,
        latestDate,
        summary: {
          totalProjectedYieldKg: parseFloat(totalProjectedYieldKg.toFixed(1)),
          totalRequiredIceSlurryKg: parseFloat(totalRequiredIceSlurryKg.toFixed(1)),
          totalColdBoxesNeeded,
          dispatchLeadTimeAlert: totalProjectedYieldKg >= 150,
        },
        forecasts: municipalForecasts,
        chartSeries,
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
