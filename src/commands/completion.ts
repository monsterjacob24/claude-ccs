import chalk from 'chalk';
import { installCompletion, uninstallCompletion } from '../completion/installer.js';

/**
 * 手动安装补全命令
 */
export async function completionInstallCommand(): Promise<void> {
  console.log(chalk.blue('正在安装 Shell 补全...'));
  await installCompletion(false);
}

/**
 * 卸载补全命令
 */
export async function completionUninstallCommand(): Promise<void> {
  console.log(chalk.blue('正在卸载 Shell 补全...'));
  await uninstallCompletion(false);
}
