/**
 * EVALUATION METRICS CALCULATOR & WORKLOAD RUNNER
 * 
 * Simulates identical reproducible workloads across different PoP placements
 * and calculates all required academic evaluation metrics:
 * - Average & P95 latency
 * - Cache hit ratio & Origin request ratio
 * - PoP utilisation
 * - Rural coverage (< 40ms threshold)
 * - Urban-rural latency gap
 * - Estimated energy consumption & deployment cost
 */

const { distanceKm } = require('./geo-distance');
const dataset = require('./data/synthetic-dataset');

class MetricsCalculator {
  constructor(customDataset = null) {
    this.dataset = customDataset || dataset;
    this.demandRegions = this.dataset.demandRegions;
  }

  /**
   * Deterministic Pseudo-Random Number Generator (PRNG) with fixed seed
   * Ensures 100% reproducible scientific benchmark results.
   */
  _createSeededRandom(seed = 42) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function() {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  /**
   * Simulates a batch of N requests under a specific PoP deployment
   * using a fixed random seed.
   * 
   * @param {Array} deployedPoPs - List of active PoP objects
   * @param {Object} [options]
   * @param {number} [options.requestCount=500] - Total requests in benchmark
   * @param {number} [options.seed=42] - PRNG seed for reproducibility
   * @param {number} [options.cacheCapacity=20] - Simulated LRU cache slots per PoP
   */
  simulateWorkload(deployedPoPs, options = {}) {
    const requestCount = options.requestCount || 500;
    const seed = options.seed || 42;
    const cacheCapacity = options.cacheCapacity || 20;
    const prng = this._createSeededRandom(seed);

    if (!deployedPoPs || deployedPoPs.length === 0) {
      throw new Error("Cannot run workload simulation with 0 deployed PoPs");
    }

    // Set up LRU cache state per deployed PoP
    const popCaches = new Map();
    const popRequestCounts = new Map();
    deployedPoPs.forEach(pop => {
      popCaches.set(pop.id, []);
      popRequestCounts.set(pop.id, 0);
    });

    // Content library: 10 items with Zipf-like popular distribution
    const contentLibrary = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
    const contentWeights = [0.35, 0.20, 0.15, 0.10, 0.08, 0.04, 0.03, 0.02, 0.02, 0.01];

    const pickContent = () => {
      const r = prng();
      let cumulative = 0;
      for (let i = 0; i < contentWeights.length; i++) {
        cumulative += contentWeights[i];
        if (r <= cumulative) return contentLibrary[i];
      }
      return contentLibrary[contentLibrary.length - 1];
    };

    // Cumulative distribution for demand regions
    const regionCumWeights = [];
    let cum = 0;
    this.demandRegions.forEach(reg => {
      cum += reg.demandWeight;
      regionCumWeights.push({ region: reg, cumulative: cum });
    });

    const pickRegion = () => {
      const r = prng();
      for (const item of regionCumWeights) {
        if (r <= item.cumulative) return item.region;
      }
      return this.demandRegions[this.demandRegions.length - 1];
    };

    const latencies = [];
    const urbanLatencies = [];
    const ruralLatencies = [];
    let hits = 0;
    let misses = 0;

    for (let i = 0; i < requestCount; i++) {
      const region = pickRegion();
      const contentId = pickContent();

      // Find nearest deployed PoP
      let nearestPoP = null;
      let minDistance = Infinity;

      for (const pop of deployedPoPs) {
        const dist = distanceKm(region.lat, region.lng, pop.lat, pop.lng);
        if (dist < minDistance) {
          minDistance = dist;
          nearestPoP = pop;
        }
      }

      // Track PoP usage
      popRequestCounts.set(nearestPoP.id, popRequestCounts.get(nearestPoP.id) + 1);

      // Check simulated LRU cache on nearest PoP
      const cache = popCaches.get(nearestPoP.id);
      const cachedIndex = cache.indexOf(contentId);

      let isHit = false;
      if (cachedIndex !== -1) {
        // Cache HIT: promote to most recently used
        isHit = true;
        hits++;
        cache.splice(cachedIndex, 1);
        cache.unshift(contentId);
      } else {
        // Cache MISS: add to front, evict oldest if full
        isHit = false;
        misses++;
        if (cache.length >= cacheCapacity) {
          cache.pop();
        }
        cache.unshift(contentId);
      }

      // Compute latency:
      // Base network propagation RTT + edge processing or origin round-trip
      const networkRtt = (minDistance * 2) / 200 + 6; // silica fiber + switching
      const internalDelay = isHit ? 2 : 75; // 2ms on hit, 75ms fetch from origin
      const jitter = (prng() * 4) - 2; // +/- 2ms jitter
      const totalLatency = Math.max(1, Math.round((networkRtt + internalDelay + jitter) * 10) / 10);

      latencies.push(totalLatency);
      if (region.type === 'urban') {
        urbanLatencies.push(totalLatency);
      } else {
        ruralLatencies.push(totalLatency);
      }
    }

    // Sort latencies for percentiles
    latencies.sort((a, b) => a - b);
    urbanLatencies.sort((a, b) => a - b);
    ruralLatencies.sort((a, b) => a - b);

    const avg = arr => arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0;
    const p95Index = Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95));
    const p95Latency = latencies[p95Index];

    const avgUrban = Math.round(avg(urbanLatencies) * 10) / 10;
    const avgRural = Math.round(avg(ruralLatencies) * 10) / 10;
    const urbanRuralGap = Math.round((avgRural - avgUrban) * 10) / 10;

    // Rural coverage: percentage of rural requests served within 40ms threshold
    const ruralUnderThreshold = ruralLatencies.filter(l => l <= 40).length;
    const ruralCoveragePercent = ruralLatencies.length > 0 
      ? Math.round((ruralUnderThreshold / ruralLatencies.length) * 100) 
      : 0;

    // PoP utilization distribution
    const popUtilisation = {};
    deployedPoPs.forEach(pop => {
      const count = popRequestCounts.get(pop.id) || 0;
      popUtilisation[pop.name] = {
        requestsServed: count,
        sharePercentage: Math.round((count / requestCount) * 100)
      };
    });

    // Energy model estimation:
    // Base power per PoP (kW) * duration + dynamic energy per request
    const simulationDurationHours = 1; // 1-hour equivalent window
    const totalBasePowerKw = deployedPoPs.reduce((sum, p) => sum + (p.basePowerKw || 15), 0);
    const dynamicKwh = requestCount * 0.0001; // 0.1 Wh per request processed
    const estimatedEnergyKwh = Math.round((totalBasePowerKw * simulationDurationHours + dynamicKwh) * 100) / 100;

    const totalDeploymentCostUsd = deployedPoPs.reduce((sum, p) => sum + (p.setupCostUsd || 0), 0);

    return {
      workload: {
        totalRequests: requestCount,
        seed,
        cacheCapacityPerPoP: cacheCapacity
      },
      performance: {
        avgLatencyMs: Math.round(avg(latencies) * 10) / 10,
        p95LatencyMs: Math.round(p95Latency * 10) / 10,
        avgUrbanLatencyMs: avgUrban,
        avgRuralLatencyMs: avgRural,
        urbanRuralLatencyGapMs: urbanRuralGap
      },
      caching: {
        cacheHits: hits,
        cacheMisses: misses,
        cacheHitRatio: Math.round((hits / requestCount) * 100) / 100,
        originRequestRatio: Math.round((misses / requestCount) * 100) / 100
      },
      equityAndCoverage: {
        ruralCoverageUnder40msPercent: ruralCoveragePercent,
        ruralRequestsAnalyzed: ruralLatencies.length,
        urbanRequestsAnalyzed: urbanLatencies.length
      },
      popUtilisation,
      sustainabilityAndCost: {
        estimatedEnergyKwh,
        totalDeploymentCostUsd
      }
    };
  }

  /**
   * Compares baseline vs proposed on identical workloads with identical random seed.
   */
  compareBenchmark(conventionalPoPs, equityAwarePoPs, options = {}) {
    const seed = options.seed || 42;
    const requestCount = options.requestCount || 600;

    const baselineResult = this.simulateWorkload(conventionalPoPs, { seed, requestCount });
    const proposedResult = this.simulateWorkload(equityAwarePoPs, { seed, requestCount });

    return {
      seed,
      requestCount,
      baseline: baselineResult,
      proposed: proposedResult,
      comparison: {
        avgLatencyDeltaMs: Math.round((proposedResult.performance.avgLatencyMs - baselineResult.performance.avgLatencyMs) * 10) / 10,
        p95LatencyDeltaMs: Math.round((proposedResult.performance.p95LatencyMs - baselineResult.performance.p95LatencyMs) * 10) / 10,
        ruralLatencyDeltaMs: Math.round((proposedResult.performance.avgRuralLatencyMs - baselineResult.performance.avgRuralLatencyMs) * 10) / 10,
        gapReductionMs: Math.round((baselineResult.performance.urbanRuralLatencyGapMs - proposedResult.performance.urbanRuralLatencyGapMs) * 10) / 10,
        gapReductionPercent: Math.round(((baselineResult.performance.urbanRuralLatencyGapMs - proposedResult.performance.urbanRuralLatencyGapMs) / baselineResult.performance.urbanRuralLatencyGapMs) * 100),
        ruralCoverageGainPercent: proposedResult.equityAndCoverage.ruralCoverageUnder40msPercent - baselineResult.equityAndCoverage.ruralCoverageUnder40msPercent,
        costDeltaUsd: proposedResult.sustainabilityAndCost.totalDeploymentCostUsd - baselineResult.sustainabilityAndCost.totalDeploymentCostUsd,
        energyDeltaKwh: Math.round((proposedResult.sustainabilityAndCost.estimatedEnergyKwh - baselineResult.sustainabilityAndCost.estimatedEnergyKwh) * 100) / 100
      }
    };
  }
}

module.exports = MetricsCalculator;
