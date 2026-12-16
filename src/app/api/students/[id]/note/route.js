import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const { session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const student = await services.studentService.updateTeacherNote({
      session,
      studentId: id,
      note: (body && body.note) || '',
    });
    return NextResponse.json({ student });
  } catch (err) {
    return handleApiError(err);
  }
}
