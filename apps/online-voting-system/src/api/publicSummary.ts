import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';

export default createEndpoint({
  description: 'Public election status counts for the homepage',
  inputSchema: z.object({}),
  outputSchema: z.object({ active: z.number(), closed: z.number(), declared: z.number(), activeTitles: z.array(z.string()) }),
  execute: async () => {
    const { rows } = await zite.sql({
      query: `SELECT "status", "title" FROM "Elections" WHERE "status" IN ('Active','Closed','Declared') ORDER BY created_at DESC`,
    });
    const count = (s: string) => rows.filter((r) => r.status === s).length;
    return {
      active: count('Active'),
      closed: count('Closed'),
      declared: count('Declared'),
      activeTitles: rows.filter((r) => r.status === 'Active').map((r) => String(r.title ?? '')).slice(0, 5),
    };
  },
});
