/**
 * SYNTHETIC RESEARCH DATASET:
 * Candidate Point of Presence (PoP) locations and Regional Demand Profiles.
 * 
 * DISCLAIMER:
 * This dataset contains synthetic modeling values (demand weights, deployment costs,
 * and base power metrics) generated with fixed random seeds for reproducible academic
 * evaluation of CDN facility-location algorithms. These figures do not represent
 * proprietary commercial CDN contracts or field-measured telecommunications billing.
 */

const SYNTHETIC_DATASET = {
  metadata: {
    isSynthetic: true,
    version: '1.0.0',
    randomSeed: 42,
    generatedAt: '2026-11-27T00:00:00Z',
    description: '14 Indian regional demand nodes (6 Urban, 8 Rural) and 8 Candidate PoP locations',
    unitDefinitions: {
      distance: 'kilometers (km)',
      setupCost: 'USD ($)',
      demandWeight: 'Normalized fraction of total requests (sums to 1.0)',
      basePower: 'Kilowatts (kW) idle per PoP',
      energyPerRequest: '0.0001 kWh per request processed'
    }
  },

  // Candidate sites from which the optimizer can choose PoPs
  candidatePoPs: [
    {
      id: 'cand-delhi',
      name: 'Delhi-NCR PoP',
      region: 'North',
      lat: 28.6139,
      lng: 77.2090,
      setupCostUsd: 45000,
      basePowerKw: 18.0,
      maxCapacityReqSec: 8000,
      description: 'Major Tier-1 interconnection hub (high cost, high power)'
    },
    {
      id: 'cand-mumbai',
      name: 'Mumbai PoP',
      region: 'West',
      lat: 19.0760,
      lng: 72.8777,
      setupCostUsd: 50000,
      basePowerKw: 20.0,
      maxCapacityReqSec: 9000,
      description: 'Subsea cable landing station hub (highest cost, max bandwidth)'
    },
    {
      id: 'cand-bangalore',
      name: 'Bengaluru PoP',
      region: 'South',
      lat: 12.9716,
      lng: 77.5946,
      setupCostUsd: 42000,
      basePowerKw: 16.0,
      maxCapacityReqSec: 7500,
      description: 'Southern tech hub interconnection node'
    },
    {
      id: 'cand-kolkata',
      name: 'Kolkata PoP',
      region: 'East',
      lat: 22.5726,
      lng: 88.3639,
      setupCostUsd: 35000,
      basePowerKw: 14.0,
      maxCapacityReqSec: 6000,
      description: 'Eastern regional gateway'
    },
    {
      id: 'cand-hyderabad',
      name: 'Hyderabad PoP',
      region: 'South-Central',
      lat: 17.3850,
      lng: 78.4867,
      setupCostUsd: 38000,
      basePowerKw: 15.0,
      maxCapacityReqSec: 6500,
      description: 'Central data center corridor'
    },
    {
      id: 'cand-lucknow',
      name: 'Lucknow PoP',
      region: 'North-Central (Hinterland)',
      lat: 26.8467,
      lng: 80.9462,
      setupCostUsd: 26000,
      basePowerKw: 11.0,
      maxCapacityReqSec: 4500,
      description: 'Hinterland regional PoP bridging Northern rural belts'
    },
    {
      id: 'cand-nagpur',
      name: 'Nagpur PoP',
      region: 'Central',
      lat: 21.1458,
      lng: 79.0882,
      setupCostUsd: 24000,
      basePowerKw: 10.0,
      maxCapacityReqSec: 4000,
      description: 'Geographical center node reducing interior transit latencies'
    },
    {
      id: 'cand-guwahati',
      name: 'Guwahati PoP',
      region: 'North-East',
      lat: 26.1445,
      lng: 91.7362,
      setupCostUsd: 28000,
      basePowerKw: 11.5,
      maxCapacityReqSec: 3500,
      description: 'North-East gateway PoP for high-isolation peripheral regions'
    }
  ],

  // Demand Regions (Clients) with classification and demand weights
  demandRegions: [
    // 6 Urban Demand Centers (high traffic density, ~86% total demand)
    {
      id: 'reg-noida',
      name: 'Noida',
      type: 'urban',
      lat: 28.5355,
      lng: 77.3910,
      demandWeight: 0.17,
      description: 'High-density IT / residential urban center (NCR)'
    },
    {
      id: 'reg-gurugram',
      name: 'Gurugram',
      type: 'urban',
      lat: 28.4595,
      lng: 77.0266,
      demandWeight: 0.16,
      description: 'High-density corporate / commercial hub (NCR)'
    },
    {
      id: 'reg-navi-mumbai',
      name: 'Navi Mumbai',
      type: 'urban',
      lat: 19.0330,
      lng: 73.0297,
      demandWeight: 0.18,
      description: 'Urban metro corridor (Western zone)'
    },
    {
      id: 'reg-pune',
      name: 'Pune',
      type: 'urban',
      lat: 18.5204,
      lng: 73.8567,
      demandWeight: 0.14,
      description: 'Urban automotive & software industrial hub'
    },
    {
      id: 'reg-hosur',
      name: 'Hosur',
      type: 'urban',
      lat: 12.7409,
      lng: 77.8253,
      demandWeight: 0.11,
      description: 'Suburban industrial hub adjacent to Bengaluru'
    },
    {
      id: 'reg-howrah',
      name: 'Howrah',
      type: 'urban',
      lat: 22.5958,
      lng: 88.2636,
      demandWeight: 0.10,
      description: 'High-density Eastern commercial urban district'
    },

    // 8 Rural & Underserved Hinterland Regions (low volume per region, ~14% total, high isolation)
    {
      id: 'reg-gorakhpur-rural',
      name: 'Gorakhpur Rural',
      type: 'rural',
      lat: 26.7606,
      lng: 83.3732,
      demandWeight: 0.025,
      description: 'Eastern Uttar Pradesh agricultural cluster'
    },
    {
      id: 'reg-basti-rural',
      name: 'Basti Rural',
      type: 'rural',
      lat: 26.8020,
      lng: 82.7627,
      demandWeight: 0.020,
      description: 'North-Central rural farming community'
    },
    {
      id: 'reg-ratnagiri-rural',
      name: 'Ratnagiri Rural',
      type: 'rural',
      lat: 16.9902,
      lng: 73.3120,
      demandWeight: 0.020,
      description: 'Coastal Konkan rural belt (distant from Mumbai core)'
    },
    {
      id: 'reg-tumkur-rural',
      name: 'Tumkur Rural',
      type: 'rural',
      lat: 13.3379,
      lng: 77.1173,
      demandWeight: 0.025,
      description: 'Southern semi-arid rural farming community'
    },
    {
      id: 'reg-mysore-periphery',
      name: 'Mysore Periphery',
      type: 'rural',
      lat: 12.2958,
      lng: 76.6394,
      demandWeight: 0.020,
      description: 'Southern agrarian plateau district'
    },
    {
      id: 'reg-koraput-rural',
      name: 'Koraput Rural',
      type: 'rural',
      lat: 18.8135,
      lng: 82.7126,
      demandWeight: 0.010,
      description: 'Odisha Southern tribal & hilly district (isolated connectivity)'
    },
    {
      id: 'reg-tezpur-rural',
      name: 'Tezpur Rural',
      type: 'rural',
      lat: 26.6528,
      lng: 92.7926,
      demandWeight: 0.015,
      description: 'Assam North bank rural tea garden belt'
    },
    {
      id: 'reg-bastar-rural',
      name: 'Bastar Rural',
      type: 'rural',
      lat: 19.0740,
      lng: 81.9570,
      demandWeight: 0.005,
      description: 'Central forested tribal region with sparse cellular access'
    }
  ]
};

// Validate that demand weights sum close to 1.0
const sumWeights = SYNTHETIC_DATASET.demandRegions.reduce((sum, r) => sum + r.demandWeight, 0);
if (Math.abs(sumWeights - 1.0) > 0.001) {
  console.warn(`[Synthetic Dataset] Demand weights do not sum to 1.0 (Sum: ${sumWeights.toFixed(4)})`);
}

module.exports = SYNTHETIC_DATASET;
