import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { apiError, serverError } from '@/lib/apiErrors';
import { isQualityGrade, isSpecies, parseLimit, positiveNumber, validDateString, text } from '@/lib/validation';
import { getCommodity } from '@/lib/commodities';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;
  const { user } = auth;

  try {
    const { searchParams } = new URL(request.url);
    const species = searchParams.get('species');
    const municipality = searchParams.get('municipality');
    const status = searchParams.get('status');
    const limit = parseLimit(searchParams.get('limit'));
    if (limit === null) return apiError('Limit must be an integer between 1 and 500.', 400, 'INVALID_LIMIT');

    const where: any = {};
    if (species && species !== 'ALL' && !isSpecies(species)) return apiError('Unsupported species.', 400, 'INVALID_SPECIES');
    if (status && status !== 'ALL' && !['LANDED', 'PRE_CHILLED', 'IN_TRANSIT', 'RECEIVED'].includes(status)) return apiError('Unsupported status.', 400, 'INVALID_STATUS');
    if (species && species !== 'ALL') where.species = species;
    if (status && status !== 'ALL') where.status = status;

    // Strict Role & Facility Scoping
    if (user.role === 'COOPERATIVE_OFFICER') {
      if (!user.cooperativeId) {
        return NextResponse.json({ success: true, data: [] });
      }
      where.cooperativeId = user.cooperativeId;
    } else if (user.role === 'MSME_OPERATOR') {
      if (!user.msmeId) {
        return NextResponse.json({ success: true, data: [] });
      }
      where.msmeId = user.msmeId;
    } else {
      // BFAR_ANALYST can filter any municipality
      if (municipality && municipality !== 'ALL') where.dockMunicipality = municipality;
    }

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
  } catch (error: unknown) {
    return serverError(error, 'Unable to fetch batches.');
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth(['COOPERATIVE_OFFICER']);
  if (auth.errorResponse) return auth.errorResponse;
  const { user } = auth;

  try {
    const body = await request.json();
    const {
      species,
      weightKg,
      grade = 'GRADE_A',
      boatId,
      notes,
      harvestDate,
    } = body;

    const weight = positiveNumber(weightKg);
    if (!isSpecies(species) || weight === null || !text(boatId, 120)) return apiError('Species, positive weight, and boat ID are required.', 400, 'INVALID_BATCH');
    if (!isQualityGrade(grade)) return apiError('Unsupported quality grade.', 400, 'INVALID_GRADE');
    if (harvestDate !== undefined && !validDateString(harvestDate)) return apiError('Harvest date must be YYYY-MM-DD.', 400, 'INVALID_DATE');

    // Enforce municipality & cooperative strictly from authenticated officer profile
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
        { success: false, error: 'No partnered MSME found for municipality.' },
        { status: 400 }
      );
    }

    const commodity = getCommodity(species);
    const dateStr = harvestDate || new Date().toISOString().split('T')[0];
    const codePrefix = coop.code.replace('COOP-', '');
    const randomSeq = Math.floor(100 + Math.random() * 900);
    const batchCode = `AQ-${dateStr.replace(/-/g, '').slice(2)}-${codePrefix}-${randomSeq}`;

    const iceSlurryKg = parseFloat((weight * commodity.iceMultiplier).toFixed(1));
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
        dockMunicipality: coop.municipality,
        status: 'LANDED',
        iceSlurryKg,
        coldBoxes,
        temperatureC: 2.4,
        notes: text(notes, 500) || commodity.defaultNotes || `Direct dock intake at ${coop.landingDock}`,
        harvestDate: dateStr,
        loggedAt: new Date(),
        syncedFromOffline: false,
        loggedByUserId: user.id,
      },
    });

    await prisma.traceabilityLog.create({
      data: {
        catchBatchId: newBatch.id,
        stage: 'LANDED',
        actor: `${user.fullName} (${coop.name})`,
        location: coop.landingDock,
        temperatureC: 4.2,
        iceCondition: `Seawater ice slurry estimate: ${commodity.iceMultiplier.toFixed(1)} kg per kg catch${commodity.demoOnly ? ' (POC demo only)' : ''}`,
        remarks: `Batch landed and weighed at ${weight}kg. Inspected: ${grade}.`,
        timestamp: new Date(),
      },
    });

    await prisma.smsNotificationLog.create({
      data: {
        recipientName: `${msme.name} (Logistics Desk)`,
        recipientPhone: msme.contactPhone,
        role: 'MSME Processor',
        language: 'EN',
        messageBody: `${commodity.demoOnly ? 'AQUATRACE POC DEMO INTAKE' : 'AQUATRACE INTAKE'}: New batch ${batchCode} (${weight}kg ${commodity.localName}, ${grade}) landed at ${coop.landingDock}. ${commodity.demoOnly ? 'Illustrative ice estimate only; not operational guidance. ' : ''}Ice estimate: ${iceSlurryKg}kg, Cold Boxes: ${coldBoxes}x 50L.`,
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
  } catch (error: unknown) {
    return serverError(error, 'Unable to create batch.');
  }
}
