import chalk from 'chalk';
import { basename, join } from 'path';
import { existsSync } from 'fs';
import { readFile } from 'fs/promises';
import { homedir } from 'os';
import {
  isInProject,
  findProjectRoot,
  getClaudeSettingsPath,
} from '../utils/path';
import { getProfiles } from '../config/manager';
import { matchProfile } from './status';
import { ensureOnboardingDone } from '../utils/onboarding';
import { checkGitignoreStatus } from '../utils/gitignore';
import { checkClaudeVersion } from '../utils/version';
import { validateProfileWithDetails } from '../config/validator';
import { ANTHROPIC_ENV_KEYS } from '../constants';
import { t } from '../i18n';
import type { ClaudeSettings, Profile } from '../types';

type CheckLevel = 'ok' | 'warn' | 'fail' | 'skip';

interface CheckResult {
  level: CheckLevel;
  name: string;
  /** 问题/结论说明，ok 时可省略 */
  detail?: string;
  /** 修复建议 */
  fix?: string;
}

const ICONS: Record<CheckLevel, string> = {
  ok: '✅',
  warn: '⚠️ ',
  fail: '❌',
  skip: '⏭️ ',
};

function printCheck(result: CheckResult): void {
  const color =
    result.level === 'ok'
      ? chalk.green
      : result.level === 'warn'
        ? chalk.yellow
        : result.level === 'fail'
          ? chalk.red
          : chalk.gray;
  console.log(color(`${ICONS[result.level]} ${result.name}`));
  if (result.detail) console.log(chalk.gray(`   ${result.detail}`));
  if (result.fix) console.log(chalk.cyan(`   ${t('doctor.fixPrefix')}${result.fix}`));
}

/** 检查项目 settings.local.json：存在、合法 JSON、env 非空，并返回解析结果 */
async function checkSettingsFile(
  settingsPath: string
): Promise<CheckResult & { settings?: ClaudeSettings }> {
  if (!existsSync(settingsPath)) {
    return {
      level: 'fail',
      name: t('doctor.settingsMissingName'),
      detail: settingsPath,
      fix: t('doctor.fixRunSwitch'),
    };
  }

  let content: string;
  try {
    content = await readFile(settingsPath, 'utf-8');
  } catch (error: any) {
    return {
      level: 'fail',
      name: t('doctor.settingsReadName'),
      detail: t('doctor.settingsReadDetail', { message: error.message }),
    };
  }

  let settings: ClaudeSettings;
  try {
    settings = JSON.parse(content);
  } catch {
    return {
      level: 'fail',
      name: t('doctor.settingsJsonName'),
      detail: t('doctor.settingsJsonDetail'),
      fix: t('doctor.settingsJsonFix'),
    };
  }

  if (!settings.env || Object.keys(settings.env).length === 0) {
    return {
      level: 'fail',
      name: t('doctor.settingsEmptyName'),
      detail: t('doctor.settingsEmptyDetail'),
      fix: t('doctor.fixRunSwitch'),
    };
  }

  return {
    level: 'ok',
    name: t('doctor.settingsOk'),
    settings,
  };
}

/** 检查 settings 与已保存 profile 的匹配度 */
function checkProfileMatch(
  settings: ClaudeSettings,
  profiles: Record<string, Profile>
): CheckResult & { matched?: string } {
  const matched = matchProfile(settings.env ?? {}, profiles);

  if (matched) {
    return {
      level: 'ok',
      name: t('doctor.profileMatched', { name: matched }),
      matched,
    };
  }

  return {
    level: 'warn',
    name: t('doctor.profileUnmatchedName'),
    detail: t('doctor.profileUnmatchedDetail'),
    fix: t('doctor.profileUnmatchedFix'),
  };
}

/** 检查 Claude Code onboarding 状态（第三方端点时的闪退根因） */
async function checkOnboarding(
  baseUrl: string | undefined
): Promise<CheckResult> {
  const result = await ensureOnboardingDone(baseUrl, { fix: false });

  switch (result.status) {
    case 'not-needed':
      return { level: 'ok', name: t('doctor.onboardingOfficial') };
    case 'done':
      return { level: 'ok', name: t('doctor.onboardingDone') };
    case 'pending':
      return {
        level: 'fail',
        name: t('doctor.onboardingPendingName'),
        detail: t('doctor.onboardingPendingDetail'),
        fix: t('doctor.onboardingPendingFix'),
      };
    case 'error':
      return {
        level: 'warn',
        name: t('doctor.onboardingUnknownName'),
        detail: result.message,
      };
    default:
      return { level: 'skip', name: 'onboarding' };
  }
}

/** 检查 shell 真实环境变量是否与项目配置冲突（真实 env 会覆盖 settings） */
function checkEnvConflict(env: Record<string, string>): CheckResult {
  const conflicts = ANTHROPIC_ENV_KEYS.filter(
    (key) =>
      process.env[key] !== undefined && process.env[key] !== env[key]
  );

  if (conflicts.length === 0) {
    return { level: 'ok', name: t('doctor.envOk') };
  }

  const keys = conflicts.join(', ');

  return {
    level: 'warn',
    name: t('doctor.envConflictName', { keys }),
    detail: t('doctor.envConflictDetail'),
    fix: t('doctor.envConflictFix', { keys }),
  };
}

/** 检查用户级 ~/.claude/settings.json 是否存在同键（项目级优先，仅提示） */
async function checkUserSettings(
  env: Record<string, string>
): Promise<CheckResult> {
  const userSettingsPath = join(homedir(), '.claude', 'settings.json');

  if (!existsSync(userSettingsPath)) {
    return { level: 'ok', name: t('doctor.userSettingsNone') };
  }

  let userEnv: Record<string, string> = {};
  try {
    const userSettings = JSON.parse(await readFile(userSettingsPath, 'utf-8'));
    userEnv = userSettings.env ?? {};
  } catch {
    return {
      level: 'warn',
      name: t('doctor.userSettingsInvalidName'),
      fix: t('doctor.userSettingsInvalidFix'),
    };
  }

  const overlaps = ANTHROPIC_ENV_KEYS.filter(
    (key) => userEnv[key] !== undefined && env[key] !== undefined
  );

  if (overlaps.length === 0) {
    return { level: 'ok', name: t('doctor.userSettingsOk') };
  }

  return {
    level: 'warn',
    name: t('doctor.userSettingsOverlapName', { keys: overlaps.join(', ') }),
    detail: t('doctor.userSettingsOverlapDetail'),
  };
}

/** 检查 token 文件的 git 状态 */
async function checkGit(projectRoot: string): Promise<CheckResult> {
  const status = await checkGitignoreStatus(projectRoot);

  switch (status) {
    case 'not-a-repo':
      return { level: 'ok', name: t('doctor.gitNotRepo') };
    case 'ignored':
      return { level: 'ok', name: t('doctor.gitIgnored') };
    case 'not-ignored':
      return {
        level: 'warn',
        name: t('doctor.gitNotIgnoredName'),
        detail: t('doctor.gitNotIgnoredDetail'),
        fix: t('doctor.gitNotIgnoredFix'),
      };
    case 'tracked':
      return {
        level: 'fail',
        name: t('doctor.gitTrackedName'),
        detail: t('doctor.gitTrackedDetail'),
        fix: t('doctor.gitTrackedFix'),
      };
  }
}

/** 检查 Claude Code 版本（>= 2.0.1 才正确读取 settings.local.json） */
async function checkVersion(): Promise<CheckResult> {
  const versionInfo = await checkClaudeVersion();

  if (!versionInfo) {
    return {
      level: 'warn',
      name: t('doctor.versionUnknownName'),
      detail: t('doctor.versionUnknownDetail'),
    };
  }

  if (versionInfo.isSupported) {
    return {
      level: 'ok',
      name: t('doctor.versionOk', { version: versionInfo.version }),
    };
  }

  return {
    level: 'warn',
    name: t('doctor.versionLowName', { version: versionInfo.version }),
    fix: t('doctor.versionLowFix'),
  };
}

/** 检查当前 profile 的完整性（URL/token） */
function checkProfileValidity(profile: Profile | undefined): CheckResult {
  if (!profile) {
    return {
      level: 'skip',
      name: t('doctor.profileValiditySkip'),
    };
  }

  const validation = validateProfileWithDetails(profile);
  if (validation.valid) {
    return { level: 'ok', name: t('doctor.profileValidityOk') };
  }

  return {
    level: 'fail',
    name: t('doctor.profileValidityBadName'),
    detail: validation.errors.join('; '),
    fix: t('doctor.profileValidityBadFix'),
  };
}

export async function doctorCommand(): Promise<void> {
  if (!(await isInProject())) {
    console.log(chalk.yellow(`⚠️  ${t('doctor.notInProject')}`));
    console.log(chalk.gray(`\n${t('doctor.notInProjectHint')}`));
    process.exit(1);
  }

  const projectRoot = (await findProjectRoot(process.cwd()))!;
  const settingsPath = getClaudeSettingsPath(projectRoot);
  const profiles = await getProfiles();

  console.log(chalk.cyan(`🔍 ${t('doctor.title')}\n`));
  console.log(chalk.white(`${basename(projectRoot)}`));
  console.log(chalk.gray(`${projectRoot}\n`));

  const checks: CheckResult[] = [];

  // 1. settings 文件本身
  const settingsCheck = await checkSettingsFile(settingsPath);
  checks.push(settingsCheck);
  const settings = settingsCheck.settings;

  if (settings?.env) {
    const env = settings.env;

    // 2. 与 profile 匹配
    const matchCheck = checkProfileMatch(settings, profiles);
    checks.push(matchCheck);

    // 3. onboarding（用当前 BASE_URL 判断）
    checks.push(await checkOnboarding(env.ANTHROPIC_BASE_URL));

    // 4. shell 环境变量冲突
    checks.push(checkEnvConflict(env));

    // 5. 用户级 settings 冲突
    checks.push(await checkUserSettings(env));

    // 7. profile 完整性
    checks.push(
      checkProfileValidity(
        matchCheck.matched ? profiles[matchCheck.matched] : undefined
      )
    );
  }

  // 6. git 状态
  checks.push(await checkGit(projectRoot));

  // 8. Claude Code 版本
  checks.push(await checkVersion());

  for (const check of checks) printCheck(check);

  // 汇总
  const fails = checks.filter((c) => c.level === 'fail').length;
  const warns = checks.filter((c) => c.level === 'warn').length;

  console.log('');
  if (fails > 0) {
    console.log(
      chalk.red(t('doctor.summaryFail', { fails, warns }))
    );
    process.exit(1);
  }
  if (warns > 0) {
    console.log(chalk.yellow(t('doctor.summaryWarn', { warns })));
    return;
  }
  console.log(chalk.green(t('doctor.summaryOk')));
}
