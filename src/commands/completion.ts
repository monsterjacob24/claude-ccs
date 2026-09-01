import chalk from 'chalk';
import { installCompletion, uninstallCompletion } from '../completion/installer.js';
import { t } from '../i18n';

/**
 * 手动安装补全命令
 */
export async function completionInstallCommand(): Promise<void> {
  console.log(chalk.blue(t('completion.installing')));
  await installCompletion(false);
}

/**
 * 卸载补全命令
 */
export async function completionUninstallCommand(): Promise<void> {
  console.log(chalk.blue(t('completion.uninstalling')));
  await uninstallCompletion(false);
}
