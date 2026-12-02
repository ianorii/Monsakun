'use strict';

const path = require('node:path');
const { createMonsakunApp } = require('./app');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const DB_PATH = process.env.MONSAKUN_DB_PATH || path.join(PROJECT_ROOT, 'data', 'monsakun.db');

async function start() {
  const { app, db } = await createMonsakunApp({
    publicRoot: PROJECT_ROOT,
    dbPath: DB_PATH
  });

  const server = app.listen(PORT, () => {
    console.log(`Monsakun server running at http://localhost:${PORT}`);
    console.log(`SQLite database: ${DB_PATH}`);
  });

  function shutdown() {
    server.close(() => {
      db.close();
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
