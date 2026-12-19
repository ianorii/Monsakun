'use strict';

const PENALTY_PER_WRONG_ATTEMPT = 10;
const QUESTION_BASE_SCORE = 100;
const SCORE_DEDUCTION_PER_WRONG = 10;
const QUESTION_MIN_SCORE = 10;

function toBoolOrNull(value) {
  if (value === true || value === 1 || value === '1') return true;
  if (value === false || value === 0 || value === '0') return false;
  return null;
}

function parseAnswerArray(raw) {
  if (Array.isArray(raw)) {
    return raw.map((v) => (typeof v === 'number' ? v : Number(v))).filter((n) => Number.isFinite(n));
  }
  if (!raw || typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

/** Returns true only for attempts recorded under the new scoring system (`is_correct` is set). */
function isScoringAttempt(attempt) {
  if (!attempt) return false;
  return toBoolOrNull(attempt.isCorrect) !== null;
}

/** Strips answer keys and legacy correctOrder from pack payloads for non-teacher roles. */
function sanitizePackForClient(pack, role) {
  if (!pack || role === 'teacher') return pack;
  const copy = Object.assign({}, pack);
  delete copy.answerKeys;
  delete copy.correctOrder;
  if (Array.isArray(pack.questions)) {
    copy.questions = pack.questions.map((q) => {
      if (!q) return q;
      const qCopy = Object.assign({}, q);
      delete qCopy.answerKeys;
      delete qCopy.correctOrder;
      return qCopy;
    });
  }
  return copy;
}

/**
 * Single source of truth for per-pack penalty/accuracy/score calculations.
 * Derived purely from attempt records (legacy rows without `isCorrect` are ignored).
 */
function calculatePackScoring({ pack, attempts = [] }) {
  const packId = pack && pack.id ? pack.id : '';
  const questions = pack && Array.isArray(pack.questions) ? pack.questions : [];
  const totalQuestions = questions.length;
  const validQuestionIds = new Set(questions.map((q) => q.id));

  const relevantAttempts = (Array.isArray(attempts) ? attempts : [])
    .filter((a) => {
      if (!isScoringAttempt(a)) return false;
      if (packId && a.packId !== packId) return false;
      if (totalQuestions > 0 && a.questionId && !validQuestionIds.has(a.questionId)) return false;
      return Boolean(a.questionId);
    })
    .slice()
    .sort((a, b) => {
      const noDiff = (Number(a.attemptNo) || 0) - (Number(b.attemptNo) || 0);
      if (noDiff !== 0) return noDiff;
      const tsDiff = (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0);
      if (tsDiff !== 0) return tsDiff;
      return (Number(a.id) || 0) - (Number(b.id) || 0);
    });

  const byQuestion = {};
  for (const a of relevantAttempts) {
    if (!byQuestion[a.questionId]) byQuestion[a.questionId] = [];
    byQuestion[a.questionId].push(a);
  }

  let correctCount = 0;
  let firstTryCorrectCount = 0;
  let wrongAttemptsCount = 0;
  let solvedQuestionScoreSum = 0;
  let lastSolvedAt = 0;
  const extraAttemptQuestionIds = [];
  const questionStates = {};

  for (const q of questions) {
    const qAttempts = byQuestion[q.id] || [];
    const correctAttempt = qAttempts.find((a) => toBoolOrNull(a.isCorrect) === true) || null;
    const wrongCount = qAttempts.filter((a) => toBoolOrNull(a.isCorrect) === false).length;
    const isSolved = Boolean(correctAttempt);
    const firstTryCorrect = qAttempts.length > 0 && toBoolOrNull(qAttempts[0].isCorrect) === true;
    const questionScore = isSolved
      ? Math.max(QUESTION_MIN_SCORE, QUESTION_BASE_SCORE - SCORE_DEDUCTION_PER_WRONG * wrongCount)
      : null;

    wrongAttemptsCount += wrongCount;
    if (isSolved) {
      correctCount += 1;
      solvedQuestionScoreSum += questionScore;
      const solvedTs = Number(correctAttempt.createdAt) || 0;
      if (solvedTs > lastSolvedAt) lastSolvedAt = solvedTs;
    }
    if (firstTryCorrect) {
      firstTryCorrectCount += 1;
    }
    if (wrongCount > 0) {
      extraAttemptQuestionIds.push(q.id);
    }

    const lastAttempt = qAttempts.length > 0 ? qAttempts[qAttempts.length - 1] : null;
    questionStates[q.id] = {
      status: isSolved ? 'correct' : (wrongCount > 0 ? 'wrong' : 'unanswered'),
      isSolved,
      firstTryCorrect,
      wrongCount,
      attemptsCount: qAttempts.length,
      score: questionScore,
      correctAnswer: correctAttempt ? parseAnswerArray(correctAttempt.answer) : null,
      lastAnswer: lastAttempt ? parseAnswerArray(lastAttempt.answer) : null,
    };
  }

  const penalty = wrongAttemptsCount * PENALTY_PER_WRONG_ATTEMPT;
  const accuracy = totalQuestions > 0 ? Math.round((firstTryCorrectCount / totalQuestions) * 100) : 0;
  const hasAnyAttempt = relevantAttempts.length > 0;
  const isCompleted = totalQuestions > 0 && correctCount >= totalQuestions;
  const score = isCompleted
    ? Math.max(QUESTION_MIN_SCORE, Math.min(QUESTION_BASE_SCORE, Math.round(solvedQuestionScoreSum / totalQuestions)))
    : null;
  const status = isCompleted
    ? 'Selesai'
    : hasAnyAttempt
      ? 'Sedang mengerjakan'
      : 'Belum mulai';

  return {
    packId,
    totalQuestions,
    correctCount,
    firstTryCorrectCount,
    wrongAttemptsCount,
    penalty,
    accuracy,
    score,
    status,
    isCompleted,
    completedAt: isCompleted ? (lastSolvedAt || null) : null,
    extraAttemptQuestionIds,
    questionStates,
  };
}

/** Aggregates scoring across all packs that a student has completed (`Selesai`). */
function calculateOverallScoring({ packs = [], attempts = [] }) {
  const packResults = (Array.isArray(packs) ? packs : []).map((pack) =>
    calculatePackScoring({ pack, attempts })
  );
  const completed = packResults.filter((r) => r.isCompleted);
  const totalScore = completed.reduce((sum, r) => sum + (Number.isFinite(r.score) ? r.score : 0), 0);
  const totalPenalty = completed.reduce((sum, r) => sum + r.penalty, 0);
  const avgAccuracy = completed.length > 0
    ? Math.round(completed.reduce((sum, r) => sum + r.accuracy, 0) / completed.length)
    : null;
  const lastCompletedAt = completed.reduce((max, r) => {
    const ts = Number(r.completedAt) || 0;
    return ts > max ? ts : max;
  }, 0) || null;

  return {
    completedPacksCount: completed.length,
    totalScore,
    totalPenalty,
    avgAccuracy,
    lastCompletedAt,
    packResults,
  };
}

/** Ranking comparator: higher score -> lower penalty -> earlier completion -> name A-Z. */
function compareRankingRows(a, b) {
  if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
  if ((a.penalty || 0) !== (b.penalty || 0)) return (a.penalty || 0) - (b.penalty || 0);
  const aDone = Number(a.completedAt) || Infinity;
  const bDone = Number(b.completedAt) || Infinity;
  if (aDone !== bDone) return aDone - bDone;
  return String(a.name || '').localeCompare(String(b.name || ''), 'id', { sensitivity: 'base' });
}

module.exports = {
  PENALTY_PER_WRONG_ATTEMPT,
  QUESTION_BASE_SCORE,
  SCORE_DEDUCTION_PER_WRONG,
  QUESTION_MIN_SCORE,
  isScoringAttempt,
  sanitizePackForClient,
  calculatePackScoring,
  calculateOverallScoring,
  compareRankingRows,
};
