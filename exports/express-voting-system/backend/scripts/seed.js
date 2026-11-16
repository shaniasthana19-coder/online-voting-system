// Sample data for testing. Run AFTER schema.sql and create-admin.
// Usage: npm run seed   (all sample voters use the password "Password123")
require('dotenv').config();
const bcrypt = require('bcrypt');
const pool = require('../src/config/db');

const voters = [
  ['Aarav Sharma', 'aarav@college.edu', 'CS2024-001', 'approved'],
  ['Diya Patel', 'diya@college.edu', 'CS2024-002', 'approved'],
  ['Rohan Gupta', 'rohan@college.edu', 'CS2024-003', 'approved'],
  ['Meera Nair', 'meera@college.edu', 'CS2024-004', 'pending'],
  ['Kabir Singh', 'kabir@college.edu', 'CS2024-005', 'rejected'],
];

(async () => {
  const [[admin]] = await pool.query('SELECT id FROM users WHERE role_id = 1 ORDER BY id LIMIT 1');
  if (!admin) throw new Error('Create an admin first: npm run create-admin -- "Name" email');
  const hash = await bcrypt.hash('Password123', 10);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const [name, email, sid, status] of voters) {
      const [u] = await conn.query('INSERT IGNORE INTO users (role_id, full_name, email, password_hash) VALUES (2, ?, ?, ?)', [name, email, hash]);
      if (!u.insertId) continue; // already seeded
      await conn.query(
        `INSERT INTO voter_profiles (user_id, student_id, approval_status, reviewed_by, reviewed_at)
         VALUES (?, ?, ?, ?, ?)`,
        [u.insertId, sid, status, status === 'pending' ? null : admin.id, status === 'pending' ? null : new Date()]);
    }
    const [e1] = await conn.query("INSERT INTO elections (title, description, status, created_by, started_at) VALUES (?, ?, 'active', ?, NOW())",
      ['CSE Year 2 – Class Representative', 'Choose the class representative for 2024–25.', admin.id]);
    const [e2] = await conn.query("INSERT INTO elections (title, description, status, created_by) VALUES (?, ?, 'draft', ?)",
      ['ECE Year 1 – Class Representative', 'Draft election – add candidates, then start it.', admin.id]);
    const cands = [
      [e1.insertId, 'Ananya Iyer', 'CS2024-101', 'Weekly feedback sessions with faculty and a shared notes drive.'],
      [e1.insertId, 'Vikram Rao', 'CS2024-102', 'More lab hours before exams and a peer tutoring program.'],
      [e1.insertId, 'Sana Khan', 'CS2024-103', 'Transparent class budget and monthly town halls.'],
      [e2.insertId, 'Ishaan Mehta', 'EC2025-201', 'Better communication between students and the department.'],
    ];
    for (const c of cands) await conn.query('INSERT INTO candidates (election_id, name, student_id, manifesto) VALUES (?, ?, ?, ?)', c);
    await conn.commit();
    console.log('Seed complete. Voter password: Password123');
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); await pool.end(); }
})().catch((e) => { console.error(e.message); process.exit(1); });
