# --- Stage 1: Build ---
FROM node:24-alpine AS builder

# Install build dependencies for native modules (like bcrypt)
RUN apk add --no-cache python3 make g++

WORKDIR /app

COPY package*.json ./
# 'npm ci' is faster and more reliable for Docker builds
RUN npm ci 

COPY . .

# --- Stage 2: Production ---
FROM node:24-alpine

WORKDIR /app

# Copy only the necessary files from the builder stage
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app .

# Security: Run as the non-root 'node' user
USER node

EXPOSE 3000

# Set production environment
ENV NODE_ENV=production

CMD ["node", "src/server.js"]