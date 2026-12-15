import { expect, test } from 'bun:test';
import { isSupported, mountError, schemeOf } from '../../src/desktop/apps/files/network';

test('the scheme is read as GLib reads it, in lower case', () => {
  expect(schemeOf('SMB://host/share')).toBe('smb');
  expect(schemeOf('dav+sd://x')).toBe('dav+sd');
  expect(schemeOf('192.168.0.1')).toBeNull();
  expect(schemeOf('1ftp://x')).toBeNull();
});

test('Connect only takes what gvfs mounts and the bar allows', () => {
  expect(isSupported('smb')).toBe(true);
  expect(isSupported('sftp')).toBe(true);
  expect(isSupported('http')).toBe(false); // gvfs has it, the bar turns it away
  expect(isSupported('foo')).toBe(false);
  expect(isSupported(null)).toBe(false);
});

test('each backend fails the way the real one does with no route', () => {
  expect(mountError('smb://192.0.2.1/share')).toBe('Failed to mount Windows share: Network is unreachable');
  expect(mountError('ftp://192.0.2.1')).toBe('Could not connect to 192.0.2.1: Network is unreachable');
  expect(mountError('davs://files.example.org/dav')).toBe('Could not connect to files.example.org: Network is unreachable');
  expect(mountError('nfs://192.0.2.1/x')).toBe('Mount point does not exist');
  expect(mountError('ssh://192.0.2.1')).toBe('Connection failed');
});
