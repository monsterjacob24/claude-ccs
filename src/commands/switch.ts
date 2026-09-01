import chalk from 'chalk';
import inquirer from 'inquirer';
import { readFile, writeFile, mkdir } from 'fs/promises';
import { join, basename, dirname } from 'path';
import { existsSync } from 'fs';
import {
  getProfiles,
  getProjects,
  loadProjects,
  saveProjects,
} from '../config/manager';
import { showRestartReminder } from '../utils/messages';
import { handleOnboardingAfterSwitch } from '../utils/onboarding';
import { handleGitignoreAfterSwitch } from '../utils/gitignore';
import { checkClaudeVersion, showVersionWarning } from '../utils/version';
import { EXAMPLE_PROFILE_PREFIX } from '../constants';
import type { Profile } from '../types';
import { validateProfileWithDetails } from '../config/validator';
import { t } from '../i18n';

const SETTINGS_FILE = 'settings.local.json';

export interface SwitchOptions {
  /** false 时跳过 onboarding 自动修复（--no-onboarding-fix） */
  onboardingFix?: boolean;
}

interface SettingsFile {
  env?: Record<string, string>;
  [key: string]: any;
}

async function readSettings(projectPath: string): Promise<SettingsFile> {
  const settingsPath = join(projectPath, '.claude', SETTINGS_FILE);

  if (!existsSync(settingsPath)) {
    return {};
  }

  let content: string;
  try {
    content = await readFile(settingsPath, 'utf-8');
  } catch (error: any) {
    console.log(
      chalk.red(`\n✗ ${t('switch.readSettingsFailed', { path: settingsPath, message: error.message })}`)
    );
    console.log(chalk.gray(t('switch.readSettingsHint')));
    process.exit(1);
  }

  try {
    return JSON.parse(content);
  } catch {
    console.log(chalk.red(`\n✗ ${t('switch.settingsInvalidJson', { path: settingsPath })}`));
    console.log(chalk.gray(t('switch.settingsInvalidJsonHint')));
    process.exit(1);
  }
}

async function writeSettings(
  projectPath: string,
  settings: SettingsFile
): Promise<void> {
  const claudeDir = join(projectPath, '.claude');
  const settingsPath = join(claudeDir, SETTINGS_FILE);

  // 确保 .claude 目录存在
  if (!existsSync(claudeDir)) {
    await mkdir(claudeDir, { recursive: true });
  }

  await writeFile(settingsPath, JSON.stringify(settings, null, 2) + '\n');
}

/** ccs 接管的 env 键：三个基础键 ∪ 所有 profile 声明过的键 */
export function getManagedEnvKeys(
  profiles: Record<string, Profile>
): Set<string> {
  const keys = new Set<string>([
    'ANTHROPIC_BASE_URL',
    'ANTHROPIC_AUTH_TOKEN',
    'ANTHROPIC_MODEL',
  ]);
  for (const profile of Object.values(profiles)) {
    for (const key of Object.keys(profile)) {
      keys.add(key);
    }
  }
  return keys;
}

export function mergeSettings(
  existing: SettingsFile,
  profile: Profile,
  managedKeys: Set<string> = getManagedEnvKeys({ profile })
): SettingsFile {
  // 仅接管 managedKeys 中的键，保留用户手动配置的其他环境变量；
  // profile 中值为空字符串的键视为"清除该键"
  const otherEnv = Object.fromEntries(
    Object.entries(existing.env ?? {}).filter(([key]) => !managedKeys.has(key))
  );
  const profileEnv = Object.fromEntries(
    Object.entries(profile).filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === 'string' && entry[1] !== ''
    )
  );

  return {
    ...existing,
    env: {
      ...otherEnv,
      ...profileEnv,
    },
  };
}

async function selectProvider(
  profiles: Record<string, Profile>
): Promise<{ name: string; profile: Profile } | null> {
  // 过滤掉示例配置
  const validProfiles = Object.entries(profiles).filter(
    ([name]) => !name.startsWith(EXAMPLE_PROFILE_PREFIX)
  );

  if (validProfiles.length === 0) {
    return null;
  }

  const choices = validProfiles.map(([name, profile]) => ({
    name: `${name} (${profile.ANTHROPIC_BASE_URL})`,
    value: { name, profile },
  }));

  const { selected } = await inquirer.prompt<{
    selected: { name: string; profile: Profile };
  }>([
    {
      type: 'list',
      name: 'selected',
      message: t('switch.selectProvider'),
      choices,
    },
  ]);

  // 验证配置有效性
  const validation = validateProfileWithDetails(selected.profile);
  if (!validation.valid) {
    console.log(chalk.red(`\n✗ ${t('switch.validationFailed')}`));
    validation.errors.forEach((error) => {
      console.log(chalk.red(`  - ${error}`));
    });
    console.log(chalk.gray(`\n${t('switch.hintFixProfile')}`));
    return null;
  }

  return selected;
}

async function switchInProject(
  projectPath: string,
  options: SwitchOptions = {}
): Promise<void> {
  const projectName = basename(projectPath);

  console.log(chalk.cyan(t('common.projectLabel', { name: projectName })));
  console.log(chalk.gray(`${t('common.pathLabel', { path: projectPath })}\n`));

  // 自动注册项目（如果还未注册）
  const projects = await getProjects();
  const isRegistered = projects.some((p) => p.path === projectPath);

  if (!isRegistered) {
    const existingProjects = await loadProjects();
    let finalName = projectName;

    // 如果名称已存在但路径不同，添加父目录名来区分
    const nameExists = existingProjects.projects.some(
      (p) => p.name === projectName && p.path !== projectPath
    );
    if (nameExists) {
      const parentName = basename(dirname(projectPath));
      finalName = `${parentName}/${projectName}`;
    }

    // 读取项目元数据
    const { readProjectMetadata } = await import('../utils/scanner');
    const metadata = await readProjectMetadata(projectPath);

    existingProjects.projects.push({
      name: finalName,
      path: projectPath,
      description: metadata.description,
      author: metadata.author,
    });

    await saveProjects(existingProjects);
    console.log(chalk.gray(`${t('switch.autoRegistered', { name: finalName })}\n`));
  }

  // 加载 profiles
  const profiles = await getProfiles();
  const validProfileCount = Object.keys(profiles).filter(
    (name) => !name.startsWith(EXAMPLE_PROFILE_PREFIX)
  ).length;

  if (validProfileCount === 0) {
    console.log(chalk.yellow(`⚠️  ${t('switch.noProfiles')}`));
    console.log(chalk.gray(`\n${t('switch.hintAddProfile')}`));
    process.exit(1);
  }

  // 选择 Provider
  const selected = await selectProvider(profiles);
  if (!selected) process.exit(1);

  // 读取现有配置
  const existingSettings = await readSettings(projectPath);

  // 合并配置
  const newSettings = mergeSettings(
    existingSettings,
    selected.profile,
    getManagedEnvKeys(profiles)
  );

  // 写入文件
  await writeSettings(projectPath, newSettings);

  // 更新项目的最后访问时间
  const existingProjects = await loadProjects();
  const projectIndex = existingProjects.projects.findIndex(
    (p) => p.path === projectPath
  );
  if (projectIndex >= 0) {
    existingProjects.projects[projectIndex].lastAccessed =
      new Date().toISOString();
    await saveProjects(existingProjects);
  }

  console.log(chalk.green(`\n✓ ${t('switch.switchedTo', { name: selected.name })}`));

  // 第三方端点时确保 onboarding 已完成，避免首次启动闪退
  await handleOnboardingAfterSwitch(selected.profile.ANTHROPIC_BASE_URL, {
    fix: options.onboardingFix !== false,
  });

  // 检测 token 文件的 git 忽略状态，未忽略时提示
  await handleGitignoreAfterSwitch(projectPath);

  // 检查 Claude Code 版本
  const versionInfo = await checkClaudeVersion();
  showVersionWarning(versionInfo);

  showRestartReminder();
}

async function switchFromOutside(
  options: SwitchOptions = {}
): Promise<void> {
  // 加载 projects
  const projects = await getProjects();

  if (projects.length === 0) {
    console.log(chalk.yellow(`⚠️  ${t('switch.noProjects')}`));
    console.log(chalk.gray(`\n${t('switch.hintScanProjects')}`));
    return;
  }

  // 选择项目
  const projectChoices = projects.map((project) => ({
    name: `${project.name} (${project.path})`,
    value: project,
  }));

  const { selectedProject } = await inquirer.prompt<{
    selectedProject: (typeof projects)[0];
  }>([
    {
      type: 'list',
      name: 'selectedProject',
      message: t('switch.selectProject'),
      choices: projectChoices,
    },
  ]);

  // 检查项目路径是否存在
  if (!existsSync(selectedProject.path)) {
    console.log(chalk.red(`✗ ${t('switch.projectPathMissing', { path: selectedProject.path })}`));
    console.log(chalk.gray(`\n${t('switch.hintRescan')}`));
    return;
  }

  // 加载 profiles
  const profiles = await getProfiles();
  const validProfileCount = Object.keys(profiles).filter(
    (name) => !name.startsWith(EXAMPLE_PROFILE_PREFIX)
  ).length;

  if (validProfileCount === 0) {
    console.log(chalk.yellow(`⚠️  ${t('switch.noProfiles')}`));
    console.log(chalk.gray(`\n${t('switch.hintAddProfile')}`));
    return;
  }

  // 选择 Provider
  const selected = await selectProvider(profiles);
  if (!selected) return;

  // 读取现有配置
  const existingSettings = await readSettings(selectedProject.path);

  // 合并配置
  const newSettings = mergeSettings(
    existingSettings,
    selected.profile,
    getManagedEnvKeys(profiles)
  );

  // 写入文件
  await writeSettings(selectedProject.path, newSettings);

  // 更新项目的最后访问时间
  const existingProjects = await loadProjects();
  const projectIndex = existingProjects.projects.findIndex(
    (p) => p.path === selectedProject.path
  );
  if (projectIndex >= 0) {
    existingProjects.projects[projectIndex].lastAccessed =
      new Date().toISOString();
    await saveProjects(existingProjects);
  }

  console.log(
    chalk.green(
      `\n✓ ${t('switch.switchedForProject', { project: selectedProject.name, name: selected.name })}`
    )
  );

  // 第三方端点时确保 onboarding 已完成，避免首次启动闪退
  await handleOnboardingAfterSwitch(selected.profile.ANTHROPIC_BASE_URL, {
    fix: options.onboardingFix !== false,
  });

  // 检测 token 文件的 git 忽略状态，未忽略时提示
  await handleGitignoreAfterSwitch(selectedProject.path);

  // 检查 Claude Code 版本
  const versionInfo = await checkClaudeVersion();
  showVersionWarning(versionInfo);

  showRestartReminder();
}

export async function switchCommand(
  options: SwitchOptions = {}
): Promise<void> {
  // 直接使用当前目录,不向上查找
  const currentDir = process.cwd();
  const currentDirName = basename(currentDir);
  const claudeDir = join(currentDir, '.claude');

  // 检查当前目录是否有 .claude
  if (existsSync(claudeDir)) {
    // 当前目录已有 .claude,直接配置
    await switchInProject(currentDir, options);
  } else {
    // 当前目录没有 .claude,询问用户是否创建
    const { confirm } = await inquirer.prompt<{ confirm: boolean }>([
      {
        type: 'confirm',
        name: 'confirm',
        message: t('switch.confirmCreate', { dir: currentDirName }),
        default: true,
      },
    ]);

    if (confirm) {
      await switchInProject(currentDir, options);
    } else {
      console.log(chalk.gray(t('common.cancelled')));
      process.exit(1);
    }
  }
}
