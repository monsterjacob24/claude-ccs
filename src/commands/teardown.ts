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
import { t } from '../i18n';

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

  console.log(chalk.blue(`🗑️  ${t('teardown.title')}\n`));

  // 1. 检测 Shell
  const shellInfo = getShellInfo();

  if (!isSupportedShell(shellInfo.type)) {
    console.error(chalk.red(`❌ ${t('common.shell.unsupported')}`));
    process.exit(1);
  }

  console.log(chalk.gray(`Shell: ${shellInfo.type}`));
  console.log(chalk.gray(`${t('status.shell.configFile', { path: shellInfo.configPath })}\n`));

  // 2. 检查配置文件
  if (!shellInfo.exists) {
    console.log(chalk.yellow(`ℹ️  ${t('status.shell.configMissing')}`));
    console.log(chalk.gray(t('teardown.notInstalled')));
    return;
  }

  // 3. 检查是否已安装
  if (!isInstalled(shellInfo.configPath)) {
    console.log(chalk.yellow(`ℹ️  ${t('teardown.notInstalled')}`));
    return;
  }

  // 4. 检查是否有被注释的 claude alias 或 function
  const content = readConfigFile(shellInfo.configPath);
  const hasCommentedAlias = /^#\s*alias\s+claude\s*=.*# Commented by CCS install/m.test(content);
  const hasCommentedFn = hasCommentedClaudeFunction(content);

  if ((hasCommentedAlias || hasCommentedFn) && !keepAlias) {
    console.log(chalk.yellow(`⚠️  ${t('teardown.detectedCommented')}\n`));

    if (!force) {
      const { restore } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'restore',
          message: t('teardown.confirmRestore'),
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
          console.log(chalk.green(`✓ ${t('teardown.restored')}\n`));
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
        console.log(chalk.green(`✓ ${t('teardown.restored')}\n`));
      }
    }
  } else if (keepAlias) {
    console.log(chalk.gray(`${t('teardown.keepCommented')}\n`));
  }

  // 5. 移除 shell function
  const removed = removeFunction(shellInfo.configPath);

  if (removed) {
    console.log(chalk.green(`✅ ${t('teardown.success')}\n`));

    const reloadCmd = getReloadCommand(shellInfo.type, shellInfo.configPath);

    console.log(chalk.yellow(t('teardown.applyChanges')));
    console.log(chalk.cyan(`  ${reloadCmd}`));
    console.log(chalk.gray(`\n${t('teardown.orRestart')}`));
    console.log(chalk.gray(`\n${t('teardown.unsetNote')}`));
  } else {
    console.log(chalk.yellow(`⚠️  ${t('teardown.failed')}`));
  }
}
