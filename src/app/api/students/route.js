/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint GET dan POST untuk daftar siswa kelas dan penambahan siswa oleh guru.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function GET(request) {
  try {
    const { session, services } = await getRequestSession();
    const { searchParams } = new URL(request.url);
    const students = await services.studentService.listStudents({
      session,
      classId: searchParams.get('classId') || undefined,
      status: searchParams.get('status') || undefined,
    });
    return NextResponse.json({ students });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request) {
  try {
    const { session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const { classId, name, pin } = body || {};
    const student = await services.studentService.addApprovedStudent({
      session,
      classId,
      name,
      pin,
    });
    return NextResponse.json({ student }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
