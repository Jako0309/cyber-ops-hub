# syntax=docker/dockerfile:1

FROM node:20-alpine AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN apk add --no-cache libc6-compat

COPY package.json ./
RUN npm install

FROM node:20-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN apk add --no-cache libc6-compat

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN apk add --no-cache libc6-compat

# Install production dependencies
COPY package.json package-lock.json ./
RUN npm install --omit=dev

# Next.js standalone output
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# Drizzle migrations (runtime migrate)
COPY --from=builder /app/drizzle ./drizzle

# Runtime scripts (migration + sh entrypoint)
COPY --from=builder /app/scripts ./scripts
RUN chmod +x ./scripts/start.sh

EXPOSE 3000
CMD ["sh", "-c", "node scripts/migrate.js && node scripts/server.js"]