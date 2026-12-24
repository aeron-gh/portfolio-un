import { describe, expect, test } from 'bun:test';
import { staticName } from '../../src/desktop/apps/host';
import { formatSize, hardware, report, software } from '../../src/desktop/apps/settings/machine';

describe('System Details (cc-system-details-window.c)', () => {
  test('memory counts in 1024, disks in 1000', () => {
    expect(formatSize(16 * 2 ** 30, true)).toBe('16.0 GiB');
    expect(formatSize(68_719_476_736)).toBe('68.7 GB');
    expect(formatSize(512 * 2 ** 20, true)).toBe('512.0 MiB');
  });
  test('a computer whose maker is not known has no Model row', () => {
    expect(hardware().map(([label]) => label)).toEqual(['Memory', 'Processor', 'Graphics', 'Disk Capacity']);
  });
  test('the kernel is the one uname tells of', () => {
    expect(software('Ubuntu 26.04.1 LTS').at(-1)).toEqual(['Kernel Version', 'Linux 7.0.0-48-generic']);
  });
  test('the copied report is Markdown, its values in one column', () => {
    const lines = report('Ubuntu 26.04.1 LTS', new Date(2026, 11, 24, 9, 5, 7)).split('\n');
    expect(lines.slice(0, 5)).toEqual(['# System Details Report', '---', '', '## Report details', `- ${'**Date generated:**'.padEnd(49)}2026-12-24 09:05:07`]);
    const rows = lines.filter((l) => l.startsWith('- '));
    expect(rows.every((l) => l[50] === ' ' && l[51] !== ' ')).toBe(true);
    expect(rows.map((l) => l.slice(4, l.indexOf(':**')))).toEqual([
      'Date generated', 'Hardware Model', 'Memory', 'Processor', 'Graphics', 'Disk Capacity',
      'Firmware Version', 'OS Name', 'OS Build', 'OS Type', 'GNOME Version', 'Windowing System', 'Kernel Version',
    ]);
  });
});

describe('the device name on the network (hostname-helper.c, pretty_hostname_to_static)', () => {
  test.each([
    ['aeron', 'aeron'],
    ['My-PC', 'My-PC'], // valid as it is, so its capitals stay
    ['pc.example.com', 'pc.example.com'],
    ["Abhishek's Laptop", 'abhisheks-laptop'],
    ['Café  №1', 'cafe-No1'.toLowerCase()],
    ['--- hello! ---', 'hello'],
    ['日本', 'localhost'],
    ['', 'localhost'],
  ])('%p is %p', (pretty, name) => expect(staticName(pretty)).toBe(name));
});
