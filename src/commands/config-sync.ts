import chalk from 'chalk';
import inquirer from 'inquirer';
import { loadConfig, saveConfig } from '../config/manager';
import { readShellEnv } from '../utils/shell-env';
import { validateProfileWithDetails } from '../config/validator';
import { SHELL_ENV_PROFILE_KEY } from '../constants';
import type { Profile } from '../types';

/**
 * 比较 shell 环境变量与现有 profiles
 */
function compareShellWithProfiles(
  shellEnv: Partial<Profile>,
  profiles: Record<string, Profile>
): { hasMatch: boolean; matchingProfile?: string } {
  const shellUrl = shellEnv.ANTHROPIC_BASE_URL;

  for (const [name, profile] of Object.entries(profiles)) {
    if (profile.ANTHROPIC_BASE_URL === shellUrl) {
      return { hasMatch: true, matchingProfile: name };
    }
  }

  return { hasMatch: false };
}

export async function syncEnvCommand(): Promise<void> {
  console.log(chalk.cyan('正在读取 shell 环境变量...\n'));

  // 读取 shell 环境变量
  const shellEnv = readShellEnv();

  if (!shellEnv || !shellEnv.ANTHROPIC_BASE_URL) {
    console.log(chalk.yellow('⚠️  未检测到 shell 环境变量'));
    console.log(chalk.gray('请确保在 shell 配置文件（如 .zshrc、.bashrc）中设置了 ANTHROPIC_BASE_URL'));
    return;
  }

  console.log(chalk.gray('检测到以下环境变量：'));
  console.log(chalk.gray(`  ANTHROPIC_BASE_URL: ${shellEnv.ANTHROPIC_BASE_URL}`));
  console.log(chalk.gray(`  ANTHROPIC_AUTH_TOKEN: ${shellEnv.ANTHROPIC_AUTH_TOKEN ? '***' : '(未设置)'}`));
  console.log(chalk.gray(`  ANTHROPIC_MODEL: ${shellEnv.ANTHROPIC_MODEL || '(未设置)'}\n`));

  // 验证配置（仅警告）
  const tempProfile: Profile = {
    ANTHROPIC_BASE_URL: shellEnv.ANTHROPIC_BASE_URL,
    ANTHROPIC_AUTH_TOKEN: shellEnv.ANTHROPIC_AUTH_TOKEN || '',
    ANTHROPIC_MODEL: shellEnv.ANTHROPIC_MODEL,
  };

  const validation = validateProfileWithDetails(tempProfile);
  if (!validation.valid) {
    console.log(chalk.yellow('⚠️  配置验证警告：'));
    validation.errors.forEach((error) => {
      console.log(chalk.yellow(`  - ${error}`));
    });
    console.log(chalk.gray('建议修复后再同步\n'));
  }

  // 加载现有配置
  const config = await loadConfig();

  // 比对现有 profiles
  const comparison = compareShellWithProfiles(shellEnv, config.profiles);

  if (comparison.hasMatch) {
    console.log(chalk.green(`✓ 配置已存在于 profile: ${comparison.matchingProfile}`));
    return;
  }

  // 配置不匹配，询问用户操作
  const { action } = await inquirer.prompt<{ action: string }>([
    {
      type: 'list',
      name: 'action',
      message: 'Shell 环境变量与现有配置不匹配，请选择操作：',
      choices: [
        { name: '创建新 profile', value: 'create' },
        { name: '更新现有 profile', value: 'update' },
        { name: '取消', value: 'cancel' },
      ],
    },
  ]);

  if (action === 'cancel') {
    console.log(chalk.gray('已取消操作'));
    return;
  }

  if (action === 'create') {
    // 创建新 profile
    config.profiles[SHELL_ENV_PROFILE_KEY] = {
      ANTHROPIC_BASE_URL: shellEnv.ANTHROPIC_BASE_URL,
      ANTHROPIC_AUTH_TOKEN: shellEnv.ANTHROPIC_AUTH_TOKEN || '',
      ANTHROPIC_MODEL: shellEnv.ANTHROPIC_MODEL || '',
    };

    await saveConfig(config);
    console.log(chalk.green(`\n✓ 已创建新 profile: ${SHELL_ENV_PROFILE_KEY}`));
  } else if (action === 'update') {
    // 更新现有 profile
    const profileNames = Object.keys(config.profiles);

    if (profileNames.length === 0) {
      console.log(chalk.yellow('⚠️  没有可更新的 profile'));
      return;
    }

    const { targetProfile } = await inquirer.prompt<{ targetProfile: string }>([
      {
        type: 'list',
        name: 'targetProfile',
        message: '选择要更新的 profile：',
        choices: profileNames,
      },
    ]);

    // 合并更新（保留其他字段）
    config.profiles[targetProfile] = {
      ...config.profiles[targetProfile],
      ANTHROPIC_BASE_URL: shellEnv.ANTHROPIC_BASE_URL,
      ANTHROPIC_AUTH_TOKEN: shellEnv.ANTHROPIC_AUTH_TOKEN || config.profiles[targetProfile].ANTHROPIC_AUTH_TOKEN,
      ANTHROPIC_MODEL: shellEnv.ANTHROPIC_MODEL || config.profiles[targetProfile].ANTHROPIC_MODEL,
    };

    await saveConfig(config);
    console.log(chalk.green(`\n✓ 已更新 profile: ${targetProfile}`));
  }
}
