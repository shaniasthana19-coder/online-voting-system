import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { getProfile, isAdmin } from '../server/auth';

export default createEndpoint({
  description: 'Returns the signed-in person’s role and voter profile',
  authenticated: true,
  inputSchema: z.object({}),
  outputSchema: z.object({
    isAdmin: z.boolean(),
    profile: z
      .object({ id: z.string(), fullName: z.string(), email: z.string(), studentId: z.string(), approvalStatus: z.string() })
      .nullable(),
  }),
  execute: async ({ context }) => {
    const [admin, p] = await Promise.all([isAdmin(context.user), getProfile(context.user)]);
    return {
      isAdmin: admin,
      profile: p
        ? { id: p.id, fullName: p.fullName ?? '', email: p.email ?? '', studentId: p.studentId ?? '', approvalStatus: p.approvalStatus ?? 'Pending' }
        : null,
    };
  },
});
