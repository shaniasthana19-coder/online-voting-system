require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const { errorHandler } = require('./middleware/error');
const { UPLOAD_DIR } = require('./middleware/upload');

if (!process.env.JWT_SECRET) { console.error('JWT_SECRET is missing in .env'); process.exit(1); }

const app = express();
app.use(cors({ origin: process.env.FRONTEND_ORIGIN }));
app.use(express.json({ limit: '100kb' }));

app.use('/api', routes);
app.use('/api', (req, res) => res.status(404).json({ success: false, message: 'Route not found.' }));

// Uploaded candidate photos and the static frontend
app.use('/uploads', express.static(UPLOAD_DIR, { dotfiles: 'deny' }));
app.use(express.static(path.join(__dirname, '..', '..', 'frontend')));

app.use(errorHandler);

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Server running at http://localhost:${port}`));
