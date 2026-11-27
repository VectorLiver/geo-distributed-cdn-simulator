const axios = require('axios');

// Indian cities with lat/lng and weights (higher weight = more frequent)
const cities = [
  { name: 'Delhi', lat: 28.6139, lng: 77.2090, weight: 30 },
  { name: 'Mumbai', lat: 19.0760, lng: 72.8777, weight: 25 },
  { name: 'Bangalore', lat: 12.9716, lng: 77.5946, weight: 20 },
  { name: 'Chennai', lat: 13.0827, lng: 80.2707, weight: 10 },
  { name: 'Kolkata', lat: 22.5726, lng: 88.3639, weight: 8 },
  { name: 'Hyderabad', lat: 17.3850, lng: 78.4867, weight: 7 },
  { name: 'Pune', lat: 18.5204, lng: 73.8567, weight: 5 },
  { name: 'Ahmedabad', lat: 23.0225, lng: 72.5714, weight: 4 },
  { name: 'Jaipur', lat: 26.9124, lng: 75.7873, weight: 3 },
  { name: 'Lucknow', lat: 26.8467, lng: 80.9462, weight: 2 }
];

// Content IDs from origin server
const contentIds = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

// Weighted random selection
function getRandomCity() {
  const totalWeight = cities.reduce((sum, city) => sum + city.weight, 0);
  let random = Math.random() * totalWeight;
  
  for (const city of cities) {
    random -= city.weight;
    if (random <= 0) {
      return city;
    }
  }
  return cities[0];
}

function getRandomContentId() {
  return contentIds[Math.floor(Math.random() * contentIds.length)];
}

// Parse CLI arguments
const args = process.argv.slice(2);
const requestsPerSecond = parseInt(args[0]) || 10;
const durationSeconds = parseInt(args[1]) || 30;

const ROUTER_URL = process.env.ROUTER_URL || 'http://localhost:3002';

console.log(`Load Simulator Configuration:`);
console.log(`- Requests per second: ${requestsPerSecond}`);
console.log(`- Duration: ${durationSeconds}s`);
console.log(`- Total requests: ${requestsPerSecond * durationSeconds}`);
console.log(`- Router URL: ${ROUTER_URL}`);
console.log('');

// Stats tracking
let totalRequests = 0;
let successfulRequests = 0;
let failedRequests = 0;
let cacheHits = 0;
let cacheMisses = 0;
let failovers = 0;
const latencyValues = [];

function formatStats() {
  const avgLatency = latencyValues.length > 0 
    ? (latencyValues.reduce((a, b) => a + b, 0) / latencyValues.length).toFixed(2)
    : 'N/A';
  
  const hitRate = totalRequests > 0 
    ? ((cacheHits / totalRequests) * 100).toFixed(2)
    : 'N/A';

  return {
    total: totalRequests,
    success: successfulRequests,
    failed: failedRequests,
    hitRate: hitRate + '%',
    avgLatency: avgLatency + 'ms',
    failovers
  };
}

function printTable() {
  console.log('\n=== Final Statistics ===');
  console.log('┌─────────────┬──────────┬────────┬──────────┬─────────────┬──────────┐');
  console.log('│ Total       │ Success  │ Failed  │ Hit Rate │ Avg Latency │ Failovers│');
  console.log('├─────────────┼──────────┼────────┼──────────┼─────────────┼──────────┤');
  const stats = formatStats();
  console.log(`│ ${stats.total.toString().padEnd(11)} │ ${stats.success.toString().padEnd(8)} │ ${stats.failed.toString().padEnd(6)} │ ${stats.hitRate.padEnd(8)} │ ${stats.avgLatency.padEnd(11)} │ ${stats.failovers.toString().padEnd(8)} │`);
  console.log('└─────────────┴──────────┴────────┴──────────┴─────────────┴──────────┘');
}

// Generate requests
const intervalMs = 1000 / requestsPerSecond;
let elapsedTime = 0;

const interval = setInterval(async () => {
  if (elapsedTime >= durationSeconds * 1000) {
    clearInterval(interval);
    printTable();
    process.exit(0);
  }

  const city = getRandomCity();
  const contentId = getRandomContentId();

  try {
    const startTime = Date.now();
    const response = await axios.post(`${ROUTER_URL}/route`, {
      clientLat: city.lat,
      clientLng: city.lng,
      contentId
    });
    const actualLatency = Date.now() - startTime;

    totalRequests++;
    successfulRequests++;
    latencyValues.push(actualLatency);

    if (response.data.metadata.cacheStatus === 'HIT') {
      cacheHits++;
    } else if (response.data.metadata.cacheStatus === 'MISS') {
      cacheMisses++;
    }

    if (response.data.metadata.failedOver) {
      failovers++;
    }

    // Print request log (sample every 10th request to avoid spam)
    if (totalRequests % 10 === 0 || totalRequests === 1) {
      console.log(`[${totalRequests}] ${city.name} → ${response.data.metadata.routedTo} | ${response.data.metadata.cacheStatus} | ${actualLatency}ms`);
    }

  } catch (error) {
    totalRequests++;
    failedRequests++;
    console.error(`Request failed: ${error.message}`);
  }

  elapsedTime += intervalMs;
}, intervalMs);

// Handle Ctrl+C
process.on('SIGINT', () => {
  clearInterval(interval);
  printTable();
  process.exit(0);
});
