<script lang="ts" module>
  /** With an icon, or with a short name in big letters. */
  export type SwitcherItem = { id: string; icon?: string; symbol?: string; label: string };
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import { icon } from '../icons';

  let { items, selected, onpick, onhover, size = 96 }: {
    items: SwitcherItem[];
    selected: number;
    onpick: (id: string) => void;
    onhover?: (index: number) => void;
    size?: number;
  } = $props();

  // switcherPopup.js: the pointer is ignored for 500ms after the list appears and after each key press or scroll, so a
  // list that opens under a resting pointer does not jump to the item there.
  let mouseActive = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function disableHover() {
    mouseActive = false;
    clearTimeout(timer);
    timer = setTimeout(() => (mouseActive = true), 500);
  }
  onMount(() => {
    disableHover();
    addEventListener('keydown', disableHover, true);
    addEventListener('wheel', disableHover, true);
    return () => {
      clearTimeout(timer);
      removeEventListener('keydown', disableHover, true);
      removeEventListener('wheel', disableHover, true);
    };
  });
</script>

<div class="switcher-list" role="listbox" aria-label="Switcher">
  {#each items as item, i (item.id)}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div class="item-box" role="option" tabindex="-1" aria-selected={i === selected} data-id={item.id} style:width="{size + 30}px" onclick={() => onpick(item.id)} onpointermove={() => mouseActive && onhover?.(i)}>
      {#if item.symbol}<span class="symbol">{item.symbol}</span>{:else}<img src={icon(item.icon!)} alt="" width={size} height={size} draggable="false" />{/if}
      <span class="item-label">{item.label}</span>
    </div>
  {/each}
</div>

<style>
  /* .switcher-list in the compiled Yaru shell CSS (dark in both styles). */
  .switcher-list {
    display: flex; gap: 12px; padding: 12px; max-width: 100%; overflow: hidden;
    border-radius: 28px; border: 1px solid rgb(255 255 255 / .02);
    background: var(--switcher-bg); color: #fff; box-shadow: 0 8px 8px 0 rgb(0 0 0 / .05);
  }
  :global(:root[data-style='dark']) .switcher-list { box-shadow: 0 8px 8px 0 rgb(0 0 0 / .2); }
  /* A square: the icon, the 18px name and the padding (switcherPopup.js squareItems). */
  .item-box { display: grid; grid-template-columns: fit-content(100%); justify-content: center; justify-items: center; padding: 6px; border-radius: 16px; flex: none; }
  .item-box[aria-selected='true'] { background: rgb(255 255 255 / .2); }
  .item-label, .symbol { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .item-label { position: relative; left: -.25px; line-height: 18px; } /* half a pixel is rounded down */
  .symbol { width: 0; min-width: max(96px, 100%); font-size: 34pt; line-height: 96px; text-align: center; text-indent: -.25px; }
</style>
