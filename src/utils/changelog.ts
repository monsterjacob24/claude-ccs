import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import chalk from 'chalk';
import { compareVersions } from './update-check';
import { t } from '../i18n';

/** 包内 README 路径（与 version.ts 读 package.json 同一相对定位：包根目录） */
function getReadmePath(): string {
  return join(__dirname, '../README.md');
}

/** 读取包内 README 全文，文件不存在返回 null */
function readReadme(): string | null {
  const path = getReadmePath();
  if (!existsSync(path)) return null;
  try {
    return readFileSync(path, 'utf-8');
  } catch {
    return null;
  }
}

/** 转义正则元字符，版本号本身不含特殊字符，防御性处理 */
function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 从 README 的 Changelog 章节抽取指定版本段：
 * 匹配 `### <version>` 标题行之后、到下一个 `## ` / `### ` 标题或文件尾的内容。
 * 不含标题行本身。找不到返回 null。
 */
export function extractChangelogSection(version: string, content: string): string | null {
  // m 标志让 ^ 匹配每行行首；lookahead 用下一个标题行终止。
  // 注意：不能用 $（m 标志下 $ 匹配每行行尾，会让非贪婪匹配在首个行尾就停下），
  // 最后一段（后面无标题）靠非贪婪 + lookahead 不满足时自然吃满到字符串末尾。
  const pattern = new RegExp(
    `^### ${escapeRegExp(version)}\\b[^\\n]*\\n([\\s\\S]*?)(?=\\n#{2,3} |(?![\\s\\S]))`,
    'm'
  );
  const match = content.match(pattern);
  if (!match) return null;
  return match[1].trim();
}

/**
 * 从 README 抽取所有形如 `### x.y.z` 的版本号，按出现顺序（README 中即新→旧）返回。
 */
function listChangelogVersions(content: string): string[] {
  const versions: string[] = [];
  const re = /^### (\d+\.\d+\.\d+)\b/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    versions.push(m[1]);
  }
  return versions;
}

export interface ChangelogEntry {
  version: string;
  body: string;
}

/**
 * 抽取从 fromVersion（不含）到 currentVersion（含）之间的所有版本段，
 * 按 README 出现顺序（新→旧）返回。
 * - fromVersion 为 null 时，只返回 currentVersion 这一段。
 * - 某个版本在 README 缺失则跳过，不影响其余版本。
 * - 文件不存在或全部缺失返回 null。
 * 最多收集 50 段，兜底防止异常。
 */
export function collectChangelogBetween(
  fromVersion: string | null,
  currentVersion: string
): ChangelogEntry[] | null {
  const content = readReadme();
  if (!content) return null;

  const versions = listChangelogVersions(content);
  if (versions.length === 0) return null;

  const picked: ChangelogEntry[] = [];
  for (const v of versions) {
    if (picked.length >= 50) break;
    // 只取 ≤ currentVersion 且（fromVersion 为 null 或 > fromVersion）的版本
    if (compareVersions(v, currentVersion) > 0) continue;
    if (fromVersion && compareVersions(v, fromVersion) <= 0) continue;
    const body = extractChangelogSection(v, content);
    if (body) picked.push({ version: v, body });
  }

  return picked.length > 0 ? picked : null;
}

/**
 * 打印 changelog：青色标题 + 每个版本一段（版本小标题 + 原样 markdown 列表体）。
 */
export function printChangelog(
  previousVersion: string,
  currentVersion: string,
  entries: ChangelogEntry[]
): void {
  console.log();
  console.log(
    chalk.cyan.bold(`📦 ${t('changelog.updatedTitle', { from: previousVersion, to: currentVersion })}`)
  );
  console.log();

  for (const entry of entries) {
    console.log(chalk.bold(`v${entry.version}`));
    console.log(entry.body);
    console.log();
  }
}
