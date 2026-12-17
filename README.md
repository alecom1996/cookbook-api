# Кулинарная книга — API

Нужен Node.js 24. Внешних зависимостей нет. Запускайте команды из папки проекта.

```sh
node --test
node server.js
```

Сервер слушает порт 3000. Файл SQLite по умолчанию создаётся в текущей папке. Настройки задаются через PORT и DB_PATH. При первом запуске создаются четыре рецепта.

[Swagger UI](http://localhost:3000/docs/) загружает библиотеку с CDN. [OpenAPI](http://localhost:3000/openapi.json) доступна локально. Пример пересчёта на три порции — [GET /recipes/1?servings=3](http://localhost:3000/recipes/1?servings=3). Допустимо от 1 до 100 порций. Пересчёт не меняет базовый рецепт.

## Docker

```sh
docker build -t cookbook-api:local .
docker run --rm -p 127.0.0.1:3000:3000 -v cookbook-data:/data cookbook-api:local
```

Приложение учебное, без авторизации, с открытым CORS. Используйте локально с демонстрационными данными.

## Ссылки

- [Кулинарная книга](https://alecom1996.github.io/cookbook-ui/)
- [Документация API](https://alecom1996.github.io/cookbook-api/)
- [Сервер](https://github.com/alecom1996/cookbook-api) и [интерфейс](https://github.com/alecom1996/cookbook-ui)
- Образ сервера — ghcr.io/alecom1996/cookbook-api:latest
