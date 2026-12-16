'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { AsyncLocalStorage } = require('node:async_hooks');
const { Pool } = require('pg');
const initSqlJs = require('sql.js');

const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  teacher_id TEXT NOT NULL DEFAULT 'teacher_ratna'
);

CREATE TABLE IF NOT EXISTS teachers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  default_class_id TEXT NOT NULL REFERENCES classes(id)
);

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  nis TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  nickname TEXT NOT NULL,
  class_id TEXT NOT NULL DEFAULT '',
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
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS student_classes (
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  joined_ago TEXT NOT NULL DEFAULT 'Baru saja',
  created_at INTEGER NOT NULL,
  PRIMARY KEY (student_id, class_id)
);

CREATE TABLE IF NOT EXISTS packs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  class_id TEXT NOT NULL REFERENCES classes(id),
  status TEXT NOT NULL DEFAULT 'Draf',
  eq TEXT NOT NULL,
  eq_html TEXT NOT NULL,
  pattern TEXT NOT NULL,
  instruction TEXT NOT NULL DEFAULT '',
  hint TEXT NOT NULL DEFAULT '',
  correct_order_json TEXT NOT NULL,
  cards_json TEXT NOT NULL,
  decoys_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS student_pack_stats (
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  pack_id TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  accuracy INTEGER NOT NULL DEFAULT 0,
  best_time_sec INTEGER NOT NULL DEFAULT 999,
  attempts INTEGER NOT NULL DEFAULT 0,
  solved INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (student_id, pack_id)
);

CREATE TABLE IF NOT EXISTS attempt_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  pack_id TEXT NOT NULL,
  pack_label TEXT NOT NULL,
  pattern TEXT NOT NULL,
  tries TEXT NOT NULL,
  result TEXT NOT NULL,
  time_label TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  sid TEXT PRIMARY KEY,
  role TEXT NOT NULL DEFAULT 'guest',
  user_id TEXT,
  name TEXT NOT NULL DEFAULT 'Tamu',
  class_id TEXT NOT NULL DEFAULT '2A',
  demo_mode INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
`;

const PG_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  teacher_id TEXT NOT NULL DEFAULT 'teacher_ratna'
);

CREATE TABLE IF NOT EXISTS teachers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  default_class_id TEXT NOT NULL REFERENCES classes(id)
);

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  nis TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  nickname TEXT NOT NULL,
  class_id TEXT NOT NULL DEFAULT '',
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
  created_at BIGINT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_students_username
  ON students(username)
  WHERE username <> '';

CREATE TABLE IF NOT EXISTS student_classes (
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  joined_ago TEXT NOT NULL DEFAULT 'Baru saja',
  created_at BIGINT NOT NULL,
  PRIMARY KEY (student_id, class_id)
);

CREATE TABLE IF NOT EXISTS packs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  class_id TEXT NOT NULL REFERENCES classes(id),
  status TEXT NOT NULL DEFAULT 'Draf',
  eq TEXT NOT NULL,
  eq_html TEXT NOT NULL,
  pattern TEXT NOT NULL,
  instruction TEXT NOT NULL DEFAULT '',
  hint TEXT NOT NULL DEFAULT '',
  correct_order_json TEXT NOT NULL,
  cards_json TEXT NOT NULL,
  decoys_json TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS student_pack_stats (
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  pack_id TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  accuracy INTEGER NOT NULL DEFAULT 0,
  best_time_sec INTEGER NOT NULL DEFAULT 999,
  attempts INTEGER NOT NULL DEFAULT 0,
  solved INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (student_id, pack_id)
);

CREATE TABLE IF NOT EXISTS attempt_history (
  id BIGSERIAL PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  pack_id TEXT NOT NULL,
  pack_label TEXT NOT NULL,
  pattern TEXT NOT NULL,
  tries TEXT NOT NULL,
  result TEXT NOT NULL,
  time_label TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  sid TEXT PRIMARY KEY,
  role TEXT NOT NULL DEFAULT 'guest',
  user_id TEXT,
  name TEXT NOT NULL DEFAULT 'Tamu',
  class_id TEXT NOT NULL DEFAULT '2A',
  demo_mode INTEGER NOT NULL DEFAULT 0,
  updated_at BIGINT NOT NULL
);
`;

function convertPlaceholders(sql) {
  let index = 0;
  let inSingleQuote = false;
  let out = '';
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i += 1;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      index += 1;
      out += `$${index}`;
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Layer 3 (Data Access): Manages the Supabase PostgreSQL connection pool,
 * parameterized queries ($1, $2...), and async-local ACID transactions.
 */
class MonsakunPgDatabase {
  constructor(pool) {
    this.pool = pool;
    this.txStorage = new AsyncLocalStorage();
  }

  _executor() {
    return this.txStorage.getStore() || this.pool;
  }

  async exec(sql) {
    await this._executor().query(sql);
  }

  async all(sql, params = []) {
    const res = await this._executor().query(convertPlaceholders(sql), params);
    return res.rows;
  }

  async get(sql, params = []) {
    const rows = await this.all(sql, params);
    return rows.length ? rows[0] : null;
  }

  async run(sql, params = []) {
    await this._executor().query(convertPlaceholders(sql), params);
  }

  async transaction(fn) {
    if (this.txStorage.getStore()) {
      return await fn();
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await this.txStorage.run(client, fn);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch (_) {
        // ignore rollback error
      }
      throw err;
    } finally {
      client.release();
    }
  }

  async close() {
    await this.pool.end();
  }
}

/**
 * Layer 3 (Data Access): Manages the SQLite connection lifecycle, schema migration,
 * parameterized queries, transactions, and atomic disk persistence.
 */
class MonsakunDatabase {
  constructor(sqlDb, dbPath) {
    this.db = sqlDb;
    this.dbPath = dbPath;
    this.inTransaction = false;
  }

  /** Executes raw DDL/DML statements. */
  async exec(sql) {
    this.db.run(sql);
    if (!this.inTransaction) this.persist();
  }

  /** Returns all matching rows as plain objects. */
  async all(sql, params = []) {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(params);
      const rows = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      return rows;
    } finally {
      stmt.free();
    }
  }

  /** Returns the first matching row or null. */
  async get(sql, params = []) {
    const rows = await this.all(sql, params);
    return rows.length ? rows[0] : null;
  }

  /** Runs an INSERT/UPDATE/DELETE statement and persists to disk unless inside a transaction. */
  async run(sql, params = []) {
    const stmt = this.db.prepare(sql);
    try {
      stmt.run(params);
    } finally {
      stmt.free();
    }
    if (!this.inTransaction) this.persist();
  }

  /** Runs a callback inside an atomic SQLite transaction. */
  async transaction(fn) {
    if (this.inTransaction) return await fn();
    this.inTransaction = true;
    this.db.run('BEGIN TRANSACTION');
    try {
      const result = await fn();
      this.db.run('COMMIT');
      this.inTransaction = false;
      this.persist();
      return result;
    } catch (err) {
      try {
        this.db.run('ROLLBACK');
      } catch (_) {
        // ignore rollback error if transaction wasn't active
      }
      this.inTransaction = false;
      throw err;
    }
  }

  /** Writes the SQLite database binary atomically to disk. */
  persist() {
    if (!this.dbPath || this.dbPath === ':memory:') return;
    const dir = path.dirname(this.dbPath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = this.dbPath + '-tmp';
    const data = Buffer.from(this.db.export());
    fs.writeFileSync(tmpPath, data);
    fs.renameSync(tmpPath, this.dbPath);
  }

  async close() {
    this.persist();
    this.db.close();
  }
}

/**
 * Migrates older SQLite databases to support student passwords and multi-class memberships.
 */
async function migrateDatabase(wrapper) {
  const cols = await wrapper.all('PRAGMA table_info(students)');
  const hasUsername = cols.some((c) => c.name === 'username');
  if (!hasUsername) {
    await wrapper.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE students_new (
        id TEXT PRIMARY KEY,
        nis TEXT NOT NULL UNIQUE,
        username TEXT NOT NULL DEFAULT '',
        password_hash TEXT NOT NULL DEFAULT '',
        name TEXT NOT NULL,
        nickname TEXT NOT NULL,
        class_id TEXT NOT NULL DEFAULT '',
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
        created_at INTEGER NOT NULL
      );
      INSERT INTO students_new (
        id, nis, username, password_hash, name, nickname, class_id, status, pin,
        avatar_type, avatar_src, avatar_bg,
        done_count, total_count, accuracy, weekly_points, total_points, avg_time_sec, consecutive_fails,
        misconception_direction, misconception_order, misconception_character,
        last_attempt_json, teacher_note, joined_ago, created_at
      )
      SELECT
        id, nis, LOWER(nickname), '', name, nickname, class_id, status, pin,
        avatar_type, avatar_src, avatar_bg,
        done_count, total_count, accuracy, weekly_points, total_points, avg_time_sec, consecutive_fails,
        misconception_direction, misconception_order, misconception_character,
        last_attempt_json, teacher_note, joined_ago, created_at
      FROM students;
      DROP TABLE students;
      ALTER TABLE students_new RENAME TO students;
      PRAGMA foreign_keys = ON;
    `);
  }

  const classCols = await wrapper.all('PRAGMA table_info(classes)');
  if (!classCols.some((c) => c.name === 'teacher_id')) {
    await wrapper.exec("ALTER TABLE classes ADD COLUMN teacher_id TEXT NOT NULL DEFAULT 'teacher_ratna';");
  }

  await wrapper.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_students_username ON students(username) WHERE username != '';
    INSERT OR IGNORE INTO student_classes (student_id, class_id, status, joined_ago, created_at)
    SELECT id, class_id, status, joined_ago, created_at
    FROM students
    WHERE class_id != '' AND class_id IN (SELECT id FROM classes);
  `);

  const orphanTeachers = await wrapper.all(
    "SELECT id, name FROM teachers WHERE id != 'teacher_ratna' AND id NOT IN (SELECT DISTINCT teacher_id FROM classes)"
  );
  if (orphanTeachers.length > 0) {
    await wrapper.transaction(async () => {
      for (const t of orphanTeachers) {
        const firstWord = String(t.name || 'Baru').trim().split(/\s+/)[0].slice(0, 20) || 'Baru';
        let cid = 'c_' + crypto.randomBytes(4).toString('hex');
        let code = 'MONSA-' + crypto.randomBytes(2).toString('hex').toUpperCase();
        while (await wrapper.get('SELECT id FROM classes WHERE id = ? OR code = ?', [cid, code])) {
          cid = 'c_' + crypto.randomBytes(4).toString('hex');
          code = 'MONSA-' + crypto.randomBytes(2).toString('hex').toUpperCase();
        }
        await wrapper.run(
          'INSERT INTO classes (id, code, label, teacher_id) VALUES (?, ?, ?, ?)',
          [cid, code, `Kelas ${firstWord}`, t.id]
        );
        await wrapper.run('UPDATE teachers SET default_class_id = ? WHERE id = ?', [cid, t.id]);
        await wrapper.run("UPDATE sessions SET class_id = ? WHERE role = 'teacher' AND user_id = ?", [cid, t.id]);
      }
    });
  }
}

/**
 * Connects to Supabase PostgreSQL when `databaseUrl` is provided,
 * otherwise opens/creates a local SQLite database at `dbPath`.
 */
async function createDatabase(optionsOrDbPath) {
  const opts = typeof optionsOrDbPath === 'string'
    ? { dbPath: optionsOrDbPath, databaseUrl: '' }
    : (optionsOrDbPath || {});

  const databaseUrl = String(opts.databaseUrl || '').trim();
  if (databaseUrl) {
    const isLocal = /localhost|127\.0\.0\.1/i.test(databaseUrl);
    const pool = new Pool({
      connectionString: databaseUrl,
      ssl: isLocal ? false : { rejectUnauthorized: false }
    });
    const pgWrapper = new MonsakunPgDatabase(pool);
    await pgWrapper.exec(PG_SCHEMA_SQL);
    await pgWrapper.exec("ALTER TABLE classes ADD COLUMN IF NOT EXISTS teacher_id TEXT NOT NULL DEFAULT 'teacher_ratna';");
    return pgWrapper;
  }

  const dbPath = opts.dbPath;
  const SQL = await initSqlJs({
    locateFile: (file) => path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', file)
  });
  let rawBuffer = null;
  if (dbPath && dbPath !== ':memory:' && fs.existsSync(dbPath)) {
    rawBuffer = fs.readFileSync(dbPath);
  }
  const sqlDb = rawBuffer ? new SQL.Database(rawBuffer) : new SQL.Database();
  const wrapper = new MonsakunDatabase(sqlDb, dbPath);
  await wrapper.exec(SCHEMA_SQL);
  await migrateDatabase(wrapper);
  return wrapper;
}

module.exports = {
  createDatabase,
  MonsakunDatabase,
  MonsakunPgDatabase,
  SCHEMA_SQL,
  PG_SCHEMA_SQL
};
