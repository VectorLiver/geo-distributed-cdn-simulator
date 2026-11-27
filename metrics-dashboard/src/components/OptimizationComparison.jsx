import React, { useState, useEffect } from 'react';
import axios from 'axios';

export default function OptimizationComparison({ routerUrl }) {
  const [k, setK] = useState(3);
  const [maxBudget, setMaxBudget] = useState(120000);
  const [loading, setLoading] = useState(false);
  const [comparisonData, setComparisonData] = useState(null);
  const [error, setError] = useState(null);
  const [showRegions, setShowRegions] = useState(false);

  const fetchComparison = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.post(`${routerUrl}/api/compare-scenarios`, {
        k: parseInt(k),
        maxBudgetUsd: maxBudget ? parseFloat(maxBudget) : null
      });
      setComparisonData(res.data);
    } catch (err) {
      if (err.response && err.response.data) {
        setError(err.response.data.reason || err.response.data.error || 'Optimization error');
      } else {
        setError(err.message || 'Network error communicating with router');
      }
      setComparisonData(null);
    } finally {
      setLoading(false);
    }
  };

  // Run on mount
  useEffect(() => {
    fetchComparison();
  }, []);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl mb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 text-xs font-semibold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded">
              Research Evaluation
            </span>
            <span className="px-2 py-0.5 text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded">
              Fixed Seed: 42
            </span>
          </div>
          <h2 className="text-xl font-bold text-white mt-1">
            AI-Driven PoP Placement & Equity Optimization
          </h2>
          <p className="text-sm text-slate-400">
            Compare conventional demand-weighted CDN placement against equity-, cost-, and energy-aware facility location.
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-3 bg-slate-950/60 p-3 rounded-lg border border-slate-800">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              PoP Count (k): <span className="text-white font-bold">{k}</span>
            </label>
            <input
              type="range"
              min="2"
              max="5"
              value={k}
              onChange={(e) => setK(e.target.value)}
              className="w-24 accent-indigo-500 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              Max Capex Budget ($):
            </label>
            <input
              type="number"
              step="5000"
              value={maxBudget}
              onChange={(e) => setMaxBudget(e.target.value)}
              placeholder="Unconstrained"
              className="w-32 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            onClick={fetchComparison}
            disabled={loading}
            className="self-end px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded shadow transition disabled:opacity-50"
          >
            {loading ? 'Optimizing...' : 'Run & Compare'}
          </button>
        </div>
      </div>

      {/* Constraint Violation / Infeasible Warning */}
      {error && (
        <div className="mt-4 p-4 bg-amber-950/40 border border-amber-600/40 rounded-lg text-amber-200 text-sm">
          <div className="font-semibold flex items-center gap-2">
            <svg className="w-4 h-4 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            Constraint Explanation (Infeasible Case)
          </div>
          <p className="mt-1 text-xs text-amber-300/90">{error}</p>
        </div>
      )}

      {/* Trade-off Verdict Banner */}
      {comparisonData && comparisonData.tradeoffAnalysis && (
        <div className="mt-4 p-3 bg-indigo-950/30 border border-indigo-500/30 rounded-lg flex items-start gap-3">
          <span className="text-xl">⚖️</span>
          <div>
            <div className="text-xs font-semibold text-indigo-300 uppercase tracking-wide">
              Empirical Research Trade-off Analysis
            </div>
            <div className="text-sm text-slate-200 mt-0.5">
              {comparisonData.tradeoffAnalysis.verdict}
            </div>
          </div>
        </div>
      )}

      {/* Side-by-side Strategy Cards */}
      {comparisonData && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          {/* Baseline Strategy */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="px-2 py-0.5 text-xs font-medium bg-slate-800 text-slate-300 rounded">
                  Baseline Architecture
                </span>
                <h3 className="text-base font-bold text-white mt-1">
                  Conventional (Demand-Weighted)
                </h3>
              </div>
              <span className="text-xs text-slate-500 font-mono">
                ${comparisonData.conventional.metrics.totalCostUsd.toLocaleString()}
              </span>
            </div>

            <p className="text-xs text-slate-400 mb-4 italic">
              {comparisonData.conventional.explanation}
            </p>

            <div className="mb-4">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Selected PoPs ({comparisonData.conventional.selectedPoPs.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {comparisonData.conventional.selectedPoPs.map((pop) => (
                  <span
                    key={pop.id}
                    className="px-2.5 py-1 text-xs bg-slate-800/80 border border-slate-700 text-slate-200 rounded"
                  >
                    📍 {pop.name} ({pop.region})
                  </span>
                ))}
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-900/60 p-3 rounded border border-slate-800/70">
              <div>
                <span className="text-slate-500 block">Avg Latency</span>
                <span className="font-semibold text-white">
                  {comparisonData.benchmark?.baseline.performance.avgLatencyMs || comparisonData.conventional.metrics.avgUrbanLatencyMs} ms
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">P95 Latency</span>
                <span className="font-semibold text-white">
                  {comparisonData.benchmark?.baseline.performance.p95LatencyMs || '--'} ms
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Urban Avg Latency</span>
                <span className="font-semibold text-emerald-400">
                  {comparisonData.conventional.metrics.avgUrbanLatencyMs} ms
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Rural Avg Latency</span>
                <span className="font-semibold text-rose-400">
                  {comparisonData.conventional.metrics.avgRuralLatencyMs} ms
                </span>
              </div>
              <div className="col-span-2 border-t border-slate-800 pt-2 flex justify-between items-center">
                <span className="text-amber-400 font-medium">Urban-Rural Latency Gap:</span>
                <span className="text-base font-bold text-amber-400">
                  {comparisonData.conventional.metrics.urbanRuralLatencyGapMs} ms
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Rural Coverage (&lt;40ms)</span>
                <span className="font-semibold text-slate-300">
                  {comparisonData.benchmark?.baseline.equityAndCoverage.ruralCoverageUnder40msPercent}%
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Est. Energy (1hr)</span>
                <span className="font-semibold text-slate-300">
                  {comparisonData.benchmark?.baseline.sustainabilityAndCost.estimatedEnergyKwh} kWh
                </span>
              </div>
            </div>
          </div>

          {/* Proposed Strategy */}
          <div className="bg-slate-950/70 border border-indigo-500/40 rounded-lg p-5 ring-1 ring-indigo-500/20">
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="px-2 py-0.5 text-xs font-medium bg-indigo-500/20 text-indigo-300 rounded border border-indigo-500/30">
                  Proposed Architecture
                </span>
                <h3 className="text-base font-bold text-white mt-1">
                  Equity- & Energy-Aware
                </h3>
              </div>
              <span className="text-xs text-indigo-400 font-mono">
                ${comparisonData.equityAware.metrics.totalCostUsd.toLocaleString()}
              </span>
            </div>

            <p className="text-xs text-slate-400 mb-4 italic">
              {comparisonData.equityAware.explanation}
            </p>

            <div className="mb-4">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                Selected PoPs ({comparisonData.equityAware.selectedPoPs.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {comparisonData.equityAware.selectedPoPs.map((pop) => (
                  <span
                    key={pop.id}
                    className="px-2.5 py-1 text-xs bg-indigo-950/60 border border-indigo-500/40 text-indigo-200 rounded"
                  >
                    📍 {pop.name} ({pop.region})
                  </span>
                ))}
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-900/60 p-3 rounded border border-slate-800/70">
              <div>
                <span className="text-slate-500 block">Avg Latency</span>
                <span className="font-semibold text-white">
                  {comparisonData.benchmark?.proposed.performance.avgLatencyMs || comparisonData.equityAware.metrics.avgUrbanLatencyMs} ms
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">P95 Latency</span>
                <span className="font-semibold text-white">
                  {comparisonData.benchmark?.proposed.performance.p95LatencyMs || '--'} ms
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Urban Avg Latency</span>
                <span className="font-semibold text-emerald-400">
                  {comparisonData.equityAware.metrics.avgUrbanLatencyMs} ms
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Rural Avg Latency</span>
                <span className="font-semibold text-emerald-300">
                  {comparisonData.equityAware.metrics.avgRuralLatencyMs} ms
                </span>
              </div>
              <div className="col-span-2 border-t border-slate-800 pt-2 flex justify-between items-center">
                <span className="text-emerald-400 font-medium">Urban-Rural Latency Gap:</span>
                <span className="text-base font-bold text-emerald-400">
                  {comparisonData.equityAware.metrics.urbanRuralLatencyGapMs} ms
                  <span className="text-xs text-emerald-500 ml-1 font-normal">
                    (-{comparisonData.tradeoffAnalysis?.gapImprovementPercentage}%)
                  </span>
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Rural Coverage (&lt;40ms)</span>
                <span className="font-semibold text-emerald-300">
                  {comparisonData.benchmark?.proposed.equityAndCoverage.ruralCoverageUnder40msPercent}%
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Est. Energy (1hr)</span>
                <span className="font-semibold text-slate-300">
                  {comparisonData.benchmark?.proposed.sustainabilityAndCost.estimatedEnergyKwh} kWh
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Region Assignment Toggle */}
      {comparisonData && (
        <div className="mt-5 border-t border-slate-800 pt-4 flex flex-col items-center">
          <button
            onClick={() => setShowRegions(!showRegions)}
            className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1 transition"
          >
            {showRegions ? '▲ Hide Regional PoP Assignments' : '▼ Inspect All 14 Regional Assignments (Urban vs Rural)'}
          </button>

          {showRegions && (
            <div className="w-full mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-800 rounded">
                <thead className="bg-slate-950 text-slate-400">
                  <tr>
                    <th className="p-2">Region</th>
                    <th className="p-2">Type</th>
                    <th className="p-2">Demand Weight</th>
                    <th className="p-2">Assigned PoP (Proposed)</th>
                    <th className="p-2">Distance</th>
                    <th className="p-2">Est. Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-slate-900/40">
                  {comparisonData.equityAware.assignments.map((item) => (
                    <tr key={item.regionId} className="hover:bg-slate-800/40">
                      <td className="p-2 font-medium text-slate-200">{item.regionName}</td>
                      <td className="p-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            item.regionType === 'urban'
                              ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          }`}
                        >
                          {item.regionType.toUpperCase()}
                        </span>
                      </td>
                      <td className="p-2 text-slate-400">{(item.demandWeight * 100).toFixed(1)}%</td>
                      <td className="p-2 text-indigo-300">{item.assignedPoPName}</td>
                      <td className="p-2 text-slate-300">{item.distanceKm} km</td>
                      <td className="p-2 font-mono text-slate-200">{item.estimatedLatencyMs} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Academic / Research Disclaimer */}
      <div className="mt-6 pt-4 border-t border-slate-800 text-[11px] text-slate-500 flex items-center justify-between">
        <span>
          ⚠️ <strong>Research Disclaimer:</strong> Straight-line fiber distance is a network latency proxy. Synthetic traffic and costs validate algorithmic facility-location logic, not production carrier pricing.
        </span>
        <span className="font-mono text-slate-400">Milestone 1–3 Complete (30% Scope)</span>
      </div>
    </div>
  );
}
