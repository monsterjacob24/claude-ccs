import { homedir } from 'os';
import { join } from 'path';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import chalk from 'chalk';
import type { ShellType, CompletionStatus } from '../types/index.js';
import { COMPLETION_START_MARKER, COMPLETION_END_MARKER } from '../constants.js';
import { generateZshCompletion } from './zsh-completion.js';
import { t } from '../i18n/index.js';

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
export function getShellConfigPath(shell: ShellType): string {
  const home = homedir();

  switch (shell) {
    case 'zsh':
      return join(home, '.zshrc');
    case 'bash': {
      // 优先使用 .bashrc，如果不存在则使用 .bash_profile
      const bashrc = join(home, '.bashrc');
      const bashProfile = join(home, '.bash_profile');
      return existsSync(bashrc) ? bashrc : bashProfile;
    }
    case 'fish':
      return join(home, '.config/fish/config.fish');
    default:
      throw new Error(`Unsupported shell: ${shell}`);
  }
}

/**
 * 从 package.json 获取当前版本
 */
export function getCompletionVersion(): string {
  try {
    // 在编译后的代码中，从 dist/completion/installer.js 到根目录的 package.json 是 ../../package.json
    const packageJsonPath = join(__dirname, '../../package.json');
    const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
    return packageJson.version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/**
 * 检查补全是否已安装及版本
 */
export function isCompletionInstalled(): CompletionStatus {
  try {
    const shell = detectShell();
    if (shell === 'unknown') {
      return { installed: false };
    }

    const configPath = getShellConfigPath(shell);
    if (!existsSync(configPath)) {
      return { installed: false };
    }

    const content = readFileSync(configPath, 'utf-8');

    // 检查是否包含补全标记
    if (!content.includes(COMPLETION_START_MARKER)) {
      return { installed: false };
    }

    // 尝试解析版本号
    const versionMatch = content.match(new RegExp(`${COMPLETION_START_MARKER} v([\\d.]+)`));
    const version = versionMatch ? versionMatch[1] : undefined;

    return { installed: true, version };
  } catch {
    return { installed: false };
  }
}

/**
 * 生成补全脚本内容
 */
function generateCompletionScript(version: string, shell: ShellType): string {
  const lines = [
    '',
    `${COMPLETION_START_MARKER} v${version} - Added by ccs`,
  ];

  // 为 zsh 使用自定义补全脚本（带描述）
  if (shell === 'zsh') {
    lines.push(generateZshCompletion());
  } else {
    // 其他 shell 使用 omelette 生成的补全
    lines.push(`eval "$(ccs --completion)"`);
  }

  lines.push(COMPLETION_END_MARKER, '');
  return lines.join('\n');
}

/**
 * 安装补全脚本
 * @returns 返回是否是首次安装
 */
export async function installCompletion(silent: boolean = false): Promise<boolean> {
  try {
    const shell = detectShell();

    if (shell === 'unknown') {
      if (!silent) {
        console.log(chalk.red(`✗ ${t('completion.unsupportedShell')}`));
        console.log(chalk.gray(t('completion.manualAdd')));
        console.log(chalk.cyan('eval "$(ccs completion --shell bash)"'));
      }
      return false;
    }

    const configPath = getShellConfigPath(shell);
    const version = getCompletionVersion();
    const status = isCompletionInstalled();

    // 如果已安装且版本匹配，跳过
    if (status.installed && status.version === version) {
      return false;
    }

    const isFirstInstall = !status.installed;

    // 如果已安装但版本不匹配，先卸载
    if (status.installed) {
      await uninstallCompletion(true);
    }

    // 确保配置文件存在
    if (!existsSync(configPath)) {
      const dir = join(configPath, '..');
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
      writeFileSync(configPath, '', 'utf-8');
    }

    // 读取现有内容
    let content = readFileSync(configPath, 'utf-8');

    // 追加补全脚本
    const script = generateCompletionScript(version, shell);
    content += script;

    // 写回文件
    writeFileSync(configPath, content, 'utf-8');

    // 静默模式下只返回是否首次安装
    if (!silent) {
      console.log(chalk.green(`✓ ${t('completion.installed', { path: configPath })}`));
      console.log(chalk.gray(`ℹ️  ${t('completion.sourceHint', { path: configPath })}`));
    }

    return isFirstInstall;
  } catch (error) {
    if (!silent) {
      console.log(chalk.yellow(`⚠️  ${t('completion.cannotAuto')}`));
      if (error instanceof Error) {
        console.log(chalk.gray(t('completion.reason', { message: error.message })));
      }
      console.log(chalk.gray(t('completion.manualLater')));
    }
    return false;
  }
}

/**
 * 卸载补全脚本
 */
export async function uninstallCompletion(silent: boolean = false): Promise<void> {
  try {
    const shell = detectShell();

    if (shell === 'unknown') {
      if (!silent) {
        console.log(chalk.red(`✗ ${t('completion.unsupportedShell')}`));
      }
      return;
    }

    const configPath = getShellConfigPath(shell);

    if (!existsSync(configPath)) {
      if (!silent) {
        console.log(chalk.gray(`ℹ️  ${t('completion.notInstalled')}`));
      }
      return;
    }

    const content = readFileSync(configPath, 'utf-8');

    // 检查是否包含补全标记
    if (!content.includes(COMPLETION_START_MARKER)) {
      if (!silent) {
        console.log(chalk.gray(`ℹ️  ${t('completion.notInstalled')}`));
      }
      return;
    }

    // 删除标记注释之间的内容
    const startIndex = content.indexOf(COMPLETION_START_MARKER);
    const endIndex = content.indexOf(COMPLETION_END_MARKER);

    if (startIndex === -1 || endIndex === -1) {
      if (!silent) {
        console.log(chalk.red(`✗ ${t('completion.markerMissing')}`));
      }
      return;
    }

    // 找到开始标记前的换行符位置
    let actualStart = startIndex;
    if (actualStart > 0 && content[actualStart - 1] === '\n') {
      actualStart--;
    }

    // 找到结束标记后的换行符位置
    let actualEnd = endIndex + COMPLETION_END_MARKER.length;
    if (actualEnd < content.length && content[actualEnd] === '\n') {
      actualEnd++;
    }

    const newContent = content.slice(0, actualStart) + content.slice(actualEnd);

    writeFileSync(configPath, newContent, 'utf-8');

    if (!silent) {
      console.log(chalk.green(`✓ ${t('completion.uninstalled')}`));
      console.log(chalk.gray(`ℹ️  ${t('completion.sourceHintReload', { path: configPath })}`));
    }
  } catch (error) {
    if (!silent) {
      console.log(chalk.red(`✗ ${t('completion.uninstallFailed')}`));
      if (error instanceof Error) {
        console.log(chalk.gray(t('completion.reason', { message: error.message })));
      }
    }
  }
}

/**
 * 自动安装补全（用于 CLI 入口）
 */
export async function autoInstallCompletion(): Promise<void> {
  await installCompletion(false);
}
