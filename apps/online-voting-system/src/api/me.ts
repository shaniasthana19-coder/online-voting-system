import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { getProfile, getUser } from '../server/auth';

export default createEndpoint({
  description: 'Returns the logged-in person’s role and voter profile (null when not logged in)',
  inputSchema: z.object({ token: z.string() }),
  outputSchema: z.object({
    signedIn: z.boolean(),
    isAdmin: z.boolean(),
    email: z.string(),
    profile: z
      .object({ id: z.string(), fullName: z.string(), email: z.string(), studentId: z.string(), approvalStatus: z.string() })
      .nullable(),
  }),
  execute: async ({ input }) => {
    const user = await getUser(input.token);
    if (!user) return { signedIn: false, isAdmin: false, email: '', profile: null };
    const p = await getProfile(user);
    return {
      signedIn: true,
      isAdmin: user.role === 'Admin',
      email: user.email,
      profile: p
        ? { id: p.id, fullName: p.fullName ?? '', email: p.email ?? '', studentId: p.studentId ?? '', approvalStatus: p.approvalStatus ?? 'Pending' }
        : null,
    };
  },
});
