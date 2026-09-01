import omelette from 'omelette';
import {
  handleCommandCompletion,
  handleConfigCompletion,
  handleProjectCompletion,
  handleCompletionCompletion,
  handleInstallOptions,
  handleUninstallOptions,
} from './handlers.js';

/**
 * 设置 Shell 补全
 */
export function setupCompletion(): void {
  const completion = omelette('ccs <command> <subcommand> <option>');

  // 主命令补全
  completion.on('command', ({ reply }: any) => {
    handleCommandCompletion(reply);
  });

  // 子命令补全
  completion.on('subcommand', ({ before, reply }: any) => {
    if (before === 'config') {
      handleConfigCompletion(reply);
    } else if (before === 'project') {
      handleProjectCompletion(reply);
    } else if (before === 'completion') {
      handleCompletionCompletion(reply);
    }
  });

  // 选项补全（用于 install 和 uninstall 命令）
  completion.on('option', ({ before, reply }: any) => {
    if (before === 'install') {
      handleInstallOptions(reply);
    } else if (before === 'uninstall') {
      handleUninstallOptions(reply);
    }
  });

  // 初始化补全
  // 当命令行包含 --completion 或 --compzsh 等参数时，omelette 会自动输出补全脚本
  completion.init();
}
