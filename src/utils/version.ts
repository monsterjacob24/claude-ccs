import { exec } from 'child_process';
import { promisify } from 'util';
import { readFileSync } from 'fs';
import { join } from 'path';
import chalk from 'chalk';

const execAsync = promisify(exec);

interface VersionInfo {
  version: string;
  isSupported: boolean;
  warning?: string;
}

/**
 * 获取 CCS 当前版本
 */
export function getVersion(): string {
  try {
    // 在编译后的代码中，从 bin/ccs.js 到 package.json 是 ../package.json
    const packageJsonPath = join(__dirname, '../package.json');
    const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
    return packageJson.version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/**
 * 检查 Claude Code CLI 版本
 * @returns 版本信息,如果无法检测则返回 null
 */
export async function checkClaudeVersion(): Promise<VersionInfo | null> {
  try {
    const { stdout } = await execAsync('claude --version', {
      timeout: 3000,
    });

    const versionMatch = stdout.trim().match(/(\d+\.\d+\.\d+)/);
    if (!versionMatch) {
      return null;
    }

    const version = versionMatch[1];
    const [major, minor] = version.split('.').map(Number);

    // 检查是否 >= 2.0.1
    const isSupported = major > 2 || (major === 2 && minor >= 0);

    let warning: string | undefined;
    if (!isSupported) {
      warning = `检测到 Claude Code v${version},建议升级到 v2.0.1 或更高版本以确保配置正常工作`;
    }

    return {
      version,
      isSupported,
      warning,
    };
  } catch {
    // 无法执行 claude 命令,可能未安装或不在 PATH 中
    return null;
  }
}

/**
 * 显示版本警告信息
 */
export function showVersionWarning(versionInfo: VersionInfo | null): void {
  if (!versionInfo) {
    console.log(
      chalk.yellow(
        '\n⚠️  无法检测 Claude Code 版本,请确保已安装 Claude Code >= v2.0.1'
      )
    );
    console.log(
      chalk.gray('  检查版本: claude --version')
    );
    return;
  }

  if (!versionInfo.isSupported && versionInfo.warning) {
    console.log(chalk.yellow(`\n⚠️  ${versionInfo.warning}`));
    console.log(
      chalk.gray(
        '  在 v2.0.1 之前的版本中,环境变量优先级高于 settings.json,可能导致配置无法生效'
      )
    );
  }
}
