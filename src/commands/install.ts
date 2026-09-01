import chalk from 'chalk';
import { setupCommand } from './setup';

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
  console.log(chalk.yellow('⚠️  警告: `ccs install` 命令已废弃'));
  console.log(chalk.yellow('   v1.0.0 版本将移除此命令，请使用 `ccs setup` 代替\n'));

  // 调用新的 setup 命令
  await setupCommand(options);
}
