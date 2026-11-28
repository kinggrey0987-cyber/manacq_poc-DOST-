import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { Municipality } from '@/lib/types';
import { requireAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAuth(['BFAR_ANALYST']);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const batches = await prisma.catchBatch.findMany({
      orderBy: { harvestDate: 'asc' },
    });

    const settings = await prisma.systemSetting.findMany();
    const settingsMap = Object.fromEntries(settings.map((s) => [s.key, s.value]));

    const informalRate = parseFloat(settingsMap['baseline_informal_spoilage_rate'] || '0.32');
    const crabPriceA = parseFloat(settingsMap['blue_crab_farmgate_price_a'] || '550');
    const crabPriceB = parseFloat(settingsMap['blue_crab_farmgate_price_b'] || '380');
    const oysterPriceA = parseFloat(settingsMap['oyster_farmgate_price_a'] || '180');
    const oysterPriceB = parseFloat(settingsMap['oyster_farmgate_price_b'] || '120');

    let totalCrabKg = 0;
    let totalOysterKg = 0;
    let gradeACrabKg = 0;
    let gradeBCrabKg = 0;
    let gradeAOysterKg = 0;
    let gradeBOysterKg = 0;
    let totalVolumeKg = 0;

    const municipalTotals: Record<
      Municipality,
      {
        totalCrabKg: number;
        totalOysterKg: number;
        totalVolumeKg: number;
        gradeAKg: number;
        batchCount: number;
      }
    > = {
      'E.B. Magalona': { totalCrabKg: 0, totalOysterKg: 0, totalVolumeKg: 0, gradeAKg: 0, batchCount: 0 },
      'Silay City': { totalCrabKg: 0, totalOysterKg: 0, totalVolumeKg: 0, gradeAKg: 0, batchCount: 0 },
      'Victorias City': { totalCrabKg: 0, totalOysterKg: 0, totalVolumeKg: 0, gradeAKg: 0, batchCount: 0 },
      'Cadiz City': { totalCrabKg: 0, totalOysterKg: 0, totalVolumeKg: 0, gradeAKg: 0, batchCount: 0 },
    };

    const dailyVolumes: Record<string, { totalKg: number; crabKg: number; oysterKg: number }> = {};

    batches.forEach((b) => {
      const w = b.weightKg;
      totalVolumeKg += w;

      const muni = b.dockMunicipality as Municipality;
      if (municipalTotals[muni]) {
        municipalTotals[muni].totalVolumeKg += w;
        municipalTotals[muni].batchCount += 1;
        if (b.grade === 'GRADE_A') {
          municipalTotals[muni].gradeAKg += w;
        }
      }

      if (b.species === 'BLUE_SWIMMING_CRAB') {
        totalCrabKg += w;
        if (municipalTotals[muni]) municipalTotals[muni].totalCrabKg += w;
        if (b.grade === 'GRADE_A') gradeACrabKg += w;
        else gradeBCrabKg += w;
      } else {
        totalOysterKg += w;
        if (municipalTotals[muni]) municipalTotals[muni].totalOysterKg += w;
        if (b.grade === 'GRADE_A') gradeAOysterKg += w;
        else gradeBOysterKg += w;
      }

      if (!dailyVolumes[b.harvestDate]) {
        dailyVolumes[b.harvestDate] = { totalKg: 0, crabKg: 0, oysterKg: 0 };
      }
      dailyVolumes[b.harvestDate].totalKg += w;
      if (b.species === 'BLUE_SWIMMING_CRAB') dailyVolumes[b.harvestDate].crabKg += w;
      else dailyVolumes[b.harvestDate].oysterKg += w;
    });

    // Effective AquaTrace spoilage rate based on cold chain compliance:
    // Temperature <= 3°C: 4.5% spoilage
    // Temperature 3°C - 5°C: 8.0% spoilage
    // Temperature > 5°C: 18.0% spoilage
    let weightedSpoilageLostKg = 0;
    batches.forEach((b) => {
      const temp = b.temperatureC ?? 2.4;
      let batchLossRate = 0.045;
      if (temp > 5.0) batchLossRate = 0.18;
      else if (temp > 3.0) batchLossRate = 0.08;
      weightedSpoilageLostKg += b.weightKg * batchLossRate;
    });

    const effectiveAquaTraceRate = totalVolumeKg > 0 ? weightedSpoilageLostKg / totalVolumeKg : 0.06;
    const informalLostKg = totalVolumeKg * informalRate;
    const aquaTraceLostKg = weightedSpoilageLostKg;
    const volumeSavedKg = Math.max(0, informalLostKg - aquaTraceLostKg);

    const avgCrabPrice = totalCrabKg > 0 ? (gradeACrabKg * crabPriceA + gradeBCrabKg * crabPriceB) / totalCrabKg : crabPriceA;
    const avgOysterPrice = totalOysterKg > 0 ? (gradeAOysterKg * oysterPriceA + gradeBOysterKg * oysterPriceB) / totalOysterKg : oysterPriceA;

    const weightedAvgPrice =
      totalVolumeKg > 0
        ? (totalCrabKg * avgCrabPrice + totalOysterKg * avgOysterPrice) / totalVolumeKg
        : 450;

    const economicSavingsPhp = volumeSavedKg * weightedAvgPrice;
    const informalLostValuePhp = informalLostKg * weightedAvgPrice;
    const aquaTraceLostValuePhp = aquaTraceLostKg * weightedAvgPrice;

    const totalGradeAKg = gradeACrabKg + gradeAOysterKg;
    const gradeAComplianceRate = totalVolumeKg > 0 ? (totalGradeAKg / totalVolumeKg) * 100 : 0;

    const municipalDistribution = Object.entries(municipalTotals).map(([muni, data]) => {
      const share = totalVolumeKg > 0 ? (data.totalVolumeKg / totalVolumeKg) * 100 : 0;
      const gradeAPct = data.totalVolumeKg > 0 ? (data.gradeAKg / data.totalVolumeKg) * 100 : 0;
      const muniEstValue = data.totalCrabKg * avgCrabPrice + data.totalOysterKg * avgOysterPrice;
      const muniSavingsPhp = (data.totalVolumeKg * (informalRate - effectiveAquaTraceRate)) * weightedAvgPrice;

      return {
        municipality: muni as Municipality,
        totalVolumeKg: parseFloat(data.totalVolumeKg.toFixed(1)),
        totalCrabKg: parseFloat(data.totalCrabKg.toFixed(1)),
        totalOysterKg: parseFloat(data.totalOysterKg.toFixed(1)),
        volumeSharePct: parseFloat(share.toFixed(1)),
        gradeAPct: parseFloat(gradeAPct.toFixed(1)),
        batchCount: data.batchCount,
        estimatedValuePhp: Math.round(muniEstValue),
        economicSavingsPhp: Math.round(muniSavingsPhp),
      };
    });

    const sortedDates = Object.keys(dailyVolumes).sort().slice(-14);
    const spoilageTrendSeries = sortedDates.map((d) => {
      const dayVol = dailyVolumes[d]?.totalKg || 0;
      const informalLoss = parseFloat((dayVol * informalRate).toFixed(1));
      const aquaTraceLoss = parseFloat((dayVol * effectiveAquaTraceRate).toFixed(1));
      const savedKg = parseFloat((informalLoss - aquaTraceLoss).toFixed(1));

      return {
        date: d.slice(5),
        fullDate: d,
        totalHarvestKg: parseFloat(dayVol.toFixed(1)),
        informalSpoilageKg: informalLoss,
        aquaTraceSpoilageKg: aquaTraceLoss,
        savedKg,
        savedPhp: Math.round(savedKg * weightedAvgPrice),
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        totalBatches: batches.length,
        totalVolumeKg: parseFloat(totalVolumeKg.toFixed(1)),
        totalCrabKg: parseFloat(totalCrabKg.toFixed(1)),
        totalOysterKg: parseFloat(totalOysterKg.toFixed(1)),
        gradeAComplianceRate: parseFloat(gradeAComplianceRate.toFixed(1)),
        informalRatePct: parseFloat((informalRate * 100).toFixed(1)),
        aquaTraceRatePct: parseFloat((effectiveAquaTraceRate * 100).toFixed(1)),
        volumeSavedKg: parseFloat(volumeSavedKg.toFixed(1)),
        economicSavingsPhp: Math.round(economicSavingsPhp),
        informalLostValuePhp: Math.round(informalLostValuePhp),
        aquaTraceLostValuePhp: Math.round(aquaTraceLostValuePhp),
        municipalDistribution,
        spoilageTrendSeries,
      },
    });
  } catch (error: any) {
    console.error('Error in /api/analytics/spoilage:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
