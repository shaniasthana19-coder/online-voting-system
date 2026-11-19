const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { HttpError } = require('../middleware/error');

const ROLE_VOTER = 2;

// Shape returned to the browser — never includes password_hash.
const publicUser = (u) => ({
  id: u.id, fullName: u.full_name, email: u.email, role: u.role,
  voterId: u.voter_id || null, studentId: u.student_id || null, approvalStatus: u.approval_status || null,
});

const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '2h' });

// Public registration always creates a *voter* with status "pending".
async function register(req, res) {
  const { fullName, email, studentId, password } = req.body;
  const hash = await bcrypt.hash(password, 10);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [dupe] = await conn.query(
      `SELECT (SELECT COUNT(*) FROM users WHERE email = ?) AS emails,
              (SELECT COUNT(*) FROM voter_profiles WHERE student_id = ?) AS ids`, [email, studentId]);
    if (dupe[0].emails) throw new HttpError(409, 'That email is already registered.');
    if (dupe[0].ids) throw new HttpError(409, 'That roll number is already registered.');
    const [u] = await conn.query('INSERT INTO users (role_id, full_name, email, password_hash) VALUES (?, ?, ?, ?)',
      [ROLE_VOTER, fullName, email, hash]);
    await conn.query('INSERT INTO voter_profiles (user_id, student_id) VALUES (?, ?)', [u.insertId, studentId]);
    await conn.commit();
    res.status(201).json({ success: true, message: 'Registration successful. Wait for admin approval.', data: { id: u.insertId } });
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
}

async function login(req, res) {
  const { email, password } = req.body;
  const [rows] = await pool.query(
    `SELECT u.*, r.name AS role, vp.id AS voter_id, vp.student_id, vp.approval_status
       FROM users u JOIN roles r ON r.id = u.role_id
       LEFT JOIN voter_profiles vp ON vp.user_id = u.id
      WHERE u.email = ?`, [email]);
  const user = rows[0];
  // Same message for unknown email and wrong password.
  if (!user || !(await bcrypt.compare(password, user.password_hash))) throw new HttpError(401, 'Invalid email or password.');
  res.json({ success: true, data: { token: signToken(user), user: publicUser(user) } });
}

const me = (req, res) => res.json({ success: true, data: publicUser(req.user) });

module.exports = { register, login, me, publicUser };
