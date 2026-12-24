import { describe, expect, test } from 'bun:test';
import { enabled, isAddress, isHardwareAddress, isNetmask, isPassphrase, isSsid, isValidIp, newIp, withEmptyRow, wrongDns, wrongFields } from '../../src/desktop/apps/settings/network';

describe('the connection editor', () => {
  test('addresses are what inet_pton takes', () => {
    for (const a of ['0.0.0.0', '192.168.1.42', '255.255.255.255']) expect(isAddress(a, 4)).toBe(true);
    for (const a of ['', '1.1', '1.1.1.256', '01.1.1.1', '1.1.1.1 ', '::1', 'a.b.c.d']) expect(isAddress(a, 4)).toBe(false);
    for (const a of ['::', '::1', 'fe80::5c1d:9e2a:7b44:d30f', '::ffff:1.2.3.4', 'FE80::1']) expect(isAddress(a, 6)).toBe(true);
    for (const a of ['', '1.1.1.1', ':', '1::2::3', '12345::', 'fe80::1%wlan0', '::1]/']) expect(isAddress(a, 6)).toBe(false);
  });

  test('a netmask is a prefix or a mask, and letters count as 0 as strtol reads them', () => {
    for (const m of ['0', '24', '32', '255.255.255.0', 'abc']) expect(isNetmask(m)).toBe(true);
    for (const m of ['33', '-1', '255.255']) expect(isNetmask(m)).toBe(false);
  });

  test('hardware addresses: no multicast and no dummies, and the device may be named after it', () => {
    for (const a of ['', '00:23:F8:7E:12:BB', '0-23-f8-7e-12-bb', '00:23:F8:7E:12:BB (wlp0s20f3)']) expect(isHardwareAddress(a)).toBe(true);
    for (const a of ['00:23:F8:7E:12', '01:23:F8:7E:12:BB', 'FF:FF:FF:FF:FF:FF', '00:00:00:00:00:00', '44:44:44:44:44:44', '00:30:b4:00:00:00', '00:23-F8:7E:12:BB', 'x'])
      expect(isHardwareAddress(a)).toBe(false);
  });

  test('what each method leaves on', () => {
    expect(enabled('automatic')).toEqual({ addresses: false, fields: true, autoDns: true, autoRoutes: true });
    expect(enabled('dhcp')).toEqual({ addresses: false, fields: true, autoDns: true, autoRoutes: false });
    expect(enabled('manual')).toEqual({ addresses: true, fields: true, autoDns: false, autoRoutes: false });
    for (const m of ['local', 'disabled', 'shared'] as const) expect(enabled(m)).toEqual({ addresses: false, fields: false, autoDns: false, autoRoutes: false });
  });

  test('the wrong fields of a row', () => {
    expect(wrongFields(['', '', ''], 6)).toEqual([]);
    expect(wrongFields(['10.0.0.2', '', ''], 4)).toEqual([]);
    expect(wrongFields(['10.0', '33', 'x', '4294967296'], 4)).toEqual([0, 1, 2, 3]);
    expect(wrongFields(['10.0.0.2', '24', '10.0.0.1', '-1'], 4)).toEqual([3]);
    expect(wrongFields(['::1', '', ''], 6)).toEqual([1]); // IPv6 needs its prefix
    expect(wrongFields(['::1', '129', '', '18446744073709551616'], 6)).toEqual([1, 3]);
    expect(wrongFields(['::1', '64', '::2', 'abc'], 6)).toEqual([]);
  });

  test('a page is right when its fields are, and only those that are on count', () => {
    const ip = newIp();
    expect(isValidIp(ip, 4)).toBe(true);
    expect(isValidIp({ ...ip, dns: '1.1.1.1, 8.8.8.8' }, 4)).toBe(true);
    expect(isValidIp({ ...ip, dns: '1.1' }, 4)).toBe(false);
    expect(isValidIp({ ...ip, dns: '1.1', method: 'local' }, 4)).toBe(true);
    expect(isValidIp({ ...ip, routes: [['x', '', '', '']] }, 4)).toBe(false);
    expect(isValidIp({ ...ip, method: 'manual' }, 4)).toBe(false); // it needs an address
    expect(isValidIp({ ...ip, method: 'manual', addresses: [['10.0.0.2', '24', ''], ['', '', '']] }, 4)).toBe(true);
    expect(isValidIp({ ...ip, addresses: [['x', '', '']] }, 4)).toBe(true);
    expect(wrongDns('::1 ::2', 6)).toBe(false);
  });

  test('a row that is all right gets an empty one under it', () => {
    expect(withEmptyRow([['', '', '']], 4)).toHaveLength(1);
    expect(withEmptyRow([['10.0.0.2', '', '']], 4)).toEqual([['10.0.0.2', '', ''], ['', '', '']]);
    expect(withEmptyRow([['10.0', '', '']], 4)).toHaveLength(1);
    expect(withEmptyRow([['::1', '64', '', ''], ['', '', '', '']], 6)).toHaveLength(2);
  });

  test('names and passwords', () => {
    expect([isSsid(''), isSsid('Home'), isSsid('é'.repeat(16)), isSsid('é'.repeat(17))]).toEqual([false, true, true, false]);
    expect([isPassphrase('1234567'), isPassphrase('12345678'), isPassphrase('x'.repeat(64)), isPassphrase('a'.repeat(64))]).toEqual([false, true, false, true]);
  });
});
