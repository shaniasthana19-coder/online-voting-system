import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, requireAdmin } from '../server/auth';

export default createEndpoint({
  description: 'Admin: approve or reject a voter',
  authenticated: true,
  inputSchema: z.object({ id: z.string(), status: z.enum(['Approved', 'Rejected', 'Pending']) }),
  outputSchema: z.object({ ok: z.boolean() }),
  execute: async ({ input, context }) => {
    await requireAdmin(context.user);
    if (!(await zite.voterProfiles.findOne({ id: input.id }))) fail('Voter not found.');
    await zite.voterProfiles.update({
      id: input.id,
      record: { approvalStatus: input.status, reviewedBy: context.user.email, reviewedAt: new Date().toISOString() },
    });
    return { ok: true };
  },
});
