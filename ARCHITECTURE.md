# Architecture Design Decisions

## Feature 1: Origin Server and Edge Node Separation

**Design Decision:** Why separate origin vs. edge as distinct services from day one?

This separation mirrors real CDN architecture where the origin server serves as the single source of truth for content, while edge nodes are disposable, scalable caching layers. This architectural decision affects everything downstream:

- **Scalability**: Edge nodes can be horizontally scaled independently of the origin. We can spin up hundreds of edge nodes in different geographic regions without touching the origin infrastructure.
- **Fault Isolation**: If an edge node fails, it can be replaced without affecting the origin or other edge nodes. The origin remains protected from cascading failures.
- **Caching Strategy**: Having distinct services allows us to implement sophisticated caching logic at the edge (LRU, TTL, etc.) without modifying the origin's content serving logic.
- **Traffic Patterns**: In production, origins typically handle only cache-miss traffic (a fraction of total requests), while edges handle the majority of user requests. This separation sets up that traffic pattern from the start.
- **Deployment Independence**: Edge nodes can be deployed closer to users (edge data centers) while the origin might sit in a central data center. The service boundaries enable this geographic distribution.

This separation isn't just organizational—it's foundational to how CDNs achieve low latency and high availability at scale.

## Feature 2: LRU Cache with TTL

**Design Decision:** Why LRU over LFU or plain TTL-only?

I chose LRU (Least Recently Used) eviction because it approximates the real-world behavior that "recently requested content stays close to users"—which is exactly what CDNs optimize for. Most content access patterns exhibit temporal locality: if someone requested a piece of content recently, they or others nearby are likely to request it again soon.

- **LRU vs. LFU**: LFU (Least Frequently Used) would require tracking access frequency over time, which adds complexity and can suffer from "cache pollution" where old popular items dominate the cache even after they're no longer relevant. LRU's recency bias adapts faster to changing content popularity.
- **LRU vs. TTL-only**: TTL-only eviction would expire content based purely on age, regardless of how often it's accessed. Combining LRU with TTL gives us the best of both: frequently-accessed content stays cached (LRU), while stale content is still evicted (TTL).
- **O(1) Complexity**: The implementation uses JavaScript's Map, which preserves insertion order and provides O(1) get/set operations. This matters at request-time scale—every cache operation adds latency to user requests, so constant-time complexity is non-negotiable.

The hand-rolled implementation (rather than using an npm library) demonstrates understanding of the underlying data structure trade-offs and keeps the dependency surface minimal.

## Feature 3: Distance-Based Routing

**Design Decision:** Why distance-based routing alone is naive

The router currently selects edge nodes based purely on geographic distance using the Haversine formula. While this is a reasonable starting point—geographic proximity is a good proxy for network latency—it's fundamentally naive for production systems:

- **No Load Awareness**: The nearest node might be overloaded while a slightly farther node has spare capacity. Distance-based routing doesn't account for current load, request queue depth, or response times.
- **No Health Awareness**: A nearby node might be degraded or completely down. The current implementation would still route to it, causing failed requests. This is why Feature 4 adds health monitoring and failover.
- **Network Topology Blindness**: Geographic distance doesn't always correlate with network latency. Two points might be geographically close but connected via a congested or circuitous network path.
- **Static Configuration**: The edge node list is hardcoded. Real CDNs use dynamic service discovery to handle nodes joining/leaving the network.

This simple distance-based approach sets up the motivation for the next feature: health-aware routing with automatic failover. In production, I'd use weighted routing considering distance, load, and health—potentially with techniques like least-connections scheduling or active latency probing.

## Feature 4: Health Monitoring and Failover

**Design Decision:** Failover strategy trade-offs

The failover strategy uses "nearest-healthy" routing: sort nodes by distance, then walk the list and pick the first healthy node. On request failure, mark the node unhealthy and retry with the next-nearest. This approach prioritizes low latency (nearest nodes first) while maintaining availability (skip unhealthy nodes).

The key trade-off: nearest-healthy can concentrate traffic on a subset of nodes if the nearest ones are consistently unhealthy, potentially overloading them. An alternative would be round-robin across all healthy nodes, which distributes load better but may increase average latency. With real traffic volume, I'd implement weighted routing that considers both distance and current load—using metrics like request queue depth, CPU usage, and active connections to dynamically adjust routing weights. The current binary health check (healthy/unhealthy) is a simplification; production systems use graded health scores to make more nuanced routing decisions.

## Feature 5: Metrics Dashboard Design

**Design Decision:** Why a "monitoring console" aesthetic over a generic dashboard template

The dashboard uses a Network Operations Center (NOC) aesthetic—dark backgrounds, monospace fonts for data, dense information layout—rather than a generic "AI dashboard" template. This choice serves both functional and narrative purposes:

- **Operational Authenticity**: Real infra teams use monitoring consoles that prioritize information density and readability over visual polish. The pink-toned color palette, while stylized, maintains clear signal differentiation (hot magenta for healthy, soft rose for warnings, deep wine for critical) that's instantly scannable.
- **Monospace for Metrics**: Every number—latency, hit ratios, request counts—renders in JetBrains Mono. This isn't just style; monospace fonts align numerically, making live-updating data easier to scan and compare. When values change rapidly (as they do in a real CDN), aligned columns help operators spot anomalies instantly.
- **No Hero/Marketing**: This is an internal tool, not a landing page. Omitting hero sections and marketing copy keeps the focus on operational data—the way actual monitoring tools work.

The design tells a story: this is a system built by someone who understands how real infrastructure is monitored, not someone applying a dashboard template.

## Feature 6: Live Animated Network Map

**Design Decision:** Why a live animated map rather than only numeric stats

The NetworkMap visualization shows requests flowing between clients and edge nodes in real-time, with colored pulses indicating cache hits (hot magenta), cache misses (soft rose), and failovers (deep wine). This visual approach communicates something that numbers alone cannot: the spatial and temporal behavior of a distributed system.

- **Spatial Intuition**: CDNs are fundamentally geographic systems. Seeing requests "travel" from clients to specific nodes builds intuition for how distance-based routing works. A latency chart might say "45ms average," but watching pulses traverse different paths makes it obvious why certain routes are faster.
- **System State at a Glance**: When a node goes down, you see it immediately—the pulses stop flowing to that location and redirect elsewhere. This is faster than scanning a table of health statuses or parsing latency charts.
- **Anomaly Detection**: Patterns jump out visually. If all traffic suddenly routes to one node, or if failover pulses (deep wine) appear frequently, you notice instantly. Numeric logs require active parsing to spot the same patterns.
- **Interview Story**: This is the signature element—a recruiter will remember the animated map from a 30-second glance at the README GIF. It demonstrates an understanding that distributed systems are spatial, not just computational.

Real NOCs use similar visualizations (traffic heatmaps, route animations) because humans process spatial patterns faster than tabular data. This isn't eye candy—it's how operators actually understand complex distributed systems at scale.

## Feature 7: Load Simulator with Weighted Traffic

**Design Decision:** Why weighted random locations rather than uniform

The load simulator uses weighted random selection for client locations—Delhi appears 30% of the time, Mumbai 25%, Bangalore 20%, and smaller cities progressively less often. This mirrors real-world traffic distribution rather than using uniform random selection.

- **Realistic Traffic Patterns**: Real traffic isn't evenly distributed across geography. Population centers, economic hubs, and regions with better infrastructure generate disproportionate traffic. Weighted selection makes the cache hit ratio numbers meaningful—if traffic were uniform, every node would get similar cache patterns regardless of routing logic.
- **Cache Behavior Validation**: With weighted traffic, we can observe how the CDN handles "hot" regions. Delhi generating 30% of traffic will have different cache dynamics than Lucknow at 2%. This validates whether the routing and caching logic actually optimize for real traffic patterns.
- **Edge Case Testing**: The long-tail distribution (many cities with low weights) tests how the system handles infrequent requests. Do edge nodes cache content from low-traffic regions, or does it get evicted too quickly? This only shows up with non-uniform traffic.
- **Benchmark Credibility**: When reporting "85% hit ratio at steady state," that number means something if the traffic pattern resembles reality. With uniform traffic, the ratio would be artificially high since all nodes would see identical request patterns.

Uniform random is easier to implement but produces misleading benchmarks. Weighted selection requires more thought but generates results that actually predict production behavior.

## Feature 8: Consistent Hashing

**Design Decision:** Why consistent hashing bounds cache invalidation to ~1/N of keys

Consistent hashing maps both content keys and cache nodes to a hash ring, ensuring that when a node is added or removed, only the keys mapped to neighboring nodes are redistributed. This is a fundamental improvement over naive modulo hashing, where adding or removing a node invalidates nearly the entire cache.

- **Minimal Cache Disruption**: With N nodes, consistent hashing redistributes approximately 1/N of keys when a node changes. For 4 nodes, adding one reshuffles ~25% of keys instead of 100%. This is critical for CDNs where cache misses are expensive—each miss means a round-trip to the origin server.
- **Virtual Nodes for Distribution**: The implementation uses 100 virtual nodes per physical node to ensure even key distribution across the hash ring. Without virtual nodes, a small number of physical nodes could end up responsible for disproportionately large key ranges due to hash collisions.
- **Graceful Scaling**: Real CDNs continuously add and remove nodes for capacity planning, maintenance, or failure recovery. Consistent hashing makes these operations non-disruptive—most cached content stays on its existing node, minimizing origin load during topology changes.
- **Content-Based Routing**: The `/route-by-key` endpoint demonstrates content-based routing where specific content always maps to the same node (modulo topology changes). This is useful for cache warming strategies and ensuring popular content is predictably distributed.

This is a classic system design interview topic because it solves a real problem: dynamic distributed systems need to scale without massive cache invalidation storms. The demo script shows exactly this—adding a 4th node moves only ~25% of keys versus 100% with modulo hashing.
