# AI-Driven Geo-Distributed CDN Simulator & Optimization

A simulation of how real content-delivery networks route requests, cache media at the edge, and optimize facility placement. This project includes an **Equity- and Energy-Aware CDN Facility Location Optimizer** comparing conventional commercial PoP placement against rural-equity-aware architectures.

---

## 🔬 AI-Driven PoP Optimization & Equity Research (Milestones 1–3)

### The Research Problem
Commercial CDNs prioritize pure traffic-volume density, concentrating Points of Presence (PoPs) in major Tier-1 metropolitan hubs where 80%+ of demand originates. This creates an **Urban-Rural Latency Gap**, leaving rural and hinterland users with significantly higher network latency, increased packet drops, and degraded quality of experience (QoE).

### Algorithmic Approach
Rather than hardcoding recommendations, the placement engine implements a **multi-objective facility-location algorithm** evaluating candidate PoP sites:

1. **Conventional Baseline Strategy (Profit / Demand-Weighted)**:
   $$\min_{S \subseteq C, |S|=k} \sum_{j \in \text{Regions}} w_j \cdot d(j, S)$$
   *Concentrates PoPs exclusively in high-density urban corridors (e.g. Delhi, Mumbai).*

2. **Proposed Strategy (Equity-, Cost- & Energy-Aware)**:
   $$\min_{S \subseteq C, |S|=k, \text{Cost}(S) \le B} \left[ (1 - \alpha) \cdot \overline{D}_{\text{demand}}(S) + \alpha \cdot \overline{D}_{\text{rural}}(S) + \beta \cdot \text{MaxRuralDistance}(S) + \lambda \cdot \text{Cost}(S) \right]$$
   *Trades off a slight (~1ms) increase in urban latency to drastically slash rural latency and compress the Urban-Rural Latency Gap by 40–50%.*

3. **Infeasible Constraint Handling**:
   Strictly validates budget and capacity boundaries (e.g. explaining minimum required capital if $B < B_{\min}$ or $k < 1$) rather than silently violating constraints.

---

## 📊 Transparent Evaluation Metrics
Evaluated on reproducible workloads with fixed random seed (`seed = 42`):
- **Average & P95 Latency**: Total latency distribution percentiles.
- **Urban-Rural Latency Gap**: $\overline{\text{Latency}}_{\text{rural}} - \overline{\text{Latency}}_{\text{urban}}$.
- **Cache Hit Ratio & Origin Request Ratio**: LRU cache performance.
- **PoP Utilization**: Request distribution share across deployed nodes.
- **Rural Coverage**: Share of rural requests delivered under $\le 40\,\text{ms}$.
- **Estimated Energy & Capex**: Parametric idle power + dynamic processing energy.

---

## ⚠️ Important Research Limitations
- **Geographical Distance Proxy**: Fiber propagation is modeled as an empirical proxy ($\approx 5\,\mu\text{s/km}$ RTT + switching overhead); it does not simulate BGP inter-AS routing or peering congestion.
- **Synthetic Data Disclaimer**: Demand weights, candidate setup costs, and base power ratings are synthetic models for reproducible benchmarks, not production telecommunications billing.
- **Equity Trade-off**: Improving rural coverage requires capital expenditure or minor latency trade-offs in urban zones.

---

# Running Tests

Run the complete 12-test suite covering distance formulas, constraint validations, infeasibility handling, strategy comparison, and reproducible workloads:

```bash
node --test router/test/cdn-optimization.test.js
```

---

# What this demonstrates

- **Geo-based routing** — the router calculates real distance (haversine formula) between a viewer's city and each of three edge servers, and picks the nearest one currently healthy.

- **A hand-written LRU cache with TTL on every edge node** — no cache library used. O(1) get/set backed by a Map, with least-recently-used eviction once capacity is exceeded.

- **Live health monitoring and automatic failover** — a node can be manually marked "down" from the dashboard, and the router detects it and reroutes to the next-nearest healthy node, no restart or redeploy needed to see it happen.

- **A runtime-adjustable cache capacity control**, so eviction can be proven on screen — lower a node's capacity, request 4 distinct items, and watch the first one get evicted.

- **Real-time updates via Socket.IO** — every routing decision streams live to the dashboard's per-node stats and a detailed request log.

---

# How it works

1. A viewer picks a show and a city on the dashboard and hits Play.

2. The router computes the haversine distance from that city to all three edge nodes (Delhi, Bangalore, Mumbai) and filters out any currently unhealthy ones.

3. The request goes to the nearest healthy edge node.

4. That node checks its own cache:
   - **HIT** returns instantly.
   - **MISS** fetches from the origin server, stores a copy with a TTL, and returns it — noticeably slower the first time.

5. If the chosen node fails to respond, the router immediately retries the next-nearest healthy node and marks the response as a failover.

6. Every step streams live to the dashboard — node health, hit ratio, cache size, and a request log with nine columns:

- Time
- Content
- Viewer
- Selected Edge
- Cache
- Origin
- Distance
- Latency
- Failover

> Cities in the picker (Noida, Gurugram, Faridabad, Mysore, Tumkur, Hosur, Thane, Navi Mumbai, Pune) deliberately don't share a name with any edge node — the routing decision is genuinely computed by the algorithm, not implied by matching names.

---

# Architecture

```text
                         ┌──────────────────┐
                         │  Origin Server   │
                         │ (source content) │
                         └────────▲─────────┘
                                  │ (on cache miss)
                    ┌─────────────┼─────────────┐
                    │             │             │
              ┌─────▼────┐  ┌─────▼────┐  ┌─────▼────┐
              │  Delhi   │  │Bangalore │  │  Mumbai  │
              │ edge node│  │edge node │  │edge node │
              │ (LRU+TTL)│  │(LRU+TTL) │  │(LRU+TTL) │
              └─────▲────┘  └─────▲────┘  └─────▲────┘
                    │             │             │
                    └─────────────┼─────────────┘
                                  │
                          ┌───────▼───────┐
                          │     Router     │
                          │ (haversine +   │
                          │ health checks) │
                          └───────▲───────┘
                                  │
                          ┌───────▼───────┐
                          │   Dashboard    │
                          │ (React + Vite) │
                          └────────────────┘
```

---

# Design decisions

### Why haversine over simple distance math?

It accounts for the Earth's curvature, matching how real geo-routing systems reason about physical distance — an explainable, well-known formula rather than an approximation invented for this project.

### Why LRU over LFU?

LRU models real viewing behavior: content watched recently by nearby users is the most likely to be requested again soon. LFU would over-favor globally popular content and under-serve regionally popular content — exactly the case geo-caching exists to solve.

### Why nearest-healthy failover instead of round-robin?

It prioritizes the viewer's latency over even load distribution. A real trade-off, and one worth being able to discuss rather than assume is obviously correct — a production system might instead use graded health scores and load-aware routing.

### Why cities that don't match edge node names?

So the routing decision is visibly computed, not just a name coincidentally matching itself.

### Why a runtime-adjustable cache capacity control?

Eviction can't be demonstrated naturally when the cache is far larger than the content library — this makes it provable on screen in under a minute, instead of asking someone to trust the code.

---

# Real results (from actual testing on the deployed system)

- **Cache MISS (first request):** roughly 70-260ms, depending on the edge node and simulated network delay.

- **Cache HIT (repeat request, same content/city):** 1-3ms — a measured ~95-98% latency reduction.

- **Verified eviction directly:** at reduced capacity, a 4th distinct request correctly evicts the least-recently-used entry, confirmed by replaying it and seeing a MISS where a HIT would otherwise occur.

- **Verified failover directly:** manually marking the nearest node "down" causes the router to correctly reroute to the next-nearest healthy node, visibly flagged in the UI.

---

# Tech stack

**Backend**

- Node.js
- Express
- Socket.IO

**Frontend**

- React
- Vite
- Tailwind CSS

**Deployment**

- Render (5 web services + 1 static site)

---

# Verify the backend directly

Each service exposes its own health check, in case you want to confirm they're genuinely independent services rather than one app pretending to be five:

| Service | Health Endpoint |
|----------|-----------------|
| Origin server | https://origin-server-855w.onrender.com/health |
| Router | https://router-bhkr.onrender.com/health |
| Edge node (Delhi) | https://edge-node-delhi.onrender.com/health |
| Edge node (Bangalore) | https://edge-node-bangalore.onrender.com/health |
| Edge node (Mumbai) | https://edge-node-mumbai.onrender.com/health |

---

# Running locally

```bash
git clone https://github.com/VectorLiver/geo-distributed-cdn-simulator.git
cd geo-distributed-cdn-simulator
npm install
npm run dev
```

This starts all five backend services plus the dashboard from one command.

Visit the printed local dashboard URL (typically http://localhost:5173).

---

# API reference

| Service | Endpoint | Purpose |
|----------|----------|---------|
| Origin | GET /content/:id | Fetch a show by ID |
| Edge node | GET /content/:id | Serve from cache or fetch from origin |
| Edge node | GET /health | Health status |
| Edge node | GET /stats | Hit/miss counts, cache size |
| Edge node | POST /simulate/down / /simulate/up | Toggle simulated outage |
| Edge node | PATCH /admin/cache-capacity | Adjust LRU capacity at runtime |
| Router | POST /route | Main routing decision — {cityName, contentId} |
| Router | GET /health | Router health status |

---

# What I'd change for a real production version

- Persistent/shared caching (e.g. Redis) instead of in-memory per-node caches, so cache state survives a restart and can be shared across load-balanced instances.

- Authentication and rate limiting on public endpoints.

- Structured logging/metrics (e.g. Prometheus) instead of the current in-app stats.

- Consistent hashing for cache-key distribution at larger node counts, so adding or removing an edge node only reshuffles a fraction of cached keys instead of invalidating broadly — partially explored during development, not part of the primary routing path.

---

# About this project

Built as a portfolio project to demonstrate hands-on understanding of distributed systems concepts — geo-routing, caching strategy, health monitoring, and failover — through a from-scratch implementation, rather than configuring an existing CDN provider.


