import { exec } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import { getVersion } from '../utils/version.js';
import { BUILD_CONFIG } from '../build-config';
import { compareVersions, getLatestVersion } from '../utils/update-check';
import { t } from '../i18n';

const execAsync = promisify(exec);

/**
 * update 命令
 */
export async function updateCommand(): Promise<void> {
  console.log(chalk.blue(`${t('update.checking')}\n`));

  try {
    // 获取当前版本
    const currentVersion = getVersion();
    console.log(chalk.gray(t('update.currentVersion', { version: currentVersion })));

    // 获取最新版本
    const latestVersion = await getLatestVersion();

    if (!latestVersion) {
      console.log(chalk.yellow(`\n⚠️  ${t('update.cannotFetch')}`));
      console.log(chalk.gray(t('update.continueQ')));
      // 这里可以添加用户确认逻辑
      return;
    }

    console.log(chalk.gray(`${t('update.latestVersion', { version: latestVersion })}\n`));

    // 比较版本
    const comparison = compareVersions(currentVersion, latestVersion);

    if (comparison === 0) {
      console.log(chalk.green(`✓ ${t('update.alreadyLatest')}`));
      return;
    }

    if (comparison > 0) {
      console.log(chalk.yellow(`⚠️  ${t('update.localNewer')}`));
      console.log(chalk.gray(t('update.localNewerNote')));
      return;
    }

    // 需要更新
    console.log(chalk.blue(`${t('update.updating')}\n`));

    // 构造更新命令
    const installCmd = `${BUILD_CONFIG.packageManager} install -g ${BUILD_CONFIG.packageName}@latest`;
    const { stdout, stderr } = await execAsync(installCmd, { timeout: 60000 });

    if (stdout) console.log(stdout);
    if (stderr) console.log(stderr);

    console.log(
      chalk.green(`\n✓ ${t('update.done', { from: currentVersion, to: latestVersion })}`)
    );
    console.log(chalk.gray(t('update.reloadHint')));
  } catch (error: any) {
    console.log(chalk.red(`\n❌ ${t('update.failed')}`));
    console.log(chalk.gray(error.message));
    throw error;
  }
}
