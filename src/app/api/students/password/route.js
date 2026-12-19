/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint PUT untuk mengganti kata sandi akun siswa yang sedang masuk.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function PUT(request) {
  try {
    const { sid, session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const result = await services.authService.changeStudentPassword({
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
