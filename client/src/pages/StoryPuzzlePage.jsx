import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import StudentAvatar from '../components/StudentAvatar';
import { getActiveStudentClassId, useMonsakun } from '../context/MonsakunContext';

const SLOT_LABELS = [
  'Kartu 1 · Keadaan awal',
  'Kartu 2 · Perubahan',
  'Kartu 3 · Pertanyaan'
];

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

export default function StoryPuzzlePage() {
  const { state, currentStudent, submitAttempt, getPacksForClass } = useMonsakun();
  const location = useLocation();
  const navigate = useNavigate();

  const params = new URLSearchParams(location.search || '');
  const role = (state.session && state.session.role) || 'guest';
  const isDemo = params.get('demo') === '1' || role === 'guest';
  const isPreview = (params.get('preview') === '1' || role === 'teacher') && !isDemo;
  const requestedPackId = params.get('packId') || '';

  useEffect(() => {
    document.title = 'Monsakun — Susun Cerita';
  }, []);

  const puzzles = useMemo(() => {
    const rawPacks = state.packs || [];
    let activePacks = [];
    if (isDemo) {
      const firstReady = rawPacks.find((pk) => pk.status === 'Siap') || rawPacks[0];
      if (firstReady) activePacks = [firstReady];
    } else if (isPreview) {
      if (requestedPackId) {
        const targetPack = rawPacks.find((pk) => pk.id === requestedPackId);
        activePacks = targetPack ? [targetPack] : rawPacks.slice();
      } else {
        activePacks = rawPacks.slice();
      }
    } else {
      const stuClass = currentStudent
        ? getActiveStudentClassId(currentStudent, state.session)
        : (state.session && state.session.classId) || '2A';
      activePacks = stuClass ? getPacksForClass(stuClass, false) : [];
    }

    return activePacks.map((pk) => ({
      id: pk.id,
      pack: pk.title,
      eq: pk.eq,
      pattern: pk.pattern || 'Susun 3 Kartu',
      hint: pk.hint || pk.instruction || 'Susun 3 kartu cerita secara berurutan.',
      correctOrder: pk.correctOrder || ['c1', 'c2', 'c3'],
      cards: (pk.cards || []).concat(pk.decoys || [])
    }));
  }, [state.packs, state.session, currentStudent, isDemo, isPreview, requestedPackId]);

  const initialIdx = useMemo(() => {
    if (!requestedPackId) return 0;
    const found = puzzles.findIndex((pk) => pk.id === requestedPackId);
    return found !== -1 ? found : 0;
  }, [puzzles, requestedPackId]);

  const [currentIdx, setCurrentIdx] = useState(initialIdx);
  const [slots, setSlots] = useState([null, null, null]);
  const [attemptsForCurrent, setAttemptsForCurrent] = useState(0);
  const [isSolved, setIsSolved] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const startTimeRef = useRef(Date.now());

  useEffect(() => {
    setCurrentIdx(initialIdx);
    setSlots([null, null, null]);
    setAttemptsForCurrent(0);
    setIsSolved(false);
    setFeedback(null);
    startTimeRef.current = Date.now();
  }, [initialIdx]);

  const p = puzzles[currentIdx] || null;
  const score = currentStudent ? currentStudent.weeklyPoints || 0 : 0;

  let backTo = '/';
  let backLabel = 'Beranda';
  if (isPreview) {
    backTo = '/guru-susun-soal/WorkpageSusunSoal.html';
    backLabel = 'Susun Soal';
  } else if (currentStudent) {
    backTo = '/siswa-home/BerandaSiswa.html';
    backLabel = 'Beranda Siswa';
  }

  const sortedCards = useMemo(() => {
    if (!p) return [];
    return p.cards.slice().sort((a, b) => {
      const aUsed = slots.includes(a.id) ? 1 : 0;
      const bUsed = slots.includes(b.id) ? 1 : 0;
      return aUsed - bUsed;
    });
  }, [p, slots]);

  function handlePlaceCard(cardId) {
    if (isSolved) return;
    const emptyIdx = slots.indexOf(null);
    if (emptyIdx === -1) return;
    const next = slots.slice();
    next[emptyIdx] = cardId;
    setSlots(next);
    setFeedback(null);
  }

  function handleRemoveSlot(slotIdx) {
    if (isSolved) return;
    const next = slots.slice();
    next[slotIdx] = null;
    setSlots(next);
    setFeedback(null);
  }

  function handleReset() {
    if (isSolved) return;
    setSlots([null, null, null]);
    setFeedback(null);
  }

  function handleHint() {
    if (!p) return;
    setFeedback({
      cls: 'bg-surface-container-lowest text-on-surface',
      icon: 'lightbulb',
      text: p.hint
    });
  }

  function advanceNextPuzzle() {
    if (puzzles.length <= 1) {
      navigate(isDemo ? '/login/Masuk.html' : backTo);
      return;
    }
    setCurrentIdx((idx) => (idx + 1) % puzzles.length);
    setSlots([null, null, null]);
    setAttemptsForCurrent(0);
    setIsSolved(false);
    setFeedback(null);
    startTimeRef.current = Date.now();
  }

  async function handleCheck() {
    if (isSolved) {
      advanceNextPuzzle();
      return;
    }
    if (!p) return;
    if (slots.includes(null)) {
      setFeedback({
        cls: 'bg-tertiary-container text-on-tertiary-container',
        icon: 'info',
        text: 'Pasang 3 kartu cerita dulu sebelum diperiksa ya!'
      });
      return;
    }
    const nextAttempts = attemptsForCurrent + 1;
    setAttemptsForCurrent(nextAttempts);
    const elapsedSec = Math.max(5, Math.round((Date.now() - startTimeRef.current) / 1000));
    try {
      const res = await submitAttempt(p.id, {
        slots: slots.slice(),
        attemptsCount: nextAttempts,
        elapsedSec,
        isDemo,
        isPreview
      });
      if (res.isCorrect) {
        setIsSolved(true);
        setFeedback({
          cls: 'bg-secondary-container text-on-secondary-container',
          icon: 'check_circle',
          text: res.feedback
        });
      } else {
        setFeedback({
          cls: 'bg-error-container text-on-error-container',
          icon: 'error',
          text: res.feedback
        });
      }
    } catch (err) {
      setFeedback({
        cls: 'bg-error-container text-on-error-container',
        icon: 'error',
        text: (err && err.message) || 'Gagal memeriksa jawaban ke server.'
      });
    }
  }

  return (
    <div className="bg-primary-container text-on-surface font-body antialiased stage-bg min-h-dvh flex flex-col justify-between p-gutter-md sm:p-gutter-lg lg:p-page-margin gap-gutter-md sm:gap-gutter-lg">
      <header className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-between gap-y-2.5 gap-x-gutter-sm">
        <div className="flex items-center gap-gutter-sm order-1">
          <Link
            to={backTo}
            className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest text-on-surface px-4 py-2 min-h-[44px] font-label text-[14px] transition-transform duration-press"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            <span>{backLabel}</span>
          </Link>
          <span className="hidden sm:inline-flex items-center rounded-full bg-surface-container-lowest border-2 border-ink px-3.5 py-1.5 min-h-[44px] font-label text-[14px] text-on-surface">
            <span>{p ? p.pack : 'Belum ada soal'}</span>
          </span>
          {(isDemo || isPreview) && (
            <span className="inline-flex items-center rounded-full bg-tertiary-container border-2 border-ink px-3 py-1 font-label text-[14px] text-on-tertiary-container">
              {isDemo
                ? 'Mode Demo (1 Soal) · Poin tidak disimpan'
                : 'Mode Pratinjau Guru · Tidak memengaruhi peringkat'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-gutter-sm bg-surface-container-lowest border-[3px] border-ink rounded-full px-3.5 py-1.5 min-h-[44px] order-3 md:order-2">
          <span className="font-label text-[14px] text-on-surface tabular-nums">
            {puzzles.length ? `Soal ${currentIdx + 1} / ${puzzles.length}` : 'Soal 0 / 0'}
          </span>
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {puzzles.map((pk, idx) => (
              <span
                key={pk.id}
                className={
                  idx === currentIdx
                    ? 'w-3.5 h-3.5 rounded-full bg-lima border-2 border-ink'
                    : idx < currentIdx
                      ? 'w-3 h-3 rounded-full bg-primary-container border-2 border-ink'
                      : 'w-3 h-3 rounded-full bg-surface-container border-2 border-ink'
                }
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm order-2 md:order-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest border-[3px] border-ink px-3.5 py-1.5 min-h-[44px] font-label text-[14px] text-on-surface tabular-nums">
            <span
              className="material-symbols-outlined text-[18px] text-jeruk"
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              star
            </span>
            <span>{score} poin</span>
          </div>
          {currentStudent && (
            <Link
              to="/profil-siswa/GantiFotoProfil.html"
              className="inline-flex items-center justify-center leading-none rounded-full bg-surface-container-lowest border-[3px] border-ink p-1 min-w-[44px] min-h-[44px] text-on-surface"
              title="Ganti Foto Profil"
              aria-label="Ganti Foto Profil"
            >
              <StudentAvatar student={currentStudent} sizeClass="w-8 h-8 text-label-sm" />
            </Link>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto w-full flex flex-col gap-gutter-lg my-auto">
        <section
          aria-label="Kalimat matematika target"
          className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col md:flex-row items-center justify-between gap-gutter-md"
        >
          <div className="flex flex-col gap-1 text-center md:text-left">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-md text-on-surface text-balance">
              Susun 3 kartu untuk angka ini:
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
            <h2 className="font-title text-title-lg text-on-surface">Urutan ceritamu</h2>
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
              [0, 1, 2].map((i) => {
                const cardId = slots[i];
                if (cardId) {
                  const cardObj = p.cards.find((c) => c.id === cardId);
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={isSolved}
                      onClick={() => handleRemoveSlot(i)}
                      className={`sticker-btn-sm w-full text-left rounded-lg ${
                        isSolved ? 'bg-secondary-container/80 cursor-default' : 'bg-surface-container-lowest cursor-pointer'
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
                          isSolved ? 'text-secondary' : 'text-on-surface-variant'
                        }`}
                        aria-hidden="true"
                      >
                        {isSolved ? 'check_circle' : 'close'}
                      </span>
                    </button>
                  );
                }
                return (
                  <button
                    key={i}
                    type="button"
                    className="slot-empty w-full text-left rounded-lg bg-surface-container-lowest/60 px-gutter-md py-3 min-h-[48px] flex items-center gap-gutter-sm cursor-pointer"
                  >
                    <span className="w-7 h-7 rounded-full bg-surface-container-lowest border-2 border-ink flex items-center justify-center font-label text-[14px] text-ink shrink-0">
                      {i + 1}
                    </span>
                    <span className="font-body text-body-lg text-on-surface-variant">{SLOT_LABELS[i]}</span>
                  </button>
                );
              })
            )}
          </div>
        </section>

        <section aria-label="Pilihan kartu cerita" className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-lg text-ink">Pilih 3 kartu</h2>
          </div>

          <div id="card-bank" className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
            {sortedCards.map((c) => {
              const isUsed = slots.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={isUsed || isSolved}
                  aria-label={isUsed ? `${c.text} (sudah terpasang)` : undefined}
                  onClick={() => handlePlaceCard(c.id)}
                  className={
                    isUsed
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
          <button
            id="reset-btn"
            type="button"
            disabled={!p || isSolved}
            onClick={handleReset}
            className={`sticker-btn-sm w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm rounded-full bg-surface-container-lowest text-on-surface font-label px-gutter-lg py-2.5 min-h-[44px] transition-transform duration-press ${
              !p || isSolved ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">refresh</span>
            <span>Acak ulang</span>
          </button>

          <button
            id="check-btn"
            type="button"
            disabled={!p}
            onClick={handleCheck}
            className={`sticker-btn w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm rounded-full ${
              isSolved ? 'bg-primary-container' : 'bg-lima'
            } text-ink font-label px-gutter-xl py-3 min-h-[48px] transition-transform duration-press ${
              !p ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              {isSolved ? 'arrow_forward' : 'check_circle'}
            </span>
            <span>
              {isSolved
                ? puzzles.length <= 1
                  ? 'Selesai'
                  : 'Soal berikutnya'
                : 'Periksa cerita'}
            </span>
          </button>
        </div>
      </main>

      <footer className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-end gap-3 text-ink font-body text-[14px]">
        <div className="flex items-center gap-4">
          {isDemo ? (
            <Link to="/login/Masuk.html" className="font-label text-[14px] underline underline-offset-4 py-1">
              Daftar &amp; Simpan Poin
            </Link>
          ) : isPreview ? (
            <>
              <Link to="/guru-susun-soal/WorkpageSusunSoal.html" className="font-label text-[14px] underline underline-offset-4 py-1">
                Kembali ke Susun Soal
              </Link>
              <Link to="/guru-dashboard/GuruDashboard.html" className="font-label text-[14px] underline underline-offset-4 py-1">
                Dasbor Guru
              </Link>
            </>
          ) : (
            <Link to="/siswa-home/BerandaSiswa.html" className="font-label text-[14px] underline underline-offset-4 py-1">
              Pilih Paket Lain
            </Link>
          )}
        </div>
      </footer>
    </div>
  );
}

