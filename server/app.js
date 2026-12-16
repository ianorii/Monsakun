'use strict';

const path = require('node:path');
const express = require('express');

// Layer 3: Data Access
const { createDatabase } = require('./data/database');
const { seedIfEmpty } = require('./data/seed');
const SessionRepository = require('./data/repositories/session.repository');
const ClassRepository = require('./data/repositories/class.repository');
const TeacherRepository = require('./data/repositories/teacher.repository');
const StudentRepository = require('./data/repositories/student.repository');
const PackRepository = require('./data/repositories/pack.repository');
const MetaRepository = require('./data/repositories/meta.repository');

// Layer 2: Business Logic
const AuthService = require('./business/services/auth.service');
const StateService = require('./business/services/state.service');
const StudentService = require('./business/services/student.service');
const PackService = require('./business/services/pack.service');
const PuzzleService = require('./business/services/puzzle.service');
const LeaderboardService = require('./business/services/leaderboard.service');

// Layer 1: Presentation
const { attachSession, enforceHtmlPageRBAC } = require('./presentation/middleware/auth.middleware');
const errorHandler = require('./presentation/middleware/error.middleware');
const createAuthController = require('./presentation/controllers/auth.controller');
const createStudentController = require('./presentation/controllers/student.controller');
const createPackController = require('./presentation/controllers/pack.controller');
const createLeaderboardController = require('./presentation/controllers/leaderboard.controller');
const createStateController = require('./presentation/controllers/state.controller');
const createApiRouter = require('./presentation/routes/api.routes');

/**
 * Composition Root wiring the 3-Layered Monsakun Architecture:
 * Data Access Layer -> Business Logic Layer -> Presentation Layer.
 */
async function createMonsakunApp(options = {}) {
  const publicRoot = options.publicRoot || path.resolve(__dirname, '..');
  const dbPath = options.dbPath || path.join(publicRoot, 'data', 'monsakun.db');
  const databaseUrl = options.databaseUrl !== undefined ? options.databaseUrl : (process.env.DATABASE_URL || '');

  // 1. Initialize Data Access Layer (Supabase PostgreSQL if databaseUrl is set, else local SQLite)
  const db = await createDatabase({ dbPath, databaseUrl });
  await seedIfEmpty(db);

  const repos = {
    sessionRepo: new SessionRepository(db),
    classRepo: new ClassRepository(db),
    teacherRepo: new TeacherRepository(db),
    studentRepo: new StudentRepository(db),
    packRepo: new PackRepository(db),
    metaRepo: new MetaRepository(db)
  };

  // 2. Wire Business Logic Layer Services
  const services = {
    authService: new AuthService(Object.assign({ db }, repos)),
    stateService: new StateService(Object.assign({ db }, repos)),
    studentService: new StudentService(repos),
    packService: new PackService(repos),
    puzzleService: new PuzzleService(Object.assign({ db }, repos)),
    leaderboardService: new LeaderboardService(repos)
  };

  // 3. Wire Presentation Layer Controllers, Middleware & Routes
  const controllers = {
    authController: createAuthController(services),
    studentController: createStudentController(services),
    packController: createPackController(services),
    leaderboardController: createLeaderboardController(services),
    stateController: createStateController({ stateService: services.stateService, publicRoot })
  };

  const app = express();
  app.use(express.json({ limit: '3mb' }));
  app.use(attachSession(services.authService));

  // REST API endpoints
  app.use('/api', createApiRouter(controllers));

  // HTML Presentation with RBAC enforcement and fresh SQLite state hydration
  app.use(enforceHtmlPageRBAC);
  app.use(controllers.stateController.serveHtmlWithState);

  // Static frontend assets (Vite bundle + public/images), blocking direct exposure of server source/DB files
  app.use((req, res, next) => {
    const p = req.path || '';
    if (
      p.startsWith('/server') ||
      p.startsWith('/src') ||
      p.startsWith('/client') ||
      p.startsWith('/data') ||
      p.startsWith('/design-mockups') ||
      p.startsWith('/node_modules') ||
      p.startsWith('/tests') ||
      p === '/server.js' ||
      p.startsWith('/package') ||
      p.startsWith('/vite.config') ||
      p.startsWith('/tailwind.config') ||
      p.startsWith('/postcss.config')
    ) {
      return res.status(404).send('Not found');
    }
    return next();
  });

  app.use('/assets', express.static(path.join(publicRoot, 'dist', 'assets'), {
    extensions: false,
    dotfiles: 'ignore'
  }));

  app.use('/images', express.static(path.join(publicRoot, 'public', 'images'), {
    extensions: false,
    dotfiles: 'ignore'
  }));

  app.use(express.static(path.join(publicRoot, 'public'), {
    extensions: false,
    dotfiles: 'ignore',
    index: false
  }));

  app.use(errorHandler);

  return { app, db, repos, services };
}

module.exports = {
  createMonsakunApp
};
