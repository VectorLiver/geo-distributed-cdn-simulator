const axios = require('axios');

class HealthMonitor {
  constructor(edgeNodes, checkIntervalMs = 3000) {
    this.edgeNodes = edgeNodes;
    this.checkIntervalMs = checkIntervalMs;
    this.healthStatus = new Map();
    
    // Initialize all nodes as healthy
    edgeNodes.forEach(node => {
      this.healthStatus.set(node.nodeId, {
        nodeId: node.nodeId,
        healthy: true,
        lastChecked: Date.now()
      });
    });
    
    // Start background health checks
    this.startHealthChecks();
  }
  
  async checkNodeHealth(node) {
    try {
      const response = await axios.get(`${node.url}/health`, {
        timeout: 2000 // 2 second timeout for health checks
      });
      
      return {
        nodeId: node.nodeId,
        healthy: response.data.status === 'ok',
        lastChecked: Date.now()
      };
    } catch (error) {
      return {
        nodeId: node.nodeId,
        healthy: false,
        lastChecked: Date.now()
      };
    }
  }
  
  async performHealthCheck() {
    const checks = this.edgeNodes.map(node => this.checkNodeHealth(node));
    const results = await Promise.all(checks);
    
    results.forEach(result => {
      this.healthStatus.set(result.nodeId, result);
    });
    
    // Log unhealthy nodes for visibility
    const unhealthyNodes = results.filter(r => !r.healthy);
    if (unhealthyNodes.length > 0) {
      console.log(`Unhealthy nodes detected: ${unhealthyNodes.map(n => n.nodeId).join(', ')}`);
    }
  }
  
  startHealthChecks() {
    // Perform initial check
    this.performHealthCheck();
    
    // Set up interval
    this.interval = setInterval(() => {
      this.performHealthCheck();
    }, this.checkIntervalMs);
  }
  
  stopHealthChecks() {
    if (this.interval) {
      clearInterval(this.interval);
    }
  }
  
  getNodeHealth(nodeId) {
    return this.healthStatus.get(nodeId);
  }
  
  isNodeHealthy(nodeId) {
    const status = this.healthStatus.get(nodeId);
    return status ? status.healthy : false;
  }
  
  markNodeUnhealthy(nodeId) {
    const status = this.healthStatus.get(nodeId);
    if (status) {
      status.healthy = false;
      status.lastChecked = Date.now();
      this.healthStatus.set(nodeId, status);
      console.log(`Manually marked node ${nodeId} as unhealthy due to request failure`);
    }
  }
  
  getAllHealthyNodes() {
    return this.edgeNodes.filter(node => this.isNodeHealthy(node.nodeId));
  }
}

module.exports = HealthMonitor;
