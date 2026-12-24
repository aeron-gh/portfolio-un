// The two reports of Privacy & Security, about the same invented computer as About. Pure (unit-tested).
import { MACHINE } from './machine';

const CPU = 'Intel(R) Core(TM) Ultra 7 155H'; // as /proc/cpuinfo writes it
const MIB = 2 ** 20;
const two = (n: number) => String(n).padStart(2, '0');

/** ubuntu-insights 0.9.3's report, sizes in MiB. The maker is not known, so its fields are empty. */
export function systemReport({ now, screen, timezone, language }: { now: Date; screen: string; timezone: string; language: string }): string {
  const disk = MACHINE.disk / MIB;
  const boot = 1075; // the installer's EFI partition
  return JSON.stringify({
    insightsVersion: '0.9.3ubuntu0.1',
    collectionTime: Math.floor(now.getTime() / 1000),
    systemInfo: {
      hardware: {
        product: { family: '', name: '', vendor: '' },
        cpu: { name: CPU, vendor: 'GenuineIntel', architecture: 'x86_64', cpus: 22, sockets: 1, coresPerSocket: 16, threadsPerCore: 2 },
        gpus: [{ device: '0x7d55', vendor: '0x8086', driver: 'i915' }],
        memory: { size: MACHINE.memory / MIB },
        disks: [{ size: disk, type: 'disk', children: [{ size: boot, type: 'part' }, { size: disk - boot - 2, type: 'part' }] }],
        screens: [{ physicalResolution: screen, refreshRate: '60.00' }],
      },
      software: {
        os: { family: 'linux', distribution: 'Ubuntu', version: '26.04' },
        timezone,
        language,
        bios: { vendor: '', version: MACHINE.firmware },
      },
      platform: { desktop: { desktopEnvironment: 'ubuntu:GNOME', sessionName: 'ubuntu', sessionType: 'wayland' } },
    },
  }, null, 2);
}

/** fwupd's names for its checks. "HSI:2!" is protected, and the mark stands for the failed runtime check. */
const TESTS: Record<string, [name: string, result: string, failed?: true][]> = {
  'HSI-1 Tests': [
    ['BIOS firmware updates', 'Enabled'], ['Platform debugging', 'Not Enabled'], ['SPI write', 'Not Enabled'], ['SPI lock', 'Enabled'], ['TPM v2.0', 'Found'],
    ['TPM empty PCRs', 'Valid'], ['UEFI platform key', 'Valid'], ['UEFI secure boot', 'Enabled'],
  ],
  'HSI-2 Tests': [['Intel BootGuard', 'Enabled'], ['Intel BootGuard verified boot', 'Valid'], ['IOMMU', 'Enabled'], ['Platform debugging', 'Locked'], ['TPM PCR0 reconstruction', 'Valid']],
  'HSI-3 Tests': [['Pre-boot DMA protection', 'Enabled'], ['Suspend-to-idle', 'Enabled'], ['Suspend-to-ram', 'Enabled', true]],
  'HSI-4 Tests': [['Encrypted RAM', 'Not Supported', true]],
  'Runtime Tests': [['fwupd plugins', 'Untainted'], ['Linux kernel', 'Untainted'], ['Linux kernel lockdown', 'Enabled'], ['Linux swap', 'Not Encrypted', true]],
};

/** on_hsi_detail_button_clicked_cb: values start in the 52nd column, and "! Fail" two before it. */
export function securityReport(os: string, now: Date): string {
  const line = (label: string, value: string) => `  ${label}:`.padEnd(51) + value;
  const test = ([name, result, failed]: [string, string, true?]) => (failed ? `${line(name, '').slice(0, -2)}! Fail` : line(name, 'Pass')) + ` (${result})`;
  const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;
  return [
    'Device Security Report', '======================', '',
    'Report details', line('Date generated', date), line('fwupd version', '2.0.20'), '',
    'System details', line('Hardware model', 'Unknown Vendor Unknown Product'), line('Processor', CPU), line('OS', os), line('Security level', 'HSI:2! (v2.0.20)'), '',
    ...Object.entries(TESTS).flatMap(([title, tests]) => [title, ...tests.map(test), '']),
    'Host security events', '', 'For information on the contents of this report, see https://fwupd.github.io/hsi.html',
  ].join('\n');
}
