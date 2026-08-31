FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
COPY server.js ./
COPY migrate.js ./
COPY index.html ./
COPY bank.html ./
COPY house-bg.png ./
COPY bank-bg.png ./
COPY data.json ./

EXPOSE 3000

CMD ["node", "--experimental-sqlite", "server.js"]
