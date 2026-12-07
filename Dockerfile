FROM node:26-slim@sha256:0266f6c9d930c7e62881a56f737231ea23fc02b0e96703da0784a09032f71389 AS build
WORKDIR /repo

COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn/releases .yarn/releases
RUN printf '#!/bin/sh\nexec node /repo/.yarn/releases/yarn-*.cjs "$@"\n' > /usr/local/bin/yarn && chmod +x /usr/local/bin/yarn
RUN yarn install --immutable

COPY . .
RUN yarn product-api:build && yarn product-front:build
RUN printf '{"api":{"core":"/api"}}' > dist/apps/product-front/browser/assets/appsettings.json
RUN node -e "const fs = require('fs'); const folder = 'dist/apps/product-front/browser'; fs.writeFileSync(folder + '/app-files.json', JSON.stringify(fs.readdirSync(folder).filter((file) => /\\.(js|css)$/.test(file) && file !== 'sw.js')))"

WORKDIR /repo/dist/apps/product
RUN yarn install --immutable && npm rebuild better-sqlite3


FROM node:26-slim@sha256:0266f6c9d930c7e62881a56f737231ea23fc02b0e96703da0784a09032f71389
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3020 \
    DATABASE_PATH=/data/app.db \
    FRONTEND_PATH=/app/public

COPY --from=build /repo/dist/apps/product/package.json ./
COPY --from=build /repo/dist/apps/product/node_modules ./node_modules

COPY --from=build /repo/dist/apps/product/main.js ./
COPY --from=build /repo/dist/apps/product-front/browser ./public
COPY data/seed-items.json ./data/seed-items.json
COPY data/icons ./data/icons

ARG APP_VERSION=dev
ARG APP_COMMIT=
ARG APP_BUILT=
ENV APP_VERSION=$APP_VERSION \
    APP_COMMIT=$APP_COMMIT \
    APP_BUILT=$APP_BUILT

EXPOSE 3020
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/api/v1/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

USER node
CMD ["node", "main.js"]
