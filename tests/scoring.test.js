'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  PENALTY_PER_WRONG_ATTEMPT,
  QUESTION_BASE_SCORE,
  SCORE_DEDUCTION_PER_WRONG,
  QUESTION_MIN_SCORE,
  calculatePackScoring,
  calculateOverallScoring,
  compareRankingRows,
} = require('../src/utils/scoring');

function makePack(id, count) {
  return {
    id,
    questions: Array.from({ length: count }, (_, i) => ({ id: `${id}_q${i + 1}` })),
  };
}

function makeAttempts(packId, wrongCounts, { solveAll = true, baseTs = 1000 } = {}) {
  const attempts = [];
  let idCounter = 1;
  wrongCounts.forEach((wrongs, idx) => {
    const qId = `${packId}_q${idx + 1}`;
    let attemptNo = 1;
    for (let w = 0; w < wrongs; w += 1) {
      attempts.push({
        id: idCounter++,
        packId,
        questionId: qId,
        attemptNo: attemptNo++,
        isCorrect: false,
        createdAt: baseTs + idCounter,
      });
    }
    if (solveAll) {
      attempts.push({
        id: idCounter++,
        packId,
        questionId: qId,
        attemptNo,
        isCorrect: true,
        createdAt: baseTs + idCounter,
      });
    }
  });
  return attempts;
}

test('constants match expected scoring specification', () => {
  assert.equal(PENALTY_PER_WRONG_ATTEMPT, 10);
  assert.equal(QUESTION_BASE_SCORE, 100);
  assert.equal(SCORE_DEDUCTION_PER_WRONG, 10);
  assert.equal(QUESTION_MIN_SCORE, 10);
});

test('10-question pack: 8 first-try, 1 wrong x1, 1 wrong x2 -> score 97, penalty 30, accuracy 80', () => {
  const pack = makePack('p1', 10);
  const attempts = makeAttempts('p1', [0, 0, 0, 0, 0, 0, 0, 0, 1, 2]);
  const res = calculatePackScoring({ pack, attempts });

  assert.equal(res.isCompleted, true);
  assert.equal(res.status, 'Selesai');
  assert.equal(res.score, 97);
  assert.equal(Number.isInteger(res.score), true);
  assert.equal(res.penalty, 30);
  assert.equal(res.accuracy, 80);
});

test('question with 20 wrong attempts floors at QUESTION_MIN_SCORE (10)', () => {
  const pack = makePack('p2', 1);
  const attempts = makeAttempts('p2', [20]);
  const res = calculatePackScoring({ pack, attempts });

  assert.equal(res.isCompleted, true);
  assert.equal(res.questionStates.p2_q1.score, 10);
  assert.equal(res.score, 10);
  assert.equal(res.penalty, 200);
  assert.equal(res.accuracy, 0);
});

test('average ending in .5 rounds up to nearest integer', () => {
  const pack = makePack('p3', 2);
  // Q1: 0 wrong (100), Q2: 1 wrong (90) -> avg 95
  // For .5: 2 questions with 100 and 90? No, use 4 questions: 100, 100, 90, 80 -> 92.5 -> 93
  const pack4 = makePack('p4', 4);
  const attempts = makeAttempts('p4', [0, 0, 1, 2]);
  const res = calculatePackScoring({ pack: pack4, attempts });

  assert.equal(res.score, 93);
  assert.equal(Number.isInteger(res.score), true);

  // Sanity check 2-question pack
  const res2 = calculatePackScoring({ pack, attempts: makeAttempts('p3', [0, 1]) });
  assert.equal(res2.score, 95);
});

test('incomplete pack returns score null with provisional penalty and accuracy', () => {
  const pack = makePack('p5', 2);
  const attempts = [
    { id: 1, packId: 'p5', questionId: 'p5_q1', attemptNo: 1, isCorrect: false, createdAt: 100 },
    { id: 2, packId: 'p5', questionId: 'p5_q1', attemptNo: 2, isCorrect: true, createdAt: 200 },
  ];
  const res = calculatePackScoring({ pack, attempts });

  assert.equal(res.isCompleted, false);
  assert.equal(res.status, 'Sedang mengerjakan');
  assert.equal(res.score, null);
  assert.equal(res.questionStates.p5_q1.score, 90);
  assert.equal(res.questionStates.p5_q2.score, null);
  assert.equal(res.penalty, 10);
  assert.equal(res.accuracy, 0);
});

test('legacy negative case (40% accuracy, 12 wrong attempts) never produces <= 0 score', () => {
  const pack = makePack('p6', 5);
  // 2 first-try correct (40% accuracy), 3 solved after 4 wrong each (12 wrong -> penalty 120)
  const attempts = makeAttempts('p6', [0, 0, 4, 4, 4]);
  const res = calculatePackScoring({ pack, attempts });

  assert.equal(res.isCompleted, true);
  assert.equal(res.accuracy, 40);
  assert.equal(res.penalty, 120);
  // (100 + 100 + 60 + 60 + 60) / 5 = 76
  assert.equal(res.score, 76);
  assert.ok(res.score >= QUESTION_MIN_SCORE);
});

test('calculateOverallScoring sums only completed packs and returns 0 when none completed', () => {
  const p1 = makePack('p1', 2);
  const p2 = makePack('p2', 2);
  const noneDone = calculateOverallScoring({
    packs: [p1, p2],
    attempts: makeAttempts('p1', [3, 3], { solveAll: false }),
  });
  assert.equal(noneDone.completedPacksCount, 0);
  assert.equal(noneDone.totalScore, 0);

  const oneDone = calculateOverallScoring({
    packs: [p1, p2],
    attempts: [
      ...makeAttempts('p1', [0, 1]), // (100 + 90)/2 = 95
      ...makeAttempts('p2', [5, 5], { solveAll: false }),
    ],
  });
  assert.equal(oneDone.completedPacksCount, 1);
  assert.equal(oneDone.totalScore, 95);
});

test('compareRankingRows sorts by higher score, lower penalty, earlier completion', () => {
  const rows = [
    { name: 'C', score: 90, penalty: 10, completedAt: 500 },
    { name: 'B', score: 90, penalty: 10, completedAt: 300 },
    { name: 'D', score: 90, penalty: 20, completedAt: 100 },
    { name: 'A', score: 95, penalty: 50, completedAt: 999 },
  ];
  rows.sort(compareRankingRows);
  assert.deepEqual(rows.map((r) => r.name), ['A', 'B', 'C', 'D']);
});
