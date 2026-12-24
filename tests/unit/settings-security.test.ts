import { describe, expect, test } from 'bun:test';
import { fieldsOf, HIDDEN_KINDS, isSecure, KINDS, wrongIn, type Kind, type Values } from '../../src/desktop/apps/settings/security';

const labels = (kind: Kind, values: Values = {}) => fieldsOf({ kind, values }).map((f) => f.label);
const wrong = (kind: Kind, values: Values = {}) => wrongIn(fieldsOf({ kind, values }));

describe('Wi-Fi security', () => {
  test('the fields of each kind', () => {
    expect(labels('none')).toEqual([]);
    expect(labels('wpa')).toEqual(['Password', 'Show password']);
    expect(labels('wep-key')).toEqual(['Key', 'Show key', 'WEP index', 'Authentication']);
    expect(labels('leap')).toEqual(['Username', 'Password', 'Show password']);
    // as in the hidden network window of the real app
    expect(labels('enterprise')).toEqual([
      'Authentication', 'Identity', 'Domain', 'CA certificate', 'CA certificate password', 'Show passwords', 'No CA certificate is required',
      'User certificate', 'User certificate password', 'User private key', 'User key password', 'Show passwords',
    ]);
  });

  test('a password is long enough, or asked for every time', () => {
    expect(wrong('wpa')).toEqual(['wpa/password']);
    expect(wrong('wpa', { 'wpa/password': '1234567' })).toEqual(['wpa/password']);
    expect(isSecure({ kind: 'wpa', values: { 'wpa/password': '12345678' } })).toBe(true);
    expect(isSecure({ kind: 'wpa', values: { 'wpa/password:store': 'ask' } })).toBe(true);
    expect(isSecure({ kind: 'sae', values: { 'sae/password': 'x' } })).toBe(true);
    for (const key of ['abcde', '0123456789', 'thirteenchars', '0'.repeat(26)]) expect(wrong('wep-key', { 'wep-key/password': key })).toEqual([]);
    for (const key of ['', 'abcd', 'tencharsxx', '0'.repeat(27)]) expect(wrong('wep-key', { 'wep-key/password': key })).toHaveLength(1);
  });

  test('a login marks both of its fields, TLS only the first wrong one', () => {
    expect(wrong('leap')).toEqual(['leap/username', 'leap/password']);
    expect(wrong('enterprise')).toEqual(['enterprise/TLS/identity']);
    // A missing certificate holds Connect back but is not marked.
    const named = { 'enterprise/TLS/identity': 'me' };
    expect(wrong('enterprise', named)).toEqual([]);
    expect(isSecure({ kind: 'enterprise', values: named })).toBe(false);
  });

  test('Tunneled TLS works without a CA certificate, FAST needs a PAC file or leave to fetch one', () => {
    const m = 'enterprise/Tunneled TLS/';
    const ttls: Values = { 'enterprise/method': 'Tunneled TLS', [`${m}username`]: 'me', [`${m}password`]: 'x' };
    expect(isSecure({ kind: 'enterprise', values: ttls })).toBe(false);
    expect(isSecure({ kind: 'enterprise', values: { ...ttls, [`${m}no-ca`]: 'on' } })).toBe(true);
    const f = 'enterprise/FAST/';
    const fast: Values = { 'enterprise/method': 'FAST', [`${f}username`]: 'me', [`${f}password`]: 'x' };
    expect(isSecure({ kind: 'enterprise', values: fast })).toBe(true);
    expect(wrong('enterprise', { ...fast, [`${f}provision`]: 'off' })).toEqual([`${f}pac`]);
  });

  test('PEAP has no storage icon on its CA password, Tunneled TLS has one', () => {
    const bare = (method: string) => fieldsOf({ kind: 'enterprise', values: { 'enterprise/method': method } }).find((f) => f.id.endsWith('ca-cert-password'))?.bare;
    expect(bare('Protected EAP (PEAP)')).toBe(true);
    expect(bare('Tunneled TLS')).toBe(false);
  });

  test('every kind the hidden network window offers is known, and ids are never used twice', () => {
    for (const kind of HIDDEN_KINDS) expect(KINDS[kind]).toBeTruthy();
    for (const kind of Object.keys(KINDS) as Kind[])
      for (const method of ['TLS', 'LEAP', 'PWD', 'FAST', 'Tunneled TLS', 'Protected EAP (PEAP)']) {
        const ids = fieldsOf({ kind, values: { [`${kind}/method`]: method } }).map((f) => f.id);
        expect(new Set(ids).size).toBe(ids.length);
      }
  });
});
