'use strict';

const { AsyncLocalStorage } = require('node:async_hooks');
const { Pool } = require('pg');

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
  eq TEXT NOT NULL DEFAULT '',
  eq_html TEXT NOT NULL DEFAULT '',
  pattern TEXT NOT NULL DEFAULT '',
  instruction TEXT NOT NULL DEFAULT '',
  hint TEXT NOT NULL DEFAULT '',
  correct_order_json TEXT NOT NULL DEFAULT '[]',
  cards_json TEXT NOT NULL DEFAULT '[]',
  decoys_json TEXT NOT NULL DEFAULT '[]',
  options_json TEXT NOT NULL DEFAULT '[]',
  answer_keys_json TEXT NOT NULL DEFAULT '[]',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS pack_questions (
  id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL REFERENCES packs(id) ON DELETE CASCADE,
  order_no INTEGER NOT NULL DEFAULT 1,
  eq TEXT NOT NULL DEFAULT '',
  eq_html TEXT NOT NULL DEFAULT '',
  pattern TEXT NOT NULL DEFAULT '',
  instruction TEXT NOT NULL DEFAULT '',
  hint TEXT NOT NULL DEFAULT '',
  options_json TEXT NOT NULL DEFAULT '[]',
  answer_keys_json TEXT NOT NULL DEFAULT '[]',
  correct_order_json TEXT NOT NULL DEFAULT '[]',
  cards_json TEXT NOT NULL DEFAULT '[]',
  decoys_json TEXT NOT NULL DEFAULT '[]',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pack_questions_pack_order
  ON pack_questions(pack_id, order_no);

CREATE TABLE IF NOT EXISTS student_pack_stats (
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  pack_id TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  accuracy INTEGER NOT NULL DEFAULT 0,
  best_time_sec INTEGER NOT NULL DEFAULT 999,
  attempts INTEGER NOT NULL DEFAULT 0,
  solved INTEGER NOT NULL DEFAULT 0,
  completed_at BIGINT,
  PRIMARY KEY (student_id, pack_id)
);

CREATE TABLE IF NOT EXISTS student_question_stats (
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  accuracy INTEGER NOT NULL DEFAULT 0,
  best_time_sec INTEGER NOT NULL DEFAULT 999,
  attempts INTEGER NOT NULL DEFAULT 0,
  solved INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (student_id, question_id)
);

CREATE TABLE IF NOT EXISTS attempt_history (
  id BIGSERIAL PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  pack_id TEXT NOT NULL,
  question_id TEXT NOT NULL DEFAULT '',
  attempt_no INTEGER,
  answer_json TEXT,
  is_correct INTEGER,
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
 * Connects to Supabase/PostgreSQL using `databaseUrl` and ensures the schema exists.
 */
async function createConnection(optionsOrDatabaseUrl) {
  const databaseUrl = String(
    typeof optionsOrDatabaseUrl === 'string'
      ? optionsOrDatabaseUrl
      : (optionsOrDatabaseUrl && optionsOrDatabaseUrl.databaseUrl) || ''
  ).trim();

  if (!databaseUrl) {
    throw new Error(
      'DATABASE_URL belum diatur. Isi DATABASE_URL di file .env dengan Connection String PostgreSQL/Supabase.'
    );
  }

  const isLocal = /localhost|127\.0\.0\.1/i.test(databaseUrl);
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: Number(process.env.PG_POOL_MAX) || 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  });
  const pgWrapper = new MonsakunPgDatabase(pool);
  await pgWrapper.exec(PG_SCHEMA_SQL);
  await pgWrapper.exec("ALTER TABLE classes ADD COLUMN IF NOT EXISTS teacher_id TEXT NOT NULL DEFAULT 'teacher_ratna';");
  await pgWrapper.exec("ALTER TABLE packs ADD COLUMN IF NOT EXISTS options_json TEXT NOT NULL DEFAULT '[]';");
  await pgWrapper.exec("ALTER TABLE packs ADD COLUMN IF NOT EXISTS answer_keys_json TEXT NOT NULL DEFAULT '[]';");
  await pgWrapper.exec("ALTER TABLE attempt_history ADD COLUMN IF NOT EXISTS question_id TEXT NOT NULL DEFAULT '';");
  await pgWrapper.exec("ALTER TABLE attempt_history ADD COLUMN IF NOT EXISTS attempt_no INTEGER;");
  await pgWrapper.exec("ALTER TABLE attempt_history ADD COLUMN IF NOT EXISTS answer_json TEXT;");
  await pgWrapper.exec("ALTER TABLE attempt_history ADD COLUMN IF NOT EXISTS is_correct INTEGER;");
  await pgWrapper.exec("ALTER TABLE student_pack_stats ADD COLUMN IF NOT EXISTS completed_at BIGINT;");
  await pgWrapper.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_pack_questions_pack_order
    ON pack_questions(pack_id, order_no);
  `);
  // Backfill existing single-question packs into pack_questions without duplicating
  await pgWrapper.exec(`
    INSERT INTO pack_questions (
      id, pack_id, order_no, eq, eq_html, pattern, instruction, hint,
      options_json, answer_keys_json, correct_order_json, cards_json, decoys_json,
      created_at, updated_at
    )
    SELECT
      p.id || '_q1', p.id, 1, p.eq, p.eq_html, p.pattern, p.instruction, p.hint,
      p.options_json, p.answer_keys_json, p.correct_order_json, p.cards_json, p.decoys_json,
      p.created_at, p.updated_at
    FROM packs p
    WHERE NOT EXISTS (
      SELECT 1 FROM pack_questions pq WHERE pq.pack_id = p.id
    );
  `);
  return pgWrapper;
}

module.exports = {
  createConnection,
  MonsakunPgDatabase,
  PG_SCHEMA_SQL
};
