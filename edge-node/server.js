const express = require('express');
const axios = require('axios');
const cors = require('cors');
const LRUCache = require('./lru-cache');

const app = express();
app.use(express.json());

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

const PORT = process.env.PORT || 3001;
const ORIGIN_URL = process.env.ORIGIN_URL || 'http://localhost:3000';
const NODE_ID = process.env.NODE_ID || 'edge-1';
const LOCATION = process.env.LOCATION || 'unknown';
const CACHE_CAPACITY = parseInt(process.env.CACHE_CAPACITY) || 100;
const CACHE_TTL_MS = parseInt(process.env.CACHE_TTL_MS) || 60000; // 1 minute default

const cache = new LRUCache(CACHE_CAPACITY, CACHE_TTL_MS);

// Simulation state for testing failover
let simulateDown = false;

app.get('/content/:id', async (req, res) => {
  const { id } = req.params;
  
  // Check cache first
  const cached = cache.get(id);
  if (cached) {
    res.set('X-Cache', 'HIT');
    return res.json(cached);
  }
  
  // Cache miss - fetch from origin
  try {
    const response = await axios.get(`${ORIGIN_URL}/content/${id}`);
    cache.set(id, response.data);
    res.set('X-Cache', 'MISS');
    res.json(response.data);
  } catch (error) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ error: 'Failed to fetch from origin' });
    }
  }
});

app.get('/health', (req, res) => {
  if (simulateDown) {
    return res.status(503).json({
      status: 'error',
      nodeId: NODE_ID,
      location: LOCATION,
      message: 'Simulated downtime'
    });
  }
  
  res.json({
    status: 'ok',
    nodeId: NODE_ID,
    location: LOCATION
  });
});

app.get('/stats', (req, res) => {
  res.json(cache.getStats());
});

// Simulation endpoints for testing failover
app.post('/simulate/down', (req, res) => {
  simulateDown = true;
  console.log(`Node ${NODE_ID} simulated as DOWN`);
  res.json({ status: 'simulated_down', nodeId: NODE_ID });
});

app.post('/simulate/up', (req, res) => {
  simulateDown = false;
  console.log(`Node ${NODE_ID} simulated as UP`);
  res.json({ status: 'simulated_up', nodeId: NODE_ID });
});

// Admin endpoint to update cache capacity at runtime
app.post('/admin/cache-capacity', (req, res) => {
  const { capacity } = req.body;
  
  if (typeof capacity !== 'number' || capacity < 1) {
    return res.status(400).json({ error: 'Capacity must be a positive number' });
  }
  
  cache.updateCapacity(capacity);
  console.log(`Node ${NODE_ID} cache capacity updated to ${capacity}`);
  res.json({ status: 'capacity_updated', nodeId: NODE_ID, capacity });
});

app.listen(PORT, () => {
  console.log(`Edge node ${NODE_ID} (${LOCATION}) running on port ${PORT}`);
  console.log(`Proxying to origin: ${ORIGIN_URL}`);
  console.log(`Cache: capacity=${CACHE_CAPACITY}, ttl=${CACHE_TTL_MS}ms`);
});
