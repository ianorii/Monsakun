import { NextResponse } from 'next/server';
import { getRequestSession, handleApiError } from '@/lib/container';

export async function POST(request) {
  try {
    const { session, services } = await getRequestSession();
    const body = await request.json().catch(() => ({}));
    const { classCode } = body || {};
    const student = await services.studentService.joinClass({ session, classCode });
    return NextResponse.json({ student });
  } catch (err) {
    return handleApiError(err);
  }
}
