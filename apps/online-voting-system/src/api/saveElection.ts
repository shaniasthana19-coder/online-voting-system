import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, requireAdmin, requireUser } from '../server/auth';

export default createEndpoint({
  description: 'Admin: create an election or edit its title and description',
  inputSchema: z.object({ token: z.string(), id: z.string().optional(), title: z.string(), description: z.string(),
    startsAt: z.string().nullable().optional(), endsAt: z.string().nullable().optional() }),
  outputSchema: z.object({ id: z.string() }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await requireAdmin(user);
    const title = input.title.trim();
    const description = input.description.trim();
    if (title.length < 3 || title.length > 150) fail('Title must be 3–150 characters.');
    if (description.length > 1000) fail('Description must be 1000 characters or fewer.');
    const startsAt = input.startsAt || null;
    const endsAt = input.endsAt || null;
    if (startsAt && isNaN(Date.parse(startsAt))) fail('Invalid start time.');
    if (endsAt && isNaN(Date.parse(endsAt))) fail('Invalid end time.');
    if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) fail('Voting must end after it starts.');
    const times = { votingStartsAt: startsAt, votingEndsAt: endsAt };
    if (input.id) {
      const e = await zite.elections.findOne({ id: input.id });
      if (!e) fail('Election not found.');
      if (e.status === 'Declared') fail('A declared election cannot be changed.');
      await zite.elections.update({ id: input.id, record: { title, description, ...times } });
      return { id: input.id };
    }
    const rec = await zite.elections.create({ record: { title, description, status: 'Draft', ...times } });
    return { id: rec.id };
  },
});
