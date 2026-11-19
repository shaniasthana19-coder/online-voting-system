import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { createSession, fail, verifyPassword } from '../server/auth';

export default createEndpoint({
  description: 'Logs a voter or admin in with email and password',
  inputSchema: z.object({ email: z.string(), password: z.string(), role: z.enum(['Admin', 'Voter']) }),
  outputSchema: z.object({ token: z.string() }),
  execute: async ({ input }) => {
    const email = input.email.trim().toLowerCase();
    const bad = 'Incorrect email or password.';
    if (!email || !input.password) fail(bad);
    const acct = input.role === 'Admin'
      ? await zite.admins.findOne({ filters: { email } })
      : await zite.voterProfiles.findOne({ filters: { email } });
    if (!acct || !(await verifyPassword(input.password, acct.passwordHash))) fail(bad);
    return { token: await createSession(input.role, acct.id) };
  },
});
