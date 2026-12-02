(function (global) {
  'use strict';

  var isHttpOrigin = Boolean(
    global.location &&
    (global.location.protocol === 'http:' || global.location.protocol === 'https:')
  );
  var hasServerState = Boolean(global.__MONSAKUN_STATE__ && typeof global.__MONSAKUN_STATE__ === 'object');
  var OFFLINE_STORAGE_KEY = 'monsakun_offline_state_v1';

  function createDefaultOfflineState() {
    var packs = [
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
      }
    ];
    return {
      weekKey: '',
      session: { role: 'guest', userId: null, name: 'Tamu', classId: '2A', demoMode: false },
      classes: {
        '2A': { code: 'MONSA-2A', label: 'Kelas 2A' },
        '2B': { code: 'MONSA-2B', label: 'Kelas 2B' },
        '3A': { code: 'MONSA-3A', label: 'Kelas 3A' }
      },
      students: [
        {
          id: 's1', nis: '2024001', username: 'siti', offlinePassword: '1234', pin: '1234',
          name: 'Siti Nurhaliza', nickname: 'Siti', classId: '2A', status: 'approved',
          memberships: [{ classId: '2A', classCode: 'MONSA-2A', classLabel: 'Kelas 2A', status: 'approved', joinedAgo: 'Minggu ini' }],
          avatarType: 'initial', avatarSrc: '', avatarBg: 'bg-lima',
          doneCount: 2, totalCount: 3, accuracy: 96, weeklyPoints: 320, totalPoints: 1420, avgTimeSec: 68, consecutiveFails: 0,
          misconceptions: { direction: 0, order: 1, character: 0 },
          packStats: { p1: { points: 120, accuracy: 100, bestTimeSec: 42, attempts: 1, solved: true }, p3: { points: 105, accuracy: 92, bestTimeSec: 54, attempts: 1, solved: true } },
          history: [], teacherNote: 'Aktif berlatih setiap hari.', joinedAgo: 'Minggu ini'
        },
        {
          id: 's2', nis: '2024002', username: 'raka', offlinePassword: '1234', pin: '1234',
          name: 'Raka Pratama', nickname: 'Raka', classId: '2A', status: 'approved',
          memberships: [{ classId: '2A', classCode: 'MONSA-2A', classLabel: 'Kelas 2A', status: 'approved', joinedAgo: 'Minggu ini' }],
          avatarType: 'initial', avatarSrc: '', avatarBg: 'bg-lemon',
          doneCount: 3, totalCount: 3, accuracy: 91, weeklyPoints: 280, totalPoints: 1290, avgTimeSec: 75, consecutiveFails: 0,
          misconceptions: { direction: 0, order: 1, character: 0 },
          packStats: { p1: { points: 110, accuracy: 95, bestTimeSec: 48, attempts: 1, solved: true }, p2: { points: 125, accuracy: 96, bestTimeSec: 52, attempts: 1, solved: true }, p3: { points: 115, accuracy: 98, bestTimeSec: 46, attempts: 1, solved: true } },
          history: [], teacherNote: 'Sangat teliti.', joinedAgo: 'Minggu ini'
        }
      ],
      packs: packs,
      teachers: [
        { id: 'teacher_ratna', email: 'ratna.sari@sdnmenteng03.sch.id', offlinePassword: 'monsakun2026', name: 'Ibu Ratna Sari', defaultClassId: '2A' }
      ],
      attemptLogs: []
    };
  }

  function loadOfflineState() {
    try {
      if (global.localStorage) {
        var raw = global.localStorage.getItem(OFFLINE_STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && Array.isArray(parsed.students)) {
            return parsed;
          }
        }
      }
    } catch (_) {}
    var seeded = createDefaultOfflineState();
    persistOfflineState(seeded);
    return seeded;
  }

  function persistOfflineState(st) {
    try {
      if (global.localStorage && st) {
        global.localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify(st));
      }
    } catch (_) {}
  }

  var memoryState = hasServerState
    ? global.__MONSAKUN_STATE__
    : loadOfflineState();

  function createValidationError(message, status) {
    var err = new Error(message);
    err.status = status || 400;
    return err;
  }

  async function requestJson(url, options) {
    var opts = Object.assign({
      method: 'GET',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' }
    }, options || {});

    if (opts.body && typeof opts.body !== 'string') {
      opts.body = JSON.stringify(opts.body);
    }

    var res;
    try {
      res = await global.fetch(url, opts);
    } catch (_) {
      var netErr = new Error('Tidak dapat terhubung ke server Monsakun. Jalankan "npm start" di terminal lalu coba lagi.');
      netErr.isNetworkError = true;
      throw netErr;
    }
    var data = {};
    try {
      data = await res.json();
    } catch (_) {
      data = {};
    }
    if (!res.ok) {
      var err = new Error(data.error || ('Permintaan gagal (' + res.status + ')'));
      err.status = res.status;
      err.code = data.code;
      throw err;
    }
    return data;
  }

  async function callWithOfflineFallback(url, options, offlineHandler) {
    if (!isHttpOrigin) {
      return offlineHandler();
    }
    try {
      return await requestJson(url, options);
    } catch (err) {
      if (!hasServerState && (err.isNetworkError || err.status === 404 || err.status === 405)) {
        return offlineHandler();
      }
      throw err;
    }
  }

  function mergeStudentIntoState(student) {
    if (!student || !memoryState || !Array.isArray(memoryState.students)) return;
    var idx = memoryState.students.findIndex(function (s) { return s.id === student.id; });
    if (idx !== -1) {
      memoryState.students[idx] = student;
    } else {
      memoryState.students.unshift(student);
    }
  }

  function mergePackIntoState(pack) {
    if (!pack || !memoryState || !Array.isArray(memoryState.packs)) return;
    var idx = memoryState.packs.findIndex(function (p) { return p.id === pack.id; });
    if (idx !== -1) {
      memoryState.packs[idx] = pack;
    } else {
      memoryState.packs.push(pack);
    }
  }

  function loadState() {
    if (global.__MONSAKUN_STATE__ && global.__MONSAKUN_STATE__ !== memoryState) {
      memoryState = global.__MONSAKUN_STATE__;
    }
    return memoryState;
  }

  function saveState(state) {
    memoryState = state;
    if (hasServerState) {
      global.__MONSAKUN_STATE__ = state;
    } else {
      persistOfflineState(state);
    }
  }

  function getInitials(name) {
    return (name || 'S').trim().split(/\s+/).map(function (w) { return w[0] || ''; }).join('').slice(0, 2).toUpperCase();
  }

  function computeLearningStatus(student) {
    if (!student) return 'Berlatih';
    if ((student.accuracy || 0) < 60 || (student.consecutiveFails || 0) >= 3) return 'Perlu Bantuan';
    if ((student.doneCount || 0) >= (student.totalCount || 15)) return 'Tuntas';
    return 'Berlatih';
  }

  function getMembershipStatus(student, classId) {
    if (!student || !classId) return null;
    if (Array.isArray(student.memberships) && student.memberships.length > 0) {
      var found = student.memberships.find(function (m) { return m.classId === classId; });
      return found ? found.status : null;
    }
    return student.classId === classId ? (student.status || 'approved') : null;
  }

  function getActiveStudentClassId(student, session) {
    if (!student) return (session && session.classId) || '';
    var approved = (student.memberships || []).filter(function (m) { return m.status === 'approved'; });
    if (session && session.classId && approved.some(function (m) { return m.classId === session.classId; })) {
      return session.classId;
    }
    if (student.classId && approved.some(function (m) { return m.classId === student.classId; })) {
      return student.classId;
    }
    if (approved.length > 0) return approved[0].classId;
    if (!Array.isArray(student.memberships) && student.status === 'approved' && student.classId) {
      return student.classId;
    }
    return '';
  }

  function getPacksForClass(classId, includeDrafts) {
    if (!classId) return [];
    var state = loadState();
    var raw = state.packs || [];
    var filtered = raw.filter(function (p) {
      var matchClass = !classId || p.classId === classId;
      var matchStatus = includeDrafts || p.status === 'Siap';
      return matchClass && matchStatus;
    });
    if (filtered.length) return filtered;
    var clsInfo = state.classes && state.classes[classId];
    if (clsInfo && (!clsInfo.teacherId || clsInfo.teacherId === 'teacher_ratna')) {
      return raw.filter(function (p) {
        return includeDrafts || p.status === 'Siap';
      });
    }
    return [];
  }

  function populateTeacherClassSelect(selectEl, preferredClassId) {
    var state = loadState();
    var classes = (state && state.classes) ? state.classes : {};
    var classIds = Object.keys(classes);
    var chosen = (preferredClassId && classes[preferredClassId])
      ? preferredClassId
      : ((state && state.session && state.session.classId && classes[state.session.classId])
        ? state.session.classId
        : (classIds[0] || ''));
    if (selectEl) {
      selectEl.innerHTML = '';
      classIds.forEach(function (cid) {
        var cnt = (state.students || []).filter(function (s) {
          return getMembershipStatus(s, cid) === 'approved';
        }).length;
        var opt = document.createElement('option');
        opt.value = cid;
        opt.textContent = ((classes[cid] && classes[cid].label) || ('Kelas ' + cid)) + ' · ' + cnt + ' siswa';
        if (cid === chosen) opt.selected = true;
        selectEl.appendChild(opt);
      });
      if (chosen) selectEl.value = chosen;
    }
    return chosen;
  }

  function getLeaderboard(classId, packId) {
    var state = loadState();
    var targetClass = classId;
    if (state.session && state.session.role === 'student') {
      var currentStu = getCurrentStudent();
      targetClass = getActiveStudentClassId(currentStu, state.session);
    }
    if (!targetClass) return [];

    var approved = (state.students || []).filter(function (s) {
      return getMembershipStatus(s, targetClass) === 'approved';
    });

    if (!packId || packId === 'all' || packId === 'weekly') {
      return approved
        .map(function (s) {
          return Object.assign({}, s, {
            _displayPoints: s.weeklyPoints || 0,
            _displayAccuracy: s.accuracy || 0,
            _packSolved: (s.doneCount || 0) > 0
          });
        })
        .sort(function (a, b) {
          if (b._displayPoints !== a._displayPoints) return b._displayPoints - a._displayPoints;
          if (b._displayAccuracy !== a._displayAccuracy) return b._displayAccuracy - a._displayAccuracy;
          return (a.avgTimeSec || 999) - (b.avgTimeSec || 999);
        });
    }

    return approved
      .map(function (s) {
        var stat = (s.packStats && s.packStats[packId]) ? s.packStats[packId] : null;
        return Object.assign({}, s, {
          _displayPoints: stat ? (stat.points || 0) : 0,
          _displayAccuracy: stat ? (stat.accuracy || 0) : 0,
          _packTimeSec: stat ? (stat.bestTimeSec || 999) : 999,
          _packSolved: Boolean(stat && stat.solved)
        });
      })
      .sort(function (a, b) {
        if (b._displayPoints !== a._displayPoints) return b._displayPoints - a._displayPoints;
        if (b._displayAccuracy !== a._displayAccuracy) return b._displayAccuracy - a._displayAccuracy;
        if (a._packSolved !== b._packSolved) return a._packSolved ? -1 : 1;
        return a._packTimeSec - b._packTimeSec;
      });
  }

  function getClassByCode(code) {
    var state = loadState();
    var clean = (code || '').trim().toUpperCase();
    var keys = Object.keys(state.classes || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (state.classes[k].code === clean || k === clean || clean.indexOf(k) === 0) {
        return k;
      }
    }
    return null;
  }

  function getCurrentStudent() {
    var state = loadState();
    if (!state.session || state.session.role !== 'student' || !state.session.userId) return null;
    return (state.students || []).find(function (s) { return s.id === state.session.userId; }) || null;
  }

  function escapeAttr(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderAvatarHtml(student, sizeClass) {
    var sz = sizeClass || 'w-10 h-10 text-title-md';
    if (student && (student.avatarType === 'preset' || student.avatarType === 'upload') && student.avatarSrc) {
      return '<img src="' + escapeAttr(student.avatarSrc) + '" alt="' + escapeAttr(student.name || '') + '" class="' + sz + ' rounded-full border-2 border-ink object-cover shrink-0 bg-surface-container-lowest">';
    }
    var bg = (student && student.avatarBg) ? student.avatarBg : 'bg-lima';
    var ini = getInitials(student ? student.name : 'SN');
    return '<span class="' + sz + ' rounded-full border-2 border-ink flex items-center justify-center font-title font-semibold text-ink shrink-0 ' + bg + '">' + ini + '</span>';
  }

  function logout() {
    var state = loadState();
    state.session = { role: 'guest', userId: null, name: 'Tamu', classId: '2A', demoMode: false };
    saveState(state);
    if (isHttpOrigin && hasServerState && global.fetch) {
      global.fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', keepalive: true }).catch(function () {});
    }
    return state;
  }

  function syncTeacherProfileDisplay(state) {
    if (!global.document || !state || !state.session || state.session.role !== 'teacher') return;
    var teacherName = (state.session.name || 'Guru').trim();
    var initials = getInitials(teacherName);
    var initEls = global.document.querySelectorAll('[data-teacher-initials]');
    for (var i = 0; i < initEls.length; i++) initEls[i].textContent = initials;
    var nameEls = global.document.querySelectorAll('[data-teacher-name]');
    for (var j = 0; j < nameEls.length; j++) nameEls[j].textContent = teacherName;
    var greetEls = global.document.querySelectorAll('[data-teacher-first-name]');
    for (var k = 0; k < greetEls.length; k++) greetEls[k].textContent = teacherName;
  }

  function enforceRBAC(allowedRoles, options) {
    var state = loadState();
    var role = (state.session && state.session.role) || 'guest';
    var opts = options || {};
    if (opts.allowDemo || (state.session && state.session.demoMode)) {
      return { allowed: true, state: state, role: role, demo: true };
    }
    if (allowedRoles.indexOf(role) !== -1) {
      if (role === 'teacher') syncTeacherProfileDisplay(state);
      return { allowed: true, state: state, role: role, demo: false };
    }
    if (isHttpOrigin && hasServerState && global.location) {
      if (role === 'student' && allowedRoles.indexOf('teacher') !== -1) {
        global.location.replace(opts.studentHomeUrl || '../siswa-home/BerandaSiswa.html');
      } else {
        global.location.replace(opts.loginUrl || '../login/Masuk.html');
      }
    }
    return { allowed: false, state: state, role: role, demo: false };
  }

  function commitOfflineMutation() {
    if (!hasServerState) persistOfflineState(memoryState);
  }

  function syncPrimaryClass(student) {
    var approved = (student.memberships || []).filter(function (m) { return m.status === 'approved'; });
    if (approved.length > 0) {
      student.classId = approved.some(function (m) { return m.classId === student.classId; }) ? student.classId : approved[0].classId;
      student.status = 'approved';
    } else if (student.memberships && student.memberships.length > 0) {
      student.classId = student.memberships[0].classId;
      student.status = student.memberships[0].status;
    } else {
      student.classId = '';
      student.status = 'approved';
    }
  }

  var offline = {
    fetchState: function () {
      memoryState = loadOfflineState();
      return memoryState;
    },
    loginStudent: function (payload) {
      var cleanUser = String((payload && (payload.username || payload.name)) || '').trim().toLowerCase();
      var pw = String((payload && (payload.password !== undefined ? payload.password : payload.pin)) || '');
      if (!cleanUser) throw createValidationError('Masukkan username atau nama lengkap dulu ya.', 400);
      if (!pw) throw createValidationError('Masukkan kata sandimu dulu ya.', 400);
      var stu = (memoryState.students || []).find(function (s) {
        return (s.username && s.username.toLowerCase() === cleanUser) || s.name.toLowerCase() === cleanUser;
      });
      if (!stu) throw createValidationError('Akun siswa tidak ditemukan. Coba periksa username atau daftar akun baru.', 404);
      var expectedPw = stu.offlinePassword || stu.pin || '1234';
      if (pw !== expectedPw) throw createValidationError('Kata sandi salah. Coba periksa kembali ya.', 401);
      var activeClassId = getActiveStudentClassId(stu, memoryState.session);
      memoryState.session = { role: 'student', userId: stu.id, name: stu.name, classId: activeClassId, demoMode: false };
      commitOfflineMutation();
      return { session: memoryState.session, student: stu };
    },
    registerStudent: function (payload) {
      var cleanName = String((payload && payload.name) || '').trim();
      var cleanUser = String((payload && payload.username) || '').trim().toLowerCase();
      var pw = String((payload && payload.password) || '');
      if (!cleanName) throw createValidationError('Nama lengkap wajib diisi.', 400);
      if (!cleanUser || cleanUser.length < 3 || !/^[a-z0-9._-]+$/.test(cleanUser)) {
        throw createValidationError('Username minimal 3 karakter (huruf kecil, angka, titik, atau garis bawah).', 400);
      }
      if (!pw || pw.length < 4) throw createValidationError('Kata sandi minimal 4 karakter ya.', 400);
      var dup = (memoryState.students || []).some(function (s) {
        return s.username && s.username.toLowerCase() === cleanUser;
      });
      if (dup) throw createValidationError('Username sudah dipakai teman lain. Coba pilih username lain ya.', 400);
      var student = {
        id: 'stu_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        nis: String(2024500 + (memoryState.students || []).length + 1),
        username: cleanUser,
        offlinePassword: pw,
        pin: pw.slice(0, 4),
        name: cleanName,
        nickname: cleanName.split(/\s+/)[0],
        classId: '',
        status: 'approved',
        memberships: [],
        avatarType: 'initial',
        avatarSrc: '',
        avatarBg: 'bg-lima',
        doneCount: 0,
        totalCount: (memoryState.packs || []).length || 3,
        accuracy: 0,
        weeklyPoints: 0,
        totalPoints: 0,
        avgTimeSec: 0,
        consecutiveFails: 0,
        misconceptions: { direction: 0, order: 0, character: 0 },
        packStats: {},
        history: [],
        teacherNote: 'Akun siswa baru.',
        joinedAgo: 'Baru saja'
      };
      memoryState.students.unshift(student);
      memoryState.session = { role: 'student', userId: student.id, name: student.name, classId: '', demoMode: false };
      commitOfflineMutation();
      return { session: memoryState.session, student: student };
    },
    joinClass: function (classCode) {
      var clsId = getClassByCode(classCode);
      if (!clsId) throw createValidationError('Kode kelas tidak ditemukan. Periksa kembali kode dari Bapak/Ibu Guru.', 400);
      var stu = getCurrentStudent();
      if (!stu) throw createValidationError('Masuk sebagai siswa terlebih dahulu.', 403);
      var cls = (memoryState.classes && memoryState.classes[clsId]) || { code: 'MONSA-' + clsId, label: 'Kelas ' + clsId };
      stu.memberships = stu.memberships || [];
      var existing = stu.memberships.find(function (m) { return m.classId === clsId; });
      if (existing && existing.status === 'approved') {
        throw createValidationError('Kamu sudah tergabung di ' + cls.label + '.', 400);
      }
      if (existing) {
        existing.status = 'pending';
        existing.joinedAgo = 'Baru saja';
      } else {
        stu.memberships.push({ classId: clsId, classCode: cls.code, classLabel: cls.label, status: 'pending', joinedAgo: 'Baru saja' });
      }
      syncPrimaryClass(stu);
      commitOfflineMutation();
      return { student: stu };
    },
    loginTeacher: function (payload) {
      var email = String((payload && payload.email) || '').trim().toLowerCase();
      var pw = String((payload && payload.password) || '');
      if (!email || !pw) {
        throw createValidationError('Email dan kata sandi wajib diisi.', 400);
      }
      var list = Array.isArray(memoryState.teachers) && memoryState.teachers.length
        ? memoryState.teachers
        : [{ id: 'teacher_ratna', email: 'ratna.sari@sdnmenteng03.sch.id', offlinePassword: 'monsakun2026', name: 'Ibu Ratna Sari', defaultClassId: '2A' }];
      var teacher = list.find(function (t) { return (t.email || '').toLowerCase() === email; });
      if (!teacher || pw !== teacher.offlinePassword) {
        throw createValidationError('Email atau kata sandi guru tidak valid.', 401);
      }
      memoryState.session = { role: 'teacher', userId: teacher.id, name: teacher.name, classId: teacher.defaultClassId || '2A', demoMode: false };
      commitOfflineMutation();
      return { session: memoryState.session, teacher: teacher };
    },
    registerTeacher: function (payload) {
      var cleanName = String((payload && payload.name) || '').trim();
      var cleanEmail = String((payload && payload.email) || '').trim().toLowerCase();
      var pw = String((payload && payload.password) || '');
      if (!cleanName) throw createValidationError('Nama lengkap wajib diisi.', 400);
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw createValidationError('Masukkan alamat email yang valid ya.', 400);
      }
      if (!pw || pw.length < 4) throw createValidationError('Kata sandi minimal 4 karakter ya.', 400);
      memoryState.teachers = Array.isArray(memoryState.teachers) && memoryState.teachers.length
        ? memoryState.teachers
        : [{ id: 'teacher_ratna', email: 'ratna.sari@sdnmenteng03.sch.id', offlinePassword: 'monsakun2026', name: 'Ibu Ratna Sari', defaultClassId: '2A' }];
      var dup = memoryState.teachers.some(function (t) { return (t.email || '').toLowerCase() === cleanEmail; });
      if (dup) throw createValidationError('Email sudah terdaftar. Silakan masuk dengan akun tersebut.', 400);
      var teacher = {
        id: 'teacher_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        email: cleanEmail,
        offlinePassword: pw,
        name: cleanName,
        defaultClassId: '2A'
      };
      memoryState.teachers.push(teacher);
      memoryState.session = { role: 'teacher', userId: teacher.id, name: teacher.name, classId: '2A', demoMode: false };
      commitOfflineMutation();
      return { session: memoryState.session, teacher: teacher };
    },
    enterDemo: function () {
      memoryState.session = { role: 'guest', userId: null, name: 'Tamu Demo', classId: '2A', demoMode: true };
      commitOfflineMutation();
      return { session: memoryState.session };
    },
    logoutAsync: function () {
      memoryState.session = { role: 'guest', userId: null, name: 'Tamu', classId: '2A', demoMode: false };
      commitOfflineMutation();
      return { session: memoryState.session };
    },
    setActiveClass: function (classId) {
      var clsId = getClassByCode(classId) || classId;
      if (!memoryState.classes || !memoryState.classes[clsId]) throw createValidationError('Kelas tidak ditemukan.', 400);
      if (memoryState.session && memoryState.session.role === 'student') {
        var stu = getCurrentStudent();
        if (!stu || getMembershipStatus(stu, clsId) !== 'approved') {
          throw createValidationError('Kamu belum disetujui bergabung di kelas ini.', 403);
        }
        stu.classId = clsId;
      }
      memoryState.session.classId = clsId;
      commitOfflineMutation();
      return { session: memoryState.session };
    },
    submitAttempt: function (packId, payload) {
      var pack = (memoryState.packs || []).find(function (p) { return p.id === packId; });
      if (!pack) throw createValidationError('Paket soal tidak ditemukan.', 404);
      var slots = (payload && payload.slots) || [];
      var order = pack.correctOrder || ['c1', 'c2', 'c3'];
      var wrongIdx = -1;
      for (var i = 0; i < order.length; i++) {
        if (slots[i] !== order[i]) { wrongIdx = i; break; }
      }
      var isCorrect = wrongIdx === -1;
      var earned = isCorrect ? Math.max(60, 100 - Math.max(0, ((payload && payload.attemptsCount) || 1) - 1) * 15) : 0;
      var stu = getCurrentStudent();
      if (stu && isCorrect) {
        stu.packStats = stu.packStats || {};
        if (!stu.packStats[packId] || !stu.packStats[packId].solved) {
          stu.doneCount = (stu.doneCount || 0) + 1;
        }
        stu.packStats[packId] = { points: earned, accuracy: 100, bestTimeSec: (payload && payload.elapsedSec) || 30, attempts: (payload && payload.attemptsCount) || 1, solved: true };
        stu.weeklyPoints = (stu.weeklyPoints || 0) + earned;
        stu.totalPoints = (stu.totalPoints || 0) + earned;
        stu.accuracy = Math.min(100, Math.max(stu.accuracy || 0, 90));
        commitOfflineMutation();
      }
      return {
        isCorrect: isCorrect,
        wrongSlotIndex: wrongIdx,
        earned: earned,
        feedback: isCorrect ? 'Hebat! Susunan ceritamu tepat sekali.' : 'Urutan kartu belum tepat. Periksa kembali ya.',
        student: stu
      };
    },
    addStudent: function (payload) {
      var clsId = (payload && payload.classId) || '2A';
      var nm = String((payload && payload.name) || '').trim();
      if (!nm) throw createValidationError('Nama siswa wajib diisi.', 400);
      var cls = (memoryState.classes && memoryState.classes[clsId]) || { code: 'MONSA-' + clsId, label: 'Kelas ' + clsId };
      var stu = {
        id: 'stu_' + Date.now(),
        nis: String(2024500 + (memoryState.students || []).length + 1),
        username: nm.split(/\s+/)[0].toLowerCase() + Math.floor(Math.random() * 100),
        offlinePassword: '1234',
        pin: '1234',
        name: nm,
        nickname: nm.split(/\s+/)[0],
        classId: clsId,
        status: 'approved',
        memberships: [{ classId: clsId, classCode: cls.code, classLabel: cls.label, status: 'approved', joinedAgo: 'Baru saja' }],
        avatarType: 'initial',
        avatarSrc: '',
        avatarBg: 'bg-lima',
        doneCount: 0, totalCount: 3, accuracy: 0, weeklyPoints: 0, totalPoints: 0, avgTimeSec: 0, consecutiveFails: 0,
        misconceptions: { direction: 0, order: 0, character: 0 },
        packStats: {}, history: [], teacherNote: '', joinedAgo: 'Baru saja'
      };
      memoryState.students.unshift(stu);
      commitOfflineMutation();
      return { student: stu };
    },
    updateStudentStatus: function (studentId, status, classId) {
      var stu = (memoryState.students || []).find(function (s) { return s.id === studentId; });
      if (!stu) throw createValidationError('Siswa tidak ditemukan.', 404);
      var targetClass = classId || stu.classId || '2A';
      stu.memberships = stu.memberships || [];
      var m = stu.memberships.find(function (item) { return item.classId === targetClass; });
      if (m) {
        m.status = status;
      } else {
        var cls = (memoryState.classes && memoryState.classes[targetClass]) || { code: 'MONSA-' + targetClass, label: 'Kelas ' + targetClass };
        stu.memberships.push({ classId: targetClass, classCode: cls.code, classLabel: cls.label, status: status, joinedAgo: 'Baru saja' });
      }
      syncPrimaryClass(stu);
      commitOfflineMutation();
      return { student: stu };
    },
    updateStudentNote: function (studentId, note) {
      var stu = (memoryState.students || []).find(function (s) { return s.id === studentId; });
      if (!stu) throw createValidationError('Siswa tidak ditemukan.', 404);
      stu.teacherNote = note || '';
      commitOfflineMutation();
      return { student: stu };
    },
    updateStudentAvatar: function (studentId, payload) {
      var stu = (memoryState.students || []).find(function (s) { return s.id === studentId; });
      if (!stu) throw createValidationError('Siswa tidak ditemukan.', 404);
      if (payload.avatarType !== undefined) stu.avatarType = payload.avatarType;
      if (payload.avatarSrc !== undefined) stu.avatarSrc = payload.avatarSrc;
      if (payload.avatarBg !== undefined) stu.avatarBg = payload.avatarBg;
      commitOfflineMutation();
      return { student: stu };
    },
    createPack: function (payload) {
      var pack = Object.assign({ id: 'p_' + Date.now() }, payload);
      memoryState.packs.push(pack);
      commitOfflineMutation();
      return { pack: pack };
    },
    updatePack: function (packId, payload) {
      var idx = (memoryState.packs || []).findIndex(function (p) { return p.id === packId; });
      if (idx === -1) throw createValidationError('Paket soal tidak ditemukan.', 404);
      memoryState.packs[idx] = Object.assign({}, memoryState.packs[idx], payload);
      commitOfflineMutation();
      return { pack: memoryState.packs[idx] };
    },
    deletePack: function (packId) {
      memoryState.packs = (memoryState.packs || []).filter(function (p) { return p.id !== packId; });
      commitOfflineMutation();
      return { ok: true };
    }
  };

  var api = {
    fetchState: async function () {
      var nextState = await callWithOfflineFallback('/api/state', {}, function () { return offline.fetchState(); });
      saveState(nextState);
      return nextState;
    },
    loginStudent: async function (payload) {
      var data = await callWithOfflineFallback('/api/auth/login-student', { method: 'POST', body: payload }, function () {
        return offline.loginStudent(payload);
      });
      if (data.session) memoryState.session = data.session;
      if (data.student) mergeStudentIntoState(data.student);
      return data;
    },
    registerStudent: async function (payload) {
      var data = await callWithOfflineFallback('/api/auth/register-student', { method: 'POST', body: payload }, function () {
        return offline.registerStudent(payload);
      });
      if (data.session) memoryState.session = data.session;
      if (data.student) mergeStudentIntoState(data.student);
      return data;
    },
    joinClass: async function (classCode) {
      var data = await callWithOfflineFallback('/api/students/join-class', { method: 'POST', body: { classCode: classCode } }, function () {
        return offline.joinClass(classCode);
      });
      if (data.student) mergeStudentIntoState(data.student);
      return data.student;
    },
    loginTeacher: async function (payload) {
      var data = await callWithOfflineFallback('/api/auth/login-teacher', { method: 'POST', body: payload }, function () {
        return offline.loginTeacher(payload);
      });
      if (data.session) memoryState.session = data.session;
      return data;
    },
    registerTeacher: async function (payload) {
      var data = await callWithOfflineFallback('/api/auth/register-teacher', { method: 'POST', body: payload }, function () {
        return offline.registerTeacher(payload);
      });
      if (data.session) memoryState.session = data.session;
      return data;
    },
    enterDemo: async function () {
      var data = await callWithOfflineFallback('/api/auth/demo', { method: 'POST', body: {} }, function () {
        return offline.enterDemo();
      });
      if (data.session) memoryState.session = data.session;
      return data;
    },
    logoutAsync: async function () {
      var data = await callWithOfflineFallback('/api/auth/logout', { method: 'POST', body: {} }, function () {
        return offline.logoutAsync();
      });
      if (data.session) memoryState.session = data.session;
      return data;
    },
    setActiveClass: async function (classId) {
      var data = await callWithOfflineFallback('/api/auth/class', { method: 'PUT', body: { classId: classId } }, function () {
        return offline.setActiveClass(classId);
      });
      if (data.session) memoryState.session = data.session;
      return data;
    },
    submitAttempt: async function (packId, payload) {
      var data = await callWithOfflineFallback('/api/packs/' + encodeURIComponent(packId) + '/attempt', {
        method: 'POST',
        body: payload
      }, function () {
        return offline.submitAttempt(packId, payload);
      });
      if (data.student) mergeStudentIntoState(data.student);
      return data;
    },
    addStudent: async function (payload) {
      var data = await callWithOfflineFallback('/api/students', { method: 'POST', body: payload }, function () {
        return offline.addStudent(payload);
      });
      if (data.student) mergeStudentIntoState(data.student);
      return data.student;
    },
    updateStudentStatus: async function (studentId, status, classId) {
      var data = await callWithOfflineFallback('/api/students/' + encodeURIComponent(studentId) + '/status', {
        method: 'PATCH',
        body: { status: status, classId: classId || '' }
      }, function () {
        return offline.updateStudentStatus(studentId, status, classId);
      });
      if (data.student) mergeStudentIntoState(data.student);
      return data.student;
    },
    updateStudentNote: async function (studentId, note) {
      var data = await callWithOfflineFallback('/api/students/' + encodeURIComponent(studentId) + '/note', {
        method: 'PUT',
        body: { note: note }
      }, function () {
        return offline.updateStudentNote(studentId, note);
      });
      if (data.student) mergeStudentIntoState(data.student);
      return data.student;
    },
    updateStudentAvatar: async function (studentId, payload) {
      var data = await callWithOfflineFallback('/api/students/' + encodeURIComponent(studentId) + '/avatar', {
        method: 'PUT',
        body: payload
      }, function () {
        return offline.updateStudentAvatar(studentId, payload);
      });
      if (data.student) mergeStudentIntoState(data.student);
      return data.student;
    },
    createPack: async function (payload) {
      var data = await callWithOfflineFallback('/api/packs', { method: 'POST', body: payload }, function () {
        return offline.createPack(payload);
      });
      if (data.pack) mergePackIntoState(data.pack);
      return data.pack;
    },
    updatePack: async function (packId, payload) {
      var data = await callWithOfflineFallback('/api/packs/' + encodeURIComponent(packId), {
        method: 'PUT',
        body: payload
      }, function () {
        return offline.updatePack(packId, payload);
      });
      if (data.pack) mergePackIntoState(data.pack);
      return data.pack;
    },
    deletePack: async function (packId) {
      var data = await callWithOfflineFallback('/api/packs/' + encodeURIComponent(packId), { method: 'DELETE' }, function () {
        return offline.deletePack(packId);
      });
      memoryState.packs = (memoryState.packs || []).filter(function (p) { return p.id !== packId; });
      return data;
    },
    fetchLeaderboard: async function (classId, packId) {
      var qs = '?classId=' + encodeURIComponent(classId || '2A') + '&packId=' + encodeURIComponent(packId || 'weekly');
      var data = await callWithOfflineFallback('/api/leaderboard' + qs, {}, function () {
        return { leaderboard: getLeaderboard(classId, packId) };
      });
      return data.leaderboard || [];
    }
  };

  global.MonsakunStore = {
    loadState: loadState,
    saveState: saveState,
    getInitials: getInitials,
    computeLearningStatus: computeLearningStatus,
    getMembershipStatus: getMembershipStatus,
    getActiveStudentClassId: getActiveStudentClassId,
    getPacksForClass: getPacksForClass,
    populateTeacherClassSelect: populateTeacherClassSelect,
    getLeaderboard: getLeaderboard,
    getClassByCode: getClassByCode,
    getCurrentStudent: getCurrentStudent,
    renderAvatarHtml: renderAvatarHtml,
    logout: logout,
    enforceRBAC: enforceRBAC,
    api: api
  };
})(window);
