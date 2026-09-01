import { homedir } from 'os';
import { join } from 'path';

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
export const EXAMPLE_PROFILE_KEY = '_example（示例配置，请修改后使用）';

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
export const MAIN_COMMANDS = ['config', 'status', 'scan', 'help', 'project', 'completion', 'update', 'setup', 'teardown', 'install', 'uninstall'];
export const CONFIG_SUBCOMMANDS = ['sync-env', 'editor'];
export const PROJECT_SUBCOMMANDS = ['scan', 'list'];
export const COMPLETION_SUBCOMMANDS = ['install', 'uninstall'];

// 命令选项
export const SETUP_OPTIONS = ['-f', '--force', '--no-backup', '--dry-run'];
export const TEARDOWN_OPTIONS = ['-f', '--force', '--keep-alias'];
export const INSTALL_OPTIONS = ['-f', '--force', '--no-backup', '--dry-run'];
export const UNINSTALL_OPTIONS = ['-f', '--force', '--keep-alias'];

// 命令描述（用于补全显示）
export const COMMAND_DESCRIPTIONS: Record<string, string> = {
  config: '管理 Provider 配置',
  status: '查看当前配置状态',
  scan: '扫描并切换项目配置',
  help: '显示帮助信息',
  project: '项目管理命令',
  completion: 'Shell 补全管理',
  update: '更新 CCS 到最新版本',
  setup: '设置 Shell 集成',
  teardown: '移除 Shell 集成',
  install: '[已废弃] 使用 setup 代替',
  uninstall: '[已废弃] 使用 teardown 代替',
};

// 子命令描述
export const CONFIG_SUBCOMMAND_DESCRIPTIONS: Record<string, string> = {
  'sync-env': '同步 shell 环境变量到配置',
  editor: '设置默认编辑器',
};

export const PROJECT_SUBCOMMAND_DESCRIPTIONS: Record<string, string> = {
  scan: '扫描项目并自动切换配置',
  list: '列出已管理的项目',
};

export const COMPLETION_SUBCOMMAND_DESCRIPTIONS: Record<string, string> = {
  install: '安装 Shell 补全',
  uninstall: '卸载 Shell 补全',
};

// 选项描述
export const SETUP_OPTION_DESCRIPTIONS: Record<string, string> = {
  '-f': '跳过所有确认提示',
  '--force': '跳过所有确认提示',
  '--no-backup': '跳过备份步骤',
  '--dry-run': '预览模式，不实际修改文件',
};

export const TEARDOWN_OPTION_DESCRIPTIONS: Record<string, string> = {
  '-f': '跳过所有确认提示',
  '--force': '跳过所有确认提示',
  '--keep-alias': '保持原有 alias 被注释，不恢复',
};

export const INSTALL_OPTION_DESCRIPTIONS: Record<string, string> = {
  '-f': '跳过所有确认提示',
  '--force': '跳过所有确认提示',
  '--no-backup': '跳过备份步骤',
  '--dry-run': '预览模式，不实际修改文件',
};

export const UNINSTALL_OPTION_DESCRIPTIONS: Record<string, string> = {
  '-f': '跳过所有确认提示',
  '--force': '跳过所有确认提示',
  '--keep-alias': '保持原有 alias 被注释，不恢复',
};
