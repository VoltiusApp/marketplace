#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
name=voltius-s3-sync-minio
port=19000

# MinIO no longer publishes images, so this runs its last release from GitHub in a plain container.
release=RELEASE.2025-09-07T16-13-09Z
arch=$(docker version --format '{{.Server.Arch}}')
case "$arch" in
  amd64) sha256=7c5bd8512c6e966455b1d198209358b2d191c77a83ab377c4073281065fb855f ;;
  arm64) sha256=5c83cd2cf151717ba0243f73e1c7802ff36e272b67144bdd7f1f7d684fd6f03d ;;
  *) echo "No MinIO release for $arch"; exit 1 ;;
esac

docker rm -f "$name" >/dev/null 2>&1 || true
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT INT TERM
docker build -q -t "$name" - >/dev/null <<DOCKERFILE
FROM debian:bookworm-slim
ADD --checksum=sha256:$sha256 --chmod=755 \
  https://github.com/minio/minio/releases/download/$release/minio.linux-$arch.$release /usr/local/bin/minio
USER nobody
CMD ["minio", "server", "/tmp/data"]
DOCKERFILE
docker run -d --name "$name" -p "127.0.0.1:$port:9000" \
  -e MINIO_ROOT_USER=voltiustest -e MINIO_ROOT_PASSWORD=voltiustest-secret "$name" >/dev/null
for _ in $(seq 1 30); do
  curl -fsS "http://127.0.0.1:$port/minio/health/live" >/dev/null 2>&1 && break
  sleep 1
done
curl -fsS "http://127.0.0.1:$port/minio/health/live" >/dev/null 2>&1 || { echo "MinIO did not become healthy"; exit 1; }
MINIO_ENDPOINT="http://127.0.0.1:$port" MINIO_USER=voltiustest MINIO_PASSWORD=voltiustest-secret \
  npx vitest run test/minio.test.ts
