# 对外案例展示页面项目

## 项目概述

对外案例展示页面是一个用于展示企业成功案例的平台，支持视频内容的播放和下载，采用卡片式布局，通过分享码控制访问权限，不同渠道可展示不同内容，并记录用户行为日志。同时提供管理后台用于内容管理和权限控制。

## 技术栈

### 前端
- React
- React Router
- Tailwind CSS
- Video.js
- Vite

### 后端
- Node.js
- Express
- MongoDB
- Mongoose
- Multer
- JWT

## 目录结构

```
case-showcase/
├── backend/           # 后端代码
│   ├── models/        # 数据库模型
│   ├── routes/        # API路由
│   ├── uploads/       # 上传文件存储
│   ├── config.js      # 配置文件
│   ├── index.js       # 主入口文件
│   ├── package.json   # 依赖配置
│   └── .env           # 环境变量
├── frontend/          # 前端代码
│   ├── src/           # 源代码
│   │   ├── pages/     # 页面组件
│   │   │   ├── admin/ # 管理后台页面
│   │   ├── App.jsx    # 应用入口
│   │   └── main.jsx   # 主文件
│   ├── index.html     # HTML模板
│   ├── package.json   # 依赖配置
│   ├── tailwind.config.js # Tailwind配置
│   └── postcss.config.js  # PostCSS配置
├── PRD.md             # 产品需求文档
└── UI-Design.md       # UI设计文档
```

## 安装步骤

### 后端安装
1. 进入后端目录
   ```bash
   cd case-showcase/backend
   ```
2. 安装依赖
   ```bash
   npm install
   ```
3. 启动开发服务器
   ```bash
   npm run dev
   ```
   后端服务器将运行在 http://localhost:3000

### 前端安装
1. 进入前端目录
   ```bash
   cd case-showcase/frontend
   ```
2. 安装依赖
   ```bash
   npm install
   ```
3. 启动开发服务器
   ```bash
   npm run dev
   ```
   前端服务器将运行在 http://localhost:5174

## 使用指南

### 管理后台
1. 访问管理后台登录页：http://localhost:5174/admin/login
2. 登录后进入Dashboard，可管理视频、案例、渠道、分享码和查看日志

### 前端页面
1. 访问前端页面：http://localhost:5174
2. 输入分享码进行认证
3. 认证通过后查看案例列表
4. 点击案例卡片进入详情页，可播放和下载视频

## 功能说明

### 前端功能
- 分享码认证：访问页面时需要输入分享码进行认证
- 案例卡片展示：以卡片形式展示案例，包含标题、描述和视频预览
- 视频播放：支持视频播放、暂停、进度控制、音量调节和全屏播放
- 视频下载：提供视频下载功能
- 渠道内容控制：根据不同渠道展示不同的案例内容
- 行为日志记录：记录页面打开、视频播放和下载行为

### 管理后台功能
- 视频管理：上传、列表、编辑和删除视频
- 案例管理：新增、列表、编辑和删除案例，关联视频
- 渠道管理：新增、列表、编辑、删除渠道，关联案例
- 分享码管理：生成、列表和删除分享码，关联渠道
- 日志管理：查看用户行为日志，支持按类型、时间等筛选

## 性能优化

- 组件懒加载：使用React.lazy和Suspense实现组件懒加载
- 图片懒加载：使用loading="lazy"属性实现图片懒加载
- 视频预加载：使用preload="metadata"策略优化视频加载
- 响应式设计：适配不同设备屏幕尺寸

## 部署指南

### 后端部署
1. 构建生产版本
   ```bash
   cd case-showcase/backend
   npm run build
   ```
2. 部署到服务器
   - 使用PM2管理进程
   ```bash
   npm install -g pm2
   pm2 start index.js --name case-showcase-backend
   ```

### 前端部署
1. 构建生产版本
   ```bash
   cd case-showcase/frontend
   npm run build
   ```
2. 部署到静态文件服务器
   - 将dist目录内容部署到Nginx、Apache等静态文件服务器
   - 配置反向代理到后端API

## 环境变量配置

### 后端环境变量（.env）
```
PORT=3000
MONGO_URI=mongodb://localhost:27017/case-showcase
JWT_SECRET=your-secret-key-for-jwt-token
```

## 注意事项

- 确保MongoDB服务正常运行
- 上传目录（uploads）需要有写入权限
- 生产环境中需要配置HTTPS
- 生产环境中需要设置强密码和JWT密钥

## 开发说明

- 前端使用Vite进行开发和构建
- 后端使用Nodemon进行开发热重载
- 代码风格遵循ESLint和Prettier规范

## 许可证

MIT License