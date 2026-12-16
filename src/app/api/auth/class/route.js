import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';
import { attachSessionCookieHeader } from '@/lib/sessionCookie';

export async function PUT(request) {
  try {
    const { sid, session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const { classId } = body || {};
    const updatedSession = await services.authService.setActiveClass({ sid, session, classId });
    const res = NextResponse.json({ session: updatedSession });
    return attachSessionCookieHeader(res, updatedSession.sid);
  } catch (err) {
    return handleApiError(err);
  }
}
