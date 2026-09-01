import chalk from 'chalk';
import inquirer from 'inquirer';
import { initConfig, loadConfig, setEditor } from '../config/manager';
import { isEditorAvailable, isValidEditorCommand } from '../utils/editor';
import { EDITOR_PRESETS } from '../constants';
import { t } from '../i18n';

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
    console.log(chalk.gray(t('configEditor.current', { editor: chalk.cyan(config.editor) })));
  } else {
    console.log(chalk.gray(t('configEditor.notSet')));
  }

  // 预设列表标注可用性
  const choices: { name: string; value: string }[] = [];
  for (const preset of EDITOR_PRESETS) {
    const available = await isEditorAvailable(preset.command);
    const tag = available
      ? chalk.green(t('configEditor.available'))
      : chalk.red(t('configEditor.notDetected'));
    choices.push({
      name: `${preset.name} (${preset.command}) ${tag}`,
      value: preset.command,
    });
  }
  choices.push({ name: t('configEditor.custom'), value: CUSTOM_CHOICE });
  choices.push({ name: t('configEditor.clear'), value: CLEAR_CHOICE });

  const { choice } = await inquirer.prompt<{ choice: string }>([
    {
      type: 'list',
      name: 'choice',
      message: t('configEditor.select'),
      choices,
    },
  ]);

  if (choice === CLEAR_CHOICE) {
    await setEditor(null);
    console.log(chalk.green(`✓ ${t('configEditor.cleared')}`));
    return;
  }

  let command = choice;
  if (choice === CUSTOM_CHOICE) {
    const { input } = await inquirer.prompt<{ input: string }>([
      {
        type: 'input',
        name: 'input',
        message: t('configEditor.inputCommand'),
        validate: (v: string) => {
          const trimmed = v.trim();
          if (trimmed.length === 0) return t('configEditor.emptyError');
          if (!isValidEditorCommand(trimmed)) {
            return t('configEditor.invalidError');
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
    console.log(chalk.yellow(`⚠️  ${t('configEditor.emptyWarn')}`));
    return;
  }

  if (!isValidEditorCommand(trimmed)) {
    console.log(chalk.red(`✗ ${t('configEditor.invalid', { cmd: trimmed })}`));
    return;
  }

  if (!(await isEditorAvailable(trimmed))) {
    console.log(chalk.yellow(`⚠️  ${t('configEditor.notInPath', { cmd: trimmed })}`));
  }

  await setEditor(trimmed);
  if (previous === trimmed) {
    console.log(chalk.gray(t('configEditor.unchanged', { editor: chalk.cyan(trimmed) })));
  } else {
    console.log(chalk.green(`✓ ${t('configEditor.set', { editor: chalk.cyan(trimmed) })}`));
  }
}
