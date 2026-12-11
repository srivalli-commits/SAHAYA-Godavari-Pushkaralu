const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export function pilgrimAccess() {
  try { return JSON.parse(sessionStorage.getItem('sahaya_pilgrim_access') || 'null'); } catch { return null; }
}
export function rememberPilgrimAccess(value) {
  try { sessionStorage.setItem('sahaya_pilgrim_access', JSON.stringify(value)); } catch {}
}
export function pilgrimHeaders() {
  const access = pilgrimAccess();
  return access?.accessToken ? { 'X-Pilgrim-Token': access.accessToken } : {};
}
export async function api(path, options = {}) {
  const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) };
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || data.message || `Request failed (${response.status})`);
  return data;
}
