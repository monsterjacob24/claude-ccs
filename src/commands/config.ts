import chalk from 'chalk';
import { existsSync } from 'fs';
import { CONFIG_FILE, CCS_DIR } from '../constants';
import { initConfig, saveConfig } from '../config/manager';
import { openInEditor, resolveEditor } from '../utils/editor';
import { readShellEnv } from '../utils/shell-env';
import { BUILD_CONFIG } from '../build-config';
import type { Profile } from '../types';

// 默认配置由渠道构建配置驱动：内网给示例 profile，外网不预设任何 provider
function buildDefaultConfig() {
  const profiles: Record<string, Profile> = {};
  const example = BUILD_CONFIG.fallbackExampleProfile;
  if (example) {
    const { key, ...rest } = example;
    profiles[key] = { ...rest } as Profile;
  }
  return { profiles };
}

export async function configCommand(): Promise<void> {
  // 确保配置目录存在
  await initConfig();

  // 检查是否需要创建默认配置
  const { loadConfig } = await import('../config/manager');
  const config = await loadConfig();

  if (Object.keys(config.profiles).length === 0) {
    await saveConfig(buildDefaultConfig());
    console.log(chalk.green('✓ 已创建默认配置文件'));
  }

  // 检测 shell 环境变量差异（仅在配置文件已存在时）
  if (existsSync(CONFIG_FILE)) {
    const shellEnv = readShellEnv();
    if (shellEnv && shellEnv.ANTHROPIC_BASE_URL) {
      // 检查是否有匹配的 profile
      const hasMatch = Object.values(config.profiles).some(
        (profile: Profile) => profile.ANTHROPIC_BASE_URL === shellEnv.ANTHROPIC_BASE_URL
      );

      if (!hasMatch) {
        console.log(chalk.yellow('\n⚠️  检测到 shell 环境变量与现有配置不一致'));
        console.log(chalk.gray(`   Shell: ${shellEnv.ANTHROPIC_BASE_URL}`));
        console.log(chalk.gray(`   提示: 运行 ${chalk.cyan('ccs config sync-env')} 同步配置\n`));
      }
    }
  }

  // 解析编辑器（优先用户配置，回退自动检测）
  const editor = await resolveEditor();

  if (editor) {
    // 打开配置文件
    await openInEditor(CONFIG_FILE);
    console.log(chalk.green(`✓ 使用 ${editor} 打开配置文件`));
  } else {
    // 无可用编辑器，显示路径
    console.log(chalk.yellow('⚠️  未检测到可用编辑器'));
    console.log(chalk.cyan(`\n请手动打开配置文件: ${CONFIG_FILE}`));
    console.log(chalk.gray(`提示: 运行 ${chalk.cyan('ccs config editor')} 设置默认编辑器`));
  }

  // 显示提示信息
  console.log(chalk.gray(`\n配置文件路径: ${CONFIG_FILE}`));
  console.log(chalk.gray('\n提示:'));
  console.log(chalk.gray('- 在 profiles 中添加你的 Provider 配置'));
  console.log(chalk.gray('- 保存后即可使用 ccs 命令切换'));
}
