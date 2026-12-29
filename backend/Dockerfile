# ---------- Étape 1 : compilation ----------
FROM node:22-alpine AS build
WORKDIR /app

# On copie d'abord les fichiers de dépendances pour profiter du cache Docker
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# On retire les dépendances de développement pour alléger l'image
RUN npm prune --omit=dev

# ---------- Étape 2 : image de production ----------
FROM node:22-alpine AS production
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

# Ne pas exécuter l'application en root
USER node

EXPOSE 3000
CMD ["node", "dist/main.js"]