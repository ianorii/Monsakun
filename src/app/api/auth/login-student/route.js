/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint POST untuk autentikasi login siswa dan pemasangan cookie sesi.
 */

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
