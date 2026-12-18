FROM node:22-bookworm-slim AS build

WORKDIR /app
ENV DO_NOT_TRACK=1
ENV HUSKY=0

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npx prisma contract emit && npm run build

FROM node:22-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV DO_NOT_TRACK=1

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/src/prisma ./src/prisma
COPY --from=build /app/migrations ./migrations
COPY --from=build /app/prisma.config.ts ./prisma.config.ts
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/public ./public

EXPOSE 3001

CMD ["sh", "-c", "npx prisma db migrate && node dist/main.js"]
