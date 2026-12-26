<svelte:options css="injected" />

<script lang="ts" module>
  export const SIZES: [size: number, name: string][] = [[24, 'Default'], [32, 'Medium'], [48, 'Large'], [64, 'Larger'], [96, 'Largest']];
  const pictures = import.meta.glob('./art/pointer-*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
</script>

<script lang="ts">
  // cc-cursor-size-page.blp and .c: one toggle button for each size.
  import { access, updateAccess } from '../../system/access.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onback }: { onback: () => void } = $props();
</script>

<Panel title="Cursor Size" from="Seeing" {onback}>
  <PreferencesPage description="Cursor size can be combined with Zoom to make it easier to see the cursor">
    <div class="sizes" role="radiogroup" aria-label="Cursor Size">
      {#each SIZES as [size, name] (size)}
        <button class="adw-button" role="radio" aria-checked={access.cursorSize === size} aria-label={name} onclick={() => updateAccess({ cursorSize: size })}>
          <img src={pictures[`./art/pointer-${size}.png`]} alt="" width="96" height="96" />
        </button>
      {/each}
    </div>
  </PreferencesPage>
</Panel>

<style>
  /* GtkFlowBox: 6px between its children, and 3px around each of them. */
  .sizes { display: grid; grid-template-columns: repeat(auto-fill, minmax(116px, 1fr)); gap: 12px; margin: 3px; }
  [aria-checked='true'] { background: color-mix(in srgb, currentColor 30%, transparent); }
  [aria-checked='true']:hover { background: color-mix(in srgb, currentColor 35%, transparent); }
  [aria-checked='true']:active { background: color-mix(in srgb, currentColor 40%, transparent); }
</style>
