FROM node:26-alpine

WORKDIR /app

RUN apk update && apk add nano bash procps tzdata
ENV TZ=Asia/Jakarta

COPY package*.json ./

RUN npm install

COPY . .

# Konfigurasi server ikut di image sebagai .env (dibaca dotenv). Isi dari backend/.env.docker, bukan .env laptop.
RUN mv .env.docker .env

EXPOSE 3000

# API. Importer CDR dijalankan dari image yang sama: docker run ... server-billing-be-dev:1.0 npm run start:importer
CMD ["npm", "start"]
