import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { apiError, serverError } from '@/lib/apiErrors';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const presetSetting = await prisma.systemSetting.findUnique({
      where: { key: 'simulation_preset' },
    });
    const galeSetting = await prisma.systemSetting.findUnique({
      where: { key: 'gale_warning_override' },
    });

    const preset = presetSetting?.value || 'NORMAL_AMIHAN';
    const isGale = galeSetting?.value === 'true' || preset === 'PAGASA_GALE_WARNING';

    return NextResponse.json({
      success: true,
      preset,
      isGaleWarning: isGale,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth(['BFAR_ANALYST']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const { preset } = body; // 'NORMAL_AMIHAN' | 'SPRING_TIDE_FULL_MOON' | 'PAGASA_GALE_WARNING'

    if (!['NORMAL_AMIHAN', 'SPRING_TIDE_FULL_MOON', 'PAGASA_GALE_WARNING', 'LIVE_MARINE_API'].includes(preset)) {
      return apiError('Unsupported simulation preset.', 400, 'INVALID_PRESET');
    }

    const isGale = preset === 'PAGASA_GALE_WARNING';

    await prisma.systemSetting.upsert({
      where: { key: 'simulation_preset' },
      update: { value: preset },
      create: { key: 'simulation_preset', value: preset },
    });

    await prisma.systemSetting.upsert({
      where: { key: 'gale_warning_override' },
      update: { value: isGale ? 'true' : 'false' },
      create: { key: 'gale_warning_override', value: isGale ? 'true' : 'false' },
    });

    // If Gale Warning is triggered, generate Emergency SMS broadcasts to Cooperatives and MSMEs
    if (isGale) {
      const coops = await prisma.cooperative.findMany();
      for (const coop of coops) {
        await prisma.smsNotificationLog.create({
          data: {
            recipientName: `${coop.name} Emergency Desk`,
            recipientPhone: coop.contactPhone,
            role: 'Fisherfolk Coop',
            language: 'HIL',
            messageBody: `PELIGRO SA DAGAT: PAGASA GALE WARNING #3 sa Northern Negros Corridor. Ginadilian ang pagpalawod sang magagmay nga sakayan. Ang harvest forecast ginpauntat (Ws = 0.00). Kaluwasan sang mangingisda ang prayoridad!`,
            batchCode: null,
            sentAt: new Date(),
          },
        });
      }

      const msmes = await prisma.processingMSME.findMany();
      for (const msme of msmes) {
        await prisma.smsNotificationLog.create({
          data: {
            recipientName: `${msme.name} Operations Desk`,
            recipientPhone: msme.contactPhone,
            role: 'MSME Processor',
            language: 'EN',
            messageBody: `PAGASA GALE WARNING OVERRIDE ACTIVE: Coastal marine harvest forecasts halted to 0.0 kg for Northern Negros corridor. Cold storage logistics placed on standby.`,
            batchCode: null,
            sentAt: new Date(),
          },
        });
      }
    } else {
      // Normal or Spring tide: Log all-clear SMS
      await prisma.smsNotificationLog.create({
        data: {
          recipientName: 'Northern Negros Marine Advisory Dispatch',
          recipientPhone: '+63 922 555 0000',
          role: 'BFAR Inspector',
          language: 'EN',
          messageBody: `WEATHER NORMALIZED: Condition switched to ${preset}. Normal sea conditions and predictive harvest forecasting restored across all landing ports.`,
          batchCode: null,
          sentAt: new Date(),
        },
      });
    }

    return NextResponse.json({
      success: true,
      preset,
      isGaleWarning: isGale,
      message: `Environment simulation preset updated to ${preset}.`,
    });
  } catch (error: unknown) {
    return serverError(error, 'Unable to update simulation preset.');
  }
}
