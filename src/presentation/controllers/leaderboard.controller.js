'use strict';

/**
 * Layer 1 (Presentation): HTTP controller for weekly and per-pack class leaderboards.
 */
function createLeaderboardController({ leaderboardService }) {
  return {
    async getLeaderboard(req, res, next) {
      try {
        const rows = await leaderboardService.getLeaderboard({
          session: req.session,
          classId: req.query.classId || (req.session && req.session.classId) || '2A',
          packId: req.query.packId || 'weekly'
        });
        res.json({ leaderboard: rows });
      } catch (err) {
        next(err);
      }
    }
  };
}

module.exports = createLeaderboardController;
