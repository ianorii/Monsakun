/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint GET untuk mengambil data peringkat siswa per kelas atau per paket soal.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function GET(request) {
  try {
    const { session, services } = await getRequestSession();
    const { searchParams } = new URL(request.url);
    const rawPack = searchParams.get('packId') || searchParams.get('paket') || 'all';
    const packId = rawPack === 'semua' ? 'all' : rawPack;
    const rows = await services.leaderboardService.getLeaderboard({
      session,
      classId: searchParams.get('classId') || searchParams.get('kelas') || '',
      packId,
    });
    return NextResponse.json({ leaderboard: rows });
  } catch (err) {
    return handleApiError(err);
  }
}
