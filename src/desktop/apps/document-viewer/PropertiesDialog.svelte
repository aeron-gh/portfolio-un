<svelte:options css="injected" />

<script lang="ts">
  import { basename, dirname } from '../../fs/vfs';
  import Dialog from '../adw/Dialog.svelte';
  import { formatSize } from '../files/format';
  import { facts, type Pdf } from './pdf';
  import { groups, type Group } from './properties';

  // PpsPropertiesWindow: a 500×600 dialog, its Document and Fonts pages under a wide view switcher.
  let { pdf, path, sym, onclose }: { pdf: Pdf; path: string; sym: (name: string) => string; onclose: () => void } = $props();

  let tab = $state<'document' | 'fonts'>('document');
  let rest = $state<Group[]>([]);
  $effect(() => {
    void facts(pdf).then((f) => (rest = groups(pdf.info, pdf.sizes.length, pdf.sizes[0], f.js, f.created, f.modified)));
  });
  const folder = $derived(dirname(path));
  const file: { title: string; value: string; copy?: string }[] = $derived([
    { title: 'Name', value: basename(path), copy: basename(path) },
    { title: 'Folder', value: basename(folder), copy: folder },
    { title: 'File Path', value: path, copy: path },
    { title: 'Size', value: formatSize(pdf.bytes).replace(' ', ' ') }, // g_format_size's no-break space
  ]);
  const copy = (text: string) => void navigator.clipboard?.writeText(text).catch(() => {});
  const showFolder = () => void import('../files/session.svelte').then((m) => m.showItems([path]));
</script>

{#snippet switcher()}
  <span class="switcher" role="tablist">
    {#each [['document', 'Document', 'document-properties-symbolic'], ['fonts', 'Fonts', 'font-x-generic-symbolic']] as const as [name, label, glyph] (name)}
      <!-- Its font list is not built yet: the tab is there as on Ubuntu. -->
      <button class="adw-button flat" role="tab" aria-selected={tab === name} aria-pressed={tab === name} onclick={() => name === 'document' && (tab = name)}>
        <span class="sym" style:--icon={`url(${sym(glyph)})`}></span><span>{label}</span>
      </button>
    {/each}
  </span>
{/snippet}

{#snippet row(r: { title: string; value: string; copy?: string })}
  <div class="adw-row property">
    <span class="titles"><span class="title">{r.title}</span><span class="value">{r.value}</span></span>
    {#if r.copy}
      <button class="adw-button flat image" aria-label="Copy to Clipboard" title="Copy to Clipboard" onclick={() => copy(r.copy!)}>
        <span class="sym" style:--icon={`url(${sym('edit-copy-symbolic')})`}></span>
      </button>
    {/if}
  </div>
{/snippet}

<Dialog title="Properties" width={500} height={600} header={switcher} {onclose}>
  <div class="page">
    <section class="adw-group">
      <div class="header">
        <h3 class="heading">File</h3>
        <span class="linked">
          <!-- Open With… asks for an app, which is not built yet: the button is there as on Ubuntu. -->
          <button class="adw-button flat image" aria-label="Open With…" title="Open With…">
            <span class="sym" style:--icon={`url(${sym('external-link-symbolic')})`}></span>
          </button>
          <button class="adw-button flat image" aria-label="Open File Location" title="Open File Location" onclick={showFolder}>
            <span class="sym" style:--icon={`url(${sym('folder-open-symbolic')})`}></span>
          </button>
        </span>
      </div>
      <div class="adw-boxed-list">{#each file as r (r.title)}{@render row(r)}{/each}</div>
    </section>
    {#each rest as g (g.title)}
      <section class="adw-group">
        <h3 class="heading">{g.title}</h3>
        <div class="adw-boxed-list">{#each g.rows as r (r.title)}{@render row(r)}{/each}</div>
      </section>
    {/each}
  </div>
</Dialog>

<style>
  /* viewswitcher, policy wide: 120px toggles 3px apart, an icon then a bold label 6px after it. */
  .switcher { display: flex; gap: 3px; }
  .switcher button { display: flex; align-items: center; justify-content: center; gap: 6px; min-width: 120px; min-height: 34px; padding: 2px 12px; font-weight: bold; }
  /* preferencespage: 24px 12px round its groups, 18px between them, held to 460px across by its clamp. */
  .page { flex: 1; overflow: auto; padding: 24px 12px; display: flex; flex-direction: column; gap: 24px; }
  .page > section { width: 100%; max-width: 460px; margin: 0 auto; }
  /* Measured on the real one: a title 18px high, 8px over its list and 8px under the group before it. */
  .heading { font-size: 1em; line-height: 18px; margin: 0 0 8px; }
  .page > section + section > .heading { margin-top: 8px; }
  .header { display: flex; align-items: center; min-height: 34px; } /* box.header.single-line */
  .header .heading { flex: 1; margin: 0; }
  .linked { display: flex; }
  /* row.property: the title small and dimmed, the value as body text. */
  .property .title { font-size: smaller; opacity: var(--dim-opacity, .55); }
  .property .value { overflow-wrap: anywhere; user-select: text; }
  .property > button { flex: none; }
</style>
