# 测试指南

## 推荐方案：NVM 多版本测试（快速 + 全面）

### 快速开始

```bash
# 一键测试所有 Node 版本（18, 20, 22）+ 完整功能测试
./test/multi-node-test.sh
```

这个脚本会：
- ✅ 自动切换 Node 版本（使用 nvm）
- ✅ 运行完整的 E2E 功能测试
- ✅ 测试所有主要命令和功能
- ✅ 生成详细的测试报告

### 单独运行 E2E 测试

```bash
# 在当前 Node 版本下运行功能测试
npm run build
./test/e2e-test.sh
```

E2E 测试覆盖：
- 基本命令（--version, --help, help）
- 配置命令（status, list, config）
- 补全命令（completion install/uninstall）
- 项目命令（project scan）
- 错误处理
- 参数解析

---

## 备选方案：Docker 多版本测试（隔离环境）

### 快速开始

```bash
# 测试所有支持的 Node.js 版本（18, 20, 22）
./test/docker-test.sh
```

### 测试单个版本

```bash
# 测试 Node.js 18
docker build --build-arg NODE_VERSION=18 -t cc-provider-switcher:node18 -f test/Dockerfile .

# 测试 Node.js 20
docker build --build-arg NODE_VERSION=20 -t cc-provider-switcher:node20 -f test/Dockerfile .

# 测试 Node.js 22
docker build --build-arg NODE_VERSION=22 -t cc-provider-switcher:node22 -f test/Dockerfile .
```

### 进入容器调试

```bash
# 构建并进入容器
docker build --build-arg NODE_VERSION=20 -t cc-provider-switcher:node20 -f test/Dockerfile .
docker run -it cc-provider-switcher:node20 sh

# 在容器内测试命令
node dist/bin/ccs.js --help
node dist/bin/ccs.js list
```

### 清理镜像

```bash
docker rmi cc-provider-switcher:node18 cc-provider-switcher:node20 cc-provider-switcher:node22
```

---

## 测试脚本说明

### multi-node-test.sh
- 使用 nvm 切换 Node 版本
- 对每个版本运行完整的 E2E 测试
- 生成测试总结报告

### e2e-test.sh
- 测试所有主要 CLI 命令
- 验证错误处理
- 检查参数解析
- 使用临时目录隔离测试环境

### docker-test.sh
- 使用 Docker 构建隔离环境
- 测试多个 Node 版本
- 适合 CI/CD 环境
