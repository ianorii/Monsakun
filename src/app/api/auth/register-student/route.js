/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint POST untuk pendaftaran akun siswa baru beserta pembuatan sesi.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';
import { attachSessionCookieHeader } from '@/lib/sessionCookie';

export async function POST(request) {
  try {
    const { sid, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const { name, username, password } = body || {};
    const result = await services.authService.registerStudent({ sid, name, username, password });
    const res = NextResponse.json({ session: result.session, student: result.student }, { status: 201 });
    return attachSessionCookieHeader(res, result.session.sid);
  } catch (err) {
    return handleApiError(err);
  }
}
