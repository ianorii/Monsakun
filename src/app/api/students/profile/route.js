/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint PUT untuk memperbarui data profil siswa yang sedang masuk.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function PUT(request) {
  try {
    const { sid, session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const result = await services.authService.updateStudentProfile({
      sid: sid || (session && session.sid),
      session,
      name: body && body.name,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
