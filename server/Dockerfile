# Setflow API. Build from the repo root: docker build -f server/Dockerfile .
FROM node:22-bookworm-slim

# LibreOffice + Poppler convert sermon PPTX/PDF uploads into slide images.
RUN apt-get update \
  && apt-get install -y --no-install-recommends libreoffice-impress-nogui poppler-utils fonts-dejavu fonts-liberation fonts-noto-core \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile --filter "@setflow/server..." && pnpm --filter @setflow/server build

WORKDIR /app/server
ENV NODE_ENV=production \
  BIBLE_DIR=/app/data/bible \
  UPLOAD_DIR=/data/uploads \
  UPDATES_DIR=/data/updates
EXPOSE 4000
CMD ["node", "dist/index.js"]
