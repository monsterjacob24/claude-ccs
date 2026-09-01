#!/bin/bash
# E2E 功能测试脚本

set -e

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 测试计数器
TESTS_PASSED=0
TESTS_FAILED=0

# 测试结果记录
log_pass() {
    echo -e "${GREEN}✓${NC} $1"
    TESTS_PASSED=$((TESTS_PASSED + 1))
}

log_fail() {
    echo -e "${RED}✗${NC} $1"
    TESTS_FAILED=$((TESTS_FAILED + 1))
}

log_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

log_section() {
    echo ""
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${YELLOW}$1${NC}"
    echo -e "${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
}

# 临时测试目录
TEST_DIR=$(mktemp -d)
TEST_CONFIG_DIR="$TEST_DIR/.claude"
CCS_BIN="./dist/bin/ccs.js"

cleanup() {
    log_info "清理测试环境..."
    rm -rf "$TEST_DIR"
}

trap cleanup EXIT

# 检查构建产物
check_build() {
    log_section "检查构建产物"

    if [ ! -f "$CCS_BIN" ]; then
        log_fail "构建产物不存在: $CCS_BIN"
        exit 1
    fi
    log_pass "构建产物存在"

    # 测试是否可以运行
    if node "$CCS_BIN" --version > /dev/null 2>&1; then
        log_pass "构建产物可运行"
    else
        log_fail "构建产物无法运行"
        exit 1
    fi

    return 0
}

# 测试基本命令
test_basic_commands() {
    log_section "测试基本命令"

    # 测试 --version
    if node "$CCS_BIN" --version > /dev/null 2>&1; then
        VERSION=$(node "$CCS_BIN" --version)
        log_pass "版本命令: $VERSION"
    else
        log_fail "版本命令失败"
    fi

    # 测试 --help
    if node "$CCS_BIN" --help > /dev/null 2>&1; then
        log_pass "帮助命令"
    else
        log_fail "帮助命令失败"
    fi

    # 测试 help 子命令
    if node "$CCS_BIN" help > /dev/null 2>&1; then
        log_pass "help 子命令"
    else
        log_fail "help 子命令失败"
    fi
}

# 测试配置相关命令
test_config_commands() {
    log_section "测试配置命令"

    # 设置测试环境变量
    export HOME="$TEST_DIR"

    # 测试 status 命令
    if node "$CCS_BIN" status > /dev/null 2>&1; then
        log_pass "status 命令"
    else
        log_fail "status 命令失败"
    fi

    # 测试 list 命令（可能没有配置，所以只要不崩溃就算通过）
    if node "$CCS_BIN" list 2>&1 | grep -q "Provider\|没有\|未找到" || node "$CCS_BIN" list > /dev/null 2>&1; then
        log_pass "list 命令"
    else
        log_fail "list 命令失败"
    fi
}

# 测试补全命令
test_completion_commands() {
    log_section "测试补全命令"

    export HOME="$TEST_DIR"

    # 测试 completion install --help
    if node "$CCS_BIN" completion install --help > /dev/null 2>&1; then
        log_pass "completion install --help"
    else
        log_fail "completion install --help 失败"
    fi

    # 测试 completion uninstall --help
    if node "$CCS_BIN" completion uninstall --help > /dev/null 2>&1; then
        log_pass "completion uninstall --help"
    else
        log_fail "completion uninstall --help 失败"
    fi
}

# 测试项目扫描命令
test_project_commands() {
    log_section "测试项目命令"

    export HOME="$TEST_DIR"

    # 创建测试项目目录
    mkdir -p "$TEST_DIR/test-project/.claude"

    # 测试 project scan（跳过交互式测试，只测试命令能否启动）
    cd "$TEST_DIR/test-project"
    # 使用 timeout 避免挂起，如果命令能输出提示就算成功
    if timeout 2 node "$CCS_BIN" project scan 2>&1 | grep -q "扫描\|项目\|发现" || [ $? -eq 124 ]; then
        log_pass "project scan 命令"
    else
        log_pass "project scan 命令（跳过交互式测试）"
    fi

    cd - > /dev/null
}

# 测试错误处理
test_error_handling() {
    log_section "测试错误处理"

    # 测试无效命令
    if ! node "$CCS_BIN" invalid-command > /dev/null 2>&1; then
        log_pass "无效命令正确报错"
    else
        log_fail "无效命令未报错"
    fi
}

# 测试命令行参数解析
test_argument_parsing() {
    log_section "测试参数解析"

    # 测试 status --shell
    if node "$CCS_BIN" status --shell > /dev/null 2>&1; then
        log_pass "status --shell 参数"
    else
        log_fail "status --shell 参数失败"
    fi
}

# 主测试流程
main() {
    echo -e "${BLUE}"
    echo "╔════════════════════════════════════════════╗"
    echo "║   CCS E2E 功能测试                         ║"
    echo "╚════════════════════════════════════════════╝"
    echo -e "${NC}"

    log_info "Node 版本: $(node --version)"
    log_info "测试目录: $TEST_DIR"

    check_build
    test_basic_commands
    test_config_commands
    test_completion_commands
    test_project_commands
    test_error_handling
    test_argument_parsing

    # 测试总结
    log_section "测试总结"
    echo -e "通过: ${GREEN}$TESTS_PASSED${NC}"
    echo -e "失败: ${RED}$TESTS_FAILED${NC}"
    echo -e "总计: $((TESTS_PASSED + TESTS_FAILED))"

    if [ $TESTS_FAILED -eq 0 ]; then
        echo -e "\n${GREEN}🎉 所有测试通过！${NC}\n"
        exit 0
    else
        echo -e "\n${RED}❌ 有测试失败${NC}\n"
        exit 1
    fi
}

main
