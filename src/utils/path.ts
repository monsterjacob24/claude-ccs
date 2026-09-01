import { stat } from 'fs/promises';
import { join, dirname } from 'path';
import { CLAUDE_DIR, SETTINGS_FILE } from '../constants';

export async function findProjectRoot(startDir: string): Promise<string | null> {
  let currentDir = startDir;

  while (true) {
    const claudeDir = join(currentDir, CLAUDE_DIR);
    const gitDir = join(currentDir, '.git');

    try {
      await stat(claudeDir);
      return currentDir;
    } catch {
      // .claude not found, try .git
    }

    try {
      await stat(gitDir);
      return currentDir;
    } catch {
      // .git not found either
    }

    const parentDir = dirname(currentDir);
    if (parentDir === currentDir) {
      return null;
    }
    currentDir = parentDir;
  }
}

export async function isInProject(dir: string = process.cwd()): Promise<boolean> {
  const root = await findProjectRoot(dir);
  return root !== null;
}

export function getClaudeSettingsPath(projectPath: string): string {
  return join(projectPath, CLAUDE_DIR, SETTINGS_FILE);
}

export async function ensureClaudeDir(projectPath: string): Promise<string> {
  const { mkdir } = await import('fs/promises');
  const claudeDir = join(projectPath, CLAUDE_DIR);
  await mkdir(claudeDir, { recursive: true });
  return claudeDir;
}
