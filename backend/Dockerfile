FROM node:26-alpine

WORKDIR /app

RUN apk update && apk add nano bash procps tzdata
ENV TZ=Asia/Jakarta
# Menimpa DB_HOST di .env (dotenv tidak menimpa env yang sudah ada): di server Postgres = container postgres-billing
ENV DB_HOST=postgres-billing

COPY package*.json ./

RUN npm install

COPY . .

EXPOSE 3000

# API. Importer CDR dijalankan dari image yang sama: docker run ... server-billing-be-dev:1.0 npm run start:importer
CMD ["npm", "start"]
