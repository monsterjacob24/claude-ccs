#!/usr/bin/env node

/**
 * 测试 commentOutClaudeFunction 和 restoreClaudeFunction
 * 验证对 bash/zsh/fish 的函数检测、注释、恢复是否精确
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

// 导入编译后的模块
const { commentOutClaudeFunction, restoreClaudeFunction } = require('../dist/utils/shell-config');

const TEST_CASES = [
  {
    name: 'bash function 关键字形式',
    shellType: 'bash',
    input: `# my config
function claude() {
  echo "running claude"
  command claude "$@"
}
# end config`,
  },
  {
    name: 'zsh POSIX 形式',
    shellType: 'zsh',
    input: `alias ls='ls --color'

claude() {
  local project_dir="$PWD"
  if [ -f "package.json" ]; then
    echo "detected project"
  fi
  command claude "$@"
}

export PATH="$HOME/bin:$PATH"`,
  },
  {
    name: 'fish 函数',
    shellType: 'fish',
    input: `function claude
  if test -d ".claude"
    echo "project found"
  end
  command claude $argv
end`,
  },
  {
    name: 'bash 函数内有字符串中的大括号',
    shellType: 'bash',
    input: `function claude() {
  echo "{"
  echo '}'
  case "$1" in
    *) echo "default" ;;
  esac
  command claude "$@"
}`,
  },
  {
    name: 'zsh 嵌套大括号',
    shellType: 'zsh',
    input: `claude() {
  if [ -f ".git/config" ]; then
    {
      echo "nested"
    }
  fi
  command claude "$@"
}`,
  },
  {
    name: 'fish 嵌套块',
    shellType: 'fish',
    input: `function claude
  if test -d ".git"
    for file in *.txt
      echo $file
    end
  end
  command claude $argv
end`,
  },
];

function runTest(testCase) {
  const tmpFile = path.join(os.tmpdir(), `ccs-test-${Date.now()}-${Math.random().toString(36).slice(2)}`);

  try {
    // 写入原始内容
    fs.writeFileSync(tmpFile, testCase.input, 'utf-8');

    // 注释
    const commented = commentOutClaudeFunction(tmpFile, testCase.shellType);
    if (!commented) {
      throw new Error('commentOutClaudeFunction 返回 false');
    }

    const afterComment = fs.readFileSync(tmpFile, 'utf-8');

    // 检查是否包含包围标记
    if (!afterComment.includes('# >>> CCS commented user claude function >>>')) {
      throw new Error('注释后未找到起始标记');
    }
    if (!afterComment.includes('# <<< CCS commented user claude function <<<')) {
      throw new Error('注释后未找到结束标记');
    }

    // 检查函数内容是否被注释（每行应该以 # 开头）
    const lines = afterComment.split('\n');
    let inBlock = false;
    for (const line of lines) {
      if (line === '# >>> CCS commented user claude function >>>') {
        inBlock = true;
        continue;
      }
      if (line === '# <<< CCS commented user claude function <<<') {
        inBlock = false;
        continue;
      }
      if (inBlock && line.trim() && !line.startsWith('#')) {
        throw new Error(`块内有未被注释的行: ${line}`);
      }
    }

    // 恢复
    const restored = restoreClaudeFunction(tmpFile);
    if (!restored) {
      throw new Error('restoreClaudeFunction 返回 false');
    }

    const afterRestore = fs.readFileSync(tmpFile, 'utf-8');

    // 验证恢复后与原始内容一致
    if (afterRestore !== testCase.input) {
      console.error('原始内容:\n', testCase.input);
      console.error('\n恢复后内容:\n', afterRestore);
      throw new Error('恢复后内容与原始内容不一致');
    }

    console.log(`✅ ${testCase.name}`);
  } catch (error) {
    console.error(`❌ ${testCase.name}: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
}

console.log('开始测试 shell function 注释和恢复...\n');

for (const testCase of TEST_CASES) {
  runTest(testCase);
}

console.log('\n测试完成');
