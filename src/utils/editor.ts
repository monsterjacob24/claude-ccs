import { exec } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import { EDITORS } from '../constants';
import { loadConfig, saveConfig } from '../config/manager';
import { t } from '../i18n';

const execAsync = promisify(exec);

const isWindows = process.platform === 'win32';
// 检查可执行文件所用命令：Unix 用 which，Windows 用 where
const WHICH_CMD = isWindows ? 'where' : 'which';

// 合法编辑器命令字符集（字母/数字/下划线/点/连字符），用于防止 shell 注入
const EDITOR_COMMAND_PATTERN = /^[a-zA-Z0-9_.-]+$/;

/** 校验编辑器命令是否合法（防 shell 注入） */
export function isValidEditorCommand(command: string): boolean {
  return EDITOR_COMMAND_PATTERN.test(command);
}

/** 判断某个编辑器命令是否在 PATH 中可用 */
export async function isEditorAvailable(command: string): Promise<boolean> {
  if (!isValidEditorCommand(command)) {
    return false;
  }
  try {
    await execAsync(`${WHICH_CMD} ${command}`);
    return true;
  } catch {
    return false;
  }
}

/** 自动检测编辑器（cursor → code 顺序） */
export async function detectEditor(): Promise<string | null> {
  for (const editor of [EDITORS.CURSOR, EDITORS.VSCODE]) {
    if (await isEditorAvailable(editor)) {
      return editor;
    }
  }
  return null;
}

/**
 * 解析要使用的编辑器：优先用户在 config 中配置的 editor，
 * 配置了但不可用时警告并回退自动检测；未配置则直接自动检测。
 */
export async function resolveEditor(): Promise<string | null> {
  const config = await loadConfig();
  if (config.editor) {
    if (await isEditorAvailable(config.editor)) {
      return config.editor;
    }
    console.log(chalk.yellow(`⚠️  ${t('editor.configuredMissing', { editor: config.editor })}`));
  }
  return detectEditor();
}

export async function openInEditor(filePath: string): Promise<void> {
  const editor = await resolveEditor();
  if (!editor) {
    throw new Error('No supported editor found. Run `ccs config editor` to set one.');
  }

  await execAsync(`${editor} "${filePath}"`);
}

/**
 * 懒初始化 editor 字段：
 * - 已配置 editor，或已完成过初始化（editorResolved）→ 跳过
 * - 否则自动检测一次：检测到则写入并提示，无论是否检测到都置 editorResolved=true，
 *   避免每次 ccs 调用重复跑 which；检测失败时不写 editor，等用户手动设置。
 * 主动清除（setEditor(null)）只删 editor 字段、保留 editorResolved，故不会重新写回。
 */
export async function ensureEditorConfigured(): Promise<void> {
  const config = await loadConfig();
  if (config.editor || config.editorResolved) {
    return;
  }

  const detected = await detectEditor();
  const next = { ...config, editorResolved: true };
  if (detected) {
    next.editor = detected;
    console.log(
      chalk.gray(
        `💡 ${t('editor.autoSet', { editor: chalk.cyan(detected), cmd: chalk.cyan('ccs config editor') })}`
      )
    );
  }
  await saveConfig(next);
}
