import chalk from 'chalk';
import { teardownCommand } from './teardown';

/**
 * uninstall 命令选项
 */
interface UninstallOptions {
  force?: boolean;      // 跳过确认提示
  keepAlias?: boolean;  // 保持 alias 被注释，不恢复
}

/**
 * uninstall 命令 (已废弃，使用 teardown 代替)
 */
export async function uninstallCommand(options: UninstallOptions = {}): Promise<void> {
  // 显示 deprecation warning
  console.log(chalk.yellow('⚠️  警告: `ccs uninstall` 命令已废弃'));
  console.log(chalk.yellow('   v1.0.0 版本将移除此命令，请使用 `ccs teardown` 代替\n'));

  // 调用新的 teardown 命令
  await teardownCommand(options);
}
