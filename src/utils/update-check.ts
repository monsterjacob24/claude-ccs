import { existsSync } from 'fs';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { homedir } from 'os';
import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import { getVersion } from './version';
import { BUILD_CONFIG } from '../build-config';
import { writeJSON } from './file';
import { t } from '../i18n';

const execAsync = promisify(exec);

const UPDATE_CHECK_FILE = join(homedir(), '.ccs', 'update-check.json');
const HIDDEN_CHECK_COMMAND = '_check-update';
const DEFAULT_INTERVAL_HOURS = 6;

export interface UpdateCheckState {
  lastCheckAt: string | null; // ISO 时间戳，null 表示从未检查
  intervalHours: number;
  latestVersion: string | null; // 上次查到的远程版本
  hasUpdate: boolean; // 远程版本是否高于当前版本
  lastSeenVersion: string | null; // 上次启动时见到的已安装版本，null 表示首次启动
}

function getDefaultState(): UpdateCheckState {
  return {
    lastCheckAt: null,
    intervalHours: DEFAULT_INTERVAL_HOURS,
    latestVersion: null,
    hasUpdate: false,
    lastSeenVersion: null,
  };
}

/**
 * 读取本地版本检查状态，文件不存在或损坏时返回默认状态
 */
export async function loadUpdateCheckState(): Promise<UpdateCheckState> {
  if (!existsSync(UPDATE_CHECK_FILE)) {
    return getDefaultState();
  }

  try {
    const content = await readFile(UPDATE_CHECK_FILE, 'utf-8');
    const parsed = JSON.parse(content);
    return { ...getDefaultState(), ...parsed };
  } catch {
    return getDefaultState();
  }
}

/**
 * 写入版本检查状态
 */
export async function saveUpdateCheckState(state: UpdateCheckState): Promise<void> {
  await writeJSON(UPDATE_CHECK_FILE, state);
}

/**
 * 获取当前配置的检查间隔（小时）
 */
export async function getUpdateIntervalHours(): Promise<number> {
  const state = await loadUpdateCheckState();
  return state.intervalHours;
}

/**
 * 设置检查间隔（小时），持久化到本地状态文件
 */
export async function setUpdateIntervalHours(hours: number): Promise<void> {
  const state = await loadUpdateCheckState();
  state.intervalHours = hours;
  await saveUpdateCheckState(state);
}

/**
 * 比较版本号
 * @returns 1: v1 > v2, 0: v1 === v2, -1: v1 < v2
 */
export function compareVersions(v1: string, v2: string): number {
  const parts1 = v1.split('.').map(Number);
  const parts2 = v2.split('.').map(Number);

  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const num1 = parts1[i] || 0;
    const num2 = parts2[i] || 0;

    if (num1 > num2) return 1;
    if (num1 < num2) return -1;
  }

  return 0;
}

/**
 * 获取最新版本号（从远程 registry 查询）
 * registry 非空时强制指定，避免被本地镜像劫持拿到旧版本
 */
export async function getLatestVersion(): Promise<string | null> {
  try {
    const cmd = BUILD_CONFIG.registry
      ? `${BUILD_CONFIG.packageManager} view ${BUILD_CONFIG.packageName} version --registry ${BUILD_CONFIG.registry}`
      : `${BUILD_CONFIG.packageManager} view ${BUILD_CONFIG.packageName} version`;
    const { stdout } = await execAsync(cmd, { timeout: 10000 });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

/**
 * 执行一次版本检查并更新本地状态
 * 网络失败时仅更新 lastCheckAt（靠间隔节流，避免反复触发），不改 hasUpdate/latestVersion
 */
export async function performUpdateCheck(): Promise<void> {
  const state = await loadUpdateCheckState();
  const currentVersion = getVersion();
  const latestVersion = await getLatestVersion();

  state.lastCheckAt = new Date().toISOString();

  if (latestVersion) {
    state.latestVersion = latestVersion;
    state.hasUpdate = compareVersions(currentVersion, latestVersion) < 0;
  }

  await saveUpdateCheckState(state);
}

/**
 * 判断是否到达下次检查时间
 */
function isCheckDue(state: UpdateCheckState): boolean {
  if (!state.lastCheckAt) return true;

  const last = Date.parse(state.lastCheckAt);
  if (Number.isNaN(last)) return true;

  const elapsed = Date.now() - last;
  return elapsed >= state.intervalHours * 3600 * 1000;
}

/**
 * 后台派生一个分离的子进程执行版本检查（fire-and-forget，不阻塞主流程）
 */
function spawnBackgroundCheck(): void {
  const binScript = process.argv[1];
  if (!binScript) return;

  try {
    const child = spawn(
      process.execPath,
      [binScript, HIDDEN_CHECK_COMMAND],
      {
        detached: true,
        stdio: 'ignore',
      }
    );
    child.unref();
  } catch {
    // 静默失败：后台检查是增强功能，不影响主流程
  }
}

/**
 * 主流程入口：读缓存提示 + 到期则后台 spawn 检查
 * 在所有正常 ccs 命令启动时调用，本身极快（本地读文件 + 打印 + fire-and-forget spawn）
 */
export async function maybeNotifyAndScheduleCheck(): Promise<void> {
  // 防递归：隐藏子命令自身不触发提示与后台检查
  if (process.argv[2] === HIDDEN_CHECK_COMMAND) return;
  // 不干扰 help 输出
  if (process.argv.includes('-h') || process.argv.includes('--help')) return;

  let state: UpdateCheckState;
  try {
    state = await loadUpdateCheckState();
  } catch {
    return; // 状态读取失败不影响主流程
  }

  // 读缓存提示：有新版本则低调提示一行（灰色）
  if (state.hasUpdate && state.latestVersion) {
    const currentVersion = getVersion();
    if (compareVersions(currentVersion, state.latestVersion) < 0) {
      console.log(
        chalk.gray(
          `\n💡 ${t('updateCheck.newVersion', { latest: state.latestVersion, current: currentVersion })}\n`
        )
      );
    } else {
      // 缓存过期（本地已是更高版本，如本地构建未发布），清除标记避免误导
      state.hasUpdate = false;
      await saveUpdateCheckState(state);
    }
  }

  // 到期则后台 spawn 检查（不阻塞）
  if (isCheckDue(state)) {
    spawnBackgroundCheck();
  }
}

/**
 * 启动时检测 CCS 是否被升级，若是则展示跨越版本的 changelog。
 * 通过对比「上次启动记录的已安装版本」与「当前 getVersion()」判断。
 * - 首次启动（lastSeenVersion 为 null）：不展示，仅记录，避免首装刷屏
 * - 版本未变：跳过
 * - 降级（本地版本变低）：不展示，仅更新记录
 * - 升级：从包内 README 解析 changelog 并打印，然后更新记录
 * 覆盖所有更新途径（主动 ccs update / 后台检测 / 手动 install -g），因为都体现为下次启动时版本号变化。
 */
export async function maybeShowChangelog(): Promise<void> {
  // 防递归：隐藏子命令自身不触发；不干扰 help 输出
  if (process.argv[2] === HIDDEN_CHECK_COMMAND) return;
  if (process.argv.includes('-h') || process.argv.includes('--help')) return;

  let state: UpdateCheckState;
  try {
    state = await loadUpdateCheckState();
  } catch {
    return;
  }

  const currentVersion = getVersion();

  // 首次启动：记录版本，不展示
  if (!state.lastSeenVersion) {
    state.lastSeenVersion = currentVersion;
    await saveUpdateCheckState(state);
    return;
  }

  // 版本未变
  if (state.lastSeenVersion === currentVersion) return;

  const previousVersion = state.lastSeenVersion;

  // 降级：不展示 changelog，仅更新记录
  if (compareVersions(previousVersion, currentVersion) > 0) {
    state.lastSeenVersion = currentVersion;
    await saveUpdateCheckState(state);
    return;
  }

  // 升级：先更新记录（无论能否解析到 changelog 都标记为已见），再尝试展示
  state.lastSeenVersion = currentVersion;
  await saveUpdateCheckState(state);

  try {
    const { collectChangelogBetween, printChangelog } = await import('./changelog');
    const entries = collectChangelogBetween(previousVersion, currentVersion);
    if (entries) {
      printChangelog(previousVersion, currentVersion, entries);
    }
  } catch {
    // 静默失败：changelog 是增强功能，不影响主流程
  }
}
