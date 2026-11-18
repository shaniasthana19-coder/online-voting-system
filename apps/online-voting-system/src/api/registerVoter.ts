import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, getProfile, isAdmin } from '../server/auth';

export default createEndpoint({
  description: 'Registers the signed-in person as a voter (pending approval)',
  authenticated: true,
  inputSchema: z.object({ fullName: z.string(), studentId: z.string(), department: z.string(), section: z.string(), semester: z.string() }),
  outputSchema: z.object({ id: z.string() }),
  execute: async ({ input, context }) => {
    const fullName = input.fullName.trim();
    const studentId = input.studentId.trim().toUpperCase();
    if (fullName.length < 2 || fullName.length > 100) fail('Full name must be 2–100 characters.');
    if (!/^[A-Z0-9-]{3,20}$/.test(studentId)) fail('Roll no must be 3–20 letters, numbers or dashes.');
    const department = input.department.trim();
    const section = input.section.trim().toUpperCase();
    const semester = input.semester.trim();
    if (department.length < 2 || department.length > 60) fail('Enter your department.');
    if (!/^[A-Z0-9]{1,5}$/.test(section)) fail('Section must be 1–5 letters or numbers.');
    if (!/^[1-8]$/.test(semester)) fail('Semester must be between 1 and 8.');
    const extra = { department, section, semester };
    if (await isAdmin(context.user)) fail('Admins cannot register as voters.');
    if (await getProfile(context.user)) fail('You are already registered.');

    const email = context.user.email.toLowerCase();
    const sameId = await zite.voterProfiles.findOne({ filters: { studentId } });
    // An admin may have pre-created this voter: link it to the signed-in account.
    const preCreated = await zite.voterProfiles.findOne({ filters: { email } });
    if (preCreated && !preCreated.user?.length) {
      if (sameId && sameId.id !== preCreated.id) fail('That roll no is already registered.');
      await zite.voterProfiles.update({ id: preCreated.id, record: { user: context.user.id, fullName, studentId, ...extra } });
      return { id: preCreated.id };
    }
    if (preCreated) fail('That email is already registered.');
    if (sameId) fail('That roll no is already registered.');
    const rec = await zite.voterProfiles.create({
      record: { fullName, studentId, ...extra, email, approvalStatus: 'Pending', user: context.user.id },
    });
    return { id: rec.id };
  },
});
