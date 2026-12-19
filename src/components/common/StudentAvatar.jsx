/*
 * Project    : Monsakun
 * Filename   : StudentAvatar.jsx
 * Programmer : Muhammad Rian Anugrah
 * Email      : rian22anugrah@student.upi.edu
 * Description: Menampilkan foto profil siswa atau inisial nama dengan warna latar cadangan.
 */

import { getInitials, normalizeImageSrc } from '@/utils/monsakunHelpers';

export default function StudentAvatar({ student, sizeClass = 'w-10 h-10 text-label-md' }) {
  if (!student) return null;
  if (student.avatarType !== 'initial' && student.avatarSrc) {
    return (
      <img
        src={normalizeImageSrc(student.avatarSrc)}
        alt={`Foto ${student.name || 'Siswa'}`}
        className={`${sizeClass} rounded-full border-2 border-ink object-cover bg-surface-container-low shrink-0`}
      />
    );
  }
  const bg = student.avatarBg || 'bg-lima';
  return (
    <span
      className={`${sizeClass} rounded-full border-2 border-ink flex items-center justify-center font-title font-semibold text-ink shrink-0 ${bg}`}
    >
      {getInitials(student.name)}
    </span>
  );
}
