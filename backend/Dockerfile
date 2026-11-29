# Stage 1: Install dependencies and build TypeScript
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Stage 2: Minimal production runtime
FROM node:22-alpine AS production
RUN mkdir -p /app/data && chown -R node:node /app/data

ENV NODE_ENV=production
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist

# Run as built-in non-root user
USER node

EXPOSE 3000

# Execute node directly as PID 1 so SIGTERM is handled cleanly
CMD ["node", "dist/server.js"]
