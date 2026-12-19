/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint PUT untuk memperbarui avatar atau foto profil siswa.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const { session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const { avatarType, avatarSrc, avatarBg } = body || {};
    const student = await services.studentService.updateAvatar({
      session,
      studentId: id,
      avatarType,
      avatarSrc,
      avatarBg,
    });
    return NextResponse.json({ student });
  } catch (err) {
    return handleApiError(err);
  }
}
