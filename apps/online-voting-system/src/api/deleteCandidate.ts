import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, one, requireAdmin, requireUser } from '../server/auth';

export default createEndpoint({
  description: 'Admin: remove a candidate from a draft election',
  inputSchema: z.object({ token: z.string(), id: z.string() }),
  outputSchema: z.object({ ok: z.boolean() }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await requireAdmin(user);
    const c = await zite.candidates.findOne({ id: input.id });
    if (!c) fail('Candidate not found.');
    const e = await zite.elections.findOne({ id: one(c.election) });
    if (e && e.status !== 'Draft') fail('Candidates can only be removed before the election starts.');
    const { rows } = await zite.sql({ query: `SELECT COUNT(*) AS n FROM "CandidatesVotes" WHERE "candidatesId" = $1`, params: [input.id] });
    if (Number(rows[0]?.n ?? 0) > 0) fail('This candidate has votes and cannot be deleted.');
    await zite.candidates.delete({ id: input.id });
    return { ok: true };
  },
});
