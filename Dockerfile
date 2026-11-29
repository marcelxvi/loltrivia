# Stage 1: Build the Vite + TypeScript production bundle
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src

RUN npm run build

# Stage 2: Serve static assets with unprivileged Nginx (Cloud Run compatible)
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runner

ENV PORT=8080
ENV NGINX_ENVSUBST_FILTER="^PORT$"

COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD sh -c 'wget -qO- "http://127.0.0.1:${PORT}/healthz" || exit 1'

CMD ["nginx", "-g", "daemon off;"]
