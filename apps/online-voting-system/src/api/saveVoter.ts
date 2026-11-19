import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, requireAdmin, requireUser } from '../server/auth';

export default createEndpoint({
  description: 'Admin: create a voter record or update basic voter info',
  inputSchema: z.object({ token: z.string(), id: z.string().optional(), fullName: z.string(), email: z.string(), studentId: z.string() }),
  outputSchema: z.object({ id: z.string() }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await requireAdmin(user);
    const fullName = input.fullName.trim();
    const email = input.email.trim().toLowerCase();
    const studentId = input.studentId.trim().toUpperCase();
    if (fullName.length < 2 || fullName.length > 100) fail('Full name must be 2–100 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Enter a valid email address.');
    if (!/^[A-Z0-9-]{3,20}$/.test(studentId)) fail('Roll number must be 3–20 letters, numbers or dashes.');
    const [byEmail, byId] = await Promise.all([
      zite.voterProfiles.findOne({ filters: { email } }),
      zite.voterProfiles.findOne({ filters: { studentId } }),
    ]);
    if (byEmail && byEmail.id !== input.id) fail('A voter with that email already exists.');
    if (byId && byId.id !== input.id) fail('A voter with that roll number already exists.');
    if (input.id) {
      const existing = await zite.voterProfiles.findOne({ id: input.id });
      if (!existing) fail('Voter not found.');
      // A linked account's email comes from sign-in, so keep it fixed.
      const record = existing.user?.length ? { fullName, studentId } : { fullName, studentId, email };
      await zite.voterProfiles.update({ id: input.id, record });
      return { id: input.id };
    }
    // Admin-created voters are approved; they link to an account when that email signs in and registers.
    const rec = await zite.voterProfiles.create({
      record: { fullName, email, studentId, approvalStatus: 'Approved', reviewedBy: user.email, reviewedAt: new Date().toISOString() },
    });
    return { id: rec.id };
  },
});
