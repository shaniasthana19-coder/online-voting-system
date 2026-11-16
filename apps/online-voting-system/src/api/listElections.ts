import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { getProfile, isAdmin } from '../server/auth';

export default createEndpoint({
  description: 'Lists elections with candidate/vote counts and whether the caller voted',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    elections: z.array(
      z.object({
        id: z.string(), title: z.string(), description: z.string(), status: z.string(),
        createdAt: z.string(), candidateCount: z.number(), voteCount: z.number(), hasVoted: z.boolean(),
      }),
    ),
  }),
  execute: async ({ context }) => {
    const admin = await isAdmin(context.user);
    const { rows } = await zite.sql({
      query: `SELECT e.id, e."title", e."description", e."status", e.created_at AS "createdAt",
        (SELECT COUNT(*) FROM "CandidatesElections" ce WHERE ce."electionsId" = e.id) AS "candidateCount",
        (SELECT COUNT(*) FROM "ElectionsVotes" ev WHERE ev."electionsId" = e.id) AS "voteCount"
        FROM "Elections" e ${admin ? '' : `WHERE e."status" <> 'Draft'`} ORDER BY e.created_at DESC`,
    });
    const voted = new Set<string>();
    const profile = admin ? undefined : await getProfile(context.user);
    if (profile) {
      const v = await zite.sql({ query: `SELECT "voteKey" FROM "Votes" WHERE "voteKey" LIKE $1`, params: [`%:${profile.id}`] });
      v.rows.forEach((r) => voted.add(String(r.voteKey).split(':')[0]));
    }
    return {
      elections: rows.map((r) => ({
        id: String(r.id), title: String(r.title ?? ''), description: String(r.description ?? ''),
        status: String(r.status ?? 'Draft'), createdAt: String(r.createdAt ?? ''),
        candidateCount: Number(r.candidateCount), voteCount: Number(r.voteCount), hasVoted: voted.has(String(r.id)),
      })),
    };
  },
});
