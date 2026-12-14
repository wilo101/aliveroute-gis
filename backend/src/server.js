'use strict';
/**
 * AliveRoute REST API — Node.js built-ins only (node:http + node:sqlite).
 *
 *   GET    /api/health          service status
 *   GET    /api/places          GeoJSON points (places / safe places)
 *   GET    /api/streets         GeoJSON lines (streets + risk attributes)
 *   GET    /api/profiles        traveller profiles and model weights
 *   POST   /api/route           safest vs shortest route + explanation
 *   GET    /api/hazards         community hazard reports
 *   POST   /api/hazards         report a hazard (buffers nearby risk)
 *   DELETE /api/hazards/:id     remove a hazard report
 *   GET    /api/stats           network summary statistics
 *
 * The server also serves ../frontend as static files when present, so one
 * process can host the whole demo same-origin. On GitHub Pages only the
 * frontend is published and it falls back to identical local routing.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { PLACES, STREETS, PROFILES, FACTORS } = require('./data');
const { computeRoutes, streetRiskScore } = require('./routing');
const { openStore } = require('./store');

const MAX_BODY_BYTES = 64 * 1024;
const placeIds = new Set(PLACES.map((p) => p.id));
const placeById = new Map(PLACES.map((p) => [p.id, p]));

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
  });
  res.end(payload);
}

function sendError(res, status, code, message, details) {
  sendJson(res, status, { error: { code, message, ...(details ? { details } : {}) } });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body too large'), { status: 413, code: 'body_too_large' }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8').trim();
      if (!text) return resolve({});
      try {
        resolve(JSON.parse(text));
      } catch {
        reject(Object.assign(new Error('Request body is not valid JSON'), { status: 400, code: 'invalid_json' }));
      }
    });
    req.on('error', reject);
  });
}

/** Collect validation problems; returns [] when the input is acceptable. */
function validateRouteInput(body) {
  const problems = [];
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return ['body must be a JSON object'];
  }
  if (!placeIds.has(body.from)) problems.push(`from must be a known place id (${[...placeIds].join(', ')})`);
  if (!placeIds.has(body.to)) problems.push('to must be a known place id');
  if (body.from && body.from === body.to) problems.push('from and to must be different places');
  if (!Object.prototype.hasOwnProperty.call(PROFILES, body.profile)) {
    problems.push(`profile must be one of: ${Object.keys(PROFILES).join(', ')}`);
  }
  if (!Number.isInteger(body.hour) || body.hour < 0 || body.hour > 23) {
    problems.push('hour must be an integer between 0 and 23');
  }
  if (body.rain !== undefined && typeof body.rain !== 'boolean') {
    problems.push('rain must be a boolean');
  }
  return problems;
}

function validateHazardInput(body) {
  const problems = [];
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return ['body must be a JSON object'];
  }
  if (typeof body.lat !== 'number' || !Number.isFinite(body.lat) || body.lat < -90 || body.lat > 90) {
    problems.push('lat must be a number between -90 and 90');
  }
  if (typeof body.lng !== 'number' || !Number.isFinite(body.lng) || body.lng < -180 || body.lng > 180) {
    problems.push('lng must be a number between -180 and 180');
  }
  if (!FACTORS.includes(body.type)) {
    problems.push(`type must be one of: ${FACTORS.join(', ')}`);
  }
  if (body.note !== undefined && (typeof body.note !== 'string' || body.note.length > 200)) {
    problems.push('note must be a string of at most 200 characters');
  }
  return problems;
}

function placesGeoJson() {
  return {
    type: 'FeatureCollection',
    features: PLACES.map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: { id: p.id, name: p.name, safe: p.safe || null },
    })),
  };
}

function streetsGeoJson() {
  return {
    type: 'FeatureCollection',
    features: STREETS.map((s) => {
      const a = placeById.get(s.a);
      const b = placeById.get(s.b);
      return {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: [[a.lng, a.lat], [b.lng, b.lat]] },
        properties: { id: s.id, name: s.name, from: s.a, to: s.b, risk: { ...s.risk } },
      };
    }),
  };
}

function stats(store) {
  const avgRisk = {};
  for (const f of FACTORS) {
    avgRisk[f] = Math.round((STREETS.reduce((sum, s) => sum + s.risk[f], 0) / STREETS.length) * 10) / 10;
  }
  const byStudentMidday = [...STREETS].sort(
    (x, y) => streetRiskScore(y, 'student', 14, false) - streetRiskScore(x, 'student', 14, false),
  );
  return {
    places: PLACES.length,
    streets: STREETS.length,
    safePlaces: PLACES.filter((p) => p.safe).length,
    profiles: Object.keys(PROFILES).length,
    hazards: store.countHazards(),
    averageRiskByFactor: avgRisk,
    mostDangerousStreetStudentMidday: {
      id: byStudentMidday[0].id,
      name: byStudentMidday[0].name,
      riskScore: streetRiskScore(byStudentMidday[0], 'student', 14, false),
    },
    dataNote: 'Prototype demo data, reclassified 0-10 per factor. Not real-world measurements.',
  };
}

const STATIC_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

function serveStatic(req, res, frontendDir, pathname) {
  if (!frontendDir || !fs.existsSync(frontendDir)) return false;
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = path.resolve(frontendDir, rel);
  if (!filePath.startsWith(path.resolve(frontendDir) + path.sep) && filePath !== path.join(path.resolve(frontendDir), 'index.html')) {
    return false;
  }
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return false;
  const type = STATIC_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

function createServer(options = {}) {
  const store = options.store || openStore(options.dbPath || ':memory:');
  const frontendDir =
    options.frontendDir !== undefined
      ? options.frontendDir
      : path.resolve(__dirname, '..', '..', 'frontend');
  const log = options.log || ((line) => console.log(line));

  const server = http.createServer(async (req, res) => {
    const started = Date.now();
    res.on('finish', () => log(`${req.method} ${req.url} ${res.statusCode} ${Date.now() - started}ms`));

    // CORS: the GitHub Pages frontend may call a separately hosted API.
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }

    let pathname;
    try {
      pathname = new URL(req.url, 'http://localhost').pathname;
    } catch {
      return sendError(res, 400, 'bad_url', 'Malformed request URL');
    }

    try {
      if (pathname === '/api/health' && req.method === 'GET') {
        return sendJson(res, 200, {
          status: 'ok',
          service: 'aliveroute-api',
          version: '1.0.0',
          places: PLACES.length,
          streets: STREETS.length,
          hazards: store.countHazards(),
        });
      }
      if (pathname === '/api/places' && req.method === 'GET') return sendJson(res, 200, placesGeoJson());
      if (pathname === '/api/streets' && req.method === 'GET') return sendJson(res, 200, streetsGeoJson());
      if (pathname === '/api/profiles' && req.method === 'GET') {
        return sendJson(res, 200, {
          profiles: Object.entries(PROFILES).map(([id, p]) => ({
            id,
            label: p.label,
            speedKmh: p.speed,
            weights: p.w,
          })),
        });
      }
      if (pathname === '/api/stats' && req.method === 'GET') return sendJson(res, 200, stats(store));

      if (pathname === '/api/route') {
        if (req.method !== 'POST') return sendError(res, 405, 'method_not_allowed', 'Use POST /api/route');
        const body = await readJsonBody(req);
        const problems = validateRouteInput(body);
        if (problems.length) {
          return sendError(res, 400, 'validation_error', 'Invalid route request', problems);
        }
        const result = computeRoutes({
          from: body.from,
          to: body.to,
          profile: body.profile,
          hour: body.hour,
          rain: body.rain === true,
          hazards: store.listHazards(),
        });
        return sendJson(res, 200, result);
      }

      if (pathname === '/api/hazards') {
        if (req.method === 'GET') return sendJson(res, 200, { hazards: store.listHazards() });
        if (req.method === 'POST') {
          const body = await readJsonBody(req);
          const problems = validateHazardInput(body);
          if (problems.length) {
            return sendError(res, 400, 'validation_error', 'Invalid hazard report', problems);
          }
          const hazard = store.addHazard({
            lat: body.lat,
            lng: body.lng,
            type: body.type,
            note: body.note || '',
          });
          return sendJson(res, 201, { hazard });
        }
        return sendError(res, 405, 'method_not_allowed', 'Use GET or POST /api/hazards');
      }

      const hazardMatch = pathname.match(/^\/api\/hazards\/(\d+)$/);
      if (hazardMatch) {
        if (req.method !== 'DELETE') return sendError(res, 405, 'method_not_allowed', 'Use DELETE /api/hazards/:id');
        const id = Number(hazardMatch[1]);
        if (!store.deleteHazard(id)) return sendError(res, 404, 'not_found', `No hazard with id ${id}`);
        return sendJson(res, 200, { deleted: id });
      }

      if (pathname.startsWith('/api/')) {
        return sendError(res, 404, 'not_found', `No such endpoint: ${req.method} ${pathname}`);
      }

      if (req.method === 'GET' && serveStatic(req, res, frontendDir, pathname)) return;
      return sendError(res, 404, 'not_found', `Not found: ${pathname}`);
    } catch (err) {
      if (err && err.status) return sendError(res, err.status, err.code || 'error', err.message);
      console.error(err);
      return sendError(res, 500, 'internal_error', 'Internal server error');
    }
  });

  server.aliverouteStore = store;
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  const dbPath =
    process.env.ALIVEROUTE_DB || path.resolve(__dirname, '..', 'data', 'aliveroute.db');
  const server = createServer({ dbPath });
  server.listen(port, () => {
    console.log(`AliveRoute API listening on http://localhost:${port}`);
    console.log(`  health:  http://localhost:${port}/api/health`);
    console.log(`  demo UI: http://localhost:${port}/ (if frontend/ is present)`);
  });
}

module.exports = { createServer, validateRouteInput, validateHazardInput };
