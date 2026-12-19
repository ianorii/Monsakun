/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint POST untuk memulai sesi mode demo tanpa akun terdaftar.
 */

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
