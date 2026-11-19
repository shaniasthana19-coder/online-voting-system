import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, requireAdmin, requireUser } from '../server/auth';

export default createEndpoint({
  description: 'Admin: start (Draft→Active) or stop (Active→Closed) an election',
  inputSchema: z.object({ token: z.string(), id: z.string(), action: z.enum(['start', 'stop']) }),
  outputSchema: z.object({ status: z.string() }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await requireAdmin(user);
    const e = await zite.elections.findOne({ id: input.id });
    if (!e) fail('Election not found.');
    const now = new Date().toISOString();
    if (input.action === 'start') {
      if (e.status !== 'Draft') fail('Only draft elections can be started.');
      const { rows } = await zite.sql({ query: `SELECT COUNT(*) AS n FROM "CandidatesElections" WHERE "electionsId" = $1`, params: [input.id] });
      if (Number(rows[0]?.n ?? 0) < 2) fail('Add at least 2 candidates before starting.');
      await zite.elections.update({ id: e.id, record: { status: 'Active', startedAt: now } });
      return { status: 'Active' };
    }
    if (e.status !== 'Active') fail('Only active elections can be stopped.');
    await zite.elections.update({ id: e.id, record: { status: 'Closed', closedAt: now } });
    return { status: 'Closed' };
  },
});
