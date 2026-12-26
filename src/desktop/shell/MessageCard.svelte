<script lang="ts">
  import { icon } from './panel-icons';
  import { quadOut } from 'svelte/easing';
  import { timeSpan, type Notice } from '../system/notifications';
  import { dismiss } from '../system/notifications.svelte';

  let { notice, now, banner = false, expanded = false, onactivate }: {
    notice: Notice;
    now: number;
    /** Banners have no expand button (messageTray.js). */
    banner?: boolean;
    expanded?: boolean;
    onactivate?: () => void;
  } = $props();

  let body = $state<HTMLElement>();
  let cut = $state(false);
  $effect(() => {
    void notice.body;
    if (body && !expanded) cut = body.scrollWidth > body.clientWidth;
  });
  // The buttons grow from their top edge: 200 ms, ease-out-quad.
  const grow = () => ({ duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200, easing: quadOut, css: (t: number) => `scale: 1 ${t}` });

  function activate() {
    if (notice.act) notice.act('open');
    else dismiss(notice.id);
    onactivate?.();
  }
  function close() {
    notice.act?.('close');
    dismiss(notice.id);
  }
</script>

<div class="message" role="group" aria-label={`${notice.appName}: ${notice.title}`} data-notice={notice.id}>
  <div class="header">
    <span class="sym source-icon" style:--icon={`url(${notice.icon.includes('/') ? notice.icon : icon(notice.icon)})`}></span>
    <span class="header-content"><span class="source">{notice.appName}</span><span class="time">{timeSpan(now, notice.time)}</span></span>
    {#if (cut || notice.actions?.length) && !banner}
      <button class="round" class:expanded aria-label={expanded ? 'Collapse' : 'Expand'} onclick={() => (expanded = !expanded)}>
        <span class="sym" style:--icon={`url(${icon('notification-expand-symbolic')})`}></span>
      </button>
    {/if}
    <button class="round close" aria-label="Close" onclick={close}>
      <span class="sym" style:--icon={`url(${icon('window-close-symbolic')})`}></span>
    </button>
  </div>
  <button class="box" onclick={activate}>
    <span class="title">{notice.title}</span>
    <span class="body" class:expanded bind:this={body}>{notice.body.replace(/\n/g, ' ')}</span>
  </button>
  {#if expanded && notice.actions?.length}
    <div class="buttons" transition:grow>
      {#each notice.actions as name (name)}<button onclick={() => notice.act!(name)}>{name}</button>{/each}
    </div>
  {/if}
</div>

<style>
  /* .message in the compiled Yaru shell CSS. */
  .message { padding: 6px; border-radius: 16px; border: 1px solid var(--message-border); background: var(--message-bg); box-shadow: var(--message-shadow); color: var(--pop-fg); }
  .message { position: relative; }
  .message:hover { background: var(--message-hover); }
  /* The whole card is one button, with the round ones and the actions on top of it. */
  .box::after { content: ''; position: absolute; inset: -1px; border-radius: inherit; }
  .round, .buttons { position: relative; z-index: 1; }
  .message:has(.box:active) { background: color-mix(in srgb, var(--pop-fg) 15%, var(--cal-card)); }
  .message:has(.box:focus-visible) { background: color-mix(in srgb, var(--focus-base) 5%, var(--cal-card)); }
  .message .box:focus-visible { box-shadow: none; }
  .message:has(.box:focus-visible)::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 2px var(--focus-ring); pointer-events: none; }
  .header { display: flex; align-items: center; gap: 6px; padding-left: 6px; color: var(--pop-dim); }
  .header-content { flex: 1; min-width: 0; display: flex; gap: 6px; min-height: 1.637em; align-items: center; }
  .source { font-weight: bold; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .time { font-size: 9pt; white-space: nowrap; }
  .round { display: grid; place-items: center; padding: 6px; border-radius: 999px; color: var(--pop-fg); background: color-mix(in srgb, var(--pop-fg) 15%, transparent); }
  .round:hover { background: color-mix(in srgb, var(--pop-fg) 30%, transparent); }
  .round.close { margin: 3px; }
  .round.expanded .sym { rotate: 180deg; }
  .box { display: grid; gap: 4px; width: 100%; padding: 6px; text-align: left; }
  .title { font-weight: bold; }
  .title, .body { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .body.expanded { white-space: normal; display: -webkit-box; -webkit-line-clamp: 6; -webkit-box-orient: vertical; }
  .buttons { display: flex; gap: 8px; padding: 4px; transform-origin: top; }
  .buttons button { flex: 1 1 auto; padding: 6px 12px; border-radius: 8px; font-weight: bold; color: var(--pop-fg); background: color-mix(in srgb, var(--pop-fg) 15%, transparent); }
  .buttons button:hover { background: color-mix(in srgb, var(--pop-fg) 30%, transparent); }
  .buttons button:active { background: color-mix(in srgb, var(--pop-fg) 20%, transparent); }
  button:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--focus-ring); }
</style>
