import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { CatchBatchItem } from '@/lib/types';
import { requireAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAuth(['COOPERATIVE_OFFICER']);
  if (auth.errorResponse) return auth.errorResponse;
  const { user } = auth;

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

    const coop = user.cooperativeId
      ? await prisma.cooperative.findUnique({ where: { id: user.cooperativeId } })
      : null;

    if (!coop) {
      return NextResponse.json(
        { success: false, error: 'Authenticated officer is not assigned to a cooperative.' },
        { status: 403 }
      );
    }

    const msme =
      (await prisma.processingMSME.findFirst({
        where: { municipality: coop.municipality },
      })) || (await prisma.processingMSME.findFirst());

    if (!msme) {
      return NextResponse.json(
        { success: false, error: 'No partnered MSME found for cooperative.' },
        { status: 400 }
      );
    }

    let syncedCount = 0;
    const errors: string[] = [];

    for (const item of batches) {
      try {
        const isCrab = item.species === 'BLUE_SWIMMING_CRAB';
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
            loggedByUserId: user.id,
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
            dockMunicipality: coop.municipality,
            status: 'LANDED',
            iceSlurryKg,
            coldBoxes,
            temperatureC: item.temperatureC ?? 2.4,
            notes: item.notes
              ? `${item.notes} [Synced from Offline IDB Queue]`
              : '[Synced from Offline IDB Queue]',
            harvestDate: item.harvestDate || new Date().toISOString().split('T')[0],
            loggedAt: item.loggedAt ? new Date(item.loggedAt) : new Date(),
            syncedFromOffline: true,
            loggedByUserId: user.id,
          },
        });

        const existingLogs = await prisma.traceabilityLog.findMany({
          where: { catchBatchId: created.id },
        });

        if (existingLogs.length === 0) {
          await prisma.traceabilityLog.create({
            data: {
              catchBatchId: created.id,
              stage: 'LANDED',
              actor: `${user.fullName} (${coop.name})`,
              location: coop.landingDock,
              temperatureC: item.temperatureC ?? 2.4,
              iceCondition: 'Sub-4°C Seawater Slurry',
              remarks: 'Offline dock catch successfully synced to SQLite server database.',
              timestamp: item.loggedAt ? new Date(item.loggedAt) : new Date(),
            },
          });
        }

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
