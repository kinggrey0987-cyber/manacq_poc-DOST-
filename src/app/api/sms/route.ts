import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const role = searchParams.get('role');
    const language = searchParams.get('language');
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : 100;

    const where: any = {};
    if (role && role !== 'ALL') where.role = role;
    if (language && language !== 'ALL') where.language = language;

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { recipientName: { contains: q } },
        { recipientPhone: { contains: q } },
        { messageBody: { contains: q } },
        { batchCode: { contains: q } },
      ];
    }

    const logs = await prisma.smsNotificationLog.findMany({
      where,
      orderBy: { sentAt: 'desc' },
      take: limit,
      include: {
        batch: true,
      },
    });

    return NextResponse.json({ success: true, data: logs });
  } catch (error: any) {
    console.error('Error fetching SMS logs:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { recipientName, recipientPhone, role, language = 'EN', messageBody, batchCode } = body;

    if (!recipientName || !recipientPhone || !messageBody) {
      return NextResponse.json({ success: false, error: 'Missing required SMS fields' }, { status: 400 });
    }

    const created = await prisma.smsNotificationLog.create({
      data: {
        recipientName,
        recipientPhone,
        role: role || 'MSME Processor',
        language,
        messageBody,
        batchCode: batchCode || null,
        sentAt: new Date(),
      },
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
