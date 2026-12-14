'use strict';
/**
 * AliveRoute core GIS logic — pure functions, no I/O, fully testable.
 *
 * Course framing (Heywood, Cornelius & Carver, 4th ed.):
 *  - Ch. 6 Data analysis: reclassification of every risk factor to a common
 *    0-10 scale, buffering around reported hazards, map overlay of the risk
 *    layers, and network analysis (connectivity + Dijkstra) over the street
 *    graph.
 *  - Ch. 7 Analytical modelling: the street Risk Score is an index model —
 *    a weighted linear summation of the reclassified layers. Weights change
 *    with traveller profile, hour of day and rain, so it is a dynamic model.
 *  - Ch. 8 Output: safest-vs-shortest comparison as decision support.
 *
 * This is a faithful port of the logic embedded in the original frontend,
 * so the API and the offline GitHub Pages demo return identical routes.
 */
const { PLACES, STREETS, PROFILES, FACTOR_LABELS } = require('./data');

const placeById = new Map(PLACES.map((p) => [p.id, p]));

function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Heat multiplier: peaks at 13:00, near zero at night. */
function heatFactor(hour) {
  const d = Math.abs(hour - 13);
  return Math.max(0.05, 1.25 - d * 0.16);
}

/** Darkness multiplier: peaks at midnight, low at midday. */
function darkFactor(hour) {
  const d = Math.min(Math.abs(hour - 0), Math.abs(hour - 24));
  if (hour >= 7 && hour <= 17) return 0.12;
  return Math.max(0.35, 1.3 - d * 0.11);
}

/** Risk attributes of a street after time-of-day / weather adjustment. */
function effectiveRisk(street, hour, rain) {
  const r = { ...street.risk };
  r.heat = Math.min(10, r.heat * heatFactor(hour));
  r.dark = Math.min(10, r.dark * darkFactor(hour));
  if (rain) r.flood = Math.min(10, r.flood * 1.6 + 1);
  return r;
}

/**
 * Weighted-overlay Risk Score for one street, 0..100, for a profile at an
 * hour. Map algebra:  Risk = 10 * SUM(w_i * layer_i) / SUM(w_i).
 * Hard constraints sit on top of the index model: a street a wheelchair
 * cannot use, or a flooded street in the rain, is effectively closed.
 */
function streetRiskScore(street, profileKey, hour, rain) {
  const w = PROFILES[profileKey].w;
  const r = effectiveRisk(street, hour, rain);
  let sum = 0;
  let wsum = 0;
  for (const k of Object.keys(w)) {
    sum += w[k] * r[k];
    wsum += w[k];
  }
  let score = (sum / wsum) * 10;
  if (profileKey === 'wheelchair' && street.risk.access >= 8) score = Math.max(score, 96);
  if (rain && street.risk.flood >= 7) score = Math.max(score, 94);
  return Math.round(score * 10) / 10;
}

/** The factor contributing most to a street's risk for this profile. */
function topFactor(street, profileKey, hour, rain) {
  const w = PROFILES[profileKey].w;
  const r = effectiveRisk(street, hour, rain);
  let best = null;
  let bestVal = -1;
  for (const k of Object.keys(w)) {
    const v = w[k] * r[k];
    if (v > bestVal) {
      bestVal = v;
      best = k;
    }
  }
  return best;
}

/**
 * Buffering (Ch. 6): a community hazard report raises the matching risk
 * attribute on every street whose midpoint lies within a 400 m buffer.
 * Returns a new street list; the seed data is never mutated.
 */
function applyHazards(streets, hazards) {
  const copy = streets.map((e) => ({ ...e, risk: { ...e.risk } }));
  for (const h of hazards || []) {
    for (const e of copy) {
      const na = placeById.get(e.a);
      const nb = placeById.get(e.b);
      const mid = { lat: (na.lat + nb.lat) / 2, lng: (na.lng + nb.lng) / 2 };
      if (haversineKm(mid, h) <= 0.4) {
        e.risk[h.type] = Math.min(10, e.risk[h.type] + 4.5);
      }
    }
  }
  return copy;
}

/**
 * Dijkstra over the street network. mode 'shortest' minimises distance;
 * mode 'safest' minimises distance x risk impedance, so a slightly longer
 * street is chosen when it is much safer.
 */
function dijkstra(streets, originId, destId, profileKey, hour, rain, mode) {
  const adj = new Map();
  const link = (from, entry) => {
    if (!adj.has(from)) adj.set(from, []);
    adj.get(from).push(entry);
  };
  for (const e of streets) {
    const dist = haversineKm(placeById.get(e.a), placeById.get(e.b));
    const risk = streetRiskScore(e, profileKey, hour, rain);
    const cost = mode === 'safest' ? dist * (1 + 9 * Math.pow(risk / 100, 2)) : dist;
    link(e.a, { to: e.b, street: e, dist, risk, cost });
    link(e.b, { to: e.a, street: e, dist, risk, cost });
  }

  const dist = new Map(PLACES.map((p) => [p.id, Infinity]));
  const prev = new Map();
  const visited = new Set();
  dist.set(originId, 0);

  for (;;) {
    let u = null;
    let best = Infinity;
    for (const [id, d] of dist) {
      if (!visited.has(id) && d < best) {
        best = d;
        u = id;
      }
    }
    if (u === null || u === destId) break;
    visited.add(u);
    for (const l of adj.get(u) || []) {
      const nd = dist.get(u) + l.cost;
      if (nd < dist.get(l.to)) {
        dist.set(l.to, nd);
        prev.set(l.to, { from: u, link: l });
      }
    }
  }
  if (dist.get(destId) === Infinity) return null;

  const path = [];
  const links = [];
  let cur = destId;
  while (cur !== originId) {
    path.unshift(cur);
    links.unshift(prev.get(cur).link);
    cur = prev.get(cur).from;
  }
  path.unshift(originId);

  let totalDist = 0;
  let riskWeighted = 0;
  for (const l of links) {
    totalDist += l.dist;
    riskWeighted += l.risk * l.dist;
  }
  return {
    path,
    links,
    distanceKm: Math.round(totalDist * 100) / 100,
    minutes: Math.round((totalDist / PROFILES[profileKey].speed) * 60),
    riskScore: Math.round((riskWeighted / totalDist) * 10) / 10,
  };
}

/** Shape a raw Dijkstra result for the API (GeoJSON geometry included). */
function presentRoute(route) {
  if (!route) return null;
  return {
    path: route.path,
    places: route.path.map((id) => placeById.get(id).name),
    streets: route.links.map((l) => l.street.name),
    distanceKm: route.distanceKm,
    minutes: route.minutes,
    riskScore: route.riskScore,
    geometry: {
      type: 'LineString',
      coordinates: route.path.map((id) => {
        const p = placeById.get(id);
        return [p.lng, p.lat];
      }),
    },
  };
}

/**
 * Full safest-vs-shortest computation with a human-readable explanation:
 * which streets were avoided (and their main danger) and which were chosen.
 */
function computeRoutes({ from, to, profile, hour, rain, hazards = [] }) {
  const streets = applyHazards(STREETS, hazards);
  const safest = dijkstra(streets, from, to, profile, hour, rain, 'safest');
  const shortest = dijkstra(streets, from, to, profile, hour, rain, 'shortest');

  const safeIds = new Set((safest ? safest.links : []).map((l) => l.street.id));
  const avoided = (shortest ? shortest.links : [])
    .filter((l) => !safeIds.has(l.street.id))
    .map((l) => {
      const factor = topFactor(l.street, profile, hour, rain);
      return {
        streetId: l.street.id,
        name: l.street.name,
        factor,
        mainDanger: FACTOR_LABELS[factor],
        risk: Math.round(l.risk),
      };
    });
  const chosen = (safest ? safest.links : []).slice(0, 3).map((l) => ({
    streetId: l.street.id,
    name: l.street.name,
    risk: Math.round(l.risk),
  }));

  const riskReductionPercent =
    safest && shortest && shortest.riskScore > 0
      ? Math.max(0, Math.round((1 - safest.riskScore / shortest.riskScore) * 100))
      : 0;
  const extraMetres =
    safest && shortest
      ? Math.max(0, Math.round((safest.distanceKm - shortest.distanceKm) * 1000))
      : 0;

  return {
    from,
    to,
    profile,
    hour,
    rain: Boolean(rain),
    safest: presentRoute(safest),
    shortest: presentRoute(shortest),
    riskReductionPercent,
    extraMetres,
    explanation: { avoided, chosen, hazardsApplied: hazards.length },
  };
}

module.exports = {
  haversineKm,
  heatFactor,
  darkFactor,
  effectiveRisk,
  streetRiskScore,
  topFactor,
  applyHazards,
  dijkstra,
  computeRoutes,
};
