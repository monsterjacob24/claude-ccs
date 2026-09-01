import chalk from 'chalk';
import { existsSync } from 'fs';
import { join } from 'path';
import { getProjects, getProfiles } from '../../config/manager';
import { readJSON } from '../../utils/file';
import { formatRelativeTime } from '../../utils/time';
import { t } from '../../i18n';
import { ClaudeSettings, Profile } from '../../types';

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

async function getProjectProvider(
  projectPath: string,
  profiles: Record<string, Profile>
): Promise<string> {
  const settingsPath = join(projectPath, '.claude', 'settings.local.json');

  if (!existsSync(settingsPath)) {
    return chalk.gray(t('list.notConfigured'));
  }

  try {
    const settings = await readJSON<ClaudeSettings>(settingsPath);
    if (!settings.env || Object.keys(settings.env).length === 0) {
      return chalk.gray(t('list.notConfigured'));
    }

    const matched = matchProfile(settings.env, profiles);
    return matched ? chalk.green(matched) : chalk.yellow(t('list.unknown'));
  } catch {
    return chalk.gray(t('list.notConfigured'));
  }
}

export async function listCommand(): Promise<void> {
  const projects = await getProjects();

  if (projects.length === 0) {
    console.log(chalk.yellow(`⚠️  ${t('switch.noProjects')}`));
    console.log(chalk.gray(`\n${t('switch.hintScanProjects')}`));
    return;
  }

  console.log(chalk.cyan(`${t('list.title', { count: projects.length })}:\n`));

  const profiles = await getProfiles();

  for (const project of projects) {
    const provider = await getProjectProvider(project.path, profiles);
    console.log(chalk.white(`  ${project.name}`));
    console.log(chalk.gray(`  → ${project.path}`));
    if (project.description) {
      console.log(chalk.gray(`  📝 ${project.description}`));
    }
    if (project.author) {
      console.log(chalk.gray(`  👤 ${project.author}`));
    }
    console.log(chalk.gray(`  🔌 Provider: ${provider}`));
    if (project.lastAccessed) {
      console.log(chalk.gray(`  🕒 ${formatRelativeTime(project.lastAccessed)}`));
    }
    console.log(); // 空行
  }
}
