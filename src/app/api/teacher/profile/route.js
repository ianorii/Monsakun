import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function GET() {
  try {
    const { session, services } = await getRequestSession();
    const result = await services.authService.getTeacherProfile(session);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request) {
  try {
    const { sid, session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const result = await services.authService.updateTeacherProfile({
      sid: sid || (session && session.sid),
      session,
      name: body && body.name,
      classLabel: body && body.classLabel,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
