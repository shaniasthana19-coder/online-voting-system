import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, getProfile, isAdmin, requireUser } from '../server/auth';

export default createEndpoint({
  description: 'Vote counts per candidate for an election (zero-vote candidates included)',
  inputSchema: z.object({ token: z.string(), id: z.string() }),
  outputSchema: z.object({
    election: z.object({ id: z.string(), title: z.string(), status: z.string(), declaredAt: z.string().nullable() }),
    totalVotes: z.number(),
    isTie: z.boolean(),
    winnerIds: z.array(z.string()),
    results: z.array(z.object({ id: z.string(), name: z.string(), photoUrl: z.string(), votes: z.number(), percent: z.number() })),
  }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    const e = await zite.elections.findOne({ id: input.id });
    if (!e) fail('Election not found.');
    if (!(await isAdmin(user))) {
      const profile = await getProfile(user);
      if (profile?.approvalStatus !== 'Approved') fail('Only approved voters can view results.');
      if (e.status === 'Draft') fail('Results are not available yet.');
    }
    // LEFT JOIN so candidates with zero votes still appear.
    const { rows } = await zite.sql({
      query: `SELECT c.id, c."name", c."photoUrl", COUNT(cv."votesId") AS votes
        FROM "CandidatesElections" ce JOIN "Candidates" c ON c.id = ce."candidatesId"
        LEFT JOIN "CandidatesVotes" cv ON cv."candidatesId" = c.id
        WHERE ce."electionsId" = $1 GROUP BY c.id ORDER BY votes DESC, c."name" ASC`,
      params: [input.id],
    });
    const total = rows.reduce((s, r) => s + Number(r.votes), 0);
    const top = rows.length ? Number(rows[0].votes) : 0;
    const leaders = total > 0 ? rows.filter((r) => Number(r.votes) === top).map((r) => String(r.id)) : [];
    return {
      election: { id: e.id, title: e.title ?? '', status: e.status ?? 'Draft', declaredAt: e.declaredAt ?? null },
      totalVotes: total,
      isTie: leaders.length > 1,
      winnerIds: e.status === 'Declared' ? leaders : [],
      results: rows.map((r) => ({
        id: String(r.id), name: String(r.name ?? ''), photoUrl: String(r.photoUrl ?? ''),
        votes: Number(r.votes), percent: total ? Math.round((Number(r.votes) / total) * 1000) / 10 : 0,
      })),
    };
  },
});
