# syntax=docker/dockerfile:1.7
# PsyNote — single service: NestJS API + built React SPA (Railway-ready).

FROM node:22-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable && corepack prepare pnpm@10.33.2 --activate
WORKDIR /app

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/catalog/package.json packages/catalog/
COPY packages/legacy/package.json packages/legacy/
# No BuildKit cache mounts: Railway requires service-specific cache ids, which would tie this
# Dockerfile to one service. Layer caching of the dependency step still applies.
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm -r build
# Self-contained production bundle of the API with its workspace dependencies.
RUN pnpm deploy --filter @psynote/api --prod --legacy /out \
 && cp -r apps/web/dist /out/public

FROM node:22-alpine AS runtime
ENV NODE_ENV=production PORT=3000
WORKDIR /app
RUN apk add --no-cache tini
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s CMD wget -qO- http://127.0.0.1:${PORT}/api/health || exit 1
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/main.js"]
