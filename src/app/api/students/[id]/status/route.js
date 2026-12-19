/*
 * Project    : Monsakun
 * Filename   : route.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Endpoint PATCH dan DELETE untuk persetujuan keanggotaan atau pengeluaran siswa dari kelas.
 */

import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const { session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const student = await services.studentService.updateApprovalStatus({
      session,
      studentId: id,
      status: (body && body.status) || '',
      classId: (body && body.classId) || '',
    });
    return NextResponse.json({ student });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const { session, services } = await getRequestSession();
    const url = new URL(request.url);
    const body = await request.json().catch(() => ({}));
    const classId = url.searchParams.get('classId') || (body && body.classId) || '';
    const student = await services.studentService.removeFromClass({
      session,
      studentId: id,
      classId,
    });
    return NextResponse.json({ ok: true, student });
  } catch (err) {
    return handleApiError(err);
  }
}
