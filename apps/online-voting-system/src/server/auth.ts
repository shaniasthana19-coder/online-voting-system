import { zite } from 'zitejs/db';
import { ZiteError } from 'zitejs/backend';

/** The logged-in account, resolved from a session token. */
export type U = { id: string; email: string; role: 'Admin' | 'Voter' };

export function fail(message: string): never {
  throw new ZiteError({ code: 'BAD_REQUEST' as any, message, userFacingMessage: message });
}

export const one = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

const enc = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s: string): Uint8Array<ArrayBuffer> => new Uint8Array(s.match(/../g)!.map((h) => parseInt(h, 16)));
const ITER = 100000;

async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, key, 256));
}

/** Returns "pbkdf2$iterations$salt$hash" — the plain password is never stored. */
export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${hex(salt)}$${await pbkdf2(password, salt)}`;
}

export async function verifyPassword(password: string, stored?: string | null) {
  const [, , salt, hash] = (stored ?? '').split('$');
  if (!salt || !hash) return false;
  const got = await pbkdf2(password, unhex(salt));
  let diff = got.length ^ hash.length;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ hash.charCodeAt(i % hash.length);
  return diff === 0;
}

export const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

export function checkPassword(p: string) {
  if (p.length < 8 || p.length > 72) fail('Password must be 8–72 characters.');
}

/** Creates a 7-day session and returns the raw token (only its hash is stored). */
export async function createSession(role: 'Admin' | 'Voter', accountId: string) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await zite.sessions.create({
    record: { tokenHash: await sha256(token), role, accountId, expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() },
  });
  return token;
}

export async function getUser(token?: string): Promise<U | null> {
  if (!token) return null;
  const s = await zite.sessions.findOne({ filters: { tokenHash: await sha256(token) } });
  if (!s || !s.expiresAt || new Date(s.expiresAt) < new Date() || !s.accountId) return null;
  if (s.role === 'Admin') {
    const a = await zite.admins.findOne({ id: s.accountId });
    return a ? { id: a.id, email: a.email ?? '', role: 'Admin' } : null;
  }
  const v = await zite.voterProfiles.findOne({ id: s.accountId });
  return v ? { id: v.id, email: v.email ?? '', role: 'Voter' } : null;
}

export async function requireUser(token?: string): Promise<U> {
  const u = await getUser(token);
  if (!u) throw new ZiteError({ code: 'UNAUTHORIZED' as any, message: 'Not logged in', userFacingMessage: 'Your session has expired. Please log in again.' });
  return u;
}

export async function isAdmin(user: U) {
  return user.role === 'Admin';
}

export async function requireAdmin(user: U) {
  if (user.role !== 'Admin') fail('Admin access required.');
}

export async function getProfile(user: U) {
  return user.role === 'Voter' ? zite.voterProfiles.findOne({ id: user.id }) : null;
}
