<svelte:options css="injected" />

<script lang="ts">
  // The rows under the address bar (UrlbarView.mjs, view-nova.css)
  import openTabs from './icons/open-tabs.svg?url';
  import type { Result } from './session.svelte';

  let { rows, selected, words, onpick }: { rows: Result[]; selected: number; words: string; onpick: (row: Result) => void } = $props();
  const typed = $derived(words.trim().replace(/^\w+:\/\//, ''));
  const found = $derived(typed && new RegExp(`(${typed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '|')})`, 'gi'));
</script>

{#snippet text(row: Result, t: string)}
  {#if row.found && found}{#each t.split(found) as part, i (i)}{#if i % 2}<strong>{part}</strong>{:else}{part}{/if}{/each}{:else}{t}{/if}
{/snippet}

<!-- svelte-ignore a11y_interactive_supports_focus -->
<div class="view" role="listbox" class:actions={rows[0]?.kind === 'action'} onmousedown={(e) => e.preventDefault()}>
  {#each rows as row, i ((row.to ?? row.title) + i)}
    {#if found && row.found && row.badge && !rows[i - 1]?.badge}<div class="head">Firefox Suggest</div>{/if}
    <button class="result" class:selected={i === selected} role="option" aria-selected={i === selected} disabled={row.off} onclick={() => onpick(row)}>
      <span class="inner">
        <span class="favicon" class:pinned={row.badge} style:--i="url({row.icon})" style:--pin="url({row.badge?.[0]})" style:--cut="url({row.badge?.[1]})">
          {#if row.img}<img src={row.img} alt="" onerror={(e) => (e.currentTarget as HTMLElement).remove()} />{/if}
        </span>
        <span class="title">{@render text(row, row.title)}</span>
        {#if row.kind === 'tab'}<span class="switch" style:--i="url({openTabs})">Switch to Tab</span>
        {:else if row.action}<span class="sep hide">•</span><span class="action hide">{row.action}</span>
        {:else if row.url}<span class="sep">•</span><span class="url">{@render text(row, row.url.replace(/^(http:\/\/)?www\./, '$1'))}</span>{/if}
      </span>
    </button>
  {/each}
</div>

<style>
  /* .urlbarView: rows are 36px pills with 3.67px between, the first 11px under the field. */
  .view { padding: 7.3333px 0 4.3333px; }
  .result { display: block; width: 100%; padding: 3.6667px 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; }
  .inner { display: flex; align-items: center; min-height: 21.6px; padding: 7.3333px 4px; border-radius: 24px; }
  .result:hover .inner { background: color-mix(in srgb, currentColor 17%, transparent); }
  .result.selected .inner { background: var(--accent); color: #fff; }
  .favicon { position: relative; width: 16px; height: 16px; margin: 0 14px 0 6px; flex: none; }
  .favicon::before { content: ''; position: absolute; inset: 0; background: currentColor; mask: var(--i) center / 16px no-repeat; }
  /* view-nova.css [pinned]: a 24px pin mark centred on the icon, with its outline cut out of the icon. */
  .pinned::before { mask: var(--i) center / 16px no-repeat, var(--cut) center / 24px no-repeat; mask-composite: intersect; }
  .pinned img { mask: var(--cut) center / 24px no-repeat; }
  .favicon img { display: block; width: 16px; height: 16px; }
  .favicon:has(img)::before { display: none; }
  .pinned::after { content: ''; position: absolute; inset: -4px; background: var(--link); mask: var(--pin) center / 24px no-repeat; }
  .selected .pinned::after { background: currentColor; }
  .title { position: relative; top: 1.8px; line-height: 21.5667px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sep { position: relative; top: 1px; margin: 0 .6em; opacity: .6; }
  .result:not(.selected, :hover) .hide { visibility: hidden; } /* a search row's action shows on the selected row only */
  .action, .url { position: relative; top: 1.5px; font-size: 13.0833px; white-space: nowrap; }
  .url { color: var(--link); }
  .selected .url { color: inherit; }
  .url { flex: 1; min-width: 0; overflow: hidden; mask: linear-gradient(to left, transparent, #000 2em); } /* a long address fades out */
  strong { font-weight: 700; }
  .head { height: 26.4833px; margin: 0 3.6667px; padding-top: 13.5px; box-sizing: border-box; font-size: 12.32px; line-height: 15px; opacity: .6; }
  .switch {
    position: relative; top: .5px; margin: -5px 0 -5px 8px; padding: 5px 11px 3px 34.3333px; border: 1px solid; border-radius: 24px; font-size: 13.0833px;
    line-height: 16px; white-space: nowrap;
  }
  .switch::before { content: ''; position: absolute; left: 11px; top: 4px; width: 16px; height: 16px; background: currentColor; mask: var(--i) center / 16px no-repeat; }
  /* .urlbarView-action-btn */
  .actions { display: flex; flex-wrap: wrap; }
  .actions .result { width: auto; padding: 0; }
  .actions .inner { width: max-content; min-height: 0; margin: 11px 24px 11px 2px; padding: 5.1333px 7.7px; background: color-mix(in srgb, currentColor 16%, transparent); font-size: 12.8333px; font-weight: 600; }
  .actions .favicon { top: .05px; margin: 0 11px 0 0; }
  .actions .favicon::before { opacity: .9; }
  .actions .title { top: 1.6px; line-height: 16px; }
  .actions .result:hover:enabled .inner { background: color-mix(in srgb, currentColor 22%, transparent); }
  .actions .selected .inner, .actions .result:hover:active:enabled .inner { background: color-mix(in srgb, currentColor 16%, transparent); color: inherit; outline: 2px solid var(--accent); }
  .actions .result:disabled { color: color-mix(in srgb, currentColor 40%, transparent); opacity: .5; }
</style>
