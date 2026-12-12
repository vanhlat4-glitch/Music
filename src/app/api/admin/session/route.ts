import { NextResponse } from 'next/server';
import { ADMIN_SECURITY_HEADERS } from '@/lib/admin-security';
import { getVerifiedAdmin } from '@/lib/admin-auth';

export async function GET() {
  const verified = await getVerifiedAdmin();
  if (!verified) {
    return NextResponse.json(
      { authenticated: false },
      { status: 200, headers: ADMIN_SECURITY_HEADERS },
    );
  }
  return NextResponse.json(
    {
      authenticated: true,
      session: {
        email: verified.session.sub,
        issuedAt: new Date(verified.session.iat * 1000).toISOString(),
        expiresAt: new Date(verified.session.exp * 1000).toISOString(),
        ip: verified.ip,
      },
    },
    { status: 200, headers: ADMIN_SECURITY_HEADERS },
  );
}
