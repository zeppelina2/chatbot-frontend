FROM node:24-bookworm-slim AS build
WORKDIR /src
# postinstall запускает quasar prepare, которому нужен исходный проект.
COPY . .
RUN yarn install --frozen-lockfile --non-interactive && yarn build

FROM caddy:2.11-alpine
COPY docker/Caddyfile docker/Caddyfile.https /etc/caddy/
COPY --from=build /src/dist/spa/ /srv/
