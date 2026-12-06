import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { apiError, serverError } from '@/lib/apiErrors';
import { isBatchStatus, finiteNumber, text } from '@/lib/validation';
import { isAllowedStatusTransition } from '@/lib/batchStateMachine';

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
      spoiledKg,
      spoilageReason,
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

    if (!isBatchStatus(status || existing.status)) return apiError('Unsupported batch status.', 400, 'INVALID_STATUS');
    const tempNum = temperatureC !== undefined ? finiteNumber(temperatureC) : (existing.temperatureC ?? 2.4);
    if (tempNum === null || tempNum < -20 || tempNum > 60) return apiError('Temperature must be a valid value between -20°C and 60°C.', 400, 'INVALID_TEMPERATURE');
    const targetStatus = status || existing.status;
    if (!isAllowedStatusTransition(existing.status as any, targetStatus as any)) return apiError(`Invalid status transition from ${existing.status} to ${targetStatus}.`, 409, 'INVALID_TRANSITION');

    let receiptAssessment: { spoiledKg: number; reason: string } | null = null;
    if (targetStatus === 'RECEIVED') {
      const spoiledKgValue = finiteNumber(spoiledKg);
      const reason = text(spoilageReason, 300);
      if (spoiledKgValue === null || spoiledKgValue < 0 || spoiledKgValue > existing.weightKg) {
        return apiError('Enter a spoiled or rejected weight between 0 and the landed batch weight.', 400, 'INVALID_LOSS_ASSESSMENT');
      }
      if (!reason) {
        return apiError('A receipt inspection note is required, including when no spoilage is observed.', 400, 'MISSING_LOSS_REASON');
      }
      receiptAssessment = { spoiledKg: spoiledKgValue, reason };
    }

    const isColdStage =
      targetStatus === 'PRE_CHILLED' ||
      targetStatus === 'IN_TRANSIT' ||
      targetStatus === 'RECEIVED';
    const isThermalBreach = isColdStage && tempNum > 4.0;

    const baseRemarks = text(remarks, 500) || `Traceability advanced to ${targetStatus}.`;
    const finalRemarks = isThermalBreach
      ? `${baseRemarks} [THERMAL BREACH ALERT: ${tempNum.toFixed(1)}°C exceeds 4.0°C cold-chain threshold]`
      : baseRemarks;

    const transitionTime = new Date();
    const newLog = await prisma.$transaction(async (tx) => {
      await tx.catchBatch.update({
        where: { id },
        data: {
          status: targetStatus,
          temperatureC: tempNum,
          updatedAt: transitionTime,
        },
      });

      const createdLog = await tx.traceabilityLog.create({
        data: {
          catchBatchId: id,
          stage: targetStatus,
          actor: `${user.fullName} (${existing.msme.name})`,
          location:
            text(location, 160) ||
            (targetStatus === 'RECEIVED' ? existing.msme.name : existing.cooperative.landingDock),
          temperatureC: tempNum,
          iceCondition: isThermalBreach
            ? `${text(iceCondition, 160) || 'Ice Check'} (THERMAL BREACH >4°C)`
            : text(iceCondition, 160) || 'Cold Chain Slurry Verified',
          remarks: finalRemarks,
          ...(receiptAssessment
            ? {
                spoiledKg: receiptAssessment.spoiledKg,
                spoilageReason: receiptAssessment.reason,
              }
            : {}),
          timestamp: transitionTime,
        },
      });

      if (isThermalBreach) {
        await tx.smsNotificationLog.create({
          data: {
            recipientName: `${existing.msme.name} QA Alert`,
            recipientPhone: existing.msme.contactPhone,
            role: 'MSME Processor',
            language: 'EN',
            messageBody: `SPOILAGE RISK ALERT: Batch ${existing.batchCode} (${existing.weightKg}kg) recorded ${tempNum.toFixed(1)}°C at ${targetStatus} stage (above 4.0°C limit). Replenish seawater ice slurry immediately.`,
            batchCode: existing.batchCode,
            sentAt: transitionTime,
          },
        });
      }

      if (targetStatus === 'RECEIVED') {
        await tx.smsNotificationLog.create({
          data: {
            recipientName: `${existing.cooperative.name} Dispatch Desk`,
            recipientPhone: existing.cooperative.contactPhone,
            role: 'Fisherfolk Coop',
            language: 'HIL',
            messageBody: isThermalBreach
              ? `PAHIBALO SA KALIDAD: Ang batch ${existing.batchCode} (${existing.weightKg}kg) nabaton sa ${existing.msme.name} apang may mataas nga temperatura (${tempNum.toFixed(1)}°C). Dugangan dayon ang yelo.`
              : receiptAssessment && receiptAssessment.spoiledKg > 0
              ? `KUMPIRMASYON SANG DAKOP: Ang batch ${existing.batchCode} nabaton sa ${existing.msme.name}. ${receiptAssessment.spoiledKg.toFixed(1)}kg ang gin-report nga spoiled ukon gin-reject.`
              : `KUMPIRMASYON SANG DAKOP: Ang batch ${existing.batchCode} (${existing.weightKg}kg) nabaton na sang ${existing.msme.name} sa temperatura nga ${tempNum.toFixed(1)}°C. Wala sang spoilage nga nakita sa inspeksyon.`,
            batchCode: existing.batchCode,
            sentAt: transitionTime,
          },
        });
      }

      return createdLog;
    });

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
  } catch (error: unknown) {
    return serverError(error, 'Unable to update batch status.');
  }
}
