const router = require('express').Router();
const { body, query } = require('express-validator');
const { authenticate, requireRole, requireApprovedVoter } = require('../middleware/auth');
const { validate, idParam, pagination } = require('../middleware/validate');
const { asyncHandler: h } = require('../middleware/error');
const { upload, verifyImage } = require('../middleware/upload');
const auth = require('../controllers/authController');
const voters = require('../controllers/voterController');
const elections = require('../controllers/electionController');
const candidates = require('../controllers/candidateController');
const votes = require('../controllers/voteController');

const admin = [authenticate, requireRole('admin')];
const STUDENT_ID = /^[A-Za-z0-9-]{3,20}$/;

// Reusable field rules (opt = optional for PATCH)
const fullName = (opt) => (opt ? body('fullName').optional() : body('fullName')).trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2–100 characters.');
const email = (opt) => (opt ? body('email').optional() : body('email')).trim().isEmail().withMessage('Enter a valid email address.').normalizeEmail().isLength({ max: 150 });
const studentId = (opt, field = 'studentId') => (opt ? body(field).optional() : body(field)).trim().matches(STUDENT_ID).withMessage('Roll number must be 3–20 letters, numbers or dashes.').toUpperCase();
const password = body('password').isLength({ min: 8, max: 72 }).withMessage('Password must be 8–72 characters.');
const electionFields = (opt) => [
  (opt ? body('title').optional() : body('title')).trim().isLength({ min: 3, max: 150 }).withMessage('Title must be 3–150 characters.'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description must be at most 1000 characters.'),
  body('start_date').optional({ values: 'falsy' }).isISO8601().withMessage('Enter a valid start date.'),
  body('end_date').optional({ values: 'falsy' }).isISO8601().withMessage('Enter a valid end date.')
    .custom((end, { req }) => !req.body.start_date || new Date(end) > new Date(req.body.start_date)).withMessage('End date must be after start date.'),
];
const candidateFields = (opt) => [
  (opt ? body('name').optional() : body('name')).trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters.'),
  studentId(opt),
  body('manifesto').optional().trim().isLength({ max: 500 }).withMessage('Manifesto must be at most 500 characters.'),
];

// ---- Authentication ----
router.post('/auth/register', [fullName(), email(), studentId(), password,
  body('confirmPassword').custom((v, { req }) => v === req.body.password).withMessage('Passwords do not match.')], validate, h(auth.register));
router.post('/auth/login', [email(), body('password').notEmpty().withMessage('Password is required.')], validate, h(auth.login));
router.get('/auth/me', authenticate, auth.me);
router.get('/public/summary', h(votes.publicSummary));

// ---- Admin dashboard ----
router.get('/admin/dashboard', admin, h(votes.dashboard));

// ---- Voter management (admin only) ----
router.get('/voters', admin, [...pagination,
  query('search').optional().trim().isLength({ max: 100 }),
  query('status').optional().isIn(['pending', 'approved', 'rejected']).withMessage('Invalid status filter.'),
  query('sort').optional().isIn(['name', 'student_id', 'newest']).withMessage('Invalid sort.')], validate, h(voters.list));
router.post('/voters', admin, [fullName(), email(), studentId(), password], validate, h(voters.create));
router.get('/voters/:id', admin, idParam, validate, h(voters.getOne));
router.patch('/voters/:id', admin, [...idParam, fullName(true), email(true), studentId(true)], validate, h(voters.update));
router.patch('/voters/:id/approval', admin, [...idParam, body('status').isIn(['approved', 'rejected', 'pending']).withMessage('Status must be approved, rejected or pending.')], validate, h(voters.setApproval));
router.delete('/voters/:id', admin, idParam, validate, h(voters.remove));

// ---- Elections ----
router.get('/elections', authenticate, h(elections.list));
router.get('/elections/:id', authenticate, idParam, validate, h(elections.getOne));
router.post('/elections', admin, electionFields(), validate, h(elections.create));
router.patch('/elections/:id', admin, [...idParam, ...electionFields(true)], validate, h(elections.update));
router.delete('/elections/:id', admin, idParam, validate, h(elections.remove));
router.patch('/elections/:id/status', admin, [...idParam, body('status').isIn(['active', 'closed']).withMessage('Status must be active or closed.')], validate, h(elections.setStatus));
router.post('/elections/:id/declare', admin, idParam, validate, h(elections.declare));

// ---- Candidates (multer runs first so multipart fields are in req.body) ----
router.get('/elections/:id/candidates', authenticate, idParam, validate, h(candidates.listForElection));
router.get('/candidates/:id', authenticate, idParam, validate, h(candidates.getOne));
router.post('/elections/:id/candidates', admin, upload.single('photo'), verifyImage, [...idParam, ...candidateFields()], validate, h(candidates.create));
router.patch('/candidates/:id', admin, upload.single('photo'), verifyImage, [...idParam, ...candidateFields(true)], validate, h(candidates.update));
router.delete('/candidates/:id', admin, idParam, validate, h(candidates.remove));

// ---- Voting and results ----
router.post('/elections/:id/votes', authenticate, requireApprovedVoter, [...idParam, body('candidateId').isInt({ min: 1 }).withMessage('Choose a candidate.').toInt()], validate, h(votes.vote));
router.get('/elections/:id/my-vote-status', authenticate, requireRole('voter'), idParam, validate, h(votes.myVoteStatus));
router.get('/elections/:id/results', authenticate, idParam, validate, h(votes.results));

module.exports = router;
