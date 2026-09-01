import {
  MAIN_COMMANDS,
  COMMAND_DESCRIPTIONS,
  CONFIG_SUBCOMMAND_DESCRIPTIONS,
  PROJECT_SUBCOMMAND_DESCRIPTIONS,
  COMPLETION_SUBCOMMAND_DESCRIPTIONS,
  SETUP_OPTION_DESCRIPTIONS,
  TEARDOWN_OPTION_DESCRIPTIONS,
  INSTALL_OPTION_DESCRIPTIONS,
  UNINSTALL_OPTION_DESCRIPTIONS,
} from '../constants.js';

/**
 * 生成 zsh 补全脚本
 * 直接在 .zshrc 中使用的格式
 */
export function generateZshCompletion(): string {
  return `
# CCS (Claude Code Configuration Switcher) completion for zsh
_ccs() {
  local -a commands

  # 根据已输入的命令提供相应的补全
  if [[ $CURRENT -eq 2 ]]; then
    # 补全主命令
    commands=(
      ${Object.entries(COMMAND_DESCRIPTIONS)
        .filter(([key]) => MAIN_COMMANDS.includes(key))
        .map(([key, desc]) => `'${key}:${desc}'`)
        .join('\n      ')}
    )
    _describe 'command' commands
  elif [[ $CURRENT -eq 3 ]]; then
    # 补全子命令或选项
    case \${words[2]} in
      config)
        commands=(
          ${Object.entries(CONFIG_SUBCOMMAND_DESCRIPTIONS).map(([key, desc]) => `'${key}:${desc}'`).join('\n          ')}
        )
        _describe 'subcommand' commands
        ;;
      project)
        commands=(
          ${Object.entries(PROJECT_SUBCOMMAND_DESCRIPTIONS).map(([key, desc]) => `'${key}:${desc}'`).join('\n          ')}
        )
        _describe 'subcommand' commands
        ;;
      completion)
        commands=(
          ${Object.entries(COMPLETION_SUBCOMMAND_DESCRIPTIONS).map(([key, desc]) => `'${key}:${desc}'`).join('\n          ')}
        )
        _describe 'subcommand' commands
        ;;
      setup)
        commands=(
          ${Object.entries(SETUP_OPTION_DESCRIPTIONS).map(([key, desc]) => `'${key}:${desc}'`).join('\n          ')}
        )
        _describe 'option' commands
        ;;
      teardown)
        commands=(
          ${Object.entries(TEARDOWN_OPTION_DESCRIPTIONS).map(([key, desc]) => `'${key}:${desc}'`).join('\n          ')}
        )
        _describe 'option' commands
        ;;
      install)
        commands=(
          ${Object.entries(INSTALL_OPTION_DESCRIPTIONS).map(([key, desc]) => `'${key}:${desc}'`).join('\n          ')}
        )
        _describe 'option' commands
        ;;
      uninstall)
        commands=(
          ${Object.entries(UNINSTALL_OPTION_DESCRIPTIONS).map(([key, desc]) => `'${key}:${desc}'`).join('\n          ')}
        )
        _describe 'option' commands
        ;;
    esac
  fi
}

# 确保 zsh 补全系统已初始化（compdef 需要 compinit 先加载）
if ! (( $+functions[compdef] )); then
  autoload -Uz compinit
  compinit -C
fi

compdef _ccs ccs
`;
}
