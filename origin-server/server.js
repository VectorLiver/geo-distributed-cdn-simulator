const express = require('express');
const cors = require('cors');
const contentStore = require('./content-store');

const app = express();

// Configure CORS - allow dashboard URL from env or wildcard for local dev


const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(origin => origin.trim().replace(/\/$/, '')); // trim whitespace, strip trailing slash

console.log('[CORS] Allowed origins:', allowedOrigins);

app.use(cors({
  origin: function (origin, callback) {
    console.log('[CORS] Incoming request origin:', origin);

    if (!origin) {
      // no origin header (e.g. server-to-server, curl, Postman) — allow
      return callback(null, true);
    }

    const normalizedOrigin = origin.trim().replace(/\/$/, '');

    if (!process.env.ALLOWED_ORIGINS || allowedOrigins.includes('*') || allowedOrigins.includes(normalizedOrigin) || normalizedOrigin.startsWith('http://localhost:')) {
      return callback(null, true);
    }

    console.log('[CORS] Rejected origin:', normalizedOrigin);
    return callback(null, false); // deny gracefully, do NOT throw
  }
}));

const PORT = process.env.PORT || 3000;

app.get('/content/:id', (req, res) => {
  const { id } = req.params;
  const content = contentStore[id];

  if (!content) {
    return res.status(404).json({ error: 'Content not found' });
  }

  // Simulate network latency (50-150ms random delay)
  const delay = Math.floor(Math.random() * 100) + 50;
  
  setTimeout(() => {
    res.json(content);
  }, delay);
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    nodeId: 'origin',
    location: 'origin'
  });
});

app.get('/stats', (req, res) => {
  const contentIds = Object.keys(contentStore);
  res.json({
    service: 'origin',
    totalContentItems: contentIds.length,
    contentIds: contentIds
  });
});

app.listen(PORT, () => {
  console.log(`Origin server running on port ${PORT}`);
});
