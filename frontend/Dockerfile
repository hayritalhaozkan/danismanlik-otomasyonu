# Node.js LTS tabanlı imaj
FROM node:20-alpine

# Çalışma dizini
WORKDIR /usr/src/app

# Bağımlılıkları kopyala ve yükle
COPY package*.json ./
RUN npm install --package-lock=false

# Kaynak kodları kopyala
COPY . .

# Vite sunucu portu
EXPOSE 5173

# Vite geliştirme sunucusunu 0.0.0.0 üzerinden başlat
CMD ["npm", "run", "dev"]
