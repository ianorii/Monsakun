/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint GET untuk memeriksa kesiapan server dan koneksi basis data.
 */

import { NextResponse } from 'next/server';
import { getContainer } from '@/lib/container';

export async function GET() {
  try {
    const { db } = await getContainer();
    const nowRow = await db.get('SELECT NOW() AS server_time');
    const tables = await db.all(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public'
       ORDER BY table_name ASC`
    );

    return NextResponse.json(
      {
        status: 'ok',
        database: 'connected',
        serverTime: nowRow ? nowRow.server_time : null,
        tables: tables.map((t) => t.table_name),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        status: 'error',
        database: 'disconnected',
        error: err.message,
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
