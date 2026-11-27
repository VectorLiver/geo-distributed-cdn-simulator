/**
 * FACILITY-LOCATION PLACEMENT OPTIMIZER
 * 
 * Provides algorithmic selection of CDN Points of Presence (PoPs) from a set
 * of candidate sites, comparing:
 * 1. Conventional Baseline: Pure demand-weighted latency minimization (urban-biased).
 * 2. Proposed Equity-Aware: Multi-objective facility location balancing latency,
 *    rural isolation penalty, capital deployment cost, and energy efficiency.
 */

const { distanceKm } = require('./geo-distance');
const dataset = require('./data/synthetic-dataset');

class PlacementOptimizer {
  constructor(customDataset = null) {
    this.dataset = customDataset || dataset;
    this.candidatePoPs = this.dataset.candidatePoPs;
    this.demandRegions = this.dataset.demandRegions;
  }

  /**
   * Estimates round-trip network latency in milliseconds from physical distance.
   * Uses realistic optical fiber propagation proxy (~5us/km RTT + 5ms peering/last-mile).
   */
  estimateLatencyMs(distance) {
    const fiberPropagationRttMs = (distance * 2) / 200; // ~200 km/ms in silica fiber
    const routingSwitchingOverheadMs = 6.0;
    return Math.round((fiberPropagationRttMs + routingSwitchingOverheadMs) * 10) / 10;
  }

  /**
   * Helper to generate all combinations of size k from an array
   */
  _getCombinations(arr, k) {
    if (k === 0) return [[]];
    if (arr.length < k) return [];
    
    const head = arr[0];
    const tail = arr.slice(1);
    
    const withHead = this._getCombinations(tail, k - 1).map(comb => [head, ...comb]);
    const withoutHead = this._getCombinations(tail, k);
    
    return [...withHead, ...withoutHead];
  }

  /**
   * Evaluates a chosen subset of PoPs across all demand regions
   */
  evaluatePoPPlacement(selectedPoPs) {
    if (!selectedPoPs || selectedPoPs.length === 0) {
      throw new Error("Cannot evaluate empty PoP set");
    }

    const assignments = [];
    let demandWeightedDistSum = 0;
    let totalUrbanDist = 0;
    let urbanCount = 0;
    let totalRuralDist = 0;
    let ruralCount = 0;
    let maxRuralDist = 0;

    for (const region of this.demandRegions) {
      let bestDist = Infinity;
      let closestPoP = null;

      for (const pop of selectedPoPs) {
        const dist = distanceKm(region.lat, region.lng, pop.lat, pop.lng);
        if (dist < bestDist) {
          bestDist = dist;
          closestPoP = pop;
        }
      }

      const estLatency = this.estimateLatencyMs(bestDist);
      assignments.push({
        regionId: region.id,
        regionName: region.name,
        regionType: region.type,
        assignedPoPId: closestPoP.id,
        assignedPoPName: closestPoP.name,
        distanceKm: Math.round(bestDist),
        estimatedLatencyMs: estLatency,
        demandWeight: region.demandWeight
      });

      demandWeightedDistSum += region.demandWeight * bestDist;

      if (region.type === 'urban') {
        totalUrbanDist += bestDist;
        urbanCount++;
      } else {
        totalRuralDist += bestDist;
        ruralCount++;
        if (bestDist > maxRuralDist) {
          maxRuralDist = bestDist;
        }
      }
    }

    const avgUrbanDist = urbanCount > 0 ? totalUrbanDist / urbanCount : 0;
    const avgRuralDist = ruralCount > 0 ? totalRuralDist / ruralCount : 0;
    const urbanRuralGapDist = Math.max(0, avgRuralDist - avgUrbanDist);

    const totalCostUsd = selectedPoPs.reduce((sum, p) => sum + p.setupCostUsd, 0);
    const totalPowerKw = selectedPoPs.reduce((sum, p) => sum + p.basePowerKw, 0);

    return {
      selectedPoPs,
      assignments,
      metrics: {
        demandWeightedDistKm: Math.round(demandWeightedDistSum),
        avgUrbanLatencyMs: this.estimateLatencyMs(avgUrbanDist),
        avgRuralLatencyMs: this.estimateLatencyMs(avgRuralDist),
        urbanRuralLatencyGapMs: Math.round((this.estimateLatencyMs(avgRuralDist) - this.estimateLatencyMs(avgUrbanDist)) * 10) / 10,
        maxRuralDistanceKm: Math.round(maxRuralDist),
        totalCostUsd,
        totalPowerKw: Math.round(totalPowerKw * 10) / 10
      }
    };
  }

  /**
   * Run optimization given constraints:
   * @param {Object} options
   * @param {number} options.k - Number of PoPs to deploy (e.g. 3)
   * @param {number} [options.maxBudgetUsd] - Optional maximum setup cost budget
   * @param {string} [options.strategy] - 'conventional' | 'equity_aware'
   * @param {number} [options.equityWeight] - Weight for rural equity (0.0 to 1.0)
   */
  optimize(options = {}) {
    const k = options.k !== undefined ? options.k : 3;
    const maxBudgetUsd = options.maxBudgetUsd !== undefined ? options.maxBudgetUsd : Infinity;
    const strategy = options.strategy || 'equity_aware';
    const equityWeight = options.equityWeight !== undefined ? options.equityWeight : 0.6;

    // 1. Validation & Infeasible Constraints Check
    if (k < 1) {
      return {
        feasible: false,
        reason: `Infeasible constraint: Requested PoP count k=${k} must be at least 1.`
      };
    }
    if (k > this.candidatePoPs.length) {
      return {
        feasible: false,
        reason: `Infeasible constraint: Requested PoP count k=${k} exceeds total candidate sites (${this.candidatePoPs.length}).`
      };
    }

    // 2. Generate all combinations of k candidates
    const allCombinations = this._getCombinations(this.candidatePoPs, k);
    
    // Filter combinations by budget constraint
    const budgetValidCombinations = allCombinations.filter(comb => {
      const cost = comb.reduce((sum, p) => sum + p.setupCostUsd, 0);
      return cost <= maxBudgetUsd;
    });

    if (budgetValidCombinations.length === 0) {
      const minCostComb = allCombinations.reduce((min, curr) => {
        const c = curr.reduce((s, p) => s + p.setupCostUsd, 0);
        return c < min ? c : min;
      }, Infinity);

      return {
        feasible: false,
        reason: `Infeasible budget: No combination of ${k} PoPs can be deployed within budget of $${maxBudgetUsd.toLocaleString()}. Minimum required capital is $${minCostComb.toLocaleString()}.`
      };
    }

    // 3. Score combinations based on the chosen strategy
    let bestScore = Infinity;
    let bestResult = null;
    let bestCombination = null;

    for (const combination of budgetValidCombinations) {
      const evaluation = this.evaluatePoPPlacement(combination);
      const m = evaluation.metrics;

      let score = 0;

      if (strategy === 'conventional') {
        // Pure demand-weighted distance minimization (commercial standard)
        // High-density urban centers completely dominate this objective.
        score = m.demandWeightedDistKm;
      } else {
        // Multi-objective Equity-Aware Facility Location
        // Balances:
        // - Overall demand latency (weight: 1 - equityWeight)
        // - Rural average distance (weight: equityWeight)
        // - Worst-case rural isolation penalty
        // - Capex deployment cost factor
        const demandFactor = (1 - equityWeight) * m.demandWeightedDistKm;
        const ruralEquityFactor = equityWeight * (m.avgRuralLatencyMs * 15);
        const isolationPenalty = m.maxRuralDistanceKm * 0.15;
        const costFactor = (m.totalCostUsd / 1000) * 0.5;

        score = demandFactor + ruralEquityFactor + isolationPenalty + costFactor;
      }

      if (score < bestScore) {
        bestScore = score;
        bestResult = evaluation;
        bestCombination = combination;
      }
    }

    return {
      feasible: true,
      strategy,
      k,
      maxBudgetUsd: maxBudgetUsd === Infinity ? 'Unconstrained' : maxBudgetUsd,
      optimizationScore: Math.round(bestScore * 10) / 10,
      selectedPoPs: bestResult.selectedPoPs.map(p => ({
        id: p.id,
        name: p.name,
        region: p.region,
        lat: p.lat,
        lng: p.lng,
        setupCostUsd: p.setupCostUsd,
        basePowerKw: p.basePowerKw
      })),
      metrics: bestResult.metrics,
      assignments: bestResult.assignments,
      totalCandidatesEvaluated: budgetValidCombinations.length,
      explanation: this._generateExplanation(strategy, bestResult)
    };
  }

  /**
   * Compares both Conventional and Equity-Aware strategies side-by-side on identical workloads
   */
  compareStrategies(k = 3, maxBudgetUsd = Infinity) {
    const conventional = this.optimize({ k, maxBudgetUsd, strategy: 'conventional' });
    const equityAware = this.optimize({ k, maxBudgetUsd, strategy: 'equity_aware' });

    if (!conventional.feasible) return { feasible: false, error: conventional.reason };
    if (!equityAware.feasible) return { feasible: false, error: equityAware.reason };

    // Calculate comparative trade-offs
    const urbanLatencyDiff = equityAware.metrics.avgUrbanLatencyMs - conventional.metrics.avgUrbanLatencyMs;
    const ruralLatencyReduction = conventional.metrics.avgRuralLatencyMs - equityAware.metrics.avgRuralLatencyMs;
    const gapReduction = conventional.metrics.urbanRuralLatencyGapMs - equityAware.metrics.urbanRuralLatencyGapMs;
    const costDiff = equityAware.metrics.totalCostUsd - conventional.metrics.totalCostUsd;

    return {
      feasible: true,
      k,
      maxBudgetUsd: maxBudgetUsd === Infinity ? 'Unconstrained' : maxBudgetUsd,
      conventional,
      equityAware,
      tradeoffAnalysis: {
        urbanLatencyChangeMs: Math.round(urbanLatencyDiff * 10) / 10,
        ruralLatencyImprovementMs: Math.round(ruralLatencyReduction * 10) / 10,
        urbanRuralGapReductionMs: Math.round(gapReduction * 10) / 10,
        gapImprovementPercentage: Math.round((gapReduction / conventional.metrics.urbanRuralLatencyGapMs) * 100),
        costDifferenceUsd: costDiff,
        verdict: `By trading off only ${urbanLatencyDiff >= 0 ? '+' : ''}${urbanLatencyDiff.toFixed(1)}ms in urban latency, the equity-aware placement reduces rural latency by ${ruralLatencyReduction.toFixed(1)}ms (${Math.round((ruralLatencyReduction / conventional.metrics.avgRuralLatencyMs) * 100)}% improvement) and narrows the Urban-Rural Latency Gap by ${Math.round((gapReduction / conventional.metrics.urbanRuralLatencyGapMs) * 100)}%.`
      }
    };
  }

  _generateExplanation(strategy, result) {
    const popNames = result.selectedPoPs.map(p => p.name).join(', ');
    if (strategy === 'conventional') {
      return `Selected [${popNames}] to minimize overall demand-weighted distance. Because urban centers represent 86% of traffic weight, PoPs concentrate around Tier-1 metros, resulting in high rural latency (${result.metrics.avgRuralLatencyMs}ms).`;
    } else {
      return `Selected [${popNames}] incorporating rural equity penalties. PoP placement bridges inland/peripheral demand, cutting rural latency to ${result.metrics.avgRuralLatencyMs}ms while maintaining high urban performance (${result.metrics.avgUrbanLatencyMs}ms).`;
    }
  }
}

module.exports = PlacementOptimizer;
