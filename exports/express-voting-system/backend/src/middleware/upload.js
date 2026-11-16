const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { HttpError } = require('./error');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
const TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png' };

// The original filename is ignored; we generate a random safe name.
const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (req, file, cb) => cb(null, crypto.randomBytes(16).toString('hex') + TYPES[file.mimetype]),
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    TYPES[file.mimetype] ? cb(null, true) : cb(new HttpError(400, 'Only JPEG and PNG images are allowed.')),
});

// Checks the file's magic bytes too, since the browser-supplied MIME type can be faked.
const fs = require('fs');
function verifyImage(req, res, next) {
  if (!req.file) return next();
  const buf = Buffer.alloc(8);
  const fd = fs.openSync(req.file.path, 'r');
  fs.readSync(fd, buf, 0, 8, 0); fs.closeSync(fd);
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
  const isPng = buf.toString('hex') === '89504e470d0a1a0a';
  if (!isJpeg && !isPng) { fs.unlinkSync(req.file.path); return next(new HttpError(400, 'File is not a valid JPEG or PNG image.')); }
  next();
}

module.exports = { upload, verifyImage, UPLOAD_DIR };
