import chalk from 'chalk';
import inquirer from 'inquirer';
import { loadConfig, saveConfig } from '../config/manager';
import { readShellEnv } from '../utils/shell-env';
import { validateProfileWithDetails } from '../config/validator';
import { SHELL_ENV_PROFILE_KEY } from '../constants';
import { t } from '../i18n';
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
  console.log(chalk.cyan(`${t('configSync.reading')}\n`));

  // 读取 shell 环境变量
  const shellEnv = readShellEnv();

  if (!shellEnv || !shellEnv.ANTHROPIC_BASE_URL) {
    console.log(chalk.yellow(`⚠️  ${t('configSync.noEnv')}`));
    console.log(chalk.gray(t('configSync.noEnvHint')));
    return;
  }

  console.log(chalk.gray(t('configSync.detected')));
  console.log(chalk.gray(`  ANTHROPIC_BASE_URL: ${shellEnv.ANTHROPIC_BASE_URL}`));
  console.log(
    chalk.gray(`  ANTHROPIC_AUTH_TOKEN: ${shellEnv.ANTHROPIC_AUTH_TOKEN ? '***' : t('configSync.notSet')}`)
  );
  console.log(
    chalk.gray(`  ANTHROPIC_MODEL: ${shellEnv.ANTHROPIC_MODEL || t('configSync.notSet')}\n`)
  );

  // 验证配置（仅警告）
  const tempProfile: Profile = {
    ANTHROPIC_BASE_URL: shellEnv.ANTHROPIC_BASE_URL,
    ANTHROPIC_AUTH_TOKEN: shellEnv.ANTHROPIC_AUTH_TOKEN || '',
    ANTHROPIC_MODEL: shellEnv.ANTHROPIC_MODEL,
  };

  const validation = validateProfileWithDetails(tempProfile);
  if (!validation.valid) {
    console.log(chalk.yellow(`⚠️  ${t('configSync.validationWarn')}`));
    validation.errors.forEach((error) => {
      console.log(chalk.yellow(`  - ${error}`));
    });
    console.log(chalk.gray(`${t('configSync.fixFirst')}\n`));
  }

  // 加载现有配置
  const config = await loadConfig();

  // 比对现有 profiles
  const comparison = compareShellWithProfiles(shellEnv, config.profiles);

  if (comparison.hasMatch) {
    console.log(
      chalk.green(`✓ ${t('configSync.alreadyExists', { name: comparison.matchingProfile! })}`)
    );
    return;
  }

  // 配置不匹配，询问用户操作
  const { action } = await inquirer.prompt<{ action: string }>([
    {
      type: 'list',
      name: 'action',
      message: t('configSync.chooseAction'),
      choices: [
        { name: t('configSync.create'), value: 'create' },
        { name: t('configSync.update'), value: 'update' },
        { name: t('configSync.cancel'), value: 'cancel' },
      ],
    },
  ]);

  if (action === 'cancel') {
    console.log(chalk.gray(t('configSync.cancelled')));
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
    console.log(chalk.green(`\n✓ ${t('configSync.created', { name: SHELL_ENV_PROFILE_KEY })}`));
  } else if (action === 'update') {
    // 更新现有 profile
    const profileNames = Object.keys(config.profiles);

    if (profileNames.length === 0) {
      console.log(chalk.yellow(`⚠️  ${t('configSync.noProfiles')}`));
      return;
    }

    const { targetProfile } = await inquirer.prompt<{ targetProfile: string }>([
      {
        type: 'list',
        name: 'targetProfile',
        message: t('configSync.selectProfile'),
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
    console.log(chalk.green(`\n✓ ${t('configSync.updated', { name: targetProfile })}`));
  }
}
