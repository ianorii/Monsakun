/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint POST untuk mereset seluruh progres siswa pada satu paket soal.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function POST(_request, { params }) {
  try {
    const { id } = await params;
    const { session, services } = await getRequestSession();
    const result = await services.packService.resetPackProgress({
      session,
      packId: id,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
