FROM python:3.12-alpine
WORKDIR /app
COPY app.py admin.py ./
RUN adduser -D -u 10001 rank && mkdir /data && chown rank /data
USER rank
ENV PYTHONUNBUFFERED=1 DB_PATH=/data/ranking.db PREFIX=/chest-hud PORT=8080
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --start-interval=2s CMD wget -qO- http://127.0.0.1:8080/chest-hud/api/v1/health || exit 1
CMD ["python", "app.py"]
