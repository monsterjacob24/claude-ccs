import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

export type ShellType = 'bash' | 'zsh' | 'fish' | 'unknown';

export interface ShellInfo {
  type: ShellType;
  configPath: string;
  exists: boolean;
  writable: boolean;
}

/**
 * 检测当前 Shell 类型
 */
export function detectShell(): ShellType {
  const shell = process.env.SHELL || '';

  if (shell.includes('zsh')) return 'zsh';
  if (shell.includes('bash')) return 'bash';
  if (shell.includes('fish')) return 'fish';

  return 'unknown';
}

/**
 * 获取 Shell 配置文件路径
 */
export function getShellConfigPath(shellType: ShellType): string {
  const homeDir = os.homedir();

  switch (shellType) {
    case 'zsh':
      return path.join(homeDir, '.zshrc');
    case 'bash':
      return path.join(homeDir, '.bashrc');
    case 'fish':
      return path.join(homeDir, '.config', 'fish', 'config.fish');
    default:
      return '';
  }
}

/**
 * 检查文件是否可写
 */
function isWritable(filePath: string): boolean {
  try {
    fs.accessSync(filePath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * 获取 Shell 信息
 */
export function getShellInfo(): ShellInfo {
  const shellType = detectShell();
  const configPath = getShellConfigPath(shellType);
  const exists = configPath ? fs.existsSync(configPath) : false;
  const writable = exists ? isWritable(configPath) : false;

  return {
    type: shellType,
    configPath,
    exists,
    writable,
  };
}

/**
 * 验证 Shell 是否支持
 */
export function isSupportedShell(shellType: ShellType): boolean {
  return shellType !== 'unknown';
}

/**
 * 获取支持的 Shell 列表
 */
export function getSupportedShells(): ShellType[] {
  return ['bash', 'zsh', 'fish'];
}
