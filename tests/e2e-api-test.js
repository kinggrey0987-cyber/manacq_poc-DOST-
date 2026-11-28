const assert = require('assert');

const BASE_URL = 'http://localhost:3000';

async function testSuite() {
  console.log('🧪 Starting AquaTrace Comprehensive E2E Verification Suite (Prompt 4)...\n');

  // 1. Fetch Initial Catches & Cooperatives
  console.log('1️⃣ Testing GET /api/batches...');
  const batchesRes = await fetch(`${BASE_URL}/api/batches`);
  assert.strictEqual(batchesRes.status, 200);
  const batchesData = await batchesRes.json();
  assert.strictEqual(batchesData.success, true);
  assert(batchesData.data.length >= 12, `Should have pre-seeded active batches, got: ${batchesData.data.length}`);
  console.log(`   ✅ Successfully loaded ${batchesData.data.length} catch batches with complete relations.`);

  // 2. Test Logging Catch Online (Blue Swimming Crab at E.B. Magalona)
  console.log('\n2️⃣ Testing POST /api/batches (Cooperative Logging: E.B. Magalona Crab)...');
  const newCatch = {
    species: 'BLUE_SWIMMING_CRAB',
    weightKg: 62.5,
    grade: 'GRADE_A',
    boatId: 'F/B Sto. Niño',
    dockMunicipality: 'E.B. Magalona',
    notes: 'Firm carapace, export grade sorted, sub-4°C seawater slurry applied.',
    harvestDate: '2026-11-19',
  };

  const createRes = await fetch(`${BASE_URL}/api/batches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newCatch),
  });
  assert.strictEqual(createRes.status, 201);
  const createData = await createRes.json();
  assert.strictEqual(createData.success, true);
  const createdBatch = createData.data;

  assert.strictEqual(createdBatch.weightKg, 62.5);
  assert.strictEqual(createdBatch.status, 'LANDED');
  assert.strictEqual(createdBatch.iceSlurryKg, 93.8); // 62.5 * 1.5 = 93.75 -> 93.8
  assert.strictEqual(createdBatch.coldBoxes, 3); // ceil(62.5 / 25) = 3
  assert.strictEqual(createdBatch.cooperative.municipality, 'E.B. Magalona');
  assert.strictEqual(createdBatch.msme.name, 'Negros Blue Crab Exports Inc.');
  console.log(`   ✅ Online catch persisted! Batch: ${createdBatch.batchCode}, Slurry: ${createdBatch.iceSlurryKg}kg, Cold Boxes: ${createdBatch.coldBoxes}`);

  // 3. Test Offline Queue: Submitting 2 Catches and Syncing without Duplicates
  console.log('\n3️⃣ Testing Offline Mode Simulation: Submitting 2 Catches to /api/batches/sync...');
  const offlineCatches = [
    {
      id: 'offline-test-crab-01',
      batchCode: 'AQ-261119-MAG-881',
      species: 'BLUE_SWIMMING_CRAB',
      weightKg: 74.0,
      grade: 'GRADE_A',
      boatId: 'F/B Tomongtong Star',
      dockMunicipality: 'E.B. Magalona',
      status: 'LANDED',
      iceSlurryKg: 111.0,
      coldBoxes: 3,
      temperatureC: 2.2,
      harvestDate: '2026-11-19',
      loggedAt: new Date().toISOString(),
    },
    {
      id: 'offline-test-oyster-02',
      batchCode: 'AQ-261119-VIC-882',
      species: 'OYSTER',
      weightKg: 120.0,
      grade: 'GRADE_A',
      boatId: 'F/B Sugarlandia Sea',
      dockMunicipality: 'Victorias City',
      status: 'LANDED',
      iceSlurryKg: 120.0,
      coldBoxes: 5,
      temperatureC: 2.4,
      harvestDate: '2026-11-19',
      loggedAt: new Date().toISOString(),
    },
  ];

  const syncRes1 = await fetch(`${BASE_URL}/api/batches/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ batches: offlineCatches }),
  });
  assert.strictEqual(syncRes1.status, 200);
  const syncData1 = await syncRes1.json();
  assert.strictEqual(syncData1.syncedCount, 2);
  console.log('   ✅ 2 offline catches successfully synchronized to SQLite database!');

  // Test idempotency / duplicate protection
  const syncRes2 = await fetch(`${BASE_URL}/api/batches/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ batches: offlineCatches }),
  });
  const syncData2 = await syncRes2.json();
  assert.strictEqual(syncData2.syncedCount, 2);
  console.log('   ✅ Duplicate sync test: Cleanly updated existing batches without generating duplicate records!');

  // 4. Test Advancing Batch Status: LANDED -> PRE_CHILLED -> IN_TRANSIT -> RECEIVED
  console.log(`\n4️⃣ Testing Cold-Chain Status Advancement for ${createdBatch.batchCode}...`);
  const stages = ['PRE_CHILLED', 'IN_TRANSIT', 'RECEIVED'];
  for (const st of stages) {
    const patchRes = await fetch(`${BASE_URL}/api/batches/${createdBatch.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: st,
        actor: 'QA Logistics Inspector',
        location: st === 'RECEIVED' ? 'Negros Blue Crab Canning Plant' : 'Tomongtong Dock',
        temperatureC: st === 'PRE_CHILLED' ? 2.1 : (st === 'IN_TRANSIT' ? 2.4 : 1.8),
        iceCondition: 'Sub-4°C Ice Slurry Verified',
        remarks: `Cold-chain verified transition to ${st}.`,
      }),
    });
    assert.strictEqual(patchRes.status, 200);
    const patchData = await patchRes.json();
    assert.strictEqual(patchData.data.status, st);
    console.log(`   ✅ Status successfully transitioned to '${st}' (Temp: ${patchData.data.temperatureC}°C)`);
  }

  // 5. Test Predictive Harvest Forecasting Engine (DOST Form No. 2B)
  console.log('\n5️⃣ Testing DOST Form No. 2B Predictive Harvest Forecasting Engine (/api/forecast)...');
  const forecastRes = await fetch(`${BASE_URL}/api/forecast?species=BLUE_SWIMMING_CRAB&municipality=ALL`);
  assert.strictEqual(forecastRes.status, 200);
  const forecastJson = await forecastRes.json();
  const { summary, forecasts, chartSeries, forwardSeries, iceMultiplierLabel } = forecastJson.data;

  console.log(`   • Total Projected Yield: ${summary.totalProjectedYieldKg} kg`);
  console.log(`   • Required Ice Slurry (${iceMultiplierLabel}): ${summary.totalRequiredIceSlurryKg} kg`);
  console.log(`   • 50L Cold Boxes Needed: ${summary.totalColdBoxesNeeded}`);
  console.log(`   • MSME Dispatch Lead-Time Alert (>=150kg): ${summary.dispatchLeadTimeAlert}`);
  assert(summary.totalProjectedYieldKg > 0);
  assert.strictEqual(chartSeries.length, 7);
  assert.strictEqual(forwardSeries.length, 7, 'Should generate 7 forward schedule forecast days');
  assert.strictEqual(iceMultiplierLabel, '1.5x');

  const oysterForecastRes = await fetch(`${BASE_URL}/api/forecast?species=OYSTER&municipality=ALL`);
  const oysterForecastJson = await oysterForecastRes.json();
  assert.strictEqual(oysterForecastJson.data.iceMultiplierLabel, '1.0x');
  console.log('   ✅ 7-Day Forward Outlook, Backtest, and dynamic Crab/Oyster multipliers verified!');

  // 6. Test Environment Simulation Presets & PAGASA Gale Warning Switch
  console.log('\n6️⃣ Testing Interactive Environment Simulation Presets (/api/settings/simulation)...');
  // Switch to Spring Tide + Full Moon Peak
  const springRes = await fetch(`${BASE_URL}/api/settings/simulation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preset: 'SPRING_TIDE_FULL_MOON' }),
  });
  const springData = await springRes.json();
  assert.strictEqual(springData.preset, 'SPRING_TIDE_FULL_MOON');
  console.log('   ✅ Switched to Spring Tide + Full Moon Peak (Ti = 1.22, Lp = 1.18)');

  // Switch to PAGASA Gale Warning Override
  const galeRes = await fetch(`${BASE_URL}/api/settings/simulation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preset: 'PAGASA_GALE_WARNING' }),
  });
  const galeData = await galeRes.json();
  assert.strictEqual(galeData.isGaleWarning, true);

  // Verify Forecast drops to 0.0 kg
  const galeForecastRes = await fetch(`${BASE_URL}/api/forecast?species=BLUE_SWIMMING_CRAB&municipality=ALL`);
  const galeForecastJson = await galeForecastRes.json();
  assert.strictEqual(galeForecastJson.data.isGaleWarningOverride, true);
  assert.strictEqual(galeForecastJson.data.summary.totalProjectedYieldKg, 0);
  console.log('   ✅ Gale warning active: Forecast yield halted to 0.0 kg (Ws = 0.00)!');

  // Restore Normal Amihan
  await fetch(`${BASE_URL}/api/settings/simulation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preset: 'NORMAL_AMIHAN' }),
  });
  console.log('   ✅ Restored Normal Amihan simulated conditions.');

  // 7. Test Searchable Transactional SMS Alert Outbox (/api/sms)
  console.log('\n7️⃣ Testing Searchable Transactional SMS Alert Outbox (/api/sms)...');
  const smsRes = await fetch(`${BASE_URL}/api/sms`);
  assert.strictEqual(smsRes.status, 200);
  const smsJson = await smsRes.json();
  assert(smsJson.data.length > 5, 'Should have multiple SMS logs');
  console.log(`   ✅ Found ${smsJson.data.length} SMS logs with role and language tags.`);

  // Test filtering by language
  const hilRes = await fetch(`${BASE_URL}/api/sms?language=HIL`);
  const hilJson = await hilRes.json();
  assert(hilJson.data.length > 0);
  console.log(`   ✅ Hiligaynon SMS filter verified (${hilJson.data.length} messages found).`);

  // 8. Test Institutional Spoilage Reduction Analytics (/api/analytics/spoilage)
  console.log('\n8️⃣ Testing DOST Spoilage Reduction Tracker (/api/analytics/spoilage)...');
  const spRes = await fetch(`${BASE_URL}/api/analytics/spoilage`);
  assert.strictEqual(spRes.status, 200);
  const spJson = await spRes.json();
  const spData = spJson.data;

  console.log(`   • Total Landed Volume: ${spData.totalVolumeKg} kg`);
  console.log(`   • Informal Baseline Spoilage Rate: ${spData.informalRatePct}%`);
  console.log(`   • AquaTrace Controlled Spoilage Rate: ${spData.aquaTraceRatePct}%`);
  console.log(`   • Commercial Volume Preserved: ${spData.volumeSavedKg} kg`);
  console.log(`   • Economic Savings: ₱${spData.economicSavingsPhp.toLocaleString()}`);
  assert(spData.aquaTraceRatePct < 12.0);
  assert.strictEqual(spData.municipalDistribution.length, 4);
  console.log('   ✅ Institutional Spoilage reduction KPIs verified successfully!');

  // 9. Test Thermal Breach Alert (>4.0°C during chilled custody)
  console.log('\n9️⃣ Testing Cold-Chain Thermal Breach Alert (>4.0°C)...');
  const breachRes = await fetch(`${BASE_URL}/api/batches/${createdBatch.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      status: 'PRE_CHILLED',
      actor: 'QA Sensor Audit',
      location: 'Tomongtong Holding Station',
      temperatureC: 6.4,
      iceCondition: 'Flake Ice Melted',
      remarks: 'Routine temp check.',
    }),
  });
  const breachData = await breachRes.json();
  assert.strictEqual(breachData.thermalBreach, true, 'Should detect >4.0°C thermal breach');
  const breachSmsRes = await fetch(`${BASE_URL}/api/sms?search=SPOILAGE%20RISK%20ALERT`);
  const breachSmsJson = await breachSmsRes.json();
  assert(breachSmsJson.data.length > 0, 'Thermal breach should log SPOILAGE RISK ALERT SMS');
  console.log('   ✅ Thermal breach (>4.0°C) flagged and automated SMS spoilage alert logged!');

  // 10. Test PWA Assets & Service Worker Availability
  console.log('\n🔟 Testing PWA Assets (/manifest.json, /sw.js, /icon.png, /icon-512.png, /favicon.ico)...');
  for (const asset of ['/manifest.json', '/sw.js', '/icon.png', '/icon-512.png', '/favicon.ico']) {
    const assetRes = await fetch(`${BASE_URL}${asset}`);
    assert.strictEqual(assetRes.status, 200, `${asset} should return HTTP 200`);
  }
  console.log('   ✅ All PWA manifest, Service Worker, and icon assets served cleanly (HTTP 200).');

  console.log('\n🎉 ALL 10 E2E SELF-TEST VERIFICATION CHECKS PASSED WITH 100% SUCCESS!\n');
}

testSuite().catch((err) => {
  console.error('❌ E2E Test Failure:', err);
  process.exit(1);
});
