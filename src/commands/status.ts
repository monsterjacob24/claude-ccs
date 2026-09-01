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
import { t } from '../i18n';

function maskToken(token: string): string {
  if (token.length <= 13) return '***';
  return `${token.slice(0, 10)}***${token.slice(-3)}`;
}

export function matchProfile(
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
    console.log(chalk.yellow(`⚠️  ${t('doctor.notInProject')}`));
    console.log(chalk.gray(`\n${t('doctor.notInProjectHint')}`));
    console.log(chalk.gray(t('status.useProjectList')));
    return;
  }

  const projectRoot = await findProjectRoot(process.cwd());
  if (!projectRoot) return;

  const projectName = basename(projectRoot);
  const settingsPath = getClaudeSettingsPath(projectRoot);

  console.log(chalk.cyan(t('common.projectLabel', { name: projectName })));
  console.log(chalk.gray(`${t('common.pathLabel', { path: projectRoot })}\n`));

  if (!existsSync(settingsPath)) {
    console.log(chalk.yellow(`⚠️  ${t('status.notConfigured')}`));
    console.log(chalk.gray(t('status.hintSwitch')));
    return;
  }

  let settings: ClaudeSettings;
  try {
    settings = await readJSON<ClaudeSettings>(settingsPath);
  } catch {
    console.log(chalk.red(`❌ ${t('status.invalidJson')}`));
    return;
  }

  if (!settings.env || Object.keys(settings.env).length === 0) {
    console.log(chalk.yellow(`⚠️  ${t('status.notConfigured')}`));
    console.log(chalk.gray(t('status.hintSwitch')));
    return;
  }

  console.log(chalk.white(t('status.currentConfig')));
  for (const [key, value] of Object.entries(settings.env)) {
    if (key === 'ANTHROPIC_AUTH_TOKEN') {
      console.log(
        chalk.gray(`  ${key}: ${maskToken(value)} (${t('common.hidden')})`)
      );
    } else {
      console.log(chalk.gray(`  ${key}: ${value}`));
    }
  }

  const profiles = await getProfiles();
  const matched = matchProfile(settings.env, profiles);

  if (matched) {
    console.log(chalk.green(`\n${t('status.matchedProfile', { name: matched })}`));
  } else {
    console.log(chalk.yellow(`\n⚠️  ${t('doctor.profileUnmatchedName')}`));
  }
}

/**
 * 显示 Shell 集成状态
 */
async function showShellStatus(): Promise<void> {
  console.log(chalk.blue(`🔧 ${t('status.shell.title')}\n`));

  const shellInfo = getShellInfo();

  console.log(chalk.white(`${t('status.shell.info')}`));
  console.log(chalk.gray(`  ${t('status.shell.type', { type: shellInfo.type })}`));
  console.log(chalk.gray(`  ${t('status.shell.configFile', { path: shellInfo.configPath })}`));
  console.log(
    chalk.gray(`  ${t('status.shell.exists', { value: shellInfo.exists ? t('common.yes') : t('common.no') })}`)
  );
  console.log(
    chalk.gray(`  ${t('status.shell.writable', { value: shellInfo.writable ? t('common.yes') : t('common.no') })}\n`)
  );

  if (!isSupportedShell(shellInfo.type)) {
    console.log(chalk.red(`❌ ${t('status.shell.unsupported')}`));
    console.log(chalk.gray(t('status.shell.supportedList')));
    return;
  }

  if (!shellInfo.exists) {
    console.log(chalk.yellow(`⚠️  ${t('status.shell.configMissing')}`));
    console.log(chalk.gray(t('status.shell.cannotInstall')));
    return;
  }

  const installed = isInstalled(shellInfo.configPath);

  if (installed) {
    console.log(chalk.green(`✅ ${t('status.shell.installed')}`));
    console.log(chalk.gray(`   ${t('common.versionLabel', { version: getTemplateVersion() })}\n`));
    console.log(chalk.gray(`${t('status.shell.uninstallCommand')}`));
    console.log(chalk.cyan('  ccs teardown'));
  } else {
    console.log(chalk.yellow(`⚠️  ${t('status.shell.notInstalled')}\n`));
    console.log(chalk.gray(`${t('status.shell.installCommand')}`));
    console.log(chalk.cyan('  ccs setup'));
  }
}
