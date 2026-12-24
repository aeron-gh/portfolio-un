<svelte:options css="injected" />

<script lang="ts">
  // The System Details window: cc-system-details-window.blp, two columns that stack when it is narrow.
  import Dialog from '../adw/Dialog.svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import Toast from '../adw/Toast.svelte';
  import { icon } from '../icons';
  import { hardware, report, software } from './machine';

  let { os, onclose }: { os: string; onclose: () => void } = $props();
  let scroller = $state<HTMLElement>();
  let copied = $state(0);
  function copy() {
    void navigator.clipboard?.writeText(report(os, new Date())).catch(() => {});
    copied++;
  }
</script>

{#snippet start()}
  <button class="adw-button copy" onclick={copy}><span class="sym" style:--icon={`url(${icon('edit-copy-symbolic')})`}></span>Copy</button>
{/snippet}

<Dialog title="System Details" width={640} height={420} {start} {onclose}>
  <div class="body">
    <div class="scroller" bind:this={scroller}>
      <div class="columns">
        {#each [{ title: 'Hardware Information', rows: hardware() }, { title: 'Software Information', rows: software(os) }] as { title, rows } (title)}
          <section aria-label={title}>
            <h2>{title}</h2>
            {#each rows as [label, value] (label)}<div><span class="label">{label}</span><span class="value">{value}</span></div>{/each}
          </section>
        {/each}
      </div>
    </div>
    <Scrollbar target={scroller} />
  </div>
  {#key copied}{#if copied}<Toast title="Details copied to clipboard" ondismiss={() => (copied = 0)} />{/if}{/key}
</Dialog>

<style>
  .copy { gap: 6px; padding-inline: 9px; }
  .body { position: relative; flex: 1; min-height: 0; display: flex; }
  .scroller { flex: 1; overflow: hidden auto; scrollbar-width: none; }
  .columns { display: flex; gap: 18px; margin: 18px; }
  section { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; }
  h2 { margin: 0; font-size: 136%; font-weight: 800; } /* .title-2 */
  section > div { display: flex; flex-direction: column; }
  .label { font-size: .8333em; line-height: 17px; opacity: .55; } /* .caption.dim-label */
  .value { line-height: 18px; user-select: text; overflow-wrap: anywhere; }
  @container (max-width: 500px) {
    .columns { flex-direction: column; gap: 12px; }
    section + section { margin-top: 12px; }
  }
</style>
