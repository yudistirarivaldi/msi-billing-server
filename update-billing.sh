#!/bin/bash
set -e

V=1.0

echo "==> Memuat image baru..."
docker load -i server-billing-be.tar
docker load -i server-billing-fe.tar

echo "==> Menjalankan migrasi (hanya yang belum pernah jalan)..."
docker run --rm --network billing-net server-billing-be-dev:$V npx sequelize-cli db:migrate

echo "==> Menghentikan dan menghapus container lama..."
docker rm -f server-billing-api server-billing-importer server-billing-fe 2>/dev/null || true

echo "==> Menjalankan container baru..."
docker run -d --name server-billing-api --restart unless-stopped \
  --network billing-net \
  -p 8445:3000 \
  server-billing-be-dev:$V

docker run -d --name server-billing-importer --restart unless-stopped \
  --network billing-net \
  -v /opt/billing/uploads:/app/uploads \
  -v /home/sftpuser/sftpfiles:/app/uploads/cdr/incoming:ro \
  server-billing-be-dev:$V npm run start:importer

docker run -d --name server-billing-fe --restart unless-stopped \
  -p 6970:5173 \
  server-billing-fe-dev:$V

echo "==> Update selesai. Status container:"
docker ps --filter name=server-billing
