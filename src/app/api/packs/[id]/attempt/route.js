/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint POST untuk mengirim dan menilai percobaan jawaban siswa pada paket soal.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function POST(request, { params }) {
  try {
    const { id } = await params;
    const { session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const { questionId, slots, elapsedSec, isDemo, isPreview } = body || {};
    const result = await services.puzzleService.evaluateAttempt({
      session,
      packId: id,
      questionId: questionId || undefined,
      slotCardIds: slots,
      elapsedSec,
      isDemo: Boolean(isDemo),
      isPreview: Boolean(isPreview),
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
