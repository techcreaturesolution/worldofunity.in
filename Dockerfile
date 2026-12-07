FROM node:22-alpine AS client
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:22-alpine AS server
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci
COPY server/ ./
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production UPLOAD_DIR=/app/uploads
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY --from=server /app/server/dist ./dist
COPY --from=client /app/client/dist /app/client/dist
RUN mkdir -p /app/uploads && chown node:node /app/uploads
EXPOSE 5000
USER node
HEALTHCHECK CMD wget -qO- http://127.0.0.1:5000/api/health/ready || exit 1
CMD ["node", "dist/src/index.js"]
