// Sesi login Admin (nama + password dari env). Hanya Web Crypto, jadi aman dipakai di middleware (edge) maupun route (node).
// Env di Vercel: ADMIN_USER, ADMIN_PASS, dan sebaiknya ADMIN_SECRET (teks acak panjang untuk menandatangani cookie).
export const ADMIN_COOKIE = 'kk_admin';
export const SESSION_MS = 8 * 60 * 60 * 1000; // 8 jam, lalu login lagi

const enc = new TextEncoder();

export const adminUser = () => (process.env.ADMIN_USER || '').trim();
export const adminPass = () => (process.env.ADMIN_PASS || '').trim();
export const adminConfigured = () => adminUser().length > 0 && adminPass().length >= 8;
const secret = () => (process.env.ADMIN_SECRET || '').trim() || adminPass();

function b64u(buf: ArrayBuffer | Uint8Array): string {
  const a = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64u(s: string): ArrayBuffer {
  const p = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(p);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer as ArrayBuffer;
}
const hmacKey = () => crypto.subtle.importKey('raw', enc.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

export async function signSession(user: string): Promise<string> {
  const now = Date.now();
  const body = b64u(enc.encode(JSON.stringify({ u: user, iat: now, exp: now + SESSION_MS })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(), enc.encode(body));
  return body + '.' + b64u(sig);
}

export async function verifySession(token: string): Promise<string | null> {
  try {
    if (!adminConfigured() || !token) return null;
    const [body, sig] = token.split('.');
    if (!body || !sig) return null;
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(), fromB64u(sig), enc.encode(body)); // pembanding waktu-konstan
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(fromB64u(body)));
    if (typeof p?.exp !== 'number' || p.exp < Date.now()) return null;
    if (p.u !== adminUser()) return null; // ganti ADMIN_USER = semua sesi lama otomatis tidak berlaku
    return String(p.u);
  } catch { return null; }
}

export function readCookie(header: string | null, name: string): string {
  if (!header) return '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
}

/** Nama admin kalau cookie sesi valid, selain itu null. */
export async function sessionFrom(req: Request): Promise<string | null> {
  return verifySession(readCookie(req.headers.get('cookie'), ADMIN_COOKIE));
}
