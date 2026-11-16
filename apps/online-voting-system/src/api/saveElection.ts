import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, requireAdmin } from '../server/auth';

export default createEndpoint({
  description: 'Admin: create an election or edit its title and description',
  authenticated: true,
  inputSchema: z.object({ id: z.string().optional(), title: z.string(), description: z.string() }),
  outputSchema: z.object({ id: z.string() }),
  execute: async ({ input, context }) => {
    await requireAdmin(context.user);
    const title = input.title.trim();
    const description = input.description.trim();
    if (title.length < 3 || title.length > 150) fail('Title must be 3–150 characters.');
    if (description.length > 1000) fail('Description must be 1000 characters or fewer.');
    if (input.id) {
      const e = await zite.elections.findOne({ id: input.id });
      if (!e) fail('Election not found.');
      if (e.status === 'Declared') fail('A declared election cannot be changed.');
      await zite.elections.update({ id: input.id, record: { title, description } });
      return { id: input.id };
    }
    const rec = await zite.elections.create({ record: { title, description, status: 'Draft' } });
    return { id: rec.id };
  },
});
