import { zite } from 'zitejs/db';
import { ZiteError } from 'zitejs/backend';

type U = { id: string; email: string };

export function fail(message: string): never {
  throw new ZiteError({ code: 'BAD_REQUEST' as any, message, userFacingMessage: message });
}

export const one = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

export async function isAdmin(user: U) {
  const a = await zite.admins.findOne({ filters: { email: user.email.toLowerCase() } });
  if (a) return true;
  const b = await zite.admins.findOne({ filters: { email: user.email } });
  return !!b;
}

export async function requireAdmin(user: U) {
  if (!(await isAdmin(user))) fail('Admin access required.');
}

export async function getProfile(user: U) {
  return zite.voterProfiles.findOne({ filters: { user: user.id } });
}
