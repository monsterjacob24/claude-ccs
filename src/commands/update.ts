import { exec } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import { getVersion } from '../utils/version.js';
import { BUILD_CONFIG } from '../build-config';
import { compareVersions, getLatestVersion } from '../utils/update-check';

const execAsync = promisify(exec);

/**
 * update 命令
 */
export async function updateCommand(): Promise<void> {
  console.log(chalk.blue('正在检查更新...\n'));

  try {
    // 获取当前版本
    const currentVersion = getVersion();
    console.log(chalk.gray(`当前版本: ${currentVersion}`));

    // 获取最新版本
    const latestVersion = await getLatestVersion();

    if (!latestVersion) {
      console.log(chalk.yellow('\n⚠️  无法获取最新版本信息'));
      console.log(chalk.gray('是否继续更新？'));
      // 这里可以添加用户确认逻辑
      return;
    }

    console.log(chalk.gray(`最新版本: ${latestVersion}\n`));

    // 比较版本
    const comparison = compareVersions(currentVersion, latestVersion);

    if (comparison === 0) {
      console.log(chalk.green('✓ 已是最新版本，无需更新'));
      return;
    }

    if (comparison > 0) {
      console.log(chalk.yellow('⚠️  当前版本高于远程版本'));
      console.log(chalk.gray('可能是本地开发版本或远程版本尚未发布'));
      return;
    }

    // 需要更新
    console.log(chalk.blue('正在更新 CCS...\n'));

    // 构造更新命令
    const installCmd = `${BUILD_CONFIG.packageManager} install -g ${BUILD_CONFIG.packageName}@latest`;
    const { stdout, stderr } = await execAsync(installCmd, { timeout: 60000 });

    if (stdout) console.log(stdout);
    if (stderr) console.log(stderr);

    console.log(chalk.green(`\n✓ 更新完成！${currentVersion} → ${latestVersion}`));
    console.log(chalk.gray('请重新加载 shell 或重启终端以使用新版本'));
  } catch (error: any) {
    console.log(chalk.red('\n❌ 更新失败'));
    console.log(chalk.gray(error.message));
    throw error;
  }
}
