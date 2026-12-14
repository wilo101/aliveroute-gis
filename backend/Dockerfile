# Build from the REPOSITORY ROOT so the frontend can be copied too:
#   docker build -f backend/Dockerfile -t aliveroute .
# (docker-compose.yml at the repo root already does this.)
FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    ALIVEROUTE_DB=/app/data/aliveroute.db

# Zero external dependencies: nothing to npm install.
COPY backend/package.json ./backend/package.json
COPY backend/src ./backend/src
COPY frontend ./frontend

RUN mkdir -p /app/data && chown -R node:node /app
USER node
VOLUME ["/app/data"]
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "backend/src/server.js"]
