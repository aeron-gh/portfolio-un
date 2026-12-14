<svelte:options css="injected" />

<script lang="ts" module>
  /** A menu row: its label, the access key letter Firefox underlines, and what it does. */
  export type MenuItem = { label: string; key?: string; disabled?: boolean; sub?: boolean; run?: () => void } | 'sep';

  /** A label split around its access key, the letter drawn underlined. */
  export function parts(label: string, key?: string): [string, string, string] {
    if (!key) return [label, '', ''];
    const i = label.indexOf(key) >= 0 ? label.indexOf(key) : label.toLowerCase().indexOf(key.toLowerCase());
    // A key the label lacks is added after it in brackets, as XUL labels do: "Ask an AI Chatbot (Z)".
    return i < 0 ? [`${label} (`, key.toUpperCase(), ')'] : [label.slice(0, i), label[i], label.slice(i + 1)];
  }
</script>

<script lang="ts">
  // A XUL menupopup as Firefox draws it on Linux (menu.css, popup.css): system menu colours, 6px corners.
  import arrow from './icons/arrow-right.svg?url';

  let { x, y, items, onclose }: { x: number; y: number; items: MenuItem[]; onclose: () => void } = $props();
  let el = $state<HTMLElement>();
  let at = $state({ x: 0, y: 0 });
  $effect(() => {
    // It opens at the pointer and flips to stay inside the window.
    const box = el!.offsetParent!.getBoundingClientRect();
    const r = el!.getBoundingClientRect();
    at = { x: x + r.width > box.width ? Math.max(0, x - r.width) : x, y: y + r.height > box.height ? Math.max(0, y - r.height) : y };
  });
</script>

<svelte:window onpointerdown={(e) => !el?.contains(e.target as Node) && onclose()} onkeydown={(e) => e.key === 'Escape' && onclose()} onblur={onclose} />

<div class="menupopup" role="menu" tabindex="-1" bind:this={el} style:left="{at.x}px" style:top="{at.y}px" oncontextmenu={(e) => e.preventDefault()}>
  {#each items as item, i (i)}
    {#if item === 'sep'}
      <div class="sep" role="separator"></div>
    {:else}
      {@const [a, k, b] = parts(item.label, item.key)}
      <button role="menuitem" class:sub={item.sub} disabled={item.disabled} onclick={() => (onclose(), item.run?.())}>
        <span class="label">{a}<u>{k}</u>{b}</span>
        {#if item.sub}<span class="arrow" style:--i="url({arrow})"></span>{/if}
      </button>
    {/if}
  {/each}
</div>

<style>
  .menupopup {
    position: absolute; z-index: 20; display: flex; flex-direction: column; min-width: 1px; padding: 4px;
    background: var(--menu); color: var(--menu-text); border: 1px solid color-mix(in srgb, currentColor 24%, transparent);
    border-radius: 6px; box-shadow: 0 0 4px rgb(0 0 0 / .2); font: 14.6667px var(--font); outline: none;
  }
  button {
    display: flex; align-items: center; padding: 3.6667px 7.3333px; border: 0; border-radius: 4px; background: none;
    color: inherit; font: inherit; line-height: 18px; text-align: start; white-space: nowrap;
  }
  button:hover:not(:disabled) { background: var(--menu-hover); }
  button:disabled { color: color-mix(in srgb, currentColor 40%, transparent); }
  .label { flex: 1; }
  .arrow { width: 1em; height: 1em; margin-left: .5em; background: currentColor; mask: var(--i) center / 1em no-repeat; }
  .sep { padding: 3.6667px 0; }
  .sep::before { content: ''; display: block; border-top: 1px solid color-mix(in srgb, currentColor 25%, transparent); }
  u { text-decoration: underline; }
</style>
