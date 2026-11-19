import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { getProfile, isAdmin, requireUser } from '../server/auth';
import { syncSchedules } from '../server/schedule';

export default createEndpoint({
  description: 'Lists elections with candidate/vote counts and whether the caller voted',
  inputSchema: z.object({ token: z.string() }),
  outputSchema: z.object({
    elections: z.array(
      z.object({
        id: z.string(), title: z.string(), description: z.string(), status: z.string(),
        createdAt: z.string(), startsAt: z.string().nullable(), endsAt: z.string().nullable(), candidateCount: z.number(), voteCount: z.number(), hasVoted: z.boolean(),
      }),
    ),
  }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await syncSchedules();
    const admin = await isAdmin(user);
    const { rows } = await zite.sql({
      query: `SELECT e.id, e."title", e."description", e."status", e.created_at AS "createdAt", e."votingStartsAt" AS "startsAt", e."votingEndsAt" AS "endsAt",
        (SELECT COUNT(*) FROM "CandidatesElections" ce WHERE ce."electionsId" = e.id) AS "candidateCount",
        (SELECT COUNT(*) FROM "ElectionsVotes" ev WHERE ev."electionsId" = e.id) AS "voteCount"
        FROM "Elections" e ${admin ? '' : `WHERE e."status" <> 'Draft'`} ORDER BY e.created_at DESC`,
    });
    const voted = new Set<string>();
    const profile = admin ? undefined : await getProfile(user);
    if (profile) {
      const v = await zite.sql({ query: `SELECT "voteKey" FROM "Votes" WHERE "voteKey" LIKE $1`, params: [`%:${profile.id}`] });
      v.rows.forEach((r) => voted.add(String(r.voteKey).split(':')[0]));
    }
    return {
      elections: rows.map((r) => ({
        id: String(r.id), title: String(r.title ?? ''), description: String(r.description ?? ''),
        status: String(r.status ?? 'Draft'), createdAt: String(r.createdAt ?? ''),
        startsAt: r.startsAt ? new Date(String(r.startsAt)).toISOString() : null, endsAt: r.endsAt ? new Date(String(r.endsAt)).toISOString() : null,
        candidateCount: Number(r.candidateCount), voteCount: Number(r.voteCount), hasVoted: voted.has(String(r.id)),
      })),
    };
  },
});
