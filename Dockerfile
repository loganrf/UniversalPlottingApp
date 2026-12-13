# syntax=docker/dockerfile:1
# Multi-stage build (DEP-02). Stage 1 builds the static files with Node LTS.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
ARG APP_VERSION
ARG APP_COMMIT
ENV APP_VERSION=${APP_VERSION} APP_COMMIT=${APP_COMMIT}
RUN npm run build

# Stage 2 serves only the static files (DEP-01).
FROM nginxinc/nginx-unprivileged:1.30-alpine
ARG APP_VERSION=0.0.0
ARG APP_COMMIT=unknown
ARG BUILD_DATE
LABEL org.opencontainers.image.title="Universal Plotting App" \
      org.opencontainers.image.description="A digital universal plotting sheet for celestial and traditional navigation." \
      org.opencontainers.image.source="https://github.com/loganrf/UniversalPlottingApp" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${APP_COMMIT}" \
      org.opencontainers.image.created="${BUILD_DATE}" \
      org.opencontainers.image.licenses="GPL-3.0-only"
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
