const multer = require('multer');

class HttpError extends Error {
  constructor(status, message, errors) { super(message); this.status = status; this.errors = errors; }
}

// Wraps async controllers so thrown errors reach the error handler.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Photo must be 2 MB or smaller.' : 'Invalid upload.';
    return res.status(400).json({ success: false, message: msg });
  }
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'That record already exists.' });
  if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({ success: false, message: 'This record is linked to recorded votes and cannot be deleted.' });
  }
  if (err.status) return res.status(err.status).json({ success: false, message: err.message, errors: err.errors });
  console.error(err); // details stay in the server log only
  res.status(500).json({ success: false, message: 'Unexpected server error.' });
}

module.exports = { HttpError, asyncHandler, errorHandler };
