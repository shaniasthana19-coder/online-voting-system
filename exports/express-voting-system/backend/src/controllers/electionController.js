const pool = require('../config/db');
const { HttpError } = require('../middleware/error');

async function findElection(id) {
  const [rows] = await pool.query('SELECT * FROM elections WHERE id = ?', [id]);
  if (!rows.length) throw new HttpError(404, 'Election not found.');
  return rows[0];
}

// Voters never see drafts. Voters also get "has_voted" per election.
async function list(req, res) {
  const isAdmin = req.user.role === 'admin';
  const [rows] = await pool.query(
    `SELECT e.id, e.title, e.description, e.status, e.start_date, e.end_date, e.started_at, e.closed_at, e.declared_at, e.created_at,
            u.full_name AS created_by_name,
            (SELECT COUNT(*) FROM candidates c WHERE c.election_id = e.id) AS candidate_count,
            (SELECT COUNT(*) FROM votes v WHERE v.election_id = e.id) AS vote_count,
            EXISTS (SELECT 1 FROM votes v WHERE v.election_id = e.id AND v.voter_id = ?) AS has_voted
       FROM elections e JOIN users u ON u.id = e.created_by
      ${isAdmin ? '' : "WHERE e.status <> 'draft'"}
      ORDER BY e.created_at DESC`, [req.user.voter_id || 0]);
  res.json({ success: true, data: rows });
}

async function getOne(req, res) {
  const e = await findElection(req.params.id);
  if (e.status === 'draft' && req.user.role !== 'admin') throw new HttpError(404, 'Election not found.');
  res.json({ success: true, data: e });
}

async function create(req, res) {
  const { title, description, start_date, end_date } = req.body;
  const [r] = await pool.query('INSERT INTO elections (title, description, start_date, end_date, created_by) VALUES (?, ?, ?, ?, ?)',
    [title, description || null, start_date || null, end_date || null, req.user.id]);
  res.status(201).json({ success: true, message: 'Election created.', data: { id: r.insertId } });
}

async function update(req, res) {
  const e = await findElection(req.params.id);
  if (e.status === 'declared') throw new HttpError(409, 'A declared election cannot be changed.');
  const { title, description, start_date, end_date } = req.body;
  await pool.query('UPDATE elections SET title = COALESCE(?, title), description = COALESCE(?, description), start_date = ?, end_date = ? WHERE id = ?',
    [title ?? null, description ?? null, start_date || null, end_date || null, e.id]);
  res.json({ success: true, message: 'Election updated.' });
}

async function remove(req, res) {
  const e = await findElection(req.params.id);
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM votes WHERE election_id = ?', [e.id]);
  if (n > 0) throw new HttpError(409, 'This election has recorded votes, so it cannot be deleted.');
  if (e.status !== 'draft') throw new HttpError(409, 'Only draft elections can be deleted.');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM candidates WHERE election_id = ?', [e.id]);
    await conn.query('DELETE FROM elections WHERE id = ?', [e.id]);
    await conn.commit();
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
  res.json({ success: true, message: 'Election deleted.' });
}

// Allowed transitions: draft -> active (start), active -> closed (stop).
// The row is locked FOR UPDATE so a vote in progress finishes first (see voteService).
async function setStatus(req, res) {
  const target = req.body.status;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT status FROM elections WHERE id = ? FOR UPDATE', [req.params.id]);
    if (!rows.length) throw new HttpError(404, 'Election not found.');
    const current = rows[0].status;
    if (target === 'active') {
      if (current !== 'draft') throw new HttpError(409, 'Only draft elections can be started.');
      const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM candidates WHERE election_id = ?', [req.params.id]);
      if (n < 2) throw new HttpError(409, 'Add at least 2 candidates before starting.');
      await conn.query("UPDATE elections SET status = 'active', started_at = NOW() WHERE id = ?", [req.params.id]);
    } else {
      if (current !== 'active') throw new HttpError(409, 'Only active elections can be closed.');
      await conn.query("UPDATE elections SET status = 'closed', closed_at = NOW() WHERE id = ?", [req.params.id]);
    }
    await conn.commit();
    res.json({ success: true, message: `Election is now ${target}.` });
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
}

async function declare(req, res) {
  const [r] = await pool.query(
    "UPDATE elections SET status = 'declared', declared_at = NOW() WHERE id = ? AND status = 'closed'", [req.params.id]);
  if (!r.affectedRows) {
    const e = await findElection(req.params.id);
    throw new HttpError(409, e.status === 'declared' ? 'Results are already declared.' : 'Close voting before declaring results.');
  }
  res.json({ success: true, message: 'Final results declared.' });
}

module.exports = { list, getOne, create, update, remove, setStatus, declare, findElection };
