# Node.js LTS sürümü
FROM node:20-alpine

# Çalışma dizini
WORKDIR /usr/src/app

# Bağımlılık dosyalarını kopyala ve yükle
COPY package*.json ./
RUN npm install

# Uygulama kaynak kodlarını kopyala
COPY . .

# Backend portunu dışarı aç
EXPOSE 3000

# Uygulamayı başlat
CMD ["npm", "start"]
