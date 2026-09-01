import chalk from 'chalk';
import inquirer from 'inquirer';
import { initConfig, loadConfig, setEditor } from '../config/manager';
import { isEditorAvailable, isValidEditorCommand } from '../utils/editor';
import { EDITOR_PRESETS } from '../constants';

const CUSTOM_CHOICE = '__custom__';
const CLEAR_CHOICE = '__clear__';

/**
 * `ccs config editor [name]`
 * - 无参：交互选择（预设列表 + 自定义 + 清除）
 * - 有参：直接设置为指定命令
 */
export async function configEditorCommand(name?: string): Promise<void> {
  await initConfig();
  const config = await loadConfig();

  if (name) {
    await applyEditor(name, config.editor);
    return;
  }

  // 显示当前配置
  if (config.editor) {
    console.log(chalk.gray(`当前编辑器: ${chalk.cyan(config.editor)}`));
  } else {
    console.log(chalk.gray('当前未配置编辑器（使用自动检测）'));
  }

  // 预设列表标注可用性
  const choices: { name: string; value: string }[] = [];
  for (const preset of EDITOR_PRESETS) {
    const available = await isEditorAvailable(preset.command);
    const tag = available
      ? chalk.green('✓ 可用')
      : chalk.red('✗ 未检测到');
    choices.push({
      name: `${preset.name} (${preset.command}) ${tag}`,
      value: preset.command,
    });
  }
  choices.push({ name: '✏️  自定义命令（手动输入）', value: CUSTOM_CHOICE });
  choices.push({ name: '🗑  清除配置（恢复自动检测）', value: CLEAR_CHOICE });

  const { choice } = await inquirer.prompt<{ choice: string }>([
    {
      type: 'list',
      name: 'choice',
      message: '选择默认编辑器：',
      choices,
    },
  ]);

  if (choice === CLEAR_CHOICE) {
    await setEditor(null);
    console.log(chalk.green('✓ 已清除编辑器配置，恢复自动检测'));
    return;
  }

  let command = choice;
  if (choice === CUSTOM_CHOICE) {
    const { input } = await inquirer.prompt<{ input: string }>([
      {
        type: 'input',
        name: 'input',
        message: '输入编辑器命令（如 code、cursor、vim）：',
        validate: (v: string) => {
          const trimmed = v.trim();
          if (trimmed.length === 0) return '命令不能为空';
          if (!isValidEditorCommand(trimmed)) {
            return '命令只能包含字母、数字、下划线、点或连字符';
          }
          return true;
        },
      },
    ]);
    command = input.trim();
  }

  await applyEditor(command, config.editor);
}

/** 应用编辑器设置：校验合法性 + 可用性（警告但不阻止）后保存 */
async function applyEditor(command: string, previous?: string): Promise<void> {
  const trimmed = command.trim();
  if (!trimmed) {
    console.log(chalk.yellow('⚠️  编辑器命令不能为空'));
    return;
  }

  if (!isValidEditorCommand(trimmed)) {
    console.log(chalk.red(`✗ 非法的编辑器命令 '${trimmed}'：只能包含字母、数字、下划线、点或连字符`));
    return;
  }

  if (!(await isEditorAvailable(trimmed))) {
    console.log(
      chalk.yellow(`⚠️  命令 '${trimmed}' 未在 PATH 中找到，仍已保存（跨机器 PATH 可能不同）`)
    );
  }

  await setEditor(trimmed);
  if (previous === trimmed) {
    console.log(chalk.gray(`编辑器仍为 ${chalk.cyan(trimmed)}`));
  } else {
    console.log(chalk.green(`✓ 已设置默认编辑器: ${chalk.cyan(trimmed)}`));
  }
}
