import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, requireAdmin, requireUser } from '../server/auth';

export default createEndpoint({
  description: 'Admin: declare final results for a closed election',
  inputSchema: z.object({ token: z.string(), id: z.string() }),
  outputSchema: z.object({ status: z.string() }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await requireAdmin(user);
    const e = await zite.elections.findOne({ id: input.id });
    if (!e) fail('Election not found.');
    if (e.status === 'Declared') fail('Results are already declared.');
    if (e.status !== 'Closed') fail('Close voting before declaring results.');
    await zite.elections.update({ id: e.id, record: { status: 'Declared', declaredAt: new Date().toISOString() } });
    return { status: 'Declared' };
  },
});
