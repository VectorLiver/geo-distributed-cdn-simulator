FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY . .

# Install curl for health checks
RUN apk add --no-cache curl

EXPOSE 3000

CMD ["npm", "start"]
