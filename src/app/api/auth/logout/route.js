import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';
import { clearSessionCookieHeader } from '@/lib/sessionCookie';

export async function POST() {
  try {
    const { sid, services } = await getRequestSession();
    const session = await services.authService.logout({ sid });
    const res = NextResponse.json({ session });
    return clearSessionCookieHeader(res);
  } catch (err) {
    return handleApiError(err);
  }
}
