'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const initSqlJs = require('sql.js');
const { createMonsakunApp } = require('../server/app');

function extractCookie(setCookieHeaders) {
  if (!setCookieHeaders) return '';
  const list = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders];
  return list.map((c) => c.split(';')[0]).join('; ');
}

test('3-Layered Architecture: Data Access + Business Logic + HTTP Presentation', async (t) => {
  const { app, db, repos, services } = await createMonsakunApp({ dbPath: ':memory:' });
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  t.after(async () => {
    server.close();
    await db.close();
  });

  await t.test('Layer 3 (Data Access): seeds classes, students, packs, and teacher', async () => {
    const classes = await repos.classRepo.findAllAsMap();
    assert.ok(classes['2A'] && classes['2B'] && classes['3A']);
    const students = await repos.studentRepo.findAllHydrated();
    assert.ok(students.length >= 15);
    const packs = await repos.packRepo.findAll();
    assert.equal(packs.length, 4);
    assert.ok(await repos.teacherRepo.findByEmail('ratna.sari@sdnmenteng03.sch.id'));
  });

  await t.test('Layer 2 (Business Logic): evaluates puzzle misconceptions and points accurately', async () => {
    const session = { role: 'guest', demoMode: true };
    const decoyRes = await services.puzzleService.evaluateAttempt({
      session,
      packId: 'p1',
      slotCardIds: ['c1', 'd1', 'c3'],
      attemptsCount: 1,
      elapsedSec: 20,
      isDemo: true
    });
    assert.equal(decoyRes.isCorrect, false);
    assert.equal(decoyRes.wrongSlotIndex, 1);
    assert.match(decoyRes.feedback, /mengurangi apel/i);

    const okRes = await services.puzzleService.evaluateAttempt({
      session,
      packId: 'p1',
      slotCardIds: ['c1', 'c2', 'c3'],
      attemptsCount: 1,
      elapsedSec: 20,
      isDemo: true
    });
    assert.equal(okRes.isCorrect, true);
    assert.match(okRes.feedback, /Mode Demo/i);
  });

  await t.test('Layer 1 (Presentation): enforces HTTP RBAC and hides server/data files', async () => {
    const guruRes = await fetch(`${baseUrl}/guru-home/BerandaGuru.html`, { redirect: 'manual' });
    assert.equal(guruRes.status, 302);
    assert.equal(guruRes.headers.get('location'), '/login/Masuk.html');

    const siswaRes = await fetch(`${baseUrl}/siswa-home/BerandaSiswa.html`, { redirect: 'manual' });
    assert.equal(siswaRes.status, 302);

    const leakSrc = await fetch(`${baseUrl}/src/app.js`);
    assert.equal(leakSrc.status, 404);

    const leakServer = await fetch(`${baseUrl}/server/app.js`);
    assert.equal(leakServer.status, 404);

    const demoHtml = await fetch(`${baseUrl}/story-puzzle/StoryPuzzle.html?demo=1`);
    assert.equal(demoHtml.status, 200);
    const body = await demoHtml.text();
    assert.match(body, /window\.__MONSAKUN_STATE__/);
  });

  await t.test('Full-stack Student flow: password login -> attempt puzzle -> points & avatar persist in SQLite', async () => {
    // Reject wrong password
    const badLogin = await fetch(`${baseUrl}/api/auth/login-student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'siti', password: 'wrong-password' })
    });
    assert.equal(badLogin.status, 401);

    // Valid password login without class code or PIN
    const loginRes = await fetch(`${baseUrl}/api/auth/login-student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'siti', password: '1234' })
    });
    assert.equal(loginRes.status, 200);
    const cookie = extractCookie(loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : loginRes.headers.get('set-cookie'));
    assert.ok(cookie.includes('monsakun_sid='));
    const loginData = await loginRes.json();
    assert.equal(loginData.student.id, 's1');
    const prevPoints = loginData.student.weeklyPoints;

    // Student cannot open teacher page
    const blockedGuru = await fetch(`${baseUrl}/guru-home/BerandaGuru.html`, {
      headers: { Cookie: cookie },
      redirect: 'manual'
    });
    assert.equal(blockedGuru.status, 302);
    assert.equal(blockedGuru.headers.get('location'), '/siswa-home/BerandaSiswa.html');

    // Solve pack p2 (not previously solved by s1)
    const attemptRes = await fetch(`${baseUrl}/api/packs/p2/attempt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ slots: ['c1', 'c2', 'c3'], attemptsCount: 1, elapsedSec: 32 })
    });
    assert.equal(attemptRes.status, 200);
    const attemptData = await attemptRes.json();
    assert.equal(attemptData.isCorrect, true);
    assert.equal(attemptData.earned, 100);
    assert.equal(attemptData.student.weeklyPoints, prevPoints + 100);

    // Update avatar
    const avatarRes = await fetch(`${baseUrl}/api/students/s1/avatar`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ avatarType: 'preset', avatarSrc: '../images/teman_monsa_juara.png', avatarBg: 'bg-lemon' })
    });
    assert.equal(avatarRes.status, 200);
    const avatarData = await avatarRes.json();
    assert.equal(avatarData.student.avatarType, 'preset');

    // Verify persisted in state
    const stateRes = await fetch(`${baseUrl}/api/state`, { headers: { Cookie: cookie } });
    const stateData = await stateRes.json();
    const s1 = stateData.students.find((s) => s.id === 's1');
    assert.equal(s1.weeklyPoints, prevPoints + 100);
    assert.equal(s1.avatarSrc, '../images/teman_monsa_juara.png');
  });

  await t.test('Full-stack Teacher flow: login -> approve student -> author pack -> delete pack', async () => {
    const badTeacher = await fetch(`${baseUrl}/api/auth/login-teacher`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ratna.sari@sdnmenteng03.sch.id', password: 'wrong' })
    });
    assert.equal(badTeacher.status, 401);

    const loginRes = await fetch(`${baseUrl}/api/auth/login-teacher`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ratna.sari@sdnmenteng03.sch.id', password: 'monsakun2026' })
    });
    assert.equal(loginRes.status, 200);
    const cookie = extractCookie(loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : loginRes.headers.get('set-cookie'));

    // Teacher can access BerandaGuru.html
    const guruHtml = await fetch(`${baseUrl}/guru-home/BerandaGuru.html`, {
      headers: { Cookie: cookie },
      redirect: 'manual'
    });
    assert.equal(guruHtml.status, 200);

    // Approve pending student p_req1
    const approveRes = await fetch(`${baseUrl}/api/students/p_req1/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ status: 'approved' })
    });
    assert.equal(approveRes.status, 200);
    const approved = await approveRes.json();
    assert.equal(approved.student.status, 'approved');

    // Create & publish new pack
    const createRes = await fetch(`${baseUrl}/api/packs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        classId: '2A',
        status: 'Siap',
        eq: '7 + 2 = ?',
        pattern: 'Penjumlahan gabung (a + b = ?)',
        instruction: 'Susun kartu penjumlahan 7 + 2',
        cards: [
          { id: 'c1', text: 'Ani punya 7 permen.' },
          { id: 'c2', text: 'Budi memberi 2 permen.' },
          { id: 'c3', text: 'Berapa permen Ani sekarang?' }
        ],
        decoys: []
      })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.pack.status, 'Siap');

    // Delete created pack
    const delRes = await fetch(`${baseUrl}/api/packs/${encodeURIComponent(created.pack.id)}`, {
      method: 'DELETE',
      headers: { Cookie: cookie }
    });
    assert.equal(delRes.status, 200);
  });

  await t.test('Full-stack Student Sign Up -> join class -> teacher ACC -> join 2nd class -> switch active class', async () => {
    // Sign up a brand-new student account
    const regRes = await fetch(`${baseUrl}/api/auth/register-student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bima Sakti', username: 'bima2026', password: 'rahasia99' })
    });
    assert.equal(regRes.status, 201);
    const stuCookie = extractCookie(regRes.headers.getSetCookie ? regRes.headers.getSetCookie() : regRes.headers.get('set-cookie'));
    const regData = await regRes.json();
    assert.equal(regData.student.username, 'bima2026');
    assert.equal(regData.session.classId, '');
    assert.equal(regData.student.memberships.length, 0);

    // Duplicate username rejected
    const dupRes = await fetch(`${baseUrl}/api/auth/register-student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bima Lain', username: 'bima2026', password: 'password123' })
    });
    assert.equal(dupRes.status, 400);

    // Student can immediately open BerandaSiswa without joining a class first
    const berandaRes = await fetch(`${baseUrl}/siswa-home/BerandaSiswa.html`, {
      headers: { Cookie: stuCookie },
      redirect: 'manual'
    });
    assert.equal(berandaRes.status, 200);

    // Student submits class code MONSA-2B -> pending approval
    const join2BRes = await fetch(`${baseUrl}/api/students/join-class`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: stuCookie },
      body: JSON.stringify({ classCode: 'MONSA-2B' })
    });
    assert.equal(join2BRes.status, 200);
    const join2B = await join2BRes.json();
    assert.ok(join2B.student.memberships.some((m) => m.classId === '2B' && m.status === 'pending'));

    // Switching to unapproved 2B is rejected
    const unapprovedSwitch = await fetch(`${baseUrl}/api/auth/class`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: stuCookie },
      body: JSON.stringify({ classId: '2B' })
    });
    assert.equal(unapprovedSwitch.status, 403);

    // Teacher logs in and approves Bima in class 2B
    const teacherLogin = await fetch(`${baseUrl}/api/auth/login-teacher`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ratna.sari@sdnmenteng03.sch.id', password: 'monsakun2026' })
    });
    const teacherCookie = extractCookie(teacherLogin.headers.getSetCookie ? teacherLogin.headers.getSetCookie() : teacherLogin.headers.get('set-cookie'));

    const acc2BRes = await fetch(`${baseUrl}/api/students/${encodeURIComponent(regData.student.id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: teacherCookie },
      body: JSON.stringify({ status: 'approved', classId: '2B' })
    });
    assert.equal(acc2BRes.status, 200);
    const acc2B = await acc2BRes.json();
    assert.ok(acc2B.student.memberships.some((m) => m.classId === '2B' && m.status === 'approved'));

    // Student switches active class to 2B and joins a second class (MONSA-2A)
    const switch2B = await fetch(`${baseUrl}/api/auth/class`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: stuCookie },
      body: JSON.stringify({ classId: '2B' })
    });
    assert.equal(switch2B.status, 200);
    assert.equal((await switch2B.json()).session.classId, '2B');

    const join2ARes = await fetch(`${baseUrl}/api/students/join-class`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: stuCookie },
      body: JSON.stringify({ classCode: 'MONSA-2A' })
    });
    assert.equal(join2ARes.status, 200);

    const acc2ARes = await fetch(`${baseUrl}/api/students/${encodeURIComponent(regData.student.id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: teacherCookie },
      body: JSON.stringify({ status: 'approved', classId: '2A' })
    });
    assert.equal(acc2ARes.status, 200);

    const switch2A = await fetch(`${baseUrl}/api/auth/class`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: stuCookie },
      body: JSON.stringify({ classId: '2A' })
    });
    assert.equal(switch2A.status, 200);
    assert.equal((await switch2A.json()).session.classId, '2A');
  });

  await t.test('Full-stack Teacher Sign Up -> duplicate email guard -> login with new account', async () => {
    const regTeacherRes = await fetch(`${baseUrl}/api/auth/register-teacher`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bapak Budi Santoso',
        email: 'budi.guru@sdn.id',
        password: 'guruPassword1'
      })
    });
    assert.equal(regTeacherRes.status, 201);
    const regTeacherData = await regTeacherRes.json();
    assert.equal(regTeacherData.session.role, 'teacher');
    assert.equal(regTeacherData.session.name, 'Bapak Budi Santoso');
    assert.equal(regTeacherData.teacher.email, 'budi.guru@sdn.id');
    const teacherCookie = extractCookie(
      regTeacherRes.headers.getSetCookie ? regTeacherRes.headers.getSetCookie() : regTeacherRes.headers.get('set-cookie')
    );

    // Newly signed-up teacher starts with an isolated empty class (0 seeded students & 0 packs)
    assert.notEqual(regTeacherData.session.classId, '2A');
    const newTeacherStateRes = await fetch(`${baseUrl}/api/state`, { headers: { Cookie: teacherCookie } });
    assert.equal(newTeacherStateRes.status, 200);
    const newTeacherState = await newTeacherStateRes.json();
    assert.equal(Object.keys(newTeacherState.classes).length, 1);
    assert.equal(newTeacherState.students.length, 0);
    assert.equal(newTeacherState.packs.length, 0);

    const newTeacherLbRes = await fetch(`${baseUrl}/api/leaderboard`, { headers: { Cookie: teacherCookie } });
    assert.equal(newTeacherLbRes.status, 200);
    const newTeacherLb = await newTeacherLbRes.json();
    assert.equal(newTeacherLb.leaderboard.length, 0);

    // Newly signed-up teacher can immediately open BerandaGuru
    const guruRes = await fetch(`${baseUrl}/guru-home/BerandaGuru.html`, {
      headers: { Cookie: teacherCookie },
      redirect: 'manual'
    });
    assert.equal(guruRes.status, 200);

    // Duplicate email rejected
    const dupTeacher = await fetch(`${baseUrl}/api/auth/register-teacher`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Guru Duplikat',
        email: 'budi.guru@sdn.id',
        password: 'password99'
      })
    });
    assert.equal(dupTeacher.status, 400);

    // Login again with newly created teacher account
    const loginNewTeacher = await fetch(`${baseUrl}/api/auth/login-teacher`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'budi.guru@sdn.id',
        password: 'guruPassword1'
      })
    });
    assert.equal(loginNewTeacher.status, 200);
    const loginNewData = await loginNewTeacher.json();
    assert.equal(loginNewData.session.name, 'Bapak Budi Santoso');
    assert.equal(loginNewData.teacher.email, 'budi.guru@sdn.id');
  });
});

test('Migration: upgrades legacy pre-password SQLite DB cleanly', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'monsakun-mig-'));
  const legacyDbPath = path.join(tmpDir, 'legacy.db');
  try {
    const SQL = await initSqlJs();
    const legacySql = new SQL.Database();
    legacySql.exec(`
      CREATE TABLE classes (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, label TEXT NOT NULL);
      CREATE TABLE students (
        id TEXT PRIMARY KEY,
        nis TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        nickname TEXT NOT NULL,
        class_id TEXT NOT NULL REFERENCES classes(id),
        status TEXT NOT NULL DEFAULT 'approved',
        pin TEXT NOT NULL DEFAULT '1234',
        avatar_type TEXT NOT NULL DEFAULT 'initial',
        avatar_src TEXT NOT NULL DEFAULT '',
        avatar_bg TEXT NOT NULL DEFAULT 'bg-lima',
        done_count INTEGER NOT NULL DEFAULT 0,
        total_count INTEGER NOT NULL DEFAULT 15,
        accuracy INTEGER NOT NULL DEFAULT 0,
        weekly_points INTEGER NOT NULL DEFAULT 0,
        total_points INTEGER NOT NULL DEFAULT 0,
        avg_time_sec INTEGER NOT NULL DEFAULT 0,
        consecutive_fails INTEGER NOT NULL DEFAULT 0,
        misconception_direction INTEGER NOT NULL DEFAULT 0,
        misconception_order INTEGER NOT NULL DEFAULT 0,
        misconception_character INTEGER NOT NULL DEFAULT 0,
        last_attempt_json TEXT,
        teacher_note TEXT NOT NULL DEFAULT '',
        joined_ago TEXT NOT NULL DEFAULT 'Baru saja',
        created_at INTEGER NOT NULL DEFAULT 0
      );
      INSERT INTO classes (id, code, label) VALUES ('2A', 'MONSA-2A', 'Kelas 2A');
      INSERT INTO classes (id, code, label) VALUES ('2B', 'MONSA-2B', 'Kelas 2B');
      INSERT INTO classes (id, code, label) VALUES ('3A', 'MONSA-3A', 'Kelas 3A');
      INSERT INTO students (id, nis, name, nickname, class_id, status, pin, weekly_points, created_at)
      VALUES ('s_old', '2024999', 'Alya Lama', 'Alya', '2A', 'approved', '4321', 350, 1000);
    `);
    fs.writeFileSync(legacyDbPath, Buffer.from(legacySql.export()));
    legacySql.close();

    const { db, repos, services } = await createMonsakunApp({ dbPath: legacyDbPath });
    try {
      const migratedStudent = await repos.studentRepo.findById('s_old');
      assert.ok(migratedStudent);
      assert.equal(migratedStudent.memberships.length, 1);
      assert.equal(migratedStudent.memberships[0].classId, '2A');
      assert.equal(migratedStudent.memberships[0].status, 'approved');

      // Legacy student can sign in with name + legacy PIN as password (no class code needed)
      const result = await services.authService.loginStudent({
        sid: 'legacy-sid-1',
        username: 'Alya Lama',
        password: '4321'
      });
      assert.equal(result.student.id, 's_old');
      assert.equal(result.session.classId, '2A');
    } finally {
      await db.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
