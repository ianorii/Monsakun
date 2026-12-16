'use strict';

const { ValidationError, ForbiddenError, NotFoundError } = require('../utils/errors');

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildEqHtml(eqVal) {
  const safe = escapeHtml(eqVal);
  return safe.replace('?', '<span class="inline-block bg-primary-container border-[3px] border-ink rounded-md px-3">?</span>');
}

/**
 * Layer 2 (Business Logic): Story problem pack retrieval, validation, and teacher authoring CRUD.
 */
class PackService {
  constructor({ packRepo, classRepo }) {
    this.packRepo = packRepo;
    this.classRepo = classRepo;
  }

  async getPacksForClass({ classId, includeDrafts }) {
    const raw = await this.packRepo.findAll();
    const filtered = raw.filter((p) => {
      const matchClass = !classId || p.classId === classId;
      const matchStatus = Boolean(includeDrafts) || p.status === 'Siap';
      return matchClass && matchStatus;
    });
    if (filtered.length || !classId) return filtered;
    const cls = await this.classRepo.findByCodeOrId(classId);
    if (cls && cls.teacherId === 'teacher_ratna') {
      const ownedMap = await this.classRepo.findAllAsMap('teacher_ratna');
      return raw.filter((p) => Boolean(ownedMap[p.classId]) && (Boolean(includeDrafts) || p.status === 'Siap'));
    }
    return [];
  }

  async savePack({ session, id, title, classId, status, eq, pattern, instruction, hint, cards, decoys }) {
    if (!session || session.role !== 'teacher') {
      throw new ForbiddenError('Hanya guru yang dapat mengelola paket soal.');
    }

    const eqVal = String(eq || '').trim() || '8 − 2 = ?';
    const cls = await this.classRepo.findByCodeOrId(classId || session.classId || '');
    if (!cls || cls.teacherId !== session.userId) {
      throw new ValidationError('Kelas paket soal tidak valid atau bukan milik Anda.');
    }
    const cleanStatus = status === 'Siap' ? 'Siap' : 'Draf';
    const existing = id ? await this.packRepo.findById(id) : null;
    if (existing) {
      const existingCls = await this.classRepo.findByCodeOrId(existing.classId);
      if (existingCls && existingCls.teacherId !== session.userId) {
        throw new ForbiddenError('Anda tidak memiliki akses untuk mengubah paket soal ini.');
      }
    }

    const cleanCards = Array.isArray(cards) && cards.length >= 3
      ? [
          { id: 'c1', text: String(cards[0].text || '').trim() || 'Kartu awal' },
          { id: 'c2', text: String(cards[1].text || '').trim() || 'Kartu perubahan' },
          { id: 'c3', text: String(cards[2].text || '').trim() || 'Kartu pertanyaan' }
        ]
      : [
          { id: 'c1', text: 'Kartu awal' },
          { id: 'c2', text: 'Kartu perubahan' },
          { id: 'c3', text: 'Kartu pertanyaan' }
        ];

    const cleanDecoys = Array.isArray(decoys)
      ? decoys
          .filter((d) => d && String(d.text || '').trim())
          .map((d, i) => ({
            id: d.id || `d${i + 1}`,
            text: String(d.text).trim(),
            feedback: String(d.feedback || '').trim() || (i === 0
              ? 'Periksa kembali tanda operasi pada persamaan.'
              : 'Periksa kembali tokoh atau benda dalam cerita.')
          }))
      : [];

    const packData = {
      id: existing ? existing.id : ('p_' + Date.now() + '_' + Math.floor(Math.random() * 1000)),
      title: String(title || '').trim() || (existing ? existing.title : `Paket Baru · ${eqVal}`),
      classId: cls.id,
      status: cleanStatus,
      eq: eqVal,
      eqHtml: buildEqHtml(eqVal),
      pattern: String(pattern || '').trim() || 'Penjumlahan gabung (a + b = ?)',
      instruction: String(instruction || '').trim(),
      hint: String(hint || instruction || '').trim(),
      correctOrder: ['c1', 'c2', 'c3'],
      cards: cleanCards,
      decoys: cleanDecoys
    };

    return existing
      ? this.packRepo.update(existing.id, packData)
      : this.packRepo.create(packData);
  }

  async deletePack({ session, packId }) {
    if (!session || session.role !== 'teacher') {
      throw new ForbiddenError('Hanya guru yang dapat menghapus paket soal.');
    }
    const existing = await this.packRepo.findById(packId);
    if (!existing) {
      throw new NotFoundError('Paket soal tidak ditemukan.');
    }
    const existingCls = await this.classRepo.findByCodeOrId(existing.classId);
    if (existingCls && existingCls.teacherId !== session.userId) {
      throw new ForbiddenError('Anda tidak memiliki akses untuk menghapus paket soal ini.');
    }
    await this.packRepo.remove(packId);
    return { deletedId: packId };
  }
}

module.exports = PackService;
