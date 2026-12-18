# ---- Stage 1: Build shared + api ----
FROM node:22-alpine AS builder

RUN apk add --no-cache openssl

WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY apps/api/package.json apps/api/tsconfig.json ./apps/api/
COPY apps/api/prisma ./apps/api/prisma

# Install workspace dependencies needed for shared + api
RUN npm ci --workspace=@iris/shared --workspace=@iris/api --include-workspace-root

# Copy source code
COPY packages/shared/src ./packages/shared/src
COPY apps/api/src ./apps/api/src

# Generate Prisma Client and build both workspaces
RUN npm run db:generate \
  && npm run build --workspace=@iris/shared \
  && npm run build --workspace=@iris/api

# ---- Stage 2: Production runtime ----
FROM node:22-alpine AS runner

RUN apk add --no-cache openssl

WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3334

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/apps/api/dist ./apps/api/dist

EXPOSE 3334

# Apply pending Prisma migrations on startup, then launch Fastify
CMD ["sh", "-c", "npx --workspace=@iris/api prisma migrate deploy && node apps/api/dist/server.js"]
