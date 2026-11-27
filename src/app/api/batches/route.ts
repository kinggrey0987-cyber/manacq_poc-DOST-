import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const species = searchParams.get('species');
    const municipality = searchParams.get('municipality');
    const status = searchParams.get('status');
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : 100;

    const where: any = {};
    if (species && species !== 'ALL') where.species = species;
    if (municipality && municipality !== 'ALL') where.dockMunicipality = municipality;
    if (status && status !== 'ALL') where.status = status;

    const batches = await prisma.catchBatch.findMany({
      where,
      orderBy: { loggedAt: 'desc' },
      take: limit,
      include: {
        cooperative: true,
        msme: true,
        traceLogs: {
          orderBy: { timestamp: 'asc' },
        },
      },
    });

    return NextResponse.json({ success: true, data: batches });
  } catch (error: any) {
    console.error('Error fetching batches:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      species,
      weightKg,
      grade = 'GRADE_A',
      boatId,
      dockMunicipality = 'E.B. Magalona',
      notes,
      harvestDate,
    } = body;

    if (!species || !weightKg || !boatId || !dockMunicipality) {
      return NextResponse.json(
        { success: false, error: 'Missing required catch fields (species, weightKg, boatId, dockMunicipality)' },
        { status: 400 }
      );
    }

    const weight = parseFloat(weightKg);
    const isCrab = species === 'BLUE_SWIMMING_CRAB';

    // Find Cooperative and MSME for this municipality
    const coop = await prisma.cooperative.findFirst({
      where: { municipality: dockMunicipality },
    });
    const msme = await prisma.processingMSME.findFirst({
      where: { municipality: dockMunicipality },
    }) || await prisma.processingMSME.findFirst();

    if (!coop || !msme) {
      return NextResponse.json(
        { success: false, error: 'Cooperative or MSME not found for municipality' },
        { status: 400 }
      );
    }

    const dateStr = harvestDate || new Date().toISOString().split('T')[0];
    const codePrefix = coop.code.replace('COOP-', '');
    const randomSeq = Math.floor(100 + Math.random() * 900);
    const batchCode = `AQ-${dateStr.replace(/-/g, '').slice(2)}-${codePrefix}-${randomSeq}`;

    // Ice slurry formulas (1.5x for crab, 1.0x for oyster)
    const iceSlurryKg = parseFloat((weight * (isCrab ? 1.5 : 1.0)).toFixed(1));
    const coldBoxes = Math.ceil(weight / 25);

    const newBatch = await prisma.catchBatch.create({
      data: {
        batchCode,
        species,
        weightKg: weight,
        grade,
        boatId,
        cooperativeId: coop.id,
        msmeId: msme.id,
        dockMunicipality,
        status: 'LANDED',
        iceSlurryKg,
        coldBoxes,
        temperatureC: 2.4,
        notes: notes || `Direct dock intake at ${coop.landingDock}`,
        harvestDate: dateStr,
        loggedAt: new Date(),
        syncedFromOffline: false,
      },
    });

    // Create Initial Traceability Log (LANDED)
    await prisma.traceabilityLog.create({
      data: {
        catchBatchId: newBatch.id,
        stage: 'LANDED',
        actor: `${coop.name} Landing Officer`,
        location: coop.landingDock,
        temperatureC: 4.2,
        iceCondition: 'Sub-4°C Seawater Ice Slurry (1:1.5 ratio)',
        remarks: `Batch landed and weighed at ${weight}kg. Inspected: ${grade}.`,
        timestamp: new Date(),
      },
    });

    // Log Automated SMS Alert to Assigned MSME in SmsNotificationLog
    const localName = isCrab ? 'Kasag' : 'Talaba';
    await prisma.smsNotificationLog.create({
      data: {
        recipientName: `${msme.name} (Logistics Desk)`,
        recipientPhone: msme.contactPhone,
        role: 'MSME Processor',
        language: 'EN',
        messageBody: `AQUATRACE INTAKE: New batch ${batchCode} (${weight}kg ${localName}, ${grade}) landed at ${coop.landingDock}. Required Ice Slurry: ${iceSlurryKg}kg, Cold Boxes: ${coldBoxes}x 50L.`,
        batchCode,
        sentAt: new Date(),
      },
    });

    const fullBatch = await prisma.catchBatch.findUnique({
      where: { id: newBatch.id },
      include: {
        cooperative: true,
        msme: true,
        traceLogs: true,
      },
    });

    return NextResponse.json({ success: true, data: fullBatch }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating batch:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
