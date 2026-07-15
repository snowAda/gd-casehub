# 基础镜像（默认使用华为云 SWR 镜像源；如需换源可 --build-arg BASE_IMAGE=...）
ARG BASE_IMAGE=swr.cn-north-4.myhuaweicloud.com/ddn-k8s/docker.io/node:20-alpine

# ---------- 构建阶段：编译前端 + 安装后端依赖 ----------
FROM ${BASE_IMAGE} AS build

# better-sqlite3 等原生模块需要编译工具链
RUN apk add --no-cache python3 make g++

# 前端构建
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# 生产环境前端走相对路径（/api/...），由 nginx 反代到后端
ENV VITE_API_BASE_URL=
ENV VITE_MEDIA_BASE_URL=
RUN npm run build

# 后端依赖（仅生产依赖）
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev
COPY backend/ ./

# ---------- 运行阶段 ----------
FROM ${BASE_IMAGE}

RUN apk add --no-cache nginx tini \
  && mkdir -p /data/uploads /data/db /usr/share/nginx/html /run/nginx

WORKDIR /app

COPY --from=build /app/backend ./backend
COPY --from=build /app/frontend/dist /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/http.d/default.conf
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

# 运行期可配置项（可用环境变量覆盖）
ENV PORT=3000 \
    UPLOAD_PATH=/data/uploads \
    UPLOAD_URL_PREFIX=/videos \
    COVER_URL_PREFIX=/img \
    MEDIA_BASE_URL= \
    ENABLE_STATIC_SERVE=false \
    DATABASE_PATH=/data/db/database.db \
    JWT_SECRET=change-me-in-production

VOLUME ["/data/uploads", "/data/db"]

EXPOSE 80

ENTRYPOINT ["tini", "--", "/entrypoint.sh"]
