import { describe, expect, test } from 'bun:test';
import { failure, hostOf, isEmail, isReady, PROVIDERS } from '../../src/desktop/apps/settings/providers';

describe('Online Accounts', () => {
  test('an address has something on each side of its first @', () => {
    for (const a of ['a@b', 'user@EXAMPLE.COM', 'a@@']) expect(isEmail(a)).toBe(true);
    for (const a of ['', 'a', '@b', 'a@']) expect(isEmail(a)).toBe(false);
  });
  test('a server needs no scheme, but one that is not for the web is refused', () => {
    expect(hostOf('example.com')).toBe('example.com');
    expect(hostOf('192.168.0.82:8080/cloud')).toBe('192.168.0.82');
    expect(hostOf('davs://me@example.com:443/x?y')).toBe('example.com');
    expect(hostOf('HTTP://[::1]:80')).toBe('[::1]');
    for (const s of ['', 'ftp://example.com', 'https://', 'https:example.com', 'http://a:99999', 'http://a:x']) expect(hostOf(s)).toBeUndefined();
  });
  test('a name with a port and no scheme counts as a scheme, as in GLib', () => {
    expect(hostOf('example.com:8080')).toBeUndefined();
  });
  test('Sign In of the email window: a sending server takes a name and a password, or neither', () => {
    const imap = { imapServer: 'a', imapUser: 'b', imapPassword: 'c', smtpServer: '', smtpUser: '', smtpPassword: '' };
    expect(isReady('email', imap)).toBe(true);
    expect(isReady('email', { ...imap, imapUser: '' })).toBe(false);
    expect(isReady('email', { ...imap, smtpServer: 'd' })).toBe(true);
    expect(isReady('email', { ...imap, smtpServer: 'd', smtpUser: 'e' })).toBe(false);
    expect(isReady('email', { ...imap, smtpUser: 'e' })).toBe(true);
    expect(isReady('email', { ...imap, smtpServer: 'd', smtpUser: 'e', smtpPassword: 'f' })).toBe(true);
  });
  test('Sign In of the other forms', () => {
    const all = { email: 'a@b', password: 'p', user: 'u', server: 'example.com', principal: 'u@R' };
    for (const id of ['exchange', 'webdav', 'kerberos']) expect(isReady(id, all)).toBe(true);
    for (const field of ['email', 'password', 'user', 'server']) expect(isReady('exchange', { ...all, [field]: '' })).toBe(false);
    for (const field of ['password', 'user', 'server']) expect(isReady('webdav', { ...all, [field]: '' })).toBe(false);
    expect(isReady('owncloud', all)).toBe(false); // its server would have to answer first
  });
  test('each window that has a Sign In names the server it did not find', () => {
    expect(failure('kerberos', { principal: 'me@EXAMPLE.COM' })).toBe('Cannot find KDC for realm "EXAMPLE.COM"');
    expect(failure('email', { imapServer: 'imap.x.y' })).toBe('IMAP: Error resolving “imap.x.y”: Name or service not known');
    expect(failure('webdav', { server: 'https://x.y/dav' })).toBe('Error resolving “x.y”: Name or service not known');
    expect(PROVIDERS.map((p) => p.name)).toEqual(['Google', 'Microsoft 365', 'Microsoft Exchange', 'Nextcloud', 'Email Server', 'Calendar, Contacts and Files', 'Enterprise Authentication']);
  });
});
