'use strict';

/**
 * Layer 1 (Presentation): HTTP controller for story packs CRUD and puzzle attempt evaluation.
 */
function createPackController({ packService, puzzleService }) {
  return {
    listPacks(req, res, next) {
      try {
        const isTeacher = req.session && req.session.role === 'teacher';
        const includeDrafts = isTeacher && req.query.includeDrafts !== 'false';
        const packs = packService.getPacksForClass({
          classId: req.query.classId,
          includeDrafts
        });
        res.json({ packs });
      } catch (err) {
        next(err);
      }
    },

    createPack(req, res, next) {
      try {
        const pack = packService.savePack(Object.assign({}, req.body || {}, {
          session: req.session,
          id: null
        }));
        res.status(201).json({ pack });
      } catch (err) {
        next(err);
      }
    },

    updatePack(req, res, next) {
      try {
        const pack = packService.savePack(Object.assign({}, req.body || {}, {
          session: req.session,
          id: req.params.id
        }));
        res.json({ pack });
      } catch (err) {
        next(err);
      }
    },

    deletePack(req, res, next) {
      try {
        const result = packService.deletePack({
          session: req.session,
          packId: req.params.id
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    evaluateAttempt(req, res, next) {
      try {
        const { slots, attemptsCount, elapsedSec, isDemo, isPreview } = req.body || {};
        const result = puzzleService.evaluateAttempt({
          session: req.session,
          packId: req.params.id,
          slotCardIds: slots,
          attemptsCount,
          elapsedSec,
          isDemo: Boolean(isDemo),
          isPreview: Boolean(isPreview)
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  };
}

module.exports = createPackController;
