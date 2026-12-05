import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { apiError, serverError } from '@/lib/apiErrors';
import { parseLimit, text } from '@/lib/validation';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;
  const { user } = auth;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const role = searchParams.get('role');
    const language = searchParams.get('language');
    const limit = parseLimit(searchParams.get('limit'));
    if (limit === null) return apiError('Limit must be an integer between 1 and 500.', 400, 'INVALID_LIMIT');

    const where: any = {};

    // Scope SMS visibility by RBAC role
    if (user.role === 'COOPERATIVE_OFFICER') {
      where.AND = [
        { role: 'Fisherfolk Coop' },
        {
          OR: [
            { batchCode: null },
            { batch: { cooperativeId: user.cooperativeId || '' } },
          ],
        },
      ];
    } else if (user.role === 'MSME_OPERATOR') {
      where.AND = [
        { role: 'MSME Processor' },
        {
          OR: [
            { batchCode: null },
            { batch: { msmeId: user.msmeId || '' } },
          ],
        },
      ];
    } else {
      if (role && role !== 'ALL') where.role = role;
    }

    if (language && language !== 'ALL') where.language = language;

    if (search && search.trim()) {
      const q = search.trim();
      const searchCond = {
        OR: [
          { recipientName: { contains: q } },
          { recipientPhone: { contains: q } },
          { messageBody: { contains: q } },
          { batchCode: { contains: q } },
        ],
      };
      where.AND = where.AND ? [...where.AND, searchCond] : [searchCond];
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
  } catch (error: unknown) {
    return serverError(error, 'Unable to fetch SMS logs.');
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth(['BFAR_ANALYST']);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const { recipientName, recipientPhone, role, language = 'EN', messageBody, batchCode } = body;

    if (!text(recipientName, 160) || !text(recipientPhone, 40) || !text(messageBody, 1000)) {
      return apiError('Recipient name, phone, and message are required.', 400, 'INVALID_SMS');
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
  } catch (error: unknown) {
    return serverError(error, 'Unable to create SMS log.');
  }
}
