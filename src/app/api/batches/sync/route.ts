import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { CatchBatchItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const batches: CatchBatchItem[] = body.batches || [];

    if (!Array.isArray(batches) || batches.length === 0) {
      return NextResponse.json({
        success: true,
        syncedCount: 0,
        message: 'No offline batches to synchronize.',
      });
    }

    let syncedCount = 0;
    const errors: string[] = [];

    // Preload coops and msmes
    const coops = await prisma.cooperative.findMany();
    const msmes = await prisma.processingMSME.findMany();

    for (const item of batches) {
      try {
        const isCrab = item.species === 'BLUE_SWIMMING_CRAB';
        const muni = item.dockMunicipality || 'E.B. Magalona';
        const coop = coops.find((c) => c.municipality === muni) || coops[0];
        const msme = msmes.find((m) => m.municipality === muni) || msmes[0];

        const weight = item.weightKg || 40.0;
        const iceSlurryKg = parseFloat((weight * (isCrab ? 1.5 : 1.0)).toFixed(1));
        const coldBoxes = Math.ceil(weight / 25);

        const created = await prisma.catchBatch.upsert({
          where: { batchCode: item.batchCode },
          update: {
            weightKg: weight,
            grade: item.grade || 'GRADE_A',
            status: item.status || 'LANDED',
            iceSlurryKg,
            coldBoxes,
            temperatureC: item.temperatureC ?? 2.4,
            syncedFromOffline: true,
            updatedAt: new Date(),
          },
          create: {
            batchCode: item.batchCode,
            species: item.species,
            weightKg: weight,
            grade: item.grade || 'GRADE_A',
            boatId: item.boatId || 'F/B Municipal Co-op',
            cooperativeId: coop.id,
            msmeId: msme.id,
            dockMunicipality: muni,
            status: item.status || 'LANDED',
            iceSlurryKg,
            coldBoxes,
            temperatureC: item.temperatureC ?? 2.4,
            notes: item.notes ? `${item.notes} [Synced from Offline IDB Queue]` : '[Synced from Offline IDB Queue]',
            harvestDate: item.harvestDate || new Date().toISOString().split('T')[0],
            loggedAt: item.loggedAt ? new Date(item.loggedAt) : new Date(),
            syncedFromOffline: true,
          },
        });

        // Add trace log if not present
        const existingLogs = await prisma.traceabilityLog.findMany({
          where: { catchBatchId: created.id },
        });

        if (existingLogs.length === 0) {
          await prisma.traceabilityLog.create({
            data: {
              catchBatchId: created.id,
              stage: 'LANDED',
              actor: `${coop.name} Dock Officer`,
              location: coop.landingDock,
              temperatureC: item.temperatureC ?? 2.4,
              iceCondition: 'Sub-4°C Seawater Slurry',
              remarks: 'Offline dock catch successfully synced to SQLite server database.',
              timestamp: item.loggedAt ? new Date(item.loggedAt) : new Date(),
            },
          });
        }

        // Add SMS log
        await prisma.smsNotificationLog.create({
          data: {
            recipientName: `${msme.name} (Offline Catch Intake)`,
            recipientPhone: msme.contactPhone,
            role: 'MSME Processor',
            language: 'EN',
            messageBody: `AQUATRACE SYNC: Offline batch ${item.batchCode} (${weight}kg ${isCrab ? 'Kasag' : 'Talaba'}) uploaded from ${coop.landingDock}. Ice Slurry: ${iceSlurryKg}kg, Cold Boxes: ${coldBoxes}.`,
            batchCode: item.batchCode,
            sentAt: new Date(),
          },
        });

        syncedCount++;
      } catch (err: any) {
        console.error(`Error syncing batch ${item.batchCode}:`, err);
        errors.push(`Batch ${item.batchCode}: ${err.message}`);
      }
    }

    return NextResponse.json({
      success: errors.length === 0,
      syncedCount,
      failedCount: errors.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error: any) {
    console.error('Offline sync error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Sync failed' },
      { status: 500 }
    );
  }
}
