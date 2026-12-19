/*
 * Project    : Monsakun
 * Filename   : container.js
 * Programmer : Muhammad Hanif Muyassar
 * Email      : hanifmuyassar@student.upi.edu
 * Description: Menyiapkan dependensi repository dan service, sesi request, serta penanganan error API.
 */

import { NextResponse } from 'next/server';
import { createConnection } from './database';
import SessionRepository from './repositories/session.repository';
import ClassRepository from './repositories/class.repository';
import TeacherRepository from './repositories/teacher.repository';
import StudentRepository from './repositories/student.repository';
import PackRepository from './repositories/pack.repository';
import AuthService from '../services/auth.service';
import StateService from '../services/state.service';
import StudentService from '../services/student.service';
import PackService from '../services/pack.service';
import PuzzleService from '../services/puzzle.service';
import LeaderboardService from '../services/leaderboard.service';
import { AppError } from '../utils/errors';
import { getSessionIdFromCookies } from './sessionCookie';

// Pakai globalThis agar pool koneksi tidak dibuat ulang saat hot reload Next.js.
const globalForMonsakun = globalThis;

async function buildContainer() {
  const databaseUrl = process.env.DATABASE_URL || '';

  const db = await createConnection({ databaseUrl });

  const repos = {
    sessionRepo: new SessionRepository(db),
    classRepo: new ClassRepository(db),
    teacherRepo: new TeacherRepository(db),
    studentRepo: new StudentRepository(db),
    packRepo: new PackRepository(db),
  };

  const services = {
    authService: new AuthService(Object.assign({ db }, repos)),
    stateService: new StateService(Object.assign({ db }, repos)),
    studentService: new StudentService(repos),
    packService: new PackService(repos),
    puzzleService: new PuzzleService(Object.assign({ db }, repos)),
    leaderboardService: new LeaderboardService(repos),
  };

  return { db, repos, services };
}

export async function getContainer() {
  if (globalForMonsakun.__monsakunContainerPromise) {
    try {
      const existing = await globalForMonsakun.__monsakunContainerPromise;
      // Deteksi container lama jika method service baru belum tersedia setelah HMR.
      const isStale =
        !existing ||
        !existing.services ||
        !existing.services.authService ||
        typeof existing.services.authService.getTeacherProfile !== 'function' ||
        typeof existing.services.authService.updateTeacherProfile !== 'function' ||
        typeof existing.services.authService.changeTeacherPassword !== 'function';
      if (isStale) {
        globalForMonsakun.__monsakunContainerPromise = null;
      } else {
        return existing;
      }
    } catch {
      globalForMonsakun.__monsakunContainerPromise = null;
    }
  }
  globalForMonsakun.__monsakunContainerPromise = buildContainer().catch((err) => {
    globalForMonsakun.__monsakunContainerPromise = null;
    throw err;
  });
  return globalForMonsakun.__monsakunContainerPromise;
}

export async function getRequestSession() {
  const { services } = await getContainer();
  const sid = await getSessionIdFromCookies();
  const session = await services.authService.resolveSession(sid);
  return { sid, session, services };
}

export function handleApiError(err) {
  // Bungkus error terstruktur sebagai respons HTTP yang sesuai; sisanya 500.
  if (err instanceof AppError || (err && typeof err.statusCode === 'number')) {
    return NextResponse.json(
      { error: err.message, code: err.code || 'BAD_REQUEST' },
      { status: err.statusCode || 400 }
    );
  }
  console.error('[Monsakun API Error]', err);
  return NextResponse.json(
    { error: 'Terjadi kesalahan pada server.', code: 'INTERNAL_SERVER_ERROR' },
    { status: 500 }
  );
}
