import { homedir } from 'os';
import { join } from 'path';
import { t } from './i18n';

export const CCS_DIR = join(homedir(), '.ccs');
export const CONFIG_FILE = join(CCS_DIR, 'config.json');
export const PROJECTS_FILE = join(CCS_DIR, 'projects.json');

export const CLAUDE_DIR = '.claude';
export const SETTINGS_FILE = 'settings.local.json';

export const EDITORS = {
  CURSOR: 'cursor',
  VSCODE: 'code',
} as const;

// 可配置的编辑器预设（用于 ccs config editor 交互选择）
export const EDITOR_PRESETS = [
  { name: 'Cursor', command: 'cursor' },
  { name: 'VS Code', command: 'code' },
  { name: 'Zed', command: 'zed' },
  { name: 'Sublime Text', command: 'subl' },
  { name: 'Vim', command: 'vim' },
  { name: 'Nano', command: 'nano' },
] as const;

// 示例配置的 key 前缀
export const EXAMPLE_PROFILE_PREFIX = '_example';
export const EXAMPLE_PROFILE_KEY = t('constants.exampleProfileKey');

// Claude Code onboarding 相关：首次交互启动的 preflight 会硬编码检查官方端点
// （忽略 ANTHROPIC_BASE_URL），第三方 Provider + 受限网络下 403 后进程直接退出
export const ANTHROPIC_OFFICIAL_URL = 'https://api.anthropic.com';
export const CLAUDE_JSON_FILE = join(homedir(), '.claude.json');

// Shell 环境变量相关常量
export const SHELL_DEFAULT_PROFILE_KEY = 'shell-default';
export const SHELL_ENV_PROFILE_KEY = 'shell-env';
export const ANTHROPIC_ENV_KEYS = ['ANTHROPIC_BASE_URL', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_MODEL'] as const;
export const REQUIRED_CONFIG_KEYS = ['ANTHROPIC_BASE_URL', 'ANTHROPIC_AUTH_TOKEN'] as const;

// 公司内部署配置已移至 configs/build-config.internal.json，由 build-config.ts 按渠道加载

// Shell 补全相关常量
export const COMPLETION_START_MARKER = '# CCS Shell Completion';
export const COMPLETION_END_MARKER = '# End CCS Shell Completion';

// 支持的命令列表
export const MAIN_COMMANDS = ['config', 'status', 'doctor', 'scan', 'help', 'project', 'completion', 'update', 'setup', 'teardown', 'install', 'uninstall'];
export const CONFIG_SUBCOMMANDS = ['sync-env', 'editor', 'lang'];
export const PROJECT_SUBCOMMANDS = ['scan', 'list'];
export const COMPLETION_SUBCOMMANDS = ['install', 'uninstall'];

// 命令选项
export const SETUP_OPTIONS = ['-f', '--force', '--no-backup', '--dry-run'];
export const TEARDOWN_OPTIONS = ['-f', '--force', '--keep-alias'];
export const INSTALL_OPTIONS = ['-f', '--force', '--no-backup', '--dry-run'];
export const UNINSTALL_OPTIONS = ['-f', '--force', '--keep-alias'];

// 命令描述（用于补全显示）
export const COMMAND_DESCRIPTIONS: Record<string, string> = {
  config: t('constants.desc.config'),
  status: t('constants.desc.status'),
  doctor: t('constants.desc.doctor'),
  scan: t('constants.desc.scan'),
  help: t('help.opt.help'),
  project: t('constants.desc.project'),
  completion: t('bin.desc.completion'),
  update: t('bin.desc.update'),
  setup: t('constants.desc.setup'),
  teardown: t('bin.desc.teardown'),
  install: t('bin.desc.installDeprecated'),
  uninstall: t('bin.desc.uninstallDeprecated'),
};

// 子命令描述
export const CONFIG_SUBCOMMAND_DESCRIPTIONS: Record<string, string> = {
  'sync-env': t('constants.desc.syncEnv'),
  editor: t('constants.desc.editor'),
  lang: t('bin.desc.lang'),
};

export const PROJECT_SUBCOMMAND_DESCRIPTIONS: Record<string, string> = {
  scan: t('constants.desc.projectScan'),
  list: t('constants.desc.projectList'),
};

export const COMPLETION_SUBCOMMAND_DESCRIPTIONS: Record<string, string> = {
  install: t('bin.desc.completionInstall'),
  uninstall: t('bin.desc.completionUninstall'),
};

// 选项描述
export const SETUP_OPTION_DESCRIPTIONS: Record<string, string> = {
  '-f': t('bin.opt.force'),
  '--force': t('bin.opt.force'),
  '--no-backup': t('bin.opt.noBackup'),
  '--dry-run': t('bin.opt.dryRun'),
};

export const TEARDOWN_OPTION_DESCRIPTIONS: Record<string, string> = {
  '-f': t('bin.opt.force'),
  '--force': t('bin.opt.force'),
  '--keep-alias': t('bin.opt.keepAlias'),
};

export const INSTALL_OPTION_DESCRIPTIONS: Record<string, string> = {
  '-f': t('bin.opt.force'),
  '--force': t('bin.opt.force'),
  '--no-backup': t('bin.opt.noBackup'),
  '--dry-run': t('bin.opt.dryRun'),
};

export const UNINSTALL_OPTION_DESCRIPTIONS: Record<string, string> = {
  '-f': t('bin.opt.force'),
  '--force': t('bin.opt.force'),
  '--keep-alias': t('bin.opt.keepAlias'),
};
