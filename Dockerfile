# syntax=docker/dockerfile:1.7
# 一个 Dockerfile 出两个镜像：web（Next.js standalone）和 worker（发件箱分发 + 部署时的数据库迁移）。
#   docker build --target web    -t numen-web .
#   docker build --target worker -t numen-worker .
ARG NODE_VERSION=26

FROM node:${NODE_VERSION}-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
WORKDIR /repo
# Node 25 起不再自带 corepack；按 package.json 的 packageManager 装同一个版本的 pnpm
COPY package.json ./
RUN npm install -g "$(node -p 'require("./package.json").packageManager')"

# 依赖只看锁文件，源码改动不会让这一层失效
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm fetch --frozen-lockfile

FROM deps AS build
COPY . .
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store pnpm install --offline --frozen-lockfile
RUN pnpm --filter @numen/web build
# worker 直接用 tsx 跑 TypeScript 源码：只取它和它依赖的内部包、生产依赖
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm --filter @numen/worker deploy --prod --legacy /out/worker

FROM node:${NODE_VERSION}-alpine AS web
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /repo/apps/web/public ./apps/web/public
# 本机存储（STORAGE_PROVIDER=local）用的目录，挂卷时沿用这里的属主
RUN mkdir -p /data/storage && chown node:node /data/storage
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "apps/web/server.js"]

FROM node:${NODE_VERSION}-alpine AS worker
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out/worker ./
RUN mkdir -p /data/storage && chown node:node /data/storage
USER node
# 默认运行发件箱分发；部署时用同一个镜像跑迁移：tsx src/cli/setup-db.ts
CMD ["node_modules/.bin/tsx", "src/main.ts"]
