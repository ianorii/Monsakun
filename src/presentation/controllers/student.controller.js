'use strict';

/**
 * Layer 1 (Presentation): HTTP controller for student roster, approvals, avatars, and notes.
 */
function createStudentController({ studentService }) {
  return {
    async listStudents(req, res, next) {
      try {
        const students = await studentService.listStudents({
          session: req.session,
          classId: req.query.classId,
          status: req.query.status
        });
        res.json({ students });
      } catch (err) {
        next(err);
      }
    },

    async addStudent(req, res, next) {
      try {
        const { classId, name, pin } = req.body || {};
        const student = await studentService.addApprovedStudent({
          session: req.session,
          classId,
          name,
          pin
        });
        res.status(201).json({ student });
      } catch (err) {
        next(err);
      }
    },

    async joinClass(req, res, next) {
      try {
        const { classCode } = req.body || {};
        const student = await studentService.joinClass({
          session: req.session,
          classCode
        });
        res.json({ student });
      } catch (err) {
        next(err);
      }
    },

    async updateStatus(req, res, next) {
      try {
        const student = await studentService.updateApprovalStatus({
          session: req.session,
          studentId: req.params.id,
          status: (req.body && req.body.status) || '',
          classId: (req.body && req.body.classId) || ''
        });
        res.json({ student });
      } catch (err) {
        next(err);
      }
    },

    async updateNote(req, res, next) {
      try {
        const student = await studentService.updateTeacherNote({
          session: req.session,
          studentId: req.params.id,
          note: (req.body && req.body.note) || ''
        });
        res.json({ student });
      } catch (err) {
        next(err);
      }
    },

    async updateAvatar(req, res, next) {
      try {
        const { avatarType, avatarSrc, avatarBg } = req.body || {};
        const student = await studentService.updateAvatar({
          session: req.session,
          studentId: req.params.id,
          avatarType,
          avatarSrc,
          avatarBg
        });
        res.json({ student });
      } catch (err) {
        next(err);
      }
    }
  };
}

module.exports = createStudentController;
