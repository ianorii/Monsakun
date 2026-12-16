import path from 'node:path';
import { NextResponse } from 'next/server';
import { createDatabase } from './database';
import { seedIfEmpty } from './seed';
import SessionRepository from './repositories/session.repository';
import ClassRepository from './repositories/class.repository';
import TeacherRepository from './repositories/teacher.repository';
import StudentRepository from './repositories/student.repository';
import PackRepository from './repositories/pack.repository';
import MetaRepository from './repositories/meta.repository';
import AuthService from '../services/auth.service';
import StateService from '../services/state.service';
import StudentService from '../services/student.service';
import PackService from '../services/pack.service';
import PuzzleService from '../services/puzzle.service';
import LeaderboardService from '../services/leaderboard.service';
import { AppError } from '../utils/errors';
import { getSessionIdFromCookies } from './sessionCookie';

const globalForMonsakun = globalThis;

async function buildContainer() {
  const rootDir = process.cwd();
  const dbPath = process.env.MONSAKUN_DB_PATH || path.join(rootDir, 'data', 'monsakun.db');
  const databaseUrl = process.env.DATABASE_URL || '';

  const db = await createDatabase({ dbPath, databaseUrl });
  await seedIfEmpty(db);

  const repos = {
    sessionRepo: new SessionRepository(db),
    classRepo: new ClassRepository(db),
    teacherRepo: new TeacherRepository(db),
    studentRepo: new StudentRepository(db),
    packRepo: new PackRepository(db),
    metaRepo: new MetaRepository(db),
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
  if (!globalForMonsakun.__monsakunContainerPromise) {
    globalForMonsakun.__monsakunContainerPromise = buildContainer().catch((err) => {
      globalForMonsakun.__monsakunContainerPromise = null;
      throw err;
    });
  }
  return globalForMonsakun.__monsakunContainerPromise;
}

export async function getRequestSession() {
  const { services } = await getContainer();
  const sid = await getSessionIdFromCookies();
  const session = await services.authService.resolveSession(sid);
  return { sid, session, services };
}

export function handleApiError(err) {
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
