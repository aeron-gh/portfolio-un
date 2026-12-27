<svelte:options css="injected" />

<script lang="ts">
  // nautilus-location-banner.c. The banner of Public needs gnome-user-share, which Ubuntu does not install.
  import { HOME } from '../../fs/vfs';
  import { prefs } from '../../system/prefs.svelte';
  import { launch } from '../../wm/wm.svelte';
  import Banner from '../adw/Banner.svelte';

  let { location, inTrash, trashHasItems, onempty }: { location: string; inTrash: boolean; trashHasItems: boolean; onempty: () => void } = $props();

  type Bar = { title: string; button: string; run?: () => void };
  const after = (days: number) => (days === 0 ? '1 hour' : `${days} day${days === 1 ? '' : 's'}`);
  const bar = $derived.by((): Bar | null => {
    if (inTrash && prefs.emptyTrash) {
      const title = `Files in the trash are permanently deleted after ${after(prefs.deleteAfter)}`;
      return { title, button: 'Trash Settings', run: () => void launch('settings', { page: 'usage' }) };
    }
    if (inTrash) return trashHasItems ? { title: '', button: 'Empty Trash…', run: onempty } : null;
    // ponytail: Learn More opens Help, which is not built
    return location === `${HOME}/Templates` ? { title: 'Put files in this folder to use them as templates for new documents', button: 'Learn More' } : null;
  });
  let last: Bar = { title: '', button: '' };
  const drawn = $derived(bar ? (last = bar) : last); // it keeps its text while it slides away
</script>

<Banner title={drawn.title} button={drawn.button} suggested={false} shown={!!bar} onbutton={drawn.run} />
