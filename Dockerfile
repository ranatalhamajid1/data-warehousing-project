FROM node:24-slim AS client
WORKDIR /client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client ./
RUN npm run build

FROM python:3.12-slim AS warehouse
WORKDIR /shop
COPY requirements.txt requirements-build.txt ./
RUN pip install --no-cache-dir -r requirements-build.txt
COPY dbt_project dbt_project
COPY scraper scraper
COPY etl etl
RUN python etl/build.py

# Only the finished copy of the warehouse gets this far: no raw data, no dbt.
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PORT=5000
WORKDIR /shop
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && useradd --system shop
COPY app app
COPY --from=client /client/dist client/dist
COPY --from=warehouse /shop/data/shop.duckdb data/shop.duckdb
USER shop
EXPOSE 5000
CMD ["sh", "-c", "exec gunicorn 'app.server:create_app()' --bind 0.0.0.0:$PORT --workers 1 --threads 8 --timeout 40 --no-control-socket"]
