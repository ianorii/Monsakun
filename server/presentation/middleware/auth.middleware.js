'use strict';

const COOKIE_NAME = 'monsakun_sid';

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  const parts = String(cookieHeader).split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function setSessionCookie(res, sid) {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(sid)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`
  );
}

function clearSessionCookie(res) {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

/**
 * Layer 1 (Presentation): Attaches database-backed session context to every HTTP request.
 */
function attachSession(authService) {
  return async (req, res, next) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const sid = cookies[COOKIE_NAME] || null;
      req.sid = sid;
      req.session = await authService.resolveSession(sid);
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Layer 1 (Presentation): Enforces server-side RBAC on protected HTML routes.
 */
function enforceHtmlPageRBAC(req, res, next) {
  const reqPath = req.path === '/' ? '/index.html' : req.path;
  if (
    reqPath.startsWith('/api') ||
    reqPath.startsWith('/assets/') ||
    reqPath.startsWith('/images/')
  ) {
    return next();
  }
  const hasExt = /\.[a-z0-9]+$/i.test(reqPath);
  if (hasExt && !reqPath.endsWith('.html')) return next();

  const role = (req.session && req.session.role) || 'guest';

  const teacherOnly =
    reqPath === '/guru' ||
    reqPath.startsWith('/guru/') ||
    reqPath.startsWith('/guru-') ||
    reqPath.startsWith('/peringkat-guru');

  if (teacherOnly && role !== 'teacher') {
    if (role === 'student') {
      return res.redirect(302, '/siswa-home/BerandaSiswa.html');
    }
    return res.redirect(302, '/login/Masuk.html');
  }

  if ((reqPath === '/siswa' || reqPath.startsWith('/siswa/') || reqPath.startsWith('/siswa-home/')) && role !== 'student') {
    if (role === 'teacher') {
      return res.redirect(302, '/guru-home/BerandaGuru.html');
    }
    return res.redirect(302, '/login/Masuk.html');
  }

  if ((reqPath === '/profil' || reqPath.startsWith('/profil/') || reqPath.startsWith('/profil-siswa/')) && role !== 'student' && role !== 'teacher') {
    return res.redirect(302, '/login/Masuk.html');
  }

  if (reqPath === '/susun-cerita' || reqPath.startsWith('/susun-cerita/') || reqPath.startsWith('/story-puzzle/')) {
    const allowDemo = req.query.demo === '1' || Boolean(req.session && req.session.demoMode);
    if (!allowDemo && role !== 'student' && role !== 'teacher') {
      return res.redirect(302, '/login/Masuk.html');
    }
  }

  return next();
}

module.exports = {
  COOKIE_NAME,
  parseCookies,
  setSessionCookie,
  clearSessionCookie,
  attachSession,
  enforceHtmlPageRBAC
};
