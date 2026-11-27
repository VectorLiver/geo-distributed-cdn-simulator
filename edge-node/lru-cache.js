class LRUCache {
  constructor(capacity, ttlMs) {
    this.capacity = capacity;
    this.ttlMs = ttlMs;
    this.cache = new Map();
    this.hits = 0;
    this.misses = 0;
  }

  get(key) {
    const entry = this.cache.get(key);
    
    // Entry doesn't exist
    if (!entry) {
      this.misses++;
      return undefined;
    }
    
    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      this.misses++;
      return undefined;
    }
    
    // Cache hit - mark as most recently used by deleting and re-inserting
    this.cache.delete(key);
    this.cache.set(key, entry);
    this.hits++;
    
    return entry.value;
  }

  set(key, value) {
    // Evict LRU if at capacity
    if (this.cache.size >= this.capacity && !this.cache.has(key)) {
      const lruKey = this.cache.keys().next().value;
      this.cache.delete(lruKey);
    }
    
    const entry = {
      value,
      expiresAt: Date.now() + this.ttlMs
    };
    
    // Delete first to update position as most recently used
    this.cache.delete(key);
    this.cache.set(key, entry);
  }

  getStats() {
    const totalRequests = this.hits + this.misses;
    const hitRatio = totalRequests > 0 ? (this.hits / totalRequests) * 100 : 0;
    
    return {
      hits: this.hits,
      misses: this.misses,
      size: this.cache.size,
      capacity: this.capacity,
      hitRatio: hitRatio.toFixed(2) + '%'
    };
  }

  updateCapacity(newCapacity) {
    // Evict LRU entries if new capacity is smaller than current size
    while (this.cache.size > newCapacity) {
      const lruKey = this.cache.keys().next().value;
      this.cache.delete(lruKey);
    }
    this.capacity = newCapacity;
  }
}

module.exports = LRUCache;
