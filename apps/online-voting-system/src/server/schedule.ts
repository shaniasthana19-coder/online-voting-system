import { zite } from 'zitejs/db';

// Applies scheduled times: opens Draft elections whose start time has passed
// (if they have 2+ candidates) and closes Active elections whose end time has passed.
export async function syncSchedules() {
  const now = new Date().toISOString();
  const { rows } = await zite.sql({
    query: `SELECT e.id, e."status", e."votingEndsAt",
        (SELECT COUNT(*) FROM "CandidatesElections" ce WHERE ce."electionsId" = e.id) AS "candidates"
      FROM "Elections" e
      WHERE (e."status" = 'Draft' AND e."votingStartsAt" IS NOT NULL AND e."votingStartsAt" <= $1)
         OR (e."status" = 'Active' AND e."votingEndsAt" IS NOT NULL AND e."votingEndsAt" <= $1)`,
    params: [now],
  });
  for (const r of rows) {
    const id = String(r.id);
    const endsPassed = r.votingEndsAt && new Date(String(r.votingEndsAt)).toISOString() <= now;
    if (r.status === 'Draft') {
      if (Number(r.candidates) < 2) continue;
      await zite.elections.update({
        id,
        record: endsPassed ? { status: 'Closed', startedAt: now, closedAt: now } : { status: 'Active', startedAt: now },
      });
    } else {
      await zite.elections.update({ id, record: { status: 'Closed', closedAt: now } });
    }
  }
}
