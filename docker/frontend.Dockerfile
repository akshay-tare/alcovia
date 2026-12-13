FROM node:22-alpine AS build

WORKDIR /workspace
COPY package.json package-lock.json ./
COPY apps ./apps
RUN npm ci

ARG APP_WORKSPACE
ARG APP_DIRECTORY
RUN npm --workspace "${APP_WORKSPACE}" run build

FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
ARG APP_DIRECTORY
COPY --from=build /workspace/apps/${APP_DIRECTORY}/dist/ /usr/share/nginx/html/
EXPOSE 80
