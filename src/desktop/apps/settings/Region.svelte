<svelte:options css="injected" />

<script lang="ts">
  // The Region & Language page: cc-region-page.blp and .c.
  import { openEndSession } from '../../system/end-session.svelte';
  import { inUse } from '../../system/locale.svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { settings, wallNow } from '../../system/settings.svelte';
  import Banner from '../adw/Banner.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import FormatsDialog from './FormatsDialog.svelte';
  import LanguageDialog from './LanguageDialog.svelte';
  import { languageName, localeOf, ownFormats } from './locales';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  let { onback }: { onback: () => void } = $props();
  let open = $state<'language' | 'formats' | null>(null);
  const own = ownFormats(navigator.language);
  const formats = $derived(prefs.formats || own);
  const changed = $derived(prefs.language !== inUse.language || formats !== (inUse.formats || own));
  const zone = $derived(new Date().toLocaleTimeString('en-US', { timeZone: settings.timeZone ?? undefined, timeZoneName: 'short' }).split(' ').pop()!);
  const close = () => (open = null);
</script>

{#snippet dialogs()}
  {#if open === 'language'}<LanguageDialog language={prefs.language} onpick={(language) => updatePrefs({ language })} onclose={close} />
  {:else if open === 'formats'}<FormatsDialog {formats} now={wallNow()} {zone} onpick={(to) => updatePrefs({ formats: to })} onclose={close} />{/if}
{/snippet}

<Panel title="Region & Language" from="System" {onback} {dialogs}>
  <Banner title="Language and format will be changed after next login" button="Log Out…" shown={changed} onbutton={() => openEndSession('log-out')} />
  <PreferencesPage description="The language setting is used for interface text and web pages. Formats are used for numbers, dates, and currencies.">
    <div class="adw-group">
      <h2 class="heading">System</h2>
      <!-- ponytail: Ubuntu's Language Support, a program of its own, is not built -->
      <div class="adw-boxed-list"><ListRow title="Manage Installed Languages" /></div>
    </div>
    <div class="adw-group">
      <h2 class="heading">Your Account</h2>
      <div class="adw-boxed-list">
        <ListRow title="Language" value={languageName(prefs.language)} onactivate={() => (open = 'language')} />
        <ListRow title="Formats" value={localeOf(formats).country} onactivate={() => (open = 'formats')} />
      </div>
    </div>
  </PreferencesPage>
</Panel>
