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
