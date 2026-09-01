#!/bin/bash
# Docker 多版本 Node.js 测试脚本

set -e

VERSIONS=("18" "20" "22")
PROJECT_NAME="cc-provider-switcher"

echo "🚀 开始测试 ${PROJECT_NAME} 在不同 Node.js 版本下的兼容性..."
echo ""

for VERSION in "${VERSIONS[@]}"; do
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "📦 测试 Node.js ${VERSION}"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

    # 构建镜像
    docker build \
        --build-arg NODE_VERSION=${VERSION} \
        -t ${PROJECT_NAME}:node${VERSION} \
        -f test/Dockerfile \
        . || {
            echo "❌ Node.js ${VERSION} 构建失败"
            exit 1
        }

    echo "✅ Node.js ${VERSION} 构建成功"
    echo ""
done

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🎉 所有版本测试通过！"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# 清理镜像（可选）
read -p "是否清理测试镜像？(y/N) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    for VERSION in "${VERSIONS[@]}"; do
        docker rmi ${PROJECT_NAME}:node${VERSION}
    done
    echo "🧹 镜像已清理"
fi
