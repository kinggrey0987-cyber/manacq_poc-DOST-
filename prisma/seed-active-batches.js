const { PrismaClient } = require('@prisma/client');
const {
  ACTIVE_BATCH_CONFIGS,
  SEED_ICE_MULTIPLIERS,
  TRACE_STAGE_TEMPERATURES,
} = require('./active-batch-config');

const STAGES = ['LANDED', 'PRE_CHILLED', 'IN_TRANSIT', 'RECEIVED'];
const TARGET_PER_STAGE = 3;
const REQUIRED_UNPROFILED_SPECIES = ['MILKFISH', 'TILAPIA', 'SHRIMP'];

function dateInManila(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function getBatchConfigsForDate(today) {
  const todaySuffix = today.replace(/-/g, '').slice(2);
  return ACTIVE_BATCH_CONFIGS.map((config, index) => {
    const activeIndex = index + 1;
    const municipalityCode = config.coopCode.replace('COOP-', '');
    const hour = String(4 + Math.floor(activeIndex / 2)).padStart(2, '0');
    return {
      ...config,
      activeIndex,
      batchCode: `AQ-${todaySuffix}-${municipalityCode}-${String(500 + activeIndex)}`,
      loggedAt: new Date(`${today}T${hour}:15:00Z`),
    };
  });
}

async function buildPlan(prisma, today) {
  const existingToday = await prisma.catchBatch.findMany({
    where: { harvestDate: today },
    select: { batchCode: true, species: true, status: true },
  });
  const statusCounts = Object.fromEntries(STAGES.map((stage) => [stage, 0]));

  for (const batch of existingToday) {
    if (!Object.prototype.hasOwnProperty.call(statusCounts, batch.status)) {
      throw new Error(`Unknown custody status "${batch.status}" exists for ${today}; no rows were changed.`);
    }
    statusCounts[batch.status] += 1;
  }

  for (const stage of STAGES) {
    if (statusCounts[stage] > TARGET_PER_STAGE) {
      throw new Error(
        `${today} already has ${statusCounts[stage]} ${stage} batches; target is ${TARGET_PER_STAGE}. No rows were changed.`
      );
    }
  }

  if (statusCounts.RECEIVED < TARGET_PER_STAGE) {
    throw new Error(
      'The RECEIVED stage is below target. Add assessed receipt records separately; this script does not invent loss assessments.'
    );
  }

  const configs = getBatchConfigsForDate(today);
  const configByCode = new Map(configs.map((config) => [config.batchCode, config]));
  const existingSeedCodes = await prisma.catchBatch.findMany({
    where: { batchCode: { in: configs.map((config) => config.batchCode) } },
    include: {
      cooperative: { select: { code: true } },
      msme: { select: { code: true } },
      traceLogs: { orderBy: { timestamp: 'asc' }, select: { stage: true } },
    },
  });

  for (const existing of existingSeedCodes) {
    const expected = configByCode.get(existing.batchCode);
    const expectedStages = STAGES.slice(0, STAGES.indexOf(expected.status) + 1);
    const actualStages = existing.traceLogs.map((log) => log.stage);
    const matchesExpected =
      existing.harvestDate === today &&
      existing.species === expected.species &&
      existing.status === expected.status &&
      existing.weightKg === expected.weightKg &&
      existing.cooperative.code === expected.coopCode &&
      existing.msme.code === expected.msmeCode &&
      actualStages.length === expectedStages.length &&
      actualStages.every((stage, index) => stage === expectedStages[index]);

    if (!matchesExpected) {
      throw new Error(
        `Seed batch code ${existing.batchCode} already exists with different data; no rows were changed.`
      );
    }
  }

  const existingCodes = new Set(existingSeedCodes.map((batch) => batch.batchCode));
  const plannedCodes = new Set();
  const plannedCounts = { ...statusCounts };
  const speciesToday = new Set(existingToday.map((batch) => batch.species));
  const toAdd = [];

  function addCandidate(config) {
    if (
      existingCodes.has(config.batchCode) ||
      plannedCodes.has(config.batchCode) ||
      plannedCounts[config.status] >= TARGET_PER_STAGE
    ) {
      return false;
    }
    toAdd.push(config);
    plannedCodes.add(config.batchCode);
    plannedCounts[config.status] += 1;
    speciesToday.add(config.species);
    return true;
  }

  for (const species of REQUIRED_UNPROFILED_SPECIES) {
    if (speciesToday.has(species)) continue;
    const config = configs.find((candidate) => candidate.species === species);
    if (!config || !addCandidate(config)) {
      throw new Error(`Cannot add ${species} without exceeding a custody-stage target; no rows were changed.`);
    }
  }

  for (const stage of STAGES) {
    while (plannedCounts[stage] < TARGET_PER_STAGE) {
      const config = configs.find(
        (candidate) =>
          candidate.status === stage &&
          !existingCodes.has(candidate.batchCode) &&
          !plannedCodes.has(candidate.batchCode)
      );
      if (!config || !addCandidate(config)) {
        throw new Error(`Cannot fill the ${stage} stage to target; no rows were changed.`);
      }
    }
  }

  for (const stage of STAGES) {
    if (plannedCounts[stage] !== TARGET_PER_STAGE) {
      throw new Error(`Final ${stage} count would not equal ${TARGET_PER_STAGE}; no rows were changed.`);
    }
  }
  for (const species of REQUIRED_UNPROFILED_SPECIES) {
    if (!speciesToday.has(species)) {
      throw new Error(`Final sample set would not include ${species}; no rows were changed.`);
    }
  }

  const coopCodes = [...new Set(toAdd.map((config) => config.coopCode))];
  const msmeCodes = [...new Set(toAdd.map((config) => config.msmeCode))];
  const [cooperatives, msmes] = await Promise.all([
    prisma.cooperative.findMany({ where: { code: { in: coopCodes } } }),
    prisma.processingMSME.findMany({ where: { code: { in: msmeCodes } } }),
  ]);
  const cooperativesByCode = new Map(cooperatives.map((coop) => [coop.code, coop]));
  const msmesByCode = new Map(msmes.map((msme) => [msme.code, msme]));

  for (const config of toAdd) {
    if (!cooperativesByCode.has(config.coopCode) || !msmesByCode.has(config.msmeCode)) {
      throw new Error(`Missing cooperative or plant for ${config.batchCode}; no rows were changed.`);
    }
  }

  return { existingCount: existingToday.length, statusCounts, plannedCounts, toAdd, cooperativesByCode, msmesByCode };
}

function getTraceLog(config, stage, stageIndex, coop, msme, catchBatchId) {
  const actors = {
    LANDED: `${coop.municipality} Landing Officer`,
    PRE_CHILLED: 'Cold-Chain Basin Operator',
    IN_TRANSIT: 'Insulated Van Logistics Driver',
    RECEIVED: `${msme.name} Quality Officer`,
  };
  const iceConditions = {
    LANDED: 'Initial Slurry Immersion',
    PRE_CHILLED: 'Continuous Ice Slurry Submersion',
    IN_TRANSIT: '50L Cold Boxes Replenished',
    RECEIVED: 'Cold Room 2°C Storage',
  };

  return {
    catchBatchId,
    stage,
    actor: actors[stage],
    location: stage === 'RECEIVED' ? msme.name : coop.landingDock,
    temperatureC:
      stage === config.status ? config.tempC : TRACE_STAGE_TEMPERATURES[stage],
    iceCondition: iceConditions[stage],
    remarks: `Batch status transitioned to ${stage}.`,
    timestamp: new Date(config.loggedAt.getTime() + stageIndex * 45 * 60000),
  };
}

async function insertBatch(prisma, config, today, cooperativesByCode, msmesByCode) {
  const coop = cooperativesByCode.get(config.coopCode);
  const msme = msmesByCode.get(config.msmeCode);
  const iceMultiplier = SEED_ICE_MULTIPLIERS[config.species];
  if (iceMultiplier === undefined) {
    throw new Error(`Missing seed ice setting for ${config.species}.`);
  }

  const catchBatch = await prisma.catchBatch.create({
    data: {
      batchCode: config.batchCode,
      species: config.species,
      weightKg: config.weightKg,
      grade: config.grade,
      boatId: config.boatId,
      cooperativeId: coop.id,
      msmeId: msme.id,
      dockMunicipality: coop.municipality,
      status: config.status,
      iceSlurryKg: Number((config.weightKg * iceMultiplier).toFixed(1)),
      coldBoxes: Math.ceil(config.weightKg / 25),
      loggedAt: config.loggedAt,
      syncedFromOffline: config.activeIndex % 3 === 0,
      temperatureC: config.tempC,
      notes: `Active sample batch #${config.activeIndex} for cold-chain verification.`,
      harvestDate: today,
    },
  });

  const statusIndex = STAGES.indexOf(config.status);
  const traceLogs = STAGES.slice(0, statusIndex + 1).map((stage, index) =>
    getTraceLog(config, stage, index, coop, msme, catchBatch.id)
  );
  await prisma.traceabilityLog.createMany({ data: traceLogs });
  return catchBatch.batchCode;
}

async function seedActiveBatches(prisma, { apply = false } = {}) {
  const today = dateInManila(new Date());
  if (!apply) {
    const plan = await buildPlan(prisma, today);
    console.log(`Dry run: ${plan.toAdd.length} active sample batches would be added for ${today}.`);
    for (const config of plan.toAdd) {
      console.log(`  ${config.batchCode}: ${config.species} (${config.status})`);
    }
    console.log(
      `Final stage counts: ${STAGES.map((stage) => `${stage} ${plan.plannedCounts[stage]}`).join(', ')}.`
    );
    return plan.toAdd.length;
  }

  const result = await prisma.$transaction(
    async (transaction) => {
      const plan = await buildPlan(transaction, today);
      const addedCodes = [];
      for (const config of plan.toAdd) {
        addedCodes.push(
          await insertBatch(
            transaction,
            config,
            today,
            plan.cooperativesByCode,
            plan.msmesByCode
          )
        );
      }
      return { plan, addedCodes };
    },
    { timeout: 30000 }
  );

  console.log(`Added ${result.addedCodes.length} active sample batches for ${today}.`);
  for (const batchCode of result.addedCodes) {
    console.log(`  ${batchCode}`);
  }
  console.log(
    `Final stage counts: ${STAGES.map((stage) => `${stage} ${result.plan.plannedCounts[stage]}`).join(', ')}.`
  );
  return result.addedCodes.length;
}

module.exports = { seedActiveBatches };

if (require.main === module) {
  const prisma = new PrismaClient();
  seedActiveBatches(prisma, { apply: process.argv.includes('--apply') })
    .catch((error) => {
      console.error('Unable to seed active sample batches:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
