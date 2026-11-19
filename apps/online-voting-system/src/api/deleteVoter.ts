import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, requireAdmin, requireUser } from '../server/auth';

export default createEndpoint({
  description: 'Admin: delete a voter who has not voted',
  inputSchema: z.object({ token: z.string(), id: z.string() }),
  outputSchema: z.object({ ok: z.boolean() }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await requireAdmin(user);
    const p = await zite.voterProfiles.findOne({ id: input.id });
    if (!p) fail('Voter not found.');
    const { rows } = await zite.sql({
      query: `SELECT COUNT(*) AS n FROM "VoterProfilesVotes" WHERE "voterProfilesId" = $1`, params: [input.id],
    });
    if (Number(rows[0]?.n ?? 0) > 0) fail('This voter has recorded votes and cannot be deleted. Reject them instead.');
    await zite.voterProfiles.delete({ id: input.id });
    return { ok: true };
  },
});
