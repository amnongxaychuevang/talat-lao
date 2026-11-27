# ── Build ──
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
# postinstall runs `nuxt prepare`, which needs the sources: skip it here, the build prepares.
RUN npm install --ignore-scripts
COPY . .
RUN npm run build

# ── Run: the standalone Nitro server, no node_modules needed ──
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build /app/.output ./.output
USER node
EXPOSE 3000
# NUXT_PUBLIC_API_BASE_URL is read at start, so one image works for any domain.
CMD ["node", ".output/server/index.mjs"]
