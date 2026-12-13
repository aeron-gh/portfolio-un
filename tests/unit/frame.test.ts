import { describe, expect, test } from 'bun:test';
import { mayFrame, readHead } from '../../worker/frame';

const ME = 'https://mraeron.tech';
const may = (h: Record<string, string>, site = 'https://example.com/a') => mayFrame(new Headers(h), ME, site);

describe('X-Frame-Options follows the HTML standard', () => {
  test('no header, or a value browsers ignore, lets the page in', () => {
    expect(may({})).toBe(true);
    expect(may({ 'x-frame-options': 'ALLOW-FROM https://mraeron.tech' })).toBe(true);
  });

  test('DENY and SAMEORIGIN keep another site out, in any case', () => {
    expect(may({ 'x-frame-options': 'DENY' })).toBe(false);
    expect(may({ 'x-frame-options': 'sameorigin' })).toBe(false);
    expect(mayFrame(new Headers({ 'x-frame-options': 'SAMEORIGIN' }), ME, `${ME}/docs/`)).toBe(true);
  });

  test('two different values block only when one is a known keyword', () => {
    expect(may({ 'x-frame-options': 'SAMEORIGIN, SAMEORIGIN' })).toBe(false);
    expect(may({ 'x-frame-options': 'DENY, ALLOWALL' })).toBe(false);
    expect(may({ 'x-frame-options': 'foo, bar' })).toBe(true);
  });

  test('a CSP frame-ancestors directive makes the browser skip X-Frame-Options', () => {
    expect(may({ 'x-frame-options': 'DENY', 'content-security-policy': 'frame-ancestors *' })).toBe(true);
  });
});

describe('CSP frame-ancestors follows CSP Level 3', () => {
  const csp = (v: string, site?: string) => may({ 'content-security-policy': v }, site);

  test("'none' and an empty list block, but 'none' among other sources is ignored", () => {
    expect(csp("frame-ancestors 'none'")).toBe(false);
    expect(csp('frame-ancestors')).toBe(false);
    expect(csp("frame-ancestors 'none' https://mraeron.tech")).toBe(true);
  });

  test("* allows us, 'self' only the site itself", () => {
    expect(csp('frame-ancestors *')).toBe(true);
    expect(csp("frame-ancestors 'self'")).toBe(false);
    expect(csp("frame-ancestors 'self'", `${ME}/x`)).toBe(true);
  });

  test('host sources match by scheme, host and port', () => {
    expect(csp('frame-ancestors mraeron.tech')).toBe(true);
    expect(csp('frame-ancestors https://mraeron.tech')).toBe(true);
    expect(csp('frame-ancestors http://mraeron.tech')).toBe(true);
    expect(csp('frame-ancestors https://mraeron.tech:443')).toBe(true);
    expect(csp('frame-ancestors https://mraeron.tech:8443')).toBe(false);
    expect(csp('frame-ancestors https://mraeron.tech:*')).toBe(true);
    expect(csp('frame-ancestors *.mraeron.tech')).toBe(false);
    expect(csp('frame-ancestors https://other.tech')).toBe(false);
    expect(mayFrame(new Headers({ 'content-security-policy': 'frame-ancestors *.mraeron.tech' }), 'https://www.mraeron.tech', 'https://a.com/')).toBe(true);
  });

  test('scheme sources match the scheme, and http, ws and wss also allow https', () => {
    expect(csp('frame-ancestors https:')).toBe(true);
    expect(csp('frame-ancestors http:')).toBe(true);
    expect(csp('frame-ancestors wss:')).toBe(true);
    expect(csp('frame-ancestors ftp:')).toBe(false);
  });

  test('every policy must allow it, and only the first frame-ancestors in a policy counts', () => {
    expect(csp('frame-ancestors *, frame-ancestors https://other.tech')).toBe(false);
    expect(csp("frame-ancestors *; frame-ancestors 'none'")).toBe(true);
    expect(may({ 'content-security-policy-report-only': "frame-ancestors 'none'" })).toBe(true);
  });

  test('keywords that mean nothing here match nothing', () => {
    expect(csp("frame-ancestors 'unsafe-inline' 'nonce-abc'")).toBe(false);
  });
});

describe('the headers real sites sent on 2026-12-13', () => {
  test('GitHub, LinkedIn and Google refuse, Wikipedia allows', () => {
    expect(may({ 'content-security-policy': "default-src 'none'; frame-ancestors 'none'", 'x-frame-options': 'deny' })).toBe(false);
    expect(may({ 'content-security-policy': "frame-ancestors 'self' *.www.linkedin.com:*", 'x-frame-options': 'sameorigin' })).toBe(false);
    expect(may({ 'x-frame-options': 'SAMEORIGIN' })).toBe(false);
    expect(may({ 'content-type': 'text/html; charset=UTF-8' })).toBe(true);
  });
});

describe('readHead takes what Firefox shows on the tab', () => {
  const base = 'https://example.com/a/b.html';

  test('the title is decoded, stripped and collapsed', () => {
    const html = '<html><head><title>\n  Tom &amp; Jerry&#33;  &#x263A; &nbsp;x\t</title></head></html>';
    expect(readHead(html, base).title).toBe('Tom & Jerry! ☺  x');
  });

  test('a title inside an svg in the body is not the page title', () => {
    expect(readHead('<head></head><body><svg><title>Logo</title></svg></body>', base).title).toBe('');
  });

  test('the first icon link wins, resolved against the page and its <base>', () => {
    expect(readHead('<link rel="stylesheet" href="s.css"><link rel="shortcut icon" href="/i.ico">', base).icon).toBe('https://example.com/i.ico');
    expect(readHead("<link href=i.png rel='icon' sizes=16x16>", base).icon).toBe('https://example.com/a/i.png');
    expect(readHead('<base href="https://cdn.example.com/x/"><link rel=icon href="i.svg">', base).icon).toBe('https://cdn.example.com/x/i.svg');
  });

  test('without an icon link the site root favicon.ico is tried', () => {
    expect(readHead('<title>t</title>', base).icon).toBe('https://example.com/favicon.ico');
  });
});
