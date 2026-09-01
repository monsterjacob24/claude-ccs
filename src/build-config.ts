import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import type { BuildConfig } from './types';

// 构建配置
// 优先读取产物目录下的 build-config.json（由 prepare-dist.js 拷入）
// 兜底读取源码 configs/build-config.json，用于 dev（tsc --watch）模式
const prodPath = join(__dirname, 'build-config.json');
const devPath = join(__dirname, '../configs/build-config.json');
const cfgPath = existsSync(prodPath) ? prodPath : devPath;

const data = JSON.parse(readFileSync(cfgPath, 'utf-8'));
export const BUILD_CONFIG = data as BuildConfig;
