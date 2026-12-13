import test from 'node:test';
import assert from 'node:assert/strict';
import { detectLanInfo, isVirtualInterfaceName, getIpv4Priority } from '../lanDetector.js';

test('filters virtual adapters (WSL/Hyper-V, Docker, Clash/utun, VMware, VirtualBox, Tailscale, ZeroTier) and prioritizes 192.168.x.x', () => {
  const mockInterfaces = {
    lo: [
      { address: '127.0.0.1', family: 'IPv4', internal: true },
      { address: '::1', family: 'IPv6', internal: true },
    ],
    'vEthernet (WSL (Hyper-V firewall))': [
      { address: '172.24.16.1', family: 'IPv4', internal: false },
    ],
    'vEthernet (Default Switch)': [
      { address: '172.28.112.1', family: 'IPv4', internal: false },
    ],
    docker0: [
      { address: '172.17.0.1', family: 'IPv4', internal: false },
    ],
    'br-9a8b7c6d5e4f': [
      { address: '172.18.0.1', family: 'IPv4', internal: false },
    ],
    veth71a2b3c: [
      { address: '172.19.0.2', family: 'IPv4', internal: false },
    ],
    utun3: [
      { address: '198.18.0.1', family: 'IPv4', internal: false },
    ],
    Clash: [
      { address: '198.18.0.2', family: 'IPv4', internal: false },
    ],
    Mihomo: [
      { address: '198.18.0.3', family: 'IPv4', internal: false },
    ],
    'Meta-FakeIP': [
      { address: '198.18.0.5', family: 'IPv4', internal: false },
    ],
    'VMware Network Adapter VMnet8': [
      { address: '192.168.152.1', family: 'IPv4', internal: false },
    ],
    'VirtualBox Host-Only Network': [
      { address: '192.168.56.1', family: 'IPv4', internal: false },
    ],
    tailscale0: [
      { address: '100.100.10.2', family: 'IPv4', internal: false },
    ],
    'ZeroTier One': [
      { address: '10.147.20.5', family: 'IPv4', internal: false },
    ],
    'tap0': [
      { address: '10.8.0.2', family: 'IPv4', internal: false },
    ],
    // Real physical interfaces
    '以太网 2': [
      { address: '172.16.5.20', family: 'IPv4', internal: false },
    ],
    Ethernet: [
      { address: '10.0.0.15', family: 'IPv4', internal: false },
    ],
    'Wi-Fi': [
      { address: 'fe80::1234', family: 'IPv6', internal: false },
      { address: '192.168.1.88', family: 'IPv4', internal: false },
    ],
  };

  const result = detectLanInfo({ port: 3000, interfaces: mockInterfaces });

  assert.equal(result.port, 3000);
  assert.equal(result.preferredIp, '192.168.1.88');
  assert.deepEqual(
    result.candidates.map((c) => c.address),
    ['192.168.1.88', '10.0.0.15', '172.16.5.20']
  );
  assert.equal(result.candidates[0].name, 'Wi-Fi');
  assert.equal(result.candidates[0].url, 'http://192.168.1.88:3000');
});

test('ranks IPv4 subnets strictly: 192.168.x.x > 10.x.x.x > 172.16-31.x.x > other', () => {
  assert.equal(getIpv4Priority('192.168.31.10'), 1);
  assert.equal(getIpv4Priority('10.10.0.5'), 2);
  assert.equal(getIpv4Priority('172.16.0.1'), 3);
  assert.equal(getIpv4Priority('172.31.255.254'), 3);
  assert.equal(getIpv4Priority('172.32.0.1'), 4);
  assert.equal(getIpv4Priority('203.0.113.5'), 4);

  const mock = {
    en1: [{ address: '203.0.113.5', family: 4, internal: false }],
    en2: [{ address: '172.20.10.2', family: 4, internal: false }],
    en3: [{ address: '10.0.1.9', family: 4, internal: false }],
    en0: [{ address: '192.168.50.6', family: 4, internal: false }],
  };

  const info = detectLanInfo({ port: 8080, protocol: 'https', interfaces: mock });
  assert.equal(info.port, 8080);
  assert.equal(info.preferredIp, '192.168.50.6');
  assert.deepEqual(
    info.candidates.map((c) => c.address),
    ['192.168.50.6', '10.0.1.9', '172.20.10.2', '203.0.113.5']
  );
  assert.equal(info.candidates[0].url, 'https://192.168.50.6:8080');
});

test('does not false-positive physical Ethernet/WLAN names as virtual', () => {
  assert.equal(isVirtualInterfaceName('Ethernet'), false);
  assert.equal(isVirtualInterfaceName('Wi-Fi'), false);
  assert.equal(isVirtualInterfaceName('en0'), false);
  assert.equal(isVirtualInterfaceName('wlan0'), false);
  assert.equal(isVirtualInterfaceName('以太网'), false);
  assert.equal(isVirtualInterfaceName('WLAN'), false);

  assert.equal(isVirtualInterfaceName('vEthernet (WSL)'), true);
  assert.equal(isVirtualInterfaceName('Hyper-V Virtual Switch'), true);
  assert.equal(isVirtualInterfaceName('DOCKER0'), true);
  assert.equal(isVirtualInterfaceName('utun0'), true);
  assert.equal(isVirtualInterfaceName('tun0'), true);
  assert.equal(isVirtualInterfaceName('Clash-TUN'), true);
  assert.equal(isVirtualInterfaceName('sing-box'), true);
  assert.equal(isVirtualInterfaceName('singbox-tun0'), true);
});

test('handles empty or virtual-only interfaces gracefully', () => {
  const result = detectLanInfo({
    port: 3000,
    interfaces: {
      lo: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
      docker0: [{ address: '172.17.0.1', family: 'IPv4', internal: false }],
      utun0: [{ address: '198.18.0.1', family: 'IPv4', internal: false }],
    },
  });
  assert.equal(result.preferredIp, null);
  assert.deepEqual(result.candidates, []);
});
