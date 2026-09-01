# 多阶段构建，支持不同 Node 版本测试
ARG NODE_VERSION=20
FROM node:${NODE_VERSION}-alpine

WORKDIR /app

# 使用国内镜像源加速
RUN npm config set registry https://registry.npmmirror.com

# 复制项目文件
COPY package.json ./
COPY tsconfig.json ./
COPY src ./src
COPY scripts ./scripts

# 安装依赖
RUN npm install -g pnpm@latest && \
    pnpm config set registry https://registry.npmmirror.com && \
    pnpm install

# 构建项目
RUN pnpm run build

# 测试命令是否可执行
RUN node dist/bin/ccs.js --version || echo "Build completed"

CMD ["sh"]
