FROM node:24-slim AS build
WORKDIR /app
RUN npm install -g pnpm@12.18.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/web/package.json apps/web/
COPY packages/api-spec/package.json packages/api-spec/
RUN pnpm install --frozen-lockfile --ignore-scripts && pnpm rebuild
COPY apps/web apps/web
COPY packages/api-spec packages/api-spec
RUN pnpm --filter @nagi/web build
RUN pnpm --filter @nagi/web deploy --prod --legacy /prod

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    BODY_SIZE_LIMIT=160M \
    DATABASE_URL=/data/nagi.db \
    UPLOADS_DIR=/data/uploads
COPY --from=build /prod/node_modules ./node_modules
COPY --from=build /prod/package.json ./package.json
COPY --from=build /app/apps/web/build ./build
COPY --from=build /app/apps/web/drizzle ./drizzle
COPY --from=build /app/apps/web/moderate.mjs ./
COPY --from=build /app/apps/web/server.mjs ./
VOLUME /data
EXPOSE 3000
CMD ["node", "server.mjs"]
