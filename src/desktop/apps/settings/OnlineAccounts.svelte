<svelte:options css="injected" />

<script lang="ts">
  // The Online Accounts page: cc-online-accounts-panel.blp and cc-online-account-provider-row.blp.
  import ListRow from '../adw/ListRow.svelte';
  import AccountDialog from './AccountDialog.svelte';
  import calendar from './art/x-office-calendar-symbolic.svg?url';
  import exchange from './art/goa-account-exchange.svg?url';
  import google from './art/goa-account-google.svg?url';
  import key from './art/dialog-password-symbolic.svg?url';
  import mail from './art/mail-unread-symbolic.svg?url';
  import ms365 from './art/goa-account-ms365.svg?url';
  import owncloud from './art/goa-account-owncloud.svg?url';
  import Group from './Group.svelte';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { PROVIDERS, type Provider } from './providers';

  const LOGOS: Record<string, string> = { google, ms365, exchange, owncloud };
  const SYMBOLS: Record<string, string> = { email: mail, webdav: calendar, kerberos: key };
  let adding = $state<Provider | null>(null);
</script>

{#snippet dialogs()}{#if adding}<AccountDialog provider={adding} onclose={() => (adding = null)} />{/if}{/snippet}

<Panel title="Online Accounts" {dialogs}>
  <PreferencesPage description="Allow apps to access online services by connecting your cloud accounts">
    <Group title="Connect an Account">
      <div class="adw-boxed-list">
        {#each PROVIDERS as p (p.id)}
          <ListRow title={p.name} subtitle={p.text} onactivate={() => (adding = p)}>
            {#snippet prefix()}
              {#if LOGOS[p.id]}<img src={LOGOS[p.id]} alt="" width="32" height="32" />
              {:else}<span class="circle"><span class="sym" style:--icon={`url(${SYMBOLS[p.id]})`}></span></span>{/if}
            {/snippet}
          </ListRow>
        {/each}
      </div>
    </Group>
  </PreferencesPage>
</Panel>

<style>
  img { filter: drop-shadow(0 1px 12px rgb(0 0 6 / 5%)) drop-shadow(0 1px rgb(0 0 6 / 30%)); } /* .icon-dropshadow */
  .circle { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: color-mix(in srgb, currentColor 8%, transparent); }
</style>
