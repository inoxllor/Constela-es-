# Imagem do site das sessões, usada pelo Google Cloud Run. O Render não precisa dela.
FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js acesso.json ./
COPY lib ./lib
COPY public ./public
USER node
CMD ["node", "server.js"]
