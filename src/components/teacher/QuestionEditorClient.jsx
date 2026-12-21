/*
 * Project    : Monsakun
 * Filename   : QuestionEditorClient.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Menyediakan editor penyusunan paket soal cerita, opsi kalimat, dan kunci jawaban bagi guru.
 */

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import TeacherLayout from '@/components/common/TeacherLayout';
import { useMonsakun } from '@/context/MonsakunContext';

const MIN_OPTIONS = 5;
const MAX_OPTIONS = 7;
const ANSWER_KEY_LENGTH = 3;
const MIN_QUESTIONS = 5;
const MAX_QUESTIONS = 10;

function createEmptyOptions() {
  return Array.from({ length: MIN_OPTIONS }, () => '');
}

function normalizeLoadedOptions(rawOptions) {
  if (!Array.isArray(rawOptions) || rawOptions.length === 0) {
    return createEmptyOptions();
  }
  const sliced = rawOptions.slice(0, MAX_OPTIONS).map((item) => String(item ?? ''));
  while (sliced.length < MIN_OPTIONS) {
    sliced.push('');
  }
  return sliced;
}

function normalizeLoadedAnswerKeys(rawKeys) {
  if (!Array.isArray(rawKeys)) return [];
  return rawKeys
    .filter((k) => Array.isArray(k))
    .map((k) => k.map((n) => Number(n)).filter((n) => Number.isInteger(n)));
}

// Pastikan setiap kunci jawaban berisi 3 nomor opsi unik dalam rentang valid tanpa duplikat.
function validateAnswerKeys(answerKeys, optionCount) {
  const keyErrors = answerKeys.map(() => '');
  const seenSignatures = new Map();
  let firstError = '';

  for (let i = 0; i < answerKeys.length; i++) {
    const key = answerKeys[i];
    if (!Array.isArray(key) || key.length === 0) {
      const msg = `Kunci ini harus berisi tepat ${ANSWER_KEY_LENGTH} nomor opsi.`;
      keyErrors[i] = msg;
      if (!firstError) firstError = 'Kunci jawaban belum diisi';
      continue;
    }

    if (key.length !== ANSWER_KEY_LENGTH) {
      const msg = `Kunci ini harus berisi tepat ${ANSWER_KEY_LENGTH} nomor opsi (saat ini ${key.length}).`;
      keyErrors[i] = msg;
      if (!firstError) firstError = `Kunci jawaban harus tepat ${ANSWER_KEY_LENGTH} langkah`;
      continue;
    }

    const seenInKey = new Set();
    let invalidMsg = '';
    for (const num of key) {
      if (!Number.isInteger(num) || num < 1 || num > optionCount) {
        invalidMsg = `Nomor ${num} di luar rentang opsi 1–${optionCount}.`;
        break;
      }
      if (seenInKey.has(num)) {
        invalidMsg = `Nomor ${num} tidak boleh muncul dua kali dalam satu kunci.`;
        break;
      }
      seenInKey.add(num);
    }

    if (invalidMsg) {
      keyErrors[i] = invalidMsg;
      if (!firstError) firstError = invalidMsg;
      continue;
    }

    const signature = key.join(',');
    if (seenSignatures.has(signature)) {
      const prevIdx = seenSignatures.get(signature);
      const msg = `Urutan duplikat dengan Kunci #${prevIdx + 1} (${key.join(' → ')}).`;
      keyErrors[i] = msg;
      if (!firstError) firstError = 'Kunci jawaban tidak boleh duplikat';
    } else {
      seenSignatures.set(signature, i);
    }
  }

  return { keyErrors, firstError };
}

function createEmptyQuestion(seed = 0) {
  return {
    id: `q_tmp_${Date.now()}_${seed}_${Math.floor(Math.random() * 1000)}`,
    eq: '',
    instruction: '',
    options: createEmptyOptions(),
    answerKeys: [],
    isLegacy: false,
  };
}

function mapPackToQuestions(p) {
  const rawList = Array.isArray(p && p.questions) && p.questions.length > 0
    ? p.questions
    : (p ? [p] : []);
  if (rawList.length === 0) return [createEmptyQuestion(1)];
  return rawList.map((q, idx) => {
    const hasNewOptions = Array.isArray(q.options) && q.options.length > 0;
    const hasOldCards = (Array.isArray(q.cards) && q.cards.length > 0) || (Array.isArray(q.decoys) && q.decoys.length > 0);
    return {
      id: q.id || `${p.id}_q${idx + 1}`,
      eq: q.eq || '',
      instruction: q.instruction || '',
      options: normalizeLoadedOptions(q.options),
      answerKeys: normalizeLoadedAnswerKeys(q.answerKeys),
      isLegacy: !hasNewOptions && hasOldCards,
    };
  });
}

function getQuestionValidationMsg(q) {
  if (!q) return 'Belum ada soal';
  const eqTrim = String(q.eq || '').trim();
  const options = Array.isArray(q.options) ? q.options : [];
  const optionsOk =
    options.length >= MIN_OPTIONS &&
    options.length <= MAX_OPTIONS &&
    options.every((opt) => String(opt || '').trim().length > 0);
  const answerKeys = Array.isArray(q.answerKeys) ? q.answerKeys : [];
  const { firstError: answerKeyError } = validateAnswerKeys(answerKeys, options.length);
  const hasAnswerKeys = answerKeys.length > 0 && answerKeys.every((k) => Array.isArray(k) && k.length > 0);

  if (!eqTrim) return 'Persamaan target belum diisi';
  if (!optionsOk) return 'Opsi belum lengkap (minimal 5 terisi)';
  if (!hasAnswerKeys) return 'Kunci jawaban belum diisi';
  return answerKeyError;
}

export default function QuestionEditorClient() {
  const { state, ready, updatePack } = useMonsakun();
  const router = useRouter();
  const searchParams = useSearchParams();
  const reqPackId = searchParams.get('packId') || '';

  const allPacks = state.packs || [];
  const targetPack = reqPackId ? allPacks.find((p) => p.id === reqPackId) : null;
  const activeClass = targetPack
    ? targetPack.classId
    : (state.session && state.session.classId) || Object.keys(state.classes || {})[0] || '';

  const [loadedPackId, setLoadedPackId] = useState('');
  const [packTitle, setPackTitle] = useState('');
  const [questions, setQuestions] = useState(() => [createEmptyQuestion(1)]);
  const [activeQIdx, setActiveQIdx] = useState(0);
  const [saveStatus, setSaveStatus] = useState('');
  const [saveError, setSaveError] = useState('');
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Jika dibuka tanpa packId, arahkan ke dasbor untuk memilih/membuat paket.
  useEffect(() => {
    if (!reqPackId) {
      router.replace('/teacher');
    }
  }, [reqPackId, router]);

  if (targetPack && targetPack.id !== loadedPackId) {
    setLoadedPackId(targetPack.id);
    setPackTitle(targetPack.title || '');
    setQuestions(mapPackToQuestions(targetPack));
    setActiveQIdx(0);
    setSaveError('');
    setSaveStatus('');
    setSubmitAttempted(false);
  }

  const safeQIdx = Math.min(Math.max(0, activeQIdx), Math.max(0, questions.length - 1));
  const currentQ = questions[safeQIdx] || questions[0];
  const eq = currentQ ? currentQ.eq : '';
  const instruction = currentQ ? currentQ.instruction : '';
  const options = currentQ ? currentQ.options : createEmptyOptions();
  const answerKeys = currentQ ? currentQ.answerKeys : [];
  const isLegacyPack = Boolean(currentQ && currentQ.isLegacy);

  const eqTrim = eq.trim();
  const { keyErrors } = validateAnswerKeys(answerKeys, options.length);
  const questionValidationMsgs = questions.map((q) => getQuestionValidationMsg(q));
  const selectedQError = questionValidationMsgs[safeQIdx] || '';
  const firstInvalidIdx = questionValidationMsgs.findIndex((msg) => Boolean(msg));
  const packTitleTrim = packTitle.trim();
  const displayPackTitle = packTitleTrim || 'Paket tanpa nama';

  // Validasi tingkat soal aktif (untuk menyimpan 1 soal ke draf) vs tingkat paket (untuk menerbitkan paket).
  const activeQuestionError = selectedQError ? `Soal ${safeQIdx + 1}: ${selectedQError}` : '';
  const publishValidationMsg = !packTitleTrim
    ? 'Nama paket belum diisi'
    : questions.length < MIN_QUESTIONS
      ? `Jumlah soal minimal ${MIN_QUESTIONS} (saat ini ${questions.length})`
      : selectedQError
        ? `Soal ${safeQIdx + 1}: ${selectedQError}`
        : firstInvalidIdx !== -1
          ? `Soal ${firstInvalidIdx + 1}: ${questionValidationMsgs[firstInvalidIdx]}`
          : '';

  const canPublish = !publishValidationMsg;

  function updateCurrentQuestion(updater) {
    setQuestions((prev) => prev.map((q, i) => (i === safeQIdx ? updater(q) : q)));
    if (saveError) setSaveError('');
  }

  function handleAddQuestion() {
    if (questions.length >= MAX_QUESTIONS) return;
    const nextQ = createEmptyQuestion(questions.length + 1);
    const nextIdx = questions.length;
    setQuestions((prev) => [...prev, nextQ]);
    setActiveQIdx(nextIdx);
    setSaveError('');
    setSaveStatus(`Soal ${nextIdx + 1} ditambahkan.`);
  }

  function handleDuplicateQuestion(targetIdx = safeQIdx) {
    if (questions.length >= MAX_QUESTIONS) {
      setSaveError(`Maksimal ${MAX_QUESTIONS} soal per paket.`);
      return;
    }
    const src = questions[targetIdx];
    if (!src) return;
    const copy = {
      id: `q_tmp_${Date.now()}_${questions.length + 1}_${Math.floor(Math.random() * 1000)}`,
      eq: src.eq,
      instruction: src.instruction,
      options: src.options.slice(),
      answerKeys: src.answerKeys.map((k) => k.slice()),
      isLegacy: false,
    };
    const nextList = questions.slice();
    nextList.splice(targetIdx + 1, 0, copy);
    setQuestions(nextList);
    setActiveQIdx(targetIdx + 1);
    setSaveError('');
    setSaveStatus(`Soal ${targetIdx + 1} diduplikat menjadi Soal ${targetIdx + 2}.`);
  }

  function handleDeleteQuestion(targetIdx = safeQIdx) {
    if (questions.length <= 1) {
      setSaveStatus('');
      setSaveError('Paket harus memiliki minimal 1 soal. Hapus paket dari dasbor jika ingin menghapus seluruhnya.');
      return;
    }
    const nextList = questions.filter((_, i) => i !== targetIdx);
    setQuestions(nextList);
    setActiveQIdx((prev) => Math.min(prev, nextList.length - 1));
    setSaveError('');
    setSaveStatus(`Soal ${targetIdx + 1} dihapus dari paket.`);
  }

  // Pindahkan urutan soal ke atas/bawah dan sesuaikan indeks soal aktif.
  function handleMoveQuestion(idx, direction) {
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= questions.length) return;
    const nextList = questions.slice();
    [nextList[idx], nextList[nextIdx]] = [nextList[nextIdx], nextList[idx]];
    setQuestions(nextList);
    if (safeQIdx === idx) {
      setActiveQIdx(nextIdx);
    } else if (safeQIdx === nextIdx) {
      setActiveQIdx(idx);
    }
    setSaveError('');
  }

  function handleOptionChange(idx, value) {
    updateCurrentQuestion((q) => ({
      ...q,
      options: q.options.map((item, i) => (i === idx ? value : item)),
    }));
  }

  function handleAddOption() {
    updateCurrentQuestion((q) => (q.options.length >= MAX_OPTIONS ? q : { ...q, options: [...q.options, ''] }));
  }

  // Saat opsi dihapus, sesuaikan nomor opsi pada semua kunci jawaban yang terpengaruh.
  function handleRemoveOption(removeIdx) {
    if (options.length <= MIN_OPTIONS) return;
    const removedNum = removeIdx + 1;
    updateCurrentQuestion((q) => ({
      ...q,
      options: q.options.filter((_, i) => i !== removeIdx),
      answerKeys: q.answerKeys
        .map((key) =>
          key
            .filter((num) => num !== removedNum)
            .map((num) => (num > removedNum ? num - 1 : num))
        )
        .filter((key) => key.length > 0),
    }));
  }

  function handleAddAnswerKey() {
    updateCurrentQuestion((q) => ({ ...q, answerKeys: [...q.answerKeys, []] }));
    if (saveError) setSaveError('');
  }

  function handleRemoveAnswerKey(removeIdx) {
    updateCurrentQuestion((q) => ({
      ...q,
      answerKeys: q.answerKeys.filter((_, i) => i !== removeIdx),
    }));
    if (saveError) setSaveError('');
  }

  function handleToggleKeyOption(keyIdx, optionNum) {
    updateCurrentQuestion((q) => ({
      ...q,
      answerKeys: q.answerKeys.map((key, i) => {
        if (i !== keyIdx) return key;
        if (key.includes(optionNum)) {
          return key.filter((num) => num !== optionNum);
        }
        if (key.length >= ANSWER_KEY_LENGTH) return key;
        return [...key, optionNum];
      }),
    }));
  }

  // Simpan paket sebagai draf (boleh belum lengkap) atau terbitkan dengan validasi ketat.
  async function saveCurrentPack(targetStatus, allowIncomplete = false, redirectAfterPublish = false) {
    if (!targetPack) return;
    const isPublishing = targetStatus === 'Siap';
    const blockingError = isPublishing ? publishValidationMsg : activeQuestionError;

    if (!allowIncomplete && blockingError) {
      setSubmitAttempted(true);
      setSaveStatus('');
      setSaveError(blockingError || 'Lengkapi data soal sebelum menyimpan.');
      if (isPublishing && !packTitleTrim) {
        document.getElementById('pack-title-input')?.focus();
      } else if (selectedQError) {
        if (!eqTrim) {
          document.getElementById('eq-input')?.focus();
        } else {
          const firstEmptyOptIdx = options.findIndex((opt) => !opt.trim());
          if (firstEmptyOptIdx !== -1) {
            document.getElementById(`option-${firstEmptyOptIdx + 1}-input`)?.focus();
          }
        }
      } else if (isPublishing && firstInvalidIdx !== -1) {
        setActiveQIdx(firstInvalidIdx);
      }
      return;
    }

    setSaveError('');
    if (!allowIncomplete) setSubmitAttempted(false);

    const normalizedQuestions = questions.map((q, idx) => ({
      id: q.id && !q.id.startsWith('q_tmp_') ? q.id : undefined,
      orderNo: idx + 1,
      eq: String(q.eq || '').trim(),
      instruction: String(q.instruction || '').trim(),
      hint: String(q.instruction || '').trim(),
      options: (q.options || []).map((opt) => String(opt || '').trim()),
      answerKeys: q.answerKeys || [],
    }));

    const payload = {
      title: packTitleTrim,
      classId: targetPack.classId,
      status: targetStatus || targetPack.status || 'Draf',
      questions: normalizedQuestions,
    };

    try {
      const saved = await updatePack(targetPack.id, payload);
      setPackTitle(saved.title || '');
      setQuestions(mapPackToQuestions(saved));
      if (redirectAfterPublish && saved.status === 'Siap') {
        router.push('/teacher');
        return;
      }
      const totalQ = (saved.questions && saved.questions.length) || 0;
      setSaveStatus(
        saved.status === 'Siap'
          ? `Paket "${saved.title}" (${totalQ} soal) tersimpan.`
          : !allowIncomplete
            ? `Soal ${safeQIdx + 1} pada "${saved.title || 'Paket tanpa nama'}" (${totalQ} soal) berhasil disimpan.`
            : `Draf "${saved.title || 'Paket tanpa nama'}" (${totalQ} soal) berhasil disimpan ke database.`
      );
    } catch (err) {
      setSaveStatus('');
      setSaveError((err && err.message) || 'Gagal menyimpan paket soal.');
    }
  }

  const previewUrl = targetPack
    ? `/student/story-puzzle?preview=1&packId=${encodeURIComponent(targetPack.id)}`
    : '/teacher';

  if (!reqPackId || (ready && !targetPack)) {
    return (
      <TeacherLayout activeNav="home" activeClass={activeClass}>
        <div className="sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg max-w-lg mx-auto text-center flex flex-col items-center gap-gutter-md">
          <h1 className="font-headline text-headline-md text-on-surface">
            {!reqPackId ? 'Mengalihkan ke Dasbor Guru...' : 'Paket tidak ditemukan'}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Pilih paket yang ingin diedit atau klik &ldquo;Paket baru&rdquo; dari Dasbor Guru.
          </p>
          <Link
            href="/teacher"
            className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-lima text-ink font-label px-5 py-2.5 min-h-[44px]"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            <span>Kembali ke Dasbor</span>
          </Link>
        </div>
      </TeacherLayout>
    );
  }

  return (
    <TeacherLayout activeNav="home" activeClass={activeClass}>
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <Link
            href="/teacher"
            className="inline-flex items-center gap-1 self-start font-label text-[14px] text-on-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            <span>Kembali ke Beranda</span>
          </Link>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            Susun Paket · <span id="header-pack-name">{displayPackTitle}</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-md shrink-0">
          <Link
            href={previewUrl}
            className="sticker-btn-sm inline-flex items-center justify-center gap-gutter-sm rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-body-lg font-semibold px-gutter-lg py-2.5 transition-transform duration-press"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">visibility</span>
            <span>Pratinjau</span>
          </Link>

          <button
            id="top-publish-btn"
            type="button"
            disabled={!canPublish}
            onClick={() => saveCurrentPack('Siap', false, true)}
            className="sticker-btn inline-flex items-center justify-center gap-gutter-sm rounded-full bg-lima text-ink font-label px-gutter-lg py-2.5 transition-transform duration-press ease-press cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">publish</span>
            <span>Terbitkan</span>
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <aside className="lg:col-span-4 sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-headline text-headline-md text-on-surface">Daftar soal</h2>
              <p className="font-body text-[14px] text-on-surface-variant">
                {displayPackTitle} · {questions.length} soal (terbit min. {MIN_QUESTIONS}, maks. {MAX_QUESTIONS})
              </p>
            </div>
            <button
              id="add-question-btn"
              type="button"
              disabled={questions.length >= MAX_QUESTIONS}
              onClick={handleAddQuestion}
              className="sticker-btn-sm inline-flex items-center gap-1 rounded-full bg-primary-container text-on-primary-container font-label text-[14px] font-semibold px-3.5 py-2 min-h-[44px] shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              <span>Soal</span>
            </button>
          </div>

          <div id="question-list" className="flex flex-col gap-gutter-sm">
            {questions.map((q, idx) => {
              const isSelected = idx === safeQIdx;
              const isValid = !questionValidationMsgs[idx];
              return (
                <div
                  key={q.id}
                  className={
                    isSelected
                      ? 'rounded-xl border-[3px] border-ink bg-primary-container/50 p-3 flex flex-col gap-2'
                      : 'rounded-xl border-2 border-ink bg-surface-container-low hover:bg-surface-container p-3 flex flex-col gap-2'
                  }
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveQIdx(idx);
                      setSaveError('');
                    }}
                    className="w-full text-left flex flex-col gap-1.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-display text-title-md text-ink tabular-nums min-w-0">
                        <span className="w-6 h-6 rounded-full bg-surface-container-lowest border-2 border-ink flex items-center justify-center font-label text-[12px] shrink-0">
                          {idx + 1}
                        </span>
                        <span className="truncate">{q.eq.trim() || 'Belum ada persamaan'}</span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border-2 border-ink px-2 py-0.5 font-label text-[12px] shrink-0 ${
                          isValid
                            ? 'bg-secondary-container text-on-secondary-container'
                            : 'bg-tertiary-container text-on-tertiary-container'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                          {isValid ? 'check_circle' : 'edit'}
                        </span>
                        <span>{isValid ? 'Siap' : 'Draf'}</span>
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveQuestion(idx, -1)}
                      aria-label={`Naikkan urutan soal ${idx + 1}`}
                      title="Naikkan urutan"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full border-2 border-ink bg-surface-container-lowest text-ink cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_upward</span>
                    </button>
                    <button
                      type="button"
                      disabled={idx === questions.length - 1}
                      onClick={() => handleMoveQuestion(idx, 1)}
                      aria-label={`Turunkan urutan soal ${idx + 1}`}
                      title="Turunkan urutan"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full border-2 border-ink bg-surface-container-lowest text-ink cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_downward</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        <article className="lg:col-span-8 sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-sm pb-gutter-md border-b-2 border-ink/15">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pack-title-input" className="font-label text-[14px] font-semibold text-on-surface">
                Nama paket
              </label>
              <input
                id="pack-title-input"
                type="text"
                value={packTitle}
                onChange={(e) => {
                  setPackTitle(e.target.value);
                  if (saveError) setSaveError('');
                }}
                placeholder="Contoh: Paket Latihan Pengurangan Kelas 2A"
                aria-invalid={(submitAttempted && !packTitleTrim) || undefined}
                className={`w-full rounded-md bg-surface-container-low border-2 px-3 py-2 min-h-[44px] font-title text-title-md text-ink focus:ring-0 ${
                  submitAttempted && !packTitleTrim ? 'border-ceri focus:border-ceri' : 'border-ink focus:border-ink'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-2">
              <h2 id="editor-title" className="font-headline text-headline-md text-on-surface">
                Soal {safeQIdx + 1} · {eqTrim || 'Baru'}
              </h2>
              {activeQuestionError ? (
                <span
                  id="validation-badge"
                  className="inline-flex items-center gap-1.5 rounded-full bg-error-container text-on-error-container border-2 border-ink px-3.5 py-1 font-label text-[14px] font-semibold"
                  role="status"
                  aria-live="polite"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">warning</span>
                  <span>{activeQuestionError}</span>
                </span>
              ) : publishValidationMsg ? (
                <span
                  id="validation-badge"
                  className="inline-flex items-center gap-1.5 rounded-full bg-tertiary-container text-on-tertiary-container border-2 border-ink px-3.5 py-1 font-label text-[14px] font-semibold"
                  role="status"
                  aria-live="polite"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">info</span>
                  <span>Soal {safeQIdx + 1} siap · Terbit perlu: {publishValidationMsg}</span>
                </span>
              ) : null}
            </div>
          </div>

          {isLegacyPack && (
            <div className="rounded-xl border-2 border-ink bg-tertiary-container/40 px-gutter-md py-3 font-body text-[14px] text-on-surface">
              Soal ini memakai format lama (kartu urutan benar &amp; pengecoh). Data lama di database tidak dihapus; isi Opsi dan Kunci jawaban baru lalu simpan untuk memperbarui formatnya.
            </div>
          )}

          <div className="grid grid-cols-1 gap-gutter-md">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="eq-input" className="font-label text-[14px] font-semibold text-on-surface">Persamaan</label>
              <input
                id="eq-input"
                type="text"
                value={eq}
                onChange={(e) => {
                  const val = e.target.value;
                  updateCurrentQuestion((q) => ({ ...q, eq: val }));
                }}
                placeholder="Contoh: 10 − 3 = ?"
                aria-invalid={(submitAttempted && !eqTrim) || undefined}
                className={`w-full rounded-md bg-surface-container-low border-2 px-3 py-2 min-h-[44px] font-display text-title-lg text-ink tabular-nums focus:ring-0 ${
                  submitAttempted && !eqTrim ? 'border-ceri focus:border-ceri' : 'border-ink focus:border-ink'
                }`}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="instruction-input" className="font-label text-[14px] font-semibold text-on-surface">
                Instruksi untuk siswa
              </label>
              <textarea
                id="instruction-input"
                rows={2}
                value={instruction}
                onChange={(e) => {
                  const val = e.target.value;
                  updateCurrentQuestion((q) => ({ ...q, instruction: val }));
                }}
                placeholder="Instruksi singkat untuk siswa..."
                className="w-full rounded-md bg-surface-container-low border-2 border-ink px-3 py-2 font-body text-body-lg text-on-surface focus:ring-0 focus:border-ink"
              />
            </div>
          </div>

          <section className="flex flex-col gap-gutter-sm" aria-labelledby="options-heading">
            <div className="flex items-center justify-between gap-2">
              <h3 id="options-heading" className="font-title text-title-lg text-on-surface">Opsi</h3>
              <span className="font-label text-[13px] font-semibold text-on-surface-variant tabular-nums">
                {options.length} / {MAX_OPTIONS} opsi (min. {MIN_OPTIONS})
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              {options.map((opt, idx) => {
                const optionNum = idx + 1;
                const canDelete = options.length > MIN_OPTIONS;
                return (
                  <div
                    key={idx}
                    className="flex items-center gap-2.5 bg-surface-container-low border-2 border-ink rounded-xl p-2.5"
                  >
                    <span className="w-8 h-8 rounded-full bg-primary-container border-2 border-ink flex items-center justify-center font-label text-[14px] font-bold text-ink shrink-0 tabular-nums">
                      {optionNum}
                    </span>
                    <input
                      id={`option-${optionNum}-input`}
                      type="text"
                      value={opt}
                      onChange={(e) => handleOptionChange(idx, e.target.value)}
                      placeholder={`Tulis teks opsi ${optionNum}...`}
                      aria-label={`Opsi ${optionNum}`}
                      aria-invalid={(submitAttempted && !opt.trim()) || undefined}
                      className={`flex-1 min-w-0 rounded-md bg-surface-container-lowest border-2 px-3 py-2 min-h-[44px] font-body text-body-lg text-on-surface focus:ring-0 ${
                        submitAttempted && !opt.trim() ? 'border-ceri focus:border-ceri' : 'border-ink focus:border-ink'
                      }`}
                    />
                    <button
                      type="button"
                      disabled={!canDelete}
                      onClick={() => handleRemoveOption(idx)}
                      aria-label={`Hapus opsi ${optionNum}`}
                      title={canDelete ? `Hapus opsi ${optionNum}` : `Minimal ${MIN_OPTIONS} opsi`}
                      className="inline-flex items-center justify-center rounded-full border-2 border-ink bg-surface-container-lowest hover:bg-error-container text-on-error-container w-10 h-10 shrink-0 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-surface-container-lowest"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <div>
              <button
                id="add-option-btn"
                type="button"
                disabled={options.length >= MAX_OPTIONS}
                onClick={handleAddOption}
                className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
                <span>Tambah opsi</span>
              </button>
            </div>
          </section>

          <section className="flex flex-col gap-gutter-sm" aria-labelledby="answer-keys-heading">
            <div className="flex items-center justify-between gap-2">
              <h3 id="answer-keys-heading" className="font-title text-title-lg text-on-surface">Kunci jawaban</h3>
              <span className="font-label text-[13px] font-semibold text-on-surface-variant">
                Tepat {ANSWER_KEY_LENGTH} langkah · Urutan klik = urutan jawaban
              </span>
            </div>

            {answerKeys.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant bg-surface-container-low border-2 border-dashed border-ink/40 rounded-xl px-gutter-md py-3">
                Belum ada kunci jawaban. Klik &ldquo;Tambah kunci jawaban&rdquo; lalu pilih nomor opsi sesuai urutannya.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {answerKeys.map((key, keyIdx) => {
                  const keyError = keyErrors[keyIdx];
                  return (
                    <div
                      key={keyIdx}
                      className={`rounded-xl border-2 border-ink p-gutter-md flex flex-col gap-3 ${
                        keyError ? 'bg-error-container/30' : 'bg-surface-container-low'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-title text-title-md text-on-surface">
                            Kunci #{keyIdx + 1}
                          </span>
                          <span className="inline-flex items-center rounded-full border-2 border-ink bg-surface-container-lowest px-3 py-0.5 font-label text-[14px] font-semibold text-ink tabular-nums">
                            {key.length > 0 ? key.join(' → ') : 'Belum dipilih'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveAnswerKey(keyIdx)}
                          aria-label={`Hapus kunci jawaban #${keyIdx + 1}`}
                          className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-surface-container-lowest hover:bg-error-container text-on-error-container font-label text-[13px] font-semibold px-3 py-1.5 min-h-[36px] cursor-pointer transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">delete</span>
                          <span>Hapus</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {options.map((_, optIdx) => {
                          const optionNum = optIdx + 1;
                          const posInKey = key.indexOf(optionNum);
                          const isSelected = posInKey !== -1;
                          const isFull = !isSelected && key.length >= ANSWER_KEY_LENGTH;
                          return (
                            <button
                              key={optionNum}
                              type="button"
                              disabled={isFull}
                              onClick={() => handleToggleKeyOption(keyIdx, optionNum)}
                              aria-pressed={isSelected}
                              className={`inline-flex items-center justify-center gap-1 rounded-full border-2 border-ink min-w-[44px] h-[44px] px-3 font-label text-[15px] font-bold transition-colors tabular-nums ${
                                isSelected
                                  ? 'bg-lima text-ink cursor-pointer'
                                  : isFull
                                    ? 'bg-surface-container-low text-on-surface-variant opacity-45 cursor-not-allowed'
                                    : 'bg-surface-container-lowest text-on-surface hover:bg-primary-container/50 cursor-pointer'
                              }`}
                            >
                              <span>{optionNum}</span>
                            </button>
                          );
                        })}
                      </div>

                      {keyError && (
                        <p className="font-body text-[14px] font-medium text-on-error-container" role="alert">
                          {keyError}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div>
              <button
                id="add-answer-key-btn"
                type="button"
                onClick={handleAddAnswerKey}
                className="sticker-btn-sm inline-flex items-center gap-1.5 rounded-full bg-primary-container text-on-primary-container font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
                <span>Tambah kunci jawaban</span>
              </button>
            </div>
          </section>

          <footer className="pt-gutter-md border-t-2 border-ink/15 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <button
                  id="duplicate-question-btn"
                  type="button"
                  disabled={questions.length >= MAX_QUESTIONS}
                  onClick={() => handleDuplicateQuestion(safeQIdx)}
                  className="sticker-btn-sm inline-flex items-center justify-center gap-1.5 rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer transition-transform duration-press disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">content_copy</span>
                  <span>Duplikat soal</span>
                </button>
                <button
                  id="delete-question-btn"
                  type="button"
                  onClick={() => handleDeleteQuestion(safeQIdx)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-surface-container-lowest hover:bg-error-container text-on-error-container font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                  <span>Hapus soal</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <button
                  id="save-problem-btn"
                  type="button"
                  onClick={() => saveCurrentPack('Draf', true)}
                  className="sticker-btn-sm inline-flex items-center justify-center gap-2 rounded-full bg-primary-container text-on-primary-container font-label text-[14px] sm:text-body-lg font-semibold px-gutter-lg py-2.5 min-h-[44px] cursor-pointer transition-transform duration-press"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">save</span>
                  <span>Draf</span>
                </button>
                <button
                  id="publish-problem-btn"
                  type="button"
                  onClick={() => saveCurrentPack(targetPack ? targetPack.status : 'Draf', false)}
                  className="sticker-btn inline-flex items-center justify-center gap-2 rounded-full bg-lima text-ink font-label text-[14px] sm:text-body-lg font-semibold px-gutter-lg py-2.5 min-h-[44px] cursor-pointer transition-transform duration-press"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">check_circle</span>
                  <span>Simpan</span>
                </button>
              </div>
            </div>

            {saveError && (
              <p
                id="save-error"
                className="rounded-md bg-error-container border-2 border-ceri px-3 py-2 font-body text-[14px] text-on-error-container font-semibold"
                role="alert"
              >
                {saveError}
              </p>
            )}

            {saveStatus && (
              <p id="save-status" className="font-body text-[14px] text-on-surface-variant" role="status" aria-live="polite">
                {saveStatus}
              </p>
            )}
          </footer>
        </article>
      </section>
    </TeacherLayout>
  );
}
