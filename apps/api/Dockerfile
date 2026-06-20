# syntax=docker/dockerfile:1
# Build context: raiz do monorepo (aprovavideo-starter/)

FROM node:20-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

# ── Deps ────────────────────────────────────────────────────
FROM base AS deps
COPY package*.json ./
COPY packages/shared-types/package*.json ./packages/shared-types/
COPY apps/api/package*.json ./apps/api/
RUN npm ci --ignore-scripts

# ── Build ───────────────────────────────────────────────────
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY packages ./packages
COPY apps/api ./apps/api
WORKDIR /app/apps/api
RUN node ../../node_modules/@nestjs/cli/bin/nest.js build

# ── Runner ──────────────────────────────────────────────────
FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app

COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/apps/api/prisma ./prisma
COPY --from=deps    /app/node_modules   ./node_modules
COPY --from=deps    /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /app/packages       ./packages

EXPOSE 3001

CMD ["sh", "-c", \
  "node node_modules/prisma/build/index.js migrate deploy --schema=./prisma/schema.prisma && \
   node dist/main"]
