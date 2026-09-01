#!/bin/bash
# 多 Node 版本测试脚本（使用 nvm）

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# 要测试的 Node 版本
NODE_VERSIONS=("18" "20" "22")

# 检查 nvm 是否安装
check_nvm() {
    if [ ! -f "$HOME/.nvm/nvm.sh" ]; then
        echo -e "${RED}错误: 未找到 nvm${NC}"
        echo "请先安装 nvm: https://github.com/nvm-sh/nvm"
        exit 1
    fi

    # 加载 nvm
    export NVM_DIR="$HOME/.nvm"
    [ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
}

# 测试单个 Node 版本
test_node_version() {
    local version=$1

    echo ""
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${YELLOW}📦 测试 Node.js ${version}${NC}"
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

    # 切换 Node 版本
    if ! nvm use "$version" > /dev/null 2>&1; then
        echo -e "${BLUE}ℹ${NC} Node.js ${version} 未安装，正在安装..."
        nvm install "$version"
        nvm use "$version"
    fi

    echo -e "${BLUE}ℹ${NC} 当前 Node 版本: $(node --version)"
    echo -e "${BLUE}ℹ${NC} 当前 npm 版本: $(npm --version)"

    # 重新安装依赖（使用 enpm）
    echo -e "${BLUE}ℹ${NC} 安装依赖..."
    enpm install > /dev/null 2>&1

    # 构建项目
    echo -e "${BLUE}ℹ${NC} 构建项目..."
    if enpm run build > /dev/null 2>&1; then
        echo -e "${GREEN}✓${NC} 构建成功"
    else
        echo -e "${RED}✗${NC} 构建失败"
        return 1
    fi

    # 运行 E2E 测试
    echo -e "${BLUE}ℹ${NC} 运行功能测试..."
    if ./test/e2e-test.sh; then
        echo -e "${GREEN}✓${NC} Node.js ${version} 测试通过"
        return 0
    else
        echo -e "${RED}✗${NC} Node.js ${version} 测试失败"
        return 1
    fi
}

# 主流程
main() {
    echo -e "${BLUE}"
    echo "╔════════════════════════════════════════════╗"
    echo "║   CCS 多 Node 版本兼容性测试               ║"
    echo "╚════════════════════════════════════════════╝"
    echo -e "${NC}"

    check_nvm

    local failed_versions=()
    local passed_versions=()

    for version in "${NODE_VERSIONS[@]}"; do
        if test_node_version "$version"; then
            passed_versions+=("$version")
        else
            failed_versions+=("$version")
        fi
    done

    # 测试总结
    echo ""
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${YELLOW}测试总结${NC}"
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

    if [ ${#passed_versions[@]} -gt 0 ]; then
        echo -e "${GREEN}✓ 通过的版本:${NC} ${passed_versions[*]}"
    fi

    if [ ${#failed_versions[@]} -gt 0 ]; then
        echo -e "${RED}✗ 失败的版本:${NC} ${failed_versions[*]}"
    fi

    if [ ${#failed_versions[@]} -eq 0 ]; then
        echo -e "\n${GREEN}🎉 所有 Node 版本测试通过！${NC}\n"
        exit 0
    else
        echo -e "\n${RED}❌ 部分 Node 版本测试失败${NC}\n"
        exit 1
    fi
}

main
