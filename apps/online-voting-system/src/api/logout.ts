import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { sha256 } from '../server/auth';

export default createEndpoint({
  description: 'Ends the current login session',
  inputSchema: z.object({ token: z.string() }),
  outputSchema: z.object({ ok: z.boolean() }),
  execute: async ({ input }) => {
    if (!input.token) return { ok: true };
    const s = await zite.sessions.findOne({ filters: { tokenHash: await sha256(input.token) } });
    if (s) await zite.sessions.delete({ id: s.id });
    return { ok: true };
  },
});
