echo "Building backend image..."
docker buildx build --platform linux/amd64 -t server-billing-be-dev:1.0 --load ./backend

echo "Building frontend image..."
docker buildx build --platform linux/amd64 -t server-billing-fe-dev:1.0 --load ./frontend

# echo "Building postgres image..."
# Dockerfile lewat stdin: tanpa build context, jadi isi folder project tidak ikut terkirim
# docker buildx build --platform linux/amd64 -t postgres-billing:17 --load - < Dockerfile.postgres

# Save images
echo "Saving images..."
docker save -o server-billing-be.tar server-billing-be-dev:1.0
docker save -o server-billing-fe.tar server-billing-fe-dev:1.0
# docker save -o postgres-billing.tar postgres-billing:17
    