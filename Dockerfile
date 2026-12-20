# syntax=docker/dockerfile:1

ARG BUN_VERSION=1.4

# build the static site
FROM oven/bun:${BUN_VERSION}-alpine AS build
WORKDIR /app

ENV ASTRO_TELEMETRY_DISABLED=1

# install dependencies first, so they're cached between source changes
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun --bun run build

# serve the build with bun
FROM oven/bun:${BUN_VERSION}-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4321

COPY --from=build --chown=bun:bun /app/dist ./dist
COPY --chown=bun:bun server.ts ./

USER bun
EXPOSE 4321

CMD ["bun", "server.ts"]
