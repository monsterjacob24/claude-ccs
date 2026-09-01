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
import { doctorCommand } from '../commands/doctor';
import { switchCommand } from '../commands/switch';
import { helpCommand } from '../commands/help';
import { scanCommand } from '../commands/project/scan';
import { listCommand } from '../commands/project/list';
import { syncEnvCommand } from '../commands/config-sync';
import { configEditorCommand } from '../commands/config-editor';
import { configLangCommand } from '../commands/config-lang';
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
import { t } from '../i18n';

const program = new Command();

program
  .name('ccs')
  .description('Claude Code Configuration Switcher')
  .version(getVersion(), '-v, --version', t('help.opt.version'))
  .option('--no-onboarding-fix', t('bin.onboardingFixOpt'))
  .action(async () => {
    try {
      await switchCommand(program.opts());
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// config 命令
const configCmd = program
  .command('config')
  .description(t('bin.desc.config'));

configCmd
  .command('sync-env')
  .description(t('bin.desc.syncEnv'))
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
  .description(t('bin.desc.editor'))
  .action(async (name?: string) => {
    try {
      await configEditorCommand(name);
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

configCmd
  .command('lang [value]')
  .description(t('bin.desc.lang'))
  .action(async (value?: string) => {
    try {
      await configLangCommand(value);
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
  .description(t('bin.desc.status'))
  .option('--shell', t('bin.opt.shell'))
  .action(async (options) => {
    try {
      await statusCommand(options);
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// doctor 命令
program
  .command('doctor')
  .description(t('bin.desc.doctor'))
  .action(async () => {
    try {
      await doctorCommand();
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// help 命令
program
  .command('help')
  .description(t('help.opt.help'))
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
  .description(t('bin.desc.scanShortcut'))
  .option('-y, --yes', t('bin.opt.yes'))
  .action(async (dir?: string, options?: { yes?: boolean }) => {
    try {
      await scanCommand(dir, options);
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// project 命令
const project = program.command('project').description(t('bin.desc.project'));

project
  .command('scan [dir]')
  .description(t('help.cmd.scan'))
  .option('-y, --yes', t('bin.opt.yes'))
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
  .description(t('help.cmd.list'))
  .action(async () => {
    try {
      await listCommand();
    } catch (error: any) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  });

// completion 命令
const completion = program.command('completion').description(t('bin.desc.completion'));

completion
  .command('install')
  .description(t('bin.desc.completionInstall'))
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
  .description(t('bin.desc.completionUninstall'))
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
  .description(t('bin.desc.setup'))
  .option('-f, --force', t('bin.opt.force'))
  .option('--no-backup', t('bin.opt.noBackup'))
  .option('--dry-run', t('bin.opt.dryRun'))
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
  .description(t('bin.desc.installDeprecated'))
  .option('-f, --force', t('bin.opt.force'))
  .option('--no-backup', t('bin.opt.noBackup'))
  .option('--dry-run', t('bin.opt.dryRun'))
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
  .description(t('bin.desc.teardown'))
  .option('-f, --force', t('bin.opt.force'))
  .option('--keep-alias', t('bin.opt.keepAlias'))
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
  .description(t('bin.desc.uninstallDeprecated'))
  .option('-f, --force', t('bin.opt.force'))
  .option('--keep-alias', t('bin.opt.keepAlias'))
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
  .description(t('bin.desc.update'))
  .option('--interval <hours>', t('bin.opt.interval'))
  .action(async (options: { interval?: string }) => {
    try {
      if (options.interval !== undefined) {
        const hours = Number(options.interval);
        if (!Number.isFinite(hours) || hours <= 0) {
          console.error(chalk.red(t('bin.intervalError')));
          process.exit(1);
        }
        await setUpdateIntervalHours(hours);
        console.log(chalk.green(`✓ ${t('bin.intervalSet', { hours })}`));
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
  .description(t('bin.desc.checkUpdate'))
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
      console.log(chalk.gray(`\n💡 ${t('bin.completionInstalled')}`));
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
      console.error(chalk.red(t('bin.unknownCommand', { cmd: operands[0] })));
      console.log(chalk.gray(`\n${t('bin.unknownCommandHint')}`));
      process.exit(1);
    });

    program.parse();
  } catch (error: any) {
    console.error('Failed to initialize:', error.message);
    process.exit(1);
  }
})();
