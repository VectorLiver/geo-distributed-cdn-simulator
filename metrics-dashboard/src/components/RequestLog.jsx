import React, { useEffect, useRef } from 'react';

const RequestLog = ({ requests }) => {
  const logEndRef = useRef(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [requests]);

  const getCacheBadge = (status) => {
    switch (status) {
      case 'HIT':
        return (
          <span className="px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded">
            HIT
          </span>
        );
      case 'MISS':
        return (
          <span className="px-2 py-1 bg-amber-100 text-amber-800 text-xs font-medium rounded">
            MISS
          </span>
        );
      default:
        return (
          <span className="px-2 py-1 bg-gray-100 text-gray-800 text-xs font-medium rounded">
            {status}
          </span>
        );
    }
  };

  const getOriginBadge = (originHit) => {
    return originHit ? (
      <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded">
        YES
      </span>
    ) : (
      <span className="px-2 py-1 bg-gray-100 text-gray-800 text-xs font-medium rounded">
        NO
      </span>
    );
  };

  const getFailoverBadge = (failedOver) => {
    if (failedOver) {
      return (
        <span className="px-2 py-1 bg-red-100 text-red-800 text-xs font-medium rounded">
          YES
        </span>
      );
    }
    return (
      <span className="px-2 py-1 bg-gray-100 text-gray-800 text-xs font-medium rounded">
        NO
      </span>
    );
  };

  return (
    <div className="bg-surface rounded-lg border border-border-subtle overflow-hidden">
      <div className="px-4 py-3 border-b border-border-subtle">
        <h3 className="font-sans font-semibold text-text-primary">Request Log</h3>
      </div>
      
      <div className="h-96 overflow-y-auto">
        {requests.length === 0 ? (
          <div className="text-text-muted text-center py-8 text-sm">No requests yet</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-surface-raised sticky top-0">
              <tr>
                <th className="px-3 py-2 text-left text-text-muted font-medium text-xs uppercase tracking-wider">Time</th>
                <th className="px-3 py-2 text-left text-text-muted font-medium text-xs uppercase tracking-wider">Content</th>
                <th className="px-3 py-2 text-left text-text-muted font-medium text-xs uppercase tracking-wider">Viewer</th>
                <th className="px-3 py-2 text-left text-text-muted font-medium text-xs uppercase tracking-wider">Selected Edge</th>
                <th className="px-3 py-2 text-left text-text-muted font-medium text-xs uppercase tracking-wider">Cache</th>
                <th className="px-3 py-2 text-left text-text-muted font-medium text-xs uppercase tracking-wider">Origin</th>
                <th className="px-3 py-2 text-left text-text-muted font-medium text-xs uppercase tracking-wider">Distance</th>
                <th className="px-3 py-2 text-right text-text-muted font-medium text-xs uppercase tracking-wider">Latency</th>
                <th className="px-3 py-2 text-left text-text-muted font-medium text-xs uppercase tracking-wider">Failover</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {requests.map((req, index) => (
                <tr key={index} className="hover:bg-surface-raised/50">
                  <td className="px-3 py-2 text-text-muted whitespace-nowrap">{req.timestamp}</td>
                  <td className="px-3 py-2 text-text-primary font-medium">{req.showTitle}</td>
                  <td className="px-3 py-2 text-text-muted">{req.cityName}</td>
                  <td className="px-3 py-2 text-text-primary">{req.routedTo}</td>
                  <td className="px-3 py-2">{getCacheBadge(req.cacheStatus)}</td>
                  <td className="px-3 py-2">{getOriginBadge(req.originHit)}</td>
                  <td className="px-3 py-2 text-text-muted">{req.distanceKm.toFixed(1)} km</td>
                  <td className="px-3 py-2 text-right font-mono text-text-primary">{req.latencyMs}ms</td>
                  <td className="px-3 py-2">{getFailoverBadge(req.failedOver)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div ref={logEndRef} />
      </div>
    </div>
  );
};

export default RequestLog;
