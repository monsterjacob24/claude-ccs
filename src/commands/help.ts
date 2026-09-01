import chalk from 'chalk';
import { t } from '../i18n';

const HELP_CONFIG = {
  title: '🔧 Claude Code Configuration Switcher (ccs)',
  usage: 'ccs [command] [options]',
  commands: [
    { cmd: 'ccs', desc: t('help.cmd.default') },
    { cmd: 'ccs config', desc: t('help.cmd.config') },
    { cmd: 'ccs status', desc: t('help.cmd.status') },
    { cmd: 'ccs status --shell', desc: t('help.cmd.statusShell') },
    { cmd: 'ccs setup', desc: t('help.cmd.install') },
    { cmd: 'ccs teardown', desc: t('help.cmd.uninstall') },
    { cmd: 'ccs help', desc: t('help.cmd.help') },
  ],
  projectCommands: [
    {
      cmd: 'ccs project scan [dir]',
      desc: t('help.cmd.scan'),
      options: [`-y, --yes           ${t('help.cmd.scanYes')}`],
    },
    { cmd: 'ccs project list', desc: t('help.cmd.list') },
  ],
  globalOptions: [
    { flag: '-V, --version', desc: t('help.opt.version') },
    { flag: '-h, --help', desc: t('help.opt.help') },
  ],
  examples: [
    { comment: t('help.ex.switchProvider'), cmd: 'ccs' },
    { comment: t('help.ex.viewConfig'), cmd: 'ccs status' },
    { comment: t('help.ex.install'), cmd: 'ccs setup' },
    { comment: t('help.ex.shellStatus'), cmd: 'ccs status --shell' },
    { comment: t('help.ex.scanCurrent'), cmd: 'ccs project scan' },
    { comment: t('help.ex.scanDir'), cmd: 'ccs project scan ~/my-projects -y' },
  ],
};

export async function helpCommand() {
  console.log(chalk.bold.cyan(`\n${HELP_CONFIG.title}\n`));
  console.log(chalk.bold(t('help.usage')));
  console.log(`  ${HELP_CONFIG.usage}\n`);

  console.log(chalk.bold(t('help.commands')));
  HELP_CONFIG.commands.forEach(({ cmd, desc }) => {
    console.log(chalk.green(`  ${cmd.padEnd(20)}`) + desc);
  });
  console.log('');

  console.log(chalk.bold(t('help.project')));
  HELP_CONFIG.projectCommands.forEach(({ cmd, desc, options }) => {
    console.log(chalk.green(`  ${cmd.padEnd(26)}`) + desc);
    options?.forEach((opt) => console.log(`    ${opt}`));
  });
  console.log('');

  console.log(chalk.bold(t('help.globalOptions')));
  HELP_CONFIG.globalOptions.forEach(({ flag, desc }) => {
    console.log(`  ${flag.padEnd(24)}${desc}`);
  });
  console.log('');

  console.log(chalk.bold(t('help.examples')));
  HELP_CONFIG.examples.forEach(({ comment, cmd }) => {
    console.log(chalk.gray(`  # ${comment}`));
    console.log(`  $ ${cmd}\n`);
  });
}
