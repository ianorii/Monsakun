'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMonsakun } from '@/context/MonsakunContext';
import { getActiveStudentClassId } from '@/utils/monsakunHelpers';

const STAGES = [
  { id: 'lemon', color: '#FFEC35', label: 'Panggung Lemon' },
  { id: 'ceri', color: '#E02F4B', label: 'Panggung Ceri' },
  { id: 'beri', color: '#FF86AE', label: 'Panggung Beri' },
  { id: 'lima', color: '#8ED12F', label: 'Panggung Lima' },
  { id: 'jeruk', color: '#FF8A1F', label: 'Panggung Jeruk' },
  { id: 'kola', color: '#C98B5E', label: 'Panggung Kola' },
];

const WORDMARK_CHARS = 'Monsakun'.split('');

export default function LandingClient() {
  const { state, currentStudent } = useMonsakun();
  const [stage, setStage] = useState('lemon');
  const [parallax, setParallax] = useState({ px: 0, py: 0 });
  const [waveKey, setWaveKey] = useState(0);
  const [waving, setWaving] = useState(false);

  const role = (state.session && state.session.role) || 'guest';
  const hasApprovedClass = role === 'student'
    ? Boolean(getActiveStudentClassId(currentStudent, state.session))
    : true;
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let mainLabel = 'Main sekarang';
  let mainTo = '/masuk';
  let navLabel = 'Masuk';
  let navTo = '/masuk';
  let peekTo = '/masuk';

  if (role === 'student') {
    mainLabel = 'Buka Beranda Siswa';
    mainTo = '/siswa';
    navLabel = state.session.name || 'Beranda Siswa';
    navTo = '/siswa';
    peekTo = '/susun-cerita';
  } else if (role === 'teacher') {
    mainLabel = 'Buka Beranda Guru';
    mainTo = '/guru';
    navLabel = 'Beranda Guru';
    navTo = '/guru';
    peekTo = '/susun-cerita';
  }

  function handlePointerMove(e) {
    if (reduceMotion || e.pointerType !== 'mouse') return;
    const b = e.currentTarget.getBoundingClientRect();
    setParallax({
      px: ((e.clientX - b.left) / b.width - 0.5) * 2,
      py: ((e.clientY - b.top) / b.height - 0.5) * 2,
    });
  }

  function handlePointerLeave() {
    if (reduceMotion) return;
    setParallax({ px: 0, py: 0 });
  }

  function handleWordmarkClick() {
    if (reduceMotion) return;
    setWaving(false);
    requestAnimationFrame(() => {
      setWaveKey((k) => k + 1);
      setWaving(true);
    });
  }

  return (
    <main className="hero-root" data-stage={stage}>
      <section
        className="hero-stage"
        id="atas"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <header className="hero-nav">
          <Link className="hero-pill" href={navTo}>
            {navLabel}
          </Link>
        </header>

        <div className="hero-center">
          <div className="cast" aria-hidden="true">
            <div className="cast__item cast__item--left">
              <span className="cast__bubble">5 + 3 berapa ya?</span>
              <img className="cast__char" src="/images/teman_monsa_kiri.png" alt="" />
            </div>
            <div className="cast__item cast__item--right">
              <span className="cast__bubble">Yuk susun ceritanya!</span>
              <img className="cast__char" src="/images/teman_monsa_kanan.png" alt="" />
            </div>
          </div>

          <div className="stage-copy">
            <div className="mobile-mascot" aria-hidden="true">
              <img src="/images/teman_monsa_pintar.png" alt="" />
            </div>

            <h1
              key={waveKey}
              className={`wm${waving ? ' wave' : ''}`}
              id="wm"
              aria-label="Monsakun"
              style={{ '--px': parallax.px, '--py': parallax.py }}
              onClick={handleWordmarkClick}
            >
              <span className="wm__layer wm__back" aria-hidden="true">
                {WORDMARK_CHARS.map((ch, i) => (
                  <span key={i} className="l" style={{ '--i': i }}>
                    {ch}
                  </span>
                ))}
              </span>
              <span className="wm__layer wm__front" aria-hidden="true">
                {WORDMARK_CHARS.map((ch, i) => (
                  <span key={i} className="l" style={{ '--i': i }}>
                    {ch}
                  </span>
                ))}
              </span>
            </h1>

            <div className="hero-actions">
              <Link className="hero-btn" href={mainTo}>
                {mainLabel}
              </Link>
            </div>
          </div>
        </div>

        <footer className="hero-foot">
          <div className="stages" role="group" aria-label="Pilih warna panggung">
            {STAGES.map((st) => (
              <button
                key={st.id}
                type="button"
                style={{ '--c': st.color }}
                aria-label={st.label}
                aria-pressed={stage === st.id ? 'true' : 'false'}
                onClick={() => setStage(st.id)}
              />
            ))}
          </div>

          {hasApprovedClass && (
            <Link className="peek" href={peekTo} aria-label="Lihat soal hari ini">
              <p className="peek__label">Soal hari ini</p>
              <p className="peek__eq">
                5 + 3 = <b>?</b>
              </p>
            </Link>
          )}
        </footer>
      </section>
    </main>
  );
}
