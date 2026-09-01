import { readdir, readFile } from 'fs/promises';
import { join, basename, dirname } from 'path';
import { existsSync } from 'fs';
import { CLAUDE_DIR } from '../constants';
import type { ProjectInfo } from '../types';

const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  '.nuxt',
  'dist',
  'build',
  'coverage',
  '.turbo',
  '.vscode',
  '.idea',
  '.history',
]);

export async function readProjectMetadata(
  projectPath: string
): Promise<{ description?: string; author?: string }> {
  // 尝试读取 package.json (JS/TS 项目)
  const packageJsonPath = join(projectPath, 'package.json');
  if (existsSync(packageJsonPath)) {
    try {
      const content = await readFile(packageJsonPath, 'utf-8');
      const pkg = JSON.parse(content);
      return {
        description: pkg.description,
        author:
          typeof pkg.author === 'string'
            ? pkg.author
            : pkg.author?.name || pkg.author?.email,
      };
    } catch {
      // 忽略解析错误
    }
  }

  // 尝试读取 pyproject.toml (Python 项目)
  const pyprojectPath = join(projectPath, 'pyproject.toml');
  if (existsSync(pyprojectPath)) {
    try {
      const content = await readFile(pyprojectPath, 'utf-8');
      // 简单的 TOML 解析（只提取 description 和 author）
      const descMatch = content.match(/description\s*=\s*["'](.+?)["']/);

      // 尝试匹配多种 authors 格式
      let author: string | undefined;

      // 格式1: authors = ["Name <email>"] 或 authors = ["Name"]
      const authorsArrayMatch = content.match(/authors\s*=\s*\[\s*["']([^"'\]]+)["']/);
      if (authorsArrayMatch) {
        author = authorsArrayMatch[1];
      } else {
        // 格式2: authors = [{name = "Name", email = "email"}]
        const authorsObjectMatch = content.match(/authors\s*=\s*\[\s*\{\s*name\s*=\s*["']([^"']+)["']/);
        if (authorsObjectMatch) {
          author = authorsObjectMatch[1];
        }
      }

      return {
        description: descMatch?.[1],
        author,
      };
    } catch {
      // 忽略解析错误
    }
  }

  return {};
}

export async function scanProjects(
  dir: string,
  maxDepth: number = 5
): Promise<ProjectInfo[]> {
  const projects: ProjectInfo[] = [];
  const nameCount = new Map<string, number>();

  async function scan(currentDir: string, depth: number): Promise<void> {
    if (depth > maxDepth) return;

    try {
      const entries = await readdir(currentDir, { withFileTypes: true });

      // 检查当前目录是否包含 .claude/
      const hasClaudeDir = entries.some(
        (entry) => entry.isDirectory() && entry.name === CLAUDE_DIR
      );

      if (hasClaudeDir) {
        const projectName = basename(currentDir);
        const count = nameCount.get(projectName) || 0;
        nameCount.set(projectName, count + 1);

        const metadata = await readProjectMetadata(currentDir);

        projects.push({
          name: projectName,
          path: currentDir,
          description: metadata.description,
          author: metadata.author,
        });
      }

      // 继续扫描子目录
      for (const entry of entries) {
        if (!entry.isDirectory() || EXCLUDED_DIRS.has(entry.name)) {
          continue;
        }

        const subDir = join(currentDir, entry.name);
        await scan(subDir, depth + 1);
      }
    } catch {
      // 忽略权限错误等
    }
  }

  await scan(dir, 0);

  // 处理名称冲突
  return projects.map((project) => {
    const count = nameCount.get(project.name);
    if (count && count > 1) {
      const parentName = basename(dirname(project.path));
      return {
        ...project,
        name: `${parentName}/${project.name}`,
      };
    }
    return project;
  });
}
