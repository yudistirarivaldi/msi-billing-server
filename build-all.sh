# Pakai: ./build-all.sh 1.1   (tanpa argumen = 1.0)
VERSION=${1:-1.0}

echo "Building backend image $VERSION..."
docker buildx build --platform linux/amd64 -t server-billing-be-dev:$VERSION --load ./backend

echo "Building frontend image $VERSION..."
docker buildx build --platform linux/amd64 -t server-billing-fe-dev:$VERSION --load ./frontend

# echo "Building postgres image..."
# Dockerfile lewat stdin: tanpa build context, jadi isi folder project tidak ikut terkirim
# docker buildx build --platform linux/amd64 -t postgres-billing:17 --load - < Dockerfile.postgres

# Save images
echo "Saving images..."
docker save -o server-billing-be.tar server-billing-be-dev:$VERSION
docker save -o server-billing-fe.tar server-billing-fe-dev:$VERSION
# docker save -o postgres-billing.tar postgres-billing:17
