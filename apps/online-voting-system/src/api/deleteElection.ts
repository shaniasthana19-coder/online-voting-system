import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, requireAdmin, requireUser } from '../server/auth';

export default createEndpoint({
  description: 'Admin: delete a draft election that has no votes',
  inputSchema: z.object({ token: z.string(), id: z.string() }),
  outputSchema: z.object({ ok: z.boolean() }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await requireAdmin(user);
    const e = await zite.elections.findOne({ id: input.id });
    if (!e) fail('Election not found.');
    const { rows } = await zite.sql({ query: `SELECT COUNT(*) AS n FROM "ElectionsVotes" WHERE "electionsId" = $1`, params: [input.id] });
    if (Number(rows[0]?.n ?? 0) > 0) fail('This election has recorded votes, so it cannot be deleted.');
    if (e.status !== 'Draft') fail('Only draft elections can be deleted.');
    const cands = await zite.sql({ query: `SELECT "candidatesId" AS id FROM "CandidatesElections" WHERE "electionsId" = $1`, params: [input.id] });
    for (const c of cands.rows) await zite.candidates.delete({ id: String(c.id) });
    await zite.elections.delete({ id: input.id });
    return { ok: true };
  },
});
