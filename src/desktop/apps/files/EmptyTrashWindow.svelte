<script lang="ts">
  import { onMount } from 'svelte';
  import { fs } from '../../fs/fs.svelte';
  import { close, fitToContent } from '../../wm/wm.svelte';
  import AlertDialog from '../adw/AlertDialog.svelte';
  import type { AppProps } from '../registry';
  import { emptyTrash } from './operations';
  import { trashEmptied } from './undo.svelte';

  // The dock's Empty Trash (FileOperations2.EmptyTrash with ask_confirmation): Nautilus asks with no parent window, so
  // libadwaita shows the alert as a window of its own, sized to the alert.
  let { winId }: AppProps = $props();
  let box = $state<HTMLElement>();

  onMount(() => {
    // The exact size, rounded up: offsetWidth rounds a 310.6px alert down, and its button labels would wrap. Computed
    // style, not getBoundingClientRect, which the opening animation scales.
    const css = getComputedStyle(box!);
    fitToContent(winId, Math.ceil(parseFloat(css.height)), Math.ceil(parseFloat(css.width)));
  });

  function onresponse(id: string) {
    if (id === 'empty') {
      emptyTrash(fs());
      trashEmptied();
    }
    close(winId);
  }
</script>

<div class="fit" bind:this={box}>
  <AlertDialog
    windowed
    heading="Empty Trash?"
    body="All items in the Trash will be permanently deleted"
    responses={[{ id: 'cancel', label: 'Cancel' }, { id: 'empty', label: 'Empty Trash', appearance: 'destructive' }]}
    {onresponse}
  />
</div>

<style>
  .fit { width: fit-content; }
</style>
