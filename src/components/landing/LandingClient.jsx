/*
 * Project    : Monsakun
 * Filename   : LandingClient.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Menampilkan halaman awal Monsakun beserta interaksi gerak maskot pada pointer.
 */

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMonsakun } from '@/context/MonsakunContext';
import { getActiveStudentClassId } from '@/utils/monsakunHelpers';

const WORDMARK_CHARS = 'Monsakun'.split('');

export default function LandingClient() {
  const { state, currentStudent } = useMonsakun();
  const [parallax, setParallax] = useState({ px: 0, py: 0 });
  const [waveKey, setWaveKey] = useState(0);
  const [waving, setWaving] = useState(false);

  const role = (state.session && state.session.role) || 'guest';
  const hasApprovedClass = role === 'student'
    ? Boolean(getActiveStudentClassId(currentStudent, state.session))
    : true;
  // Hormati preferensi reduced-motion pengguna untuk efek paralaks dan animasi gelombang.
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let mainLabel = 'Masuk';
  let mainTo = '/login';

  if (role === 'student') {
    mainLabel = 'Buka Beranda Siswa';
    mainTo = '/student';
  } else if (role === 'teacher') {
    mainLabel = 'Buka Beranda Guru';
    mainTo = '/teacher';
  }

  // Normalisasi posisi pointer ke rentang -1..1 agar offset paralaks seimbang.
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

  // Naikkan waveKey pada frame berikutnya supaya animasi CSS dapat diputar ulang.
  function handleWordmarkClick() {
    if (reduceMotion) return;
    setWaving(false);
    requestAnimationFrame(() => {
      setWaveKey((k) => k + 1);
      setWaving(true);
    });
  }

  return (
    <main className="hero-root" data-stage="lemon">
      <section
        className="hero-stage"
        id="atas"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <header className="hero-nav" aria-hidden="true" />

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
          {hasApprovedClass && (
            <div className="peek">
              <p className="peek__label">Soal hari ini</p>
              <p className="peek__eq">
                5 + 3 = <b>?</b>
              </p>
            </div>
          )}
        </footer>
      </section>
    </main>
  );
}
