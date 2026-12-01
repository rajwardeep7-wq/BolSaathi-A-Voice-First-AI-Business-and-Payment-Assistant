# BolSaathi — static prototype served by nginx
# One-command start:  docker compose up -d
FROM nginx:1.27-alpine

# Only the app files go into the image (keeps it tiny and clean)
COPY index.html /usr/share/nginx/html/
COPY styles.css  /usr/share/nginx/html/
COPY data.js     /usr/share/nginx/html/
COPY nlp.js      /usr/share/nginx/html/
COPY app.js      /usr/share/nginx/html/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
