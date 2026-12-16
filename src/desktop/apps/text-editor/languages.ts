import type { Doc } from './document';

// GtkSourceView 5.18's shown languages, in the language manager's order.
const LIST = `ABNF|ActionScript|Ada|ANS-Forth94=ansforth94|AsciiDoc|ASP|Astro|Automake|awk|BennuGD|BibTeX|Blueprint
Bluespec SystemVerilog=bluespec|Boo|C|C#=c-sharp|C++=cpp|CG Shader Language=cg|ChangeLog|C++ Header=cpphdr|CMake
C/ObjC Header=chdr|COBOL|Common Lisp=commonlisp|CSS|CSV|CUDA|D|Dart|.desktop=desktop|Diff|Django Template=dtl
DocBook|Dockerfile=docker|DOS Batch=dosbatch|DPatch|DTD|Eiffel|Elixir|ERB|ERB (HTML)=erb-html
ERB (JavaScript)=erb-js|Erlang|F#=fsharp|FCL|Fish|Fluent=ftl|Forth|Fortran 95=fortran|GAP|GDB Log=gdb-log|GDScript
Genie|gettext translation=gettext-translation|Go|Gradle|Graphviz Dot=dot|Groff|Groovy|GtkRC|Haskell|Haxe|HTML|IDL
IDL/PV-WAVE/GDL=idl-exelis|ImageJ|.ini=ini|J|Jade|Java|JavaScript=js|JSON|JSX|Julia|Kotlin|LaTeX|Lean|Less|Lex
libtool|Literate Haskell=haskell-literate|LLVM IR=llvm|logcat|Logtalk|Lua|m4|Makefile|Mallard|Markdown|Matlab|Maxima
MediaWiki|Meson|Modelica|MXML|Nemerle|NetRexx|Nix|NSIS|Objective-C=objc|Objective-J=objj|OCaml|OCL|Octave|OOC|Opal
OpenCL|OpenGL Shading Language=glsl|Pascal|Perl|PHP|Pig|pkg-config=pkgconfig|PowerShell|Prolog|Protobuf=proto|Puppet
Python=python3|Python 2=python|R|Reason=reasonml|reStructuredText=rst|RPM spec=rpmspec|Ruby|Rust|Scala|Scheme|Scilab
SCSS|sh|Solidity|SPARQL|SPICE|SQL|Standard ML=sml|STAR|Sweave|Swift|SystemVerilog|Tcl|Tera Template=tera|Terraform
testv1|Texinfo|Thrift|todo.txt=todotxt|TOML|Twig|txt2tags=t2t|TypeScript|TypeScript JSX=typescript-jsx|Vala
VB.NET=vbnet|Verilog|VHDL|Wren|XML|XSLT|Yacc|YAML|YARA|Zig`;

export type Language = { id: string; name: string };
export const LANGUAGES: Language[] = LIST.split(/[|\n]/).map((entry) => {
  const [name, id = name.toLowerCase()] = entry.split('='); // "Name=id" where the id is not the name lowercased
  return { id, name };
});

/** editor-language-row.c: the row with no language is Plain Text. */
export const languageName = (id: string | null) => LANGUAGES.find((l) => l.id === id)?.name ?? 'Plain Text';

/** gtk_source_language_manager_guess_language with markdown.lang's globs. */
// ponytail: Markdown is the only language drawn here, so other globs come with their highlighting.
export const guessLanguage = (path: string | null) => (/\.(md|mkd|markdown)$/i.test(path ?? '') ? 'markdown' : null);

/** The document's language: the one chosen, else the guess from its name. */
export const languageOf = (doc: Doc) => (doc.language === undefined ? guessLanguage(doc.path) : doc.language);

/** editor_session_list_recent_syntaxes: open documents' languages, then recent files' guesses, least used first. */
export function recentLanguages(open: (string | null)[], recent: string[]): string[] {
  const counts = new Map<string, number>();
  for (const id of [...open, ...recent.map(guessLanguage)]) if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].sort((a, b) => a[1] - b[1]).map(([id]) => id);
}

/** editor-encoding-model.c: GtkSourceView's encodings as "Name (CHARSET)", sorted by name. */
export const ENCODINGS = `Arabic (ISO-8859-6)|Arabic (IBM864)|Arabic (WINDOWS-1256)|Armenian (ARMSCII-8)|Baltic (ISO-8859-4)
Baltic (ISO-8859-13)|Baltic (WINDOWS-1257)|Celtic (ISO-8859-14)|Central European (ISO-8859-2)
Central European (IBM852)|Central European (WINDOWS-1250)|Chinese Simplified (GB18030)|Chinese Simplified (GB2312)
Chinese Simplified (GBK)|Chinese Traditional (BIG5)|Chinese Traditional (BIG5-HKSCS)|Chinese Traditional (EUC-TW)
Cyrillic (ISO-8859-5)|Cyrillic (IBM855)|Cyrillic (ISO-IR-111)|Cyrillic (KOI8R)|Cyrillic (KOI8-R)
Cyrillic (WINDOWS-1251)|Cyrillic/Russian (CP866)|Cyrillic/Ukrainian (KOI8U)|Georgian (GEORGIAN-ACADEMY)
Greek (ISO-8859-7)|Greek (WINDOWS-1253)|Hebrew (IBM862)|Hebrew (WINDOWS-1255)|Hebrew Visual (ISO-8859-8)
Japanese (EUC-JP)|Japanese (EUC-JP-MS)|Japanese (CP932)|Japanese (ISO-2022-JP)|Japanese (SHIFT_JIS)|Korean (EUC-KR)
Korean (ISO-2022-KR)|Korean (JOHAB)|Korean (UHC)|Nordic (ISO-8859-10)|Romanian (ISO-8859-16)
South European (ISO-8859-3)|Thai (TIS-620)|Turkish (ISO-8859-9)|Turkish (IBM857)|Turkish (WINDOWS-1254)
Unicode (UTF-8)|Unicode (UTF-7)|Unicode (UTF-16)|Unicode (UTF-16BE)|Unicode (UTF-16LE)|Unicode (UTF-32)
Unicode (UCS-2)|Unicode (UCS-4)|Vietnamese (TCVN)|Vietnamese (VISCII)|Vietnamese (WINDOWS-1258)|Western (ISO-8859-1)
Western (ISO-8859-15)|Western (IBM850)|Western (WINDOWS-1252)`.split(/[|\n]/);
