/*
 * Project    : Monsakun
 * Filename   : layout.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Menyediakan tata letak akar aplikasi, font Google, metadata, dan provider state global.
 */

import { Baloo_2, Lexend } from 'next/font/google';
import { MonsakunProvider } from '@/context/MonsakunContext';
import './globals.css';

const baloo2 = Baloo_2({
  subsets: ['latin'],
  weight: ['700', '800'],
  variable: '--font-baloo-2',
  display: 'swap',
});

const lexend = Lexend({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-lexend',
  display: 'swap',
});

export const metadata = {
  title: 'Monsakun | Susun ceritanya, temukan angkanya',
  description: 'Web pembelajaran soal cerita matematika interaktif Monsakun',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${baloo2.variable} ${lexend.variable}`}>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
      </head>
      <body className="font-body antialiased text-on-surface">
        <MonsakunProvider>{children}</MonsakunProvider>
      </body>
    </html>
  );
}
