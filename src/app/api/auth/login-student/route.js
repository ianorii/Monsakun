import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';
import { attachSessionCookieHeader } from '@/lib/sessionCookie';

export async function POST(request) {
  try {
    const { sid, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const { username, password, classCode, name, pin } = body || {};
    const result = await services.authService.loginStudent({ sid, username, password, classCode, name, pin });
    const res = NextResponse.json({ session: result.session, student: result.student });
    return attachSessionCookieHeader(res, result.session.sid);
  } catch (err) {
    return handleApiError(err);
  }
}
