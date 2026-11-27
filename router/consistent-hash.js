const crypto = require('crypto');

class ConsistentHash {
  constructor(virtualNodes = 100) {
    this.virtualNodes = virtualNodes;
    this.ring = new Map(); // hash -> nodeId
    this.sortedHashes = []; // sorted array of hash values
  }

  // Simple hash function (MD5)
  hash(key) {
    return parseInt(crypto.createHash('md5').update(key).digest('hex').substring(0, 8), 16);
  }

  // Add a node to the hash ring
  addNode(nodeId) {
    for (let i = 0; i < this.virtualNodes; i++) {
      const virtualKey = `${nodeId}#${i}`;
      const hashValue = this.hash(virtualKey);
      this.ring.set(hashValue, nodeId);
    }
    this.sortedHashes = Array.from(this.ring.keys()).sort((a, b) => a - b);
  }

  // Remove a node from the hash ring
  removeNode(nodeId) {
    for (let i = 0; i < this.virtualNodes; i++) {
      const virtualKey = `${nodeId}#${i}`;
      const hashValue = this.hash(virtualKey);
      this.ring.delete(hashValue);
    }
    this.sortedHashes = Array.from(this.ring.keys()).sort((a, b) => a - b);
  }

  // Get the node responsible for a given key
  getNode(key) {
    if (this.ring.size === 0) {
      return null;
    }

    const hashValue = this.hash(key);
    
    // Find the first node with hash >= key hash
    for (const ringHash of this.sortedHashes) {
      if (ringHash >= hashValue) {
        return this.ring.get(ringHash);
      }
    }
    
    // Wrap around to the first node
    return this.ring.get(this.sortedHashes[0]);
  }

  // Get all nodes on the ring
  getNodes() {
    return Array.from(new Set(this.ring.values()));
  }

  // Get statistics about key distribution
  getDistribution(keys) {
    const distribution = {};
    this.getNodes().forEach(nodeId => {
      distribution[nodeId] = 0;
    });

    keys.forEach(key => {
      const nodeId = this.getNode(key);
      if (nodeId) {
        distribution[nodeId]++;
      }
    });

    return distribution;
  }
}

module.exports = ConsistentHash;
