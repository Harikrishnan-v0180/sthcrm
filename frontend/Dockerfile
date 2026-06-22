# syntax=docker/dockerfile:1.6

# ---- Dependencies stage ------------------------------------------------------
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund --legacy-peer-deps

# ---- Build stage -------------------------------------------------------------
FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# When the frontend and backend share the same host (and nginx routes /api/*
# to the backend), an empty NEXT_PUBLIC_API_URL makes the client fall back
# to relative URLs ("/api/v1/..."), which sails through nginx automatically.
ARG NEXT_PUBLIC_API_URL=/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

# Speed AI HTTP base — port 8000 is published, so the browser can reach it directly.
# For production behind a reverse proxy, override this build arg with the full URL.
ARG NEXT_PUBLIC_SPEED_AI_HTTP_URL=http://localhost:8000
ENV NEXT_PUBLIC_SPEED_AI_HTTP_URL=$NEXT_PUBLIC_SPEED_AI_HTTP_URL

RUN npm run build

# ---- Runtime stage: minimal image running the standalone server.js -----------
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

# next.config.ts has `output: 'standalone'`, which emits a self-contained
# server bundle at .next/standalone (plus a slim node_modules subset).
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public

# Turbopack's standalone tracer can miss ESM-only deps that are only
# referenced from a `'use client'` boundary (e.g. react-markdown). Layer
# the full production node_modules on top so SSR can still resolve them
# at runtime — adds ~50 MB to the image but eliminates a whole class of
# "Cannot find module" runtime crashes.
COPY --from=deps /app/node_modules ./node_modules

EXPOSE 3000
CMD ["node", "server.js"]
