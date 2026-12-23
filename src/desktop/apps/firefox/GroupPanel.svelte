<svelte:options css="injected" />

<script lang="ts" module>
  let hints = 0; // "Tab group saved" shows three times (saveAndCloseGroup)
</script>

<script lang="ts">
  // The panel under a tab group's name (tabgroup-menu.mjs)
  import { onMount, tick } from 'svelte';
  import highlights from './icons/highlights.svg?url';
  import { COLORS, tint } from './group-colors';
  import Panel, { rows, type Item, type PanelProps } from './Panel.svelte';
  import { addTab, blank, closeGroup, copy, detach, tabsOf } from './session.svelte';

  let { anchor, b, act, name, onclose }: PanelProps = $props();
  const fresh = $derived(name === 'newgroup');
  // svelte-ignore state_referenced_locally
  const group = b.tabs.find((t) => t.group?.id === +anchor.dataset.group!)!.group!;
  const tabs = $derived(tabsOf(b, group));
  const links = $derived(tabs.filter((t) => /^https?:/.test(t.url)));
  let field = $state<HTMLInputElement>();
  let swatches = $state<HTMLElement>();

  const ungroup = () => tabs.forEach((t) => (t.group = undefined));
  function save(): void {
    closeGroup(b, group, true);
    if (hints++ < 3) act.saved(true);
  }
  /** Cancel and Escape take a new group apart. Every other way out keeps it. */
  function cancel(): void {
    if (fresh) ungroup();
    onclose();
  }
  const actions = $derived<Item[]>([
    { label: 'New tab in group', run: () => addTab(b, 'about:newtab', b.tabs.indexOf(tabs.at(-1)!) + 1, true, group) },
    { label: 'Move group to new window', disabled: tabs.length === b.tabs.length, run: () => detach(b, tabs[0], group) },
    { label: links.length === 1 ? 'Copy link in group' : `Copy ${links.length} links in group`, disabled: !links.length, run: () => copy(links.map((t) => t.url).join('\n')) },
    { label: 'Save and close group', disabled: tabs.every(blank), run: save },
    { label: 'Ungroup tabs', run: ungroup },
  ]);

  onMount(() => {
    const before = document.activeElement as HTMLElement | null;
    field!.focus();
    return () => void tick().then(() => document.activeElement === document.body && before?.isConnected && before.focus({ preventScroll: true }));
  });
  $effect(() => {
    if (!tabs.length) onclose();
  });
  function onkeydown(e: KeyboardEvent): void {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step && swatches!.contains(e.target as Node)) {
      e.preventDefault();
      group.color = COLORS[(COLORS.indexOf(group.color) + step + COLORS.length) % COLORS.length];
      void tick().then(() => swatches!.querySelector<HTMLElement>('[aria-checked=true]')!.focus());
    }
    if (e.key === 'Enter' && e.target === field) onclose();
  }
</script>

<Panel {anchor} {onclose} onescape={cancel} start width={350 / 14.6667} views={{ main: { body, bare: true } }} />

{#snippet body()}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="editor" {onkeydown}>
    {#if fresh}<h1>Create tab group</h1>{/if}
    <div class="swatches" role="radiogroup" aria-label="Tab group color" bind:this={swatches}>
      {#each COLORS as c (c)}
        {@const on = c === group.color}
        {@const title = c[0].toUpperCase() + c.slice(1)}
        <button class="swatch" role="radio" aria-checked={on} tabindex={on ? 0 : -1} {title} aria-label={title} style={tint(c)} onclick={(e) => ((group.color = c), e.currentTarget.focus())}><span></span></button>
      {/each}
    </div>
    <label class="field">{#if fresh}<span>Name</span>{/if}
      <input class="text" type="text" aria-label="Name" placeholder="Example: Shopping" spellcheck="false" autocomplete="off" bind:this={field} bind:value={group.name} />
    </label>
    {#if !fresh}
      {@render rows(actions, onclose)}
      <button class="item delete" onclick={() => (onclose(), closeGroup(b, group))}><span class="label">Delete group</span></button>
    {/if}
    <div class="line" role="separator"></div>
    <button class="btn quiet suggest"><span class="i" style:--i="url({highlights})"></span>{fresh ? 'Suggest more of my tabs' : 'Suggest more tabs for group'}</button>
    {#if fresh}
      <div class="foot">
        <button class="btn quiet" onclick={cancel}><u>C</u>ancel</button>
        <button class="btn" onclick={onclose}>Done</button>
      </div>
    {/if}
  </div>
{/snippet}

<style>
  .editor { padding: 14.6667px 7.3333px 8px; }
  h1 { margin: 0; padding: 3.6667px 8px 11px; font-size: inherit; font-weight: 600; line-height: 18px; }
  .swatches { display: flex; justify-content: space-between; margin: 0 8px; padding-bottom: 14.6667px; }
  .swatch { padding: 2px; border: 2px solid transparent; border-radius: 50%; background: none; }
  .swatch span { display: block; width: 20px; height: 20px; border-radius: 50%; background: var(--g); }
  .swatch:hover { border-color: color-mix(in srgb, currentColor 17%, transparent); }
  .swatch[aria-checked='true'] { border-color: var(--accent); }
  .field { display: block; margin: 0 8px 8px; }
  .field span { display: block; margin-bottom: 7.3333px; line-height: 18px; }
  .text {
    display: block; box-sizing: border-box; width: 100%; padding: 11px; border: 1px solid var(--check-border);
    border-radius: 12px; outline: none; background: light-dark(#fff, #171519); color: inherit; font: inherit; line-height: 18px;
  }
  .text:focus { border-color: transparent; outline: 2px solid var(--accent); outline-offset: -2px; }
  .text::selection { background: var(--accent); color: #fff; }
  .text::placeholder { color: inherit; opacity: .54; }
  .editor .delete { color: light-dark(#c52d4f, #ff8998); }
  .line { height: 1px; background: color-mix(in srgb, currentColor 25%, transparent); }
  .quiet { padding: 0 14.6667px; border: 1px solid; background: none; color: inherit; }
  .quiet:hover { background: color-mix(in srgb, currentColor 17%, transparent); }
  .quiet:active { background: color-mix(in srgb, currentColor 30%, transparent); }
  .suggest { display: flex; align-items: center; justify-content: center; gap: 7.3333px; width: calc(100% - 16px); margin: 11px 8px 0; color: var(--accent); }
  .foot { display: flex; justify-content: flex-end; gap: 7.3333px; margin: 18.3333px 8px 14.6667px; }
</style>
