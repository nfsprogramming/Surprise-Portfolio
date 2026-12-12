# Stage 1: Prepare static assets
FROM alpine:3.20.3 AS assets
WORKDIR /src
COPY index.html admin.html main.js admin.js style.css favicon.png ./

# Stage 2: Production Nginx (non-root, pinned alpine image)
FROM nginx:1.27.3-alpine

COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=assets --chown=nginx:nginx /src/ /usr/share/nginx/html/

RUN chown -R nginx:nginx /usr/share/nginx/html /var/cache/nginx

EXPOSE 8080

USER nginx

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
