'use strict';

const express = require('express');

/**
 * Layer 1 (Presentation): Registers REST API routes and maps each endpoint to its controller.
 */
function createApiRouter({ authController, studentController, packController, leaderboardController, stateController }) {
  const router = express.Router();

  // Application bootstrap & hydrated state
  router.get('/state', stateController.getState);
  router.get('/bootstrap.js', stateController.getBootstrapScript);

  // Auth & session
  router.get('/auth/session', authController.getSession);
  router.post('/auth/login-student', authController.loginStudent);
  router.post('/auth/register-student', authController.registerStudent);
  router.post('/auth/login-teacher', authController.loginTeacher);
  router.post('/auth/register-teacher', authController.registerTeacher);
  router.post('/auth/demo', authController.enterDemo);
  router.post('/auth/logout', authController.logout);
  router.put('/auth/class', authController.setActiveClass);

  // Students
  router.get('/students', studentController.listStudents);
  router.post('/students', studentController.addStudent);
  router.post('/students/join-class', studentController.joinClass);
  router.patch('/students/:id/status', studentController.updateStatus);
  router.put('/students/:id/note', studentController.updateNote);
  router.put('/students/:id/avatar', studentController.updateAvatar);

  // Story packs & puzzle attempts
  router.get('/packs', packController.listPacks);
  router.post('/packs', packController.createPack);
  router.put('/packs/:id', packController.updatePack);
  router.delete('/packs/:id', packController.deletePack);
  router.post('/packs/:id/attempt', packController.evaluateAttempt);

  // Leaderboards
  router.get('/leaderboard', leaderboardController.getLeaderboard);

  return router;
}

module.exports = createApiRouter;
