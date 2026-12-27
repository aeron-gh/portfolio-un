import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';
import ts from 'typescript';

/** What TypeScript calls a name that is nowhere declared: Cannot find name, … Did you mean, and no value for { name }. */
const UNKNOWN = [2304, 2552, 18004];

/** Every name used in these compiled files that nothing declares. */
function unknownNames(sources: Map<string, string>): string[] {
  const options: ts.CompilerOptions = {
    allowJs: true, checkJs: true, noEmit: true, noResolve: true, types: [],
    target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, lib: ['lib.esnext.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  };
  const host = ts.createCompilerHost(options);
  const { getSourceFile, fileExists } = host;
  host.getSourceFile = (name, version) => (sources.has(name) ? ts.createSourceFile(name, sources.get(name)!, version, true) : getSourceFile(name, version));
  host.fileExists = (name) => sources.has(name) || fileExists(name);
  const program = ts.createProgram([...sources.keys()], options, host);
  return [...sources.keys()].flatMap((name) =>
    program.getSemanticDiagnostics(program.getSourceFile(name)).filter((d) => UNKNOWN.includes(d.code))
      .map((d) => `${name.slice(1, -3)}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`));
}
const compiled = (name: string, source: string): [string, string] => [`/${name}.js`, compile(source, { filename: name, generate: 'client' }).js.code];

test('every name a .svelte file uses is declared, which astro check does not look at', () => {
  const files = (readdirSync('src/desktop', { recursive: true }) as string[]).filter((f) => f.endsWith('.svelte'));
  expect(files.length).toBeGreaterThan(200);
  expect(unknownNames(new Map(files.map((f) => compiled(f, readFileSync(`src/desktop/${f}`, 'utf8')))))).toEqual([]);
}, 60_000);

test('a name that is gone is found', () => {
  expect(unknownNames(new Map([compiled('A.svelte', '<script lang="ts">let n = $state(1); const all = $derived(gone.length + n);</script>{all}')]))).toEqual(["A.svelte: Cannot find name 'gone'."]);
});
