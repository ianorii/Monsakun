import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function POST(request, { params }) {
  try {
    const { id } = await params;
    const { session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const { questionId, slots, attemptsCount, elapsedSec, isDemo, isPreview } = body || {};
    const result = await services.puzzleService.evaluateAttempt({
      session,
      packId: id,
      questionId: questionId || undefined,
      slotCardIds: slots,
      attemptsCount,
      elapsedSec,
      isDemo: Boolean(isDemo),
      isPreview: Boolean(isPreview),
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
