import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import prisma from './prisma';
import { SessionUser, UserRole, Municipality } from './types';

export const SESSION_COOKIE_NAME = 'aquatrace_session';
const AUTH_SECRET = process.env.AUTH_SECRET || (
  process.env.NODE_ENV === 'production'
    ? ''
    : 'aquatrace-dost-chmsu-local-poc-secret-2026'
);
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(plain: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(plain, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

interface TokenPayload {
  userId: string;
  role: UserRole;
  exp: number;
}

export function createSessionToken(userId: string, role: UserRole): string {
  if (!AUTH_SECRET) throw new Error('AUTH_SECRET is required in production.');
  const payload: TokenPayload = {
    userId,
    role,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  try {
    if (!AUTH_SECRET) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encodedPayload, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', AUTH_SECRET)
      .update(encodedPayload)
      .digest('base64url');

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload.userId || !payload.exp || !payload.role || Date.now() > payload.exp) return null;
    if (!['COOPERATIVE_OFFICER', 'MSME_OPERATOR', 'BFAR_ANALYST'].includes(payload.role)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = verifySessionToken(token);
    if (!payload) return null;

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: {
        cooperative: true,
        msme: true,
      },
    });

    if (!user) return null;

    return {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role as UserRole,
      municipality: (user.municipality as Municipality | null) ?? null,
      cooperativeId: user.cooperativeId,
      cooperative: user.cooperative
        ? {
            id: user.cooperative.id,
            code: user.cooperative.code,
            name: user.cooperative.name,
            municipality: user.cooperative.municipality as Municipality,
            landingDock: user.cooperative.landingDock,
            contactPhone: user.cooperative.contactPhone,
          }
        : null,
      msmeId: user.msmeId,
      msme: user.msme
        ? {
            id: user.msme.id,
            code: user.msme.code,
            name: user.msme.name,
            municipality: user.msme.municipality as Municipality,
            facilityType: user.msme.facilityType,
            contactPhone: user.msme.contactPhone,
            contactEmail: user.msme.contactEmail,
          }
        : null,
    };
  } catch {
    return null;
  }
}

export async function requireAuth(
  allowedRoles?: UserRole[]
): Promise<{ user: SessionUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }> {
  const user = await getSessionUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Authentication required. Please sign in.' },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      errorResponse: NextResponse.json(
        {
          success: false,
          error: `Access denied. Role '${user.role}' is not authorized for this action.`,
        },
        { status: 403 }
      ),
    };
  }

  return { user };
}
