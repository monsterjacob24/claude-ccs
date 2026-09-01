import { Config, Profile, ValidationResult } from '../types';

export function validateConfig(config: any): config is Config {
  if (!config || typeof config !== 'object') {
    return false;
  }

  if (!config.profiles || typeof config.profiles !== 'object') {
    return false;
  }

  return true;
}

export function validateProfile(profile: any): profile is Profile {
  if (!profile || typeof profile !== 'object') {
    return false;
  }

  if (!profile.ANTHROPIC_BASE_URL || typeof profile.ANTHROPIC_BASE_URL !== 'string') {
    return false;
  }

  if (!profile.ANTHROPIC_AUTH_TOKEN || typeof profile.ANTHROPIC_AUTH_TOKEN !== 'string') {
    return false;
  }

  return true;
}

export function validateProfileName(name: string): boolean {
  return /^[a-zA-Z0-9_-]+$/.test(name);
}

/**
 * 验证 URL 格式是否有效
 */
export function validateUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * 验证字符串是否非空
 */
export function isNonEmpty(value: string | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * 验证 Profile 配置的完整性和有效性
 * 返回详细的验证结果，包含所有错误信息
 */
export function validateProfileWithDetails(profile: Profile): ValidationResult {
  const errors: string[] = [];

  // 验证 ANTHROPIC_BASE_URL
  if (!profile.ANTHROPIC_BASE_URL) {
    errors.push('ANTHROPIC_BASE_URL 是必填项');
  } else if (!validateUrl(profile.ANTHROPIC_BASE_URL)) {
    errors.push('ANTHROPIC_BASE_URL 必须是有效的 URL 格式（http:// 或 https://）');
  }

  // 验证 ANTHROPIC_AUTH_TOKEN
  if (!isNonEmpty(profile.ANTHROPIC_AUTH_TOKEN)) {
    errors.push('ANTHROPIC_AUTH_TOKEN 是必填项且不能为空');
  }

  // ANTHROPIC_MODEL 是可选的，空字符串视为未设置

  return {
    valid: errors.length === 0,
    errors,
  };
}
