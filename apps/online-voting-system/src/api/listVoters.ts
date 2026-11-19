import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { requireAdmin, requireUser } from '../server/auth';

const SORTS: Record<string, string> = { name: '"fullName"', studentId: '"studentId"', newest: 'created_at' };

export default createEndpoint({
  description: 'Admin: search, filter and paginate voters (no vote choices included)',
  inputSchema: z.object({ token: z.string(),
    search: z.string().optional(),
    status: z.enum(['All', 'Pending', 'Approved', 'Rejected']).optional(),
    page: z.number().optional(),
    pageSize: z.number().optional(),
    sort: z.string().optional(),
  }),
  outputSchema: z.object({
    total: z.number(), page: z.number(), pageSize: z.number(),
    voters: z.array(z.object({
      id: z.string(), fullName: z.string(), email: z.string(), studentId: z.string(),
      approvalStatus: z.string(), linked: z.boolean(), hasVoted: z.boolean(), reviewedBy: z.string(),
    })),
  }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await requireAdmin(user);
    const page = Math.max(1, Math.floor(input.page ?? 1));
    const pageSize = Math.min(50, Math.max(5, Math.floor(input.pageSize ?? 10)));
    const order = SORTS[input.sort ?? 'newest'] ?? 'created_at'; // allowlisted sort column
    const params: unknown[] = [`%${(input.search ?? '').trim().toLowerCase()}%`];
    let where = `WHERE (LOWER(COALESCE(p."fullName",'')) LIKE $1 OR LOWER(COALESCE(p."email",'')) LIKE $1 OR LOWER(COALESCE(p."studentId",'')) LIKE $1)`;
    if (input.status && input.status !== 'All') { params.push(input.status); where += ` AND p."approvalStatus" = $2`; }
    const count = await zite.sql({ query: `SELECT COUNT(*) AS n FROM "VoterProfiles" p ${where}`, params });
    const { rows } = await zite.sql({
      query: `SELECT p.id, p."fullName", p."email", p."studentId", p."approvalStatus", p."reviewedBy",
        jsonb_array_length(COALESCE(p."user", '[]'::jsonb)) > 0 AS linked,
        EXISTS (SELECT 1 FROM "VoterProfilesVotes" pv WHERE pv."voterProfilesId" = p.id) AS "hasVoted"
        FROM "VoterProfiles" p ${where} ORDER BY p.${order === 'created_at' ? 'created_at DESC' : order + ' ASC'}, p.id
        LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
      params,
    });
    return {
      total: Number(count.rows[0]?.n ?? 0), page, pageSize,
      voters: rows.map((r) => ({
        id: String(r.id), fullName: String(r.fullName ?? ''), email: String(r.email ?? ''),
        studentId: String(r.studentId ?? ''), approvalStatus: String(r.approvalStatus ?? 'Pending'),
        linked: Boolean(r.linked), hasVoted: Boolean(r.hasVoted), reviewedBy: String(r.reviewedBy ?? ''),
      })),
    };
  },
});
