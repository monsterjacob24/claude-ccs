import chalk from 'chalk';
import { readFile, writeFile, copyFile } from 'fs/promises';
import { existsSync } from 'fs';
import { ANTHROPIC_OFFICIAL_URL, CLAUDE_JSON_FILE } from '../constants';
import { t } from '../i18n';

export type OnboardingStatus =
  | 'not-needed' // 官方端点，无需处理
  | 'done' // 已完成 onboarding
  | 'fixed' // 本次自动修复
  | 'pending' // 未完成（fix=false 时仅检测）
  | 'error'; // ~/.claude.json 异常，不自动修复

export interface OnboardingResult {
  status: OnboardingStatus;
  message?: string;
}

/**
 * 确保切换到第三方 Provider 后 Claude Code 不会因 onboarding 检查闪退。
 *
 * Claude Code 首次交互启动的 onboarding preflight 会硬编码请求
 * api.anthropic.com（忽略 ANTHROPIC_BASE_URL），受限网络下 403 后
 * process.exit(1)。解决方式是在 ~/.claude.json 顶层写入
 * hasCompletedOnboarding: true 跳过 onboarding。
 *
 * 兼容性红线：只新增顶层键，绝不改写/删除其他字段；
 * ~/.claude.json 是 Claude Code 内部实现，JSON 解析失败时中止并提示。
 */
export async function ensureOnboardingDone(
  baseUrl: string | undefined,
  { fix = true }: { fix?: boolean } = {}
): Promise<OnboardingResult> {
  if (!baseUrl || baseUrl === ANTHROPIC_OFFICIAL_URL) {
    return { status: 'not-needed' };
  }

  let existing: Record<string, any> = {};

  if (existsSync(CLAUDE_JSON_FILE)) {
    let content: string;
    try {
      content = await readFile(CLAUDE_JSON_FILE, 'utf-8');
    } catch {
      return { status: 'error', message: t('onboarding.readFailed', { path: CLAUDE_JSON_FILE }) };
    }

    try {
      existing = JSON.parse(content);
    } catch {
      return {
        status: 'error',
        message: t('onboarding.invalidJson', { path: CLAUDE_JSON_FILE }),
      };
    }
  }

  if (existing.hasCompletedOnboarding === true) {
    return { status: 'done' };
  }

  if (!fix) {
    return { status: 'pending' };
  }

  // 写入前备份（当天已有备份则保留最早那份）
  if (existsSync(CLAUDE_JSON_FILE)) {
    const backupPath = `${CLAUDE_JSON_FILE}.bak-${formatDate(new Date())}`;
    if (!existsSync(backupPath)) {
      await copyFile(CLAUDE_JSON_FILE, backupPath);
    }
  }

  await writeFile(
    CLAUDE_JSON_FILE,
    JSON.stringify({ ...existing, hasCompletedOnboarding: true }, null, 2) +
      '\n',
    'utf-8'
  );

  return { status: 'fixed' };
}

/** 切换成功后调用：自动修复 onboarding 状态并打印说明 */
export async function handleOnboardingAfterSwitch(
  baseUrl: string | undefined,
  { fix = true }: { fix?: boolean } = {}
): Promise<void> {
  const result = await ensureOnboardingDone(baseUrl, { fix });

  switch (result.status) {
    case 'fixed':
      console.log(chalk.green(`\n✓ ${t('onboarding.fixed')}`));
      console.log(
        chalk.gray(`  ${t('onboarding.fixedDetail', { date: formatDate(new Date()) })}`)
      );
      break;
    case 'error':
      console.log(chalk.yellow(`\n⚠️  ${result.message}`));
      console.log(chalk.gray(`  ${t('onboarding.errorHint')}`));
      break;
    case 'pending':
      console.log(chalk.gray(`\n${t('onboarding.pending')}`));
      break;
    default:
      break; // done / not-needed 静默
  }
}

export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}
