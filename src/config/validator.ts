import { Config, Profile, ValidationResult } from '../types';
import { t } from '../i18n';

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
    errors.push(t('validator.urlRequired'));
  } else if (!validateUrl(profile.ANTHROPIC_BASE_URL)) {
    errors.push(t('validator.urlInvalid'));
  }

  // 验证 ANTHROPIC_AUTH_TOKEN
  if (!isNonEmpty(profile.ANTHROPIC_AUTH_TOKEN)) {
    errors.push(t('validator.tokenRequired'));
  }

  // ANTHROPIC_MODEL 是可选的，空字符串视为未设置

  return {
    valid: errors.length === 0,
    errors,
  };
}
