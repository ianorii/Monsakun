/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint GET dan PUT untuk mengambil serta memperbarui profil akun guru.
 */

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
