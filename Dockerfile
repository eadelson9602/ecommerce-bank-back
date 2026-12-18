FROM node:22-bookworm-slim AS build

WORKDIR /app
ENV DO_NOT_TRACK=1
ENV HUSKY=0
ENV NODE_ENV=development

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx prisma contract emit && npm run build

FROM node:22-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV DO_NOT_TRACK=1
ENV HUSKY=0

COPY package.json package-lock.json ./
# Solo deps de producción. Se elimina el SDK AWS de Prisma Cloud (~150MB):
# no se usa en migrate local ni en la API. También se quitan binarios
# de otras plataformas.
RUN npm ci --omit=dev \
  && rm -rf node_modules/@distilled.cloud/aws \
  && find node_modules -type d \( \
      -name '*darwin*' -o \
      -name '*win32*' -o \
      -name '*freebsd*' -o \
      -name '*android*' \
    \) -prune -exec rm -rf {} + 2>/dev/null || true \
  && npm cache clean --force \
  && rm -rf /tmp/* /root/.npm

COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/src/prisma ./src/prisma
COPY --from=build --chown=node:node /app/migrations ./migrations
COPY --from=build --chown=node:node /app/prisma.config.ts ./prisma.config.ts
COPY --from=build --chown=node:node /app/public ./public

USER node
EXPOSE 3001

CMD ["sh", "-c", "npx prisma db migrate && node dist/main.js"]
