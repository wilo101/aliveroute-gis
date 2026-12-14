# AliveRoute

### A GIS-Based Multi-Risk Safest Route System for Pedestrians in Egyptian Cities

> **The shortest route is not always the safest route.**

Every map answers *"what is the fastest way?"* AliveRoute answers
*"what is the safest way — for you, at this hour?"*

The same journey produces a different route for a student at midday, a woman
walking at night, an elderly person in extreme heat, and a wheelchair user
in the rain. Each street carries six reclassified risk attributes — heat,
darkness, accidents, flood, emptiness and inaccessibility — combined into a
Risk Score by weighted linear summation, with weights that change by
traveller profile, hour of day and weather. Dijkstra then routes over
distance × risk impedance instead of distance alone, and the system explains
which streets it avoided and why.

Study area: around Misr University for Science & Technology (MUST),
6th of October City — 18 places, 30 street segments, 6 risk layers,
4 traveller profiles.

![AliveRoute demo](https://img.shields.io/badge/demo-GitHub%20Pages-2ea44f)
![Node](https://img.shields.io/badge/node-%3E%3D22.5-339933)
![Dependencies](https://img.shields.io/badge/backend%20dependencies-0-blue)
![License](https://img.shields.io/badge/license-MIT-lightgrey)

Screenshots from the running demo (safest-vs-shortest comparison, night
profile, wheelchair + rain explanation, darkness heatmap with a reported
hazard) are presented with the IS.467 project report; the live demo below
shows the same interface.

## Live demo & deployment model

- **Frontend → GitHub Pages.** The `frontend/` folder is a single static
  `index.html` (Leaflet embedded, OpenStreetMap basemap). The workflow in
  `.github/workflows/pages.yml` publishes it on every push to `main`.
  It is fully standalone: the identical routing logic runs in the browser,
  so the demo works with no server at all ("Offline demo mode").
- **Backend → any Node host.** GitHub Pages cannot run a server, so deploy
  `backend/` separately (Render, Railway, Fly.io, a VPS…) using the included
  `backend/Dockerfile`, then point the Pages demo at it with
  `?api=https://your-api.example.com`. The frontend probes, in order:
  `?api=` parameter → `window.ALIVEROUTE_API_BASE` → same origin →
  `http://localhost:3000`. When the API answers, the indicator switches to
  "API connected", routes come from `POST /api/route`, and hazard reports
  are persisted server-side. CORS is open for exactly this setup.

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (GitHub Pages)"]
        UI["frontend/index.html<br/>Leaflet map · profiles · time slider · rain"]
        LOCAL["Local routing fallback<br/>(identical risk model)"]
        UI --- LOCAL
    end
    subgraph Server["Backend (Node.js, zero dependencies)"]
        API["REST API<br/>node:http"]
        ROUTING["routing.js<br/>index model + Dijkstra"]
        DATA["data.js<br/>vector seed network"]
        DB[("SQLite<br/>hazard reports")]
        API --> ROUTING
        ROUTING --> DATA
        API --> DB
    end
    UI -- "POST /api/route · /api/hazards" --> API
    UI -. "API unreachable" .-> LOCAL
```

```
aliveroute/
├── frontend/
│   └── index.html            # static demo (GitHub Pages), offline-capable
├── backend/
│   ├── src/
│   │   ├── server.js         # REST API (node:http), CORS, validation, static hosting
│   │   ├── routing.js        # pure GIS logic: index model, buffering, Dijkstra
│   │   ├── data.js           # seed vector network (places, streets, profiles)
│   │   └── store.js          # hazard persistence (node:sqlite)
│   ├── test/
│   │   └── api.test.js       # node:test suite (14 tests)
│   ├── Dockerfile
│   └── package.json          # zero dependencies
├── .github/workflows/pages.yml
└── docker-compose.yml
```

## GIS course concepts applied

Built for **IS.467 (GIS)**, Information Systems Department, College of
Information Technology, MUST — supervised by Dr. Yasser Elhabibi and
T.A. Mayar Adel. Framing follows Heywood, Cornelius & Carver,
*An Introduction to Geographical Information Systems*, 4th edition.

| Chapter | Concept | Where it lives in AliveRoute |
|---|---|---|
| Ch. 1 What is GIS? | Capture, store, manipulate, analyse, present spatial data | Whole system |
| Ch. 2 Spatial data | Point / line / area entities, attributes | Places = points, streets = lines, risk zones = areas |
| Ch. 3 Spatial data modelling | Vector vs raster | Vector street graph + interpolated risk heat surface |
| Ch. 4 Database management | Structured storage & query | SQLite hazard store, GeoJSON API responses |
| Ch. 5 Data input & editing | Digitising / updating data | Community hazard reporting updates street attributes |
| Ch. 6 Data analysis | Reclassification, buffering, map overlay, spatial interpolation, network analysis | Factors reclassified 0–10; 400 m hazard buffer; layer overlay; heat surface; Dijkstra on street connectivity |
| Ch. 7 Analytical modelling | Index models, weighted linear summation, dynamic models | Risk Score = weighted sum of layers; weights vary by profile/hour/rain |
| Ch. 8 Output | Serving maps on the web, decision support | Web map comparing safest vs shortest with explanation |
| Ch. 10 Data quality | Accuracy & completeness limits | Demo-data statement below |
| Ch. 12 Project design | Prototyping, SDLC | Working prototype first, then backend + tests |

The risk model (map algebra):

```
Risk(street) = 10 × Σ ( wᵢ × layerᵢ ) / Σ wᵢ        layerᵢ ∈ [0, 10]
route cost   = distance × (1 + 9 × (Risk / 100)²)   (safest mode)
```

Hard constraints sit above the index model: a street with accessibility
risk ≥ 8 is effectively closed to a wheelchair user, and a street with
flood risk ≥ 7 is effectively closed while it is raining.

## API

Base URL: `http://localhost:3000` locally. All responses are JSON;
errors use `{ "error": { "code", "message", "details"? } }`.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Service status, network size, hazard count |
| GET | `/api/places` | GeoJSON `FeatureCollection` of point places (with `safe` attribute) |
| GET | `/api/streets` | GeoJSON `FeatureCollection` of line streets with risk attributes |
| GET | `/api/profiles` | Four traveller profiles, speeds and model weights |
| POST | `/api/route` | Safest vs shortest route + explanation |
| GET | `/api/hazards` | List community hazard reports |
| POST | `/api/hazards` | Report a hazard — buffers risk on streets within 400 m |
| DELETE | `/api/hazards/:id` | Remove a hazard report |
| GET | `/api/stats` | Network summary: counts, average risk per factor, most dangerous street |

```bash
curl -X POST http://localhost:3000/api/route \
  -H 'Content-Type: application/json' \
  -d '{"from":"must","to":"school","profile":"woman","hour":23,"rain":false}'
```

```jsonc
{
  "from": "must", "to": "school", "profile": "woman", "hour": 23, "rain": false,
  "safest":   { "path": ["must", "…", "school"], "places": ["MUST Main Gate", "…"],
                "streets": ["…"], "distanceKm": 1.53, "minutes": 20, "riskScore": 31.1,
                "geometry": { "type": "LineString", "coordinates": [[30.944, 29.9765], "…"] } },
  "shortest": { "…": "…", "riskScore": 62.5 },
  "riskReductionPercent": 50,
  "extraMetres": 620,
  "explanation": {
    "avoided": [{ "name": "Old Alley Cut", "mainDanger": "darkness / poor lighting", "risk": 86 }],
    "chosen":  [{ "name": "University Avenue", "risk": 33 }],
    "hazardsApplied": 0
  }
}
```

Validation: unknown place/profile, `from === to`, hour outside 0–23,
non-boolean `rain`, out-of-range coordinates, unknown hazard type and
malformed JSON all return `400` with details; unknown endpoints `404`;
wrong method `405`.

## Run it locally

Requires Node.js ≥ 22.5 (for the built-in `node:sqlite`); developed and
tested on Node 24. **No `npm install` needed — zero dependencies.**

```bash
# Backend API + demo UI on http://localhost:3000
cd backend
npm start

# Tests (14 tests: GeoJSON shape, all-profile risk, rain, wheelchair,
# hazard persistence + rerouting, validation, CORS…)
npm test
```

Open <http://localhost:3000> — the backend also serves `frontend/`
same-origin, so the indicator should read "API connected".
To try the offline mode, open `frontend/index.html` directly as a file,
or stop the backend: routing keeps working locally.

Environment variables: `PORT` (default `3000`),
`ALIVEROUTE_DB` (default `backend/data/aliveroute.db`).

### Docker

```bash
docker compose up --build     # http://localhost:3000, hazards persisted in a volume
```

## Data honesty statement

Street risk values are **prototype demo data** for the 6th of October study
area, reclassified to a 0–10 scale per factor — they are not official
measurements (Ch. 10, data quality). A production version would connect to
municipality street-lighting and pavement data, weather services, accident
records and sensor/community feeds, and validate the model against observed
journeys. Basemap © OpenStreetMap contributors.

## Team

- Abdelrahman Walaa
- Ahmed Gamal Abdelnaser

IS.467 (GIS) course project, MUST — supervised by Dr. Yasser Elhabibi,
T.A. Mayar Adel.

## License

[MIT](LICENSE)
