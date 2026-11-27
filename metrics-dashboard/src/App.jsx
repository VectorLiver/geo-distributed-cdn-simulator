import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import NodeCard from './components/NodeCard';
import RequestLog from './components/RequestLog';
import RoutingResult from './components/RoutingResult';
import OptimizationComparison from './components/OptimizationComparison';

const edgeNodes = [
  { nodeId: 'delhi', location: 'Delhi', url: import.meta.env.VITE_DELHI_URL || 'http://localhost:3001' },
  { nodeId: 'bangalore', location: 'Bangalore', url: import.meta.env.VITE_BANGALORE_URL || 'http://localhost:3004' },
  { nodeId: 'mumbai', location: 'Mumbai', url: import.meta.env.VITE_MUMBAI_URL || 'http://localhost:3005' }
];

const ROUTER_URL = import.meta.env.VITE_ROUTER_URL || 'http://localhost:3002';

const cities = [
  { name: 'Noida', key: 'noida' },
  { name: 'Gurugram', key: 'gurugram' },
  { name: 'Faridabad', key: 'faridabad' },
  { name: 'Mysore', key: 'mysore' },
  { name: 'Tumkur', key: 'tumkur' },
  { name: 'Hosur', key: 'hosur' },
  { name: 'Thane', key: 'thane' },
  { name: 'Navi Mumbai', key: 'navi-mumbai' },
  { name: 'Pune', key: 'pune' }
];

const contentLibrary = [
  { id: '1', title: 'Midnight Frequency', genre: 'Thriller', durationMin: 112, posterColor: '#1A365D' },
  { id: '2', title: 'The Last Signal', genre: 'Sci-Fi', durationMin: 128, posterColor: '#7C3AED' },
  { id: '3', title: 'Paper Kingdoms', genre: 'Drama', durationMin: 145, posterColor: '#D97706' },
  { id: '4', title: 'Echoes of Tomorrow', genre: 'Sci-Fi', durationMin: 120, posterColor: '#059669' },
  { id: '5', title: 'The Silent Patient', genre: 'Thriller', durationMin: 108, posterColor: '#DC2626' },
  { id: '6', title: 'Laugh Track', genre: 'Comedy', durationMin: 95, posterColor: '#7C2D12' },
  { id: '7', title: 'Digital Dreams', genre: 'Sci-Fi', durationMin: 135, posterColor: '#2563EB' },
  { id: '8', title: 'The Heist', genre: 'Thriller', durationMin: 118, posterColor: '#BE185D' },
  { id: '9', title: 'Office Politics', genre: 'Comedy', durationMin: 88, posterColor: '#4D7C0F' },
  { id: '10', title: 'Lost in Translation', genre: 'Drama', durationMin: 125, posterColor: '#0891B2' }
];

function App() {
  const [nodeStats, setNodeStats] = useState({});
  const [nodeHealth, setNodeHealth] = useState({});
  const [requests, setRequests] = useState([]);
  const [activeRequests, setActiveRequests] = useState([]);
  const [socket, setSocket] = useState(null);
  const [routingResult, setRoutingResult] = useState(null);
  const [previousResult, setPreviousResult] = useState(null);
  const [selectedContent, setSelectedContent] = useState(null);
  const [selectedCity, setSelectedCity] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [error, setError] = useState(null);
  const [simulatedOutages, setSimulatedOutages] = useState({});
  const [cacheCapacities, setCacheCapacities] = useState({
    delhi: 100,
    bangalore: 100,
    mumbai: 100
  });
  const [showAdvancedDemo, setShowAdvancedDemo] = useState(false);
  const [cacheCapacityMessage, setCacheCapacityMessage] = useState(null);

  // Socket.IO connection for real-time request routing
  useEffect(() => {
    const newSocket = io(ROUTER_URL);
    setSocket(newSocket);

    newSocket.on('request-routed', (data) => {
      const newRequest = {
        timestamp: new Date(data.timestamp).toLocaleTimeString(),
        showTitle: data.showTitle || 'Unknown',
        cityName: data.cityName || 'Unknown',
        routedTo: data.routedTo || 'Unknown',
        cacheStatus: data.cacheStatus || 'UNKNOWN',
        originHit: data.originHit || false,
        distanceKm: data.distanceKm || 0,
        latencyMs: data.latencyMs || 0,
        failedOver: data.failedOver || false
      };

      setRequests(prev => [newRequest, ...prev].slice(0, 50));
      setActiveRequests(prev => [data, ...prev].slice(0, 10));
    });

    return () => newSocket.close();
  }, []);

  const handlePlay = async () => {
    if (!selectedContent || !selectedCity) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await axios.post(`${ROUTER_URL}/route`, {
        cityName: selectedCity.name,
        contentId: selectedContent.id
      });
      
      // Store previous result if it exists and was a MISS
      if (routingResult && routingResult.metadata.cacheStatus === 'MISS') {
        setPreviousResult(routingResult);
      }
      
      setRoutingResult(response.data);
    } catch (error) {
      console.error('Error routing request:', error);
      const errorMessage = error.response 
        ? `Request failed: ${error.response.status} - ${error.response.data?.error || error.response.statusText}`
        : error.request 
        ? `Network error: Could not connect to router at ${ROUTER_URL}. Make sure all services are running.`
        : `Error: ${error.message}`;
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setRoutingResult(null);
    setPreviousResult(null);
    setError(null);
  };

  const handleSimulatedOutageChange = (nodeId, isDown) => {
    setSimulatedOutages(prev => ({ ...prev, [nodeId]: isDown }));
  };

  const handleCacheCapacityChange = (nodeId, value) => {
    setCacheCapacities(prev => ({ ...prev, [nodeId]: parseInt(value) || 100 }));
  };

  const handleApplyCacheCapacities = async () => {
    setCacheCapacityMessage(null);
    const results = [];
    
    for (const node of edgeNodes) {
      try {
        await axios.post(`${node.url}/admin/cache-capacity`, {
          capacity: cacheCapacities[node.nodeId]
        });
        results.push({ nodeId: node.nodeId, success: true, capacity: cacheCapacities[node.nodeId] });
      } catch (error) {
        const errorMsg = error.response?.data?.error || error.message;
        results.push({ nodeId: node.nodeId, success: false, error: errorMsg });
      }
    }
    
    // Build message from results
    const successes = results.filter(r => r.success);
    const failures = results.filter(r => !r.success);
    
    if (failures.length === 0) {
      const successText = successes.map(s => `${s.nodeId}: ${s.capacity}`).join(', ');
      setCacheCapacityMessage(`Cache capacities updated: ${successText}`);
    } else if (successes.length === 0) {
      const errorText = failures.map(f => `${f.nodeId}: ${f.error}`).join('; ');
      setCacheCapacityMessage(`Failed to update capacities: ${errorText}`);
    } else {
      const successText = successes.map(s => `${s.nodeId}: ${s.capacity}`).join(', ');
      const errorText = failures.map(f => `${f.nodeId}: ${f.error}`).join('; ');
      setCacheCapacityMessage(`Partial success: ${successText}. Failed: ${errorText}`);
    }
    
    // Clear message after 4 seconds
    setTimeout(() => setCacheCapacityMessage(null), 4000);
  };

  const handleResetCacheCapacities = () => {
    const resetCapacities = {
      delhi: 100,
      bangalore: 100,
      mumbai: 100
    };
    setCacheCapacities(resetCapacities);
  };

  // Poll for stats every 2 seconds
  useEffect(() => {
    const fetchStats = async () => {
      try {
        const statsPromises = edgeNodes.map(async (node) => {
          try {
            const response = await axios.get(`${node.url}/stats`);
            return { nodeId: node.nodeId, stats: response.data };
          } catch (error) {
            console.error(`Failed to fetch stats for ${node.nodeId}:`, error);
            return { nodeId: node.nodeId, stats: null };
          }
        });

        const healthPromises = edgeNodes.map(async (node) => {
          try {
            const response = await axios.get(`${node.url}/health`);
            return { nodeId: node.nodeId, healthy: response.data.status === 'ok' };
          } catch (error) {
            return { nodeId: node.nodeId, healthy: false };
          }
        });

        const [statsResults, healthResults] = await Promise.all([
          Promise.all(statsPromises),
          Promise.all(healthPromises)
        ]);

        const statsMap = {};
        statsResults.forEach(({ nodeId, stats }) => {
          statsMap[nodeId] = stats;
        });

        const healthMap = {};
        healthResults.forEach(({ nodeId, healthy }) => {
          healthMap[nodeId] = healthy;
        });

        setNodeStats(statsMap);
        setNodeHealth(healthMap);
      } catch (error) {
        console.error('Error fetching stats:', error);
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-bg-base p-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="font-sans font-bold text-3xl text-text-primary mb-2">StreamEdge</h1>
        <p className="font-sans text-sm text-text-muted mb-4">Select a show and your location to see how CDN routing works</p>
        
        {/* How this works toggle */}
        <button
          onClick={() => setShowHowItWorks(!showHowItWorks)}
          className="text-sm text-accent hover:opacity-80 mb-6"
        >
          {showHowItWorks ? '▼ How this works' : '▶ How this works'}
        </button>
        
        {/* Collapsible technical section */}
        {showHowItWorks && (
          <div className="bg-surface border border-border-subtle rounded-lg p-4 mb-6 text-sm text-text-muted">
            <h4 className="font-semibold text-text-primary mb-2">How StreamEdge CDN Routing Works</h4>
            <ul className="space-y-2 list-disc list-inside">
              <li><strong className="text-text-primary">Haversine Distance:</strong> The router calculates the great-circle distance from your city to each edge node using the Haversine formula, then selects the nearest healthy node.</li>
              <li><strong className="text-text-primary">LRU Caching:</strong> Edge nodes use a Least Recently Used cache with TTL. First requests fetch from origin (MISS), subsequent requests for the same content are served from cache (HIT) for faster delivery.</li>
              <li><strong className="text-text-primary">Health Monitoring:</strong> The router continuously monitors edge node health. If a node fails, requests automatically failover to the next nearest healthy node.</li>
            </ul>
          </div>
        )}

        {/* AI-Driven Optimization & Research Evaluation Panel */}
        <OptimizationComparison routerUrl={ROUTER_URL} />
        
        {/* Content Selection */}
        <div className="mb-6">
          <h2 className="font-sans font-semibold text-text-primary mb-3">Choose a Show</h2>
          <div className="grid grid-cols-5 gap-3">
            {contentLibrary.map(content => (
              <div
                key={content.id}
                onClick={() => setSelectedContent(content)}
                className={`cursor-pointer rounded-lg p-3 border transition-all ${
                  selectedContent?.id === content.id
                    ? 'border-accent bg-surface-raised'
                    : 'border-border-subtle bg-surface hover:border-surface-raised'
                }`}
              >
                <div
                  className="w-full h-20 rounded mb-2"
                  style={{ backgroundColor: content.posterColor }}
                />
                <div className="text-xs font-medium text-text-primary truncate">{content.title}</div>
                <div className="text-xs text-text-muted">{content.genre}</div>
                <div className="text-xs text-text-muted">{content.durationMin} min</div>
              </div>
            ))}
          </div>
        </div>

        {/* City Selection */}
        <div className="mb-6">
          <h2 className="font-sans font-semibold text-text-primary mb-3">Where are you streaming from?</h2>
          <select
            value={selectedCity?.key || ''}
            onChange={(e) => setSelectedCity(cities.find(c => c.key === e.target.value))}
            className="w-full max-w-xs bg-surface border border-border-subtle rounded px-4 py-2 text-text-primary text-sm focus:outline-none focus:border-accent"
          >
            <option value="">Select a city</option>
            {cities.map(city => (
              <option key={city.key} value={city.key}>{city.name}</option>
            ))}
          </select>
        </div>

        {/* Play Button */}
        <div className="mb-6">
          <button
            onClick={handlePlay}
            disabled={!selectedContent || !selectedCity || isLoading}
            className={`px-6 py-3 rounded font-medium text-sm transition-all ${
              !selectedContent || !selectedCity || isLoading
                ? 'bg-surface-raised text-text-muted cursor-not-allowed'
                : 'bg-accent text-text-primary hover:opacity-90'
            }`}
          >
            {isLoading ? 'Loading...' : 'Play'}
          </button>
          
          {routingResult && (
            <button
              onClick={handleReset}
              className="ml-3 px-4 py-3 rounded font-medium text-sm bg-surface-raised text-text-muted hover:text-text-primary transition-all"
            >
              Try Another
            </button>
          )}
        </div>

        {/* Error message */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-sm text-red-800">
            <div className="font-semibold mb-1">Error</div>
            <div>{error}</div>
          </div>
        )}

        {/* Loading state */}
        {isLoading && (
          <div className="bg-surface border border-border-subtle rounded-lg p-4 mb-6 text-center text-text-muted text-sm">
            Routing request to nearest edge node...
          </div>
        )}

        {/* Results */}
        {routingResult && (
          <div className="grid grid-cols-2 gap-6 mb-6">
            {/* Routing Result */}
            <div className="col-span-1">
              <RoutingResult result={routingResult} previousResult={previousResult} />
            </div>

            {/* Node Cards */}
            <div className="col-span-1 grid grid-cols-1 gap-4">
              {edgeNodes.map(node => (
                <NodeCard
                  key={node.nodeId}
                  node={node}
                  stats={nodeStats[node.nodeId]}
                  isHealthy={nodeHealth[node.nodeId]}
                  onSimulatedOutageChange={handleSimulatedOutageChange}
                />
              ))}
            </div>
          </div>
        )}

        {/* Advanced: Cache Behavior Demo */}
        <div className="mb-6">
          <button
            onClick={() => setShowAdvancedDemo(!showAdvancedDemo)}
            className="text-sm text-accent hover:opacity-80 mb-4"
          >
            {showAdvancedDemo ? '▼ Advanced: Cache Behavior Demo' : '▶ Advanced: Cache Behavior Demo'}
          </button>
          
          {showAdvancedDemo && (
            <div className="bg-surface border-2 border-dashed border-border-subtle rounded-lg p-4">
              <div className="text-sm text-text-muted mb-4">
                Lower a node's cache size, then play 4+ different shows routed to it, then replay the first one — it will show MISS again because it was evicted.
              </div>
              
              <div className="grid grid-cols-3 gap-4 mb-4">
                {edgeNodes.map(node => (
                  <div key={node.nodeId} className="bg-surface-raised rounded p-3">
                    <div className="text-xs text-text-muted mb-2">{node.nodeId} Cache Capacity</div>
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      value={cacheCapacities[node.nodeId]}
                      onChange={(e) => handleCacheCapacityChange(node.nodeId, e.target.value)}
                      className="w-full bg-surface border border-border-subtle rounded px-3 py-2 text-text-primary text-sm focus:outline-none focus:border-accent"
                    />
                  </div>
                ))}
              </div>
              
              <div className="flex gap-3">
                <button
                  onClick={handleApplyCacheCapacities}
                  className="px-4 py-2 rounded bg-accent text-text-primary text-sm font-medium hover:opacity-90 transition-colors"
                >
                  Apply
                </button>
                <button
                  onClick={handleResetCacheCapacities}
                  className="px-4 py-2 rounded bg-surface-raised text-text-muted text-sm font-medium hover:text-text-primary border border-border-subtle transition-colors"
                >
                  Reset to 100
                </button>
              </div>
              
              {/* Confirmation message */}
              {cacheCapacityMessage && (
                <div className={`text-xs mt-3 p-2 rounded ${
                  cacheCapacityMessage.includes('Failed') || cacheCapacityMessage.includes('Partial')
                    ? 'bg-red-50 text-red-800' 
                    : 'bg-green-50 text-green-800'
                }`}>
                  {cacheCapacityMessage}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Request Log */}
        <RequestLog requests={requests} />
      </div>
    </div>
  );
}

export default App;
