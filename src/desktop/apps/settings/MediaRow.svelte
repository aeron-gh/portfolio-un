<svelte:options css="injected" />

<script lang="ts">
  // What happens when a kind of disc or device is connected: a row with a GtkAppChooserButton (cc-removable-media-settings.c).
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import ComboBox from '../adw/ComboBox.svelte';
  import { ACTIONS, actionFor, withAction, type Action } from './applications';
  import ChooserRow from './ChooserRow.svelte';
  import run from './icons/application-x-executable-16.png?url';

  let { title, type, disabled = false, alone = false }: {
    title: string;
    type: string;
    disabled?: boolean;
    /** Not as wide as the others: it stands in a window of its own. */
    alone?: boolean;
  } = $props();
  const OTHER = 'Other app…';
  const own = [ACTIONS.ask, ACTIONS.nothing, ACTIONS.folder];
  const options = $derived(type === 'unix-software' ? [ACTIONS.run, null, OTHER, null, ...own] : [...own, null, OTHER]); // with an app of its own, they come last
  function choose(label: string) {
    const action = (Object.keys(ACTIONS) as Action[]).find((a) => ACTIONS[a] === label);
    if (action) updatePrefs({ media: withAction(prefs.media, type, action) }); // ponytail: Other app… has no window yet
  }
</script>

<ChooserRow {title} {disabled}>
  <span class:grouped={!alone}><ComboBox bind:value={() => ACTIONS[actionFor(prefs.media, type)], choose} {options} icons={{ [ACTIONS.run]: run }} label={title} {disabled} /></span>
</ChooserRow>

<style>
  span { display: flex; }
  .grouped { min-width: 159px; } /* the size group: as wide as the widest, which is Software's with its icon */
</style>
