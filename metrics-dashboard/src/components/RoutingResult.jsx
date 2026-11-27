import React from 'react';

const RoutingResult = ({ result, previousResult }) => {
  if (!result) return null;

  const { metadata, data } = result;
  const cacheHit = metadata.cacheStatus === 'HIT';
  const failedOver = metadata.failedOver;
  
  return (
    <div className="bg-surface rounded-lg border border-border-subtle p-6">
      <h3 className="font-sans font-semibold text-text-primary mb-6">Routing Result</h3>
      
      {/* Failover Banner */}
      {failedOver && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-3">
          <span className="text-2xl">⚠️</span>
          <div className="text-sm text-red-800">
            <span className="font-semibold">Nearest server was unavailable</span> — rerouted to {metadata.routedTo}
          </div>
        </div>
      )}
      
      {/* Flow diagram */}
      <div className="flex items-center justify-between mb-8">
        {/* Your City */}
        <div className="flex flex-col items-center">
          <div className="bg-surface-raised border border-border-subtle rounded px-4 py-2">
            <div className="text-xs text-text-muted mb-1">Your City</div>
            <div className="text-sm font-medium text-text-primary">{metadata.city}</div>
          </div>
        </div>

        {/* Arrow */}
        <div className="flex items-center px-4">
          <div className="w-8 h-0.5 bg-border-subtle"></div>
          <div className="w-2 h-2 border-r border-t border-border-subtle transform rotate-45 -mr-1"></div>
        </div>

        {/* Router */}
        <div className="flex flex-col items-center">
          <div className="bg-surface-raised border border-border-subtle rounded px-4 py-2">
            <div className="text-xs text-text-muted mb-1">Router</div>
            <div className="text-sm font-medium text-text-primary">StreamEdge</div>
          </div>
        </div>

        {/* Arrow */}
        <div className="flex items-center px-4">
          <div className="w-8 h-0.5 bg-border-subtle"></div>
          <div className="w-2 h-2 border-r border-t border-border-subtle transform rotate-45 -mr-1"></div>
        </div>

        {/* Edge Node */}
        <div className="flex flex-col items-center">
          <div className="bg-surface-raised border border-border-subtle rounded px-4 py-2">
            <div className="text-xs text-text-muted mb-1">Edge Node</div>
            <div className="text-sm font-medium text-text-primary">{metadata.location}</div>
          </div>
        </div>
      </div>

      {/* Result details */}
      <div className="space-y-4">
        {/* Cache status */}
        <div className="flex items-center justify-between py-3 border-b border-border-subtle">
          <span className="text-sm text-text-muted">Cache Status</span>
          <span className={`font-mono text-sm font-medium ${
            cacheHit ? 'text-signal-hit' : 'text-signal-miss'
          }`}>
            {metadata.cacheStatus}
          </span>
        </div>

        {/* Distance */}
        <div className="flex items-center justify-between py-3 border-b border-border-subtle">
          <span className="text-sm text-text-muted">Distance</span>
          <span className="font-mono text-sm font-medium text-text-primary">
            {metadata.distanceKm.toFixed(1)} km
          </span>
        </div>

        {/* Latency */}
        <div className="flex items-center justify-between py-3 border-b border-border-subtle">
          <span className="text-sm text-text-muted">Latency</span>
          <span className="font-mono text-sm font-medium text-text-primary">
            {metadata.latencyMs} ms
          </span>
        </div>

        {/* Before/After comparison if we have previous result */}
        {previousResult && previousResult.metadata.cacheStatus === 'MISS' && cacheHit && (
          <div className="mt-4 p-4 bg-surface-raised rounded border border-border-subtle">
            <div className="text-xs text-text-muted mb-2">Cache Improvement</div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-sm text-text-muted">
                {previousResult.metadata.latencyMs}ms
              </span>
              <span className="text-text-muted">→</span>
              <span className="font-mono text-sm font-medium text-signal-hit">
                {metadata.latencyMs}ms
              </span>
              <span className="text-xs text-text-muted ml-auto">
                {((previousResult.metadata.latencyMs - metadata.latencyMs) / previousResult.metadata.latencyMs * 100).toFixed(0)}% faster
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RoutingResult;