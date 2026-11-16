const pool = require('../config/db');
const { HttpError } = require('../middleware/error');

/**
 * Records one vote inside a transaction.
 * - The election row is locked FOR UPDATE, so a concurrent "close election"
 *   request waits until this vote finishes (or this vote waits for the close).
 * - The voter profile is locked too, so two parallel requests from the same voter
 *   run one after the other; the second hits the UNIQUE(election_id, voter_id) key.
 */
async function castVote({ electionId, candidateId, voterId }) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [voter] = await conn.query('SELECT approval_status FROM voter_profiles WHERE id = ? FOR UPDATE', [voterId]);
    if (!voter.length || voter[0].approval_status !== 'approved') throw new HttpError(403, 'Only approved voters can vote.');

    const [el] = await conn.query('SELECT id, title, status FROM elections WHERE id = ? FOR UPDATE', [electionId]);
    if (!el.length) throw new HttpError(404, 'Election not found.');
    if (el[0].status !== 'active') throw new HttpError(409, 'Voting is only allowed while the election is active.');

    const [cand] = await conn.query('SELECT id, name FROM candidates WHERE id = ? AND election_id = ?', [candidateId, electionId]);
    if (!cand.length) throw new HttpError(400, 'That candidate does not belong to this election.');

    const [existing] = await conn.query('SELECT id FROM votes WHERE election_id = ? AND voter_id = ?', [electionId, voterId]);
    if (existing.length) throw new HttpError(409, 'You have already voted in this election.');

    await conn.query('INSERT INTO votes (election_id, voter_id, candidate_id) VALUES (?, ?, ?)', [electionId, voterId, candidateId]);
    await conn.commit();
    return { electionTitle: el[0].title, candidateName: cand[0].name };
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'You have already voted in this election.');
    throw err;
  } finally {
    conn.release();
  }
}

// Results use a LEFT JOIN so candidates with zero votes still appear.
// The winner (or tie) is decided here on the server, only for declared elections.
async function getResults(election) {
  const [rows] = await pool.query(
    `SELECT c.id, c.name, c.photo_path, COUNT(v.id) AS votes
       FROM candidates c
       LEFT JOIN votes v ON v.candidate_id = c.id
      WHERE c.election_id = ?
      GROUP BY c.id, c.name, c.photo_path
      ORDER BY votes DESC, c.name ASC`, [election.id]);
  const total = rows.reduce((s, r) => s + Number(r.votes), 0);
  const top = rows.length ? Number(rows[0].votes) : 0;
  const leaders = total > 0 ? rows.filter((r) => Number(r.votes) === top).map((r) => r.id) : [];
  return {
    election: { id: election.id, title: election.title, status: election.status, declaredAt: election.declared_at },
    label: election.status === 'declared' ? 'Final results' : 'Provisional live results',
    totalVotes: total,
    isTie: leaders.length > 1,
    winnerIds: election.status === 'declared' ? leaders : [],
    candidates: rows.map((r) => ({
      id: r.id, name: r.name, photoPath: r.photo_path, votes: Number(r.votes),
      percent: total ? Math.round((Number(r.votes) / total) * 1000) / 10 : 0,
    })),
  };
}

module.exports = { castVote, getResults };
