import chalk from 'chalk';
import inquirer from 'inquirer';
import { getShellInfo, isSupportedShell, getSupportedShells } from '../utils/shell-detector';
import { getShellFunctionTemplate } from '../templates/shell-functions';
import {
  hasClaudeConfig,
  hasClaudeAlias,
  hasClaudeFunction,
  appendFunction,
  backupConfigFile,
  readConfigFile,
  isInstalled,
  extractClaudeAliasArgs,
  commentOutClaudeAlias,
  commentOutClaudeFunction,
  getReloadCommand,
} from '../utils/shell-config';
import { execSync } from 'child_process';
import { t } from '../i18n';

/**
 * 检查 ccs 命令是否在 PATH 中
 */
function isCcsInPath(): boolean {
  try {
    execSync('which ccs', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/**
 * setup 命令选项
 */
interface SetupOptions {
  force?: boolean;      // 跳过确认提示
  noBackup?: boolean;   // 跳过备份
  dryRun?: boolean;     // 预览模式
}

/**
 * setup 命令 - 设置 Shell 集成
 */
export async function setupCommand(options: SetupOptions = {}): Promise<void> {
  const { force = false, noBackup = false, dryRun = false } = options;

  if (dryRun) {
    console.log(chalk.blue(`🔍 ${t('setup.titleDryRun')}\n`));
  } else {
    console.log(chalk.blue(`🔧 ${t('setup.title')}\n`));
  }

  // 1. 检测 Shell
  const shellInfo = getShellInfo();

  if (!isSupportedShell(shellInfo.type)) {
    console.error(chalk.red(`❌ ${t('common.shell.unsupported')}`));
    console.log(chalk.yellow(`\n${t('setup.yourShell', { shell: process.env.SHELL || 'unknown' })}`));
    console.log(chalk.yellow(t('common.shell.supported', { list: getSupportedShells().join(', ') })));
    process.exit(1);
  }

  console.log(chalk.gray(`Shell: ${shellInfo.type}`));
  console.log(chalk.gray(`${t('status.shell.configFile', { path: shellInfo.configPath })}\n`));

  // 2. 检查配置文件
  if (!shellInfo.exists) {
    console.error(chalk.red(`❌ ${t('setup.configMissingPath', { path: shellInfo.configPath })}`));
    console.log(chalk.yellow(`\n${t('setup.createFileHint')}`));
    console.log(chalk.cyan(`  touch ${shellInfo.configPath}`));
    process.exit(1);
  }

  if (!shellInfo.writable) {
    console.error(chalk.red(`❌ ${t('setup.configNotWritable', { path: shellInfo.configPath })}`));
    console.log(chalk.yellow(`\n${t('setup.checkPerms')}`));
    console.log(chalk.cyan(`  chmod u+w ${shellInfo.configPath}`));
    process.exit(1);
  }

  // 3. 检查是否已安装
  if (isInstalled(shellInfo.configPath)) {
    console.log(chalk.yellow(`⚠️  ${t('setup.alreadyInstalled')}`));

    if (dryRun) {
      console.log(chalk.gray(`${t('setup.dryRunReinstall')}\n`));
    } else if (!force) {
      const { confirm } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'confirm',
          message: t('setup.confirmReinstall'),
          default: false,
        },
      ]);

      if (!confirm) {
        console.log(chalk.gray(t('setup.installCancelled')));
        return;
      }
    }

    if (!dryRun) {
      // 移除旧的安装
      const { removeFunction } = await import('../utils/shell-config');
      removeFunction(shellInfo.configPath);
      console.log(chalk.green(`✓ ${t('setup.removedOld')}\n`));
    }
  }

  // 4. 检查 ccs 命令
  if (!isCcsInPath()) {
    console.log(chalk.yellow(`⚠️  ${t('setup.ccsNotInPath')}`));
    console.log(chalk.gray(`${t('setup.funcMayNotWork')}\n`));
  }

  // 5. 检查是否已有 claude 配置
  const content = readConfigFile(shellInfo.configPath);
  let extraArgs: string | undefined;

  if (hasClaudeConfig(content)) {
    const isAlias = hasClaudeAlias(content);
    const isFunction = hasClaudeFunction(content);

    if (isAlias) {
      // 处理 alias 情况
      const aliasArgs = extractClaudeAliasArgs(content);

      console.log(chalk.yellow(`⚠️  ${t('setup.detectedAlias')}`));

      if (aliasArgs) {
        console.log(chalk.gray(`   ${t('setup.currentAlias', { args: aliasArgs })}`));
        console.log(chalk.gray(`   ${t('setup.willKeepArgs')}\n`));
      }

      if (dryRun) {
        console.log(chalk.gray(`${t('setup.dryRunCommentAlias')}\n`));
        if (aliasArgs) {
          extraArgs = aliasArgs;
        }
      } else if (!force) {
        const { action } = await inquirer.prompt([
          {
            type: 'list',
            name: 'action',
            message: t('setup.howToAlias'),
            choices: [
              {
                name: t('setup.choiceAliasAuto'),
                value: 'auto',
              },
              {
                name: t('setup.choiceManual'),
                value: 'manual',
              },
              {
                name: t('setup.choiceAliasForce'),
                value: 'force',
              },
            ],
            default: 'auto',
          },
        ]);

        if (action === 'manual') {
          console.log(chalk.gray(`\n${t('setup.installCancelled')}`));
          console.log(chalk.yellow(t('setup.manualAliasHint')));
          return;
        }

        if (action === 'auto') {
          if (aliasArgs) {
            extraArgs = aliasArgs;
          }

          const commented = commentOutClaudeAlias(shellInfo.configPath);
          if (commented) {
            console.log(chalk.green(`✓ ${t('setup.commentedAlias')}\n`));
          }
        }
      } else {
        // force 模式：自动处理
        if (aliasArgs) {
          extraArgs = aliasArgs;
        }
        if (!dryRun) {
          const commented = commentOutClaudeAlias(shellInfo.configPath);
          if (commented) {
            console.log(chalk.green(`✓ ${t('setup.commentedAlias')}\n`));
          }
        }
      }
    } else if (isFunction) {
      // 处理 function 情况
      console.log(chalk.yellow(`⚠️  ${t('setup.detectedFunction')}`));
      console.log(chalk.gray(`   ${t('setup.maybeCustom')}\n`));

      if (dryRun) {
        console.log(chalk.gray(`${t('setup.dryRunCommentFn')}\n`));
      } else if (!force) {
        const { action } = await inquirer.prompt([
          {
            type: 'list',
            name: 'action',
            message: t('setup.howToFn'),
            choices: [
              {
                name: t('setup.choiceFnAuto'),
                value: 'auto',
              },
              {
                name: t('setup.choiceManual'),
                value: 'manual',
              },
              {
                name: t('setup.choiceFnForce'),
                value: 'force',
              },
            ],
            default: 'auto',
          },
        ]);

        if (action === 'manual') {
          console.log(chalk.gray(`\n${t('setup.installCancelled')}`));
          console.log(chalk.yellow(t('setup.manualFnHint')));
          return;
        }

        if (action === 'auto') {
          const commented = commentOutClaudeFunction(shellInfo.configPath, shellInfo.type);
          if (commented) {
            console.log(chalk.green(`✓ ${t('setup.commentedFn')}\n`));
          }
        }
      } else {
        // force 模式：自动处理
        if (!dryRun) {
          const commented = commentOutClaudeFunction(shellInfo.configPath, shellInfo.type);
          if (commented) {
            console.log(chalk.green(`✓ ${t('setup.commentedFn')}\n`));
          }
        }
      }
    }
  }

  // 6. 备份配置文件
  if (!noBackup && !dryRun) {
    console.log(chalk.gray(t('setup.backingUp')));
    const backupPath = backupConfigFile(shellInfo.configPath);
    console.log(chalk.green(`✓ ${t('setup.backupCreated', { path: backupPath })}\n`));
  } else if (dryRun) {
    console.log(chalk.gray(`${t('setup.dryRunBackup')}\n`));
  } else {
    console.log(chalk.yellow(`⚠️  ${t('bin.opt.noBackup')}\n`));
  }

  // 7. 安装 shell function
  const functionTemplate = getShellFunctionTemplate(shellInfo.type, extraArgs);

  if (dryRun) {
    console.log(chalk.gray(`${t('setup.dryRunAppend')}\n`));
    console.log(chalk.gray('─'.repeat(60)));
    console.log(functionTemplate);
    console.log(chalk.gray('─'.repeat(60)));
    console.log(chalk.gray(`\n${t('setup.dryRunDone')}`));
    return;
  }

  appendFunction(shellInfo.configPath, functionTemplate);

  // 8. 显示成功信息
  console.log(chalk.green(`✅ ${t('setup.success')}\n`));

  if (extraArgs) {
    console.log(chalk.gray(`${t('setup.keptArgs', { args: extraArgs })}\n`));
  }

  // 9. 提示用户重载配置
  const reloadCmd = getReloadCommand(shellInfo.type, shellInfo.configPath);
  const simpleReloadCmd = `source ${shellInfo.configPath}`;

  console.log(chalk.yellow(`✨ ${t('setup.activateTitle')}\n`));

  console.log(chalk.cyan(t('setup.way1')));
  console.log(chalk.white(`  ${simpleReloadCmd}`));
  console.log(chalk.gray(`  ${t('setup.way1Note')}\n`));

  console.log(chalk.cyan(t('setup.way2')));
  console.log(chalk.white(`  ${reloadCmd}`));
  console.log(chalk.gray(`  ${t('setup.way2Note')}\n`));

  console.log(chalk.gray(t('setup.usage')));
  console.log(chalk.gray('  cd /path/to/your/project'));
  console.log(chalk.gray('  claude  # ccs will run automatically before Claude Code starts'));
}
