const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const { HttpError } = require('../middleware/error');
const { UPLOAD_DIR } = require('../middleware/upload');
const { findElection } = require('./electionController');

const deleteFile = (p) => { if (p) fs.unlink(path.join(UPLOAD_DIR, path.basename(p)), () => {}); };
const photoUrl = (file) => (file ? `/uploads/${file.filename}` : null);

async function listForElection(req, res) {
  const e = await findElection(req.params.id);
  if (e.status === 'draft' && req.user.role !== 'admin') throw new HttpError(404, 'Election not found.');
  const [rows] = await pool.query(
    'SELECT id, election_id, name, student_id, manifesto, photo_path FROM candidates WHERE election_id = ? ORDER BY name',
    [e.id]);
  res.json({ success: true, data: rows });
}

async function getOne(req, res) {
  const [rows] = await pool.query(
    `SELECT c.*, e.title AS election_title, e.status AS election_status
       FROM candidates c JOIN elections e ON e.id = c.election_id WHERE c.id = ?`, [req.params.id]);
  if (!rows.length || (rows[0].election_status === 'draft' && req.user.role !== 'admin')) throw new HttpError(404, 'Candidate not found.');
  res.json({ success: true, data: rows[0] });
}

async function create(req, res) {
  try {
    const e = await findElection(req.params.id);
    if (e.status !== 'draft') throw new HttpError(409, 'Candidates can only be added before the election starts.');
    const { name, studentId, manifesto } = req.body;
    const [r] = await pool.query(
      'INSERT INTO candidates (election_id, name, student_id, manifesto, photo_path) VALUES (?, ?, ?, ?, ?)',
      [e.id, name, studentId, manifesto || null, photoUrl(req.file)]);
    res.status(201).json({ success: true, message: 'Candidate added.', data: { id: r.insertId } });
  } catch (err) { deleteFile(req.file?.filename); throw err; }
}

async function update(req, res) {
  try {
    const [rows] = await pool.query(
      'SELECT c.*, e.status FROM candidates c JOIN elections e ON e.id = c.election_id WHERE c.id = ?', [req.params.id]);
    if (!rows.length) throw new HttpError(404, 'Candidate not found.');
    if (rows[0].status !== 'draft') throw new HttpError(409, 'Candidates can only be changed before the election starts.');
    const { name, studentId, manifesto } = req.body;
    const newPhoto = photoUrl(req.file);
    await pool.query(
      `UPDATE candidates SET name = COALESCE(?, name), student_id = COALESCE(?, student_id),
              manifesto = COALESCE(?, manifesto), photo_path = COALESCE(?, photo_path) WHERE id = ?`,
      [name ?? null, studentId ?? null, manifesto ?? null, newPhoto, req.params.id]);
    if (newPhoto) deleteFile(rows[0].photo_path);
    res.json({ success: true, message: 'Candidate updated.' });
  } catch (err) { deleteFile(req.file?.filename); throw err; }
}

async function remove(req, res) {
  const [rows] = await pool.query(
    `SELECT c.photo_path, e.status, (SELECT COUNT(*) FROM votes v WHERE v.candidate_id = c.id) AS votes
       FROM candidates c JOIN elections e ON e.id = c.election_id WHERE c.id = ?`, [req.params.id]);
  if (!rows.length) throw new HttpError(404, 'Candidate not found.');
  if (rows[0].votes > 0) throw new HttpError(409, 'This candidate has votes and cannot be deleted.');
  if (rows[0].status !== 'draft') throw new HttpError(409, 'Candidates can only be removed before the election starts.');
  await pool.query('DELETE FROM candidates WHERE id = ?', [req.params.id]);
  deleteFile(rows[0].photo_path);
  res.json({ success: true, message: 'Candidate deleted.' });
}

module.exports = { listForElection, getOne, create, update, remove };
