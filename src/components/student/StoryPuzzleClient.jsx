/*
 * Project    : Monsakun
 * Filename   : StoryPuzzleClient.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Menjalankan antarmuka interaktif penyusunan soal cerita matematika, evaluasi, dan umpan balik.
 */

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import StudentAvatar from '@/components/common/StudentAvatar';
import { useMonsakun } from '@/context/MonsakunContext';
import { getActiveStudentClassId, getMembershipStatus } from '@/utils/monsakunHelpers';
import {
  PENALTY_PER_WRONG_ATTEMPT,
  calculatePackScoring,
  compareRankingRows,
} from '@/utils/scoring';

const LEGACY_SLOT_LABELS = [
  'Kartu 1 · Keadaan awal',
  'Kartu 2 · Perubahan',
  'Kartu 3 · Pertanyaan',
];

const DEMO_PACK = {
  id: 'demo_1',
  title: 'Soal Demo · Pengurangan',
  status: 'Siap',
  questions: [
    {
      id: 'demo_1_q1',
      orderNo: 1,
      eq: '8 − 3 = ?',
      pattern: 'Pengurangan diambil (a - b = ?)',
      instruction: 'Susun 3 kartu cerita yang cocok dengan 8 − 3 = ?',
      hint: 'Mulai dari jumlah jeruk awal (8), lalu yang diambil (3), dan akhiri dengan pertanyaan sisa jeruk.',
      options: [
        'Di piring ada 8 buah jeruk.',
        'Adik mengambil 3 buah jeruk untuk bekal.',
        'Berapa sisa buah jeruk di piring sekarang?',
        'Ibu membeli 3 buah jeruk lagi.',
        'Berapa jeruk yang dimakan adik?',
      ],
      answerKeys: [[1, 2, 3]],
    },
  ],
};

function getTimestamp() {
  return Date.now();
}

function renderEquation(eq) {
  const str = String(eq || '—');
  const idx = str.indexOf('?');
  if (idx === -1) return str;
  return (
    <>
      {str.slice(0, idx)}
      <span className="inline-block bg-primary-container border-[3px] border-ink rounded-md px-3">?</span>
      {str.slice(idx + 1)}
    </>
  );
}

function createEmptySlots(slotCount) {
  return Array.from({ length: Math.max(1, slotCount) }, () => null);
}

function shuffleArray(items) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function mapQuestionToPuzzle(pk, q, qIdx, totalQ) {
  const isNewFormat = Array.isArray(q.options) && q.options.length > 0;
  return {
    id: q.id || `${pk.id}_q${qIdx + 1}`,
    packId: pk.id,
    packTitle: pk.title || 'Paket soal',
    orderNo: q.orderNo || qIdx + 1,
    totalInPack: totalQ,
    isNewFormat,
    eq: q.eq || '',
    instruction: String(q.instruction || '').trim(),
    hint: q.hint || q.instruction || 'Susun 3 opsi cerita secara berurutan.',
    minSlots: 3,
    maxSlots: 3,
    cards: isNewFormat
      ? q.options.map((text, idx) => ({ id: idx + 1, text: String(text ?? '') }))
      : (q.cards || []).concat(q.decoys || []),
  };
}

export default function StoryPuzzleClient() {
  const { state, ready, currentStudent, submitAttempt, getPacksForClass } = useMonsakun();
  const searchParams = useSearchParams();
  const router = useRouter();

  const role = (state.session && state.session.role) || 'guest';
  const isDemo = searchParams.get('demo') === '1' || role === 'guest';
  const isPreview = (searchParams.get('preview') === '1' || role === 'teacher') && !isDemo;
  const requestedPackId = searchParams.get('packId') || '';

  const studentClass = currentStudent
    ? getActiveStudentClassId(currentStudent, state.session)
    : (state.session && state.session.classId) || '';

  useEffect(() => {
    if (ready && role === 'student' && !isDemo && !studentClass) {
      router.replace('/student');
    }
  }, [ready, role, isDemo, studentClass, router]);

  const activePack = useMemo(() => {
    const rawPacks = state.packs || [];
    if (isDemo) {
      return DEMO_PACK;
    }
    if (isPreview) {
      if (requestedPackId) {
        return rawPacks.find((pk) => pk.id === requestedPackId) || rawPacks[0] || null;
      }
      return rawPacks[0] || null;
    }
    const stuClass = currentStudent
      ? getActiveStudentClassId(currentStudent, state.session)
      : (state.session && state.session.classId) || '';
    const classPacks = stuClass ? getPacksForClass(stuClass, false) : [];
    if (requestedPackId) {
      return classPacks.find((pk) => pk.id === requestedPackId) || rawPacks.find((pk) => pk.id === requestedPackId) || null;
    }
    return classPacks[0] || null;
  }, [state.packs, state.session, currentStudent, isDemo, isPreview, requestedPackId, getPacksForClass]);

  const puzzles = useMemo(() => {
    if (!activePack) return [];
    const qList = Array.isArray(activePack.questions) && activePack.questions.length > 0
      ? activePack.questions
      : [activePack];
    return qList.map((q, idx) => mapQuestionToPuzzle(activePack, q, idx, qList.length));
  }, [activePack]);

  // Persistent scoring derived from server attempt records (for real students).
  const persistedScoring = useMemo(() => {
    if (!activePack || isDemo || isPreview || !currentStudent) return null;
    return calculatePackScoring({
      pack: activePack,
      attempts: currentStudent.scoringAttempts || [],
    });
  }, [activePack, isDemo, isPreview, currentStudent]);

  // Session-only local tracking for demo/preview (never saved to DB) and skipped indicators.
  const [localAttempts, setLocalAttempts] = useState([]);
  const [skippedIds, setSkippedIds] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [slots, setSlots] = useState([null, null, null]);
  const [feedback, setFeedback] = useState(null);
  const [isChecking, setIsChecking] = useState(false);
  const [shuffledOrderMap, setShuffledOrderMap] = useState({});
  const startTimeRef = useRef(0);

  const effectiveScoring = useMemo(() => {
    if (!activePack) return null;
    if (persistedScoring) return persistedScoring;
    return calculatePackScoring({ pack: activePack, attempts: localAttempts });
  }, [activePack, persistedScoring, localAttempts]);

  const safeIdx = puzzles.length > 0 ? Math.min(Math.max(0, currentIdx), puzzles.length - 1) : 0;
  const p = puzzles[safeIdx] || null;
  const targetSlotCount = p ? p.maxSlots : 3;

  const qState = (effectiveScoring && p && effectiveScoring.questionStates[p.id]) || {
    status: 'unanswered',
    isSolved: false,
    wrongCount: 0,
    attemptsCount: 0,
    correctAnswer: null,
  };
  const isLocked = Boolean(qState.isSolved);
  const isPackCompleted = Boolean(effectiveScoring && effectiveScoring.isCompleted && puzzles.length > 0);

  useEffect(() => {
    startTimeRef.current = getTimestamp();
  }, [safeIdx]);

  useEffect(() => {
    if (!p || !p.cards || p.cards.length === 0) return undefined;
    if (shuffledOrderMap[p.id]) return undefined;
    const rafId = requestAnimationFrame(() => {
      setShuffledOrderMap((prev) => {
        if (prev[p.id]) return prev;
        return {
          ...prev,
          [p.id]: shuffleArray(p.cards.map((c) => c.id)),
        };
      });
    });
    return () => cancelAnimationFrame(rafId);
  }, [p, shuffledOrderMap]);

  const classRank = useMemo(() => {
    if (!isPackCompleted || isDemo || isPreview || !activePack || !currentStudent) return null;
    const stuClass = getActiveStudentClassId(currentStudent, state.session);
    const classmates = (state.students || []).filter(
      (s) => getMembershipStatus(s, stuClass) === 'approved'
    );
    const completedRows = classmates
      .map((s) => {
        const sc = calculatePackScoring({ pack: activePack, attempts: s.scoringAttempts || [] });
        return { id: s.id, name: s.name, ...sc };
      })
      .filter((r) => r.isCompleted)
      .sort(compareRankingRows);
    const pos = completedRows.findIndex((r) => r.id === currentStudent.id);
    return pos === -1 ? null : { rank: pos + 1, total: completedRows.length };
  }, [isPackCompleted, isDemo, isPreview, activePack, currentStudent, state.students, state.session]);

  let backTo = '/';
  let backLabel = 'Beranda';
  if (isPreview) {
    backTo = activePack ? `/teacher/question-editor?packId=${encodeURIComponent(activePack.id)}` : '/teacher';
    backLabel = 'Susun Paket';
  } else if (currentStudent) {
    backTo = '/student';
    backLabel = 'Beranda Siswa';
  }

  const displayedSlots = isLocked && Array.isArray(qState.correctAnswer) && qState.correctAnswer.length > 0
    ? qState.correctAnswer
    : slots;

  const sortedCards = useMemo(() => {
    if (!p) return [];
    const order = shuffledOrderMap[p.id];
    const orderIndex = (id) => {
      if (!Array.isArray(order)) return 0;
      const idx = order.indexOf(id);
      return idx === -1 ? order.length : idx;
    };
    return p.cards.slice().sort((a, b) => {
      const aUsed = displayedSlots.includes(a.id) ? 1 : 0;
      const bUsed = displayedSlots.includes(b.id) ? 1 : 0;
      if (aUsed !== bUsed) return aUsed - bUsed;
      return orderIndex(a.id) - orderIndex(b.id);
    });
  }, [p, displayedSlots, shuffledOrderMap]);

  function findNextUnsolvedIndex(fromIdx, scoringOverride = effectiveScoring) {
    if (puzzles.length === 0) return 0;
    for (let offset = 1; offset <= puzzles.length; offset++) {
      const candIdx = (fromIdx + offset) % puzzles.length;
      const cand = puzzles[candIdx];
      const st = scoringOverride && scoringOverride.questionStates[cand.id];
      if (!st || !st.isSolved) return candIdx;
    }
    return fromIdx;
  }

  function jumpToQuestion(nextIdx) {
    setCurrentIdx(nextIdx);
    setSlots(createEmptySlots(puzzles[nextIdx] ? puzzles[nextIdx].maxSlots : 3));
    setFeedback(null);
    startTimeRef.current = getTimestamp();
  }

  function handlePlaceCard(cardId) {
    if (isLocked || slots.includes(cardId)) return;
    const emptyIdx = slots.indexOf(null);
    if (emptyIdx === -1) return;
    const next = slots.slice();
    next[emptyIdx] = cardId;
    setSlots(next);
    setFeedback(null);
  }

  function handleRemoveSlot(slotIdx) {
    if (isLocked) return;
    const next = slots.slice();
    next[slotIdx] = null;
    setSlots(next);
    setFeedback(null);
  }

  function handleReset() {
    if (isLocked) return;
    setSlots(createEmptySlots(targetSlotCount));
    setFeedback(null);
    if (p && p.cards && p.cards.length > 0) {
      setShuffledOrderMap((prev) => ({
        ...prev,
        [p.id]: shuffleArray(p.cards.map((c) => c.id)),
      }));
    }
  }

  function handleSkip() {
    if (!p || puzzles.length <= 1) return;
    if (!qState.isSolved && qState.wrongCount === 0) {
      setSkippedIds((prev) => ({ ...prev, [p.id]: true }));
    }
    const nextIdx = findNextUnsolvedIndex(safeIdx);
    jumpToQuestion(nextIdx);
  }

  function handleHint() {
    if (!p) return;
    setFeedback({
      cls: 'bg-surface-container-lowest text-on-surface',
      icon: 'lightbulb',
      text: p.hint,
    });
  }

  async function handleCheck() {
    if (!p || isChecking) return;
    if (isLocked) {
      const nextIdx = findNextUnsolvedIndex(safeIdx);
      if (nextIdx !== safeIdx) jumpToQuestion(nextIdx);
      return;
    }

    const filledSlots = slots.filter((id) => id !== null && id !== undefined);
    if (filledSlots.length < targetSlotCount) {
      setFeedback({
        cls: 'bg-tertiary-container text-on-tertiary-container',
        icon: 'info',
        text: `Pasang ${targetSlotCount} kartu cerita dulu sebelum diperiksa ya!`,
      });
      return;
    }

    setIsChecking(true);
    const elapsedSec = Math.max(5, Math.round((getTimestamp() - startTimeRef.current) / 1000));

    try {
      if (isDemo && activePack.id === DEMO_PACK.id) {
        const qDef = DEMO_PACK.questions[0];
        const isCorrect = qDef.answerKeys.some(
          (key) => key.length === filledSlots.length && key.every((num, idx) => num === filledSlots[idx])
        );
        const now = getTimestamp();
        setLocalAttempts((prev) => [
          ...prev,
          {
            id: now,
            packId: activePack.id,
            questionId: p.id,
            attemptNo: prev.filter((a) => a.questionId === p.id).length + 1,
            answer: filledSlots,
            isCorrect,
            createdAt: now,
          },
        ]);
        if (isCorrect) {
          setFeedback({
            cls: 'bg-secondary-container text-on-secondary-container',
            icon: 'check_circle',
            text: 'Hebat! Jawabanmu benar. (Mode Demo: daftar untuk menyimpan hasil!)',
          });
        } else {
          setSlots(createEmptySlots(targetSlotCount));
          setFeedback({
            cls: 'bg-error-container text-on-error-container',
            icon: 'error',
            text: `Belum tepat, coba lagi (+${PENALTY_PER_WRONG_ATTEMPT} pinalti)`,
          });
        }
        return;
      }

      const res = await submitAttempt(p.packId, {
        questionId: p.id,
        slots: p.isNewFormat ? filledSlots : slots.slice(),
        elapsedSec,
        isDemo,
        isPreview,
      });

      // For preview/demo on real packs, track session-only results locally (never persisted to DB).
      if (isDemo || isPreview) {
        const now = getTimestamp();
        setLocalAttempts((prev) => [
          ...prev,
          {
            id: now,
            packId: activePack.id,
            questionId: p.id,
            attemptNo: prev.filter((a) => a.questionId === p.id).length + 1,
            answer: res.submittedAnswer || filledSlots,
            isCorrect: Boolean(res.isCorrect),
            createdAt: now,
          },
        ]);
      }

      if (res.isCorrect) {
        setSkippedIds((prev) => {
          const next = { ...prev };
          delete next[p.id];
          return next;
        });
        setFeedback({
          cls: 'bg-secondary-container text-on-secondary-container',
          icon: 'check_circle',
          text: res.feedback || 'Hebat! Jawabanmu benar.',
        });
      } else {
        setSlots(createEmptySlots(targetSlotCount));
        setFeedback({
          cls: 'bg-error-container text-on-error-container',
          icon: 'error',
          text: `Belum tepat, coba lagi (+${PENALTY_PER_WRONG_ATTEMPT} pinalti)`,
        });
      }
    } catch (err) {
      setFeedback({
        cls: 'bg-error-container text-on-error-container',
        icon: 'error',
        text: (err && err.message) || 'Gagal memeriksa jawaban ke server.',
      });
    } finally {
      setIsChecking(false);
    }
  }

  const slotHeadingText = p && p.instruction
    ? p.instruction
    : `Susun ${targetSlotCount} kartu untuk angka ini:`;

  const correctCount = effectiveScoring ? effectiveScoring.correctCount : 0;
  const totalQuestions = puzzles.length;
  const penalty = effectiveScoring ? effectiveScoring.penalty : 0;
  const accuracy = effectiveScoring ? effectiveScoring.accuracy : 0;
  const score = effectiveScoring ? effectiveScoring.score : 0;
  const extraAttemptQuestions = effectiveScoring
    ? puzzles.filter((q) => effectiveScoring.extraAttemptQuestionIds.includes(q.id))
    : [];

  if (ready && role === 'student' && !isDemo && !studentClass) {
    return (
      <div className="min-h-dvh stage-bg flex items-center justify-center p-6 font-label text-on-surface">
        Memuat...
      </div>
    );
  }

  return (
    <div className="bg-primary-container text-on-surface font-body antialiased stage-bg min-h-dvh flex flex-col justify-between p-gutter-md sm:p-gutter-lg lg:p-page-margin gap-gutter-md sm:gap-gutter-lg">
      <header className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-between gap-y-2.5 gap-x-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-sm order-1">
          <Link
            href={backTo}
            className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest text-on-surface px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            <span>{backLabel}</span>
          </Link>
          <span className="hidden sm:inline-flex items-center rounded-full bg-surface-container-lowest border-2 border-ink px-3.5 py-1.5 min-h-[44px] font-label text-[14px] text-on-surface">
            <span>{activePack ? activePack.title : 'Belum ada paket'}</span>
          </span>
          {(isDemo || isPreview) && (
            <span className="inline-flex items-center rounded-full bg-tertiary-container border-2 border-ink px-3 py-1 font-label text-[14px] text-on-tertiary-container">
              {isDemo
                ? 'Mode Demo · Tidak disimpan'
                : 'Mode Pratinjau Guru · Tidak disimpan'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-gutter-sm order-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest border-[3px] border-ink px-3.5 py-1.5 min-h-[44px] font-label text-[14px] text-on-surface tabular-nums">
            <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">check_circle</span>
            <span>Benar {correctCount}/{totalQuestions}</span>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-error-container border-[3px] border-ink px-3.5 py-1.5 min-h-[44px] font-label text-[14px] text-on-error-container tabular-nums">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">warning</span>
            <span>Pinalti {penalty}</span>
          </div>
          {currentStudent && (
            <Link
              href="/profile"
              className="inline-flex items-center justify-center leading-none rounded-full bg-surface-container-lowest border-[3px] border-ink p-1 min-w-[44px] min-h-[44px] text-on-surface"
              title="Ganti Foto Profil"
              aria-label="Ganti Foto Profil"
            >
              <StudentAvatar student={currentStudent} sizeClass="w-8 h-8 text-label-sm" />
            </Link>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto w-full flex flex-col gap-gutter-md sm:gap-gutter-lg my-auto">
        {isPackCompleted ? (
          <section
            aria-label="Ringkasan hasil paket"
            className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col items-center text-center gap-gutter-lg"
          >
            <div className="flex flex-col items-center gap-2">
              <span className="w-16 h-16 rounded-full bg-lima border-[3px] border-ink flex items-center justify-center">
                <span className="material-symbols-outlined text-[34px] text-ink" aria-hidden="true">emoji_events</span>
              </span>
              <h1 className="font-headline text-headline-lg text-on-surface">
                Paket Selesai!
              </h1>
              <p className="font-body text-body-lg text-on-surface-variant">
                {activePack ? activePack.title : 'Paket soal'}
                {classRank ? ` · Peringkat ${classRank.rank} dari ${classRank.total} di kelas` : ''}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-gutter-sm sm:gap-gutter-md w-full max-w-xl">
              <div className="sticker-card-sm rounded-xl bg-surface-container-low p-gutter-md flex flex-col gap-1">
                <span className="font-label text-[13px] text-on-surface-variant">Akurasi</span>
                <span className="font-display text-headline-md text-ink tabular-nums">{accuracy}%</span>
              </div>
              <div className="sticker-card-sm rounded-xl bg-error-container/50 p-gutter-md flex flex-col gap-1">
                <span className="font-label text-[13px] text-on-error-container">Pinalti</span>
                <span className="font-display text-headline-md text-on-error-container tabular-nums">{penalty}</span>
              </div>
              <div className="sticker-card-sm rounded-xl bg-lima p-gutter-md flex flex-col gap-1">
                <span className="font-label text-[13px] text-ink">Skor</span>
                <span className="font-display text-headline-md text-ink tabular-nums">{score}</span>
              </div>
            </div>

            {extraAttemptQuestions.length > 0 && (
              <div className="sticker-card-sm w-full max-w-xl text-left rounded-xl bg-surface-container-low p-gutter-md flex flex-col gap-2">
                <h2 className="font-title text-title-md text-on-surface">
                  Soal yang butuh lebih dari satu percobaan
                </h2>
                <ul className="flex flex-col gap-1.5">
                  {extraAttemptQuestions.map((q) => {
                    const qSt = effectiveScoring.questionStates[q.id];
                    return (
                      <li key={q.id} className="flex items-center justify-between gap-2 font-body text-[14px] text-on-surface">
                        <span>Soal {q.orderNo} · {q.eq}</span>
                        <span className="font-label text-[13px] text-on-error-container tabular-nums">
                          {qSt.wrongCount} salah (+{qSt.wrongCount * PENALTY_PER_WRONG_ATTEMPT} pinalti)
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
              <button
                type="button"
                onClick={() => router.push(isDemo ? '/login' : backTo)}
                className="sticker-btn inline-flex items-center justify-center gap-2 rounded-full bg-lima text-ink font-label px-gutter-xl py-3 min-h-[48px] cursor-pointer"
              >
                <span>{isDemo ? 'Daftar & Mulai Belajar' : isPreview ? 'Kembali ke Susun Paket' : 'Kembali ke Beranda Siswa'}</span>
              </button>
            </div>
          </section>
        ) : (
          <>
            {puzzles.length > 1 && (
              <nav aria-label="Navigasi nomor soal" className="w-full overflow-x-auto pb-1">
                <div className="flex items-center gap-2 min-w-max">
                  {puzzles.map((q, idx) => {
                    const st = (effectiveScoring && effectiveScoring.questionStates[q.id]) || { status: 'unanswered' };
                    const isActive = idx === safeIdx;
                    const isSkipped = st.status === 'unanswered' && Boolean(skippedIds[q.id]);
                    let colorCls = 'bg-surface-container-lowest text-on-surface';
                    if (st.status === 'correct') {
                      colorCls = 'bg-secondary-container text-on-secondary-container';
                    } else if (st.status === 'wrong') {
                      colorCls = 'bg-error-container text-on-error-container';
                    } else if (isSkipped) {
                      colorCls = 'bg-tertiary-container text-on-tertiary-container';
                    }
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => jumpToQuestion(idx)}
                        aria-current={isActive ? 'step' : undefined}
                        aria-label={`Soal ${idx + 1} (${st.status === 'correct' ? 'benar' : st.status === 'wrong' ? 'salah' : isSkipped ? 'dilewati' : 'belum dijawab'})`}
                        className={`inline-flex items-center justify-center gap-1 rounded-full min-w-[44px] h-[44px] px-3 font-label text-[15px] font-bold cursor-pointer tabular-nums shrink-0 transition-transform duration-press ${colorCls} ${
                          isActive ? 'border-[3px] border-ink ring-2 ring-ink/30' : 'border-2 border-ink/70'
                        }`}
                      >
                        <span>{idx + 1}</span>
                        {st.status === 'correct' && (
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">check</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </nav>
            )}

            <section
              aria-label="Kalimat matematika target"
              className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col md:flex-row items-center justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-1 text-center md:text-left">
                <h1 className="font-headline text-headline-lg-mobile md:text-headline-md text-on-surface text-balance">
                  {slotHeadingText}
                </h1>
              </div>
              <div className="font-display text-display-lg text-ink bg-surface-container-low border-[3px] border-ink rounded-xl px-6 py-2 tabular-nums shrink-0">
                {p ? renderEquation(p.eq) : '—'}
              </div>
            </section>

            <section
              aria-label="Area susunan cerita"
              className="sticker-card bg-surface-container-low rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-title text-title-lg text-on-surface">
                  {isLocked ? 'Jawaban benar (terkunci)' : 'Urutan ceritamu'}
                </h2>
                <button
                  id="hint-btn"
                  type="button"
                  onClick={handleHint}
                  disabled={!p}
                  className="sticker-btn-sm inline-flex items-center gap-1 rounded-full bg-surface-container-lowest text-on-surface px-4 py-2 min-h-[44px] font-label text-[14px] cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">lightbulb</span>
                  <span>Petunjuk</span>
                </button>
              </div>

              <div id="story-slots" className="grid grid-cols-1 gap-gutter-sm">
                {!p ? (
                  <p className="font-body text-body-md text-on-surface-variant py-2">
                    Belum ada paket soal aktif untuk kelasmu.
                  </p>
                ) : (
                  Array.from({ length: targetSlotCount }, (_, i) => {
                    const cardId = displayedSlots[i];
                    if (cardId !== null && cardId !== undefined) {
                      const cardObj = p.cards.find((c) => c.id === cardId);
                      return (
                        <button
                          key={i}
                          type="button"
                          disabled={isLocked}
                          onClick={() => handleRemoveSlot(i)}
                          className={`sticker-btn-sm w-full text-left rounded-lg ${
                            isLocked ? 'bg-secondary-container/80 cursor-default' : 'bg-surface-container-lowest cursor-pointer'
                          } px-gutter-md py-3 min-h-[48px] flex items-center justify-between gap-gutter-sm transition-transform duration-press`}
                        >
                          <div className="flex items-center gap-gutter-sm min-w-0">
                            <span className="w-7 h-7 rounded-full bg-primary-container border-2 border-ink flex items-center justify-center font-label text-[14px] text-ink shrink-0">
                              {i + 1}
                            </span>
                            <span className="font-title text-title-md text-on-surface">
                              {cardObj ? cardObj.text : ''}
                            </span>
                          </div>
                          <span
                            className={`material-symbols-outlined text-[20px] shrink-0 ${
                              isLocked ? 'text-secondary' : 'text-on-surface-variant'
                            }`}
                            aria-hidden="true"
                          >
                            {isLocked ? 'lock' : 'close'}
                          </span>
                        </button>
                      );
                    }
                    const slotPlaceholder = p.isNewFormat
                      ? `Urutan ${i + 1}`
                      : (LEGACY_SLOT_LABELS[i] || `Kartu ${i + 1}`);
                    return (
                      <button
                        key={i}
                        type="button"
                        className="slot-empty w-full text-left rounded-lg bg-surface-container-lowest/60 px-gutter-md py-3 min-h-[48px] flex items-center gap-gutter-sm cursor-pointer"
                      >
                        <span className="w-7 h-7 rounded-full bg-surface-container-lowest border-2 border-ink flex items-center justify-center font-label text-[14px] text-ink shrink-0">
                          {i + 1}
                        </span>
                        <span className="font-body text-body-lg text-on-surface-variant">{slotPlaceholder}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            <section aria-label="Pilihan kartu cerita" className="flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-lg text-ink">
                Pilih {targetSlotCount} kartu
              </h2>

              <div id="card-bank" className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                {sortedCards.map((c) => {
                  const isUsed = displayedSlots.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={isUsed || isLocked}
                      aria-label={isUsed ? `${c.text} (sudah terpasang)` : undefined}
                      onClick={() => handlePlaceCard(c.id)}
                      className={
                        isUsed || isLocked
                          ? 'rounded-lg border-2 border-ink/40 bg-surface-container-low/80 opacity-65 px-gutter-md py-3 min-h-[48px] text-left font-body text-body-md text-on-surface-variant cursor-not-allowed flex items-center justify-between gap-gutter-sm'
                          : 'sticker-btn-sm rounded-lg bg-surface-container-lowest px-gutter-md py-3 min-h-[48px] text-left font-title text-title-md text-on-surface cursor-pointer transition-transform duration-press'
                      }
                    >
                      {isUsed ? (
                        <>
                          <span className="min-w-0 flex-1">{c.text}</span>
                          <span className="material-symbols-outlined text-[20px] text-secondary shrink-0" aria-hidden="true">
                            check_circle
                          </span>
                        </>
                      ) : (
                        c.text
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {feedback && (
              <div
                id="feedback-banner"
                className={`rounded-lg border-[3px] border-ink px-gutter-md py-3 flex items-center gap-gutter-sm ${feedback.cls}`}
                role="status"
                aria-live="polite"
              >
                <span className="material-symbols-outlined text-[24px] shrink-0" aria-hidden="true">
                  {feedback.icon}
                </span>
                <p className="font-title text-title-md text-on-surface">{feedback.text}</p>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-gutter-sm pt-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  id="reset-btn"
                  type="button"
                  disabled={!p || isLocked}
                  onClick={handleReset}
                  className="sticker-btn-sm flex-1 sm:flex-none inline-flex items-center justify-center gap-gutter-sm rounded-full bg-surface-container-lowest text-on-surface font-label px-gutter-lg py-2.5 min-h-[44px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">refresh</span>
                  <span>Acak ulang</span>
                </button>
                {puzzles.length > 1 && (
                  <button
                    id="skip-btn"
                    type="button"
                    onClick={handleSkip}
                    className="sticker-btn-sm flex-1 sm:flex-none inline-flex items-center justify-center gap-gutter-sm rounded-full bg-tertiary-container text-on-tertiary-container font-label px-gutter-lg py-2.5 min-h-[44px] cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">skip_next</span>
                    <span>Lewati</span>
                  </button>
                )}
              </div>

              <button
                id="check-btn"
                type="button"
                disabled={!p || isChecking}
                onClick={handleCheck}
                className={`sticker-btn w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm rounded-full ${
                  isLocked ? 'bg-primary-container' : 'bg-lima'
                } text-ink font-label px-gutter-xl py-3 min-h-[48px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  {isLocked ? 'arrow_forward' : 'check_circle'}
                </span>
                <span>
                  {isLocked
                    ? 'Soal berikutnya'
                    : isChecking
                      ? 'Memeriksa...'
                      : 'Periksa cerita'}
                </span>
              </button>
            </div>
          </>
        )}
      </main>

      <footer className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-end gap-3 text-ink font-body text-[14px]">
        <div className="flex items-center gap-4">
          {isDemo ? (
            <Link href="/login" className="font-label text-[14px] underline underline-offset-4 py-1">
              Daftar &amp; Mulai Belajar
            </Link>
          ) : isPreview ? (
            <Link href="/teacher" className="font-label text-[14px] underline underline-offset-4 py-1">
              Beranda Guru
            </Link>
          ) : (
            <Link href="/student" className="font-label text-[14px] underline underline-offset-4 py-1">
              Pilih Paket Lain
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
}
