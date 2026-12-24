// This computer, as About and System Details tell of it (cc-system-details-window.c). Pure (unit-tested).
import { DISK_SIZE } from '../../fs/disk';
import { KERNEL } from '../host';

/** Values chosen for this desktop, like the disk's. A computer whose maker is not known has no model row. */
export const MACHINE = {
  model: null as string | null,
  memory: 16 * 2 ** 30,
  processor: 'Intel® Core™ Ultra 7 155H × 22',
  graphics: 'Intel® Arc™ Graphics (MTL)',
  disk: DISK_SIZE,
  firmware: '1.18',
};

/** g_format_size_full: powers of 1024 (memory) or of 1000 (disks), with one digit. */
export function formatSize(bytes: number, iec = false): string {
  const step = iec ? 1024 : 1000;
  const units = iec ? ['KiB', 'MiB', 'GiB', 'TiB'] : ['kB', 'MB', 'GB', 'TB'];
  const power = Math.min(units.length, Math.floor(Math.log(bytes) / Math.log(step)));
  return `${(bytes / step ** power).toFixed(1)} ${units[power - 1]}`;
}

export type Entry = [label: string, value: string];
const present = (rows: [string, string | null][]) => rows.filter((r): r is Entry => r[1] !== null);

export const hardware = (): Entry[] => present([
  ['Model', MACHINE.model],
  ['Memory', formatSize(MACHINE.memory, true)],
  ['Processor', MACHINE.processor],
  ['Graphics', MACHINE.graphics],
  ['Disk Capacity', formatSize(MACHINE.disk)],
]);
export const software = (os: string): Entry[] => [
  ['Firmware Version', MACHINE.firmware],
  ['OS Name', os],
  ['OS Type', '64-bit'],
  ['GNOME Version', '50'],
  ['Windowing System', 'Wayland'],
  ['Kernel Version', `Linux ${KERNEL}`],
];

/** on_copy_button_clicked_cb: what is not known is printed as "(null)" there. */
export function report(os: string, now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const line = ([label, value]: Entry) => `- ${`**${label}:**`.padEnd(49)}${value}`;
  const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;
  const soft = software(os);
  return [
    '# System Details Report', '---', '',
    '## Report details', line(['Date generated', date]), '',
    '## Hardware Information:', line(['Hardware Model', MACHINE.model ?? '(null)']), ...hardware().filter(([l]) => l !== 'Model').map(line), '',
    '## Software Information:', ...soft.slice(0, 2).map(line), line(['OS Build', '(null)']), ...soft.slice(2).map(line), '',
  ].join('\n');
}
