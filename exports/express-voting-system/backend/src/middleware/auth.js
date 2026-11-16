const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { HttpError } = require('./error');

// Verifies the Bearer token and loads the current user from the DB
// (never trust role/approval values sent by the browser).
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new HttpError(401, 'Authentication required.');
    let payload;
    try { payload = jwt.verify(token, process.env.JWT_SECRET); }
    catch { throw new HttpError(401, 'Invalid or expired token. Please log in again.'); }

    const [rows] = await pool.query(
      `SELECT u.id, u.full_name, u.email, r.name AS role,
              vp.id AS voter_id, vp.student_id, vp.approval_status
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN voter_profiles vp ON vp.user_id = u.id
        WHERE u.id = ?`,
      [payload.sub]
    );
    if (!rows.length) throw new HttpError(401, 'Account no longer exists.');
    req.user = rows[0];
    next();
  } catch (err) { next(err); }
}

const requireRole = (role) => (req, res, next) =>
  req.user.role === role ? next() : next(new HttpError(403, 'You do not have permission to do this.'));

const requireApprovedVoter = (req, res, next) => {
  if (req.user.role !== 'voter') return next(new HttpError(403, 'Only voters can vote.'));
  if (req.user.approval_status !== 'approved') return next(new HttpError(403, 'Your voter account is not approved.'));
  next();
};

module.exports = { authenticate, requireRole, requireApprovedVoter };
