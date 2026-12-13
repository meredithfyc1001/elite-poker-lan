import os from 'os';

const VIRTUAL_KEYWORDS = [
  'docker',
  'br-',
  'veth',
  'wsl',
  'vmware',
  'vmnet',
  'virtualbox',
  'vbox',
  'vethernet',
  'hyper-v',
  'utun',
  'tailscale',
  'clash',
  'mihomo',
  'zerotier',
  'wireguard',
  'hamachi',
  'radmin',
  'npcap',
  'loopback',
  'teredo',
  'isatap',
  'virbr',
  'cni',
  'flannel',
  'calico',
  'podman',
  'kube',
  'wintun',
  'sing-box',
  'singbox',
  'dummy',
];

const VIRTUAL_REGEXES = [
  /(?:^|[^a-z])tun\d*(?:$|[^a-z])/i,
  /(?:^|[^a-z])tap\d*(?:$|[^a-z])/i,
  /(?:^|[^a-z])wg\d*(?:$|[^a-z])/i,
];

const PHYSICAL_NAME_HINTS = [
  'wi-fi',
  'wifi',
  'wlan',
  'wireless',
  'en0',
  'en1',
  'eth0',
  'ethernet',
  '无线',
  '以太网',
];

export function isVirtualInterfaceName(name = '') {
  const lower = String(name).toLowerCase();
  if (VIRTUAL_KEYWORDS.some((kw) => lower.includes(kw))) {
    return true;
  }
  return VIRTUAL_REGEXES.some((re) => re.test(lower));
}

export function isExcludedIpv4(ip = '') {
  const parts = String(ip).split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  // Loopback 127.0.0.0/8, unspecified 0.0.0.0/8, link-local APIPA 169.254.0.0/16
  if (a === 127 || a === 0 || (a === 169 && b === 254)) {
    return true;
  }
  // Clash / Mihomo Fake-IP & RFC 2544 benchmark range 198.18.0.0/15
  if (a === 198 && (b === 18 || b === 19)) {
    return true;
  }
  // Tailscale / CGNAT 100.64.0.0/10
  if (a === 100 && b >= 64 && b <= 127) {
    return true;
  }
  return false;
}

export function getIpv4Priority(ip = '') {
  const parts = String(ip).split('.').map(Number);
  if (parts.length !== 4) return 99;
  const [a, b] = parts;
  // 192.168.x.x highest priority
  if (a === 192 && b === 168) return 1;
  // 10.x.x.x second priority
  if (a === 10) return 2;
  // 172.16.x.x - 172.31.x.x third priority
  if (a === 172 && b >= 16 && b <= 31) return 3;
  // Other routable non-loopback IPv4
  return 4;
}

function getInterfaceNameRank(name = '') {
  const lower = String(name).toLowerCase();
  const idx = PHYSICAL_NAME_HINTS.findIndex((hint) => lower.includes(hint));
  return idx === -1 ? 99 : idx;
}

export function detectLanInfo({
  port = 3000,
  protocol = 'http',
  interfaces = os.networkInterfaces(),
} = {}) {
  const numericPort = Number(port) || 3000;
  const seenIps = new Set();
  const candidates = [];

  for (const [ifaceName, addrs] of Object.entries(interfaces || {})) {
    if (!Array.isArray(addrs)) continue;
    if (isVirtualInterfaceName(ifaceName)) continue;

    for (const entry of addrs) {
      if (!entry) continue;
      const isIpv4 = entry.family === 'IPv4' || entry.family === 4;
      if (!isIpv4 || entry.internal) continue;
      if (isExcludedIpv4(entry.address)) continue;
      if (seenIps.has(entry.address)) continue;

      seenIps.add(entry.address);
      const priority = getIpv4Priority(entry.address);
      candidates.push({
        name: ifaceName,
        address: entry.address,
        priority,
        url: `${protocol}://${entry.address}:${numericPort}`,
      });
    }
  }

  candidates.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    const rankDiff = getInterfaceNameRank(a.name) - getInterfaceNameRank(b.name);
    if (rankDiff !== 0) return rankDiff;
    return a.address.localeCompare(b.address);
  });

  return {
    port: numericPort,
    preferredIp: candidates[0]?.address || null,
    candidates,
  };
}
