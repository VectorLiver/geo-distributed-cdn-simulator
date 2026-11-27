import React, { useState } from 'react';
import axios from 'axios';

const NodeCard = ({ node, stats, isHealthy = true, onSimulatedOutageChange }) => {
  const [isSimulatedDown, setIsSimulatedDown] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [confirmationMessage, setConfirmationMessage] = useState(null);

  const handleToggleOutage = async () => {
    setIsLoading(true);
    setConfirmationMessage(null);
    try {
      const endpoint = isSimulatedDown ? '/simulate/up' : '/simulate/down';
      await axios.post(`${node.url}${endpoint}`);
      const newState = !isSimulatedDown;
      setIsSimulatedDown(newState);
      // Notify parent component about the change
      if (onSimulatedOutageChange) {
        onSimulatedOutageChange(node.nodeId, newState);
      }
      // Show confirmation message
      setConfirmationMessage(
        newState 
          ? `${node.nodeId} marked as down — next request will reroute`
          : `${node.nodeId} restored — available for routing`
      );
      // Clear message after 3 seconds
      setTimeout(() => setConfirmationMessage(null), 3000);
    } catch (error) {
      console.error(`Failed to toggle outage for ${node.nodeId}:`, error);
      setConfirmationMessage(`Failed to ${isSimulatedDown ? 'restore' : 'simulate outage for'} ${node.nodeId}`);
      setTimeout(() => setConfirmationMessage(null), 3000);
    } finally {
      setIsLoading(false);
    }
  };

  // Show as critical if either actually unhealthy OR simulated down
  const showCritical = !isHealthy || isSimulatedDown;
  return (
    <div className="bg-surface rounded-lg p-4 border border-border-subtle hover:border-accent transition-colors">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-sans font-semibold text-text-primary text-lg">{node.nodeId}</h3>
        <div className={`w-3 h-3 rounded-full ${showCritical ? 'bg-signal-critical' : 'bg-signal-hit'}`} />
      </div>
      
      {/* Outage Simulation Toggle */}
      <button
        onClick={handleToggleOutage}
        disabled={isLoading}
        className={`w-full mb-3 px-3 py-2 rounded text-xs font-medium transition-colors ${
          isSimulatedDown
            ? 'bg-signal-critical text-white hover:bg-red-600'
            : 'bg-surface-raised text-text-muted hover:text-text-primary border border-border-subtle'
        } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        {isLoading ? 'Loading...' : isSimulatedDown ? 'Restore Service' : 'Simulate Outage'}
      </button>
      
      {/* Confirmation message */}
      {confirmationMessage && (
        <div className={`text-xs mb-3 p-2 rounded ${
          confirmationMessage.includes('Failed') 
            ? 'bg-red-50 text-red-800' 
            : 'bg-green-50 text-green-800'
        }`}>
          {confirmationMessage}
        </div>
      )}
      
      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-text-muted">Location</span>
          <span className="font-mono text-text-primary">{node.location}</span>
        </div>
        
        {stats && (
          <>
            <div className="flex justify-between">
              <span className="text-text-muted">Hit Ratio</span>
              <span className="font-mono text-signal-hit">{stats.hitRatio}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Requests</span>
              <span className="font-mono text-text-primary">{stats.hits + stats.misses}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Cache Size</span>
              <span className="font-mono text-text-primary">{stats.size}/{stats.capacity}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default NodeCard;
