'use strict';

const crypto = require('node:crypto');

function getMondayKey(date) {
  const d = new Date(date.getTime());
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

/** Creates a salted scrypt password hash formatted as `salt:derivedHex`. */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

/** Verifies a password against a stored `salt:derivedHex` hash using constant-time comparison. */
function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  const actualBuf = crypto.scryptSync(String(password), salt, 32);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

const DEFAULT_PACK_STATS_BY_ID = {
  s1: { p1: { points: 120, accuracy: 100, bestTimeSec: 42, attempts: 1, solved: true }, p3: { points: 105, accuracy: 92, bestTimeSec: 54, attempts: 1, solved: true } },
  s2: { p1: { points: 110, accuracy: 95, bestTimeSec: 48, attempts: 1, solved: true }, p2: { points: 125, accuracy: 96, bestTimeSec: 52, attempts: 1, solved: true }, p3: { points: 115, accuracy: 98, bestTimeSec: 46, attempts: 1, solved: true } },
  s3: { p1: { points: 100, accuracy: 90, bestTimeSec: 58, attempts: 1, solved: true }, p2: { points: 130, accuracy: 100, bestTimeSec: 44, attempts: 1, solved: true }, p3: { points: 95, accuracy: 88, bestTimeSec: 63, attempts: 2, solved: true } },
  s4: { p1: { points: 90, accuracy: 85, bestTimeSec: 66, attempts: 2, solved: true }, p2: { points: 85, accuracy: 82, bestTimeSec: 72, attempts: 2, solved: true } },
  s5: { p1: { points: 80, accuracy: 80, bestTimeSec: 75, attempts: 2, solved: true }, p3: { points: 85, accuracy: 85, bestTimeSec: 70, attempts: 2, solved: true } },
  s6: { p2: { points: 70, accuracy: 75, bestTimeSec: 88, attempts: 3, solved: false } },
  s7: { p1: { points: 60, accuracy: 70, bestTimeSec: 95, attempts: 3, solved: false } },
  s2b1: { p1: { points: 120, accuracy: 100, bestTimeSec: 45, attempts: 1, solved: true }, p2: { points: 115, accuracy: 95, bestTimeSec: 55, attempts: 1, solved: true }, p3: { points: 110, accuracy: 94, bestTimeSec: 58, attempts: 1, solved: true } },
  s2b2: { p1: { points: 105, accuracy: 92, bestTimeSec: 54, attempts: 1, solved: true }, p3: { points: 100, accuracy: 90, bestTimeSec: 61, attempts: 1, solved: true } },
  s2b3: { p1: { points: 95, accuracy: 88, bestTimeSec: 62, attempts: 2, solved: true } },
  s2b4: { p2: { points: 85, accuracy: 84, bestTimeSec: 74, attempts: 2, solved: true } },
  s3a1: { p1: { points: 125, accuracy: 100, bestTimeSec: 38, attempts: 1, solved: true }, p2: { points: 120, accuracy: 98, bestTimeSec: 45, attempts: 1, solved: true }, p3: { points: 115, accuracy: 96, bestTimeSec: 49, attempts: 1, solved: true } },
  s3a2: { p1: { points: 110, accuracy: 95, bestTimeSec: 50, attempts: 1, solved: true }, p3: { points: 105, accuracy: 92, bestTimeSec: 56, attempts: 1, solved: true } },
  s3a3: { p1: { points: 100, accuracy: 90, bestTimeSec: 59, attempts: 1, solved: true }, p2: { points: 95, accuracy: 89, bestTimeSec: 64, attempts: 2, solved: true } },
  s3a4: { p3: { points: 85, accuracy: 82, bestTimeSec: 78, attempts: 2, solved: true } }
};

const SEED_CLASSES = [
  { id: '2A', code: 'MONSA-2A', label: 'Kelas 2A' },
  { id: '2B', code: 'MONSA-2B', label: 'Kelas 2B' },
  { id: '3A', code: 'MONSA-3A', label: 'Kelas 3A' }
];

const SEED_STUDENTS = [
  {
    id: 's1', nis: '2024001', name: 'Siti Nurhaliza', nickname: 'Siti', classId: '2A', status: 'approved', pin: '1234',
    avatarBg: 'bg-lima', doneCount: 15, totalCount: 15, accuracy: 96, weeklyPoints: 320, totalPoints: 1420, avgTimeSec: 68, consecutiveFails: 0,
    misconceptions: { direction: 0, order: 1, character: 0 },
    lastAttempt: { packTitle: 'Paket #4 · 10 − 3 = ?', eq: '10 − 3 = ?', statusLabel: 'Tepat', wrongSlotIndex: -1, slots: ['Budi punya 10 apel.', 'Budi memberi Siti 3 apel.', 'Berapa apel Budi sekarang?'] },
    teacherNote: 'Aktif berlatih setiap hari. Semua pola penjumlahan & pengurangan tuntas.',
    history: [{ time: 'Hari ini, 08:20', pack: 'Paket #4 · 10 − 3 = ?', pattern: 'Pengurangan diambil', tries: '1 kali', result: 'Tepat' }]
  },
  {
    id: 's2', nis: '2024002', name: 'Raka Pratama', nickname: 'Raka', classId: '2A', status: 'approved', pin: '1234',
    avatarBg: 'bg-lemon', doneCount: 14, totalCount: 15, accuracy: 91, weeklyPoints: 280, totalPoints: 1290, avgTimeSec: 75, consecutiveFails: 0,
    misconceptions: { direction: 0, order: 1, character: 0 },
    lastAttempt: { packTitle: 'Paket #4 · 10 − 3 = ?', eq: '10 − 3 = ?', statusLabel: 'Tepat', wrongSlotIndex: -1, slots: ['Budi punya 10 apel.', 'Budi memberi Siti 3 apel.', 'Berapa apel Budi sekarang?'] },
    teacherNote: 'Sangat teliti menyusun kartu awal dan kartu perubahan.',
    history: [{ time: 'Hari ini, 08:15', pack: 'Paket #4 · 10 − 3 = ?', pattern: 'Pengurangan diambil', tries: '1 kali', result: 'Tepat' }]
  },
  {
    id: 's3', nis: '2024003', name: 'Nadia Putri', nickname: 'Nadia', classId: '2A', status: 'approved', pin: '1234',
    avatarBg: 'bg-jeruk', doneCount: 15, totalCount: 15, accuracy: 89, weeklyPoints: 265, totalPoints: 1180, avgTimeSec: 82, consecutiveFails: 0,
    misconceptions: { direction: 1, order: 1, character: 0 },
    lastAttempt: { packTitle: 'Paket #3 · 5 + 4 = ?', eq: '5 + 4 = ?', statusLabel: 'Tepat', wrongSlotIndex: -1, slots: ['Raka membawa 5 kelereng merah.', 'Dimas memberi Raka 4 kelereng biru.', 'Berapa jumlah kelereng Raka sekarang?'] },
    teacherNote: 'Konsisten menyelesaikan semua paket soal.',
    history: [{ time: 'Kemarin, 10:30', pack: 'Paket #3 · 5 + 4 = ?', pattern: 'Penjumlahan gabung', tries: '1 kali', result: 'Tepat' }]
  },
  {
    id: 's4', nis: '2024004', name: 'Dimas Wijaya', nickname: 'Dimas', classId: '2A', status: 'approved', pin: '1234',
    avatarBg: 'bg-jeruk', doneCount: 11, totalCount: 15, accuracy: 76, weeklyPoints: 210, totalPoints: 940, avgTimeSec: 94, consecutiveFails: 0,
    misconceptions: { direction: 1, order: 2, character: 0 },
    lastAttempt: { packTitle: 'Paket #4 · ? − 3 = 5', eq: '? − 3 = 5', statusLabel: 'Tepat', wrongSlotIndex: -1, slots: ['Di keranjang ada beberapa jeruk.', 'Adik mengambil 3 jeruk untuk bekal.', 'Sekarang tersisa 5 jeruk di keranjang.'] },
    teacherNote: 'Sedang menyelesaikan Paket #4 bagian perbandingan selisih.',
    history: [{ time: 'Hari ini, 09:05', pack: 'Paket #4 · ? − 3 = 5', pattern: 'Perbandingan selisih', tries: '2 kali', result: 'Tepat' }]
  },
  {
    id: 's5', nis: '2024005', name: 'Ayu Lestari', nickname: 'Ayu', classId: '2A', status: 'approved', pin: '1234',
    avatarBg: 'bg-beri', doneCount: 10, totalCount: 15, accuracy: 74, weeklyPoints: 195, totalPoints: 860, avgTimeSec: 98, consecutiveFails: 1,
    misconceptions: { direction: 1, order: 2, character: 1 },
    lastAttempt: { packTitle: 'Paket #3 · 5 + 4 = ?', eq: '5 + 4 = ?', statusLabel: 'Tepat', wrongSlotIndex: -1, slots: ['Raka membawa 5 kelereng merah.', 'Dimas memberi Raka 4 kelereng biru.', 'Berapa jumlah kelereng Raka sekarang?'] },
    teacherNote: 'Perlu latihan tambahan membedakan cerita bertambah dan diambil.',
    history: []
  },
  {
    id: 's6', nis: '2024006', name: 'Bima Santoso', nickname: 'Bima', classId: '2A', status: 'approved', pin: '1234',
    avatarBg: 'bg-error-container', doneCount: 7, totalCount: 15, accuracy: 58, weeklyPoints: 140, totalPoints: 620, avgTimeSec: 120, consecutiveFails: 3,
    misconceptions: { direction: 2, order: 1, character: 0 },
    lastAttempt: { packTitle: 'Paket #4 · 10 − 3 = ?', eq: '10 − 3 = ?', statusLabel: 'Salah: arah hubungan terbalik', wrongSlotIndex: 1, slots: ['Budi punya 10 apel.', 'Budi membeli 3 apel lagi.', 'Berapa apel Budi sekarang?'] },
    teacherNote: 'Sering menukar urutan kartu kalimat 1 dan kalimat 2 pada soal "? − 3 = 5" serta memilih kartu penjumlahan pada soal pengurangan.',
    history: [
      { time: 'Hari ini, 08:42', pack: 'Paket #4 · 10 − 3 = ?', pattern: 'Pengurangan diambil', tries: '2 kali', result: 'Perlu Ulasan' },
      { time: 'Hari ini, 08:36', pack: 'Paket #4 · ? − 3 = 5', pattern: 'Perbandingan selisih', tries: '3 kali', result: 'Perlu Ulasan' },
      { time: 'Kemarin, 10:15', pack: 'Paket #3 · 5 + 4 = ?', pattern: 'Penjumlahan gabung', tries: '1 kali', result: 'Tepat' }
    ]
  },
  {
    id: 's7', nis: '2024007', name: 'Fajar Hidayat', nickname: 'Fajar', classId: '2A', status: 'approved', pin: '1234',
    avatarBg: 'bg-error-container', doneCount: 6, totalCount: 15, accuracy: 54, weeklyPoints: 110, totalPoints: 510, avgTimeSec: 132, consecutiveFails: 3,
    misconceptions: { direction: 1, order: 2, character: 1 },
    lastAttempt: { packTitle: 'Paket #3 · Diambil', eq: '8 − 3 = ?', statusLabel: 'Salah: pertanyaan tidak sesuai', wrongSlotIndex: 2, slots: ['Di keranjang ada 8 jeruk.', 'Adik mengambil 3 jeruk.', 'Berapa jeruk yang dimakan adik?'] },
    teacherNote: 'Membutuhkan pendampingan membaca kalimat tanya pada kartu ke-3.',
    history: []
  },
  { id: 'p_req1', nis: '2024029', name: 'Galih Permana', nickname: 'Galih', classId: '2A', status: 'pending', pin: '1234', avatarBg: 'bg-beri', doneCount: 0, totalCount: 15, accuracy: 0, weeklyPoints: 0, totalPoints: 0, avgTimeSec: 0, consecutiveFails: 0, misconceptions: { direction: 0, order: 0, character: 0 }, lastAttempt: null, teacherNote: 'Baru mendaftar dengan kode MONSA-2A.', joinedAgo: 'Baru saja', history: [] },
  { id: 'p_req2', nis: '2024030', name: 'Kirana Dewi', nickname: 'Kirana', classId: '2A', status: 'pending', pin: '1234', avatarBg: 'bg-lemon', doneCount: 0, totalCount: 15, accuracy: 0, weeklyPoints: 0, totalPoints: 0, avgTimeSec: 0, consecutiveFails: 0, misconceptions: { direction: 0, order: 0, character: 0 }, lastAttempt: null, teacherNote: 'Baru mendaftar dengan kode MONSA-2A.', joinedAgo: '5 mnt lalu', history: [] },
  { id: 'p_req3', nis: '2024031', name: 'Lutfi Hakim', nickname: 'Lutfi', classId: '2A', status: 'pending', pin: '1234', avatarBg: 'bg-jeruk', doneCount: 0, totalCount: 15, accuracy: 0, weeklyPoints: 0, totalPoints: 0, avgTimeSec: 0, consecutiveFails: 0, misconceptions: { direction: 0, order: 0, character: 0 }, lastAttempt: null, teacherNote: 'Baru mendaftar dengan kode MONSA-2A.', joinedAgo: '18 mnt lalu', history: [] },
  { id: 'p_req4', nis: '2024032', name: 'Zahra Aulia', nickname: 'Zahra', classId: '2A', status: 'pending', pin: '1234', avatarBg: 'bg-lima', doneCount: 0, totalCount: 15, accuracy: 0, weeklyPoints: 0, totalPoints: 0, avgTimeSec: 0, consecutiveFails: 0, misconceptions: { direction: 0, order: 0, character: 0 }, lastAttempt: null, teacherNote: 'Baru mendaftar dengan kode MONSA-2A.', joinedAgo: '1 jam lalu', history: [] },
  { id: 's2b1', nis: '2024101', name: 'Tari Wulandari', nickname: 'Tari', classId: '2B', status: 'approved', pin: '1234', avatarBg: 'bg-lima', doneCount: 15, totalCount: 15, accuracy: 95, weeklyPoints: 310, totalPoints: 1380, avgTimeSec: 70, consecutiveFails: 0, misconceptions: { direction: 0, order: 0, character: 0 }, lastAttempt: null, teacherNote: 'Sangat baik.', history: [] },
  { id: 's2b2', nis: '2024102', name: 'Bagas Prakoso', nickname: 'Bagas', classId: '2B', status: 'approved', pin: '1234', avatarBg: 'bg-beri', doneCount: 14, totalCount: 15, accuracy: 90, weeklyPoints: 275, totalPoints: 1120, avgTimeSec: 79, consecutiveFails: 0, misconceptions: { direction: 0, order: 1, character: 0 }, lastAttempt: null, teacherNote: 'Stabil.', history: [] },
  { id: 's2b3', nis: '2024103', name: 'Lina Kartika', nickname: 'Lina', classId: '2B', status: 'approved', pin: '1234', avatarBg: 'bg-jeruk', doneCount: 13, totalCount: 15, accuracy: 88, weeklyPoints: 250, totalPoints: 990, avgTimeSec: 86, consecutiveFails: 0, misconceptions: { direction: 1, order: 0, character: 0 }, lastAttempt: null, teacherNote: 'Cukup baik.', history: [] },
  { id: 's2b4', nis: '2024104', name: 'Gilang Ramadhan', nickname: 'Gilang', classId: '2B', status: 'approved', pin: '1234', avatarBg: 'bg-lemon', doneCount: 11, totalCount: 15, accuracy: 81, weeklyPoints: 205, totalPoints: 810, avgTimeSec: 95, consecutiveFails: 0, misconceptions: { direction: 1, order: 1, character: 0 }, lastAttempt: null, teacherNote: 'Terus berlatih.', history: [] },
  { id: 's3a1', nis: '2024201', name: 'Hana Kusuma', nickname: 'Hana', classId: '3A', status: 'approved', pin: '1234', avatarBg: 'bg-lima', doneCount: 15, totalCount: 15, accuracy: 98, weeklyPoints: 340, totalPoints: 1510, avgTimeSec: 60, consecutiveFails: 0, misconceptions: { direction: 0, order: 0, character: 0 }, lastAttempt: null, teacherNote: 'Teladan di kelas 3A.', history: [] },
  { id: 's3a2', nis: '2024202', name: 'Reza Mahendra', nickname: 'Reza', classId: '3A', status: 'approved', pin: '1234', avatarBg: 'bg-lemon', doneCount: 15, totalCount: 15, accuracy: 93, weeklyPoints: 305, totalPoints: 1340, avgTimeSec: 71, consecutiveFails: 0, misconceptions: { direction: 0, order: 1, character: 0 }, lastAttempt: null, teacherNote: 'Bagus.', history: [] },
  { id: 's3a3', nis: '2024203', name: 'Dina Safitri', nickname: 'Dina', classId: '3A', status: 'approved', pin: '1234', avatarBg: 'bg-jeruk', doneCount: 14, totalCount: 15, accuracy: 90, weeklyPoints: 285, totalPoints: 1210, avgTimeSec: 76, consecutiveFails: 0, misconceptions: { direction: 1, order: 0, character: 0 }, lastAttempt: null, teacherNote: 'Baik.', history: [] },
  { id: 's3a4', nis: '2024204', name: 'Kevin Permana', nickname: 'Kevin', classId: '3A', status: 'approved', pin: '1234', avatarBg: 'bg-beri', doneCount: 12, totalCount: 15, accuracy: 82, weeklyPoints: 230, totalPoints: 980, avgTimeSec: 90, consecutiveFails: 0, misconceptions: { direction: 1, order: 1, character: 0 }, lastAttempt: null, teacherNote: 'Terus berlatih.', history: [] }
];

const SEED_PACKS = [
  {
    id: 'p1', title: 'Paket #1 · Penjumlahan', classId: '2A', status: 'Siap',
    eq: '5 + 3 = ?', eqHtml: '5 + 3 = <span class="inline-block bg-primary-container border-[3px] border-ink rounded-md px-3">?</span>',
    pattern: 'Penjumlahan gabung (a + b = ?)', instruction: 'Susun 3 kartu cerita yang cocok dengan angka ini:',
    hint: 'Mulai dengan jumlah apel awal (5), lalu yang ditambahkan (3), dan akhiri dengan pertanyaan jumlah seluruhnya.',
    correctOrder: ['c1', 'c2', 'c3'],
    cards: [{ id: 'c1', text: 'Di piring ada 5 apel merah.' }, { id: 'c2', text: 'Ibu meletakkan 3 apel lagi di piring.' }, { id: 'c3', text: 'Berapa jumlah semua apel di piring sekarang?' }],
    decoys: [
      { id: 'd1', text: 'Adik memakan 3 apel dari piring.', feedback: 'Ceritanya mengurangi apel, padahal persamaannya menjumlahkan (+ 3).' },
      { id: 'd2', text: 'Di piring ada 8 apel hijau.', feedback: 'Kalimat ini menyatakan jumlah akhir, bukan pertanyaan yang dicari.' }
    ]
  },
  {
    id: 'p2', title: 'Paket #4 · Perbandingan selisih', classId: '2A', status: 'Siap',
    eq: '? − 3 = 5', eqHtml: '<span class="inline-block bg-primary-container border-[3px] border-ink rounded-md px-3">?</span> − 3 = 5',
    pattern: 'Perbandingan selisih (? - b = c)', instruction: 'Cari bilangan awalnya.',
    hint: 'Cerita dimulai dari jumlah jeruk yang belum diketahui, lalu 3 jeruk diambil, dan tersisa 5 jeruk.',
    correctOrder: ['c1', 'c2', 'c3'],
    cards: [{ id: 'c1', text: 'Di keranjang ada beberapa buah jeruk.' }, { id: 'c2', text: 'Adik mengambil 3 jeruk untuk bekal sekolah.' }, { id: 'c3', text: 'Sekarang tersisa 5 jeruk di dalam keranjang.' }],
    decoys: [
      { id: 'd1', text: 'Kakak membeli 5 jeruk tambahan.', feedback: 'Persamaan menunjukkan pengurangan (− 3), bukan penambahan.' },
      { id: 'd2', text: 'Di keranjang ada 3 jeruk manis.', feedback: 'Jumlah awal jeruk belum diketahui ("beberapa jeruk"), bukan 3.' }
    ]
  },
  {
    id: 'p3', title: 'Paket #2 · Penjumlahan bertambah', classId: '2A', status: 'Siap',
    eq: '4 + ? = 9', eqHtml: '4 + <span class="inline-block bg-primary-container border-[3px] border-ink rounded-md px-3">?</span> = 9',
    pattern: 'Penjumlahan bertambah (a + ? = c)', instruction: '4 buku ditambah beberapa buku jadi 9.',
    hint: 'Awali dengan 4 buku di rak, lalu ada tambahan beberapa buku hingga totalnya menjadi 9.',
    correctOrder: ['c1', 'c2', 'c3'],
    cards: [{ id: 'c1', text: 'Di meja belajar ada 4 buku cerita.' }, { id: 'c2', text: 'Raka menaruh beberapa buku lagi di meja.' }, { id: 'c3', text: 'Sekarang ada 9 buku cerita semuanya.' }],
    decoys: [
      { id: 'd1', text: 'Raka meminjamkan 4 buku ke temannya.', feedback: 'Ceritanya berkurang, padahal persamaannya bertambah (+ ?).' },
      { id: 'd2', text: 'Di tas ada 9 pensil warna.', feedback: 'Benda pada cerita harus tetap buku cerita, bukan pensil warna.' }
    ]
  },
  {
    id: 'p4', title: 'Paket #5 · Pengurangan diambil', classId: '2A', status: 'Draf',
    eq: '10 − 3 = ?', eqHtml: '10 − 3 = <span class="inline-block bg-primary-container border-[3px] border-ink rounded-md px-3">?</span>',
    pattern: 'Pengurangan diambil (a - b = ?)', instruction: 'Buatlah soal pengurangan dengan hasil akhir 7',
    hint: 'Mulai dengan 10 apel Budi, lalu Budi memberi 3 apel kepada Siti.',
    correctOrder: ['c1', 'c2', 'c3'],
    cards: [{ id: 'c1', text: 'Budi punya 10 apel.' }, { id: 'c2', text: 'Budi memberi Siti 3 apel.' }, { id: 'c3', text: 'Berapa apel Budi sekarang?' }],
    decoys: [
      { id: 'd1', text: 'Budi membeli 3 apel lagi.', feedback: 'Ceritanya menambah, padahal persamaannya mengurangi.' },
      { id: 'd2', text: 'Berapa apel Siti sekarang?', feedback: 'Pertanyaan menanyakan apel Siti, bukan sisa apel Budi.' }
    ]
  }
];

/**
 * Seeds classes, teachers, students, packs, pack stats, and history once when empty.
 */
async function seedIfEmpty(db) {
  const existing = await db.get('SELECT COUNT(*) AS cnt FROM classes');
  if (existing && Number(existing.cnt) > 0) return false;

  const now = Date.now();
  const weekKey = getMondayKey(new Date());

  await db.transaction(async () => {
    await db.run('INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT DO NOTHING', ['weekKey', weekKey]);

    for (const c of SEED_CLASSES) {
      await db.run('INSERT INTO classes (id, code, label) VALUES (?, ?, ?)', [c.id, c.code, c.label]);
    }

    await db.run(
      'INSERT INTO teachers (id, email, password_hash, name, default_class_id) VALUES (?, ?, ?, ?, ?)',
      ['teacher_ratna', 'ratna.sari@sdnmenteng03.sch.id', hashPassword('monsakun2026'), 'Ibu Ratna Sari', '2A']
    );

    for (let index = 0; index < SEED_STUDENTS.length; index++) {
      const s = SEED_STUDENTS[index];
      const stuUsername = String(s.username || s.nickname || s.nis).trim().toLowerCase().replace(/\s+/g, '');
      const stuPassHash = hashPassword(s.password || s.pin || '1234');
      const createdTs = now - (SEED_STUDENTS.length - index) * 1000;
      await db.run(
        `INSERT INTO students (
          id, nis, username, password_hash, name, nickname, class_id, status, pin,
          avatar_type, avatar_src, avatar_bg,
          done_count, total_count, accuracy, weekly_points, total_points, avg_time_sec, consecutive_fails,
          misconception_direction, misconception_order, misconception_character,
          last_attempt_json, teacher_note, joined_ago, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          s.id, s.nis, stuUsername, stuPassHash, s.name, s.nickname, s.classId, s.status, s.pin,
          'initial', '', s.avatarBg,
          s.doneCount, s.totalCount, s.accuracy, s.weeklyPoints, s.totalPoints, s.avgTimeSec, s.consecutiveFails,
          s.misconceptions.direction, s.misconceptions.order, s.misconceptions.character,
          s.lastAttempt ? JSON.stringify(s.lastAttempt) : null, s.teacherNote || '', s.joinedAgo || 'Baru saja',
          createdTs
        ]
      );

      if (s.classId) {
        await db.run(
          `INSERT INTO student_classes (student_id, class_id, status, joined_ago, created_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT DO NOTHING`,
          [s.id, s.classId, s.status, s.joinedAgo || 'Baru saja', createdTs]
        );
      }

      const statsMap = DEFAULT_PACK_STATS_BY_ID[s.id] || {};
      for (const [packId, stat] of Object.entries(statsMap)) {
        await db.run(
          `INSERT INTO student_pack_stats (student_id, pack_id, points, accuracy, best_time_sec, attempts, solved)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [s.id, packId, stat.points || 0, stat.accuracy || 0, stat.bestTimeSec || 999, stat.attempts || 0, stat.solved ? 1 : 0]
        );
      }

      const histList = s.history || [];
      for (let hIdx = 0; hIdx < histList.length; hIdx++) {
        const h = histList[hIdx];
        await db.run(
          `INSERT INTO attempt_history (student_id, pack_id, pack_label, pattern, tries, result, time_label, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [s.id, '', h.pack, h.pattern, h.tries, h.result, h.time, now - hIdx * 60000]
        );
      }
    }

    for (let idx = 0; idx < SEED_PACKS.length; idx++) {
      const p = SEED_PACKS[idx];
      await db.run(
        `INSERT INTO packs (id, title, class_id, status, eq, eq_html, pattern, instruction, hint, correct_order_json, cards_json, decoys_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.id, p.title, p.classId, p.status, p.eq, p.eqHtml, p.pattern, p.instruction, p.hint,
          JSON.stringify(p.correctOrder), JSON.stringify(p.cards), JSON.stringify(p.decoys),
          now + idx, now + idx
        ]
      );
    }
  });

  return true;
}

module.exports = {
  getMondayKey,
  hashPassword,
  verifyPassword,
  seedIfEmpty
};
