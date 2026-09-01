import * as fs from 'fs';
import * as path from 'path';

/**
 * 检查是否为项目目录
 */
export function isProjectDirectory(dir: string = process.cwd()): boolean {
  return hasPackageJson(dir) || hasGitConfig(dir);
}

/**
 * 检查是否存在 package.json
 */
export function hasPackageJson(dir: string): boolean {
  const packageJsonPath = path.join(dir, 'package.json');
  return fs.existsSync(packageJsonPath);
}

/**
 * 检查是否存在 .git/config
 */
export function hasGitConfig(dir: string): boolean {
  const gitConfigPath = path.join(dir, '.git', 'config');
  return fs.existsSync(gitConfigPath);
}

/**
 * 获取项目类型
 */
export function getProjectType(dir: string = process.cwd()): string[] {
  const types: string[] = [];

  if (hasPackageJson(dir)) {
    types.push('Node.js');
  }

  if (hasGitConfig(dir)) {
    types.push('Git');
  }

  return types;
}
