import chalk from 'chalk';
import inquirer from 'inquirer';
import { exec } from 'child_process';
import { promisify } from 'util';
import { readFile, writeFile, appendFile, copyFile } from 'fs/promises';
import { existsSync } from 'fs';
import { join } from 'path';
import { formatDate } from './onboarding';
import { CLAUDE_DIR, SETTINGS_FILE } from '../constants';
import { t } from '../i18n';

const execAsync = promisify(exec);

export type GitignoreStatus =
  | 'not-a-repo' // 非 git 仓库，无风险
  | 'tracked' // 已被 git 跟踪（token 可能已进版本库）
  | 'ignored' // 已被 .gitignore 忽略
  | 'not-ignored'; // 在 git 仓库中但未忽略

/**
 * 检测项目 .claude/settings.local.json 的 git 忽略状态。
 * 先查 tracked 再查 ignored：先提交后加 ignore 的情况 ignore 不生效，
 * tracked 才是最危险的状态。
 */
export async function checkGitignoreStatus(
  projectPath: string
): Promise<GitignoreStatus> {
  try {
    await execAsync('git rev-parse --is-inside-work-tree', {
      cwd: projectPath,
    });
  } catch {
    return 'not-a-repo';
  }

  // git pathspec 用相对路径（cwd = projectPath），绝对路径在部分 git 版本下不可靠
  const relSettings = `${CLAUDE_DIR}/${SETTINGS_FILE}`;

  try {
    await execAsync(
      `git ls-files --error-unmatch -- ${JSON.stringify(relSettings)}`,
      { cwd: projectPath }
    );
    return 'tracked';
  } catch {
    // exit非0 = 未被跟踪，继续判断是否被忽略
  }

  try {
    await execAsync(`git check-ignore -q -- ${JSON.stringify(relSettings)}`, {
      cwd: projectPath,
    });
    return 'ignored';
  } catch {
    return 'not-ignored';
  }
}

/** 切换成功后调用：检测 token 文件的 git 状态，未忽略时询问是否追加 .gitignore */
export async function handleGitignoreAfterSwitch(
  projectPath: string
): Promise<void> {
  const status = await checkGitignoreStatus(projectPath);
  const relFile = `${CLAUDE_DIR}/${SETTINGS_FILE}`;

  if (status === 'tracked') {
    console.log(chalk.red(`\n❌ ${t('gitignore.trackedWarning', { file: relFile })}`));
    console.log(chalk.gray(`  ${t('gitignore.trackedFix', { file: relFile })}`));
    console.log(chalk.gray(`  ${t('gitignore.trackedRotate')}`));
    return;
  }

  if (status !== 'not-ignored') return; // ignored / not-a-repo 静默

  console.log(
    chalk.yellow(`\n⚠️  ${t('gitignore.notIgnoredWarning', { file: relFile })}`)
  );

  const { confirm } = await inquirer.prompt<{ confirm: boolean }>([
    {
      type: 'confirm',
      name: 'confirm',
      message: t('gitignore.confirmAdd'),
      default: true,
    },
  ]);
  if (!confirm) return;

  // .gitignore 路径相对仓库根：projectPath 可能是仓库子目录
  let prefix = '';
  try {
    const { stdout } = await execAsync('git rev-parse --show-prefix', {
      cwd: projectPath,
    });
    prefix = stdout.trim();
  } catch {
    // 兜底用相对 projectPath 的路径
  }

  const entry = `${prefix}${CLAUDE_DIR}/${SETTINGS_FILE}`;
  const gitignorePath = join(projectPath, '.gitignore');

  try {
    if (existsSync(gitignorePath)) {
      const content = await readFile(gitignorePath, 'utf-8');
      if (
        content
          .split('\n')
          .some((line) => line.trim() === entry)
      ) {
        console.log(chalk.gray(`  ${t('gitignore.alreadyExists', { entry })}`));
        return;
      }
      // 追加前备份，写入保持以换行结尾
      const backupPath = `${gitignorePath}.bak-${formatDate(new Date())}`;
      if (!existsSync(backupPath)) {
        await copyFile(gitignorePath, backupPath);
      }
      await appendFile(
        gitignorePath,
        `${content.endsWith('\n') || content === '' ? '' : '\n'}${entry}\n`
      );
    } else {
      await writeFile(gitignorePath, `${entry}\n`);
    }
    console.log(chalk.green(`✓ ${t('gitignore.added', { entry })}`));
  } catch (error: any) {
    console.log(chalk.yellow(`⚠️  ${t('gitignore.writeFailed', { message: error.message })}`));
    console.log(chalk.gray(`  ${t('gitignore.manualAdd', { entry })}`));
  }
}
