FROM node:26-alpine

WORKDIR /app

RUN apk update && apk add nano bash procps

COPY package*.json ./

RUN npm install

COPY . .

# RUN npm run build

# Alamat API backend di server (port host backend). Hanya berlaku di image, dev di laptop tetap ke localhost:3000.
ENV VITE_API_URL=http://10.20.234.101:8445/api

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]
