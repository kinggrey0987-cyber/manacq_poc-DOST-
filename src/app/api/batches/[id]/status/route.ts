import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();
    const {
      status,
      actor,
      location,
      temperatureC,
      iceCondition,
      remarks,
    } = body;

    const existing = await prisma.catchBatch.findUnique({
      where: { id },
      include: { cooperative: true, msme: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Catch batch not found' },
        { status: 404 }
      );
    }

    const tempNum = temperatureC !== undefined ? parseFloat(temperatureC) : (existing.temperatureC ?? 2.4);
    const targetStatus = status || existing.status;

    // Update batch status and temperature
    const updatedBatch = await prisma.catchBatch.update({
      where: { id },
      data: {
        status: targetStatus,
        temperatureC: tempNum,
        updatedAt: new Date(),
      },
    });

    // Append new TraceabilityLog entry
    const newLog = await prisma.traceabilityLog.create({
      data: {
        catchBatchId: id,
        stage: targetStatus,
        actor: actor || `${existing.msme.name} Officer`,
        location: location || (targetStatus === 'RECEIVED' ? existing.msme.name : existing.cooperative.landingDock),
        temperatureC: tempNum,
        iceCondition: iceCondition || 'Cold Chain Slurry Verified',
        remarks: remarks || `Traceability advanced to ${targetStatus}.`,
        timestamp: new Date(),
      },
    });

    // If batch reaches RECEIVED, log SMS to Cooperative Officer
    if (targetStatus === 'RECEIVED') {
      await prisma.smsNotificationLog.create({
        data: {
          recipientName: `${existing.cooperative.name} Dispatch Desk`,
          recipientPhone: existing.cooperative.contactPhone,
          role: 'Fisherfolk Coop',
          language: 'HIL',
          messageBody: `KUMPIRMASYON SANG DAKOP: Ang batch ${existing.batchCode} (${existing.weightKg}kg) nabaton na sang ${existing.msme.name} sa temperatura nga ${tempNum}°C. Ekselente nga kalidad kag wala sang pagkapano.`,
          batchCode: existing.batchCode,
          sentAt: new Date(),
        },
      });
    }

    const fullBatch = await prisma.catchBatch.findUnique({
      where: { id },
      include: {
        cooperative: true,
        msme: true,
        traceLogs: {
          orderBy: { timestamp: 'asc' },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: fullBatch,
      addedLog: newLog,
    });
  } catch (error: any) {
    console.error('Error updating status:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
