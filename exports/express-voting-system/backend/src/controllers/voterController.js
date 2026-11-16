const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { HttpError } = require('../middleware/error');

// Allowlisted sort columns — never put raw user input into ORDER BY.
const SORTS = { name: 'u.full_name ASC', student_id: 'vp.student_id ASC', newest: 'u.created_at DESC' };

const VOTER_SELECT = `SELECT vp.id, u.id AS user_id, u.full_name, u.email, vp.student_id, vp.approval_status,
    vp.reviewed_at, rv.full_name AS reviewed_by_name, u.created_at,
    EXISTS (SELECT 1 FROM votes v WHERE v.voter_id = vp.id) AS has_voted
  FROM voter_profiles vp
  JOIN users u ON u.id = vp.user_id
  LEFT JOIN users rv ON rv.id = vp.reviewed_by`;

async function list(req, res) {
  const page = req.query.page || 1;
  const limit = req.query.limit || 10;
  const where = [];
  const params = [];
  if (req.query.search) {
    const s = `%${req.query.search}%`;
    where.push('(u.full_name LIKE ? OR u.email LIKE ? OR vp.student_id LIKE ?)');
    params.push(s, s, s);
  }
  if (req.query.status) { where.push('vp.approval_status = ?'); params.push(req.query.status); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const order = SORTS[req.query.sort] || SORTS.newest;

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM voter_profiles vp JOIN users u ON u.id = vp.user_id ${whereSql}`, params);
  const [rows] = await pool.query(`${VOTER_SELECT} ${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]);
  res.json({ success: true, data: rows, pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } });
}

async function getOne(req, res) {
  const [rows] = await pool.query(`${VOTER_SELECT} WHERE vp.id = ?`, [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'Voter not found.');
  res.json({ success: true, data: rows[0] });
}

// Admin-created voters are approved immediately.
async function create(req, res) {
  const { fullName, email, studentId, password } = req.body;
  const hash = await bcrypt.hash(password, 10);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [u] = await conn.query('INSERT INTO users (role_id, full_name, email, password_hash) VALUES (2, ?, ?, ?)', [fullName, email, hash]);
    const [vp] = await conn.query(
      `INSERT INTO voter_profiles (user_id, student_id, approval_status, reviewed_by, reviewed_at)
       VALUES (?, ?, 'approved', ?, NOW())`, [u.insertId, studentId, req.user.id]);
    await conn.commit();
    res.status(201).json({ success: true, message: 'Voter created.', data: { id: vp.insertId } });
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
}

async function update(req, res) {
  const [rows] = await pool.query('SELECT user_id FROM voter_profiles WHERE id = ?', [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'Voter not found.');
  const { fullName, email, studentId } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (fullName !== undefined || email !== undefined) {
      await conn.query('UPDATE users SET full_name = COALESCE(?, full_name), email = COALESCE(?, email) WHERE id = ?',
        [fullName ?? null, email ?? null, rows[0].user_id]);
    }
    if (studentId !== undefined) await conn.query('UPDATE voter_profiles SET student_id = ? WHERE id = ?', [studentId, req.params.id]);
    await conn.commit();
    res.json({ success: true, message: 'Voter updated.' });
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
}

async function setApproval(req, res) {
  const [r] = await pool.query(
    'UPDATE voter_profiles SET approval_status = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?',
    [req.body.status, req.user.id, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Voter not found.');
  res.json({ success: true, message: `Voter ${req.body.status}.` });
}

async function remove(req, res) {
  const [rows] = await pool.query(
    'SELECT vp.user_id, (SELECT COUNT(*) FROM votes WHERE voter_id = vp.id) AS votes FROM voter_profiles vp WHERE vp.id = ?',
    [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'Voter not found.');
  if (rows[0].votes > 0) throw new HttpError(409, 'This voter has recorded votes and cannot be deleted. Reject them instead.');
  await pool.query('DELETE FROM users WHERE id = ?', [rows[0].user_id]); // profile is removed by ON DELETE CASCADE
  res.json({ success: true, message: 'Voter deleted.' });
}

module.exports = { list, getOne, create, update, setApproval, remove };
