import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { MARKER_START, MARKER_END, hasCCSIntegration } from '../templates/shell-functions';
import type { ShellType } from './shell-detector';

/**
 * 读取配置文件内容
 */
export function readConfigFile(filePath: string): string {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch (error: any) {
    throw new Error(`Failed to read config file: ${error.message}`);
  }
}

/**
 * 写入配置文件内容
 */
export function writeConfigFile(filePath: string, content: string): void {
  try {
    fs.writeFileSync(filePath, content, 'utf-8');
  } catch (error: any) {
    throw new Error(`Failed to write config file: ${error.message}`);
  }
}

/**
 * 用户自定义 claude function 被 CCS 注释后的包围标记
 * 用于 teardown 时定位并恢复整个函数块
 */
const FN_COMMENT_START = '# >>> CCS commented user claude function >>>';
const FN_COMMENT_END = '# <<< CCS commented user claude function <<<';

/**
 * 匹配 claude function 定义起始行的正则
 * - bash/zsh 关键字形式：function claude [()] {
 * - fish 形式：function claude
 * - POSIX 形式：claude() {
 * 允许前导缩进
 */
const CLAUDE_FUNCTION_PATTERNS = [
  /^[ \t]*function\s+claude\b/m, // bash/zsh `function claude` 或 fish `function claude`
  /^[ \t]*claude\s*\(\s*\)/m,    // POSIX `claude()`
];

/**
 * 判断单行是否为 claude function 定义起始
 */
function isClaudeFunctionStart(line: string): boolean {
  return /^[ \t]*function\s+claude\b/.test(line) || /^[ \t]*claude\s*\(\s*\)/.test(line);
}

/**
 * 剥离 shell 行中的字符串字面量与行内注释，避免其中的大括号干扰计数
 * 注意：不追求 100% 准确（heredoc、转义、嵌套引号等极端情况仍可能误判），
 * 但能覆盖 echo "{"、# comment } 等常见场景
 */
function stripShellNoise(line: string): string {
  let s = line;
  s = s.replace(/'[^']*'/g, '');         // 单引号字符串
  s = s.replace(/"(\\.|[^"\\])*"/g, ''); // 双引号字符串（含简单转义）
  s = s.replace(/(^|[ \t])#.*$/, '$1');  // 行内注释（# 前为行首或空白）
  return s;
}

/**
 * 从 startIndex 起定位 claude function 的结束行索引
 * - fish：用块关键字栈（function/if/while/for/switch/begin 开块，end 闭块）
 * - bash/zsh：用大括号计数（先剥离字符串/注释）
 */
function findFunctionEnd(lines: string[], startIndex: number, shellType: ShellType): number {
  if (shellType === 'fish') {
    let depth = 0;
    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i];
      if (/^[ \t]*(function|if|while|for|switch|begin)\b/.test(line)) {
        depth++;
      }
      if (/^[ \t]*end\b/.test(line)) {
        depth--;
      }
      if (i > startIndex && depth <= 0) {
        return i;
      }
    }
    return lines.length - 1;
  }

  // bash/zsh：大括号计数
  let brace = 0;
  let seenOpen = false;
  for (let i = startIndex; i < lines.length; i++) {
    const cleaned = stripShellNoise(lines[i]);
    const opens = (cleaned.match(/\{/g) || []).length;
    const closes = (cleaned.match(/\}/g) || []).length;
    brace += opens - closes;
    if (opens > 0) {
      seenOpen = true;
    }
    if (seenOpen && brace <= 0) {
      return i;
    }
  }
  return lines.length - 1;
}

/**
 * 检测是否已存在 claude 配置
 */
export function hasClaudeConfig(content: string): boolean {
  return CLAUDE_FUNCTION_PATTERNS.some(pattern => pattern.test(content)) || hasClaudeAlias(content);
}

/**
 * 检测是否存在 claude alias
 */
export function hasClaudeAlias(content: string): boolean {
  return /^[ \t]*alias\s+claude=/m.test(content);
}

/**
 * 检测是否存在 claude function（非 CCS 安装的）
 */
export function hasClaudeFunction(content: string): boolean {
  // 如果有 function 定义，但不是 CCS 安装的
  return CLAUDE_FUNCTION_PATTERNS.some(pattern => pattern.test(content)) && !hasCCSIntegration(content);
}

/**
 * 检测是否存在被 CCS 注释的用户 claude function
 */
export function hasCommentedClaudeFunction(content: string): boolean {
  return content.includes(FN_COMMENT_START);
}

/**
 * 追加 function 到配置文件
 */
export function appendFunction(filePath: string, functionContent: string): void {
  const content = readConfigFile(filePath);

  // 检查是否已经安装
  if (hasCCSIntegration(content)) {
    throw new Error('CCS integration is already installed');
  }

  // 追加内容（确保前后有空行）
  const newContent = content.trim() + '\n\n' + functionContent + '\n';
  writeConfigFile(filePath, newContent);
}

/**
 * 移除 function（通过标记注释识别）
 */
export function removeFunction(filePath: string): boolean {
  const content = readConfigFile(filePath);

  // 检查是否已安装
  if (!hasCCSIntegration(content)) {
    return false;
  }

  // 查找标记位置
  const startIndex = content.indexOf(MARKER_START);
  const endIndex = content.indexOf(MARKER_END);

  if (startIndex === -1 || endIndex === -1) {
    throw new Error('CCS integration markers not found');
  }

  // 移除整个块（包括前后的空行）
  const before = content.substring(0, startIndex).trimEnd();
  const after = content.substring(endIndex + MARKER_END.length).trimStart();

  const newContent = before + (before && after ? '\n\n' : '\n') + after;
  writeConfigFile(filePath, newContent);

  return true;
}

/**
 * 备份配置文件
 */
export function backupConfigFile(filePath: string): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = `${filePath}.backup.${timestamp}`;

  try {
    fs.copyFileSync(filePath, backupPath);
    return backupPath;
  } catch (error: any) {
    throw new Error(`Failed to backup config file: ${error.message}`);
  }
}

/**
 * 检查是否已安装 CCS 集成
 */
export function isInstalled(filePath: string): boolean {
  try {
    const content = readConfigFile(filePath);
    return hasCCSIntegration(content);
  } catch {
    return false;
  }
}

/**
 * 提取 claude alias 的参数
 */
export function extractClaudeAliasArgs(content: string): string | null {
  // 匹配 alias claude='claude xxx' 或 alias claude="claude xxx"
  const aliasPattern = /^alias\s+claude\s*=\s*['"]claude\s+(.+?)['"]/m;
  const match = content.match(aliasPattern);

  if (match && match[1]) {
    return match[1].trim();
  }

  return null;
}

/**
 * 恢复被 CCS 注释的 claude alias
 */
export function restoreClaudeAlias(filePath: string): boolean {
  const content = readConfigFile(filePath);

  // 查找被 CCS 注释的 alias
  const lines = content.split('\n');
  let modified = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // 匹配被 CCS 注释的 alias
    if (/^#\s*alias\s+claude\s*=.*# Commented by CCS install/.test(line)) {
      // 移除注释，恢复原始 alias
      lines[i] = line
        .replace(/^#\s*/, '')
        .replace(/\s+# Commented by CCS install.*$/, '');
      modified = true;
    }
  }

  if (modified) {
    writeConfigFile(filePath, lines.join('\n'));
    return true;
  }

  return false;
}
export function commentOutClaudeAlias(filePath: string): boolean {
  const content = readConfigFile(filePath);

  // 查找 alias claude 行
  const lines = content.split('\n');
  let modified = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // 匹配未被注释的 alias claude
    if (/^alias\s+claude\s*=/.test(line)) {
      lines[i] = `# ${line}  # Commented by CCS install`;
      modified = true;
    }
  }

  if (modified) {
    writeConfigFile(filePath, lines.join('\n'));
    return true;
  }

  return false;
}

/**
 * 注释掉用户自定义的 claude function
 * 根据 shellType 选择函数边界定位策略：
 * - fish 用块关键字栈，bash/zsh 用大括号计数（先剥离字符串/注释）
 * 被注释的整块用成对包围标记包裹，供 teardown 时精确恢复
 */
export function commentOutClaudeFunction(filePath: string, shellType: ShellType): boolean {
  const content = readConfigFile(filePath);
  const lines = content.split('\n');
  const output: string[] = [];
  let modified = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (isClaudeFunctionStart(line)) {
      const endIndex = findFunctionEnd(lines, i, shellType);

      // 用包围标记包裹被注释的函数块
      output.push(FN_COMMENT_START);
      for (let j = i; j <= endIndex; j++) {
        output.push(`# ${lines[j]}`);
      }
      output.push(FN_COMMENT_END);

      modified = true;
      i = endIndex; // 跳过已处理的行
      continue;
    }

    output.push(line);
  }

  if (modified) {
    writeConfigFile(filePath, output.join('\n'));
    return true;
  }

  return false;
}

/**
 * 恢复被 CCS 注释的用户 claude function
 * 移除包围标记，并去掉每行的注释前缀
 */
export function restoreClaudeFunction(filePath: string): boolean {
  const content = readConfigFile(filePath);
  const lines = content.split('\n');
  const output: string[] = [];
  let modified = false;
  let inBlock = false;

  for (const line of lines) {
    if (line === FN_COMMENT_START) {
      inBlock = true;
      modified = true;
      continue;
    }

    if (line === FN_COMMENT_END) {
      inBlock = false;
      continue;
    }

    if (inBlock) {
      // 去掉注释前缀 "# "（注释时统一加的）
      output.push(line.replace(/^# ?/, ''));
    } else {
      output.push(line);
    }
  }

  if (modified) {
    writeConfigFile(filePath, output.join('\n'));
    return true;
  }

  return false;
}

/**
 * 获取重载 shell 配置的命令
 * 注意：由于 Node.js 进程无法直接修改父 shell 的环境，
 * 这个函数返回一个命令字符串供用户执行
 */
export function getReloadCommand(shellType: ShellType, configPath: string): string {
  switch (shellType) {
    case 'bash':
    case 'zsh':
      return `unset -f claude 2>/dev/null; source ${configPath}`;
    case 'fish':
      return `functions -e claude 2>/dev/null; source ${configPath}`;
    default:
      return `source ${configPath}`;
  }
}

/**
 * 尝试在当前 shell 中重载配置
 * 通过输出 shell 命令到 stdout，让用户通过 eval 执行
 */
export function generateReloadScript(shellType: ShellType, configPath: string): string {
  const reloadCmd = getReloadCommand(shellType, configPath);

  // 生成一个可以被 eval 的脚本
  return `eval "${reloadCmd}"`;
}
