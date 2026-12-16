<script lang="ts">
  import { icon } from '../../icons';
  import { dirname, basename } from '../../fs/vfs';
  import ComboRow from '../adw/ComboRow.svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import { NEWLINE_NAMES, statistics, type Doc, type Indent, type Newline } from './document';
  import { ENCODINGS, languageName, languageOf } from './languages';

  // EditorPropertiesPanel (editor-properties-panel.ui): an AdwPreferencesPage in the window's end sidebar.
  // Document Type runs the window's page.change-language, which opens the dialog over the window.
  let { doc, indent = $bindable(), onchangelanguage }: { doc: Doc; indent: Indent; onchangelanguage: () => void } = $props();

  const NEWLINES = Object.keys(NEWLINE_NAMES) as Newline[];

  let page = $state<HTMLElement>();
  const stats = $derived(statistics(doc.text));
  const showFolder = () => doc.path && void import('../files/session.svelte').then((m) => m.showItems([doc.path!]));
  // Indent width -1 follows the tab width (notify_indent_width_prop). Both adjustments run 1…32.
  const value = (key: 'tabWidth' | 'indentWidth') => (key === 'indentWidth' && indent.indentWidth < 1 ? indent.tabWidth : indent[key]);
  const spin = (key: 'tabWidth' | 'indentWidth', by: number) => (indent[key] = Math.min(32, Math.max(1, value(key) + by)));
</script>

{#snippet property(title: string, value: string | number)}
  <div class="adw-row property"><span class="titles"><span class="title">{title}</span><span class="value">{value}</span></span></div>
{/snippet}
{#snippet spinRow(title: string, key: 'tabWidth' | 'indentWidth')}
  <div class="adw-row" role="group" aria-label={title}>
    <span class="titles">{title}</span>
    <span class="number">{value(key)}</span>
    <button class="adw-button circular" aria-label="Decrease" disabled={value(key) <= 1} onclick={() => spin(key, -1)}><span class="sym" style:--icon={`url(${icon('value-decrease-symbolic')})`}></span></button>
    <button class="adw-button circular" aria-label="Increase" disabled={value(key) >= 32} onclick={() => spin(key, 1)}><span class="sym" style:--icon={`url(${icon('value-increase-symbolic')})`}></span></button>
  </div>
{/snippet}

<aside class="panel" aria-label="Document Properties">
  <div class="page" bind:this={page}>
    <div class="adw-boxed-list">
      {@render property('File Name', doc.path ? basename(doc.path) : '—')}
      <button class="adw-row activatable property" title="Open in File Manager" disabled={!doc.path} onclick={showFolder}>
        <span class="titles"><span class="title">Location</span><span class="value">{doc.path ? dirname(doc.path) : 'Draft'}</span></span>
        <span class="sym" style:--icon={`url(${icon('document-open-symbolic')})`}></span>
      </button>
      <button class="adw-row activatable property" title="Change Document Type" onclick={onchangelanguage}>
        <span class="titles"><span class="title">Document Type</span><span class="value">{languageName(languageOf(doc))}</span></span>
        <span class="sym" style:--icon={`url(${icon('go-next-symbolic')})`}></span>
      </button>
      <ComboRow title="Encoding" items={ENCODINGS} search
        bind:selected={() => ENCODINGS.indexOf(doc.encoding ?? 'Unicode (UTF-8)'), (i) => (doc.encoding = ENCODINGS[i])} />
      <ComboRow title="Line Feed" items={Object.values(NEWLINE_NAMES)}
        bind:selected={() => NEWLINES.indexOf(doc.newline), (i) => (doc.newline = NEWLINES[i])} />
    </div>
    <div class="adw-boxed-list">
      <label class="adw-row">
        <span class="titles">Auto Indentation</span>
        <input class="switch" type="checkbox" role="switch" bind:checked={indent.auto} />
      </label>
      <ComboRow title="Character" items={['Space', 'Tab']} bind:selected={() => (indent.spaces ? 0 : 1), (i) => (indent.spaces = i === 0)} />
      {@render spinRow('Spaces Per Tab', 'tabWidth')}
      {@render spinRow('Spaces Per Indent', 'indentWidth')}
    </div>
    <section class="adw-group">
      <h3 class="heading">Statistics</h3>
      <div class="adw-boxed-list">
        {@render property('Lines', stats.lines)}
        {@render property('Words', stats.words)}
        {@render property('Characters, No Spaces', stats.printable)}
        {@render property('All Characters', stats.chars)}
      </div>
    </section>
  </div>
  <Scrollbar target={page} />
</aside>

<style>
  /* AdwOverlaySplitView sidebar: min-sidebar-width 350 beats the 280 maximum. */
  .panel { position: relative; flex: none; display: flex; width: 350px; border-left: 1px solid var(--adw-sidebar-border);
    background: var(--adw-sidebar-bg); color: var(--adw-sidebar-fg); }
  /* AdwPreferencesPage: a clamp with 24px above and below, 12px at the sides, the groups 24px apart. */
  .page { flex: 1; display: flex; flex-direction: column; gap: 24px; padding: 24px 12px 24px 11px; overflow-y: auto; scrollbar-width: none; }
  .titles { flex: 1; min-width: 0; }
  /* row.property: the title small and dimmed, the value as body text. */
  .property .titles { display: flex; flex-direction: column; gap: 3px; margin: 6px 0; }
  .property .title { font-size: smaller; opacity: .55; }
  .property .value { overflow-wrap: anywhere; user-select: text; }
  /* An insensitive row dims its title and icon. The subtitle keeps its colour, as in the real panel. */
  .property:disabled { opacity: 1; }
  .property:disabled .title { opacity: .28; }
  .property:disabled .sym { opacity: .5; }
  /* row.spin spinbutton: text min-width 28 + 6px padding, buttons 30px circles with 2px side margins. */
  .number { box-sizing: content-box; min-width: 28px; padding: 0 6px; text-align: right; }
  .circular { width: 30px; min-width: 30px; height: 30px; min-height: 30px; margin: 0 2px; padding: 0; }
  .switch {
    appearance: none; flex: none; display: flex; width: 46px; height: 26px; padding: 3px; margin: 0; border-radius: 14px;
    background: color-mix(in srgb, currentColor 15%, transparent); transition: background-color 200ms var(--ease);
  }
  .switch::before { content: ''; width: 20px; height: 20px; border-radius: 50%; background: white; box-shadow: 0 2px 4px rgb(0 0 6 / 20%); transition: translate 200ms var(--ease); }
  .switch:checked { background: var(--accent); }
  .switch:checked::before { translate: 20px 0; }
</style>
