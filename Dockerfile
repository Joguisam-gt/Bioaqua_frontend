# Frontend Bioaqua: build estático (React Router, ssr:false + prerender) servido con nginx.
# Las VITE_* se fijan al construir (quedan dentro del JS): cambiar la API exige reconstruir.

# --- Etapa 1: build ---
FROM node:22-alpine AS build
WORKDIR /app

ARG VITE_API_URL=http://localhost:3000
ARG VITE_SITE_URL=http://localhost:4173
ARG VITE_TURNSTILE_SITE_KEY=
# API consultada SOLO durante el build para prerenderizar detalles. Desde el contenedor,
# "localhost" no es tu Mac: por eso host.docker.internal. Si no responde, el build no falla.
ARG PRERENDER_API_URL=http://host.docker.internal:3000
ENV VITE_API_URL=$VITE_API_URL \
    VITE_SITE_URL=$VITE_SITE_URL \
    VITE_TURNSTILE_SITE_KEY=$VITE_TURNSTILE_SITE_KEY \
    PRERENDER_API_URL=$PRERENDER_API_URL

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

# --- Etapa 2: servidor ---
FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build/client /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
