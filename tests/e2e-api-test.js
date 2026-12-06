const assert = require('assert');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const DEMO_PASSWORD = 'AquaTrace2026!';

async function loginAs(username) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: DEMO_PASSWORD }),
  });
  assert.strictEqual(res.status, 200, `Login for ${username} should succeed`);
  const setCookie = res.headers.get('set-cookie');
  assert(setCookie, `Should set session cookie for ${username}`);
  const cookie = setCookie.split(';')[0];
  const json = await res.json();
  return { cookie, user: json.user };
}

async function testSuite() {
  console.log('🧪 Starting AquaTrace RBAC & Full-Stack E2E Verification Suite...\n');

  // 1. Unauthenticated requests must be rejected with 401
  console.log('1️⃣ Testing Unauthenticated Enforcement (401 Unauthorized)...');
  for (const path of ['/api/batches', '/api/forecast', '/api/analytics/spoilage', '/api/sms']) {
    const r = await fetch(`${BASE_URL}${path}`);
    assert.strictEqual(r.status, 401, `Unauthenticated GET ${path} must return 401`);
  }
  console.log('   ✅ All protected routes cleanly return 401 when unauthenticated.');

  // 2. Cooperative Officer (coop.magalona)
  console.log('\n2️⃣ Testing COOPERATIVE_OFFICER (coop.magalona — E.B. Magalona)...');
  const coopMag = await loginAs('coop.magalona');

  // Can view own cooperative batches only
  const coopBatchesRes = await fetch(`${BASE_URL}/api/batches`, {
    headers: { Cookie: coopMag.cookie },
  });
  assert.strictEqual(coopBatchesRes.status, 200);
  const coopBatchesJson = await coopBatchesRes.json();
  assert(coopBatchesJson.data.length > 0);
  assert(
    coopBatchesJson.data.every((b) => b.dockMunicipality === 'E.B. Magalona'),
    'Cooperative officer must only see own municipality catches'
  );

  // Option A: Can view own port forecast, blocked (403) from viewing Cadiz City forecast
  const ownForecastRes = await fetch(
    `${BASE_URL}/api/forecast?species=BLUE_SWIMMING_CRAB&municipality=${encodeURIComponent('E.B. Magalona')}`,
    { headers: { Cookie: coopMag.cookie } }
  );
  assert.strictEqual(ownForecastRes.status, 200);
  const milkfishForecastRes = await fetch(
    `${BASE_URL}/api/forecast?species=MILKFISH&municipality=${encodeURIComponent('E.B. Magalona')}`,
    { headers: { Cookie: coopMag.cookie } }
  );
  assert.strictEqual(milkfishForecastRes.status, 422, 'Unprofiled products must not receive forecasts');
  const otherForecastRes = await fetch(
    `${BASE_URL}/api/forecast?species=BLUE_SWIMMING_CRAB&municipality=${encodeURIComponent('Cadiz City')}`,
    { headers: { Cookie: coopMag.cookie } }
  );
  assert.strictEqual(otherForecastRes.status, 403, 'Coop officer must get 403 for other towns');

  // Can log catch online on TODAY's real date (server locks municipality to E.B. Magalona)
  const realToday = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const createRes = await fetch(`${BASE_URL}/api/batches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: coopMag.cookie },
    body: JSON.stringify({
      species: 'BLUE_SWIMMING_CRAB',
      weightKg: 62.5,
      grade: 'GRADE_A',
      boatId: 'F/B Sto. Niño',
      dockMunicipality: 'Cadiz City', // Attempted spoof — server overrides to E.B. Magalona
      harvestDate: realToday,
    }),
  });
  assert.strictEqual(createRes.status, 201);
  const createdBatch = (await createRes.json()).data;
  assert.strictEqual(createdBatch.dockMunicipality, 'E.B. Magalona');
  assert.strictEqual(createdBatch.iceSlurryKg, 93.8);
  assert.strictEqual(createdBatch.coldBoxes, 3);
  assert.strictEqual(createdBatch.harvestDate, realToday);
  assert(Number.isFinite(Date.parse(createdBatch.loggedAt)), 'Catch record should include its logged date and time');

  const milkfishCatchRes = await fetch(`${BASE_URL}/api/batches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: coopMag.cookie },
    body: JSON.stringify({
      species: 'MILKFISH',
      weightKg: 20,
      grade: 'GRADE_A',
      boatId: 'F/B Demo Bangus',
      harvestDate: realToday,
    }),
  });
  assert.strictEqual(milkfishCatchRes.status, 201, 'Unprofiled products must remain available for catch logging');
  const milkfishCatch = (await milkfishCatchRes.json()).data;
  assert.strictEqual(milkfishCatch.iceSlurryKg, 20);
  assert(!milkfishCatch.notes.includes('POC DEMO'));

  // Offline Sync (2 batches + idempotent duplicate test)
  const offlineCatches = [
    {
      id: 'offline-rbac-01',
      batchCode: 'AQ-TODAY-MAG-881',
      species: 'BLUE_SWIMMING_CRAB',
      weightKg: 74.0,
      grade: 'GRADE_A',
      boatId: 'F/B Tomongtong Star',
      status: 'LANDED',
      harvestDate: realToday,
      loggedAt: new Date().toISOString(),
    },
    {
      id: 'offline-rbac-02',
      batchCode: 'AQ-TODAY-MAG-882',
      species: 'OYSTER',
      weightKg: 100.0,
      grade: 'GRADE_A',
      boatId: 'F/B San Pedro',
      status: 'LANDED',
      harvestDate: realToday,
      loggedAt: new Date().toISOString(),
    },
  ];
  const syncRes1 = await fetch(`${BASE_URL}/api/batches/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: coopMag.cookie },
    body: JSON.stringify({ batches: offlineCatches }),
  });
  assert.strictEqual((await syncRes1.json()).syncedCount, 2);
  const syncRes2 = await fetch(`${BASE_URL}/api/batches/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: coopMag.cookie },
    body: JSON.stringify({ batches: offlineCatches }),
  });
  assert.strictEqual((await syncRes2.json()).syncedCount, 2);

  // Blocked (403) from MSME custody advancement, BFAR gale override, and BFAR analytics
  const coopStatusTry = await fetch(`${BASE_URL}/api/batches/${createdBatch.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: coopMag.cookie },
    body: JSON.stringify({ status: 'PRE_CHILLED', temperatureC: 2.0 }),
  });
  assert.strictEqual(coopStatusTry.status, 403);
  const coopGaleTry = await fetch(`${BASE_URL}/api/settings/simulation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: coopMag.cookie },
    body: JSON.stringify({ preset: 'PAGASA_GALE_WARNING' }),
  });
  assert.strictEqual(coopGaleTry.status, 403);
  const coopSpoilageTry = await fetch(`${BASE_URL}/api/analytics/spoilage`, {
    headers: { Cookie: coopMag.cookie },
  });
  assert.strictEqual(coopSpoilageTry.status, 403);
  console.log('   ✅ Cooperative officer isolation, Option A port forecast, offline sync, and 403 blocks verified.');

  // 3. Cross-MSME Ownership Check (msme.cadiz cannot update Negros Blue Crab Exports batch)
  console.log('\n3️⃣ Testing MSME_OPERATOR Isolation & Cold-Chain Custody...');
  const msmeCadiz = await loginAs('msme.cadiz');
  const crossPlantTry = await fetch(`${BASE_URL}/api/batches/${createdBatch.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: msmeCadiz.cookie },
    body: JSON.stringify({ status: 'PRE_CHILLED', temperatureC: 2.1 }),
  });
  assert.strictEqual(crossPlantTry.status, 403, 'MSME cannot update another plant’s batch');

  // Assigned MSME (msme.negroscrab)
  const msmeNegros = await loginAs('msme.negroscrab');
  // Blocked from logging catches or triggering Gale Warning
  const msmeCreateTry = await fetch(`${BASE_URL}/api/batches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: msmeNegros.cookie },
    body: JSON.stringify({ species: 'BLUE_SWIMMING_CRAB', weightKg: 50, boatId: 'F/B Test' }),
  });
  assert.strictEqual(msmeCreateTry.status, 403);
  const msmeGaleTry = await fetch(`${BASE_URL}/api/settings/simulation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: msmeNegros.cookie },
    body: JSON.stringify({ preset: 'PAGASA_GALE_WARNING' }),
  });
  assert.strictEqual(msmeGaleTry.status, 403);

  // Advances assigned batch through all cold-chain stages and records a thermal breach.
  for (const st of ['PRE_CHILLED', 'IN_TRANSIT', 'RECEIVED']) {
    const statusPayload = {
      status: st,
      temperatureC: st === 'PRE_CHILLED' ? 2.1 : st === 'IN_TRANSIT' ? 6.4 : 1.8,
      ...(st === 'RECEIVED'
        ? { spoiledKg: 3.2, spoilageReason: 'E2E receipt assessment' }
        : {}),
    };
    if (st === 'RECEIVED') {
      const missingAssessment = await fetch(`${BASE_URL}/api/batches/${createdBatch.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: msmeNegros.cookie },
        body: JSON.stringify({ status: st, temperatureC: 1.8 }),
      });
      assert.strictEqual(missingAssessment.status, 400, 'Receipt must include a loss assessment');
      assert.strictEqual((await missingAssessment.json()).code, 'INVALID_LOSS_ASSESSMENT');

      const excessiveAssessment = await fetch(`${BASE_URL}/api/batches/${createdBatch.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: msmeNegros.cookie },
        body: JSON.stringify({
          status: st,
          temperatureC: 1.8,
          spoiledKg: createdBatch.weightKg + 1,
          spoilageReason: 'Assessment exceeds the landed batch weight',
        }),
      });
      assert.strictEqual(excessiveAssessment.status, 400, 'Spoiled weight cannot exceed landed weight');
      assert.strictEqual((await excessiveAssessment.json()).code, 'INVALID_LOSS_ASSESSMENT');
    }

    const r = await fetch(`${BASE_URL}/api/batches/${createdBatch.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: msmeNegros.cookie },
      body: JSON.stringify(statusPayload),
    });
    assert.strictEqual(r.status, 200);
    const result = await r.json();
    assert.strictEqual(result.data.status, st);
    assert.strictEqual(result.thermalBreach, st === 'IN_TRANSIT');
  }

  const rollbackRes = await fetch(`${BASE_URL}/api/batches/${createdBatch.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: msmeNegros.cookie },
    body: JSON.stringify({ status: 'LANDED', temperatureC: 2.0 }),
  });
  assert.strictEqual(rollbackRes.status, 409, 'Received batches must not move back to an earlier custody stage');
  assert.strictEqual((await rollbackRes.json()).code, 'INVALID_TRANSITION');
  const receivedBatches = await fetch(`${BASE_URL}/api/batches?status=RECEIVED`, {
    headers: { Cookie: msmeNegros.cookie },
  });
  assert.strictEqual(receivedBatches.status, 200);
  const receivedBatch = (await receivedBatches.json()).data.find((batch) => batch.id === createdBatch.id);
  assert.strictEqual(receivedBatch?.status, 'RECEIVED', 'Rejected rollback must not change the stored batch status');
  const receiptLog = receivedBatch.traceLogs.find((log) => log.stage === 'RECEIVED');
  assert.strictEqual(receiptLog.spoiledKg, 3.2);
  assert.strictEqual(receiptLog.spoilageReason, 'E2E receipt assessment');

  // Verify MSME Forecast (Crab 1.5x, Oyster 1.0x, 7-day forwardSeries)
  const msmeForecastRes = await fetch(`${BASE_URL}/api/forecast?species=BLUE_SWIMMING_CRAB`, {
    headers: { Cookie: msmeNegros.cookie },
  });
  const msmeForecastJson = await msmeForecastRes.json();
  assert(msmeForecastJson.data.summary.totalProjectedYieldKg > 0);
  assert.strictEqual(msmeForecastJson.data.forwardSeries.length, 7);
  assert.strictEqual(msmeForecastJson.data.iceMultiplierLabel, '1.5x');
  console.log('   ✅ MSME cross-plant isolation, custody progression, >4°C thermal breach, and forecast verified.');

  // 4. BFAR Analyst Authority (bfar.region6)
  console.log('\n4️⃣ Testing BFAR_ANALYST Authority (bfar.region6 — Weather Control & Analytics)...');
  const bfar = await loginAs('bfar.region6');

  // Blocked from forging catches or modifying plant custody
  const bfarPostTry = await fetch(`${BASE_URL}/api/batches`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: bfar.cookie },
    body: JSON.stringify({ species: 'BLUE_SWIMMING_CRAB', weightKg: 50, boatId: 'F/B Test' }),
  });
  assert.strictEqual(bfarPostTry.status, 403);
  const bfarPatchTry = await fetch(`${BASE_URL}/api/batches/${createdBatch.id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: bfar.cookie },
    body: JSON.stringify({ status: 'RECEIVED', temperatureC: 2.0 }),
  });
  assert.strictEqual(bfarPatchTry.status, 403);

  // BFAR announces PAGASA Gale Warning -> MSME & Coop forecasts immediately halt to 0.0 kg
  const galeOnRes = await fetch(`${BASE_URL}/api/settings/simulation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: bfar.cookie },
    body: JSON.stringify({ preset: 'PAGASA_GALE_WARNING' }),
  });
  assert.strictEqual(galeOnRes.status, 200);

  const haltedMsmeForecast = await (
    await fetch(`${BASE_URL}/api/forecast?species=BLUE_SWIMMING_CRAB`, {
      headers: { Cookie: msmeNegros.cookie },
    })
  ).json();
  assert.strictEqual(haltedMsmeForecast.data.summary.totalProjectedYieldKg, 0);

  const haltedCoopForecast = await (
    await fetch(`${BASE_URL}/api/forecast?species=BLUE_SWIMMING_CRAB`, {
      headers: { Cookie: coopMag.cookie },
    })
  ).json();
  assert.strictEqual(haltedCoopForecast.data.summary.totalProjectedYieldKg, 0);

  // Restore Normal Amihan
  await fetch(`${BASE_URL}/api/settings/simulation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: bfar.cookie },
    body: JSON.stringify({ preset: 'NORMAL_AMIHAN' }),
  });

  // Also verify Free Live Open-Meteo Marine + Astronomical Lunar mode
  const liveApiRes = await fetch(`${BASE_URL}/api/settings/simulation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: bfar.cookie },
    body: JSON.stringify({ preset: 'LIVE_MARINE_API' }),
  });
  assert.strictEqual(liveApiRes.status, 200);
  const liveForecast = await (
    await fetch(`${BASE_URL}/api/forecast?species=BLUE_SWIMMING_CRAB`, {
      headers: { Cookie: msmeNegros.cookie },
    })
  ).json();
  assert.strictEqual(liveForecast.data.simulationPreset, 'LIVE_MARINE_API');
  assert.strictEqual(liveForecast.data.forwardSeries.length, 7);
  assert(liveForecast.data.liveTelemetry?.source, 'Should return liveTelemetry source');

  // Restore Normal Amihan default
  await fetch(`${BASE_URL}/api/settings/simulation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: bfar.cookie },
    body: JSON.stringify({ preset: 'NORMAL_AMIHAN' }),
  });

  // Spoilage Analytics & SMS Outbox
  const spoilageRes = await fetch(`${BASE_URL}/api/analytics/spoilage`, {
    headers: { Cookie: bfar.cookie },
  });
  assert.strictEqual(spoilageRes.status, 200);
  const spData = (await spoilageRes.json()).data;
  assert(spData.measuredBatchCount >= 1);
  assert(spData.observedSpoiledKg >= 3.2);
  assert(spData.observedSpoilageRatePct >= 0);
  assert(spData.syntheticAssessmentCount > 0, 'Seeded synthetic receipt assessments should be identified in analytics');
  assert.strictEqual(spData.aquaTraceRatePct, undefined);
  assert.strictEqual(spData.municipalDistribution.length, 4);
  const magalonaData = spData.municipalDistribution.find((entry) => entry.municipality === 'E.B. Magalona');
  const milkfishVolume = magalonaData.commodityVolumes.find((entry) => entry.code === 'MILKFISH');
  assert(milkfishVolume.totalKg >= 20, 'Analytics should include Milkfish catch volume');

  const smsRes = await fetch(`${BASE_URL}/api/sms?language=HIL`, {
    headers: { Cookie: bfar.cookie },
  });
  assert.strictEqual(smsRes.status, 200);
  assert((await smsRes.json()).data.length > 0);
  console.log('   ✅ BFAR Gale Warning broadcast, cross-role 0.0 kg halt, spoilage KPIs, and SMS outbox verified.');

  // 5. PWA Assets
  console.log('\n5️⃣ Testing PWA Assets...');
  for (const asset of ['/manifest.json', '/sw.js', '/icon.png', '/icon-512.png', '/favicon.ico']) {
    const r = await fetch(`${BASE_URL}${asset}`);
    assert.strictEqual(r.status, 200, `${asset} should return HTTP 200`);
  }
  console.log('   ✅ All PWA assets served cleanly.');

  console.log('\n🎉 ALL RBAC & END-TO-END VERIFICATION CHECKS PASSED WITH 100% SUCCESS!\n');
}

testSuite().catch((err) => {
  console.error('❌ Test Failure:', err);
  process.exit(1);
});
