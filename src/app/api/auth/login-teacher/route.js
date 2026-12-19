/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint POST untuk autentikasi login guru dan pemasangan cookie sesi.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';
import { attachSessionCookieHeader } from '@/lib/sessionCookie';

export async function POST(request) {
  try {
    const { sid, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const { email, password } = body || {};
    const result = await services.authService.loginTeacher({ sid, email, password });
    const res = NextResponse.json({ session: result.session, teacher: result.teacher });
    return attachSessionCookieHeader(res, result.session.sid);
  } catch (err) {
    return handleApiError(err);
  }
}
