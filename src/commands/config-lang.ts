import chalk from 'chalk';
import inquirer from 'inquirer';
import { initConfig, loadConfig, setLang } from '../config/manager';
import { t, getLocale, detectLocale, LangSetting } from '../i18n';
import type { Config } from '../types';

/**
 * `ccs config lang [value]`
 * - 无参：显示当前配置与实际生效语言，交互三选一（auto/zh/en）
 * - 有参：直接设置为 auto / zh / en，非法值报错
 */
export async function configLangCommand(value?: string): Promise<void> {
  await initConfig();
  const config = await loadConfig();
  const current: LangSetting = config.lang ?? 'auto';

  if (value !== undefined) {
    await applyLang(value, current);
    return;
  }

  // 显示当前配置 + 实际生效语言
  console.log(chalk.gray(t('configLang.current', {
    value: current,
    effective: localeDisplayName(effectiveLocale(current)),
  })));

  const { choice } = await inquirer.prompt<{ choice: LangSetting }>([
    {
      type: 'list',
      name: 'choice',
      message: t('configLang.select'),
      choices: LANG_OPTIONS.map((option) => ({
        name: option.value === current
          ? `${option.label} ${chalk.cyan('←')}`
          : option.label,
        value: option.value,
      })),
    },
  ]);

  await applyLang(choice, current);
}

const LANG_OPTIONS: { value: LangSetting; label: string }[] = [
  { value: 'auto', label: t('configLang.optAuto') },
  { value: 'zh', label: t('configLang.optZh') },
  { value: 'en', label: t('configLang.optEn') },
];

function isValidLang(value: string): value is LangSetting {
  return value === 'auto' || value === 'zh' || value === 'en';
}

/** 某个 lang 设置实际生效的语言：非 auto 即自身，auto 走系统检测 */
function effectiveLocale(setting: LangSetting): 'zh' | 'en' {
  return setting === 'auto' ? detectLocale() : setting;
}

/** 生效语言的显示名（跟随当前界面语言） */
function localeDisplayName(locale: 'zh' | 'en'): string {
  return t(locale === 'zh' ? 'configLang.effectiveZh' : 'configLang.effectiveEn');
}

/** 应用语言设置：非法值报错；合法则保存并在生效语言变化时提示重装脚本 */
async function applyLang(value: string, current: LangSetting): Promise<void> {
  if (!isValidLang(value)) {
    console.log(chalk.red(`✗ ${t('configLang.invalid', { value })}`));
    process.exitCode = 1;
    return;
  }

  await setLang(value);

  if (value === current) {
    console.log(chalk.gray(t('configLang.unchanged', { value })));
    return;
  }

  console.log(chalk.green(`✓ ${t('configLang.set', { value })}`));

  // 生效语言变化时，提示 shell 集成/补全脚本（安装时固化语言）需重装
  const before = getLocale();
  const after = effectiveLocale(value);
  if (after !== before) {
    console.log(chalk.gray(`💡 ${t('configLang.reinstallHint')}`));
  }
}
