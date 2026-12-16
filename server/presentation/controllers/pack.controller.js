'use strict';

/**
 * Layer 1 (Presentation): HTTP controller for story packs CRUD and puzzle attempt evaluation.
 */
function createPackController({ packService, puzzleService }) {
  return {
    async listPacks(req, res, next) {
      try {
        const isTeacher = req.session && req.session.role === 'teacher';
        const includeDrafts = isTeacher && req.query.includeDrafts !== 'false';
        const packs = await packService.getPacksForClass({
          classId: req.query.classId,
          includeDrafts
        });
        res.json({ packs });
      } catch (err) {
        next(err);
      }
    },

    async createPack(req, res, next) {
      try {
        const pack = await packService.savePack(Object.assign({}, req.body || {}, {
          session: req.session,
          id: null
        }));
        res.status(201).json({ pack });
      } catch (err) {
        next(err);
      }
    },

    async updatePack(req, res, next) {
      try {
        const pack = await packService.savePack(Object.assign({}, req.body || {}, {
          session: req.session,
          id: req.params.id
        }));
        res.json({ pack });
      } catch (err) {
        next(err);
      }
    },

    async deletePack(req, res, next) {
      try {
        const result = await packService.deletePack({
          session: req.session,
          packId: req.params.id
        });
        res.json(result);
      } catch (err) {
        next(err);
      }
    },

    async evaluateAttempt(req, res, next) {
      try {
        const { slots, attemptsCount, elapsedSec, isDemo, isPreview } = req.body || {};
        const result = await puzzleService.evaluateAttempt({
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
