import chalk from 'chalk';

const HELP_CONFIG = {
  title: '🔧 Claude Code Configuration Switcher (ccs)',
  usage: 'ccs [command] [options]',
  commands: [
    { cmd: 'ccs', desc: '交互式切换当前项目的 Provider 配置' },
    { cmd: 'ccs config', desc: '打开全局配置文件进行编辑' },
    { cmd: 'ccs status', desc: '查看当前项目的 Provider 配置状态' },
    { cmd: 'ccs status --shell', desc: '查看 Shell 集成安装状态' },
    { cmd: 'ccs install', desc: '安装 Shell 集成（自动在 claude 命令前运行 ccs）' },
    { cmd: 'ccs uninstall', desc: '卸载 Shell 集成' },
    { cmd: 'ccs help', desc: '显示此帮助信息' },
  ],
  projectCommands: [
    { cmd: 'ccs project scan [dir]', desc: '扫描并注册项目', options: ['-y, --yes           自动确认注册'] },
    { cmd: 'ccs project list', desc: '列出已注册的项目' },
  ],
  globalOptions: [
    { flag: '-V, --version', desc: '显示版本号' },
    { flag: '-h, --help', desc: '显示帮助信息' },
  ],
  examples: [
    { comment: '在当前项目中切换 Provider', cmd: 'ccs' },
    { comment: '查看当前项目配置', cmd: 'ccs status' },
    { comment: '安装 Shell 集成', cmd: 'ccs install' },
    { comment: '查看 Shell 集成状态', cmd: 'ccs status --shell' },
    { comment: '扫描并注册当前目录的项目', cmd: 'ccs project scan' },
    { comment: '扫描指定目录', cmd: 'ccs project scan ~/my-projects -y' },
  ],
};

export async function helpCommand() {
  console.log(chalk.bold.cyan(`\n${HELP_CONFIG.title}\n`));
  console.log(chalk.bold('用法:'));
  console.log(`  ${HELP_CONFIG.usage}\n`);

  console.log(chalk.bold('命令:'));
  HELP_CONFIG.commands.forEach(({ cmd, desc }) => {
    console.log(chalk.green(`  ${cmd.padEnd(20)}`) + desc);
  });
  console.log('');

  console.log(chalk.bold('项目管理:'));
  HELP_CONFIG.projectCommands.forEach(({ cmd, desc, options }) => {
    console.log(chalk.green(`  ${cmd.padEnd(26)}`) + desc);
    options?.forEach(opt => console.log(`    ${opt}`));
  });
  console.log('');

  console.log(chalk.bold('全局选项:'));
  HELP_CONFIG.globalOptions.forEach(({ flag, desc }) => {
    console.log(`  ${flag.padEnd(24)}${desc}`);
  });
  console.log('');

  console.log(chalk.bold('示例:'));
  HELP_CONFIG.examples.forEach(({ comment, cmd }) => {
    console.log(chalk.gray(`  # ${comment}`));
    console.log(`  $ ${cmd}\n`);
  });
}
