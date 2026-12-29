ARG NODE_IMAGE=node:22.23.2-bookworm-slim
FROM ${NODE_IMAGE} AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --prefer-offline --no-audit

FROM dependencies AS migrate
COPY scripts/migrate.mjs scripts/expire-orders.mjs scripts/admin-password.mjs ./scripts/
COPY src/server/commerce/reservations.mjs ./src/server/commerce/reservations.mjs
COPY src/server/auth/admin-identity.mjs ./src/server/auth/admin-identity.mjs
COPY migrations ./migrations
CMD ["npm", "run", "db:migrate"]

FROM dependencies AS build
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM ${NODE_IMAGE} AS app
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
RUN mkdir -p /app/catalog-media && chown node:node /app/catalog-media
USER node
EXPOSE 3000
CMD ["node", "server.js"]
