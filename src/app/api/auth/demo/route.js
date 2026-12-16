import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';
import { attachSessionCookieHeader } from '@/lib/sessionCookie';

export async function POST() {
  try {
    const { sid, services } = await getRequestSession();
    const result = await services.authService.enterDemo({ sid });
    const res = NextResponse.json({ session: result.session });
    return attachSessionCookieHeader(res, result.session.sid);
  } catch (err) {
    return handleApiError(err);
  }
}
