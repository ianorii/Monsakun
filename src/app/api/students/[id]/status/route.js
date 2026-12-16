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
