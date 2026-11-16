const { validationResult, param, query } = require('express-validator');
const { HttpError } = require('./error');

// Runs after express-validator chains; returns 400 with field messages.
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
  next(new HttpError(400, errors[0].message, errors));
}

const idParam = [param('id').isInt({ min: 1 }).withMessage('Invalid id.').toInt()];
const pagination = [
  query('page').optional().isInt({ min: 1, max: 10000 }).withMessage('page must be a positive number.').toInt(),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit must be 1–50.').toInt(),
];

module.exports = { validate, idParam, pagination };
