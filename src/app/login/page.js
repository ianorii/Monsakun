/*
 * Project    : Monsakun
 * Filename   : page.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Halaman masuk dan pendaftaran akun untuk siswa serta guru.
 */

import LoginClient from '@/components/auth/LoginClient';

export const metadata = {
  title: 'Monsakun — Masuk',
};

export default function LoginPage() {
  return <LoginClient />;
}
