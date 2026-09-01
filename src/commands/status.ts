import chalk from 'chalk';
import { basename } from 'path';
import { existsSync } from 'fs';
import { isInProject, findProjectRoot, getClaudeSettingsPath } from '../utils/path';
import { readJSON } from '../utils/file';
import { getProfiles } from '../config/manager';
import { ClaudeSettings, Profile } from '../types';
import { getShellInfo, isSupportedShell } from '../utils/shell-detector';
import { isInstalled } from '../utils/shell-config';
import { getTemplateVersion } from '../templates/shell-functions';

function maskToken(token: string): string {
  if (token.length <= 13) return '***';
  return `${token.slice(0, 10)}***${token.slice(-3)}`;
}

function matchProfile(
  env: Record<string, string>,
  profiles: Record<string, Profile>
): string | null {
  const { ANTHROPIC_BASE_URL, ANTHROPIC_AUTH_TOKEN } = env;

  for (const [name, profile] of Object.entries(profiles)) {
    if (
      profile.ANTHROPIC_BASE_URL === ANTHROPIC_BASE_URL &&
      profile.ANTHROPIC_AUTH_TOKEN === ANTHROPIC_AUTH_TOKEN
    ) {
      return name;
    }
  }

  return null;
}

export async function statusCommand(options?: { shell?: boolean }): Promise<void> {
  // 如果指定了 --shell 选项，显示 shell 集成状态
  if (options?.shell) {
    await showShellStatus();
    return;
  }

  if (!(await isInProject())) {
    console.log(chalk.yellow('⚠️  当前不在项目目录中'));
    console.log(chalk.gray('\n提示: 请在包含 .claude/ 目录的项目中运行此命令'));
    console.log(chalk.gray('或使用 ccs project list 查看所有已注册项目'));
    return;
  }

  const projectRoot = await findProjectRoot(process.cwd());
  if (!projectRoot) return;

  const projectName = basename(projectRoot);
  const settingsPath = getClaudeSettingsPath(projectRoot);

  console.log(chalk.cyan(`项目: ${projectName}`));
  console.log(chalk.gray(`路径: ${projectRoot}\n`));

  if (!existsSync(settingsPath)) {
    console.log(chalk.yellow('⚠️  当前项目未配置 Provider'));
    console.log(chalk.gray('提示: 运行 ccs 来选择 Provider'));
    return;
  }

  let settings: ClaudeSettings;
  try {
    settings = await readJSON<ClaudeSettings>(settingsPath);
  } catch {
    console.log(chalk.red('❌ 配置文件格式错误'));
    return;
  }

  if (!settings.env || Object.keys(settings.env).length === 0) {
    console.log(chalk.yellow('⚠️  当前项目未配置 Provider'));
    console.log(chalk.gray('提示: 运行 ccs 来选择 Provider'));
    return;
  }

  console.log(chalk.white('当前配置:'));
  for (const [key, value] of Object.entries(settings.env)) {
    if (key === 'ANTHROPIC_AUTH_TOKEN') {
      console.log(chalk.gray(`  ${key}: ${maskToken(value)} (已隐藏)`));
    } else {
      console.log(chalk.gray(`  ${key}: ${value}`));
    }
  }

  const profiles = await getProfiles();
  const matched = matchProfile(settings.env, profiles);

  if (matched) {
    console.log(chalk.green(`\n匹配的 Profile: ${matched}`));
  } else {
    console.log(chalk.yellow('\n⚠️  当前配置不匹配任何已保存的 Profile'));
  }
}

/**
 * 显示 Shell 集成状态
 */
async function showShellStatus(): Promise<void> {
  console.log(chalk.blue('🔧 CCS Shell 集成状态\n'));

  const shellInfo = getShellInfo();

  console.log(chalk.white('Shell 信息:'));
  console.log(chalk.gray(`  类型: ${shellInfo.type}`));
  console.log(chalk.gray(`  配置文件: ${shellInfo.configPath}`));
  console.log(chalk.gray(`  文件存在: ${shellInfo.exists ? '是' : '否'}`));
  console.log(chalk.gray(`  可写入: ${shellInfo.writable ? '是' : '否'}\n`));

  if (!isSupportedShell(shellInfo.type)) {
    console.log(chalk.red('❌ 不支持的 Shell'));
    console.log(chalk.gray('支持的 Shell: bash, zsh, fish'));
    return;
  }

  if (!shellInfo.exists) {
    console.log(chalk.yellow('⚠️  配置文件未找到'));
    console.log(chalk.gray('无法安装 CCS 集成'));
    return;
  }

  const installed = isInstalled(shellInfo.configPath);

  if (installed) {
    console.log(chalk.green('✅ 状态: 已安装'));
    console.log(chalk.gray(`   版本: ${getTemplateVersion()}\n`));
    console.log(chalk.gray('卸载命令:'));
    console.log(chalk.cyan('  ccs uninstall'));
  } else {
    console.log(chalk.yellow('⚠️  状态: 未安装\n'));
    console.log(chalk.gray('安装命令:'));
    console.log(chalk.cyan('  ccs install'));
  }
}
