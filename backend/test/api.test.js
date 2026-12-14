'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../src/server');
const { openStore } = require('../src/store');

let server;
let base;
let dbPath;

before(async () => {
  dbPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'aliveroute-test-')), 'test.db');
  server = createServer({ dbPath, frontendDir: null, log: () => {} });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  server.aliverouteStore.close();
});

async function req(method, pathname, body) {
  const res = await fetch(base + pathname, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, json: text ? JSON.parse(text) : null };
}

const route = (overrides = {}) =>
  req('POST', '/api/route', {
    from: 'must',
    to: 'school',
    profile: 'student',
    hour: 14,
    rain: false,
    ...overrides,
  });

test('GET /api/health reports ok with network size', async () => {
  const { status, json } = await req('GET', '/api/health');
  assert.equal(status, 200);
  assert.equal(json.status, 'ok');
  assert.equal(json.places, 18);
  assert.equal(json.streets, 30);
});

test('GET /api/places returns a GeoJSON point FeatureCollection', async () => {
  const { status, json } = await req('GET', '/api/places');
  assert.equal(status, 200);
  assert.equal(json.type, 'FeatureCollection');
  assert.equal(json.features.length, 18);
  for (const f of json.features) {
    assert.equal(f.type, 'Feature');
    assert.equal(f.geometry.type, 'Point');
    assert.equal(f.geometry.coordinates.length, 2);
    assert.ok(f.properties.id && f.properties.name);
  }
  assert.ok(json.features.some((f) => f.properties.id === 'must' && f.properties.safe === 'university'));
});

test('GET /api/streets returns GeoJSON lines with 0-10 risk attributes', async () => {
  const { status, json } = await req('GET', '/api/streets');
  assert.equal(status, 200);
  assert.equal(json.type, 'FeatureCollection');
  assert.equal(json.features.length, 30);
  for (const f of json.features) {
    assert.equal(f.geometry.type, 'LineString');
    assert.equal(f.geometry.coordinates.length, 2);
    for (const factor of ['heat', 'dark', 'acc', 'flood', 'empty', 'access']) {
      const v = f.properties.risk[factor];
      assert.ok(typeof v === 'number' && v >= 0 && v <= 10, `${f.properties.name}.${factor}=${v}`);
    }
  }
});

test('GET /api/profiles lists the four traveller profiles with weights', async () => {
  const { status, json } = await req('GET', '/api/profiles');
  assert.equal(status, 200);
  assert.deepEqual(
    json.profiles.map((p) => p.id).sort(),
    ['elderly', 'student', 'wheelchair', 'woman'],
  );
  for (const p of json.profiles) assert.ok(p.speedKmh > 0 && p.weights.heat >= 0);
});

test('safest route has lower risk than shortest for all four profiles', async () => {
  const cases = [
    { profile: 'student', hour: 14 },
    { profile: 'woman', hour: 23 },
    { profile: 'elderly', hour: 14 },
    { profile: 'wheelchair', hour: 18 },
  ];
  for (const c of cases) {
    const { status, json } = await route(c);
    assert.equal(status, 200, c.profile);
    assert.ok(json.safest && json.shortest, c.profile);
    assert.ok(
      json.safest.riskScore < json.shortest.riskScore,
      `${c.profile}: safest ${json.safest.riskScore} !< shortest ${json.shortest.riskScore}`,
    );
    assert.equal(json.safest.path[0], 'must');
    assert.equal(json.safest.path[json.safest.path.length - 1], 'school');
    assert.equal(json.safest.geometry.type, 'LineString');
    assert.ok(json.explanation.avoided.length > 0, `${c.profile} explanation`);
    assert.ok(json.riskReductionPercent > 0);
  }
});

test('profile change changes the safest route (dynamic index model)', async () => {
  const student = (await route({ profile: 'student', hour: 14 })).json;
  const woman = (await route({ profile: 'woman', hour: 23 })).json;
  assert.notDeepEqual(student.safest.path, woman.safest.path);
});

test('rain makes the safest route avoid flood streets', async () => {
  // hosary -> mall: dry route may use the underpass; in rain it must not
  // use any street whose base flood attribute is >= 7 (effectively closed).
  const { json } = await route({ from: 'hosary', to: 'mall', profile: 'student', hour: 14, rain: true });
  assert.ok(!json.safest.streets.includes('Underpass Road'));
  assert.ok(!json.safest.streets.includes('Mall Underpass Exit'));
  assert.ok(!json.safest.streets.includes('Market Drain Road'));
});

test('wheelchair safest route uses no inaccessible street (access >= 8)', async () => {
  const streets = (await req('GET', '/api/streets')).json.features;
  const accessByName = new Map(streets.map((f) => [f.properties.name, f.properties.risk.access]));
  const { json } = await route({ profile: 'wheelchair', hour: 18, rain: true });
  for (const name of json.safest.streets) {
    assert.ok(accessByName.get(name) < 8, `${name} access=${accessByName.get(name)}`);
  }
});

test('hazard report persists, buffers nearby risk and changes routing', async () => {
  const beforeRoute = (await route({ profile: 'woman', hour: 23 })).json;

  // Report darkness on the park promenade area the night route relies on,
  // plus heat/darkness reports along the lit avenues to force a change.
  const reports = [
    { lat: 29.9806, lng: 30.9482, type: 'dark', note: 'park lights out' },
    { lat: 29.9812, lng: 30.9516, type: 'dark' },
    { lat: 29.9786, lng: 30.9526, type: 'dark' },
    { lat: 29.9762, lng: 30.9502, type: 'dark' },
  ];
  const ids = [];
  for (const r of reports) {
    const { status, json } = await req('POST', '/api/hazards', r);
    assert.equal(status, 201);
    assert.ok(Number.isInteger(json.hazard.id));
    ids.push(json.hazard.id);
  }

  const listed = (await req('GET', '/api/hazards')).json.hazards;
  assert.equal(listed.length, reports.length);

  const afterRoute = (await route({ profile: 'woman', hour: 23 })).json;
  assert.equal(afterRoute.explanation.hazardsApplied, reports.length);
  assert.ok(
    JSON.stringify(afterRoute.safest.path) !== JSON.stringify(beforeRoute.safest.path) ||
      afterRoute.safest.riskScore !== beforeRoute.safest.riskScore,
    'hazard reports must affect the safest route or its risk score',
  );

  // Persistence: reopening the same SQLite file still sees the reports.
  const reopened = openStore(dbPath);
  assert.equal(reopened.countHazards(), reports.length);
  reopened.close();

  for (const id of ids) {
    const { status, json } = await req('DELETE', `/api/hazards/${id}`);
    assert.equal(status, 200);
    assert.equal(json.deleted, id);
  }
  assert.equal((await req('GET', '/api/hazards')).json.hazards.length, 0);
});

test('DELETE unknown hazard is a 404 with the standard error shape', async () => {
  const { status, json } = await req('DELETE', '/api/hazards/999999');
  assert.equal(status, 404);
  assert.equal(json.error.code, 'not_found');
  assert.ok(json.error.message);
});

test('route validation rejects bad input with 400 and details', async () => {
  const badInputs = [
    { from: 'nowhere', to: 'school', profile: 'student', hour: 14 },
    { from: 'must', to: 'must', profile: 'student', hour: 14 },
    { from: 'must', to: 'school', profile: 'cyclist', hour: 14 },
    { from: 'must', to: 'school', profile: 'student', hour: 24 },
    { from: 'must', to: 'school', profile: 'student', hour: 14.5 },
    { from: 'must', to: 'school', profile: 'student', hour: 14, rain: 'yes' },
    {},
  ];
  for (const body of badInputs) {
    const { status, json } = await req('POST', '/api/route', body);
    assert.equal(status, 400, JSON.stringify(body));
    assert.equal(json.error.code, 'validation_error');
    assert.ok(Array.isArray(json.error.details) && json.error.details.length > 0);
  }
});

test('hazard validation rejects bad coordinates and types with 400', async () => {
  const badInputs = [
    { lat: 91, lng: 30.94, type: 'dark' },
    { lat: 29.97, lng: 181, type: 'dark' },
    { lat: 29.97, lng: 30.94, type: 'aliens' },
    { lat: '29.97', lng: 30.94, type: 'dark' },
    { lat: 29.97, lng: 30.94, type: 'dark', note: 'x'.repeat(201) },
  ];
  for (const body of badInputs) {
    const { status, json } = await req('POST', '/api/hazards', body);
    assert.equal(status, 400, JSON.stringify(body));
    assert.equal(json.error.code, 'validation_error');
  }
});

test('malformed JSON is a 400, unknown API path is a 404, CORS is open', async () => {
  const bad = await fetch(base + '/api/route', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{not json',
  });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error.code, 'invalid_json');

  const missing = await req('GET', '/api/nope');
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get('access-control-allow-origin'), '*');

  const preflight = await fetch(base + '/api/route', { method: 'OPTIONS' });
  assert.equal(preflight.status, 204);
});

test('GET /api/stats summarises the network', async () => {
  const { status, json } = await req('GET', '/api/stats');
  assert.equal(status, 200);
  assert.equal(json.places, 18);
  assert.equal(json.streets, 30);
  assert.equal(json.profiles, 4);
  assert.ok(json.safePlaces >= 5);
  assert.ok(json.mostDangerousStreetStudentMidday.riskScore > 0);
});
