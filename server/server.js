'use strict';

require('dotenv').config();

const path = require('node:path');
const { createMonsakunApp } = require('./app');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const DB_PATH = process.env.MONSAKUN_DB_PATH || path.join(PROJECT_ROOT, 'data', 'monsakun.db');
const DATABASE_URL = process.env.DATABASE_URL || '';

async function start() {
  const { app, db } = await createMonsakunApp({
    publicRoot: PROJECT_ROOT,
    dbPath: DB_PATH,
    databaseUrl: DATABASE_URL
  });

  const server = app.listen(PORT, () => {
    console.log(`Monsakun server running at http://localhost:${PORT}`);
    if (DATABASE_URL) {
      console.log('Database: Supabase PostgreSQL (connected via DATABASE_URL)');
    } else {
      console.log(`SQLite database: ${DB_PATH}`);
    }
  });

  function shutdown() {
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start Monsakun server:', err);
  process.exit(1);
});
