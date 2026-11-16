import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, getProfile, isAdmin } from '../server/auth';

export default createEndpoint({
  description: 'Registers the signed-in person as a voter (pending approval)',
  authenticated: true,
  inputSchema: z.object({ fullName: z.string(), studentId: z.string() }),
  outputSchema: z.object({ id: z.string() }),
  execute: async ({ input, context }) => {
    const fullName = input.fullName.trim();
    const studentId = input.studentId.trim().toUpperCase();
    if (fullName.length < 2 || fullName.length > 100) fail('Full name must be 2–100 characters.');
    if (!/^[A-Z0-9-]{3,20}$/.test(studentId)) fail('Student ID must be 3–20 letters, numbers or dashes.');
    if (await isAdmin(context.user)) fail('Admins cannot register as voters.');
    if (await getProfile(context.user)) fail('You are already registered.');

    const email = context.user.email.toLowerCase();
    const sameId = await zite.voterProfiles.findOne({ filters: { studentId } });
    // An admin may have pre-created this voter: link it to the signed-in account.
    const preCreated = await zite.voterProfiles.findOne({ filters: { email } });
    if (preCreated && !preCreated.user?.length) {
      if (sameId && sameId.id !== preCreated.id) fail('That student ID is already registered.');
      await zite.voterProfiles.update({ id: preCreated.id, record: { user: context.user.id, fullName, studentId } });
      return { id: preCreated.id };
    }
    if (preCreated) fail('That email is already registered.');
    if (sameId) fail('That student ID is already registered.');
    const rec = await zite.voterProfiles.create({
      record: { fullName, studentId, email, approvalStatus: 'Pending', user: context.user.id },
    });
    return { id: rec.id };
  },
});
