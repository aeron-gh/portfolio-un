import { describe, expect, test } from 'bun:test';
import { MACHINE } from '../../src/desktop/apps/settings/machine';
import { securityReport, systemReport } from '../../src/desktop/apps/settings/reports';

const now = new Date(2026, 11, 24, 9, 5, 3);

test('the system report is about the computer About shows, in MiB', () => {
  const { collectionTime, systemInfo } = JSON.parse(systemReport({ now, screen: '1280x800', timezone: 'IST', language: 'en_US' }));
  expect(collectionTime).toBe(now.getTime() / 1000);
  expect(systemInfo.hardware.memory.size * 2 ** 20).toBe(MACHINE.memory);
  const [disk] = systemInfo.hardware.disks;
  expect(disk.size * 2 ** 20).toBe(MACHINE.disk);
  expect(disk.children.reduce((sum: number, part: { size: number }) => sum + part.size, 0)).toBeLessThan(disk.size);
  expect(systemInfo.hardware.screens).toEqual([{ physicalResolution: '1280x800', refreshRate: '60.00' }]);
  expect([systemInfo.software.timezone, systemInfo.software.language]).toEqual(['IST', 'en_US']);
});

describe('the technical report of Device Security', () => {
  const lines = securityReport('Ubuntu 26.04.1 LTS', now).split('\n');
  test('its values start in the 52nd column', () => {
    expect(lines).toContain(`  Date generated:${' '.repeat(34)}2026-12-24 09:05:03`);
    for (const l of lines.filter((l) => l.startsWith('  ') && !l.includes('! Fail'))) expect(l.slice(50)).toMatch(/^ \S/);
  });
  test('a failed check has its mark before the column', () => {
    expect(lines.find((l) => l.includes('Linux swap'))).toBe(`  Linux swap:${' '.repeat(36)}! Fail (Not Encrypted)`);
    expect(lines.find((l) => l.includes('TPM v2.0'))).toBe(`  TPM v2.0:${' '.repeat(40)}Pass (Found)`);
  });
});
