import {
  MAIN_COMMANDS,
  CONFIG_SUBCOMMANDS,
  PROJECT_SUBCOMMANDS,
  COMPLETION_SUBCOMMANDS,
  INSTALL_OPTIONS,
  UNINSTALL_OPTIONS,
} from '../constants.js';

/**
 * 处理主命令补全
 */
export function handleCommandCompletion(reply: (suggestions: string[]) => void): void {
  reply(MAIN_COMMANDS);
}

/**
 * 处理 config 子命令补全
 */
export function handleConfigCompletion(reply: (suggestions: string[]) => void): void {
  reply(CONFIG_SUBCOMMANDS);
}

/**
 * 处理 project 子命令补全
 */
export function handleProjectCompletion(reply: (suggestions: string[]) => void): void {
  reply(PROJECT_SUBCOMMANDS);
}

/**
 * 处理 completion 子命令补全
 */
export function handleCompletionCompletion(reply: (suggestions: string[]) => void): void {
  reply(COMPLETION_SUBCOMMANDS);
}

/**
 * 处理 install 命令选项补全
 */
export function handleInstallOptions(reply: (suggestions: string[]) => void): void {
  reply(INSTALL_OPTIONS);
}

/**
 * 处理 uninstall 命令选项补全
 */
export function handleUninstallOptions(reply: (suggestions: string[]) => void): void {
  reply(UNINSTALL_OPTIONS);
}
