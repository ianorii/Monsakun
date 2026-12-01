'use strict';

const { setSessionCookie, clearSessionCookie } = require('../middleware/auth.middleware');

/**
 * Layer 1 (Presentation): HTTP controller for authentication and session class context.
 */
function createAuthController({ authService }) {
  return {
    getSession(req, res) {
      res.json({ session: req.session });
    },

    loginStudent(req, res, next) {
      try {
        const { username, password, classCode, name, pin } = req.body || {};
        const result = authService.loginStudent({ sid: req.sid, username, password, classCode, name, pin });
        setSessionCookie(res, result.session.sid);
        res.json({ session: result.session, student: result.student });
      } catch (err) {
        next(err);
      }
    },

    registerStudent(req, res, next) {
      try {
        const { name, username, password } = req.body || {};
        const result = authService.registerStudent({ sid: req.sid, name, username, password });
        setSessionCookie(res, result.session.sid);
        res.status(201).json({ session: result.session, student: result.student });
      } catch (err) {
        next(err);
      }
    },

    loginTeacher(req, res, next) {
      try {
        const { email, password } = req.body || {};
        const result = authService.loginTeacher({ sid: req.sid, email, password });
        setSessionCookie(res, result.session.sid);
        res.json({ session: result.session, teacher: result.teacher });
      } catch (err) {
        next(err);
      }
    },

    registerTeacher(req, res, next) {
      try {
        const { name, email, password } = req.body || {};
        const result = authService.registerTeacher({ sid: req.sid, name, email, password });
        setSessionCookie(res, result.session.sid);
        res.status(201).json({ session: result.session, teacher: result.teacher });
      } catch (err) {
        next(err);
      }
    },

    enterDemo(req, res, next) {
      try {
        const result = authService.enterDemo({ sid: req.sid });
        setSessionCookie(res, result.session.sid);
        res.json({ session: result.session });
      } catch (err) {
        next(err);
      }
    },

    logout(req, res, next) {
      try {
        const session = authService.logout({ sid: req.sid });
        clearSessionCookie(res);
        res.json({ session });
      } catch (err) {
        next(err);
      }
    },

    setActiveClass(req, res, next) {
      try {
        const { classId } = req.body || {};
        const session = authService.setActiveClass({
          sid: req.sid,
          session: req.session,
          classId
        });
        setSessionCookie(res, session.sid);
        res.json({ session });
      } catch (err) {
        next(err);
      }
    }
  };
}

module.exports = createAuthController;
