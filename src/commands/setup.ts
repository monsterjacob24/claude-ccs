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
    console.log(chalk.blue('🔍 CCS Shell 集成设置预览（Dry Run）\n'));
  } else {
    console.log(chalk.blue('🔧 CCS Shell 集成设置\n'));
  }

  // 1. 检测 Shell
  const shellInfo = getShellInfo();

  if (!isSupportedShell(shellInfo.type)) {
    console.error(chalk.red('❌ 不支持的 Shell'));
    console.log(chalk.yellow(`\n你的 Shell: ${process.env.SHELL || 'unknown'}`));
    console.log(chalk.yellow(`支持的 Shell: ${getSupportedShells().join(', ')}`));
    process.exit(1);
  }

  console.log(chalk.gray(`Shell: ${shellInfo.type}`));
  console.log(chalk.gray(`配置文件: ${shellInfo.configPath}\n`));

  // 2. 检查配置文件
  if (!shellInfo.exists) {
    console.error(chalk.red(`❌ 配置文件未找到: ${shellInfo.configPath}`));
    console.log(chalk.yellow('\n请先创建该文件:'));
    console.log(chalk.cyan(`  touch ${shellInfo.configPath}`));
    process.exit(1);
  }

  if (!shellInfo.writable) {
    console.error(chalk.red(`❌ 配置文件不可写: ${shellInfo.configPath}`));
    console.log(chalk.yellow('\n请检查文件权限:'));
    console.log(chalk.cyan(`  chmod u+w ${shellInfo.configPath}`));
    process.exit(1);
  }

  // 3. 检查是否已安装
  if (isInstalled(shellInfo.configPath)) {
    console.log(chalk.yellow('⚠️  CCS 集成已安装'));

    if (dryRun) {
      console.log(chalk.gray('[Dry Run] 将移除旧的安装并重新安装\n'));
    } else if (!force) {
      const { confirm } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'confirm',
          message: '是否要重新安装?',
          default: false,
        },
      ]);

      if (!confirm) {
        console.log(chalk.gray('安装已取消'));
        return;
      }
    }

    if (!dryRun) {
      // 移除旧的安装
      const { removeFunction } = await import('../utils/shell-config');
      removeFunction(shellInfo.configPath);
      console.log(chalk.green('✓ 已移除旧的安装\n'));
    }
  }

  // 4. 检查 ccs 命令
  if (!isCcsInPath()) {
    console.log(chalk.yellow('⚠️  警告: 在 PATH 中未找到 ccs 命令'));
    console.log(chalk.gray('Shell 函数可能无法正常工作\n'));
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

      console.log(chalk.yellow('⚠️  检测到已存在的 claude alias'));

      if (aliasArgs) {
        console.log(chalk.gray(`   当前 alias: claude='claude ${aliasArgs}'`));
        console.log(chalk.gray(`   CCS 将自动保留这些参数\n`));
      }

      if (dryRun) {
        console.log(chalk.gray('[Dry Run] 将注释掉原有 alias，参数集成到 function 中\n'));
        if (aliasArgs) {
          extraArgs = aliasArgs;
        }
      } else if (!force) {
        const { action } = await inquirer.prompt([
          {
            type: 'list',
            name: 'action',
            message: '如何处理已存在的 claude alias?',
            choices: [
              {
                name: '自动处理（推荐）- 注释掉原有 alias，参数集成到 function 中',
                value: 'auto',
              },
              {
                name: '手动处理 - 取消安装，我自己修改配置文件',
                value: 'manual',
              },
              {
                name: '强制继续 - 可能导致 function 不生效',
                value: 'force',
              },
            ],
            default: 'auto',
          },
        ]);

        if (action === 'manual') {
          console.log(chalk.gray('\n安装已取消'));
          console.log(chalk.yellow('请手动注释或删除配置文件中的 claude alias，然后重新运行 ccs install'));
          return;
        }

        if (action === 'auto') {
          if (aliasArgs) {
            extraArgs = aliasArgs;
          }

          const commented = commentOutClaudeAlias(shellInfo.configPath);
          if (commented) {
            console.log(chalk.green('✓ 已注释原有的 claude alias\n'));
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
            console.log(chalk.green('✓ 已注释原有的 claude alias\n'));
          }
        }
      }
    } else if (isFunction) {
      // 处理 function 情况
      console.log(chalk.yellow('⚠️  检测到已存在的 claude function'));
      console.log(chalk.gray('   这可能是用户自定义的 function\n'));

      if (dryRun) {
        console.log(chalk.gray('[Dry Run] 将注释掉原有 function，安装 CCS 版本\n'));
      } else if (!force) {
        const { action } = await inquirer.prompt([
          {
            type: 'list',
            name: 'action',
            message: '如何处理已存在的 claude function?',
            choices: [
              {
                name: '自动处理（推荐）- 注释掉原有 function，安装 CCS 版本',
                value: 'auto',
              },
              {
                name: '手动处理 - 取消安装，我自己修改配置文件',
                value: 'manual',
              },
              {
                name: '强制继续 - 可能导致冲突',
                value: 'force',
              },
            ],
            default: 'auto',
          },
        ]);

        if (action === 'manual') {
          console.log(chalk.gray('\n安装已取消'));
          console.log(chalk.yellow('请手动注释或删除配置文件中的 claude function，然后重新运行 ccs install'));
          return;
        }

        if (action === 'auto') {
          const commented = commentOutClaudeFunction(shellInfo.configPath, shellInfo.type);
          if (commented) {
            console.log(chalk.green('✓ 已注释原有的 claude function\n'));
          }
        }
      } else {
        // force 模式：自动处理
        if (!dryRun) {
          const commented = commentOutClaudeFunction(shellInfo.configPath, shellInfo.type);
          if (commented) {
            console.log(chalk.green('✓ 已注释原有的 claude function\n'));
          }
        }
      }
    }
  }

  // 6. 备份配置文件
  if (!noBackup && !dryRun) {
    console.log(chalk.gray('正在创建备份...'));
    const backupPath = backupConfigFile(shellInfo.configPath);
    console.log(chalk.green(`✓ 备份已创建: ${backupPath}\n`));
  } else if (dryRun) {
    console.log(chalk.gray('[Dry Run] 将创建配置文件备份\n'));
  } else {
    console.log(chalk.yellow('⚠️  跳过备份步骤\n'));
  }

  // 7. 安装 shell function
  const functionTemplate = getShellFunctionTemplate(shellInfo.type, extraArgs);

  if (dryRun) {
    console.log(chalk.gray('[Dry Run] 将添加以下内容到配置文件:\n'));
    console.log(chalk.gray('─'.repeat(60)));
    console.log(functionTemplate);
    console.log(chalk.gray('─'.repeat(60)));
    console.log(chalk.gray('\n[Dry Run] 预览完成，未实际修改文件'));
    return;
  }

  appendFunction(shellInfo.configPath, functionTemplate);

  // 8. 显示成功信息
  console.log(chalk.green('✅ CCS Shell 集成安装成功!\n'));

  if (extraArgs) {
    console.log(chalk.gray(`已保留原有参数: ${extraArgs}\n`));
  }

  // 9. 提示用户重载配置
  const reloadCmd = getReloadCommand(shellInfo.type, shellInfo.configPath);
  const simpleReloadCmd = `source ${shellInfo.configPath}`;

  console.log(chalk.yellow('✨ 要激活集成，请选择以下方式之一:\n'));

  console.log(chalk.cyan('方式 1: 简单命令（推荐）'));
  console.log(chalk.white(`  ${simpleReloadCmd}`));
  console.log(chalk.gray('  适用于首次安装\n'));

  console.log(chalk.cyan('方式 2: 完整命令（确保生效）'));
  console.log(chalk.white(`  ${reloadCmd}`));
  console.log(chalk.gray('  适用于更新安装，确保清除旧的 function\n'));

  console.log(chalk.gray('使用方法:'));
  console.log(chalk.gray('  cd /path/to/your/project'));
  console.log(chalk.gray('  claude  # 将在启动 Claude Code 前自动运行 ccs'));
}
