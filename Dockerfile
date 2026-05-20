# Usa l'immagine ufficiale Node
FROM node:20-alpine

# Imposta la directory di lavoro
WORKDIR /app

# Copia i file di dipendenza
COPY package.json package-lock.json ./

# Installa le dipendenze
RUN npm install

# Copia il resto del codice
COPY . .

# Esponi la porta di Vite
EXPOSE 5173

# Comando per avviare Vite
CMD ["npm", "run", "dev", "--", "--host"]