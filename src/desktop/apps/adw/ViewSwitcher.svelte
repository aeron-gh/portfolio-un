<svelte:options css="injected" />

<script lang="ts" module>
  export type View = { id: string; title: string; icon: string };
</script>

<script lang="ts">
  import './adw.css';

  // AdwViewSwitcher: buttons of one width, each an icon beside its title, or above it when narrow.
  let { views, selected = $bindable(), narrow = false }: { views: View[]; selected: string; narrow?: boolean } = $props();
</script>

<div class="viewswitcher" class:narrow role="tablist">
  {#each views as v (v.id)}
    <button class="adw-button flat" role="tab" aria-selected={selected === v.id} aria-pressed={selected === v.id} onclick={() => (selected = v.id)}>
      <span class="box"><span class="sym" style:--icon={`url(${v.icon})`}></span><span class="label">{v.title}</span></span>
    </button>
  {/each}
</div>

<style>
  .viewswitcher { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 3px; }
  .viewswitcher button { min-width: 0; padding: 0; }
  .box { display: flex; align-items: center; gap: 6px; min-width: 0; max-width: 100%; padding: 2px 12px; }
  .label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .narrow .box { flex-direction: column; gap: 0; padding: 4px 0 0; font-size: .75rem; }
  .narrow .label { min-height: 18px; padding: 0 3px 2px; }
</style>
