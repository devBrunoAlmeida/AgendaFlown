# ==============================================================================
# Stage 1: Build Stage (Frontend & Prisma Client Generation)
# ==============================================================================
FROM node:22-alpine AS builder

RUN apk add --no-cache openssl

WORKDIR /app

# Instalar dependências e gerar Prisma Client
COPY package.json package-lock.json* ./
COPY prisma ./prisma/
RUN npm install --legacy-peer-deps && npx prisma generate

# Copiar código-fonte e compilar bundle de produção do frontend (dist/)
COPY . .
RUN npm run build

# ==============================================================================
# Stage 2: Production Runner
# ==============================================================================
FROM node:22-alpine AS runner

RUN apk add --no-cache openssl

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Copiar apenas artefatos necessários para execução em produção
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server ./server
COPY --from=builder /app/src ./src
COPY --from=builder /app/server.ts ./server.ts

# Diretório opcional para cache local efêmero (PostgreSQL é a fonte primária)
RUN mkdir -p /app/data

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/api/health || exit 1

# Sincroniza schema com PostgreSQL e inicia o servidor monolito
CMD ["sh", "-c", "npx prisma db push --skip-generate && npm run start"]
