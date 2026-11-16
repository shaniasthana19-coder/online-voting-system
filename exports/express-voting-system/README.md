# Online Voting System — Class Representative Election

A small full-stack college project: **vanilla HTML/CSS/JS** frontend, **Node.js + Express** REST API and **MySQL** database.

> This design stores which voter cast which vote (needed to enforce one vote per voter). It is **not** an anonymous ballot system and is not meant for public or government elections.

## Implementation plan
1. MySQL schema with 6 related tables, a UNIQUE `(election_id, voter_id)` key, and a composite FK so a vote's candidate must belong to the vote's election.
2. Express API: JWT auth, role checks (`admin`/`voter`), approval checks, validation with express-validator, and multer photo uploads.
3. Voting runs in a transaction that locks the election and voter rows (`SELECT … FOR UPDATE`), so duplicate or after-close votes can't slip through.
4. Static frontend pages served by Express that use `fetch()` through one shared `api()` helper.
5. Live results poll every 7 seconds while the election is active.

## Folder structure
```
express-voting-system/
  frontend/
    index.html  login.html  register.html
    voter/   dashboard, elections, candidates, vote, confirmation, results
    admin/   dashboard, voters, elections, candidates, results (vote counts), declare
    css/style.css
    js/common.js (api, auth, layout)  js/voter.js  js/results.js
  backend/
    src/
      server.js
      config/db.js
      routes/index.js
      controllers/ auth, voter, election, candidate, vote
      middleware/  auth, error, validate, upload
      services/voteService.js   (vote transaction + results query)
    scripts/createAdmin.js  scripts/seed.js
    uploads/
    schema.sql  .env.example  package.json
  README.md  .gitignore
```

## Setup
Requirements: Node.js 18+ and MySQL 8+.

```bash
cd backend
npm install
cp .env.example .env            # then edit DB_PASSWORD and JWT_SECRET
mysql -u root -p < schema.sql   # creates the voting_system database
```

### Create the first admin (securely)
Admins can never self-register. Create one from the command line. The password is typed at a hidden prompt, so it doesn't end up in your shell history:
```bash
npm run create-admin -- "Class Admin" admin@college.edu
```

### Seed sample data (optional)
```bash
npm run seed
```
This adds 5 voters (3 approved, 1 pending, 1 rejected; password `Password123`), 1 active election with 3 candidates, and 1 draft election.

### Run
```bash
npm start        # or: npm run dev
```
Open http://localhost:3000. Express serves both the API (`/api`) and the frontend.

## API
All responses use `{ success, message?, data?, errors? }`.

| Method | Route | Role | Purpose |
|---|---|---|---|
| POST | /api/auth/register | Public | Register a voter (pending) |
| POST | /api/auth/login | Public | Log in, returns JWT |
| GET | /api/auth/me | Any logged-in | Restore session |
| GET | /api/public/summary | Public | Election counts for homepage |
| GET | /api/admin/dashboard | Admin | Totals + recent elections |
| GET | /api/voters | Admin | Search/filter/paginate voters |
| POST | /api/voters | Admin | Create an approved voter |
| GET | /api/voters/:id | Admin | View voter |
| PATCH | /api/voters/:id | Admin | Update name/email/student ID |
| PATCH | /api/voters/:id/approval | Admin | Approve / reject |
| DELETE | /api/voters/:id | Admin | Delete (only if no votes) |
| GET | /api/elections | Logged-in | List (voters don't see drafts) |
| GET | /api/elections/:id | Logged-in | View election |
| POST | /api/elections | Admin | Create (draft) |
| PATCH | /api/elections/:id | Admin | Edit title/description (not declared) |
| DELETE | /api/elections/:id | Admin | Delete draft with no votes |
| PATCH | /api/elections/:id/status | Admin | `active` (start) or `closed` (stop) |
| POST | /api/elections/:id/declare | Admin | Declare final results (closed only) |
| GET | /api/elections/:id/candidates | Logged-in | List candidates |
| GET | /api/candidates/:id | Logged-in | View candidate |
| POST | /api/elections/:id/candidates | Admin | Add candidate (multipart, `photo`) |
| PATCH | /api/candidates/:id | Admin | Edit candidate (draft only) |
| DELETE | /api/candidates/:id | Admin | Delete candidate (draft, no votes) |
| POST | /api/elections/:id/votes | Approved voter | Cast vote |
| GET | /api/elections/:id/my-vote-status | Voter | Has the caller voted? |
| GET | /api/elections/:id/results | Logged-in | Counts, %, tie, winner if declared |

There is deliberately **no** endpoint that lists individual voters' choices.

Status codes: 200 read/update · 201 created · 400 invalid input · 401 not logged in · 403 wrong role or not approved · 404 not found · 409 duplicate or invalid state · 500 unexpected error.

## Example requests
```bash
# Register
curl -X POST localhost:3000/api/auth/register -H "Content-Type: application/json" \
  -d '{"fullName":"Neha Joshi","email":"neha@college.edu","studentId":"CS2024-010","password":"Secret123","confirmPassword":"Secret123"}'

# Login (copy data.token)
curl -X POST localhost:3000/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"admin@college.edu","password":"<your admin password>"}'

# Approve voter 6 (admin token)
curl -X PATCH localhost:3000/api/voters/6/approval -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" -d '{"status":"approved"}'

# Vote in election 1 for candidate 2 (voter token)
curl -X POST localhost:3000/api/elections/1/votes -H "Authorization: Bearer $VOTER_TOKEN" \
  -H "Content-Type: application/json" -d '{"candidateId":2}'
```

## Manual testing checklist
- [ ] **Register a voter** on /register.html. Mismatched passwords and a bad email show inline errors, and a duplicate email or student ID returns 409.
- [ ] **Login and logout** work for a voter and for an admin. After logout, protected pages redirect to login.
- [ ] **A pending voter is blocked**: the dashboard shows "pending", there's no Vote button, and the POST vote request returns 403.
- [ ] **Admin approval**: approve the voter in Manage Voters. After logging in again, the voter shows "approved".
- [ ] **Create an election and upload candidate photos**: a PNG/JPG under 2 MB uploads. A PDF, or a file over 2 MB, shows a clear error.
- [ ] **Start an election**: it fails with fewer than 2 candidates. After starting, editing candidates returns 409.
- [ ] **Cast a vote**: select → review → confirm → confirmation page.
- [ ] **A second vote is prevented**: voting again returns 409. Concurrent submissions are also blocked: fire 5 requests at once (`for i in 1 2 3 4 5; do curl … & done`), and exactly one gets 201 while the rest get 409.
- [ ] **A candidate from another election is rejected**: POSTing a candidateId from a different election returns 400.
- [ ] **Votes are blocked after closure**: stop the election, and voting returns 409.
- [ ] **Search, filtering and pagination**: in Manage Voters, search by name, ID or email, filter by status, and page with Previous/Next. An invalid `?limit=999` returns 400.
- [ ] **Live results with zero votes**: every candidate shows 0 votes and 0%, with the message "No votes have been cast yet."
- [ ] **Tied results**: with equal top votes, "Currently tied for first" / "Final result is a tie" appears and no single winner is shown.
- [ ] **Declaring final results**: this only works on a closed election. The page then shows "Final results" with the winner, and the election can't be edited or reopened.
- [ ] **Unauthorized access to admin APIs is blocked**: `GET /api/voters` without a token returns 401, and with a voter token returns 403.
- [ ] **Delete safety**: deleting a voter who voted, a candidate with votes, or an election with votes returns 409 with a helpful message.
