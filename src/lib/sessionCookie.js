import { cookies } from 'next/headers';

export const COOKIE_NAME = 'monsakun_sid';

export async function getSessionIdFromCookies() {
  const cookieStore = await cookies();
  return cookieStore.get(COOKIE_NAME)?.value || null;
}

export async function setSessionCookieOnStore(sid) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, sid, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 604800,
  });
}

export async function clearSessionCookieOnStore() {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, '', {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 0,
  });
}

export function attachSessionCookieHeader(res, sid) {
  res.cookies.set(COOKIE_NAME, sid, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 604800,
  });
  return res;
}

export function clearSessionCookieHeader(res) {
  res.cookies.set(COOKIE_NAME, '', {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 0,
  });
  return res;
}
