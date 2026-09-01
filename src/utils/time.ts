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
    relative = '刚刚';
  } else if (diffMinutes < 60) {
    relative = `${diffMinutes}分钟前`;
  } else if (diffHours < 24) {
    relative = `${diffHours}小时前`;
  } else if (diffDays < 30) {
    relative = `${diffDays}天前`;
  } else if (diffDays < 365) {
    const months = Math.floor(diffDays / 30);
    relative = `${months}个月前`;
  } else {
    const years = Math.floor(diffDays / 365);
    relative = `${years}年前`;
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
