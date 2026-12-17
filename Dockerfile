FROM node:24-alpine
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY package.json server.js seed.js ./
COPY docs ./docs
ENV DB_PATH=/data/recipes.sqlite
USER node
EXPOSE 3000
CMD ["node","server.js"]
