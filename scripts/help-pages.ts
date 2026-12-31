// One-time: turns the Ubuntu Desktop Guide into the files that Help shows, with Yelp's own stylesheets.
// The outputs are committed (public/help/). Needs: xsltproc.
// Unpack these packages of Ubuntu 26.04 into one folder: yelp, yelp-xsl, gnome-user-docs, ubuntu-docs.
// Run: bun scripts/help-pages.ts <that folder>
import { $ } from 'bun';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? '.');
/** A path inside the packages, whether they were unpacked together or each into its own folder. */
const at = (pkg: string, path: string) => (existsSync(join(root, pkg, path)) ? join(root, pkg, path) : join(root, path));
const OUT = 'public/help';
const tmp = mkdtempSync(join(tmpdir(), 'help-'));

// ---- the guide: GNOME's pages, with Ubuntu's own over them ----
const pages = join(tmp, 'pages');
for (const pkg of ['gnome-user-docs', 'ubuntu-docs']) cpSync(at(pkg, 'usr/share/help/C/gnome-help'), pages, { recursive: true });
const ids = readdirSync(pages).filter((f) => f.endsWith('.page')).map((f) => f.slice(0, -5)).sort();

// ---- Yelp's stylesheets; only its own two extensions are replaced ----
const xsl = at('yelp-xsl', 'usr/share/yelp-xsl');
const yelp = at('yelp', 'usr/share/yelp/xslt');
const cache = join(tmp, 'cache.xml');
writeFileSync(join(tmp, 'mal2html.xsl'), readFileSync(join(yelp, 'mal2html.xsl'), 'utf8').replace('/usr/share/yelp-xsl', xsl).replace('yelp:input()', `document('${cache}')`));
copyFileSync(join(yelp, 'yelp-common.xsl'), join(tmp, 'yelp-common.xsl'));
writeFileSync(join(tmp, 'page.xsl'), `<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:exsl="http://exslt.org/common" extension-element-prefixes="exsl" version="1.0">
  <xsl:import href="mal2html.xsl"/>
  <xsl:param name="out"/>
  <xsl:template name="html.output">
    <xsl:param name="node" select="."/>
    <exsl:document href="{$out}/{$node/@id}.html" method="html" encoding="UTF-8" indent="no"><xsl:call-template name="html.page"><xsl:with-param name="node" select="$node"/></xsl:call-template></exsl:document>
    <xsl:apply-templates mode="html.output.after.mode" select="$node"/>
  </xsl:template>
</xsl:stylesheet>`);
/** What Yelp keeps about a page (yelp-mallard-document.c): style, title, description and keywords. */
writeFileSync(join(tmp, 'about.xsl'), `<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:mal="http://projectmallard.org/1.0/" version="1.0">
  <xsl:output method="text" encoding="UTF-8"/>
  <xsl:template match="/"><xsl:value-of select="concat(mal:page/@id, '&#9;', mal:page/@style, '&#9;', normalize-space((mal:page/mal:info/mal:title[@type='text'] | mal:page/mal:title)[1]), '&#9;', normalize-space(mal:page/mal:info/mal:desc[1]), '&#9;', normalize-space(mal:page/mal:info/mal:keywords[1]), '&#10;')"/></xsl:template>
</xsl:stylesheet>`);
const files = ids.map((id) => join(pages, `${id}.page`));
writeFileSync(join(tmp, 'all.xml'), `<cache:cache xmlns:cache="http://projectmallard.org/cache/1.0/" xmlns="http://projectmallard.org/1.0/">${files.map((f) => `<page cache:href="file://${f}"/>`).join('')}</cache:cache>`);
/** mallard_page_data_walk: every page and section also gets a link title and a sort title. */
writeFileSync(join(tmp, 'titles.xsl'), `<xsl:stylesheet xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:mal="http://projectmallard.org/1.0/" version="1.0">
  <xsl:template match="@*|node()"><xsl:copy><xsl:apply-templates select="@*|node()"/></xsl:copy></xsl:template>
  <xsl:template match="mal:info"><xsl:copy><xsl:apply-templates select="@*|node()"/>
    <xsl:if test="not(mal:title[@type='link'][not(@role)])"><mal:title type="link"><xsl:copy-of select="../mal:title[1]/node()"/></mal:title></xsl:if>
    <xsl:if test="not(mal:title[@type='sort'])"><mal:title type="sort"><xsl:copy-of select="../mal:title[1]/node()"/></mal:title></xsl:if>
  </xsl:copy></xsl:template>
</xsl:stylesheet>`);
writeFileSync(join(tmp, 'plain.xml'), await $`xsltproc --nonet --xinclude ${xsl}/xslt/mallard/cache/mal-cache.xsl ${tmp}/all.xml`.text());
writeFileSync(cache, await $`xsltproc --nonet ${tmp}/titles.xsl ${tmp}/plain.xml`.text());

/** yelp_settings_constructed: what an Ubuntu 26.04 session answers to the guide's conditions. */
const TOKENS = 'action:install platform:ubuntu platform:ubuntu-26.04 platform:gnome-shell platform:gnome-3';

/** yelp-settings.c: libadwaita's view colours. */
async function transform(style: 'light' | 'dark', list: string[]) {
  const [bg, fg] = style === 'light' ? ['#FFFFFF', '#000000'] : ['#1E1E1E', '#FFFFFF'];
  const out = join(tmp, style);
  mkdirSync(out);
  const parts = Array.from({ length: 6 }, (_, i) => list.filter((_f, k) => k % 6 === i)).filter((p) => p.length);
  await Promise.all(parts.map((p) => $`xsltproc --nonet --xinclude --stringparam out ${out} --stringparam color.bg ${bg} --stringparam color.fg ${fg} --stringparam mal.if.custom ${TOKENS} ${tmp}/page.xsl ${p}`.quiet()));
  return (id: string) => readFileSync(join(out, `${id}.html`), 'utf8');
}
const [light, dark, about] = await Promise.all([transform('light', files), transform('dark', [join(pages, 'index.page')]), $`xsltproc --nonet --xinclude ${tmp}/about.xsl ${files}`.text()]);

// ---- the pages ----
const between = (s: string, a: string, b: string) => s.slice(s.indexOf(a) + a.length, s.lastIndexOf(b));
/** Runs of blanks draw as one, except in <pre>. */
const squeeze = (html: string) => html.split(/(<pre[\s\S]*?<\/pre>)/).map((s, i) => (i % 2 ? s : s.replace(/[ \t\r\n]+/g, ' '))).join('');
const ICONS = ['video', 'task', 'tip', 'problem', 'ui'];
const book: Record<string, { title: string; desc?: string; keywords?: string; icon?: string; html: string }> = {};
for (const line of about.trim().split('\n')) {
  const [id, style, title, desc, keywords] = line.split('\t');
  const html = squeeze(between(light(id), '<body>', '</body>')).replaceAll('</img>', '');
  book[id] = { title, desc: desc || undefined, keywords: keywords || undefined, icon: style.split(' ').find((s) => ICONS.includes(s)), html };
}
const all = Object.values(book).map((p) => p.html).join('\n');

// ---- the figures they use ----
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'figures'), { recursive: true });
for (const f of new Set([...all.matchAll(/src="figures\/([^"]+)"/g)].map((m) => m[1]))) copyFileSync(join(pages, 'figures', f), join(OUT, 'figures', f));

// ---- one stylesheet for both styles: where a colour differs, a variable ----
const sheet = (html: string) => between(html, '<style', '</style>').replace(/^[^>]*>/, '').replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&amp;', '&');
const COLOR = /#[0-9a-fA-F]{6}\b|rgb\([^)]*\)/g;
const [a, b] = [sheet(light('index')), sheet(dark('index'))];
const [ca, cb] = [a.match(COLOR) ?? [], b.match(COLOR) ?? []];
if (a.replace(COLOR, '') !== b.replace(COLOR, '')) throw new Error('light and dark differ in more than colours');
const names = new Map<string, string>();
let n = 0;
const css = a.replace(COLOR, () => {
  const pair = `${ca[n]} ${cb[n++]}`;
  if (!names.has(pair)) names.set(pair, `--h${names.size}`);
  return `var(${names.get(pair)})`;
});
const palette = (i: 0 | 1) => [...names].map(([pair, name]) => `${name}:${pair.split(/ (?=#|rgb)/)[i]}`).join(';');

/** Rules for things the guide does not have (code colours, video, side bars) are left out. */
const used = new Set([...all.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(' ')));
for (const c of ['ui-expander-c', 'ui-expander-e', 'figure-zoomed', 'yelp-hash-highlight', 'linkdiv']) used.add(c); // page.js and the search add these
const wanted = (sel: string) => [...sel.matchAll(/\.([\w-]+)/g)].every((m) => used.has(m[1])) && !/^\s*(html|audio|video|aside|mjx|math)\b/.test(sel);
function rules(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; ) {
    const open = text.indexOf('{', i);
    if (open < 0) break;
    let end = open + 1;
    for (let depth = 1; depth; end++) depth += text[end] === '{' ? 1 : text[end] === '}' ? -1 : 0;
    const [head, body] = [text.slice(i, open).trim().replace(/\s+/g, ' '), text.slice(open + 1, end - 1)];
    i = end;
    // WebKit keeps line heights in whole pixels of the screen
    if (head.startsWith('@media')) {
      const inner = rules(body); // the window is the screen here
      if (inner && !head.includes('print')) out += `@container ${head.replace(/^@media (only screen and )?/, '')}{${inner}}`;
    } else if (head.startsWith('@keyframes')) out += `${head}{${body.replace(/\s+/g, ' ').trim()}}`;
    else {
      const keep = head.split(',').filter(wanted).map((s) => s.trim().replace(/^body\b/, '.body')).join(',');
      if (keep && body.trim()) out += `${keep}{${body.trim().replace(/\s*\n\s*/g, '').replace(/;$/, '').replaceAll('100vh', '100cqh').replaceAll('monospace,monospace', 'var(--mono)').replace(/line-height:\s*([\d.]+em)/g, 'line-height:round(down,$1,1px / var(--zoom))')}}`;
    }
  }
  return out;
}
const style = `.body{${palette(0)}}:host(.dark) .body{${palette(1)}}${rules(css)}`;

writeFileSync(join(OUT, 'pages.json'), JSON.stringify({ style, pages: book }));
rmSync(tmp, { recursive: true });
console.log(`${ids.length} pages, ${readdirSync(join(OUT, 'figures')).length} figures, ${style.length} bytes of CSS, ${names.size} colours`);
