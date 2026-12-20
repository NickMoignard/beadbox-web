FROM oven/bun:1.5.0 AS bun
FROM node:22-bookworm-slim AS manifests
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
COPY package.json bun.lock ./
COPY bff-api/package.json bff-api/
COPY packages/client/package.json packages/client/
COPY packages/server/package.json packages/server/
FROM manifests AS runtime-deps
RUN bun install --frozen-lockfile --production --ignore-scripts --filter @beadbox/web-api
FROM manifests AS build
RUN bun install --frozen-lockfile --ignore-scripts
COPY bff-api bff-api
COPY config/defaults.json config/
COPY packages packages
RUN bun run web:check && ./node_modules/.bin/tsc -p bff-api && VITE_FACTORY_API=/api/v1 bun run web:build
FROM node:22-bookworm-slim
WORKDIR /app
COPY --from=runtime-deps /app/node_modules node_modules
COPY --from=runtime-deps /app/bff-api bff-api
COPY --from=build /app/bff-api/dist bff-api/dist
COPY --from=build /app/packages/client/web/dist public
COPY LICENSE THIRD-PARTY-NOTICES.md ./
ENV NODE_ENV=production WEB_ROOT=/app/public HOST=0.0.0.0 PORT=8080
USER node
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=5s --retries=5 CMD ["node","-e","fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","bff-api/dist/index.js"]
