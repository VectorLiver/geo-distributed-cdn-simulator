const express = require('express');
const axios = require('axios');
const cors = require('cors');
const { distanceKm } = require('./geo-distance');
const HealthMonitor = require('./health-monitor');
const ConsistentHash = require('./consistent-hash');
const cities = require('./cities');
const contentStore = require('./content-store');
const http = require('http');
const { Server } = require('socket.io');
const PlacementOptimizer = require('./placement-optimizer');
const MetricsCalculator = require('./metrics-calculator');
const syntheticDataset = require('./data/synthetic-dataset');

const optimizer = new PlacementOptimizer();
const metricsCalculator = new MetricsCalculator();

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

const PORT = process.env.PORT || 3002;
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Edge node configuration - in production this would come from a service registry
const edgeNodes = [
  {
    nodeId: 'delhi',
    location: 'Delhi',
    lat: 28.6139,
    lng: 77.2090,
    url: process.env.DELHI_URL || 'http://localhost:3001'
  },
  {
    nodeId: 'bangalore',
    location: 'Bangalore',
    lat: 12.9716,
    lng: 77.5946,
    url: process.env.BANGALORE_URL || 'http://localhost:3004'
  },
  {
    nodeId: 'mumbai',
    location: 'Mumbai',
    lat: 19.0760,
    lng: 72.8777,
    url: process.env.MUMBAI_URL || 'http://localhost:3005'
  }
];

// Initialize health monitor
const healthMonitor = new HealthMonitor(edgeNodes, 3000);

// Initialize consistent hash ring
const consistentHash = new ConsistentHash(100); // 100 virtual nodes per physical node
edgeNodes.forEach(node => {
  consistentHash.addNode(node.nodeId);
});

app.post('/route', async (req, res) => {
  const { cityName, contentId } = req.body;
  
  if (!cityName || !contentId) {
    return res.status(400).json({ error: 'Missing required fields: cityName, contentId' });
  }
  
  // Look up city coordinates
  const cityKey = cityName.toLowerCase();
  const city = cities[cityKey];
  
  if (!city) {
    return res.status(400).json({ error: `Unknown city: ${cityName}` });
  }
  
  // Calculate distance to each edge node
  const nodesWithDistance = edgeNodes.map(node => ({
    ...node,
    distanceKm: distanceKm(city.lat, city.lng, node.lat, node.lng)
  }));
  
  // Sort by distance (nearest first)
  nodesWithDistance.sort((a, b) => a.distanceKm - b.distanceKm);
  
  // Walk through sorted nodes, picking the first healthy one
  let selectedNode = null;
  for (const node of nodesWithDistance) {
    if (healthMonitor.isNodeHealthy(node.nodeId)) {
      selectedNode = node;
      break;
    }
  }
  
  if (!selectedNode) {
    return res.status(503).json({ error: 'No healthy edge nodes available' });
  }
  
  const startTime = Date.now();
  let failedOver = false;
  
  try {
    const response = await axios.get(`${selectedNode.url}/content/${contentId}`, {
      timeout: 5000 // 5 second timeout for requests
    });
    const latencyMs = Date.now() - startTime;
    const cacheStatus = response.headers['x-cache'] || 'UNKNOWN';
    const content = contentStore[contentId];
    
    // Emit Socket.IO event for dashboard with all required fields
    io.emit('request-routed', {
      showTitle: content?.title || contentId,
      cityName: city.name,
      routedTo: selectedNode.nodeId,
      cacheStatus: cacheStatus,
      originHit: cacheStatus === 'MISS',
      distanceKm: selectedNode.distanceKm,
      latencyMs,
      failedOver,
      timestamp: new Date().toISOString()
    });
    
    res.json({
      data: response.data,
      metadata: {
        routedTo: selectedNode.nodeId,
        location: selectedNode.location,
        city: city.name,
        distanceKm: selectedNode.distanceKm,
        cacheStatus: cacheStatus,
        latencyMs,
        failedOver
      }
    });
  } catch (error) {
    // Mark the failed node as unhealthy
    healthMonitor.markNodeUnhealthy(selectedNode.nodeId);
    
    // Try the next nearest healthy node (failover)
    console.log(`Request to ${selectedNode.nodeId} failed, attempting failover...`);
    
    for (const node of nodesWithDistance) {
      if (node.nodeId !== selectedNode.nodeId && healthMonitor.isNodeHealthy(node.nodeId)) {
        try {
          const failoverStart = Date.now();
          const response = await axios.get(`${node.url}/content/${contentId}`, {
            timeout: 5000
          });
          const latencyMs = Date.now() - failoverStart;
          const cacheStatus = response.headers['x-cache'] || 'UNKNOWN';
          const content = contentStore[contentId];
          
          // Emit Socket.IO event for failover with all required fields
          io.emit('request-routed', {
            showTitle: content?.title || contentId,
            cityName: city.name,
            routedTo: node.nodeId,
            cacheStatus: cacheStatus,
            originHit: cacheStatus === 'MISS',
            distanceKm: node.distanceKm,
            latencyMs,
            failedOver: true,
            timestamp: new Date().toISOString()
          });
          
          return res.json({
            data: response.data,
            metadata: {
              routedTo: node.nodeId,
              location: node.location,
              city: city.name,
              distanceKm: node.distanceKm,
              cacheStatus: cacheStatus,
              latencyMs,
              failedOver: true
            }
          });
        } catch (failoverError) {
          healthMonitor.markNodeUnhealthy(node.nodeId);
          console.log(`Failover to ${node.nodeId} also failed, trying next...`);
        }
      }
    }
    
    // All nodes failed
    res.status(503).json({ error: 'All edge nodes failed or are unhealthy' });
  }
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'router' });
});

app.get('/stats', (req, res) => {
  const nodeHealth = {};
  edgeNodes.forEach(node => {
    nodeHealth[node.nodeId] = {
      healthy: healthMonitor.isNodeHealthy(node.nodeId),
      location: node.location
    };
  });
  res.json({
    service: 'router',
    edgeNodes: nodeHealth,
    totalNodes: edgeNodes.length
  });
});

// Consistent hash-based routing endpoint
app.post('/route-by-key', async (req, res) => {
  const { contentId } = req.body;
  
  if (!contentId) {
    return res.status(400).json({ error: 'Missing required field: contentId' });
  }
  
  // Use consistent hashing to determine the responsible node
  const nodeId = consistentHash.getNode(contentId);
  
  if (!nodeId) {
    return res.status(503).json({ error: 'No nodes available in hash ring' });
  }
  
  const node = edgeNodes.find(n => n.nodeId === nodeId);
  
  if (!node) {
    return res.status(503).json({ error: `Node ${nodeId} not found in configuration` });
  }
  
  const startTime = Date.now();
  
  try {
    const response = await axios.get(`${node.url}/content/${contentId}`, {
      timeout: 5000
    });
    const latencyMs = Date.now() - startTime;
    
    res.json({
      data: response.data,
      metadata: {
        routedTo: node.nodeId,
        location: node.location,
        routingMethod: 'consistent-hash',
        cacheStatus: response.headers['x-cache'] || 'UNKNOWN',
        latencyMs
      }
    });
  } catch (error) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ error: 'Failed to fetch from edge node' });
    }
  }
});

// AI-Driven Optimization & Benchmark APIs
app.get('/api/candidates', (req, res) => {
  res.json({
    metadata: syntheticDataset.metadata,
    candidatePoPs: syntheticDataset.candidatePoPs,
    demandRegions: syntheticDataset.demandRegions
  });
});

app.post('/api/optimize-pop', (req, res) => {
  const { k, maxBudgetUsd, strategy, equityWeight } = req.body || {};
  const result = optimizer.optimize({
    k: k !== undefined ? parseInt(k) : 3,
    maxBudgetUsd: maxBudgetUsd !== undefined && maxBudgetUsd !== null && maxBudgetUsd !== '' ? parseFloat(maxBudgetUsd) : Infinity,
    strategy: strategy || 'equity_aware',
    equityWeight: equityWeight !== undefined ? parseFloat(equityWeight) : 0.6
  });
  res.json(result);
});

app.post('/api/compare-scenarios', (req, res) => {
  const { k, maxBudgetUsd } = req.body || {};
  const parsedK = k !== undefined ? parseInt(k) : 3;
  const parsedBudget = maxBudgetUsd !== undefined && maxBudgetUsd !== null && maxBudgetUsd !== '' ? parseFloat(maxBudgetUsd) : Infinity;

  const comparison = optimizer.compareStrategies(parsedK, parsedBudget);
  if (!comparison.feasible) {
    return res.status(400).json(comparison);
  }

  // Also run reproducible workload simulation benchmark
  const benchmark = metricsCalculator.compareBenchmark(
    comparison.conventional.selectedPoPs,
    comparison.equityAware.selectedPoPs,
    { seed: 42, requestCount: 500 }
  );

  res.json({
    ...comparison,
    benchmark
  });
});

server.listen(PORT, () => {
  console.log(`Router running on port ${PORT}`);
  console.log(`Configured edge nodes: ${edgeNodes.map(n => n.nodeId).join(', ')}`);
  console.log(`Socket.IO server initialized`);
});
