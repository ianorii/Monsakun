/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint POST untuk mengakhiri sesi pengguna dan menghapus cookie sesi.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';
import { clearSessionCookieHeader } from '@/lib/sessionCookie';

export async function POST() {
  try {
    const { sid, services } = await getRequestSession();
    const session = await services.authService.logout({ sid });
    const res = NextResponse.json({ session });
    return clearSessionCookieHeader(res);
  } catch (err) {
    return handleApiError(err);
  }
}
