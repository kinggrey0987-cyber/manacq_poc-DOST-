const SYNTHETIC_MARKER = '[SYNTHETIC SAMPLE]';
const LEGACY_MARKER = '[POC DEMO]';
const SYNTHETIC_REASON = `${SYNTHETIC_MARKER} Receipt assessment generated for presentation; not measured facility data.`;

function dateInManila(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function isSeedReceiptLog(log) {
  const hasSyntheticMarker =
    log.spoilageReason?.startsWith(SYNTHETIC_MARKER) ||
    log.spoilageReason?.startsWith(LEGACY_MARKER);
  return (
    (log.actor.endsWith(' QA Manager') &&
      (log.remarks === 'Intake accepted with zero temperature breach.' ||
        hasSyntheticMarker)) ||
    (log.actor.endsWith(' Quality Officer') &&
      (log.remarks === 'Batch status transitioned to RECEIVED.' ||
        hasSyntheticMarker))
  );
}

function sampleSpoiledKg(batchCode, weightKg) {
  const hash = Array.from(batchCode).reduce(
    (sum, character) => (sum + character.charCodeAt(0)) % 5,
    0
  );
  const illustrativeRatePct = 1.5 + hash * 0.5;
  return Number(((weightKg * illustrativeRatePct) / 100).toFixed(1));
}

async function seedDemoReceiptAssessments(prisma, { apply = true } = {}) {
  const today = dateInManila(new Date());
  const cutoffDate = new Date(`${today}T00:00:00Z`);
  cutoffDate.setUTCDate(cutoffDate.getUTCDate() - 13);
  const cutoff = cutoffDate.toISOString().slice(0, 10);

  const batches = await prisma.catchBatch.findMany({
    where: {
      status: 'RECEIVED',
      harvestDate: { gte: cutoff, lte: today },
    },
    orderBy: [{ harvestDate: 'asc' }, { dockMunicipality: 'asc' }, { batchCode: 'asc' }],
    include: {
      traceLogs: {
        where: { stage: 'RECEIVED' },
        orderBy: { timestamp: 'asc' },
      },
    },
  });
  const legacyLogs = await prisma.traceabilityLog.findMany({
    where: { spoilageReason: { startsWith: LEGACY_MARKER } },
    select: { id: true, spoilageReason: true, remarks: true },
  });

  const assessedGroups = new Set();
  const updates = [];
  for (const batch of batches) {
    const receiptLog = batch.traceLogs.find(isSeedReceiptLog);
    if (!receiptLog) continue;

    const group = `${batch.harvestDate}|${batch.dockMunicipality}`;
    if (assessedGroups.has(group)) continue;
    assessedGroups.add(group);

    if (receiptLog.spoiledKg !== null || receiptLog.spoilageReason !== null) continue;
    updates.push({
      id: receiptLog.id,
      batchCode: batch.batchCode,
      weightKg: batch.weightKg,
      remarks: receiptLog.remarks,
    });
  }

  if (apply) {
    for (const update of updates) {
      await prisma.traceabilityLog.update({
        where: { id: update.id },
        data: {
          spoiledKg: sampleSpoiledKg(update.batchCode, update.weightKg),
          spoilageReason: SYNTHETIC_REASON,
          remarks: `${update.remarks} ${SYNTHETIC_REASON}`,
        },
      });
    }
    for (const log of legacyLogs) {
      await prisma.traceabilityLog.update({
        where: { id: log.id },
        data: {
          spoilageReason: log.spoilageReason.replace(LEGACY_MARKER, SYNTHETIC_MARKER),
          remarks: log.remarks.replace(LEGACY_MARKER, SYNTHETIC_MARKER),
        },
      });
    }
    console.log(`Added ${updates.length} synthetic receipt assessments and relabeled ${legacyLogs.length} existing markers.`);
  } else {
    console.log(`Dry run: would add ${updates.length} synthetic receipt assessments and relabel ${legacyLogs.length} existing markers.`);
  }

  if (updates.length === 0 && legacyLogs.length === 0) {
    console.log('No unassessed seeded receipt logs matched; no database rows were changed.');
  }
  return { added: updates.length, relabeled: legacyLogs.length };
}

module.exports = { seedDemoReceiptAssessments };

if (require.main === module) {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();

  seedDemoReceiptAssessments(prisma, { apply: process.argv.includes('--apply') })
    .catch((error) => {
      console.error('Unable to seed demo receipt assessments:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
