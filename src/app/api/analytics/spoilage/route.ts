import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { Municipality } from '@/lib/types';
import { COMMODITY_LIST } from '@/lib/commodities';
import { requireAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAuth(['BFAR_ANALYST']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const batches = await prisma.catchBatch.findMany({
      orderBy: { harvestDate: 'asc' },
      include: {
        traceLogs: {
          where: { stage: 'RECEIVED' },
          orderBy: { timestamp: 'desc' },
        },
      },
    });

    let totalCrabKg = 0;
    let totalOysterKg = 0;
    let gradeAKg = 0;
    let totalVolumeKg = 0;
    let receivedBatchCount = 0;
    let measuredBatchCount = 0;
    let syntheticAssessmentCount = 0;
    let assessedVolumeKg = 0;
    let observedSpoiledKg = 0;

    const emptyCommodityVolumes = () =>
      COMMODITY_LIST.map((commodity) => ({
        code: commodity.code,
        name: commodity.name,
        localName: commodity.localName,
        totalKg: 0,
      }));
    const emptyMunicipalTotal = () => ({
      totalCrabKg: 0,
      totalOysterKg: 0,
      totalVolumeKg: 0,
      gradeAKg: 0,
      batchCount: 0,
      measuredBatchCount: 0,
      assessedVolumeKg: 0,
      observedSpoiledKg: 0,
      commodityVolumes: emptyCommodityVolumes(),
    });
    const municipalTotals: Record<Municipality, ReturnType<typeof emptyMunicipalTotal>> = {
      'E.B. Magalona': emptyMunicipalTotal(),
      'Silay City': emptyMunicipalTotal(),
      'Victorias City': emptyMunicipalTotal(),
      'Cadiz City': emptyMunicipalTotal(),
    };

    const dailyAssessments: Record<
      string,
      { assessedVolumeKg: number; observedSpoiledKg: number; assessedBatchCount: number }
    > = {};

    batches.forEach((batch) => {
      const weightKg = batch.weightKg;
      totalVolumeKg += weightKg;
      if (batch.status === 'RECEIVED') receivedBatchCount += 1;

      const municipality = batch.dockMunicipality as Municipality;
      const municipalityTotal = municipalTotals[municipality];
      if (municipalityTotal) {
        municipalityTotal.totalVolumeKg += weightKg;
        municipalityTotal.batchCount += 1;
        if (batch.grade === 'GRADE_A') municipalityTotal.gradeAKg += weightKg;
        const commodityVolume = municipalityTotal.commodityVolumes.find(
          (commodity) => commodity.code === batch.species
        );
        if (commodityVolume) commodityVolume.totalKg += weightKg;
      }

      if (batch.grade === 'GRADE_A') gradeAKg += weightKg;

      if (batch.species === 'BLUE_SWIMMING_CRAB') {
        totalCrabKg += weightKg;
        if (municipalityTotal) municipalityTotal.totalCrabKg += weightKg;
      } else if (batch.species === 'OYSTER') {
        totalOysterKg += weightKg;
        if (municipalityTotal) municipalityTotal.totalOysterKg += weightKg;
      }

      const receiptAssessment = batch.traceLogs.find(
        (log) =>
          log.spoiledKg !== null &&
          Number.isFinite(log.spoiledKg) &&
          log.spoiledKg >= 0 &&
          log.spoiledKg <= weightKg
      );
      if (
        batch.status !== 'RECEIVED' ||
        !receiptAssessment ||
        receiptAssessment.spoiledKg === null
      ) {
        return;
      }

      const spoiledKg = receiptAssessment.spoiledKg;
      if (receiptAssessment.spoilageReason?.startsWith('[SYNTHETIC SAMPLE]')) {
        syntheticAssessmentCount += 1;
      }
      const assessmentDate = receiptAssessment.timestamp.toLocaleDateString('en-CA', {
        timeZone: 'Asia/Manila',
      });
      measuredBatchCount += 1;
      assessedVolumeKg += weightKg;
      observedSpoiledKg += spoiledKg;
      if (municipalityTotal) {
        municipalityTotal.measuredBatchCount += 1;
        municipalityTotal.assessedVolumeKg += weightKg;
        municipalityTotal.observedSpoiledKg += spoiledKg;
      }

      if (!dailyAssessments[assessmentDate]) {
        dailyAssessments[assessmentDate] = {
          assessedVolumeKg: 0,
          observedSpoiledKg: 0,
          assessedBatchCount: 0,
        };
      }
      dailyAssessments[assessmentDate].assessedVolumeKg += weightKg;
      dailyAssessments[assessmentDate].observedSpoiledKg += spoiledKg;
      dailyAssessments[assessmentDate].assessedBatchCount += 1;
    });

    const gradeAComplianceRate = totalVolumeKg > 0 ? (gradeAKg / totalVolumeKg) * 100 : 0;

    const municipalDistribution = Object.entries(municipalTotals).map(([municipality, data]) => ({
      municipality: municipality as Municipality,
      totalVolumeKg: Number(data.totalVolumeKg.toFixed(1)),
      totalCrabKg: Number(data.totalCrabKg.toFixed(1)),
      totalOysterKg: Number(data.totalOysterKg.toFixed(1)),
      volumeSharePct: Number((totalVolumeKg > 0 ? (data.totalVolumeKg / totalVolumeKg) * 100 : 0).toFixed(1)),
      gradeAPct: Number((data.totalVolumeKg > 0 ? (data.gradeAKg / data.totalVolumeKg) * 100 : 0).toFixed(1)),
      batchCount: data.batchCount,
      commodityVolumes: data.commodityVolumes.map((commodity) => ({
        ...commodity,
        totalKg: Number(commodity.totalKg.toFixed(1)),
      })),
      measuredBatchCount: data.measuredBatchCount,
      assessedVolumeKg: Number(data.assessedVolumeKg.toFixed(1)),
      observedSpoiledKg: Number(data.observedSpoiledKg.toFixed(1)),
      observedSpoilageRatePct:
        data.assessedVolumeKg > 0
          ? Number(((data.observedSpoiledKg / data.assessedVolumeKg) * 100).toFixed(1))
          : null,
    }));

    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
    const cutoffDate = new Date(`${today}T00:00:00Z`);
    cutoffDate.setUTCDate(cutoffDate.getUTCDate() - 13);
    const cutoff = cutoffDate.toISOString().slice(0, 10);
    const spoilageTrendSeries = Object.keys(dailyAssessments)
      .filter((date) => date >= cutoff && date <= today)
      .sort()
      .map((date) => {
        const data = dailyAssessments[date];
        const spoiledKg = Number(data.observedSpoiledKg.toFixed(1));
        const assessedKg = Number(data.assessedVolumeKg.toFixed(1));
        return {
          date: date.slice(5),
          fullDate: date,
          assessedVolumeKg: assessedKg,
          observedSpoiledKg: spoiledKg,
          notReportedSpoiledKg: Number(Math.max(0, assessedKg - spoiledKg).toFixed(1)),
          observedSpoilageRatePct:
            data.assessedVolumeKg > 0
              ? Number(((data.observedSpoiledKg / data.assessedVolumeKg) * 100).toFixed(1))
              : null,
          assessedBatchCount: data.assessedBatchCount,
        };
      });

    return NextResponse.json({
      success: true,
      data: {
        totalBatches: batches.length,
        totalVolumeKg: Number(totalVolumeKg.toFixed(1)),
        totalCrabKg: Number(totalCrabKg.toFixed(1)),
        totalOysterKg: Number(totalOysterKg.toFixed(1)),
        gradeAComplianceRate: Number(gradeAComplianceRate.toFixed(1)),
        receivedBatchCount,
        measuredBatchCount,
        syntheticAssessmentCount,
        assessmentCoveragePct:
          receivedBatchCount > 0 ? Number(((measuredBatchCount / receivedBatchCount) * 100).toFixed(1)) : null,
        assessedVolumeKg: Number(assessedVolumeKg.toFixed(1)),
        observedSpoiledKg: Number(observedSpoiledKg.toFixed(1)),
        notReportedSpoiledKg: Number(Math.max(0, assessedVolumeKg - observedSpoiledKg).toFixed(1)),
        observedSpoilageRatePct:
          assessedVolumeKg > 0
            ? Number(((observedSpoiledKg / assessedVolumeKg) * 100).toFixed(1))
            : null,
        municipalDistribution,
        spoilageTrendSeries,
      },
    });
  } catch (error: any) {
    console.error('Error in /api/analytics/spoilage:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
