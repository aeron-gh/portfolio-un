<svelte:options css="injected" />

<script lang="ts">
  // The Text Size window of cc-ua-seeing-page.blp: the text under the slider shows the size, Apply takes it.
  import { access, updateAccess } from '../../system/access.svelte';
  import Dialog from '../adw/Dialog.svelte';
  import Scale from '../adw/Scale.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onclose }: { onclose: () => void } = $props();
  let size = $state(access.textScale);
  const apply = () => (updateAccess({ textScale: size }), onclose());
</script>

{#snippet start()}<button class="adw-button text" onclick={onclose}>Cancel</button>{/snippet}
{#snippet end()}<button class="adw-button text suggested" onclick={apply}>Apply</button>{/snippet}
<Dialog title="Text Size" width={500} height={360} {start} {end} {onclose}>
  <PreferencesPage fill description={text}>
    <div class="adw-boxed-list"><div class="adw-row size">
      <span class="small">A</span>
      <Scale label="Text Size" value={size} min={1} max={2} step={0.01} page={0.05} onchange={(v) => (size = Math.round(v * 100) / 100)} />
      <span class="large">A</span>
    </div></div>
    <p class="sample" style:font-size="{Math.round(size * 14.667)}px">Sample text</p>
  </PreferencesPage>
</Dialog>
{#snippet text()}<span class="middle">Use the slider to adjust the size of user interface text</span>{/snippet}

<style>
  .middle { display: block; text-align: center; }
  .size { gap: 10px; min-height: 58px; padding: 2px; }
  .small { margin-left: 20px; }
  .large { margin-right: 20px; font-size: 200%; }
  .sample { display: grid; place-items: center; margin: 0; opacity: .55; }
</style>
