import chalk from 'chalk';
import { t } from '../i18n';

export function showRestartReminder(): void {
  console.log(chalk.yellow(`\n⚠️  ${t('messages.restartTitle')}`));
  console.log(chalk.gray(`  - ${t('messages.restartVscode')}`));
  console.log(chalk.gray(`  - ${t('messages.restartCli')}`));
  console.log(chalk.gray(`\n💡 ${t('messages.minVersionHint')}`));
}
