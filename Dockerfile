# ── Base ────────────────────────────────────────────────────────────────────
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app

# ── Dependencies ────────────────────────────────────────────────────────────
FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

# ── Build ───────────────────────────────────────────────────────────────────
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Required at build time: Next statically embeds APP_URL into sitemap/robots/metadata.
ARG APP_URL=https://sendfable.com
ARG NEXTAUTH_URL=https://sendfable.com
# Launch flags for any remaining statically evaluated marketing paths.
ARG EARLY_LAUNCH=false
ARG ALLOW_PUBLIC_SIGNUP=true
# Optional GA4 measurement ID — must be present at build time for Next client bundle.
ARG NEXT_PUBLIC_GA_MEASUREMENT_ID=
ARG NEXT_PUBLIC_GA_DEBUG=
ENV APP_URL=$APP_URL
ENV NEXTAUTH_URL=$NEXTAUTH_URL
ENV EARLY_LAUNCH=$EARLY_LAUNCH
ENV ALLOW_PUBLIC_SIGNUP=$ALLOW_PUBLIC_SIGNUP
ENV NEXT_PUBLIC_GA_MEASUREMENT_ID=$NEXT_PUBLIC_GA_MEASUREMENT_ID
ENV NEXT_PUBLIC_GA_DEBUG=$NEXT_PUBLIC_GA_DEBUG
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate
RUN npm run build

# ── Production runner (app) ─────────────────────────────────────────────────
FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

RUN mkdir -p /app/uploads /tmp/outbox && chown -R nextjs:nodejs /app/uploads /tmp/outbox

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

CMD ["sh", "-c", "npx prisma migrate deploy && node server.js"]

# ── Worker ──────────────────────────────────────────────────────────────────
FROM base AS worker
ENV NODE_ENV=production
COPY --from=builder /app /app
WORKDIR /app
RUN mkdir -p /tmp/outbox
CMD ["npx", "tsx", "src/worker/index.ts"]
