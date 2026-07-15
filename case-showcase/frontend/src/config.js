const devDefaultBase = import.meta.env.DEV ? 'http://localhost:3000' : '';
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? devDefaultBase).replace(/\/+$/, '');
const mediaBaseUrl = (import.meta.env.VITE_MEDIA_BASE_URL ?? import.meta.env.VITE_API_BASE_URL ?? devDefaultBase).replace(/\/+$/, '');

export function apiUrl(path) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${apiBaseUrl}${normalizedPath}`;
}

// 统一时间展示：YYYY-MM-DD HH:mm:ss（年月日 时分秒）
export function formatDateTime(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '-';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function resolveMediaUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${mediaBaseUrl}${normalizedPath}`;
}

// 带 JWT 鉴权的请求头；token 缺省依次读 adminToken / partnerToken
export function authHeaders(token) {
  const t = token || localStorage.getItem('adminToken') || localStorage.getItem('partnerToken');
  return {
    'Content-Type': 'application/json',
    ...(t ? { Authorization: `Bearer ${t}` } : {})
  };
}

export { apiBaseUrl, mediaBaseUrl };
