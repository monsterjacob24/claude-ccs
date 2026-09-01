import chalk from 'chalk';
import { setupCommand } from './setup';
import { t } from '../i18n';

/**
 * install 命令选项
 */
interface InstallOptions {
  force?: boolean;      // 跳过确认提示
  noBackup?: boolean;   // 跳过备份
  dryRun?: boolean;     // 预览模式
}

/**
 * install 命令 (已废弃，使用 setup 代替)
 */
export async function installCommand(options: InstallOptions = {}): Promise<void> {
  // 显示 deprecation warning
  console.log(chalk.yellow(`⚠️  ${t('install.deprecated')}`));
  console.log(chalk.yellow(`   ${t('install.deprecatedHint')}\n`));

  // 调用新的 setup 命令
  await setupCommand(options);
}
