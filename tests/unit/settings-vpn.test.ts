import { describe, expect, test } from 'bun:test';
import { hostList, isOn, proxyText } from '../../src/desktop/apps/settings/proxy';
import { areRanges, importError, isDeviceName, isEndpoint, isKey, newPeer, newVpn, nextName, savesPeer, wrongInPeer, wrongPage } from '../../src/desktop/apps/settings/vpn';

const KEY = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=';

describe('the proxy page', () => {
  test('commas and spaces both part the ignored hosts, and empty ones go', () => {
    expect(hostList('localhost, 127.0.0.0/8,::1  a.b ,')).toBe('localhost, 127.0.0.0/8, ::1, a.b');
    expect(hostList(' , ')).toBe('');
  });
  test('an unknown mode counts as off', () => {
    expect(['none', 'auto', 'manual', 'x'].map(proxyText)).toEqual(['Off', 'Automatic', 'Manual', 'Off']);
    expect(['none', 'auto', 'manual', 'x'].map(isOn)).toEqual([false, true, true, false]);
  });
});

describe('a WireGuard connection', () => {
  test('a new one takes the first free number', () => {
    expect(nextName([])).toBe('VPN 1');
    expect(nextName(['VPN 1', 'VPN 3', 'Work'])).toBe('VPN 2');
  });
  test('a key is 32 bytes in base64', () => {
    expect(isKey(KEY)).toBe(true);
    for (const k of ['', 'abc', KEY.slice(1), KEY.slice(0, -1), `${KEY}=`, 'A'.repeat(44)]) expect(isKey(k)).toBe(false);
  });
  test('a device name fits the kernel: 1 to 15 bytes, no slash, colon or space, no reserved word', () => {
    for (const n of ['wg0', 'a', 'x'.repeat(15), 'wg-home.1']) expect(isDeviceName(n)).toBe(true);
    for (const n of ['', '.', '..', 'all', 'default', 'x'.repeat(16), 'éééééééé', 'a/b', 'a:b', 'a b']) expect(isDeviceName(n)).toBe(false);
  });
  test('an endpoint is a host and a port from 1 to 65535', () => {
    for (const e of ['10.0.0.1:51820', 'vpn.example.com:1', '[fe80::1]:65535', '::1:80']) expect(isEndpoint(e)).toBe(true);
    for (const e of ['', 'host', 'host:', ':80', 'host:0', 'host:65536', 'host:x', '[]:80', '[::1]80', '[::1]:']) expect(isEndpoint(e)).toBe(false);
  });
  test('allowed addresses are a list with commas, the bits after the slash within the family', () => {
    for (const a of ['', '0.0.0.0/0', '10.0.0.0/32, ::/0', 'fe80::1/128', '10.0.0.1']) expect(areRanges(a)).toBe(true);
    for (const a of ['10.0.0.0/33', '::/129', '10.0.0.0/', '10.0.0.0/8,', '1.2.3', '10.0.0.0/8/8']) expect(areRanges(a)).toBe(false);
  });
  test('a peer without a public key does not save, and nothing is marked', () => {
    expect(wrongInPeer(newPeer())).toEqual([]);
    expect(savesPeer(newPeer())).toBe(false);
    expect(savesPeer({ ...newPeer(), publicKey: KEY })).toBe(true);
    expect(wrongInPeer({ endpoint: 'x', publicKey: 'x', sharedKey: 'x', allowed: 'x', keepalive: 0 })).toEqual(['endpoint', 'publicKey', 'sharedKey', 'allowed']);
  });
  test('it saves with a name, a device and a key, and the last wrong page is the one named', () => {
    const vpn = { ...newVpn('1', 'VPN 1'), device: 'wg0', privateKey: KEY };
    expect(wrongPage(vpn)).toBeUndefined();
    expect(wrongPage(newVpn('1', 'VPN 1'))).toBe('WireGuard');
    expect(wrongPage({ ...vpn, name: '' })).toBe('WireGuard');
    expect(wrongPage({ ...newVpn('1', 'VPN 1'), ip4: { ...vpn.ip4, dns: 'x' } })).toBe('IPv4');
    expect(wrongPage({ ...vpn, ip4: { ...vpn.ip4, dns: 'x' }, ip6: { ...vpn.ip6, dns: 'x' } })).toBe('IPv6');
  });
  test('a PPTP one saves with a name and any gateway, an OpenVPN one never does without its files', () => {
    const wrong = (kind: 'pptp' | 'openvpn', values = {}, name = 'VPN 1') => wrongPage({ ...newVpn('1', name, kind), values });
    expect(wrong('pptp')).toBe('Identity: gateway');
    expect(wrong('pptp', { gateway: 'a b' })).toBeUndefined();
    expect(wrong('pptp', { gateway: 'vpn.example.com' })).toBeUndefined();
    expect(wrong('pptp', { gateway: 'vpn.example.com' }, '')).toBe('Identity');
    expect(wrong('openvpn')).toBe('Identity: remote');
    expect(wrong('openvpn', { gateway: 'vpn.example.com' })).toBe('Identity: ca: No certificate set');
    expect(wrong('openvpn', { gateway: 'vpn.example.com', type: 'Static Key' })).toBe('Identity: static-key');
  });
  test('a file that is no VPN is refused in the words of the last plugin asked', () => {
    expect(importError('README.md')).toBe('unknown PPTP file extension');
    expect(importError('wg0.conf')).toBe('not a valid PPTP configuration file');
  });
});
