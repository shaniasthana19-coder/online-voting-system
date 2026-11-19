import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, one, requireAdmin, requireUser } from '../server/auth';

export default createEndpoint({
  description: 'Admin: add or edit a candidate in a draft election',
  inputSchema: z.object({ token: z.string(),
    id: z.string().optional(), electionId: z.string(), name: z.string(),
    studentId: z.string(), manifesto: z.string(), photoUrl: z.string().optional(),
  }),
  outputSchema: z.object({ id: z.string() }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await requireAdmin(user);
    const name = input.name.trim();
    const studentId = input.studentId.trim().toUpperCase();
    const manifesto = input.manifesto.trim();
    if (name.length < 2 || name.length > 100) fail('Name must be 2–100 characters.');
    if (!/^[A-Z0-9-]{3,20}$/.test(studentId)) fail('Roll number must be 3–20 letters, numbers or dashes.');
    if (manifesto.length > 500) fail('Manifesto must be 500 characters or fewer.');
    const e = await zite.elections.findOne({ id: input.electionId });
    if (!e) fail('Election not found.');
    if (e.status !== 'Draft') fail('Candidates can only be changed before the election starts.');
    const record = { name, studentId, manifesto, photoUrl: input.photoUrl || undefined, election: e.id };
    if (input.id) {
      const c = await zite.candidates.findOne({ id: input.id });
      if (!c || one(c.election) !== e.id) fail('Candidate not found.');
      await zite.candidates.update({ id: input.id, record });
      return { id: input.id };
    }
    const rec = await zite.candidates.create({ record });
    return { id: rec.id };
  },
});
