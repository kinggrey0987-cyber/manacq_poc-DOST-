import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(['MSME_OPERATOR']);
  if (auth.errorResponse) return auth.errorResponse;
  const { user } = auth;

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

    // Strict plant ownership isolation
    if (existing.msmeId !== user.msmeId) {
      return NextResponse.json(
        {
          success: false,
          error: `Access denied. This batch belongs to ${existing.msme.name}, not your assigned MSME facility.`,
        },
        { status: 403 }
      );
    }

    const tempNum = temperatureC !== undefined ? parseFloat(temperatureC) : (existing.temperatureC ?? 2.4);
    const targetStatus = status || existing.status;

    const isColdStage =
      targetStatus === 'PRE_CHILLED' ||
      targetStatus === 'IN_TRANSIT' ||
      targetStatus === 'RECEIVED';
    const isThermalBreach = isColdStage && tempNum > 4.0;

    const baseRemarks = remarks || `Traceability advanced to ${targetStatus}.`;
    const finalRemarks = isThermalBreach
      ? `${baseRemarks} [THERMAL BREACH ALERT: ${tempNum.toFixed(1)}°C exceeds 4.0°C cold-chain threshold]`
      : baseRemarks;

    await prisma.catchBatch.update({
      where: { id },
      data: {
        status: targetStatus,
        temperatureC: tempNum,
        updatedAt: new Date(),
      },
    });

    const newLog = await prisma.traceabilityLog.create({
      data: {
        catchBatchId: id,
        stage: targetStatus,
        actor: actor || `${user.fullName} (${existing.msme.name})`,
        location:
          location ||
          (targetStatus === 'RECEIVED' ? existing.msme.name : existing.cooperative.landingDock),
        temperatureC: tempNum,
        iceCondition: isThermalBreach
          ? `${iceCondition || 'Ice Check'} (THERMAL BREACH >4°C)`
          : iceCondition || 'Cold Chain Slurry Verified',
        remarks: finalRemarks,
        timestamp: new Date(),
      },
    });

    if (isThermalBreach) {
      await prisma.smsNotificationLog.create({
        data: {
          recipientName: `${existing.msme.name} QA Alert`,
          recipientPhone: existing.msme.contactPhone,
          role: 'MSME Processor',
          language: 'EN',
          messageBody: `SPOILAGE RISK ALERT: Batch ${existing.batchCode} (${existing.weightKg}kg) recorded ${tempNum.toFixed(1)}°C at ${targetStatus} stage (above 4.0°C limit). Replenish seawater ice slurry immediately.`,
          batchCode: existing.batchCode,
          sentAt: new Date(),
        },
      });
    }

    if (targetStatus === 'RECEIVED') {
      await prisma.smsNotificationLog.create({
        data: {
          recipientName: `${existing.cooperative.name} Dispatch Desk`,
          recipientPhone: existing.cooperative.contactPhone,
          role: 'Fisherfolk Coop',
          language: 'HIL',
          messageBody: isThermalBreach
            ? `PAHIBALO SA KALIDAD: Ang batch ${existing.batchCode} (${existing.weightKg}kg) nabaton sa ${existing.msme.name} apang may mataas nga temperatura (${tempNum.toFixed(1)}°C). Dugangan dayon ang yelo.`
            : `KUMPIRMASYON SANG DAKOP: Ang batch ${existing.batchCode} (${existing.weightKg}kg) nabaton na sang ${existing.msme.name} sa temperatura nga ${tempNum.toFixed(1)}°C. Ekselente nga kalidad kag wala sang pagkapano.`,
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
      thermalBreach: isThermalBreach,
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
