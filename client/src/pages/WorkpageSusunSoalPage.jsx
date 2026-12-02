import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import TeacherLayout from '../components/TeacherLayout';
import { useMonsakun } from '../context/MonsakunContext';

const PATTERNS = [
  { value: 'Pengurangan diambil (a - b = ?)', label: 'Pengurangan diambil' },
  { value: 'Penjumlahan gabung (a + b = ?)', label: 'Penjumlahan gabung' },
  { value: 'Perbandingan selisih (? - b = c)', label: 'Perbandingan selisih' },
  { value: 'Penjumlahan bertambah (a + ? = c)', label: 'Penjumlahan bertambah' }
];

export default function WorkpageSusunSoalPage() {
  const { state, createPack, updatePack, deletePack, getPacksForClass } = useMonsakun();
  const location = useLocation();
  const params = new URLSearchParams(location.search || '');
  const reqPackId = params.get('packId') || '';

  const classes = state.classes || {};
  const classIds = Object.keys(classes);
  const initialClass =
    state.session && state.session.classId && classes[state.session.classId]
      ? state.session.classId
      : classIds[0] || '';

  const [activeClass, setActiveClass] = useState(initialClass);
  const packs = activeClass ? getPacksForClass(activeClass, true) : [];

  const [activePackId, setActivePackId] = useState(null);
  const [editorTitle, setEditorTitle] = useState('Editor Soal Baru');
  const [eq, setEq] = useState('');
  const [pattern, setPattern] = useState(PATTERNS[0].value);
  const [instruction, setInstruction] = useState('');
  const [card1, setCard1] = useState('');
  const [card2, setCard2] = useState('');
  const [card3, setCard3] = useState('');
  const [decoy1, setDecoy1] = useState('');
  const [diag1, setDiag1] = useState('');
  const [decoy2, setDecoy2] = useState('');
  const [diag2, setDiag2] = useState('');
  const [saveStatus, setSaveStatus] = useState('');

  useEffect(() => {
    document.title = 'Monsakun — Workpage Susun Soal Guru';
  }, []);

  useEffect(() => {
    if (!activeClass && initialClass) {
      setActiveClass(initialClass);
    } else if (activeClass && classIds.length && !classes[activeClass]) {
      setActiveClass(classIds[0] || '');
    }
  }, [initialClass, classIds.length]);

  function loadPackIntoForm(p, idx) {
    if (!p) return;
    setActivePackId(p.id);
    setEditorTitle(p.title || `Editor Soal #${(idx || 0) + 1}`);
    setEq(p.eq || '');
    if (p.pattern) setPattern(p.pattern);
    setInstruction(p.instruction || '');
    setCard1(p.cards && p.cards[0] ? p.cards[0].text : '');
    setCard2(p.cards && p.cards[1] ? p.cards[1].text : '');
    setCard3(p.cards && p.cards[2] ? p.cards[2].text : '');
    setDecoy1(p.decoys && p.decoys[0] ? p.decoys[0].text : '');
    setDiag1(p.decoys && p.decoys[0] ? p.decoys[0].feedback : '');
    setDecoy2(p.decoys && p.decoys[1] ? p.decoys[1].text : '');
    setDiag2(p.decoys && p.decoys[1] ? p.decoys[1].feedback : '');
  }

  useEffect(() => {
    if (reqPackId) {
      const idx = packs.findIndex((p) => p.id === reqPackId);
      if (idx !== -1) {
        loadPackIntoForm(packs[idx], idx);
        return;
      }
    }
    if (packs.length && !activePackId) {
      loadPackIntoForm(packs[0], 0);
    }
  }, [activeClass, reqPackId, packs.length]);

  const classLabel = (activeClass && classes[activeClass] && classes[activeClass].label) || (activeClass ? `Kelas ${activeClass}` : '—');
  const eqTrim = eq.trim();
  const cardsOk = card1.trim() && card2.trim() && card3.trim();
  const validationMsg = !eqTrim
    ? 'Persamaan target belum diisi'
    : !cardsOk
      ? 'Lengkapi 3 kartu cerita dulu'
      : '';

  function handleNewProblem() {
    setActivePackId(null);
    setEditorTitle('Editor Soal Baru');
    setEq('8 − 2 = ?');
    setInstruction('Buatlah soal pengurangan dengan hasil akhir 6');
    setCard1('Di meja ada 8 kue donat.');
    setCard2('Adik memakan 2 kue donat.');
    setCard3('Berapa kue donat yang tersisa di meja?');
    setDecoy1('Ibu membeli 2 kue donat lagi.');
    setDiag1('Ceritanya menambah, padahal persamaannya mengurangi (− 2).');
    setDecoy2('Berapa kue donat yang dimakan adik?');
    setDiag2('Pertanyaan menanyakan yang dimakan, bukan sisa kue di meja.');
    setSaveStatus('Draf soal baru siap disimpan atau diterbitkan.');
  }

  async function saveCurrentPack(targetStatus, forceCreate = false) {
    const existingPack = !forceCreate ? packs.find((p) => p.id === activePackId) : null;
    const eqVal = eq.trim() || '8 − 2 = ?';
    const decoys = [];
    if (decoy1.trim()) {
      decoys.push({
        id: 'd1',
        text: decoy1.trim(),
        feedback: diag1.trim() || 'Periksa kembali tanda operasi pada persamaan.'
      });
    }
    if (decoy2.trim()) {
      decoys.push({
        id: 'd2',
        text: decoy2.trim(),
        feedback: diag2.trim() || 'Periksa kembali tokoh atau benda dalam cerita.'
      });
    }

    const payload = {
      title: existingPack ? existingPack.title : `Paket Baru · ${eqVal}`,
      classId: activeClass,
      status: targetStatus || (existingPack && existingPack.status) || 'Draf',
      eq: eqVal,
      pattern,
      instruction: instruction.trim(),
      hint: instruction.trim(),
      cards: [
        { id: 'c1', text: card1.trim() || 'Kartu awal' },
        { id: 'c2', text: card2.trim() || 'Kartu perubahan' },
        { id: 'c3', text: card3.trim() || 'Kartu pertanyaan' }
      ],
      decoys
    };

    try {
      const saved = existingPack
        ? await updatePack(existingPack.id, payload)
        : await createPack(payload);
      setActivePackId(saved.id);
      setEditorTitle(saved.title);
      if (forceCreate) {
        setSaveStatus('Soal diduplikat sebagai draf baru.');
      } else {
        setSaveStatus(
          saved.status === 'Siap'
            ? `Diterbitkan! Soal "${saved.eq}" sekarang tampil di halaman Susun Cerita siswa ${classLabel}.`
            : `Draf soal "${saved.eq}" berhasil disimpan ke database.`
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
        setActivePackId(null);
        setEditorTitle('Editor Soal Baru');
        setEq('');
        setInstruction('');
        setCard1('');
        setCard2('');
        setCard3('');
        setDecoy1('');
        setDiag1('');
        setDecoy2('');
        setDiag2('');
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
    ? `/story-puzzle/StoryPuzzle.html?preview=1&packId=${encodeURIComponent(activePackId)}`
    : '/story-puzzle/StoryPuzzle.html?preview=1';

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
            to={previewUrl}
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
              <h2 className="font-headline text-headline-md text-on-surface">Daftar soal</h2>
              <p className="font-body text-[14px] text-on-surface-variant">
                {classLabel} · {packs.length} soal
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
                        <span>{p.eq}</span>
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
                    <p className="font-body text-[14px] text-on-surface-variant">{p.title}</p>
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
              <span className="inline-flex items-center gap-1.5 rounded-full bg-error-container text-on-error-container border-2 border-ink px-3.5 py-1 font-label text-[14px] font-semibold">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">warning</span>
                <span>{validationMsg}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md">
            <div className="md:col-span-4 flex flex-col gap-1.5">
              <label htmlFor="eq-input" className="font-label text-[14px] font-semibold text-on-surface">Persamaan</label>
              <input
                id="eq-input"
                type="text"
                value={eq}
                onChange={(e) => setEq(e.target.value)}
                placeholder="Contoh: 10 − 3 = ?"
                className="w-full rounded-md bg-surface-container-low border-2 border-ink px-3 py-2 min-h-[44px] font-display text-title-lg text-ink tabular-nums focus:ring-0 focus:border-ink"
              />
            </div>

            <div className="md:col-span-8 flex flex-col gap-1.5">
              <label htmlFor="pattern-select" className="font-label text-[14px] font-semibold text-on-surface">Pola soal cerita</label>
              <select
                id="pattern-select"
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                className="w-full rounded-md bg-surface-container-low border-2 border-ink px-3 py-2.5 min-h-[44px] font-body text-body-lg text-on-surface focus:ring-0 focus:border-ink"
              >
                {PATTERNS.map((pt) => (
                  <option key={pt.value} value={pt.value}>{pt.label}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-12 flex flex-col gap-1.5">
              <label htmlFor="instruction-input" className="font-label text-[14px] font-semibold text-on-surface">
                Instruksi untuk siswa
              </label>
              <textarea
                id="instruction-input"
                rows={2}
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Instruksi singkat untuk siswa..."
                className="w-full rounded-md bg-surface-container-low border-2 border-ink px-3 py-2 font-body text-body-lg text-on-surface focus:ring-0 focus:border-ink"
              />
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-lg text-on-surface">Urutan benar</h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
              <div className="bg-surface-container-low border-2 border-ink rounded-xl p-gutter-md flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-lima border-2 border-ink flex items-center justify-center font-label text-label-sm text-ink shrink-0">1</span>
                  <label htmlFor="card-1-input" className="font-title text-title-md text-on-surface">Awal cerita</label>
                </div>
                <textarea
                  id="card-1-input"
                  rows={3}
                  value={card1}
                  onChange={(e) => setCard1(e.target.value)}
                  className="w-full rounded-md bg-surface-container-lowest border-2 border-ink p-2.5 font-body text-body-lg text-on-surface focus:ring-0 focus:border-ink"
                />
              </div>

              <div className="bg-surface-container-low border-2 border-ink rounded-xl p-gutter-md flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-jeruk border-2 border-ink flex items-center justify-center font-label text-label-sm text-ink shrink-0">2</span>
                  <label htmlFor="card-2-input" className="font-title text-title-md text-on-surface">Apa yang terjadi?</label>
                </div>
                <textarea
                  id="card-2-input"
                  rows={3}
                  value={card2}
                  onChange={(e) => setCard2(e.target.value)}
                  className="w-full rounded-md bg-surface-container-lowest border-2 border-ink p-2.5 font-body text-body-lg text-on-surface focus:ring-0 focus:border-ink"
                />
              </div>

              <div className="bg-surface-container-low border-2 border-ink rounded-xl p-gutter-md flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-lemon border-2 border-ink flex items-center justify-center font-label text-label-sm text-ink shrink-0">3</span>
                  <label htmlFor="card-3-input" className="font-title text-title-md text-on-surface">Pertanyaan</label>
                </div>
                <textarea
                  id="card-3-input"
                  rows={3}
                  value={card3}
                  onChange={(e) => setCard3(e.target.value)}
                  className="w-full rounded-md bg-surface-container-lowest border-2 border-ink p-2.5 font-body text-body-lg text-on-surface focus:ring-0 focus:border-ink"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-lg text-on-surface">Kartu pengecoh</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <div className="bg-tertiary-container/40 border-2 border-ink rounded-xl p-gutter-md flex flex-col gap-2">
                <label htmlFor="decoy-1-input" className="font-label text-[14px] font-semibold text-on-surface">Pengecoh 1 · operasi</label>
                <textarea
                  id="decoy-1-input"
                  rows={2}
                  value={decoy1}
                  onChange={(e) => setDecoy1(e.target.value)}
                  className="w-full rounded-md bg-surface-container-lowest border-2 border-ink px-3 py-2 font-body text-body-lg text-on-surface focus:ring-0 focus:border-ink"
                />
                <label htmlFor="diag-1-input" className="font-label text-[14px] font-semibold text-on-surface-variant">Pesan umpan balik</label>
                <textarea
                  id="diag-1-input"
                  rows={2}
                  value={diag1}
                  onChange={(e) => setDiag1(e.target.value)}
                  className="w-full rounded-md bg-surface-container-lowest border-2 border-ink px-3 py-2 font-body text-body-md text-on-surface focus:ring-0 focus:border-ink"
                />
              </div>

              <div className="bg-tertiary-container/40 border-2 border-ink rounded-xl p-gutter-md flex flex-col gap-2">
                <label htmlFor="decoy-2-input" className="font-label text-[14px] font-semibold text-on-surface">Pengecoh 2 · tokoh</label>
                <textarea
                  id="decoy-2-input"
                  rows={2}
                  value={decoy2}
                  onChange={(e) => setDecoy2(e.target.value)}
                  className="w-full rounded-md bg-surface-container-lowest border-2 border-ink px-3 py-2 font-body text-body-lg text-on-surface focus:ring-0 focus:border-ink"
                />
                <label htmlFor="diag-2-input" className="font-label text-[14px] font-semibold text-on-surface-variant">Pesan umpan balik</label>
                <textarea
                  id="diag-2-input"
                  rows={2}
                  value={diag2}
                  onChange={(e) => setDiag2(e.target.value)}
                  className="w-full rounded-md bg-surface-container-lowest border-2 border-ink px-3 py-2 font-body text-body-md text-on-surface focus:ring-0 focus:border-ink"
                />
              </div>
            </div>
          </div>

          <footer className="pt-gutter-md border-t-2 border-ink/15 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <button
                  id="duplicate-btn"
                  type="button"
                  onClick={() => saveCurrentPack('Draf', true)}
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
                  onClick={() => saveCurrentPack('Draf')}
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

