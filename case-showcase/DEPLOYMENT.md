# 视频文件存储配置说明

## 可配置项

| 环境变量 | 说明 | 示例 |
|---------|------|------|
| `UPLOAD_PATH` | 视频/封面上传后的本地存储目录 | `/Users/sam/Downloads/GD` |
| `UPLOAD_URL_PREFIX` | 视频文件的访问 URL 前缀 | `/videos` |
| `COVER_URL_PREFIX` | 封面图片的访问 URL 前缀 | `/img` |
| `MEDIA_BASE_URL` | 媒体文件的完整访问域名（可选） | `http://localhost:3000` |
| `ENABLE_STATIC_SERVE` | 是否由 Node.js 提供静态文件服务 | `true` / `false` |

前端对应配置（`frontend/.env`）：

| 环境变量 | 说明 | 示例 |
|---------|------|------|
| `VITE_API_BASE_URL` | 后端 API 地址 | `http://localhost:3000` |
| `VITE_MEDIA_BASE_URL` | 媒体文件访问地址 | `http://localhost:3000` |

## 配置示例

### backend/.env
```bash
UPLOAD_PATH=/Users/sam/Downloads/GD
UPLOAD_URL_PREFIX=/videos
COVER_URL_PREFIX=/img
MEDIA_BASE_URL=http://localhost:3000
ENABLE_STATIC_SERVE=true
```

### backend/config.js
配置项从环境变量读取，上传和访问路径均由此统一管理。

## Nginx 配置

参考 `nginx.conf.example`，`location` 路径需与 `UPLOAD_URL_PREFIX`、`COVER_URL_PREFIX` 保持一致，`alias` 指向 `UPLOAD_PATH`：

```nginx
# 视频文件静态服务（UPLOAD_URL_PREFIX=/videos）
location /videos/ {
    alias /Users/sam/Downloads/GD/;
    autoindex off;
    expires 30d;
    client_max_body_size 500M;
}

# 封面图片静态服务（COVER_URL_PREFIX=/img）
location /img/ {
    alias /Users/sam/Downloads/GD/;
    autoindex off;
    expires 30d;
    client_max_body_size 500M;
}
```

## 部署步骤

### 1. 准备目录
```bash
mkdir -p /Users/sam/Downloads/GD
mkdir -p /Users/sam/Env/nginx-1.29.7/html/frontend
```

### 2. 配置环境变量
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# 根据实际情况修改路径和前缀
```

### 3. 配置 nginx（生产环境）
```bash
cp nginx.conf.example /Users/sam/Env/nginx-1.29.7/conf/nginx.conf
# 修改 location 路径和 alias 目录，与 .env 保持一致
# 生产环境将 ENABLE_STATIC_SERVE 设为 false
```

### 4. 启动服务
```bash
# nginx
cd /Users/sam/Env/nginx-1.29.7 && ./sbin/nginx

# 后端
cd backend && npm install && node index.js

# 前端
cd frontend && npm install && npm run build
cp -r dist/* /Users/sam/Env/nginx-1.29.7/html/frontend/
```

## 本地开发模式

无需 nginx 时，在 `backend/.env` 中设置：

```bash
ENABLE_STATIC_SERVE=true
MEDIA_BASE_URL=http://localhost:3000
```

Node.js 会自动将 `UPLOAD_URL_PREFIX` 和 `COVER_URL_PREFIX` 映射到 `UPLOAD_PATH` 目录。

前端开发服务器配置（`frontend/.env`）：

```bash
VITE_API_BASE_URL=http://localhost:3000
VITE_MEDIA_BASE_URL=http://localhost:3000
```

## 测试

1. 在后台管理页面上传视频
2. 确认文件保存在 `UPLOAD_PATH` 目录
3. 通过 `{MEDIA_BASE_URL}{UPLOAD_URL_PREFIX}/文件名` 访问视频
4. 在案例详情页验证视频播放和下载

## 注意事项

1. `UPLOAD_URL_PREFIX` 必须与 nginx 的 `location` 路径一致
2. `UPLOAD_PATH` 目录需有 Node.js 进程的写权限
3. nginx 的 `client_max_body_size` 需大于最大视频文件大小
4. 修改配置后需重启后端服务；修改前端 `.env` 后需重启 Vite 开发服务器

## Docker 部署

镜像内使用 nginx + Node.js 单容器运行，容器内 `UPLOAD_PATH` 固定为 `/data/uploads`，通过 volume 映射到宿主机目录。

### 1. 构建镜像

```bash
cd case-showcase
docker build -t case-showcase:latest .
```

### 2. 使用 docker compose 启动（推荐）

```bash
cp docker-compose.env.example .env
# 编辑 .env，设置 HOST_UPLOAD_PATH 为宿主机存储目录
docker compose up -d
```

默认访问地址：http://localhost:8080

### 3. 直接使用 docker run

```bash
mkdir -p /path/on/host/uploads /path/on/host/db

docker run -d \
  --name case-showcase \
  -p 8080:80 \
  -e JWT_SECRET=your-secret \
  -v /path/on/host/uploads:/data/uploads \
  -v /path/on/host/db:/data/db \
  case-showcase:latest
```

### Volume 映射说明

| 容器路径 | 宿主机变量 | 说明 |
|---------|-----------|------|
| `/data/uploads` | `HOST_UPLOAD_PATH` | 视频/封面文件存储（对应 `UPLOAD_PATH`） |
| `/data/db` | `HOST_DB_PATH` | SQLite 数据库持久化 |

上传的文件会写入容器内 `/data/uploads`，实际保存在宿主机 `HOST_UPLOAD_PATH` 目录中，容器重建后数据不丢失。
