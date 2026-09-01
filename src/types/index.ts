export interface Profile {
  ANTHROPIC_BASE_URL: string;
  ANTHROPIC_AUTH_TOKEN: string;
  ANTHROPIC_MODEL?: string;
  // 额外键（如 ANTHROPIC_SMALL_FAST_MODEL、API_TIMEOUT_MS）切换时透传到 env，空字符串视为清除该键
  [key: string]: string | undefined;
}

// 渠道构建配置（内网/外网差异），由 src/build-config.ts 运行时从 JSON 加载
export interface BuildPresetProfile {
  key: string;
  ANTHROPIC_BASE_URL: string;
  ANTHROPIC_AUTH_TOKEN: string;
  ANTHROPIC_MODEL?: string;
}

export interface BuildConfig {
  channel: 'internal' | 'external';
  packageName: string;
  packageManager: string;
  // view 查询版本时强制指定的 registry（避免被本地镜像劫持）；为 null 时走包管理器默认配置
  registry: string | null;
  // 初始化时强制注入的 profile（外网为 null = 不预设任何 provider）
  presetProfile: BuildPresetProfile | null;
  // 无 shell 环境变量时的兜底示例 profile（外网为 null = 留空）
  fallbackExampleProfile: BuildPresetProfile | null;
}

export interface Config {
  profiles: Record<string, Profile>;
  editor?: string;
  // 是否已完成 editor 字段的懒初始化（区分"从未配置"与"用户主动清除"）
  editorResolved?: boolean;
  // 界面语言：auto（跟随系统检测，默认）| zh | en
  lang?: 'auto' | 'zh' | 'en';
}

export interface ProjectInfo {
  name: string;
  path: string;
  description?: string;
  author?: string;
  lastAccessed?: string;
}

export interface Projects {
  projects: ProjectInfo[];
}

export interface ClaudeSettings {
  env?: Record<string, string>;
  permissions?: any;
  experimentalFeatures?: any;
  [key: string]: any;
}

export type ShellType = 'bash' | 'zsh' | 'fish' | 'unknown';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface CompletionStatus {
  installed: boolean;
  version?: string;
}
