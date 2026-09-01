import { readFile, writeFile, mkdir } from 'fs/promises';
import { dirname } from 'path';
import { ClaudeSettings } from '../types';

export async function readJSON<T>(filePath: string): Promise<T> {
  const content = await readFile(filePath, 'utf-8');
  return JSON.parse(content);
}

export async function writeJSON(filePath: string, data: any): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

export function mergeSettings(
  existing: ClaudeSettings,
  newEnv: Record<string, string>
): ClaudeSettings {
  return {
    ...existing,
    env: {
      ...existing.env,
      ...newEnv,
    },
  };
}
