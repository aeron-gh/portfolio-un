<svelte:options css="injected" />

<script lang="ts">
  // The strip of tools the sidebar button shows (sidebar-main.mjs). Its panels are not built yet.
  import bookmarks from './icons/bookmark-hollow.svg?url';
  import chatbot from './icons/highlights.svg?url';
  import history from './icons/history.svg?url';
  import passwords from './icons/login.svg?url';
  import settings from './icons/settings.svg?url';
  import devices from './icons/synced-tabs.svg?url';

  const tools: [label: string, icon: string, title?: string][] = [
    ['Bookmarks', bookmarks, 'Open bookmarks (Ctrl+B)'],
    ['AI chatbot', chatbot, 'Open AI chatbot (Alt+Ctrl+X)'],
    ['History', history, 'Open history (Ctrl+H)'],
    ['Tabs from other devices', devices],
    ['Passwords', passwords],
    ['Customize sidebar', settings],
  ];
</script>

<div class="sidebar" role="group" aria-label="Sidebar" data-menu="launcher">
  {#each tools as [label, icon, title] (label)}
    <button aria-label={label} title={title ?? label}><span style:--i="url({icon})"></span></button>
  {/each}
</div>

<style>
  .sidebar { flex: none; display: flex; flex-direction: column; width: 40px; padding: 2.1667px 0; box-sizing: border-box; color: var(--toolbar-text); }
  button { flex: none; padding: 1.8333px 4px; border: 0; background: none; color: inherit; }
  button:last-child { margin-top: auto; }
  span { display: block; width: 32px; height: 32px; border-radius: 99px; }
  span::before { content: ''; display: block; height: 100%; background: currentColor; mask: var(--i) center / 16px no-repeat; }
  button:hover span { background: color-mix(in srgb, currentColor 17%, transparent); }
  button:hover:active span { background: color-mix(in srgb, currentColor 30%, transparent); }
  button:focus-visible { outline: none; }
  button:focus-visible span { outline: 2px solid var(--accent); outline-offset: -2px; }
</style>
