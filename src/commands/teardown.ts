import chalk from 'chalk';
import inquirer from 'inquirer';
import { getShellInfo, isSupportedShell } from '../utils/shell-detector';
import {
  removeFunction,
  isInstalled,
  restoreClaudeAlias,
  restoreClaudeFunction,
  readConfigFile,
  getReloadCommand,
  hasCommentedClaudeFunction,
} from '../utils/shell-config';

/**
 * teardown 命令选项
 */
interface TeardownOptions {
  force?: boolean;      // 跳过确认提示
  keepAlias?: boolean;  // 保持 alias 被注释，不恢复
}

/**
 * teardown 命令 - 移除 Shell 集成
 */
export async function teardownCommand(options: TeardownOptions = {}): Promise<void> {
  const { force = false, keepAlias = false } = options;

  console.log(chalk.blue('🗑️  CCS Shell 集成移除\n'));

  // 1. 检测 Shell
  const shellInfo = getShellInfo();

  if (!isSupportedShell(shellInfo.type)) {
    console.error(chalk.red('❌ 不支持的 Shell'));
    process.exit(1);
  }

  console.log(chalk.gray(`Shell: ${shellInfo.type}`));
  console.log(chalk.gray(`配置文件: ${shellInfo.configPath}\n`));

  // 2. 检查配置文件
  if (!shellInfo.exists) {
    console.log(chalk.yellow('ℹ️  配置文件未找到'));
    console.log(chalk.gray('CCS 集成未安装'));
    return;
  }

  // 3. 检查是否已安装
  if (!isInstalled(shellInfo.configPath)) {
    console.log(chalk.yellow('ℹ️  CCS 集成未安装'));
    return;
  }

  // 4. 检查是否有被注释的 claude alias 或 function
  const content = readConfigFile(shellInfo.configPath);
  const hasCommentedAlias = /^#\s*alias\s+claude\s*=.*# Commented by CCS install/m.test(content);
  const hasCommentedFn = hasCommentedClaudeFunction(content);

  if ((hasCommentedAlias || hasCommentedFn) && !keepAlias) {
    console.log(chalk.yellow('⚠️  检测到被 CCS 注释的 claude 配置\n'));

    if (!force) {
      const { restore } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'restore',
          message: '是否恢复原有的 claude 配置?',
          default: true,
        },
      ]);

      if (restore) {
        let restored = false;
        if (hasCommentedAlias) {
          restored = restoreClaudeAlias(shellInfo.configPath) || restored;
        }
        if (hasCommentedFn) {
          restored = restoreClaudeFunction(shellInfo.configPath) || restored;
        }
        if (restored) {
          console.log(chalk.green('✓ 已恢复原有的 claude 配置\n'));
        }
      }
    } else {
      // force 模式：默认恢复
      let restored = false;
      if (hasCommentedAlias) {
        restored = restoreClaudeAlias(shellInfo.configPath) || restored;
      }
      if (hasCommentedFn) {
        restored = restoreClaudeFunction(shellInfo.configPath) || restored;
      }
      if (restored) {
        console.log(chalk.green('✓ 已恢复原有的 claude 配置\n'));
      }
    }
  } else if (keepAlias) {
    console.log(chalk.gray('保持 claude 配置被注释\n'));
  }

  // 5. 移除 shell function
  const removed = removeFunction(shellInfo.configPath);

  if (removed) {
    console.log(chalk.green('✅ CCS Shell 集成卸载成功!\n'));

    const reloadCmd = getReloadCommand(shellInfo.type, shellInfo.configPath);

    console.log(chalk.yellow('要应用更改，请复制并运行以下命令:'));
    console.log(chalk.cyan(`  ${reloadCmd}`));
    console.log(chalk.gray('\n或重启终端'));
    console.log(chalk.gray('\n说明: unset -f claude 会清除当前 shell 中的 claude function'));
  } else {
    console.log(chalk.yellow('⚠️  移除 CCS 集成失败'));
  }
}
