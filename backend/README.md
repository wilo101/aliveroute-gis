# AliveRoute API

Zero-dependency Node.js backend (built-in `node:http` + `node:sqlite`,
Node >= 22.5, tested on Node 24). See the repository root README for the
full API table, architecture and GIS course mapping.

```bash
npm start   # API + frontend demo on http://localhost:3000
npm test    # node:test suite
```

Environment: `PORT` (default 3000), `ALIVEROUTE_DB`
(default `backend/data/aliveroute.db`, created automatically).
