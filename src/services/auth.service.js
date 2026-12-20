/*
 * Project    : Monsakun
 * Filename   : auth.service.js
 * Programmer : Moh Arya Dhinata
 * Email      : mohammad.aryadhhinata52@student.upi.edu
 * Description: Mengelola autentikasi siswa dan guru, pendaftaran akun, sesi login, dan pembaruan profil.
 */

'use strict';

const crypto = require('node:crypto');
const { hashPassword, verifyPassword } = require('../lib/seed');
const { ValidationError, UnauthorizedError, ForbiddenError } = require('../utils/errors');

class AuthService {
  constructor({ db, sessionRepo, classRepo, studentRepo, teacherRepo }) {
    this.db = db;
    this.sessionRepo = sessionRepo;
    this.classRepo = classRepo;
    this.studentRepo = studentRepo;
    this.teacherRepo = teacherRepo;
  }

  // Membuat kelas personal guru dengan ID berurutan (C001, C002, dst.) dan kode gabung unik.
  async _createPersonalClassForTeacher(teacherId, teacherName) {
    const firstWord = String(teacherName || 'Baru').trim().split(/\s+/)[0].slice(0, 20) || 'Baru';
    let classId = await this.classRepo.generateNextId();
    while (await this.classRepo.findByCodeOrId(classId)) {
      const num = Number(classId.slice(1)) || 0;
      classId = 'C' + String(num + 1).padStart(3, '0');
    }
    let code = 'MONSA-' + crypto.randomBytes(2).toString('hex').toUpperCase();
    while (await this.classRepo.findByCodeOrId(code)) {
      code = 'MONSA-' + crypto.randomBytes(2).toString('hex').toUpperCase();
    }
    return this.classRepo.create({
      id: classId,
      code,
      label: `Kelas ${firstWord}`,
      teacherId
    });
  }

  newSessionId() {
    return crypto.randomBytes(24).toString('hex');
  }

  defaultGuestSession() {
    return {
      sid: null,
      role: 'guest',
      userId: null,
      name: 'Tamu',
      classId: '2A',
      demoMode: false
    };
  }

  async resolveSession(sid) {
    const existing = await this.sessionRepo.findBySid(sid);
    return existing || this.defaultGuestSession();
  }

  async loginStudent({ sid, username, name, password, classCode, pin }) {
    const cleanIdentifier = String(username || name || '').trim();
    const cleanPassword = String(password !== undefined ? password : (pin || ''));

    if (!cleanIdentifier) {
      throw new ValidationError('Username atau nama siswa wajib diisi.');
    }

    // Kompatibilitas lama jika pemanggil mengirim classCode dan pin tanpa password.
    if (classCode && password === undefined) {
      const cls = await this.classRepo.findByCodeOrId(classCode);
      if (!cls) {
        throw new ValidationError('Kode kelas tidak ditemukan. Coba MONSA-2A, MONSA-2B, atau MONSA-3A.');
      }
      const student = await this.studentRepo.findByClassAndName(cls.id, cleanIdentifier);
      if (!student) {
        throw new UnauthorizedError('Username atau kata sandi tidak valid');
      }
      if (cleanPassword && !verifyPassword(cleanPassword, student.passwordHash)) {
        throw new UnauthorizedError('Username atau kata sandi tidak valid');
      }
      if (student.status === 'rejected') {
        throw new ForbiddenError('Pendaftaran siswa ini ditolak oleh guru kelas.');
      }
      const activeSid = sid || this.newSessionId();
      const session = await this.sessionRepo.upsert({
        sid: activeSid,
        role: 'student',
        userId: student.id,
        name: student.name,
        classId: student.classId,
        demoMode: false
      });
      return { session, student: await this.studentRepo.findById(student.id, false) };
    }

    if (!cleanPassword) {
      throw new ValidationError('Kata sandi wajib diisi.');
    }

    const student = await this.studentRepo.findByIdentifier(cleanIdentifier);
    if (!student) {
      throw new UnauthorizedError('Username atau kata sandi tidak valid');
    }

    const passwordOk = verifyPassword(cleanPassword, student.passwordHash);

    if (!passwordOk) {
      throw new UnauthorizedError('Username atau kata sandi tidak valid');
    }

    // Jika kelas utama siswa belum disetujui, pakai kelas approved pertama agar sesi tetap valid.
    const approvedClasses = (student.memberships || []).filter((m) => m.status === 'approved');
    let activeClassId = '';
    if (approvedClasses.some((m) => m.classId === student.classId)) {
      activeClassId = student.classId;
    } else if (approvedClasses.length > 0) {
      activeClassId = approvedClasses[0].classId;
      await this.studentRepo.setPrimaryClass(student.id, activeClassId);
    }

    const activeSid = sid || this.newSessionId();
    const session = await this.sessionRepo.upsert({
      sid: activeSid,
      role: 'student',
      userId: student.id,
      name: student.name,
      classId: activeClassId,
      demoMode: false
    });

    return { session, student: await this.studentRepo.findById(student.id, false) };
  }

  async registerStudent({ sid, name, username, password }) {
    const cleanName = String(name || '').trim();
    const cleanUsername = String(username || '').trim();
    const cleanPassword = String(password || '');

    if (!cleanName) {
      throw new ValidationError('Nama lengkap wajib diisi.');
    }
    if (/[A-Z]/.test(cleanUsername)) {
      throw new ValidationError('Username harus memakai huruf kecil semua, tidak boleh ada huruf besar.');
    }
    if (!cleanUsername || cleanUsername.length < 3 || !/^[a-z0-9._-]+$/.test(cleanUsername)) {
      throw new ValidationError('Username minimal 3 karakter (huruf kecil, angka, titik, atau garis bawah).');
    }
    if (!cleanPassword || cleanPassword.length < 8) {
      throw new ValidationError('Kata sandi minimal 8 karakter ya.');
    }

    const existing = await this.studentRepo.findByUsername(cleanUsername);
    if (existing) {
      throw new ValidationError('Username sudah dipakai teman lain. Coba pilih username lain ya.');
    }

    let id = await this.studentRepo.generateNextId();
    while (await this.studentRepo.findById(id)) {
      const num = Number(id.slice(1)) || 0;
      id = 'S' + String(num + 1).padStart(3, '0');
    }
    const student = await this.studentRepo.create({
      id,
      username: cleanUsername,
      passwordHash: hashPassword(cleanPassword),
      name: cleanName,
      classId: '',
      status: 'approved',
      avatarSrc: '',
      avatarBg: 'bg-lima',
      completedPacks: 0,
      score: 0,
      accuracy: 0
    });

    const activeSid = sid || this.newSessionId();
    const session = await this.sessionRepo.upsert({
      sid: activeSid,
      role: 'student',
      userId: student.id,
      name: student.name,
      classId: '',
      demoMode: false
    });

    return { session, student };
  }

  async loginTeacher({ sid, email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');
    if (!cleanEmail || !cleanPassword) {
      throw new ValidationError('Email dan kata sandi wajib diisi.');
    }
    const teacher = await this.teacherRepo.findByEmail(cleanEmail);
    if (!teacher || !verifyPassword(cleanPassword, teacher.password_hash)) {
      throw new UnauthorizedError('Email atau kata sandi tidak valid');
    }

    const ownedClasses = await this.classRepo.findByTeacherId(teacher.id);
    const ownedIds = new Set(ownedClasses.map((c) => c.id));
    let defaultClassId = teacher.default_class_id;
    if (!ownedIds.has(defaultClassId)) {
      defaultClassId = ownedClasses.length > 0 ? ownedClasses[0].id : '';
    }

    const activeSid = sid || this.newSessionId();
    const session = await this.sessionRepo.upsert({
      sid: activeSid,
      role: 'teacher',
      userId: teacher.id,
      name: teacher.name,
      classId: defaultClassId,
      demoMode: false
    });

    return {
      session,
      teacher: {
        id: teacher.id,
        email: teacher.email,
        name: teacher.name,
        defaultClassId
      }
    };
  }

  async registerTeacher({ sid, name, email, password }) {
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanName) {
      throw new ValidationError('Nama lengkap wajib diisi.');
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new ValidationError('Masukkan alamat email yang valid ya.');
    }
    if (!cleanPassword || cleanPassword.length < 8) {
      throw new ValidationError('Kata sandi minimal 8 karakter ya.');
    }

    const existing = await this.teacherRepo.findByEmail(cleanEmail);
    if (existing) {
      throw new ValidationError('Email sudah terdaftar. Silakan masuk dengan akun tersebut.');
    }

    // Bungkus pembuatan kelas dan akun guru dalam satu transaksi agar tidak meninggalkan data yatim.
    const runCreate = async () => {
      let id = await this.teacherRepo.generateNextId();
      while (await this.teacherRepo.findById(id)) {
        const num = Number(id.slice(1)) || 0;
        id = 'T' + String(num + 1).padStart(3, '0');
      }
      const personalClass = await this._createPersonalClassForTeacher(id, cleanName);
      const teacher = await this.teacherRepo.create({
        id,
        email: cleanEmail,
        passwordHash: hashPassword(cleanPassword),
        name: cleanName,
        defaultClassId: personalClass.id
      });
      return { teacher, personalClass };
    };
    const { teacher: created, personalClass } = this.db
      ? await this.db.transaction(runCreate)
      : await runCreate();

    const activeSid = sid || this.newSessionId();
    const session = await this.sessionRepo.upsert({
      sid: activeSid,
      role: 'teacher',
      userId: created.id,
      name: created.name,
      classId: personalClass.id,
      demoMode: false
    });

    return {
      session,
      teacher: {
        id: created.id,
        email: created.email,
        name: created.name,
        defaultClassId: personalClass.id
      }
    };
  }

  async enterDemo({ sid }) {
    const activeSid = sid || this.newSessionId();
    const session = await this.sessionRepo.upsert({
      sid: activeSid,
      role: 'guest',
      userId: null,
      name: 'Tamu Demo',
      classId: '2A',
      demoMode: true
    });
    return { session };
  }

  async logout({ sid }) {
    if (sid) {
      await this.sessionRepo.deleteBySid(sid);
    }
    return this.defaultGuestSession();
  }

  async setActiveClass({ sid, session, classId }) {
    if (!session || (session.role !== 'teacher' && session.role !== 'student')) {
      throw new ForbiddenError('Masuk terlebih dahulu untuk mengganti kelas aktif.');
    }
    const cls = await this.classRepo.findByCodeOrId(classId);
    if (!cls) {
      throw new ValidationError('Kelas tidak ditemukan.');
    }
    // Pastikan guru hanya bisa memilih kelas miliknya dan siswa hanya kelas yang sudah disetujui.
    if (session.role === 'teacher' && cls.teacherId && cls.teacherId !== session.userId) {
      throw new ForbiddenError('Anda tidak memiliki akses ke kelas ini.');
    }
    if (session.role === 'student') {
      const student = await this.studentRepo.findById(session.userId, false);
      const isApproved = student && (student.memberships || []).some(
        (m) => m.classId === cls.id && m.status === 'approved'
      );
      if (!isApproved) {
        throw new ForbiddenError('Kamu belum disetujui bergabung di kelas ini.');
      }
      await this.studentRepo.setPrimaryClass(student.id, cls.id);
    }
    const updated = await this.sessionRepo.upsert({
      sid: sid || session.sid || this.newSessionId(),
      role: session.role,
      userId: session.userId,
      name: session.name,
      classId: cls.id,
      demoMode: false
    });
    return updated;
  }

  async getTeacherProfile(session) {
    if (!session || session.role !== 'teacher' || !session.userId) {
      throw new ForbiddenError('Hanya guru yang dapat mengakses profil guru.');
    }
    const teacher = await this.teacherRepo.findById(session.userId);
    if (!teacher) {
      throw new UnauthorizedError('Akun guru tidak ditemukan.');
    }
    const ownedClasses = await this.classRepo.findByTeacherId(teacher.id);
    const activeClass =
      ownedClasses.find((c) => c.id === session.classId) ||
      ownedClasses.find((c) => c.id === teacher.default_class_id) ||
      ownedClasses[0] ||
      null;
    return {
      teacher: {
        id: teacher.id,
        name: teacher.name,
        email: teacher.email
      },
      classInfo: activeClass
        ? { id: activeClass.id, code: activeClass.code, label: activeClass.label }
        : null
    };
  }

  async updateTeacherProfile({ sid, session, name, classLabel }) {
    if (!session || session.role !== 'teacher' || !session.userId) {
      throw new ForbiddenError('Hanya guru yang dapat mengubah profil guru.');
    }
    const teacher = await this.teacherRepo.findById(session.userId);
    if (!teacher) {
      throw new UnauthorizedError('Akun guru tidak ditemukan.');
    }

    const cleanName = String(name ?? '').trim();

    if (!cleanName) {
      throw new ValidationError('Nama wajib diisi.');
    }
    if (cleanName.length < 2 || cleanName.length > 50) {
      throw new ValidationError('Nama harus terdiri dari 2 sampai 50 karakter.');
    }

    let updatedClass = null;
    if (classLabel !== undefined) {
      const cleanClassLabel = String(classLabel ?? '').trim();
      if (!cleanClassLabel) {
        throw new ValidationError('Nama kelas wajib diisi.');
      }
      if (cleanClassLabel.length < 2 || cleanClassLabel.length > 50) {
        throw new ValidationError('Nama kelas harus terdiri dari 2 sampai 50 karakter.');
      }
      const ownedClasses = await this.classRepo.findByTeacherId(teacher.id);
      const activeClass =
        ownedClasses.find((c) => c.id === session.classId) ||
        ownedClasses.find((c) => c.id === teacher.default_class_id) ||
        ownedClasses[0] ||
        null;
      if (activeClass) {
        updatedClass = await this.classRepo.updateLabel(activeClass.id, cleanClassLabel);
      }
    }

    const updatedTeacher = await this.teacherRepo.updateProfile(teacher.id, {
      name: cleanName,
      email: teacher.email
    });

    const activeSid = sid || session.sid;
    let updatedSession = session;
    if (activeSid) {
      updatedSession = await this.sessionRepo.upsert({
        sid: activeSid,
        role: 'teacher',
        userId: updatedTeacher.id,
        name: updatedTeacher.name,
        classId: session.classId,
        demoMode: false
      });
    }

    return {
      session: updatedSession,
      teacher: {
        id: updatedTeacher.id,
        name: updatedTeacher.name,
        email: updatedTeacher.email
      },
      ...(updatedClass
        ? { classInfo: { id: updatedClass.id, code: updatedClass.code, label: updatedClass.label } }
        : {})
    };
  }

  async changeTeacherPassword({ sid, session, currentPassword, newPassword, confirmPassword }) {
    if (!session || session.role !== 'teacher' || !session.userId) {
      throw new ForbiddenError('Hanya guru yang dapat mengubah password.');
    }
    const teacher = await this.teacherRepo.findById(session.userId);
    if (!teacher) {
      throw new UnauthorizedError('Akun guru tidak ditemukan.');
    }

    const curPw = String(currentPassword ?? '');
    const nextPw = String(newPassword ?? '');
    const confirmPw = String(confirmPassword ?? '');

    if (!curPw) {
      throw new ValidationError('Password saat ini wajib diisi.');
    }
    if (!verifyPassword(curPw, teacher.password_hash)) {
      throw new UnauthorizedError('Password saat ini tidak sesuai.');
    }
    if (nextPw.length < 8) {
      throw new ValidationError('Password baru minimal 8 karakter.');
    }
    if (nextPw !== confirmPw) {
      throw new ValidationError('Konfirmasi password baru tidak sama.');
    }
    if (verifyPassword(nextPw, teacher.password_hash)) {
      throw new ValidationError('Password baru tidak boleh sama dengan password saat ini.');
    }

    // Putus semua sesi guru di perangkat lain kecuali sesi aktif saat password diganti.
    await this.teacherRepo.updatePassword(teacher.id, hashPassword(nextPw));
    const keepSid = sid || session.sid || null;
    if (this.sessionRepo && typeof this.sessionRepo.deleteOtherByUser === 'function') {
      await this.sessionRepo.deleteOtherByUser({
        role: 'teacher',
        userId: teacher.id,
        keepSid
      });
    }

    return {
      ok: true,
      message: 'Password berhasil diperbarui. Sesi perangkat lain telah dikeluarkan.'
    };
  }

  async updateStudentProfile({ sid, session, name }) {
    if (!session || session.role !== 'student' || !session.userId) {
      throw new ForbiddenError('Hanya siswa yang dapat mengubah profil siswa.');
    }
    const student = await this.studentRepo.findById(session.userId, false);
    if (!student) {
      throw new UnauthorizedError('Akun siswa tidak ditemukan.');
    }

    const cleanName = String(name ?? '').trim();
    if (!cleanName) {
      throw new ValidationError('Nama wajib diisi.');
    }
    if (cleanName.length < 2 || cleanName.length > 50) {
      throw new ValidationError('Nama harus terdiri dari 2 sampai 50 karakter.');
    }

    const updatedStudent = await this.studentRepo.updateProfile(student.id, {
      name: cleanName
    });

    const activeSid = sid || session.sid;
    let updatedSession = session;
    if (activeSid) {
      updatedSession = await this.sessionRepo.upsert({
        sid: activeSid,
        role: 'student',
        userId: updatedStudent.id,
        name: updatedStudent.name,
        classId: session.classId,
        demoMode: false
      });
    }

    return {
      session: updatedSession,
      student: updatedStudent
    };
  }

  async changeStudentPassword({ sid, session, currentPassword, newPassword, confirmPassword }) {
    if (!session || session.role !== 'student' || !session.userId) {
      throw new ForbiddenError('Hanya siswa yang dapat mengubah password.');
    }
    const student = await this.studentRepo.findById(session.userId, true);
    if (!student) {
      throw new UnauthorizedError('Akun siswa tidak ditemukan.');
    }

    const curPw = String(currentPassword ?? '');
    const nextPw = String(newPassword ?? '');
    const confirmPw = String(confirmPassword ?? '');

    if (!curPw) {
      throw new ValidationError('Password saat ini wajib diisi.');
    }
    if (!verifyPassword(curPw, student.passwordHash)) {
      throw new UnauthorizedError('Password saat ini tidak sesuai.');
    }
    if (nextPw.length < 8) {
      throw new ValidationError('Password baru minimal 8 karakter.');
    }
    if (nextPw !== confirmPw) {
      throw new ValidationError('Konfirmasi password baru tidak sama.');
    }
    if (verifyPassword(nextPw, student.passwordHash)) {
      throw new ValidationError('Password baru tidak boleh sama dengan password saat ini.');
    }

    // Putus semua sesi siswa di perangkat lain kecuali sesi aktif saat password diganti.
    await this.studentRepo.updatePassword(student.id, hashPassword(nextPw));
    const keepSid = sid || session.sid || null;
    if (this.sessionRepo && typeof this.sessionRepo.deleteOtherByUser === 'function') {
      await this.sessionRepo.deleteOtherByUser({
        role: 'student',
        userId: student.id,
        keepSid
      });
    }

    return {
      ok: true,
      message: 'Password berhasil diperbarui. Sesi perangkat lain telah dikeluarkan.'
    };
  }
}

module.exports = AuthService;
