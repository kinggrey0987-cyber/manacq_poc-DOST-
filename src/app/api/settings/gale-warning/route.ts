import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: 'gale_warning_override' },
    });
    return NextResponse.json({
      success: true,
      active: setting?.value === 'true',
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
    const active = Boolean(body.active);

    const preset = active ? 'PAGASA_GALE_WARNING' : 'NORMAL_AMIHAN';

    await prisma.systemSetting.upsert({
      where: { key: 'simulation_preset' },
      update: { value: preset },
      create: { key: 'simulation_preset', value: preset },
    });

    await prisma.systemSetting.upsert({
      where: { key: 'gale_warning_override' },
      update: { value: active ? 'true' : 'false' },
      create: { key: 'gale_warning_override', value: active ? 'true' : 'false' },
    });

    if (active) {
      await prisma.smsNotificationLog.create({
        data: {
          recipientName: 'Northern Negros Coastal Fleet (SMS Broadcast)',
          recipientPhone: '+63 917 555 9999',
          role: 'Fisherfolk Coop',
          language: 'HIL',
          messageBody: 'PELIGRO SA DAGAT: PAGASA Gale Warning #3 ginpatuman. Ginadilian ang pagpalawod. Ang harvest forecast ginpauntat sa 0.0 kg.',
          batchCode: null,
          sentAt: new Date(),
        },
      });
    } else {
      await prisma.smsNotificationLog.create({
        data: {
          recipientName: 'Northern Negros Coastal Fleet (SMS Broadcast)',
          recipientPhone: '+63 917 555 9999',
          role: 'Fisherfolk Coop',
          language: 'EN',
          messageBody: 'WEATHER ADVISORY: PAGASA Gale Warning lifted. Coastal waters safe for seacraft navigation. Harvest forecasting resumed.',
          batchCode: null,
          sentAt: new Date(),
        },
      });
    }

    return NextResponse.json({
      success: true,
      active,
      preset,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
