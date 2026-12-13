export function getWebSocketUrl() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export async function fetchLanInfo() {
  try {
    const res = await fetch('/api/lan-info', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return {
      port: data.port || window.location.port || (window.location.protocol === 'https:' ? 443 : 80),
      preferredIp: data.preferredIp || null,
      candidates: Array.isArray(data.candidates) ? data.candidates : [],
    };
  } catch {
    return {
      port: window.location.port || (window.location.protocol === 'https:' ? 443 : 80),
      preferredIp: null,
      candidates: [],
    };
  }
}

export function isLocalLoopbackHost(hostname = window.location.hostname) {
  const h = String(hostname || '').toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
}

export function buildInviteUrl(baseOrigin, lobbyId = null) {
  const cleanOrigin = String(baseOrigin || window.location.origin).replace(/\/+$/, '');
  if (lobbyId) {
    return `${cleanOrigin}/game/${encodeURIComponent(lobbyId)}`;
  }
  return `${cleanOrigin}/`;
}

export async function copyTextToClipboard(text) {
  if (!text) return false;
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
