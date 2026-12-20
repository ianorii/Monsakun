/*
 * Project    : Monsakun
 * Filename   : student.service.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Mengelola daftar siswa, pengajuan gabung kelas, persetujuan guru, dan foto profil siswa.
 */

'use strict';

const { hashPassword } = require('../lib/seed');
const { ValidationError, ForbiddenError, NotFoundError } = require('../utils/errors');

const ALLOWED_BG = new Set(['bg-lima', 'bg-lemon', 'bg-jeruk', 'bg-beri', 'bg-error-container']);

class StudentService {
  constructor({ studentRepo, classRepo }) {
    this.studentRepo = studentRepo;
    this.classRepo = classRepo;
  }

  computeLearningStatus(student) {
    if (!student) return 'Berlatih';
    if ((student.doneCount || 0) >= (student.totalCount || 15)) return 'Tuntas';
    return 'Berlatih';
  }

  async listStudents({ session, classId, status }) {
    if (!session || session.role !== 'teacher') {
      throw new ForbiddenError('Hanya guru yang dapat melihat daftar lengkap siswa.');
    }
    const ownedClasses = await this.classRepo.findAllAsMap(session.userId);
    const ownedIds = new Set(Object.keys(ownedClasses));
    if (classId && !ownedIds.has(classId)) {
      return [];
    }
    const students = await this.studentRepo.findAllHydrated({ classId, status });
    return students.filter((s) => (s.memberships || []).some((m) => ownedIds.has(m.classId)));
  }

  async addApprovedStudent({ session, classId, name, pin }) {
    if (!session || session.role !== 'teacher') {
      throw new ForbiddenError('Hanya guru yang dapat menambahkan siswa.');
    }
    const cleanName = String(name || '').trim();
    if (!cleanName) {
      throw new ValidationError('Nama lengkap siswa wajib diisi.');
    }
    const cls = await this.classRepo.findByCodeOrId(classId || session.classId || '');
    if (!cls || cls.teacherId !== session.userId) {
      throw new ValidationError('Kelas tidak valid atau bukan milik akun guru ini.');
    }
    const rawPin = String(pin || '1234').trim() || '1234';
    let id = await this.studentRepo.generateNextId();
    while (await this.studentRepo.findById(id)) {
      const num = Number(id.slice(1)) || 0;
      id = 'S' + String(num + 1).padStart(3, '0');
    }
    const baseUser = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'siswa';
    let generatedUsername = `${baseUser}_${id.toLowerCase()}`;
    while (await this.studentRepo.findByUsername(generatedUsername)) {
      generatedUsername = `${baseUser}_${id.toLowerCase()}_${Math.floor(Math.random() * 90 + 10)}`;
    }
    return this.studentRepo.create({
      id,
      username: generatedUsername,
      passwordHash: hashPassword(rawPin),
      name: cleanName,
      classId: cls.id,
      status: 'approved',
      avatarSrc: '',
      avatarBg: 'bg-lima',
      completedPacks: 0,
      score: 0,
      accuracy: 0,
      joinedAgo: 'Baru saja'
    });
  }

  async joinClass({ session, classCode }) {
    if (!session || session.role !== 'student' || !session.userId) {
      throw new ForbiddenError('Masuk sebagai siswa terlebih dahulu untuk mendaftar ke kelas.');
    }
    const cleanCode = String(classCode || '').trim();
    if (!cleanCode) {
      throw new ValidationError('Kode kelas wajib diisi.');
    }
    const cls = await this.classRepo.findByCodeOrId(cleanCode);
    if (!cls) {
      throw new ValidationError('Kode kelas tidak ditemukan. Tanya Bapak/Ibu Guru ya.');
    }
    const student = await this.studentRepo.findById(session.userId, false);
    if (!student) {
      throw new NotFoundError('Akun siswa tidak ditemukan.');
    }

    // Cegah pengajuan duplikat jika siswa sudah tergabung atau masih menunggu persetujuan.
    const existing = (student.memberships || []).find((m) => m.classId === cls.id);
    if (existing) {
      if (existing.status === 'approved') {
        throw new ValidationError(`Kamu sudah tergabung di ${cls.label}.`);
      }
      if (existing.status === 'pending') {
        throw new ValidationError(`Permintaan gabung ke ${cls.label} sudah dikirim dan menunggu persetujuan guru.`);
      }
    }

    return this.studentRepo.upsertMembership({
      studentId: student.id,
      classId: cls.id,
      status: 'pending',
      joinedAgo: 'Baru saja'
    });
  }

  async updateApprovalStatus({ session, studentId, status, classId }) {
    if (!session || session.role !== 'teacher') {
      throw new ForbiddenError('Hanya guru yang dapat menyetujui atau menolak siswa.');
    }
    if (status !== 'approved' && status !== 'rejected') {
      throw new ValidationError('Status persetujuan harus "approved" atau "rejected".');
    }
    const student = await this.studentRepo.findById(studentId);
    if (!student) {
      throw new NotFoundError('Siswa tidak ditemukan.');
    }
    const targetClassId = classId || session.classId || student.classId || null;
    const targetCls = targetClassId ? await this.classRepo.findByCodeOrId(targetClassId) : null;
    if (!targetCls || targetCls.teacherId !== session.userId) {
      throw new ForbiddenError('Anda tidak memiliki akses untuk mengubah status siswa di kelas ini.');
    }
    return this.studentRepo.updateStatus(studentId, status, targetCls.id);
  }

  async removeFromClass({ session, studentId, classId }) {
    if (!session || session.role !== 'teacher') {
      throw new ForbiddenError('Hanya guru yang dapat mengeluarkan siswa dari kelas.');
    }
    const student = await this.studentRepo.findById(studentId);
    if (!student) {
      throw new NotFoundError('Siswa tidak ditemukan.');
    }
    const targetClassId = classId || session.classId || student.classId || null;
    const targetCls = targetClassId ? await this.classRepo.findByCodeOrId(targetClassId) : null;
    if (!targetCls || targetCls.teacherId !== session.userId) {
      throw new ForbiddenError('Anda tidak memiliki akses untuk mengeluarkan siswa dari kelas ini.');
    }
    return this.studentRepo.removeFromClass(studentId, targetCls.id);
  }

  async updateTeacherNote({ session, studentId, note }) {
    if (!session || session.role !== 'teacher') {
      throw new ForbiddenError('Hanya guru yang dapat menyimpan catatan guru.');
    }
    const student = await this.studentRepo.findById(studentId);
    if (!student) {
      throw new NotFoundError('Siswa tidak ditemukan.');
    }
    const ownedClasses = await this.classRepo.findAllAsMap(session.userId);
    const hasAccess = (student.memberships || []).some((m) => Boolean(ownedClasses[m.classId]));
    if (!hasAccess) {
      throw new ForbiddenError('Siswa ini tidak tergabung di kelas Anda.');
    }
    return student;
  }

  async updateAvatar({ session, studentId, avatarType, avatarSrc, avatarBg }) {
    if (!session || (session.role !== 'student' && session.role !== 'teacher')) {
      throw new ForbiddenError('Masuk terlebih dahulu untuk mengubah foto profil.');
    }
    // Siswa hanya diizinkan mengubah foto profil miliknya sendiri.
    const targetId = studentId || session.userId;
    if (session.role === 'student' && targetId !== session.userId) {
      throw new ForbiddenError('Siswa hanya boleh mengubah foto profil miliknya sendiri.');
    }
    const student = await this.studentRepo.findById(targetId);
    if (!student) {
      throw new NotFoundError('Siswa tidak ditemukan.');
    }

    const type = ['initial', 'preset', 'upload'].includes(avatarType) ? avatarType : 'initial';
    const bg = ALLOWED_BG.has(avatarBg) ? avatarBg : 'bg-lima';
    let src = String(avatarSrc || '').trim();

    if (type === 'initial') {
      src = '';
    } else if (type === 'preset') {
      if (!src.startsWith('../images/') && !src.startsWith('images/')) {
        throw new ValidationError('Sumber avatar preset tidak valid.');
      }
    // Batasi ukuran base64 sekitar 1.5 MB agar payload tidak membebani penyimpanan DB.
    } else if (type === 'upload') {
      if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(src)) {
        throw new ValidationError('Format unggahan harus berupa gambar PNG, JPG, WEBP, atau GIF.');
      }
      if (src.length > 2 * 1024 * 1024) {
        throw new ValidationError('Ukuran gambar profil terlalu besar (maksimal ~1.5 MB).');
      }
    }

    return this.studentRepo.updateAvatar(targetId, type, src, bg);
  }
}

module.exports = StudentService;
