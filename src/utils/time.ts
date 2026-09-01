import { t } from '../i18n';

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  let relative: string;
  if (diffSeconds < 60) {
    relative = t('time.justNow');
  } else if (diffMinutes < 60) {
    relative = t('time.minutesAgo', { n: diffMinutes });
  } else if (diffHours < 24) {
    relative = t('time.hoursAgo', { n: diffHours });
  } else if (diffDays < 30) {
    relative = t('time.daysAgo', { n: diffDays });
  } else if (diffDays < 365) {
    const months = Math.floor(diffDays / 30);
    relative = t('time.monthsAgo', { n: months });
  } else {
    const years = Math.floor(diffDays / 365);
    relative = t('time.yearsAgo', { n: years });
  }

  // 格式化为 YYYY-MM-DD HH:mm:ss
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  const absolute = `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;

  return `${relative}（${absolute}）`;
}
