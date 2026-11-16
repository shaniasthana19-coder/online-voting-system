// Creates (or resets the password of) an admin account.
// Usage: npm run create-admin -- "Admin Name" admin@college.edu
// The password is typed at a hidden prompt so it never appears in shell history.
require('dotenv').config();
const bcrypt = require('bcrypt');
const readline = require('readline');
const pool = require('../src/config/db');

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl._writeToOutput = (s) => { if (s.includes(question)) rl.output.write(s); };
    rl.question(question, (answer) => { rl.close(); process.stdout.write('\n'); resolve(answer); });
  });
}

(async () => {
  const [name, email] = process.argv.slice(2);
  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Usage: npm run create-admin -- "Full Name" email@example.com');
    process.exit(1);
  }
  const password = process.env.ADMIN_PASSWORD || (await askHidden('Admin password (min 8 chars): '));
  if (password.length < 8) { console.error('Password must be at least 8 characters.'); process.exit(1); }
  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO users (role_id, full_name, email, password_hash) VALUES (1, ?, ?, ?)
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), full_name = VALUES(full_name)`,
    [name, email.toLowerCase(), hash]);
  const [[u]] = await pool.query('SELECT role_id FROM users WHERE email = ?', [email.toLowerCase()]);
  if (u.role_id !== 1) console.warn('Warning: that email belongs to a voter account; its role was NOT changed.');
  else console.log(`Admin ready: ${email}`);
  await pool.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
