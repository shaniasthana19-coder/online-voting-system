import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { checkPassword, createSession, fail, hashPassword } from '../server/auth';

export default createEndpoint({
  description: 'Creates a voter account (pending approval) with a password and logs them in',
  inputSchema: z.object({
    fullName: z.string(), email: z.string(), password: z.string(), studentId: z.string(),
    department: z.string(), section: z.string(), semester: z.string(),
  }),
  outputSchema: z.object({ token: z.string() }),
  execute: async ({ input }) => {
    const fullName = input.fullName.trim();
    const email = input.email.trim().toLowerCase();
    const studentId = input.studentId.trim().toUpperCase();
    const department = input.department.trim();
    const section = input.section.trim().toUpperCase();
    const semester = input.semester.trim();
    if (fullName.length < 2 || fullName.length > 100) fail('Full name must be 2–100 characters.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) fail('Enter a valid email address.');
    checkPassword(input.password);
    if (!/^[A-Z0-9-]{3,20}$/.test(studentId)) fail('Roll number must be 3–20 letters, numbers or dashes.');
    if (department.length < 2 || department.length > 60) fail('Enter your department.');
    if (!/^[A-Z0-9]{1,5}$/.test(section)) fail('Section must be 1–5 letters or numbers.');
    if (!/^[1-8]$/.test(semester)) fail('Semester must be between 1 and 8.');
    if (await zite.admins.findOne({ filters: { email } })) fail('This email belongs to an admin account.');

    const passwordHash = await hashPassword(input.password);
    const record = { fullName, studentId, department, section, semester, passwordHash };
    const sameId = await zite.voterProfiles.findOne({ filters: { studentId } });
    const existing = await zite.voterProfiles.findOne({ filters: { email } });
    // An admin may have pre-created this voter without a password: let them claim it.
    if (existing && !existing.passwordHash) {
      if (sameId && sameId.id !== existing.id) fail('That roll number is already registered.');
      await zite.voterProfiles.update({ id: existing.id, record });
      return { token: await createSession('Voter', existing.id) };
    }
    if (existing) fail('That email is already registered. Please log in.');
    if (sameId) fail('That roll number is already registered.');
    const rec = await zite.voterProfiles.create({ record: { ...record, email, approvalStatus: 'Pending' } });
    return { token: await createSession('Voter', rec.id) };
  },
});
