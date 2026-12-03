FROM node:26-alpine

WORKDIR /app

RUN apk update && apk add nano bash procps tzdata
ENV TZ=Asia/Jakarta

# Default untuk server 10.20.234.101 (non-rahasia). DB_PASSWORD dan JWT_SECRET wajib lewat --env-file saat docker run.
ENV DB_HOST=postgres-billing \
    DB_PORT=5432 \
    DB_USER=postgres \
    DB_NAME=billing_server \
    CORS_ORIGINS=http://10.20.234.101:8446

COPY package*.json ./

RUN npm install

COPY . .

EXPOSE 3000

# API. Importer CDR dijalankan dari image yang sama: docker run ... server-billing-be-dev:1.0 npm start
CMD ["npm", "run", "start:api"]
