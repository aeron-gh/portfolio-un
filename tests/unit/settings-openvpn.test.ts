import { describe, expect, test } from 'bun:test';
import { areGateways, FIELDS, GENERAL, isOff, isWrong, kept, valueOf } from '../../src/desktop/apps/settings/openvpn';

describe("OpenVPN's Advanced window", () => {
  test('a gateway is a host, with a port and a protocol if wanted, and there can be more than one', () => {
    for (const g of ['vpn.example.com', 'ovpn.corp.com:1234:tcp', '10.0.0.1:1194', '[fe80::1]:1194:udp6', 'a.example, b.example:443 c.example']) expect(areGateways(g), g).toBe(true);
    for (const g of ['', ' , ', 'host:0', 'host:65536', 'host:x', 'host:1194:sctp', 'host:1:udp:2']) expect(areGateways(g), g).toBe(false);
  });
  test('General shows every tick with the fields behind it', () => {
    expect(GENERAL).toHaveLength(16);
    expect(GENERAL[4]).toEqual(['dev-on', 'dev-type', 'dev']);
    for (const id of GENERAL.flat()) expect(FIELDS[id], id).toBeDefined();
  });
  test('a field behind a tick is off until it is ticked', () => {
    expect(isOff({}, 'port')).toBe(true);
    expect(isOff({ 'port-on': 'on' }, 'port')).toBe(false);
    expect(isOff({}, 'port-on')).toBe(false);
  });
  test('the key direction is for TLS-Auth only, the key file for every mode', () => {
    expect(['None', 'TLS-Auth', 'TLS-Crypt'].map((mode) => ['extra-key', 'direction'].map((id) => isOff({ 'extra-mode': mode }, id)))).toEqual([[true, true], [false, false], [false, true]]);
  });
  test('only an HTTP proxy has a user name', () => {
    expect(['Not required', 'HTTP', 'SOCKS'].map((proxy) => ['proxy-server', 'proxy-user'].map((id) => isOff({ proxy }, id)))).toEqual([[true, true], [false, false], [false, true]]);
  });
  test('a name to check needs the name', () => {
    expect(isWrong({}, 'name')).toBe(false);
    expect(isWrong({ 'name-check': 'Verify name exactly' }, 'name')).toBe(true);
    expect(isWrong({ 'name-check': 'Verify name exactly', name: 'server' }, 'name')).toBe(false);
  });
  test('what is off when Apply is pressed goes back to its first value', () => {
    const v = kept({ 'port-on': 'off', port: '443', 'mtu-on': 'on', mtu: '1400', proxy: 'SOCKS', 'proxy-server': 's', 'proxy-user': 'u', 'proxy-password:store': 'ask', type: 'Password' });
    expect(v).toEqual({ 'port-on': 'off', 'mtu-on': 'on', mtu: '1400', proxy: 'SOCKS', 'proxy-server': 's', type: 'Password' });
    expect(valueOf(v, 'port')).toBe('1194');
  });
  test('HMAC Authentication starts on the empty line at the end of its list', () => {
    expect(valueOf({}, 'hmac')).toBe('');
    expect(valueOf({}, 'cipher')).toBe('Default');
  });
});
