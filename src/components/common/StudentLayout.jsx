/*
 * Project    : Monsakun
 * Filename   : StudentLayout.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Menyediakan kerangka navigasi, bilah sisi, dan aksi keluar untuk halaman siswa.
 */

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import StudentAvatar from "@/components/common/StudentAvatar";
import { useMonsakun } from "@/context/MonsakunContext";
import { getActiveStudentClassId } from "@/utils/monsakunHelpers";
import { calculateOverallScoring } from "@/utils/scoring";

export default function StudentLayout({
  activeNav,
  rankHref,
  classId,
  children,
}) {
  const { state, currentStudent, getPacksForClass } = useMonsakun();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeClassId = getActiveStudentClassId(currentStudent, state.session);
  const stuClass = classId || activeClassId;
  const packs = stuClass ? getPacksForClass(stuClass, false) : [];
  const overallScoring = currentStudent
    ? calculateOverallScoring({
        packs,
        attempts: currentStudent.scoringAttempts || [],
      })
    : { totalScore: 0 };

  const studentDisplay = currentStudent
    ? currentStudent.username || currentStudent.name || "Siswa"
    : "Siswa";
  const resolvedRankHref = rankHref || "/student/leaderboard";

  const navItems = [
    { key: "home", to: "/student", icon: "home", label: "Beranda" },
    {
      key: "leaderboard",
      to: resolvedRankHref,
      icon: "emoji_events",
      label: "Peringkat",
    },
  ];

  useEffect(() => {
    if (!drawerOpen) return;
    function handleKeyDown(e) {
      if (e.key === "Escape") setDrawerOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen]);

  async function handleLogout(e) {
    e.preventDefault();
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    window.location.assign("/");
  }

  const sidebarContent = (isMobileDrawer = false) => (
    <div className="flex flex-col justify-between gap-gutter-lg h-full">
      <div className="flex flex-col gap-gutter-md">
        {isMobileDrawer && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Tutup menu"
              className="sticker-btn-sm inline-flex items-center justify-center rounded-full bg-surface-container-lowest text-ink w-11 h-11 cursor-pointer transition-transform duration-press focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span
                className="material-symbols-outlined text-[22px]"
                aria-hidden="true"
              >
                close
              </span>
            </button>
          </div>
        )}

        <div className="flex items-center gap-2 rounded-xl bg-surface-container-lowest border-[3px] border-ink px-3.5 py-2.5 shadow-[0_3px_0_#2E170D] font-label text-[15px] font-bold text-ink tabular-nums">
          <span
            className="material-symbols-outlined text-[20px] text-jeruk shrink-0"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            star
          </span>
          <span className="truncate">{overallScoring.totalScore} skor</span>
        </div>

        <nav
          aria-label="Navigasi Siswa"
          className="flex flex-col gap-gutter-xs"
        >
          {navItems.map((item) => {
            const isCurrent = activeNav === item.key;
            return (
              <Link
                key={item.key}
                href={item.to}
                onClick={() => setDrawerOpen(false)}
                aria-current={isCurrent ? "page" : undefined}
                className={
                  isCurrent
                    ? "sticker-btn-sm flex items-center gap-gutter-sm rounded-full bg-surface-container-lowest text-on-surface px-gutter-md py-2.5 min-h-[44px] font-label text-[15px] font-semibold focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
                    : "flex items-center gap-gutter-sm rounded-full text-on-primary-container hover:bg-surface-container-lowest/60 px-gutter-md py-2.5 min-h-[44px] font-label text-[15px] font-semibold transition-colors duration-press focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
                }
              >
                <span
                  className="material-symbols-outlined text-[20px]"
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-gutter-sm">
        <Link
          href="/student/profile"
          title="Ganti Foto Profil"
          aria-label="Ganti Foto Profil"
          onClick={() => setDrawerOpen(false)}
          aria-current={activeNav === "profile" ? "page" : undefined}
          className={`group flex items-center justify-between gap-gutter-sm rounded-xl border-[3px] border-ink p-3 shadow-[0_4px_0_#2E170D] transition-[transform,box-shadow,background-color] duration-press hover:-translate-y-0.5 hover:shadow-[0_6px_0_#2E170D] active:translate-y-[3px] active:shadow-[0_1px_0_#2E170D] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink ${
            activeNav === "profile"
              ? "bg-primary-container"
              : "bg-surface-container-lowest hover:bg-surface-container-low"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <StudentAvatar
              student={currentStudent}
              sizeClass="w-10 h-10 text-label-md"
            />
            <p
              title={studentDisplay}
              className="font-display text-[16px] leading-tight font-extrabold text-on-surface truncate"
            >
              {studentDisplay}
            </p>
          </div>
        </Link>

        <button
          id={isMobileDrawer ? "logout-btn-mobile" : "logout-btn"}
          type="button"
          onClick={handleLogout}
          className="sticker-btn-sm w-full inline-flex items-center justify-center gap-2 rounded-full bg-beri text-ink px-4 py-2.5 min-h-[44px] font-label text-label-md transition-transform duration-press cursor-pointer focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <span
            className="material-symbols-outlined text-[18px]"
            aria-hidden="true"
          >
            logout
          </span>
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="dash-bg text-on-surface font-body antialiased min-h-dvh flex flex-col lg:flex-row">
      {/* Top bar tipis untuk mobile */}
      <div className="lg:hidden sticky top-0 z-30 sidebar-grad border-b-[3px] border-ink px-gutter-md py-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Buka menu navigasi"
          aria-expanded={drawerOpen}
          aria-controls="student-mobile-drawer"
          className="sticker-btn-sm inline-flex items-center justify-center rounded-full bg-surface-container-lowest text-ink w-11 h-11 cursor-pointer transition-transform duration-press focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <span
            className="material-symbols-outlined text-[24px]"
            aria-hidden="true"
          >
            menu
          </span>
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest border-[3px] border-ink px-3 py-1 min-h-[40px] font-label text-[14px] font-bold text-ink tabular-nums">
          <span
            className="material-symbols-outlined text-[18px] text-jeruk"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            star
          </span>
          <span>{overallScoring.totalScore} skor</span>
        </span>
      </div>

      {/* Drawer mobile */}
      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi siswa"
        >
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            id="student-mobile-drawer"
            className="relative z-10 w-64 max-w-[82vw] sidebar-grad border-r-[3px] border-ink p-gutter-lg flex flex-col min-h-dvh overflow-y-auto"
          >
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Sidebar desktop */}
      <aside className="hidden lg:flex lg:w-64 shrink-0 sidebar-grad border-r-[3px] border-ink p-gutter-lg flex-col lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto">
        {sidebarContent(false)}
      </aside>

      <main className="flex-1 p-gutter-md sm:p-gutter-lg lg:p-page-margin max-w-[1280px] mx-auto w-full flex flex-col gap-gutter-xl">
        {children}
      </main>
    </div>
  );
}
