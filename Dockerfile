# Используем официальный Node.js-образ
FROM node:current-slim AS builder

ARG MODE=DEV

ENV CI=true
ENV MODE=$MODE
ENV DATABASE_URL=:memory:

# Задаём рабочую директорию
WORKDIR /app

# Копируем package.json и package-lock.json
COPY package*.json ./

# Устанавливаем зависимости
RUN npm install --force
# --force atm cuz better-auth is broken

# Копируем остальные файлы проекта
COPY . .

# Собираем SvelteKit-приложение
RUN npx drizzle-kit generate
RUN npm run build
RUN rm -rf node_modules/onnxruntime-node/bin/napi-v6/darwin \
           node_modules/onnxruntime-node/bin/napi-v6/win32 \
           node_modules/onnxruntime-node/bin/napi-v6/linux/arm64

# Удаляем devDependencies после сборки
RUN npm prune --omit=dev --force
# --force atm cuz better-auth is broken

FROM node:current-slim AS runner
ENV BODY_SIZE_LIMIT=16M
RUN apt-get update && apt-get install -y --no-install-recommends libreoffice-writer fonts-liberation fonts-crosextra-carlito && rm -rf /var/lib/apt/lists/*

ENV CI=true

WORKDIR /app
COPY --from=builder /app/build ./build
COPY --from=builder /app/drizzle.config.ts ./
COPY --from=builder /app/src/lib ./src/lib
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/index.js ./

EXPOSE 80

HEALTHCHECK --interval=10s --timeout=4s --start-period=30s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:80/api/health', { redirect: 'manual', signal: AbortSignal.timeout(2500) }).then(response => { if (response.status !== 200) throw new Error('HTTP ' + response.status); }).catch(error => { console.error(error.cause?.code ?? error.message); process.exitCode = 1; })"]

# Запускаем сервер
CMD ["sh", "-c", "node index.js"]
