import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function GET(request) {
  try {
    const { session, services } = await getRequestSession();
    const { searchParams } = new URL(request.url);
    const rows = await services.leaderboardService.getLeaderboard({
      session,
      classId: searchParams.get('classId') || (session && session.classId) || '2A',
      packId: searchParams.get('packId') || 'weekly',
    });
    return NextResponse.json({ leaderboard: rows });
  } catch (err) {
    return handleApiError(err);
  }
}
