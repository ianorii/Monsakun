/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint GET dan POST untuk mengambil daftar serta membuat paket soal baru.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';
import { sanitizePackForClient } from '@/utils/scoring';

export async function GET(request) {
  try {
    const { session, services } = await getRequestSession();
    const { searchParams } = new URL(request.url);
    const role = (session && session.role) || 'guest';
    const isTeacher = role === 'teacher';
    const includeDrafts = isTeacher && searchParams.get('includeDrafts') !== 'false';
    const packs = await services.packService.getPacksForClass({
      classId: searchParams.get('classId') || undefined,
      includeDrafts,
    });
    return NextResponse.json({
      packs: packs.map((p) => sanitizePackForClient(p, role)),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request) {
  try {
    const { session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const pack = await services.packService.savePack(
      Object.assign({}, body || {}, {
        session,
        id: null,
      })
    );
    return NextResponse.json({ pack }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
