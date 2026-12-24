<svelte:options css="injected" />

<script lang="ts">
  // The Alternate Characters Key and Compose Key pages: cc-xkb-modifier-page.blp and .c. The choice is only kept.
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import RadioRow from '../adw/RadioRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { SPECIAL_KEYS, type SpecialKey } from './special-keys';

  let { which, onback }: { which: SpecialKey; onback: () => void } = $props();
  const key = $derived(SPECIAL_KEYS[which]);
  // svelte-ignore state_referenced_locally
  let active = $state(prefs[which]);
  // svelte-ignore state_referenced_locally
  let chosen = $state(!!prefs[which]);

  const save = () => updatePrefs({ [which]: chosen ? active : '' });
  /** With no key picked yet, turning it on stores nothing. The last one stays marked while it is off. */
  const turn = (on: boolean) => ((chosen = on), save());
</script>

{#snippet lv3()}The alternate characters key can be used to enter additional characters. These are sometimes printed as a third-option on your keyboard.{/snippet}
{#snippet compose()}<span class="three">The compose key allows a wide variety of characters to be entered. To use it, press compose then a sequence of characters.&nbsp; For example, compose key followed by <b>o</b> and <b>c</b> will enter <b>©</b>, <b>a</b> followed by <b>'</b> will enter <b>á</b>.</span>{/snippet}

<Panel title={key.title} from="Keyboard" {onback}>
  <PreferencesPage description={which === 'lv3' ? lv3 : compose}>
    <div class="adw-boxed-list">
      <SwitchRow title={key.label} subtitle={key.subtitle} checked={which === 'lv3' ? !chosen : chosen} onchange={(on) => turn(which === 'lv3' ? !on : on)} />
    </div>
    <div class="adw-boxed-list" role="radiogroup" aria-label={key.title}>
      {#each Object.entries(key.options) as [id, title] (id)}
        <RadioRow {title} checked={active === id} disabled={!chosen} onselect={() => ((active = id), save())} />
      {/each}
    </div>
  </PreferencesPage>
</Panel>

<style>
  .three { display: block; margin-bottom: .4px; line-height: 140%; } /* GTK rounds up the whole text, not each line */
</style>
