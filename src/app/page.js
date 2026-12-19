/*
 * Project    : Monsakun
 * Filename   : page.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Halaman utama (landing page) yang menampilkan komponen LandingClient.
 */

import LandingClient from '@/components/landing/LandingClient';

export const metadata = {
  title: 'Monsakun | Susun ceritanya, temukan angkanya',
};

export default function LandingPage() {
  return <LandingClient />;
}
