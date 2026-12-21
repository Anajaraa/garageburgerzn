const crypto = require('crypto');

const COOKIE_NAME = 'admin_session';
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000; // 12 horas

function sign(data, secret) {
  return crypto.createHmac('sha256', secret).update(data).digest('hex');
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  return header.split(';').reduce((acc, part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return acc;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) acc[key] = decodeURIComponent(value);
    return acc;
  }, {});
}

function createSessionCookie(secret) {
  const expires = Date.now() + SESSION_DURATION_MS;
  const payload = String(expires);
  const signature = sign(payload, secret);
  const token = `${payload}.${signature}`;
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DURATION_MS / 1000}`;
}

function clearSessionCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

function isAuthenticated(req) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;

  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  if (!token) return false;

  const separatorIndex = token.indexOf('.');
  if (separatorIndex === -1) return false;

  const payload = token.slice(0, separatorIndex);
  const signature = token.slice(separatorIndex + 1);
  if (!payload || !signature) return false;

  const expected = sign(payload, secret);
  if (expected.length !== signature.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return false;

  if (Date.now() > Number(payload)) return false;

  return true;
}

function readJsonBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

module.exports = {
  COOKIE_NAME,
  createSessionCookie,
  clearSessionCookie,
  isAuthenticated,
  readJsonBody,
};
