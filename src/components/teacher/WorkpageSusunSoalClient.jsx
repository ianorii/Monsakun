'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import TeacherLayout from '@/components/common/TeacherLayout';
import { useMonsakun } from '@/context/MonsakunContext';

const MIN_OPTIONS = 5;
const MAX_OPTIONS = 7;
const ANSWER_KEY_LENGTH = 3;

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
  const qEq = String((q && q.eq) || '').trim();
  const qOptions = (q && q.options) || [];
  const qKeys = (q && q.answerKeys) || [];
  const qOptionsOk =
    qOptions.length >= MIN_OPTIONS &&
    qOptions.length <= MAX_OPTIONS &&
    qOptions.every((opt) => opt.trim().length > 0);
  const { firstError } = validateAnswerKeys(qKeys, qOptions.length);
  const qHasKeys = qKeys.length > 0 && qKeys.every((k) => k.length > 0);
  if (!qEq) return 'Persamaan target belum diisi';
  if (!qOptionsOk) return 'Opsi belum lengkap (minimal 5 terisi)';
  if (!qHasKeys) return 'Kunci jawaban belum diisi';
  return firstError || '';
}

export default function WorkpageSusunSoalClient() {
  const { state, createPack, updatePack, deletePack, getPacksForClass } = useMonsakun();
  const searchParams = useSearchParams();
  const reqPackId = searchParams.get('packId') || '';

  const classes = state.classes || {};
  const classIds = Object.keys(classes);
  const initialClass =
    state.session && state.session.classId && classes[state.session.classId]
      ? state.session.classId
      : classIds[0] || '';

  const [selectedClass, setActiveClass] = useState('');
  const activeClass = selectedClass && classes[selectedClass] ? selectedClass : initialClass;
  const packs = activeClass ? getPacksForClass(activeClass, true) : [];

  const [activePackId, setActivePackId] = useState(null);
  const [loadedKey, setLoadedKey] = useState('');
  const [packTitle, setPackTitle] = useState('');
  const [questions, setQuestions] = useState(() => [createEmptyQuestion(1)]);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);
  const [saveStatus, setSaveStatus] = useState('');
  const [saveError, setSaveError] = useState('');
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const safeQIdx = Math.min(activeQuestionIdx, Math.max(0, questions.length - 1));
  const activeQ = questions[safeQIdx] || createEmptyQuestion(1);
  const eq = activeQ.eq;
  const instruction = activeQ.instruction;
  const options = activeQ.options;
  const answerKeys = activeQ.answerKeys;
  const isLegacyPack = Boolean(activeQ.isLegacy);
  const editorTitle = packTitle.trim() || (activePackId ? 'Editor Paket Soal' : 'Editor Paket Baru');

  function updateActiveQuestion(updater) {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === safeQIdx ? (typeof updater === 'function' ? updater(q) : { ...q, ...updater }) : q))
    );
  }

  function loadPackIntoForm(p, idx) {
    if (!p) return;
    setActivePackId(p.id);
    setPackTitle(p.title || `Paket #${(idx || 0) + 1}`);
    setQuestions(mapPackToQuestions(p));
    setActiveQuestionIdx(0);
    setSaveError('');
    setSubmitAttempted(false);
  }

  const targetKey = `${activeClass}::${reqPackId}::${packs.length}`;
  if (packs.length && targetKey !== loadedKey) {
    setLoadedKey(targetKey);
    if (reqPackId) {
      const idx = packs.findIndex((p) => p.id === reqPackId);
      if (idx !== -1) {
        loadPackIntoForm(packs[idx], idx);
      }
    } else if (!activePackId) {
      loadPackIntoForm(packs[0], 0);
    }
  }

  const classLabel =
    (activeClass && classes[activeClass] && classes[activeClass].label) ||
    (activeClass ? `Kelas ${activeClass}` : '—');

  const eqTrim = eq.trim();
  const { keyErrors } = validateAnswerKeys(answerKeys, options.length);
  const currentQValidationMsg = getQuestionValidationMsg(activeQ);
  const firstInvalidIdx = questions.findIndex((q) => Boolean(getQuestionValidationMsg(q)));
  const validationMsg = currentQValidationMsg
    || (firstInvalidIdx !== -1 ? `Soal #${firstInvalidIdx + 1}: ${getQuestionValidationMsg(questions[firstInvalidIdx])}` : '');

  const isFormValid = !validationMsg;

  function resetToNewForm() {
    setActivePackId(null);
    setPackTitle('');
    setQuestions([createEmptyQuestion(1)]);
    setActiveQuestionIdx(0);
    setSaveError('');
    setSubmitAttempted(false);
  }

  function handleNewProblem() {
    resetToNewForm();
    setSaveStatus('Editor paket soal baru siap diisi.');
  }

  function handleAddQuestionToPack() {
    const nextIdx = questions.length;
    setQuestions((prev) => [...prev, createEmptyQuestion(nextIdx + 1)]);
    setActiveQuestionIdx(nextIdx);
    setSaveError('');
    setSubmitAttempted(false);
  }

  function handleRemoveQuestionFromPack(removeIdx) {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((_, i) => i !== removeIdx));
    setActiveQuestionIdx((prevIdx) => {
      if (removeIdx < prevIdx) return prevIdx - 1;
      if (removeIdx === prevIdx) return Math.max(0, prevIdx - 1);
      return prevIdx;
    });
    setSaveError('');
  }

  function handleOptionChange(idx, value) {
    updateActiveQuestion((q) => ({
      ...q,
      options: q.options.map((item, i) => (i === idx ? value : item)),
    }));
    if (saveError) setSaveError('');
  }

  function handleAddOption() {
    updateActiveQuestion((q) => ({
      ...q,
      options: q.options.length >= MAX_OPTIONS ? q.options : [...q.options, ''],
    }));
  }

  function handleRemoveOption(removeIdx) {
    if (options.length <= MIN_OPTIONS) return;
    const removedNum = removeIdx + 1;
    updateActiveQuestion((q) => ({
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
    updateActiveQuestion((q) => ({
      ...q,
      answerKeys: [...q.answerKeys, []],
    }));
  }

  function handleRemoveAnswerKey(removeIdx) {
    updateActiveQuestion((q) => ({
      ...q,
      answerKeys: q.answerKeys.filter((_, i) => i !== removeIdx),
    }));
  }

  function handleToggleKeyOption(keyIdx, optionNum) {
    updateActiveQuestion((q) => ({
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
    if (saveError) setSaveError('');
  }

  async function saveCurrentPack(targetStatus, forceCreate = false, allowIncomplete = false) {
    if (!allowIncomplete && !isFormValid) {
      setSubmitAttempted(true);
      setSaveStatus('');
      setSaveError(validationMsg || 'Lengkapi data soal sebelum menyimpan.');
      if (!currentQValidationMsg && firstInvalidIdx !== -1) {
        setActiveQuestionIdx(firstInvalidIdx);
      } else if (!eqTrim) {
        document.getElementById('eq-input')?.focus();
      } else {
        const firstEmptyOptIdx = options.findIndex((opt) => !opt.trim());
        if (firstEmptyOptIdx !== -1) {
          document.getElementById(`option-${firstEmptyOptIdx + 1}-input`)?.focus();
        }
      }
      return;
    }

    setSaveError('');
    if (!allowIncomplete) setSubmitAttempted(false);

    const existingPack = !forceCreate ? packs.find((p) => p.id === activePackId) : null;
    const normalizedQuestions = questions.map((q, idx) => ({
      id: forceCreate || String(q.id || '').startsWith('q_tmp_') ? '' : q.id,
      orderNo: idx + 1,
      eq: String(q.eq || '').trim(),
      instruction: String(q.instruction || '').trim(),
      hint: String(q.instruction || '').trim(),
      options: (q.options || []).map((opt) => String(opt || '').trim()),
      answerKeys: q.answerKeys || [],
    }));
    const firstEq = normalizedQuestions[0] ? normalizedQuestions[0].eq : '';

    const payload = {
      title: packTitle.trim() || (existingPack ? existingPack.title : `Paket Baru${firstEq ? ` · ${firstEq}` : ''}`),
      classId: activeClass,
      status: targetStatus || (existingPack && existingPack.status) || 'Draf',
      questions: normalizedQuestions,
    };

    try {
      const saved = existingPack
        ? await updatePack(existingPack.id, payload)
        : await createPack(payload);
      setActivePackId(saved.id);
      setPackTitle(saved.title);
      setQuestions(mapPackToQuestions(saved));
      if (forceCreate) {
        setSaveStatus('Paket soal diduplikat sebagai draf baru.');
      } else {
        const totalQ = (saved.questions && saved.questions.length) || 1;
        setSaveStatus(
          saved.status === 'Siap'
            ? `Diterbitkan! "${saved.title}" (${totalQ} soal) sekarang tampil untuk siswa ${classLabel}.`
            : `Draf "${saved.title}" (${totalQ} soal) berhasil disimpan ke database.`
        );
      }
    } catch (err) {
      setSaveStatus((err && err.message) || 'Gagal menyimpan paket soal.');
    }
  }

  async function handleDelete() {
    if (!activePackId) return;
    try {
      await deletePack(activePackId);
      const remaining = packs.filter((p) => p.id !== activePackId);
      if (remaining.length) {
        loadPackIntoForm(remaining[0], 0);
      } else {
        resetToNewForm();
      }
      setSaveStatus('Soal dihapus dari database.');
    } catch (err) {
      setSaveStatus((err && err.message) || 'Gagal menghapus soal.');
    }
  }

  function handleSwitchClass(nextClass) {
    setActiveClass(nextClass);
    setActivePackId(null);
    setSaveStatus('');
  }

  const previewUrl = activePackId
    ? `/susun-cerita?preview=1&packId=${encodeURIComponent(activePackId)}`
    : '/susun-cerita?preview=1';

  return (
    <TeacherLayout activeNav="authoring" activeClass={activeClass} onClassChange={handleSwitchClass}>
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            Susun Soal · <span id="header-class-name">{classLabel}</span>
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
            onClick={() => saveCurrentPack('Siap')}
            className="sticker-btn inline-flex items-center justify-center gap-gutter-sm rounded-full bg-lima text-ink font-label px-gutter-lg py-2.5 transition-transform duration-press ease-press cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">publish</span>
            <span>Terbitkan</span>
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <aside className="lg:col-span-4 sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">Daftar paket</h2>
              <p className="font-body text-[14px] text-on-surface-variant">
                {classLabel} · {packs.length} paket
              </p>
            </div>
            <button
              id="new-problem-btn"
              type="button"
              onClick={handleNewProblem}
              className="sticker-btn-sm inline-flex items-center gap-1 rounded-full bg-primary-container text-on-primary-container font-label text-[14px] font-semibold px-3.5 py-2 min-h-[44px] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              <span>Baru</span>
            </button>
          </div>

          <div id="problem-list" className="flex flex-col gap-gutter-sm">
            {packs.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant py-2">
                Belum ada paket soal di kelas ini. Klik &ldquo;+ Baru&rdquo; untuk membuatnya.
              </p>
            ) : (
              packs.map((p, idx) => {
                const isSelected = p.id === activePackId;
                const isReady = p.status === 'Siap';
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => loadPackIntoForm(p, idx)}
                    className={
                      isSelected
                        ? 'problem-item w-full text-left rounded-xl border-[3px] border-ink bg-primary-container/50 p-gutter-md flex flex-col gap-1.5 cursor-pointer'
                        : 'problem-item w-full text-left rounded-xl border-2 border-ink bg-surface-container-low hover:bg-surface-container p-gutter-md flex flex-col gap-1.5 cursor-pointer'
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-display text-title-md text-ink tabular-nums">
                        <span className="w-6 h-6 rounded-full bg-surface-container-lowest border-2 border-ink flex items-center justify-center font-label text-[12px] shrink-0">
                          {idx + 1}
                        </span>
                        <span>{p.eq || 'Tanpa persamaan'}</span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border-2 border-ink px-2.5 py-0.5 font-label text-[13px] shrink-0 ${
                          isReady
                            ? 'bg-secondary-container text-on-secondary-container'
                            : 'bg-tertiary-container text-on-tertiary-container'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          {isReady ? 'check_circle' : 'edit'}
                        </span>
                        <span>{p.status}</span>
                      </span>
                    </div>
                    <p className="font-body text-[14px] text-on-surface-variant">
                      {p.title} · {(p.questions && p.questions.length) || p.questionCount || 1} soal
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <article className="lg:col-span-8 sticker-card bg-surface-container-lowest rounded-xl p-gutter-lg flex flex-col gap-gutter-lg">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-md border-b-2 border-ink/15">
            <div>
              <h2 id="editor-title" className="font-headline text-headline-md text-on-surface">{editorTitle}</h2>
            </div>
            {validationMsg && (
              <span
                id="validation-badge"
                className="inline-flex items-center gap-1.5 rounded-full bg-error-container text-on-error-container border-2 border-ink px-3.5 py-1 font-label text-[14px] font-semibold"
                role="status"
                aria-live="polite"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">warning</span>
                <span>{validationMsg}</span>
              </span>
            )}
          </div>

          {isLegacyPack && (
            <div className="rounded-xl border-2 border-ink bg-tertiary-container/40 px-gutter-md py-3 font-body text-[14px] text-on-surface">
              Soal ini memakai format lama (kartu urutan benar &amp; pengecoh). Data lama di database tidak dihapus; isi Opsi dan Kunci jawaban baru lalu simpan untuk memperbarui formatnya.
            </div>
          )}

          <div className="grid grid-cols-1 gap-gutter-md">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pack-title-input" className="font-label text-[14px] font-semibold text-on-surface">
                Judul Paket
              </label>
              <input
                id="pack-title-input"
                type="text"
                value={packTitle}
                onChange={(e) => setPackTitle(e.target.value)}
                placeholder="Contoh: Paket #1 · Penjumlahan Dasar"
                className="w-full rounded-md bg-surface-container-low border-2 border-ink px-3 py-2 min-h-[44px] font-body text-body-lg text-on-surface focus:ring-0 focus:border-ink"
              />
            </div>

            <div className="flex flex-col gap-2 rounded-xl border-2 border-ink bg-surface-container-low p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label text-[14px] font-semibold text-on-surface">
                  Daftar Soal dalam Paket ({questions.length} soal)
                </span>
                <button
                  id="add-question-btn"
                  type="button"
                  onClick={handleAddQuestionToPack}
                  className="sticker-btn-sm inline-flex items-center gap-1 rounded-full bg-lima text-ink font-label text-[13px] font-semibold px-3 py-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
                  <span>Tambah Soal</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {questions.map((qItem, qIdx) => {
                  const isCurrent = qIdx === safeQIdx;
                  const qHasErr = Boolean(getQuestionValidationMsg(qItem));
                  return (
                    <div key={qItem.id || qIdx} className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setActiveQuestionIdx(qIdx)}
                        className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-1.5 font-label text-[13px] font-semibold cursor-pointer transition-colors ${
                          isCurrent
                            ? 'bg-primary-container text-on-primary-container'
                            : 'bg-surface-container-lowest text-on-surface hover:bg-surface-container'
                        }`}
                      >
                        <span>Soal #{qIdx + 1}</span>
                        {qItem.eq && (
                          <span className="text-[12px] opacity-80 tabular-nums">({qItem.eq})</span>
                        )}
                        {qHasErr && (
                          <span className="w-2 h-2 rounded-full bg-ceri" aria-hidden="true" />
                        )}
                      </button>
                      {questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveQuestionFromPack(qIdx)}
                          aria-label={`Hapus Soal #${qIdx + 1}`}
                          title={`Hapus Soal #${qIdx + 1}`}
                          className="inline-flex items-center justify-center w-7 h-7 rounded-full border-2 border-ink bg-surface-container-lowest hover:bg-error-container text-on-error-container cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">close</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="eq-input" className="font-label text-[14px] font-semibold text-on-surface">
                Persamaan · Soal #{safeQIdx + 1}
              </label>
              <input
                id="eq-input"
                type="text"
                value={eq}
                onChange={(e) => {
                  updateActiveQuestion({ eq: e.target.value });
                  if (saveError) setSaveError('');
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
                Instruksi untuk siswa · Soal #{safeQIdx + 1}
              </label>
              <textarea
                id="instruction-input"
                rows={2}
                value={instruction}
                onChange={(e) => updateActiveQuestion({ instruction: e.target.value })}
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
                Belum ada kunci jawaban. Klik &ldquo;+ Tambah kunci jawaban&rdquo; lalu pilih nomor opsi sesuai urutannya.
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
                  id="duplicate-btn"
                  type="button"
                  onClick={() => saveCurrentPack('Draf', true, true)}
                  className="sticker-btn-sm inline-flex items-center justify-center gap-1.5 rounded-full bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer transition-transform duration-press"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">content_copy</span>
                  <span>Duplikat</span>
                </button>
                <button
                  id="delete-btn"
                  type="button"
                  disabled={!activePackId}
                  onClick={handleDelete}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-surface-container-lowest hover:bg-error-container text-on-error-container font-label text-[14px] font-semibold px-4 py-2 min-h-[44px] cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                  <span>Hapus soal</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <button
                  id="save-problem-btn"
                  type="button"
                  onClick={() => saveCurrentPack('Draf', false, true)}
                  className="sticker-btn-sm inline-flex items-center justify-center gap-2 rounded-full bg-primary-container text-on-primary-container font-label text-[14px] sm:text-body-lg font-semibold px-gutter-lg py-2.5 min-h-[44px] cursor-pointer transition-transform duration-press"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">save</span>
                  <span>Draf</span>
                </button>
                <button
                  id="publish-problem-btn"
                  type="button"
                  onClick={() => {
                    const existing = packs.find((p) => p.id === activePackId);
                    saveCurrentPack(existing ? existing.status : 'Draf');
                  }}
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
