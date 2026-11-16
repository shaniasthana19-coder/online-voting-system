const pool = require('../config/db');
const { HttpError } = require('../middleware/error');
const voteService = require('../services/voteService');
const { findElection } = require('./electionController');

async function vote(req, res) {
  const result = await voteService.castVote({
    electionId: req.params.id, candidateId: req.body.candidateId, voterId: req.user.voter_id,
  });
  res.status(201).json({ success: true, message: 'Your vote has been recorded.', data: result });
}

// Only tells the voter IF they voted — admins have no endpoint listing choices.
async function myVoteStatus(req, res) {
  const [rows] = await pool.query(
    'SELECT created_at FROM votes WHERE election_id = ? AND voter_id = ?', [req.params.id, req.user.voter_id]);
  res.json({ success: true, data: { hasVoted: rows.length > 0, votedAt: rows[0]?.created_at || null } });
}

async function results(req, res) {
  const e = await findElection(req.params.id);
  if (e.status === 'draft') throw new HttpError(409, 'Results are not available before the election starts.');
  res.json({ success: true, data: await voteService.getResults(e) });
}

async function dashboard(req, res) {
  const [[stats]] = await pool.query(`SELECT
      (SELECT COUNT(*) FROM voter_profiles) AS totalVoters,
      (SELECT COUNT(*) FROM voter_profiles WHERE approval_status = 'pending') AS pendingVoters,
      (SELECT COUNT(*) FROM voter_profiles WHERE approval_status = 'approved') AS approvedVoters,
      (SELECT COUNT(*) FROM elections) AS totalElections,
      (SELECT COUNT(*) FROM elections WHERE status = 'active') AS activeElections,
      (SELECT COUNT(*) FROM candidates) AS totalCandidates,
      (SELECT COUNT(*) FROM votes) AS totalVotes`);
  const [recent] = await pool.query(
    `SELECT e.id, e.title, e.status, e.created_at, COUNT(v.id) AS vote_count
       FROM elections e LEFT JOIN votes v ON v.election_id = e.id
      GROUP BY e.id ORDER BY e.created_at DESC LIMIT 5`);
  res.json({ success: true, data: { stats, recentElections: recent } });
}

// Public homepage summary: counts only, no voter data.
async function publicSummary(req, res) {
  const [rows] = await pool.query(
    "SELECT status, COUNT(*) AS n FROM elections WHERE status <> 'draft' GROUP BY status");
  const get = (s) => Number(rows.find((r) => r.status === s)?.n || 0);
  res.json({ success: true, data: { active: get('active'), closed: get('closed'), declared: get('declared') } });
}

module.exports = { vote, myVoteStatus, results, dashboard, publicSummary };
