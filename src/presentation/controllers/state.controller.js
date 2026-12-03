'use strict';

const fs = require('node:fs');
const path = require('node:path');

function safeJsonForScript(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Layer 1 (Presentation): Hydrates frontend views with fresh SQLite state via JSON or SSR script injection.
 */
function createStateController({ stateService, publicRoot }) {
  return {
    async getState(req, res, next) {
      try {
        res.setHeader('Cache-Control', 'no-store');
        res.json(await stateService.getBootstrapState(req.session));
      } catch (err) {
        next(err);
      }
    },

    async getBootstrapScript(req, res, next) {
      try {
        const state = await stateService.getBootstrapState(req.session);
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(`window.__MONSAKUN_STATE__ = ${safeJsonForScript(state)};`);
      } catch (err) {
        next(err);
      }
    },

    async serveHtmlWithState(req, res, next) {
      const relPath = req.path === '/' ? '/index.html' : req.path;
      if (!relPath.endsWith('.html')) return next();

      // Prevent directory traversal or exposure of server/db directories outside web pages
      const normalized = path.posix.normalize(relPath).replace(/^\/+/, '');
      if (normalized.startsWith('..') || normalized.startsWith('src') || normalized.startsWith('data') || normalized.startsWith('tests')) {
        return res.status(404).send('Halaman tidak ditemukan.');
      }

      const fullPath = path.join(publicRoot, normalized);
      if (!fullPath.startsWith(publicRoot) || !fs.existsSync(fullPath)) {
        return next();
      }

      try {
        const html = fs.readFileSync(fullPath, 'utf-8');
        const state = await stateService.getBootstrapState(req.session);
        const injection = `<script>window.__MONSAKUN_STATE__ = ${safeJsonForScript(state)};</script>\n`;
        const storeScriptMatch = html.match(/<script\s+src=["'](?:\.\.\/)?monsakun-store\.js["']><\/script>/i);
        const output = storeScriptMatch
          ? html.replace(storeScriptMatch[0], `${injection}${storeScriptMatch[0]}`)
          : html.replace('</body>', `${injection}</body>`);

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        return res.send(output);
      } catch (err) {
        return next(err);
      }
    }
  };
}

module.exports = createStateController;
