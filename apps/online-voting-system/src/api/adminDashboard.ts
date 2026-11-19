import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { requireAdmin, requireUser } from '../server/auth';
import { syncSchedules } from '../server/schedule';

export default createEndpoint({
  description: 'Admin dashboard totals and recent elections',
  inputSchema: z.object({ token: z.string() }),
  outputSchema: z.object({
    totalVoters: z.number(), pendingVoters: z.number(), approvedVoters: z.number(),
    totalElections: z.number(), activeElections: z.number(), totalCandidates: z.number(), totalVotes: z.number(),
    recent: z.array(z.object({ id: z.string(), title: z.string(), status: z.string(), voteCount: z.number(), candidateCount: z.number() })),
  }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await syncSchedules();
    await requireAdmin(user);
    const { rows } = await zite.sql({
      query: `SELECT
        (SELECT COUNT(*) FROM "VoterProfiles") AS "totalVoters",
        (SELECT COUNT(*) FROM "VoterProfiles" WHERE "approvalStatus" = 'Pending') AS "pendingVoters",
        (SELECT COUNT(*) FROM "VoterProfiles" WHERE "approvalStatus" = 'Approved') AS "approvedVoters",
        (SELECT COUNT(*) FROM "Elections") AS "totalElections",
        (SELECT COUNT(*) FROM "Elections" WHERE "status" = 'Active') AS "activeElections",
        (SELECT COUNT(*) FROM "Candidates") AS "totalCandidates",
        (SELECT COUNT(*) FROM "Votes") AS "totalVotes"`,
    });
    const recent = await zite.sql({
      query: `SELECT e.id, e."title", e."status",
        (SELECT COUNT(*) FROM "ElectionsVotes" ev WHERE ev."electionsId" = e.id) AS "voteCount",
        (SELECT COUNT(*) FROM "CandidatesElections" ce WHERE ce."electionsId" = e.id) AS "candidateCount"
        FROM "Elections" e ORDER BY e.created_at DESC LIMIT 5`,
    });
    const r = rows[0] ?? {};
    const n = (k: string) => Number(r[k] ?? 0);
    return {
      totalVoters: n('totalVoters'), pendingVoters: n('pendingVoters'), approvedVoters: n('approvedVoters'),
      totalElections: n('totalElections'), activeElections: n('activeElections'),
      totalCandidates: n('totalCandidates'), totalVotes: n('totalVotes'),
      recent: recent.rows.map((x) => ({
        id: String(x.id), title: String(x.title ?? ''), status: String(x.status ?? 'Draft'),
        voteCount: Number(x.voteCount), candidateCount: Number(x.candidateCount),
      })),
    };
  },
});
