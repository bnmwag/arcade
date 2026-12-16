# The game server. Node runs the TypeScript directly, so there is no build step.
FROM node:24-alpine

WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/core/package.json packages/core/
COPY apps/server/package.json apps/server/
COPY apps/cli/package.json apps/cli/
RUN pnpm install --frozen-lockfile --prod --filter server...

COPY packages/core/src packages/core/src
COPY apps/server/src apps/server/src
COPY apps/server/public apps/server/public

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080
CMD ["node", "apps/server/src/index.ts"]
