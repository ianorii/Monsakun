import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function PUT(request) {
  try {
    const { sid, session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const result = await services.authService.changeTeacherPassword({
      sid: sid || (session && session.sid),
      session,
      currentPassword: body && body.currentPassword,
      newPassword: body && body.newPassword,
      confirmPassword: body && body.confirmPassword,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
