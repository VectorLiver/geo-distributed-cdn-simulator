const { describe, it } = require('node:test');
const assert = require('node:assert');
const { distanceKm } = require('../geo-distance');
const PlacementOptimizer = require('../placement-optimizer');
const MetricsCalculator = require('../metrics-calculator');
const dataset = require('../data/synthetic-dataset');

describe('CDN AI-Driven Optimization Test Suite', () => {
  
  describe('1. Distance & Metric Formulas', () => {
    it('calculates accurate Haversine geographical distance', () => {
      // Delhi (28.6139, 77.2090) to Mumbai (19.0760, 72.8777) is ~1148 km
      const dist = distanceKm(28.6139, 77.2090, 19.0760, 72.8777);
      assert.ok(dist >= 1140 && dist <= 1160, `Expected ~1148 km, got ${dist}`);
    });

    it('returns 0 for identical coordinates', () => {
      const dist = distanceKm(28.6139, 77.2090, 28.6139, 77.2090);
      assert.strictEqual(dist, 0);
    });

    it('correctly models fiber network latency as monotonically increasing with distance', () => {
      const optimizer = new PlacementOptimizer();
      const latShort = optimizer.estimateLatencyMs(100);
      const latLong = optimizer.estimateLatencyMs(1000);
      assert.ok(latLong > latShort, `Expected longer distance to have higher latency`);
    });
  });

  describe('2. Placement Constraints & Infeasibility Handling', () => {
    const optimizer = new PlacementOptimizer();

    it('rejects infeasible k < 1 with clear explanation', () => {
      const result = optimizer.optimize({ k: 0 });
      assert.strictEqual(result.feasible, false);
      assert.match(result.reason, /must be at least 1/i);
    });

    it('rejects infeasible k exceeding available candidates', () => {
      const result = optimizer.optimize({ k: 99 });
      assert.strictEqual(result.feasible, false);
      assert.match(result.reason, /exceeds total candidate sites/i);
    });

    it('explains infeasible budget constraint rather than silently violating', () => {
      // Smallest 3 PoPs cost at least ~$75,000. Testing with $20,000 budget:
      const result = optimizer.optimize({ k: 3, maxBudgetUsd: 20000 });
      assert.strictEqual(result.feasible, false);
      assert.match(result.reason, /Infeasible budget/i);
      assert.match(result.reason, /Minimum required capital is/i);
    });

    it('selects exactly k candidate PoPs when feasible', () => {
      const result = optimizer.optimize({ k: 3 });
      assert.strictEqual(result.feasible, true);
      assert.strictEqual(result.selectedPoPs.length, 3);
    });
  });

  describe('3. Optimization Strategy Comparison (Baseline vs Proposed)', () => {
    const optimizer = new PlacementOptimizer();

    it('conventional baseline concentrates PoPs in highest demand urban metros', () => {
      const baseline = optimizer.optimize({ k: 3, strategy: 'conventional' });
      assert.strictEqual(baseline.feasible, true);
      // Conventional selects Delhi, Mumbai, Bengaluru (highest commercial traffic)
      const selectedIds = baseline.selectedPoPs.map(p => p.id);
      assert.ok(selectedIds.includes('cand-delhi'));
      assert.ok(selectedIds.includes('cand-mumbai'));
    });

    it('proposed equity-aware strategy narrows the urban-rural latency gap', () => {
      const comparison = optimizer.compareStrategies(3);
      assert.strictEqual(comparison.feasible, true);

      const baselineGap = comparison.conventional.metrics.urbanRuralLatencyGapMs;
      const proposedGap = comparison.equityAware.metrics.urbanRuralLatencyGapMs;

      assert.ok(
        proposedGap < baselineGap,
        `Expected proposed gap (${proposedGap}ms) to be less than baseline gap (${baselineGap}ms)`
      );
      assert.ok(comparison.tradeoffAnalysis.gapImprovementPercentage > 0);
    });
  });

  describe('4. Workload Simulation & Metric Calculations', () => {
    const optimizer = new PlacementOptimizer();
    const calculator = new MetricsCalculator();

    it('evaluates reproducible workloads using fixed seeds', () => {
      const popSet = dataset.candidatePoPs.slice(0, 3);
      const run1 = calculator.simulateWorkload(popSet, { requestCount: 200, seed: 123 });
      const run2 = calculator.simulateWorkload(popSet, { requestCount: 200, seed: 123 });

      assert.deepStrictEqual(run1.performance, run2.performance, 'Identical seed must yield identical results');
      assert.strictEqual(run1.caching.cacheHits, run2.caching.cacheHits);
    });

    it('calculates valid P95 latency >= average latency', () => {
      const popSet = dataset.candidatePoPs.slice(0, 3);
      const res = calculator.simulateWorkload(popSet, { requestCount: 300, seed: 42 });
      assert.ok(
        res.performance.p95LatencyMs >= res.performance.avgLatencyMs,
        `P95 (${res.performance.p95LatencyMs}) must be >= Average (${res.performance.avgLatencyMs})`
      );
    });

    it('calculates non-zero energy and setup cost', () => {
      const popSet = dataset.candidatePoPs.slice(0, 3);
      const res = calculator.simulateWorkload(popSet, { requestCount: 100, seed: 42 });
      assert.ok(res.sustainabilityAndCost.estimatedEnergyKwh > 0);
      assert.ok(res.sustainabilityAndCost.totalDeploymentCostUsd > 0);
    });
  });
});
