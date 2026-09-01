import chalk from 'chalk';

export function showRestartReminder(): void {
  console.log(
    chalk.yellow(
      '\n⚠️  请重新启动 Claude Code 使配置生效:'
    )
  );
  console.log(
    chalk.gray('  - VS Code/Cursor: 重新加载窗口 (Cmd+Shift+P → Reload Window)')
  );
  console.log(chalk.gray('  - CLI: 重新启动 claude 命令'));
  console.log(
    chalk.gray('\n💡 提示: 需要 Claude Code >= v2.0.1 才能正确读取 .claude/settings.local.json 配置')
  );
}
