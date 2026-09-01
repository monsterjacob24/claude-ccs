#!/usr/bin/env node

// === ES2023 数组方法 polyfill（必须最先执行，且内联以保证入口自包含）===
// 第三方依赖 @inquirer/select / @inquirer/checkbox（由 inquirer@10 间接引入）
// 的产物直接调用 Array.prototype.findLastIndex / findLast，老 Node（<18）没有，
// 会抛 "items.findLastIndex is not a function"。此处补齐原型方法，必须在任何
// require('inquirer') 之前运行。内联而非独立文件，避免发布产物漏带文件。
type _PolyfillPredicate<T> = (value: T, index: number, array: T[]) => unknown;
if (typeof (Array.prototype as any).findLastIndex !== 'function') {
  Object.defineProperty(Array.prototype, 'findLastIndex', {
    value: function findLastIndex<T>(this: T[], predicate: _PolyfillPredicate<T>, thisArg?: unknown): number {
      const arr = Object(this) as T[];
      const len = arr.length >>> 0;
      for (let i = len - 1; i >= 0; i--) {
        if (predicate.call(thisArg, arr[i], i, arr)) return i;
      }
      return -1;
    },
    configurable: true,
    writable: true,
  });
}
if (typeof (Array.prototype as any).findLast !== 'function') {
  Object.defineProperty(Array.prototype, 'findLast', {
    value: function findLast<T>(this: T[], predicate: _PolyfillPredicate<T>, thisArg?: unknown): T | undefined {
      const arr = Object(this) as T[];
      const len = arr.length >>> 0;
      for (let i = len - 1; i >= 0; i--) {
        if (predicate.call(thisArg, arr[i], i, arr)) return arr[i];
      }
      return undefined;
    },
    configurable: true,
    writable: true,
  });
}

import { Command } from 'commander';
import chalk from 'chalk';
import { initConfig } from '../config/manager';
import { configCommand } from '../commands/config';
import { statusCommand } from '../commands/status';
import { switchCommand } from '../commands/switch';
import { helpCommand } from '../commands/help';
import { scanCommand } from '../commands/project/scan';
import { listCommand } from '../commands/project/list';
import { syncEnvCommand } from '../commands/config-sync';
import { configEditorCommand } from '../commands/config-editor';
import { completionInstallCommand, completionUninstallCommand } from '../commands/completion';
import { installCommand } from '../commands/install';
import { uninstallCommand } from '../commands/uninstall';
import { setupCommand } from '../commands/setup';
import { teardownCommand } from '../commands/teardown';
import { updateCommand } from '../commands/update';
import { maybeNotifyAndScheduleCheck, maybeShowChangelog, performUpdateCheck, setUpdateIntervalHours } from '../utils/update-check';
import { setupCompletion } from '../completion/index';
import { installCompletion } from '../completion/installer';
import { getVersion } from '../utils/version';

const program = new Command();

program
  .name('ccs')
  .description('Claude Code Configuration Switcher')
  .version(getVersion(), '-v, --version', '显示版本号')
  .action(async () => {
    try {
      await switchCommand();
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// config 命令
const configCmd = program
  .command('config')
  .description('配置管理');

configCmd
  .command('sync-env')
  .description('从 shell 环境变量同步配置')
  .action(async () => {
    try {
      await syncEnvCommand();
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

configCmd
  .command('editor [name]')
  .description('设置默认编辑器（用于打开配置文件）')
  .action(async (name?: string) => {
    try {
      await configEditorCommand(name);
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// config 默认命令（打开配置文件）
configCmd
  .action(async () => {
    try {
      await configCommand();
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// status 命令
program
  .command('status')
  .description('查看当前项目的 Provider 配置')
  .option('--shell', '查看 Shell 集成状态')
  .action(async (options) => {
    try {
      await statusCommand(options);
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// help 命令
program
  .command('help')
  .description('显示帮助信息')
  .action(async () => {
    try {
      await helpCommand();
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// scan 命令 (project scan 的快捷方式)
program
  .command('scan [dir]')
  .description('扫描并注册项目 (project scan 的快捷方式)')
  .option('-y, --yes', '自动确认注册')
  .action(async (dir?: string, options?: { yes?: boolean }) => {
    try {
      await scanCommand(dir, options);
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// project 命令
const project = program.command('project').description('项目管理');

project
  .command('scan [dir]')
  .description('扫描并注册项目')
  .option('-y, --yes', '自动确认注册')
  .action(async (dir?: string, options?: { yes?: boolean }) => {
    try {
      await scanCommand(dir, options);
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

project
  .command('list')
  .description('列出已注册的项目')
  .action(async () => {
    try {
      await listCommand();
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// completion 命令
const completion = program.command('completion').description('Shell 补全管理');

completion
  .command('install')
  .description('安装 Shell 补全')
  .action(async () => {
    try {
      await completionInstallCommand();
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

completion
  .command('uninstall')
  .description('卸载 Shell 补全')
  .action(async () => {
    try {
      await completionUninstallCommand();
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// setup 命令（推荐使用）
program
  .command('setup')
  .description('设置 Shell 集成（自动在 claude 命令前运行 ccs）')
  .option('-f, --force', '跳过所有确认提示')
  .option('--no-backup', '跳过备份步骤')
  .option('--dry-run', '预览模式，不实际修改文件')
  .action(async (options) => {
    try {
      await setupCommand(options);
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// install 命令（已废弃，保留向后兼容）
program
  .command('install')
  .description('[已废弃] 使用 setup 代替')
  .option('-f, --force', '跳过所有确认提示')
  .option('--no-backup', '跳过备份步骤')
  .option('--dry-run', '预览模式，不实际修改文件')
  .action(async (options) => {
    try {
      await installCommand(options);
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// teardown 命令（推荐使用）
program
  .command('teardown')
  .description('移除 Shell 集成')
  .option('-f, --force', '跳过所有确认提示')
  .option('--keep-alias', '保持原有 alias 被注释，不恢复')
  .action(async (options) => {
    try {
      await teardownCommand(options);
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// uninstall 命令（已废弃，保留向后兼容）
program
  .command('uninstall')
  .description('[已废弃] 使用 teardown 代替')
  .option('-f, --force', '跳过所有确认提示')
  .option('--keep-alias', '保持原有 alias 被注释，不恢复')
  .action(async (options) => {
    try {
      await uninstallCommand(options);
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// update 命令
program
  .command('update')
  .description('更新 CCS 到最新版本')
  .option('--interval <hours>', '设置静默版本检查的间隔（小时）')
  .action(async (options: { interval?: string }) => {
    try {
      if (options.interval !== undefined) {
        const hours = Number(options.interval);
        if (!Number.isFinite(hours) || hours <= 0) {
          console.error(chalk.red('错误: --interval 必须是正数'));
          process.exit(1);
        }
        await setUpdateIntervalHours(hours);
        console.log(chalk.green(`✓ 已设置版本检查间隔为 ${hours} 小时`));
        return;
      }
      await updateCommand();
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// 隐藏子命令：后台版本检查（内部使用，不在 help/补全中显示）
program
  .command('_check-update', { hidden: true })
  .description('后台版本检查（内部使用）')
  .action(async () => {
    try {
      await performUpdateCheck();
    } catch {
      // 静默失败
    }
    process.exit(0);
  });

// 全局错误处理
process.on('uncaughtException', (error) => {
  console.error('Error:', error.message);
  process.exit(1);
});

process.on('unhandledRejection', (error: any) => {
  console.error('Error:', error?.message || error);
  process.exit(1);
});

// 初始化配置
(async () => {
  try {
    // 自动安装补全（静默模式）
    const isFirstInstall = await installCompletion(true);

    // 如果是首次安装补全，显示提示
    if (isFirstInstall) {
      const { detectShell } = await import('../completion/installer.js');
      const shell = detectShell();
      const configPath = shell === 'zsh'
        ? '~/.zshrc'
        : shell === 'bash'
        ? '~/.bashrc'
        : '~/.config/fish/config.fish';
      console.log(chalk.gray(`\n💡 提示: 补全已安装，执行以下命令使补全生效：`));
      console.log(chalk.cyan(`   source ${configPath}\n`));
    }

    // 设置补全处理器
    setupCompletion();

    // 初始化配置
    await initConfig();

    // 懒初始化 editor 字段（仅首次缺省时自动检测写入）
    const { ensureEditorConfigured } = await import('../utils/editor');
    await ensureEditorConfigured();

    // 静默版本检查：读缓存提示 + 到期则后台 spawn（不阻塞主流程）
    await maybeNotifyAndScheduleCheck();

    // 若本次启动检测到 CCS 已升级，展示跨越版本的 changelog
    await maybeShowChangelog();

    // 解析命令
    program.on('command:*', (operands: string[]) => {
      console.error(chalk.red(`错误: 未知命令 '${operands[0]}'`));
      console.log(chalk.gray(`\n运行 'ccs --help' 查看可用命令`));
      process.exit(1);
    });

    program.parse();
  } catch (error: any) {
    console.error('Failed to initialize:', error.message);
    process.exit(1);
  }
})();
