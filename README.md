# CCS - Claude Config Switcher

[English](#english) | **简体中文**

快速切换 [Claude Code](https://claude.com/claude-code) 项目的 AI Provider 配置，告别手动编辑配置文件。

遇到问题或有建议？欢迎提 [Issue](https://github.com/monsterjacob24/claude-ccs/issues) 反馈。

## 安装

```bash
npm install -g claude-ccs
```

> **要求**：Claude Code >= v2.0.1（用 `claude --version` 检查）

## 快速开始

首次运行自动初始化：

- 创建默认配置
- 从 shell 环境变量导入配置
- 安装 Tab 补全

编辑配置添加你的 Provider：

```bash
ccs config
```

配置示例：

```json
{
  "profiles": {
    "anthropic": {
      "ANTHROPIC_BASE_URL": "https://api.anthropic.com",
      "ANTHROPIC_AUTH_TOKEN": "sk-ant-xxx"
    },
    "custom-gateway": {
      "ANTHROPIC_BASE_URL": "https://your-gateway.example.com/v1",
      "ANTHROPIC_AUTH_TOKEN": "your-token-here",
      "ANTHROPIC_MODEL": "claude-sonnet-4-6"
    }
  }
}
```

除三个基础键外，profile 中声明的其他键（如 `ANTHROPIC_SMALL_FAST_MODEL`、`API_TIMEOUT_MS`）会在切换时一并写入项目 env；切换走时会自动清理。值为空字符串表示清除该键。未被任何 profile 声明的 env 键（用户手动添加的）不受影响。

在项目目录切换 Provider：

```bash
ccs
```

## 常用命令

| 命令 | 说明 |
|------|------|
| `ccs` | 切换 Provider |
| `ccs config` | 编辑配置 |
| `ccs config editor` | 设置打开配置使用的编辑器 |
| `ccs config lang` | 查看/设置界面语言（auto/zh/en） |
| `ccs config sync-env` | 从 shell 环境变量同步 |
| `ccs status` | 查看当前配置 |
| `ccs status --shell` | 查看 Shell 集成状态 |
| `ccs doctor` | 诊断配置问题 |
| `ccs setup` | 设置 Shell 集成（自动在 `claude` 命令前运行 ccs） |
| `ccs teardown` | 移除 Shell 集成 |
| `ccs -v, --version` | 查看版本号 |
| `ccs project list` | 列出已注册项目 |
| `ccs completion install` | 安装 Shell 补全 |

> **注意**：`ccs install` 和 `ccs uninstall` 已废弃，请使用 `ccs setup` 和 `ccs teardown` 代替。旧命令在 v1.0.0 版本将被移除。

## 配置文件

位于 `~/.ccs/` 目录：

- **`config.json`** — Provider 配置
- **`projects.json`** — 已注册项目（自动管理）

### 默认编辑器

`ccs config` 打开配置文件时使用的编辑器，由 `config.json` 顶层的 `editor` 字段控制：

```bash
# 交互式选择（预设列表 + 自定义命令）
ccs config editor

# 直接指定
ccs config editor code      # VS Code
ccs config editor zed       # Zed
```

预设支持 Cursor / VS Code / Zed / Sublime / Vim / Nano，也可填任意命令。未配置时首次运行会自动检测并写入；选择「清除配置」可恢复自动检测语义。

### Shell 环境变量

CCS 支持从 `~/.zshrc` 或 `~/.bashrc` 自动导入：

```bash
export ANTHROPIC_BASE_URL="https://api.anthropic.com"
export ANTHROPIC_AUTH_TOKEN="sk-ant-xxx"
export ANTHROPIC_MODEL="claude-sonnet-4-6"
```

## 工作原理

CCS 修改项目的 `.claude/settings.local.json`，优先级高于 shell 环境变量。切换后需重启 `Claude Code` 或 VS Code / Cursor 中的 `Claude Code 插件` 后生效。

## Shell 集成（推荐）

通过 Shell 集成，可以在启动 Claude Code 前自动运行 `ccs` 选择 Provider，无需手动切换。

### 设置 Shell 集成

```bash
ccs setup
```

设置后，在项目目录中输入 `claude` 命令时会自动提示选择 Provider：

```bash
cd /path/to/your/project
claude
# 🔧 检测到项目，选择 Provider 配置...
# ? 选择 Provider 配置: (Use arrow keys)
# ❯ anthropic
#   custom-gateway
```

### 工作原理

Shell 集成会在你的 shell 配置文件（`~/.zshrc` 或 `~/.bashrc`）中添加一个 `claude` 函数：

- 在项目目录中：自动运行 `ccs` 选择 Provider，然后启动 Claude Code
- 在非项目目录中：直接启动 Claude Code

### 移除 Shell 集成

```bash
ccs teardown
```

### 查看集成状态

```bash
ccs status --shell
```

## 更新日志（Changelog）

### 0.18.0
- **新增 `ccs doctor` 诊断命令**
  - 一键检查 8 项：settings.local.json 合法性、Profile 匹配、onboarding 状态、Shell 环境变量冲突、用户级 settings.json、git 忽略状态、Claude Code 版本、Profile 完整性
  - 每项给出 ✅/⚠️/❌ 与修复建议；存在故障时以非零码退出，可用于脚本
- **修复第三方 Provider 首次交互启动闪退**
  - 根因：Claude Code 首次交互启动硬编码检查 api.anthropic.com（无视自定义端点），受限网络下 403 后进程直接退出
  - 切换到第三方 Provider 后自动在 `~/.claude.json` 顶层写入 `hasCompletedOnboarding: true`（写入前自动备份），官方端点不受影响；`--no-onboarding-fix` 可跳过
- **新增 token 泄露防护**
  - 切换后检测项目 `.claude/settings.local.json` 的 git 状态：已被 git 跟踪时红色警告并给出 `git rm --cached` 修复指引；未被 .gitignore 忽略时询问并一键追加（写入前备份）
- **界面支持中英双语**
  - 按系统语言自动切换：中文环境显示中文，其他语言统一英文；写入用户机器的 shell 集成与补全脚本同样按语言生成
  - 新增 `ccs config lang [auto|zh|en]` 固定界面语言，显式配置优先于系统检测
- **修正提示中已废弃的命令名**
  - help / status / setup 提示中残留的 `ccs install` / `ccs uninstall` 统一为 `ccs setup` / `ccs teardown`；Shell 集成模板版本升至 0.9.3，重新运行 `ccs setup` 生效

### 0.17.1
- **修复新版本提示误报**
  - 修复本地版本高于 registry 版本时（如本地构建未发布），仍提示"新版本可用"的问题：提示前重新比较当前版本，缓存过期时自动清除标记

### 0.17.0
- **Profile 支持透传额外环境变量**
  - profile 中除 `ANTHROPIC_BASE_URL` / `ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_MODEL` 外的其他键（如 `ANTHROPIC_SMALL_FAST_MODEL`、`API_TIMEOUT_MS`）切换时一并写入项目 env
  - ccs 接管的 env 键为三个基础键与所有 profile 声明键的并集，切换时自动清理上一个 profile 的残留键；未被任何 profile 声明的手动键保持不变
  - profile 中值为空字符串的键视为清除该键

### 0.16.0
- **切换配置时保护已有 `settings.local.json`**
  - `ccs` 切换前若该文件存在但不是合法 JSON（或不可读），直接报错退出并提示手动修复，不再静默当作空配置覆写，避免其中的 permissions 等配置意外丢失
- **env 改为合并语义**
  - 切换 Provider 时仅接管 `ANTHROPIC_BASE_URL` / `ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_MODEL` 三个键（新配置未提供 model 时旧值一并移除）
  - 文件中手动添加的其他环境变量（如 `API_TIMEOUT_MS`）在切换后保留，不再被整体覆盖
- **Shell 集成支持非交互环境**
  - `claude` wrapper 增加 TTY 检测：`claude -p`、脚本调用等无终端场景跳过 Provider 选择直接启动 Claude Code，不再因交互失败而阻断
  - 模板版本升级至 0.9.1，需重新运行 `ccs setup` 生效

### 0.15.0
- **新增默认编辑器配置**
  - 新增 `ccs config editor [name]` 子命令，用于设置 `ccs config` 打开配置文件时使用的编辑器
  - 支持预设列表（Cursor / VS Code / Zed / Sublime / Vim / Nano）+ 任意自定义命令，交互式选择时自动标注各编辑器是否可用
  - 首次运行若未配置编辑器，自动检测并写入，无需手动设置；可清除配置恢复自动检测
  - 配置持久化到 `config.json` 的 `editor` 字段
- **更新后展示 Changelog**
  - CCS 升级后（无论主动 `ccs update` 还是手动安装），下次启动自动展示所跨越版本的更新日志
  - 内容从包内 README 解析，跨多个版本时按新→旧顺序拼接
- **修复 zsh 补全初始化错误**（v0.15.1）
  - 修复 `ccs completion install` 生成的 `.zshrc` 补全块直接调用 `compdef`，未初始化 `compinit` 导致 `.zshrc: command not found: compdef` 报错的问题
  - 生成的脚本现在会先检查并加载 zsh 补全系统，再注册 `ccs` 补全

### 0.14.0
- **新增静默版本更新检查**
  - 每次调用 `ccs` 时自动在后台检查最新版本，有新版本则低调提示一行，不影响正常使用
  - 默认每 6 小时检查一次，通过 `ccs update --interval <小时>` 自定义间隔
  - 采用后台非阻塞方式，不拖慢命令执行

## License

MIT

---

<a id="english"></a>

# CCS - Claude Config Switcher (English)

Quickly switch the AI Provider configuration for [Claude Code](https://claude.com/claude-code) projects — no more manual config editing.

Found a problem or have a suggestion? Please open an [issue](https://github.com/monsterjacob24/claude-ccs/issues).

## Install

```bash
npm install -g claude-ccs
```

> **Requires**: Claude Code >= v2.0.1 (check with `claude --version`)

## Quick Start

Run `ccs` for the first time and it auto-initializes:

- Creates the default config
- Imports settings from your shell environment variables
- Installs Tab completion

Edit the config to add your providers:

```bash
ccs config
```

Config example:

```json
{
  "profiles": {
    "anthropic": {
      "ANTHROPIC_BASE_URL": "https://api.anthropic.com",
      "ANTHROPIC_AUTH_TOKEN": "sk-ant-xxx"
    },
    "custom-gateway": {
      "ANTHROPIC_BASE_URL": "https://your-gateway.example.com/v1",
      "ANTHROPIC_AUTH_TOKEN": "your-token-here",
      "ANTHROPIC_MODEL": "claude-sonnet-4-6"
    }
  }
}
```

Beyond the three base keys, any other keys declared in a profile (e.g. `ANTHROPIC_SMALL_FAST_MODEL`, `API_TIMEOUT_MS`) are written to the project env on switch and cleaned up when switching away. An empty string value removes that key. Env keys not declared by any profile (added manually) are left untouched.

Switch provider in a project directory:

```bash
ccs
```

## Commands

| Command | Description |
|---------|-------------|
| `ccs` | Switch provider |
| `ccs config` | Edit config |
| `ccs config editor` | Set the editor used to open the config |
| `ccs config lang` | Show or set the interface language (auto/zh/en) |
| `ccs config sync-env` | Sync from shell environment variables |
| `ccs status` | Show current config |
| `ccs status --shell` | Show shell integration status |
| `ccs doctor` | Diagnose configuration issues |
| `ccs setup` | Set up shell integration (runs `ccs` before `claude`) |
| `ccs teardown` | Remove shell integration |
| `ccs -v, --version` | Show version |
| `ccs project list` | List registered projects |
| `ccs completion install` | Install shell completion |

> **Note**: `ccs install` and `ccs uninstall` are deprecated; use `ccs setup` and `ccs teardown` instead. The old commands will be removed in v1.0.0.

## Config Files

Located in `~/.ccs/`:

- **`config.json`** — provider profiles
- **`projects.json`** — registered projects (auto-managed)

### Default Editor

The editor used when `ccs config` opens the config file is controlled by the top-level `editor` field in `config.json`:

```bash
# Interactive selection (presets + custom command)
ccs config editor

# Set directly
ccs config editor code      # VS Code
ccs config editor zed       # Zed
```

Presets cover Cursor / VS Code / Zed / Sublime / Vim / Nano, and any arbitrary command is also accepted. On first run with no editor configured, CCS auto-detects and writes one; choose "clear config" to restore auto-detection.

### Shell Environment Variables

CCS can import from `~/.zshrc` or `~/.bashrc`:

```bash
export ANTHROPIC_BASE_URL="https://api.anthropic.com"
export ANTHROPIC_AUTH_TOKEN="sk-ant-xxx"
export ANTHROPIC_MODEL="claude-sonnet-4-6"
```

## How It Works

CCS modifies the project's `.claude/settings.local.json`, which takes precedence over shell environment variables. After switching, restart `Claude Code` (or the Claude Code extension in VS Code / Cursor) for it to take effect.

## Shell Integration (Recommended)

With shell integration, `ccs` runs automatically before Claude Code starts, prompting you to pick a provider — no manual switching needed.

### Set up

```bash
ccs setup
```

After setup, typing `claude` inside a project directory prompts you to pick a provider:

```bash
cd /path/to/your/project
claude
# 🔧 Project detected, pick a provider config...
# ? Select provider config: (Use arrow keys)
# ❯ anthropic
#   custom-gateway
```

### How it works

Shell integration adds a `claude` function to your shell config (`~/.zshrc` or `~/.bashrc`):

- Inside a project directory: runs `ccs` to pick a provider, then launches Claude Code
- Outside a project directory: launches Claude Code directly

### Remove

```bash
ccs teardown
```

### Check status

```bash
ccs status --shell
```

## Changelog

### 0.18.0
- **New `ccs doctor` command**
  - One-shot check of 8 items: settings.local.json validity, profile match, onboarding status, shell environment conflicts, user-level settings.json, git ignore status, Claude Code version, and profile completeness
  - Each item reports ✅/⚠️/❌ with a fix hint; exits non-zero when failures are found, so it can be used in scripts
- **Fix first interactive launch crash on third-party providers**
  - Root cause: the first interactive launch of Claude Code hard-codes a check against api.anthropic.com (ignoring custom endpoints); on restricted networks a 403 exits the process
  - After switching to a third-party provider, ccs automatically writes `hasCompletedOnboarding: true` to the top level of `~/.claude.json` (with a backup); the official endpoint is unaffected; skip with `--no-onboarding-fix`
- **Token leak protection**
  - After switching, ccs checks the git status of the project's `.claude/settings.local.json`: tracked by git → red warning with a `git rm --cached` fix; not ignored by .gitignore → asks and appends the entry in one step (with a backup)
- **Bilingual UI (Chinese / English)**
  - Follows the system language automatically: Chinese for zh locales, English for everything else; shell integration and completion scripts written to your machine are generated in the same language
  - New `ccs config lang [auto|zh|en]` pins the interface language; an explicit setting takes precedence over system detection
- **Fix deprecated command names left in hints**
  - Leftover `ccs install` / `ccs uninstall` mentions in help / status / setup hints are now `ccs setup` / `ccs teardown`; shell integration template version bumped to 0.9.3 — re-run `ccs setup` to apply

### 0.17.1
- **Fix false "new version available" notice**
  - When the locally installed version is ahead of the registry (e.g. an unpublished local build), ccs no longer shows a stale update notice: the cached flag is re-validated against the current version before printing and cleared when outdated

### 0.17.0
- **Profiles now pass through extra environment variables**
  - Keys beyond `ANTHROPIC_BASE_URL` / `ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_MODEL` (e.g. `ANTHROPIC_SMALL_FAST_MODEL`, `API_TIMEOUT_MS`) declared in a profile are written to the project env on switch
  - The env keys managed by ccs are the union of the three base keys and all keys declared by any profile; leftover keys from the previous profile are cleaned up on switch, while manually added keys not declared by any profile are preserved
  - An empty string value in a profile removes that key

### 0.16.0
- **Protect existing `settings.local.json` when switching**
  - If the file exists but is not valid JSON (or unreadable), `ccs` now aborts with an error and asks you to fix it manually, instead of silently treating it as empty and overwriting — permissions and other settings are no longer lost
- **env is now merged instead of replaced**
  - Switching providers only takes over the `ANTHROPIC_BASE_URL` / `ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_MODEL` keys (the old model is removed when the new profile has none)
  - Other environment variables you added manually (e.g. `API_TIMEOUT_MS`) are preserved after switching
- **Shell integration works in non-interactive contexts**
  - The `claude` wrapper now checks for a TTY: `claude -p` and script invocations skip provider selection and launch Claude Code directly instead of hanging on the interactive prompt
  - Template version bumped to 0.9.1 — re-run `ccs setup` to apply

### 0.15.0
- **Add default editor config**
  - Added `ccs config editor [name]` subcommand to set the editor used when `ccs config` opens the config file
  - Supports preset list (Cursor / VS Code / Zed / Sublime / Vim / Nano) plus any custom command; interactive selection shows availability of each editor
  - On first run with no editor configured, auto-detects and writes one; choose "clear config" to restore auto-detection
  - Persisted to the `editor` field in `config.json`
- **Show Changelog after update**
  - After a CCS upgrade (whether via `ccs update` or manual install), the next launch automatically displays the changelog for all skipped versions
  - Content is parsed from the bundled README; multiple versions are shown newest-first
- **Fix zsh completion initialization error** (v0.15.1)
  - Fixed `ccs completion install` generating a `.zshrc` completion block that calls `compdef` before `compinit`, causing `.zshrc: command not found: compdef`
  - Generated script now checks for and loads the zsh completion system before registering `ccs` completion

### 0.14.0
- **Add silent version update check**
  - Automatically checks for the latest version in the background on every `ccs` invocation; shows a single unobtrusive line when an update is available
  - Default check interval is 6 hours; customize with `ccs update --interval <hours>`
  - Non-blocking background check — does not slow down command execution

## License (English)

MIT
