import { existsSync, readFileSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import { zh } from './zh';
import { en } from './en';

export type Locale = 'zh' | 'en';
export type LangSetting = 'auto' | 'zh' | 'en';
export type MessageKey = keyof typeof zh;

const messages: Record<Locale, Record<string, string>> = { zh, en };

/**
 * 同步读取用户显式语言配置（~/.ccs/config.json 顶层 lang 字段）。
 * 不经过 constants/config-manager：它们依赖 i18n，会形成循环依赖；
 * 且 t() 在模块加载期（commander 注册描述等）就需要同步可用。
 * 文件不存在/损坏/字段非法一律返回 null，按 auto 处理，不阻塞 CLI。
 */
function readLangSetting(): LangSetting | null {
  try {
    const file = join(homedir(), '.ccs', 'config.json');
    if (!existsSync(file)) return null;
    const parsed = JSON.parse(readFileSync(file, 'utf-8'));
    const lang = parsed?.lang;
    if (lang === 'auto' || lang === 'zh' || lang === 'en') return lang;
    return null;
  } catch {
    return null;
  }
}

/**
 * 检测用户语言：中文环境用中文，其余语言一律英文。
 * 优先级：LC_ALL > LC_MESSAGES > LANG > LANGUAGE（POSIX 惯例），
 * 均未设置时用 ICU locale 兜底（跟随系统），仍无法判定则默认英文。
 */
export function detectLocale(): Locale {
  const candidates = [
    process.env.LC_ALL,
    process.env.LC_MESSAGES,
    process.env.LANG,
    process.env.LANGUAGE,
  ];

  for (const value of candidates) {
    if (!value) continue;
    if (/^zh/i.test(value)) return 'zh';
    // 明确的非中文语言（如 en_US.UTF-8、ja_JP）→ 统一英文
    if (/^[a-z]{2}(_|\.|$)/i.test(value)) return 'en';
  }

  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    return /^zh/i.test(locale) ? 'zh' : 'en';
  } catch {
    return 'en';
  }
}

/** 语言决议：显式配置（非 auto）优先，其余走系统环境检测 */
const explicit = readLangSetting();
const locale: Locale = explicit && explicit !== 'auto' ? explicit : detectLocale();

export function getLocale(): Locale {
  return locale;
}

/**
 * 翻译用户可见文案。key 拼错在编译期报错（MessageKey 约束）；
 * 运行时兜底链：当前语言 → 中文 → key 本身（开发期一眼可见，不静默）。
 * params 替换文案中的 {name} 占位符。
 */
export function t(
  key: MessageKey,
  params?: Record<string, string | number>
): string {
  let text = messages[locale][key] ?? messages.zh[key] ?? String(key);
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}
