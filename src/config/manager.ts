import { existsSync } from 'fs';
import { mkdir } from 'fs/promises';
import { join, dirname } from 'path';
import { Config, Projects, Profile } from '../types';
import { CONFIG_FILE, PROJECTS_FILE, CCS_DIR, CLAUDE_DIR, SHELL_DEFAULT_PROFILE_KEY } from '../constants';
import { BUILD_CONFIG } from '../build-config';
import { readJSON, writeJSON } from '../utils/file';
import { validateConfig } from './validator';
import { readShellEnv } from '../utils/shell-env';
import chalk from 'chalk';
import { t } from '../i18n';

export async function loadConfig(): Promise<Config> {
  if (!existsSync(CONFIG_FILE)) {
    return { profiles: {} };
  }

  const config = await readJSON<Config>(CONFIG_FILE);
  if (!validateConfig(config)) {
    throw new Error('Invalid config file format');
  }

  return config;
}

export async function loadProjects(): Promise<Projects> {
  if (!existsSync(PROJECTS_FILE)) {
    return { projects: [] };
  }

  const data = await readJSON<Projects>(PROJECTS_FILE);

  // 兼容旧格式：{ projects: { "name": "path" } }
  if (data.projects && !Array.isArray(data.projects)) {
    const oldProjects = data.projects as any;
    const newProjects: Projects = {
      projects: Object.entries(oldProjects).map(([name, path]) => ({
        name,
        path: path as string,
      })),
    };
    // 自动迁移到新格式
    await saveProjects(newProjects);
    return newProjects;
  }

  return data;
}

export async function saveConfig(config: Config): Promise<void> {
  await writeJSON(CONFIG_FILE, config);
}

/** 设置或清除默认编辑器（editor 为 null 时清除） */
export async function setEditor(editor: string | null): Promise<void> {
  const config = await loadConfig();
  if (editor === null) {
    delete config.editor;
  } else {
    config.editor = editor;
  }
  await saveConfig(config);
}

/** 设置界面语言（写入 config.json 顶层 lang 字段） */
export async function setLang(lang: 'auto' | 'zh' | 'en'): Promise<void> {
  const config = await loadConfig();
  config.lang = lang;
  await saveConfig(config);
}

export async function saveProjects(projects: Projects): Promise<void> {
  await writeJSON(PROJECTS_FILE, projects);
}

export async function initConfig(): Promise<void> {
  await mkdir(CCS_DIR, { recursive: true });

  if (!existsSync(CONFIG_FILE)) {
    // 首次安装：尝试从 shell 环境变量导入配置
    const shellEnv = readShellEnv();
    const profiles: Record<string, Profile> = {};

    // 按渠道注入预设 provider（外网 build-config 中 presetProfile 为 null，跳过 = 不预设）
    if (BUILD_CONFIG.presetProfile) {
      const { key, ...preset } = BUILD_CONFIG.presetProfile;
      profiles[key] = { ...preset } as Profile;
      console.log(chalk.green(`✓ ${t('manager.presetAdded', { key })}`));
    }

    if (shellEnv && shellEnv.ANTHROPIC_BASE_URL && shellEnv.ANTHROPIC_AUTH_TOKEN) {
      // 成功读取到完整的环境变量配置
      console.log(chalk.green(`✓ ${t('manager.importedFromShell')}`));
      profiles[SHELL_DEFAULT_PROFILE_KEY] = {
        ANTHROPIC_BASE_URL: shellEnv.ANTHROPIC_BASE_URL,
        ANTHROPIC_AUTH_TOKEN: shellEnv.ANTHROPIC_AUTH_TOKEN,
        ANTHROPIC_MODEL: shellEnv.ANTHROPIC_MODEL || '',
      };
    } else if (BUILD_CONFIG.fallbackExampleProfile) {
      // 未检测到环境变量，添加示例配置（外网为 null，走 else 分支留空）
      console.log(chalk.gray(`ℹ️  ${t('manager.exampleCreated')}`));
      const { key, ...example } = BUILD_CONFIG.fallbackExampleProfile;
      profiles[key] = { ...example } as Profile;
    } else {
      // 外网：不预设任何 provider
      console.log(chalk.gray(`ℹ️  ${t('manager.emptyConfig')}`));
    }

    await saveConfig({ profiles });
  }

  if (!existsSync(PROJECTS_FILE)) {
    await saveProjects({ projects: [] });
  }
}

export async function getProfiles(): Promise<Record<string, Profile>> {
  const config = await loadConfig();
  return config.profiles;
}

export async function getProjects(): Promise<Projects['projects']> {
  const projects = await loadProjects();
  return projects.projects;
}

export async function isInProject(): Promise<boolean> {
  const projectRoot = await findProjectRoot();
  return projectRoot !== null;
}

export async function findProjectRoot(
  startDir: string = process.cwd()
): Promise<string | null> {
  let currentDir = startDir;

  while (true) {
    const claudeDir = join(currentDir, CLAUDE_DIR);
    if (existsSync(claudeDir)) {
      return currentDir;
    }

    const parentDir = dirname(currentDir);
    if (parentDir === currentDir) {
      // 到达根目录
      return null;
    }

    currentDir = parentDir;
  }
}
