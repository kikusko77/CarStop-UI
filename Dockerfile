# Install dependencies
FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Build with standalone output
FROM node:20-alpine AS builder
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Next.js inlines NEXT_PUBLIC_* into the client bundle at build time
ARG NEXT_PUBLIC_APP_BASE_PATH
ARG NEXT_PUBLIC_ASSET_PREFIX
ARG NEXT_PUBLIC_ELORYKS_BACKEND_API_BASE_URL
ARG NEXT_PUBLIC_CAM_DATA_CLEAN_UP_IN_MILLIS
ARG NEXT_PUBLIC_CLIENT_ID
ARG NEXT_PUBLIC_MQTT_USERNAME
ARG NEXT_PUBLIC_MQTT_PWD
ARG NEXT_PUBLIC_MQTT_URL
ARG NEXT_PUBLIC_CAM
ARG NEXT_PUBLIC_DENM
ARG NEXT_PUBLIC_IVI
ENV NEXT_PUBLIC_APP_BASE_PATH=$NEXT_PUBLIC_APP_BASE_PATH \
    NEXT_PUBLIC_ASSET_PREFIX=$NEXT_PUBLIC_ASSET_PREFIX \
    NEXT_PUBLIC_ELORYKS_BACKEND_API_BASE_URL=$NEXT_PUBLIC_ELORYKS_BACKEND_API_BASE_URL \
    NEXT_PUBLIC_CAM_DATA_CLEAN_UP_IN_MILLIS=$NEXT_PUBLIC_CAM_DATA_CLEAN_UP_IN_MILLIS \
    NEXT_PUBLIC_CLIENT_ID=$NEXT_PUBLIC_CLIENT_ID \
    NEXT_PUBLIC_MQTT_USERNAME=$NEXT_PUBLIC_MQTT_USERNAME \
    NEXT_PUBLIC_MQTT_PWD=$NEXT_PUBLIC_MQTT_PWD \
    NEXT_PUBLIC_MQTT_URL=$NEXT_PUBLIC_MQTT_URL \
    NEXT_PUBLIC_CAM=$NEXT_PUBLIC_CAM \
    NEXT_PUBLIC_DENM=$NEXT_PUBLIC_DENM \
    NEXT_PUBLIC_IVI=$NEXT_PUBLIC_IVI

RUN npm run build

# Runtime image — minimal standalone server
FROM node:20-alpine AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
CMD ["node", "server.js"]
