import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { fail, getProfile, one, requireUser } from '../server/auth';
import { syncSchedules } from '../server/schedule';

export default createEndpoint({
  description: 'Casts the signed-in approved voter’s single vote in an active election',
  inputSchema: z.object({ token: z.string(), electionId: z.string(), candidateId: z.string() }),
  outputSchema: z.object({ candidateName: z.string(), electionTitle: z.string() }),
  execute: async ({ input }) => {
    const user = await requireUser(input.token);
    await syncSchedules();
    const profile = await getProfile(user);
    if (!profile) fail('Register as a voter first.');
    if (profile.approvalStatus !== 'Approved') fail('Only approved voters can vote.');
    const election = await zite.elections.findOne({ id: input.electionId });
    if (!election) fail('Election not found.');
    if (election.status !== 'Active') fail('Voting is only allowed while the election is active.');
    const candidate = await zite.candidates.findOne({ id: input.candidateId });
    if (!candidate || one(candidate.election) !== election.id) fail('That candidate is not part of this election.');

    // voteKey = electionId:voterId acts as the unique (election, voter) key.
    const voteKey = `${election.id}:${profile.id}`;
    if (await zite.votes.findOne({ filters: { voteKey } })) fail('You have already voted in this election.');
    const vote = await zite.votes.create({
      record: { voteKey, election: election.id, voter: profile.id, candidate: candidate.id },
    });

    // Re-check after writing so concurrent requests or a just-closed election can't slip through.
    const [dupes, fresh] = await Promise.all([
      zite.votes.findAll({ filters: { voteKey }, sort: [{ field: 'createdAt', direction: 'asc' }], limit: 10 }),
      zite.elections.findOne({ id: election.id }),
    ]);
    const firstId = [...dupes.records].sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.id.localeCompare(b.id))[0]?.id;
    if (firstId !== vote.id) {
      await zite.votes.delete({ id: vote.id });
      fail('You have already voted in this election.');
    }
    if (fresh?.status !== 'Active') {
      await zite.votes.delete({ id: vote.id });
      fail('Voting closed before your vote was recorded.');
    }
    return { candidateName: candidate.name ?? '', electionTitle: election.title ?? '' };
  },
});
