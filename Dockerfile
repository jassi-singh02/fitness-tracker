# Builds the frontend, then runs the API, which serves both

FROM node:22-slim AS client
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM python:3.14-slim
WORKDIR /app/server
ENV PYTHONUNBUFFERED=1
COPY server/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY server/ ./
COPY --from=client /app/client/dist /app/client/dist
USER nobody
# The host picks the port and passes it in as PORT
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
