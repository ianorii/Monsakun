/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint PUT dan DELETE untuk memperbarui atau menghapus paket soal berdasarkan ID.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const { session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const pack = await services.packService.savePack(
      Object.assign({}, body || {}, {
        session,
        id,
      })
    );
    return NextResponse.json({ pack });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(_request, { params }) {
  try {
    const { id } = await params;
    const { session, services } = await getRequestSession();
    const result = await services.packService.deletePack({
      session,
      packId: id,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
