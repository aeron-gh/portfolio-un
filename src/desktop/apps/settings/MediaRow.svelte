<svelte:options css="injected" />

<script lang="ts">
  // What happens when a kind of disc or device is connected: a row with a GtkAppChooserButton (cc-removable-media-settings.c).
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import ComboBox from '../adw/ComboBox.svelte';
  import { ACTIONS, actionFor, withAction, type Action } from './applications';

  let { title, type, disabled = false }: { title: string; type: string; disabled?: boolean } = $props();
  const OTHER = 'Other app…';
  const options = $derived([...(type === 'unix-software' ? [ACTIONS.run, null] : []), ACTIONS.ask, ACTIONS.nothing, ACTIONS.folder, null, OTHER]);
  function choose(label: string) {
    const action = (Object.keys(ACTIONS) as Action[]).find((a) => ACTIONS[a] === label);
    if (action) updatePrefs({ media: withAction(prefs.media, type, action) }); // ponytail: Other app… has no window yet
  }
</script>

<!-- A click on the row opens its list (activatable-widget). The list itself takes the keyboard. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="adw-row" class:activatable={!disabled} onclick={(e) => !(e.target as Element).closest('button, .popover') && e.currentTarget.querySelector('button')!.click()}>
  <span class="titles" class:disabled>{title}</span>
  <span class="chooser"><ComboBox bind:value={() => ACTIONS[actionFor(prefs.media, type)], choose} {options} label={title} {disabled} /></span>
</div>

<style>
  .disabled { filter: opacity(50%); }
  .chooser { flex: none; display: flex; width: 180px; } /* the size group: as wide as the widest of them */
</style>
