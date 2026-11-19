import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, getProfile, isAdmin, requireUser } from '../server/auth';
import { syncSchedules } from '../server/schedule';

export default createEndpoint({
  description: 'Gets one election with its candidates and the caller’s vote status',
  inputSchema: z.object({ token: z.string(), id: z.string() }),
  outputSchema: z.object({
    election: z.object({ id: z.string(), title: z.string(), description: z.string(), status: z.string(),
      startsAt: z.string().nullable(), endsAt: z.string().nullable(), startedAt: z.string().nullable(), closedAt: z.string().nullable(), declaredAt: z.string().nullable() }),
    candidates: z.array(z.object({ id: z.string(), name: z.string(), studentId: z.string(), manifesto: z.string(), photoUrl: z.string() })),
    hasVoted: z.boolean(),
    votedFor: z.string().nullable(),
    votedForId: z.string().nullable(),
  }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await syncSchedules();
    const e = await zite.elections.findOne({ id: input.id });
    const admin = await isAdmin(user);
    if (!e || (!admin && e.status === 'Draft')) fail('Election not found.');
    const { rows } = await zite.sql({
      query: `SELECT c.id, c."name", c."studentId", c."manifesto", c."photoUrl" FROM "Candidates" c
        JOIN "CandidatesElections" ce ON ce."candidatesId" = c.id WHERE ce."electionsId" = $1 ORDER BY c."name"`,
      params: [input.id],
    });
    let votedFor: string | null = null;
    let votedForId: string | null = null;
    let hasVoted = false;
    const profile = admin ? undefined : await getProfile(user);
    if (profile) {
      const v = await zite.sql({
        query: `SELECT c.id, c."name" FROM "Votes" v LEFT JOIN "CandidatesVotes" cv ON cv."votesId" = v.id
          LEFT JOIN "Candidates" c ON c.id = cv."candidatesId" WHERE v."voteKey" = $1 LIMIT 1`,
        params: [`${input.id}:${profile.id}`],
      });
      if (v.rows[0]) { hasVoted = true; votedFor = String(v.rows[0].name ?? ''); votedForId = v.rows[0].id ? String(v.rows[0].id) : null; }
    }
    return {
      election: { id: e.id, title: e.title ?? '', description: e.description ?? '', status: e.status ?? 'Draft',
        startsAt: e.votingStartsAt ?? null, endsAt: e.votingEndsAt ?? null, startedAt: e.startedAt ?? null, closedAt: e.closedAt ?? null, declaredAt: e.declaredAt ?? null },
      candidates: rows.map((r) => ({
        id: String(r.id), name: String(r.name ?? ''), studentId: String(r.studentId ?? ''),
        manifesto: String(r.manifesto ?? ''), photoUrl: String(r.photoUrl ?? ''),
      })),
      hasVoted, votedFor, votedForId,
    };
  },
});
