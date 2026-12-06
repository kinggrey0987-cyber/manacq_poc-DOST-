const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const prisma = new PrismaClient();

function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

const COOPERATIVES = [
  {
    code: 'COOP-MAG',
    name: 'E.B. Magalona Coastal Fisherfolk Assoc.',
    municipality: 'E.B. Magalona',
    landingDock: 'Tomongtong Mangrove Eco-Park Port',
    contactPhone: '+63 917 555 1101',
    boats: ['F/B Sto. Niño', 'F/B Blue Horizon', 'F/B Tomongtong Star', 'F/B San Pedro'],
  },
  {
    code: 'COOP-SLY',
    name: 'Silay Bay Crabbers Coop',
    municipality: 'Silay City',
    landingDock: 'Mambulac Fish Port',
    contactPhone: '+63 918 555 2202',
    boats: ['F/B Lady of Peace', 'F/B Silay Pearl', 'F/B Sea Runner'],
  },
  {
    code: 'COOP-VIC',
    name: 'Victorias Oyster & Marine Producers',
    municipality: 'Victorias City',
    landingDock: 'Daan Banwa Port',
    contactPhone: '+63 920 555 3303',
    boats: ['F/B Malihao Star', 'F/B Sugarlandia Sea', 'F/B San Roque IV'],
  },
  {
    code: 'COOP-CDZ',
    name: 'Cadiz Reef Artisanal Coop',
    municipality: 'Cadiz City',
    landingDock: 'Banquerohan Fish Port',
    contactPhone: '+63 922 555 4404',
    boats: ['F/B Cadiz Queen', 'F/B Banquerohan Explorer', 'F/B Northern Star', 'F/B Visayan Deep'],
  },
];

const MSMES = [
  {
    code: 'MSME-NBC',
    name: 'Negros Blue Crab Exports Inc.',
    municipality: 'E.B. Magalona',
    facilityType: 'Pasteurized Crabmeat Canning & Export',
    contactPhone: '+63 917 888 1234',
    contactEmail: 'logistics@negrosbluecrab.com',
  },
  {
    code: 'MSME-SCS',
    name: 'Silay Cold-Chain Seafoods',
    municipality: 'Silay City',
    facilityType: 'Cold Storage & Fresh-Chill Staging',
    contactPhone: '+63 918 888 2345',
    contactEmail: 'operations@silaycoldchain.com',
  },
  {
    code: 'MSME-VMC',
    name: 'Victorias Marine Cannery',
    municipality: 'Victorias City',
    facilityType: 'Institutional Canning & Cold Storage Hub',
    contactPhone: '+63 920 888 3456',
    contactEmail: 'dispatch@victoriasmarine.com',
  },
  {
    code: 'MSME-CFP',
    name: 'Cadiz Fresh-Chill Processors',
    municipality: 'Cadiz City',
    facilityType: 'Refrigerated Transport & Flash Freezing',
    contactPhone: '+63 922 888 4567',
    contactEmail: 'qa@cadizfreshchill.ph',
  },
];

// Illustrative POC profiles only; validate handling ratios before operational use.
const DEMO_ICE_MULTIPLIERS = {
  BLUE_SWIMMING_CRAB: 1.5,
  OYSTER: 1.0,
  MILKFISH: 1.0,
  TILAPIA: 1.0,
  SHRIMP: 1.0,
};

function formatDate(d) {
  return d.toISOString().split('T')[0];
}

async function main() {
  console.log('Seeding DOST AquaTrace SQLite Database...');

  // 1. Clean existing records
  await prisma.traceabilityLog.deleteMany({});
  await prisma.smsNotificationLog.deleteMany({});
  await prisma.catchBatch.deleteMany({});
  await prisma.environmentalCondition.deleteMany({});
  await prisma.user.deleteMany({});
  await prisma.cooperative.deleteMany({});
  await prisma.processingMSME.deleteMany({});
  await prisma.systemSetting.deleteMany({});

  // 2. Insert Cooperatives
  const createdCoops = {};
  for (const coop of COOPERATIVES) {
    const c = await prisma.cooperative.create({
      data: {
        code: coop.code,
        name: coop.name,
        municipality: coop.municipality,
        landingDock: coop.landingDock,
        contactPhone: coop.contactPhone,
      },
    });
    createdCoops[coop.code] = c;
  }
  console.log('✅ Created 4 Target Cooperatives');

  // 3. Insert Processing MSMEs
  const createdMsmes = {};
  for (const msme of MSMES) {
    const m = await prisma.processingMSME.create({
      data: {
        code: msme.code,
        name: msme.name,
        municipality: msme.municipality,
        facilityType: msme.facilityType,
        contactPhone: msme.contactPhone,
        contactEmail: msme.contactEmail,
      },
    });
    createdMsmes[msme.code] = m;
  }
  console.log('✅ Created 4 Target Processing MSMEs');

  // 4. System Settings
  await prisma.systemSetting.createMany({
    data: [
      { key: 'simulation_preset', value: 'NORMAL_AMIHAN' },
      { key: 'gale_warning_override', value: 'false' },
      { key: 'msme_dispatch_threshold_kg', value: '150' },
    ],
  });

  const todayStr = formatDate(new Date());
  const todaySuffix = todayStr.replace(/-/g, '').slice(2);
  const baseDate = new Date(`${todayStr}T00:00:00Z`);

  // 5. Generate 30 Historical Days + 7 Forward Schedule Days of Environmental Conditions (-30 to +7)
  const municipalities = ['E.B. Magalona', 'Silay City', 'Victorias City', 'Cadiz City'];

  for (let offset = -30; offset <= 7; offset++) {
    const curDate = new Date(baseDate);
    curDate.setDate(curDate.getDate() + offset);
    const dateStr = formatDate(curDate);

    // Lunar & Tide Cycle
    const lunarIndex = Math.abs(offset) % 28;
    let lunarPhase = 'Quarter Moon';
    let lunarCoeff = 0.95;
    let tideType = 'Moderate Tide';
    let tideIndex = 1.00;

    if (lunarIndex >= 12 && lunarIndex <= 16) {
      lunarPhase = 'Full Moon';
      lunarCoeff = 1.18;
      tideType = 'Spring Tide';
      tideIndex = 1.22;
    } else if (lunarIndex >= 26 || lunarIndex <= 2) {
      lunarPhase = 'New Moon';
      lunarCoeff = 1.18;
      tideType = 'Spring Tide';
      tideIndex = 1.22;
    } else if (lunarIndex >= 6 && lunarIndex <= 8) {
      lunarPhase = 'First Quarter';
      lunarCoeff = 0.95;
      tideType = 'Neap Tide';
      tideIndex = 0.85;
    } else if (lunarIndex >= 20 && lunarIndex <= 22) {
      lunarPhase = 'Last Quarter';
      lunarCoeff = 0.95;
      tideType = 'Neap Tide';
      tideIndex = 0.85;
    }

    // Weather condition: Amihan season
    const isHistoricalGale = (offset === -14); // 1 single gale 2 weeks ago
    const weatherCoeff = isHistoricalGale ? 0.00 : (Math.abs(offset) % 6 === 0 ? 0.80 : 1.05);
    const weatherStatus = isHistoricalGale
      ? 'Gale Warning'
      : (weatherCoeff === 0.80 ? 'Moderate Amihan' : 'Calm/Fair');

    for (const muni of municipalities) {
      await prisma.environmentalCondition.create({
        data: {
          date: dateStr,
          municipality: muni,
          tideType,
          tideIndex,
          lunarPhase,
          lunarCoeff,
          weatherStatus,
          weatherCoeff,
          isGaleWarning: isHistoricalGale,
        },
      });
    }
  }
  console.log('✅ Created 38 Days of Historical & Forward Environmental Schedules for all 4 Municipalities');

  // 6. Generate 30 Days of Historical Catch Batches (-30 to -1)
  let batchSeq = 100;
  for (let offset = -30; offset <= -1; offset++) {
    const curDate = new Date(baseDate);
    curDate.setDate(curDate.getDate() + offset);
    const dateStr = formatDate(curDate);

    // Skip gale day
    if (offset === -14) continue;

    for (const coopDef of COOPERATIVES) {
      const coop = createdCoops[coopDef.code];
      const msme = createdMsmes[
        coopDef.code === 'COOP-MAG' ? 'MSME-NBC' :
        coopDef.code === 'COOP-SLY' ? 'MSME-SCS' :
        coopDef.code === 'COOP-VIC' ? 'MSME-VMC' : 'MSME-CFP'
      ];

      // 2 batches per day per municipality
      for (let b = 0; b < 2; b++) {
        batchSeq++;
        const isCrab = (coopDef.municipality === 'E.B. Magalona') || (b === 0);
        const species = isCrab ? 'BLUE_SWIMMING_CRAB' : 'OYSTER';
        const baseKg = isCrab ? 45.0 : 70.0;
        const weightKg = parseFloat((baseKg * (0.85 + ((batchSeq % 15) / 30))).toFixed(1));
        const grade = (batchSeq % 4 !== 0) ? 'GRADE_A' : 'GRADE_B';
        const boatId = coopDef.boats[b % coopDef.boats.length];

        const iceSlurryKg = parseFloat((weightKg * (isCrab ? 1.5 : 1.0)).toFixed(1));
        const coldBoxes = Math.ceil(weightKg / 25);

        const dateSuffix = dateStr.replace(/-/g, '').slice(2);
        const muniPrefix = coopDef.code.replace('COOP-', '');
        const batchCode = `AQ-${dateSuffix}-${muniPrefix}-${String(batchSeq).slice(-3)}`;

        const loggedAt = new Date(`${dateStr}T0${6 + b * 2}:30:00Z`);

        const created = await prisma.catchBatch.create({
          data: {
            batchCode,
            species,
            weightKg,
            grade,
            boatId,
            cooperativeId: coop.id,
            msmeId: msme.id,
            dockMunicipality: coop.municipality,
            status: 'RECEIVED',
            iceSlurryKg,
            coldBoxes,
            loggedAt,
            syncedFromOffline: (batchSeq % 5 === 0),
            temperatureC: 1.8,
            notes: grade === 'GRADE_A' ? 'Firm carapace, export grade inspected.' : 'Local distribution grade.',
            harvestDate: dateStr,
          },
        });

        // Traceability logs
        await prisma.traceabilityLog.createMany({
          data: [
            {
              catchBatchId: created.id,
              stage: 'LANDED',
              actor: `${coop.municipality} Dock Officer`,
              location: coop.landingDock,
              temperatureC: 4.2,
              iceCondition: 'Sub-4°C Seawater Slurry',
              remarks: 'Weighed and verified on dock scale.',
              timestamp: loggedAt,
            },
            {
              catchBatchId: created.id,
              stage: 'PRE_CHILLED',
              actor: `${coop.name} Handler`,
              location: `${coop.landingDock} Chilling Basin`,
              temperatureC: 2.1,
              iceCondition: 'Seawater Slurry Submerged',
              remarks: 'Pre-chilled with 1:1.5 slurry ratio.',
              timestamp: new Date(loggedAt.getTime() + 45 * 60000),
            },
            {
              catchBatchId: created.id,
              stage: 'IN_TRANSIT',
              actor: 'Negros Cold Logistics',
              location: 'Route 7 Northern Highway',
              temperatureC: 2.3,
              iceCondition: '50L Insulated Cold Boxes',
              remarks: 'Dispatched in refrigerated van.',
              timestamp: new Date(loggedAt.getTime() + 120 * 60000),
            },
            {
              catchBatchId: created.id,
              stage: 'RECEIVED',
              actor: `${msme.name} QA Manager`,
              location: msme.name,
              temperatureC: 1.8,
              iceCondition: 'Plant Cold Storage Room 2°C',
              remarks: 'Intake accepted with zero temperature breach.',
              timestamp: new Date(loggedAt.getTime() + 240 * 60000),
            },
          ],
        });
      }
    }
  }
  console.log('✅ Created 30 Days of Historical Catches and Complete Traceability Chains');

  // 7. Insert Exactly 12 Active QR-Coded Batches for Today
  // 3 LANDED, 3 PRE_CHILLED, 3 IN_TRANSIT, 3 RECEIVED
  const activeConfigs = [
    // 3 LANDED
    { status: 'LANDED', coopCode: 'COOP-MAG', msmeCode: 'MSME-NBC', species: 'BLUE_SWIMMING_CRAB', weightKg: 52.5, grade: 'GRADE_A', boatId: 'F/B Sto. Niño', tempC: 4.8 },
    { status: 'LANDED', coopCode: 'COOP-SLY', msmeCode: 'MSME-SCS', species: 'BLUE_SWIMMING_CRAB', weightKg: 46.0, grade: 'GRADE_A', boatId: 'F/B Silay Pearl', tempC: 4.5 },
    { status: 'LANDED', coopCode: 'COOP-VIC', msmeCode: 'MSME-VMC', species: 'MILKFISH', weightKg: 85.0, grade: 'GRADE_B', boatId: 'F/B Malihao Star', tempC: 6.2 },

    // 3 PRE_CHILLED
    { status: 'PRE_CHILLED', coopCode: 'COOP-MAG', msmeCode: 'MSME-NBC', species: 'BLUE_SWIMMING_CRAB', weightKg: 64.0, grade: 'GRADE_A', boatId: 'F/B Blue Horizon', tempC: 2.2 },
    { status: 'PRE_CHILLED', coopCode: 'COOP-CDZ', msmeCode: 'MSME-CFP', species: 'TILAPIA', weightKg: 58.0, grade: 'GRADE_A', boatId: 'F/B Cadiz Queen', tempC: 2.1 },
    { status: 'PRE_CHILLED', coopCode: 'COOP-VIC', msmeCode: 'MSME-VMC', species: 'OYSTER', weightKg: 110.0, grade: 'GRADE_A', boatId: 'F/B Sugarlandia Sea', tempC: 2.4 },

    // 3 IN_TRANSIT
    { status: 'IN_TRANSIT', coopCode: 'COOP-MAG', msmeCode: 'MSME-NBC', species: 'BLUE_SWIMMING_CRAB', weightKg: 78.5, grade: 'GRADE_A', boatId: 'F/B Tomongtong Star', tempC: 2.5 },
    { status: 'IN_TRANSIT', coopCode: 'COOP-SLY', msmeCode: 'MSME-SCS', species: 'BLUE_SWIMMING_CRAB', weightKg: 42.0, grade: 'GRADE_B', boatId: 'F/B Sea Runner', tempC: 2.8 },
    { status: 'IN_TRANSIT', coopCode: 'COOP-CDZ', msmeCode: 'MSME-CFP', species: 'SHRIMP', weightKg: 95.0, grade: 'GRADE_A', boatId: 'F/B Banquerohan Explorer', tempC: 2.3 },

    // 3 RECEIVED
    { status: 'RECEIVED', coopCode: 'COOP-MAG', msmeCode: 'MSME-NBC', species: 'BLUE_SWIMMING_CRAB', weightKg: 88.0, grade: 'GRADE_A', boatId: 'F/B San Pedro', tempC: 1.8 },
    { status: 'RECEIVED', coopCode: 'COOP-VIC', msmeCode: 'MSME-VMC', species: 'OYSTER', weightKg: 135.0, grade: 'GRADE_A', boatId: 'F/B San Roque IV', tempC: 1.9 },
    { status: 'RECEIVED', coopCode: 'COOP-CDZ', msmeCode: 'MSME-CFP', species: 'BLUE_SWIMMING_CRAB', weightKg: 105.0, grade: 'GRADE_A', boatId: 'F/B Northern Star', tempC: 1.7 },
  ];

  let activeIndex = 0;
  for (const cfg of activeConfigs) {
    activeIndex++;
    const coop = createdCoops[cfg.coopCode];
    const msme = createdMsmes[cfg.msmeCode];
    const iceMultiplier = DEMO_ICE_MULTIPLIERS[cfg.species];
    if (iceMultiplier === undefined) throw new Error(`Missing demo ice profile for ${cfg.species}.`);
    const isDemoExample = ['MILKFISH', 'TILAPIA', 'SHRIMP'].includes(cfg.species);
    const iceSlurryKg = parseFloat((cfg.weightKg * iceMultiplier).toFixed(1));
    const coldBoxes = Math.ceil(cfg.weightKg / 25);

    const muniCode = cfg.coopCode.replace('COOP-', '');
    const batchCode = `AQ-${todaySuffix}-${muniCode}-${String(500 + activeIndex)}`;
    const hourStr = String(4 + Math.floor(activeIndex / 2)).padStart(2, '0');
    const loggedAt = new Date(`${todayStr}T${hourStr}:15:00Z`);

    const createdActive = await prisma.catchBatch.create({
      data: {
        batchCode,
        species: cfg.species,
        weightKg: cfg.weightKg,
        grade: cfg.grade,
        boatId: cfg.boatId,
        cooperativeId: coop.id,
        msmeId: msme.id,
        dockMunicipality: coop.municipality,
        status: cfg.status,
        iceSlurryKg,
        coldBoxes,
        loggedAt,
        syncedFromOffline: (activeIndex % 3 === 0),
        temperatureC: cfg.tempC,
        notes: isDemoExample
          ? `POC DEMO sample for ${cfg.species}; example handling settings are not validated for operational use.`
          : `Active test batch #${activeIndex} for cold-chain verification.`,
        harvestDate: todayStr,
      },
    });

    // Add corresponding stage logs
    const stages = ['LANDED', 'PRE_CHILLED', 'IN_TRANSIT', 'RECEIVED'];
    const maxStageIdx = stages.indexOf(cfg.status);

    for (let s = 0; s <= maxStageIdx; s++) {
      const st = stages[s];
      await prisma.traceabilityLog.create({
        data: {
          catchBatchId: createdActive.id,
          stage: st,
          actor: st === 'LANDED' ? `${coop.municipality} Landing Officer` :
                 st === 'PRE_CHILLED' ? 'Cold-Chain Basin Operator' :
                 st === 'IN_TRANSIT' ? 'Insulated Van Logistics Driver' :
                 `${msme.name} Quality Officer`,
          location: st === 'RECEIVED' ? msme.name : coop.landingDock,
          temperatureC: st === 'LANDED' ? 4.5 : (st === 'PRE_CHILLED' ? 2.2 : (st === 'IN_TRANSIT' ? 2.5 : 1.8)),
          iceCondition: `${st === 'LANDED' ? 'Initial Slurry Immersion' :
                        st === 'PRE_CHILLED' ? 'Continuous Ice Slurry Submersion' :
                        st === 'IN_TRANSIT' ? '50L Cold Boxes Replenished' : 'Cold Room 2°C Storage'}${isDemoExample ? ' (POC demo example; not validated guidance)' : ''}`,
          remarks: isDemoExample
            ? `POC DEMO sample: batch status transitioned to ${st}.`
            : `Batch status transitioned to ${st}.`,
          timestamp: new Date(loggedAt.getTime() + s * 45 * 60000),
        },
      });
    }
  }
  console.log('✅ Created 12 Active QR-Coded Batches across LANDED, PRE_CHILLED, IN_TRANSIT, RECEIVED');

  // 8. Create Initial SMS Notification Logs (English & Hiligaynon)
  await prisma.smsNotificationLog.createMany({
    data: [
      {
        recipientName: 'Engr. Roberto Gaston (Negros Blue Crab Exports Inc.)',
        recipientPhone: '+63 917 888 1234',
        role: 'MSME Processor',
        language: 'EN',
        messageBody: 'AQUATRACE ALERT: High volume projected. E.B. Magalona Crab landing forecast exceeds 185 kg for 06:00. Prepare 280 kg ice slurry and 8x 50L cold boxes.',
        batchCode: `AQ-${todaySuffix}-MAG-501`,
        sentAt: new Date(`${todayStr}T05:00:00Z`),
      },
      {
        recipientName: 'Ramil Alingasa (E.B. Magalona Fisherfolk Assoc.)',
        recipientPhone: '+63 917 555 1101',
        role: 'Fisherfolk Coop',
        language: 'HIL',
        messageBody: `PAHIBALO SA DAKOP: Ang imo batch AQ-${todaySuffix}-MAG-501 (52.5 kg Kasag) narekord na sa dungkaan sang Tomongtong. Ginpreparar ang ice slurry para sa Grade A export.`,
        batchCode: `AQ-${todaySuffix}-MAG-501`,
        sentAt: new Date(`${todayStr}T05:35:00Z`),
      },
      {
        recipientName: 'Victorias Marine Cannery Logistics',
        recipientPhone: '+63 920 888 3456',
        role: 'MSME Processor',
        language: 'EN',
        messageBody: `COLD-CHAIN DISPATCH: Batch AQ-${todaySuffix}-VIC-506 (110 kg Oyster) pre-chilled at 2.4°C. Refrigerated van en route to Daan Banwa Port.`,
        batchCode: `AQ-${todaySuffix}-VIC-506`,
        sentAt: new Date(`${todayStr}T06:15:00Z`),
      },
      {
        recipientName: 'BFAR Region VI Coastal Inspectorate',
        recipientPhone: '+63 922 555 0099',
        role: 'BFAR Inspector',
        language: 'EN',
        messageBody: 'BFAR MONITORING: Cadiz Banquerohan Fish Port logged 240 kg cumulative morning landing. 100% cold-chain ice slurry compliance verified.',
        batchCode: null,
        sentAt: new Date(`${todayStr}T07:00:00Z`),
      },
    ],
  });
  console.log('✅ Created Initial SMS Notification Logs (English & Hiligaynon)');

  // 9. Create Seeded RBAC User Accounts (Password: AquaTrace2026!)
  const defaultPasswordHash = hashPassword('AquaTrace2026!');
  const usersToCreate = [
    {
      username: 'coop.magalona',
      fullName: 'Ramil Alingasa',
      role: 'COOPERATIVE_OFFICER',
      municipality: 'E.B. Magalona',
      cooperativeId: createdCoops['COOP-MAG'].id,
      msmeId: null,
    },
    {
      username: 'coop.silay',
      fullName: 'Vicente Golez',
      role: 'COOPERATIVE_OFFICER',
      municipality: 'Silay City',
      cooperativeId: createdCoops['COOP-SLY'].id,
      msmeId: null,
    },
    {
      username: 'coop.victorias',
      fullName: 'Joselito Malihan',
      role: 'COOPERATIVE_OFFICER',
      municipality: 'Victorias City',
      cooperativeId: createdCoops['COOP-VIC'].id,
      msmeId: null,
    },
    {
      username: 'coop.cadiz',
      fullName: 'Rommel Cabiles',
      role: 'COOPERATIVE_OFFICER',
      municipality: 'Cadiz City',
      cooperativeId: createdCoops['COOP-CDZ'].id,
      msmeId: null,
    },
    {
      username: 'msme.negroscrab',
      fullName: 'Engr. Roberto Gaston',
      role: 'MSME_OPERATOR',
      municipality: 'E.B. Magalona',
      cooperativeId: null,
      msmeId: createdMsmes['MSME-NBC'].id,
    },
    {
      username: 'msme.silay',
      fullName: 'Carla Locsin',
      role: 'MSME_OPERATOR',
      municipality: 'Silay City',
      cooperativeId: null,
      msmeId: createdMsmes['MSME-SCS'].id,
    },
    {
      username: 'msme.victorias',
      fullName: 'Marco Benedicto',
      role: 'MSME_OPERATOR',
      municipality: 'Victorias City',
      cooperativeId: null,
      msmeId: createdMsmes['MSME-VMC'].id,
    },
    {
      username: 'msme.cadiz',
      fullName: 'Elena Villanueva',
      role: 'MSME_OPERATOR',
      municipality: 'Cadiz City',
      cooperativeId: null,
      msmeId: createdMsmes['MSME-CFP'].id,
    },
    {
      username: 'bfar.region6',
      fullName: 'Dir. Remia Aparri',
      role: 'BFAR_ANALYST',
      municipality: null,
      cooperativeId: null,
      msmeId: null,
    },
  ];

  for (const u of usersToCreate) {
    await prisma.user.create({
      data: {
        ...u,
        passwordHash: defaultPasswordHash,
      },
    });
  }
  console.log('✅ Created 9 RBAC User Accounts (4 Cooperatives, 4 MSMEs, 1 BFAR Region VI)');
  console.log('\n🎉 Database Seeding Completed Successfully with Zero Errors!');
}

main()
  .catch((e) => {
    console.error('Seed Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
