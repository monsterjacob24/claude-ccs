import { readFileSync, existsSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import type { Profile, ShellType } from '../types';
import { ANTHROPIC_ENV_KEYS } from '../constants';

/**
 * 检测用户的 shell 类型
 */
export function detectShellType(): ShellType {
  const shell = process.env.SHELL || '';

  if (shell.includes('zsh')) {
    return 'zsh';
  } else if (shell.includes('bash')) {
    return 'bash';
  }

  return 'unknown';
}

/**
 * 获取 shell 配置文件路径
 */
export function getShellConfigPath(shellType?: ShellType): string | null {
  const type = shellType || detectShellType();
  const home = homedir();

  const paths: Record<string, string[]> = {
    zsh: [
      join(home, '.zshrc'),
      join(home, '.zprofile'),
    ],
    bash: [
      join(home, '.bashrc'),
      join(home, '.bash_profile'),
      join(home, '.profile'),
    ],
  };

  const candidates = paths[type] || [];

  for (const path of candidates) {
    if (existsSync(path)) {
      return path;
    }
  }

  return null;
}

/**
 * 解析 shell 配置文件中的环境变量
 * 支持格式：
 * - export ANTHROPIC_BASE_URL="https://api.anthropic.com"
 * - export ANTHROPIC_BASE_URL='https://api.anthropic.com'
 * - export ANTHROPIC_BASE_URL=https://api.anthropic.com
 * - ANTHROPIC_BASE_URL="https://api.anthropic.com"
 */
export function parseShellConfig(content: string): Partial<Profile> {
  const result: Partial<Profile> = {};

  // 匹配 export VAR=value 或 VAR=value 格式
  const regex = /^(?:export\s+)?([A-Z_]+)=(['"]?)(.+?)\2\s*$/gm;

  let match;
  while ((match = regex.exec(content)) !== null) {
    const [, key, , value] = match;

    // 只提取 ANTHROPIC_* 开头的变量
    if (ANTHROPIC_ENV_KEYS.includes(key as any)) {
      result[key as keyof Profile] = value.trim();
    }
  }

  return result;
}

/**
 * 读取 shell 环境变量并返回 Profile 对象
 */
export function readShellEnv(): Partial<Profile> | null {
  try {
    const configPath = getShellConfigPath();

    if (!configPath) {
      return null;
    }

    const content = readFileSync(configPath, 'utf-8');
    const parsed = parseShellConfig(content);

    // 至少需要包含 BASE_URL 才认为是有效配置
    if (!parsed.ANTHROPIC_BASE_URL) {
      return null;
    }

    return parsed;
  } catch (error) {
    // 文件读取失败、权限问题等，返回 null
    return null;
  }
}
