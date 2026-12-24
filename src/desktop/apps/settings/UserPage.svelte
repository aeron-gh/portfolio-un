<svelte:options css="injected" />

<script lang="ts">
  // One user's page: cc-user-page.blp and .c. One's own is the Users page itself, with more groups below.
  import type { Snippet } from 'svelte';
  import { authorize, polkit } from '../../system/polkit.svelte';
  import type { User } from '../../system/prefs';
  import AlertDialog from '../adw/AlertDialog.svelte';
  import Banner from '../adw/Banner.svelte';
  import ButtonRow from '../adw/ButtonRow.svelte';
  import EntryRow from '../adw/EntryRow.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import SwitchRow from '../adw/SwitchRow.svelte';
  import bin from '../files/icons/sym/user-trash-symbolic.svg?url';
  import { icon } from '../icons';
  import { isValidName } from './accounts';
  import { drawAvatar, isGenerated } from './avatar';
  import Avatar from './Avatar.svelte';
  import AvatarChooser from './AvatarChooser.svelte';
  import InfoSwitchRow from './InfoSwitchRow.svelte';
  import LanguageDialog from './LanguageDialog.svelte';
  import { languageName } from './locales';
  import Panel from './Panel.svelte';
  import PasswordDialog from './PasswordDialog.svelte';
  import PreferencesPage from './PreferencesPage.svelte';
  import { ADMIN_TEXT, AUTO_LOGIN_TEXT } from './texts';

  let { user, own = false, lastAdmin, covered = false, more, onback, onchange, onremove, children }: {
    user: User;
    own?: boolean;
    /** The only administrator has to stay one. */
    lastAdmin: boolean;
    covered?: boolean;
    /** Dialogs of the page around it. */
    more?: Snippet;
    onback: () => void;
    onchange: (change: Partial<User>) => void;
    onremove?: () => void;
    children?: Snippet;
  } = $props();

  const locked = $derived(!polkit.allowed.users);
  const editable = $derived(own || !locked);
  const LOCKED = 'Unlock to Change This Setting';
  let name = $derived(user.name);
  let open = $state<'password' | 'language' | 'remove' | null>(null);
  let choosing = $state(false);
  let deleteFiles = $state(false);
  let edit = $state<HTMLElement>();
  const close = () => (open = null);
  const drawn = $derived(!user.avatar || isGenerated(user.avatar));

  function rename(to: string) {
    if (to === user.name || !isValidName(to)) return;
    onchange(drawn ? { name: to, avatar: drawAvatar(to) } : { name: to });
  }
  function answered(id: string) {
    close();
    if (id === 'remove') onremove?.();
  }
</script>

{#snippet dialogs()}
  {#if open === 'password'}<PasswordDialog username={user.username} {own} ondone={(password) => own || onchange({ password })} onclose={close} />
  {:else if open === 'language'}<LanguageDialog language={user.language} onpick={(language) => onchange({ language })} onclose={close} />
  {:else if open === 'remove'}
    <AlertDialog
      heading="Remove {user.name}?"
      body="The user will not be able to use this device once their account has been removed"
      responses={[{ id: 'cancel', label: 'Cancel' }, { id: 'remove', label: 'Remove', appearance: 'destructive' }]}
      onresponse={answered}
    >
      <div class="adw-boxed-list"><SwitchRow title="Delete Files and Settings" checked={deleteFiles} onchange={(on) => (deleteFiles = on)} /></div>
    </AlertDialog>
  {/if}
  {@render more?.()}
{/snippet}

<Panel title={own ? 'Users' : user.name} from={own ? 'System' : 'Users'} {covered} {onback} dialogs={covered ? undefined : dialogs}>
  <Banner title="Some settings are locked" button="Unlock…" shown={locked} onbutton={() => void authorize('users')} />
  <PreferencesPage>
    <div class="picture" title={editable ? undefined : LOCKED}>
      <span class:dim={!editable}><Avatar {name} picture={user.avatar} size={120} /></span>
      <span class="cutout">
        <button bind:this={edit} class="adw-button circular" class:has-open-popup={choosing} disabled={!editable} aria-label="Change Avatar" title="Change Avatar" aria-expanded={choosing} onclick={() => (choosing = true)}>
          <span class="sym" style:--icon={`url(${icon('document-edit-symbolic')})`}></span>
        </button>
      </span>
      {#if !drawn}
        <span class="cutout top">
          <button class="adw-button circular destructive" disabled={!editable} aria-label="Remove Avatar" title="Remove Avatar" onclick={() => onchange({ avatar: drawAvatar(user.name) })}>
            <span class="sym" style:--icon={`url(${bin})`}></span>
          </button>
        </span>
      {/if}
      {#if choosing}<AvatarChooser anchor={edit!} onpick={(avatar) => onchange({ avatar })} onclose={() => (choosing = false)} />{/if}
    </div>
    <div class="adw-boxed-list" title={editable ? undefined : LOCKED}>
      <EntryRow joined title="Name" bind:value={name} disabled={!editable} onapply={rename} />
      <ListRow title="Password" value={own || user.password ? '•••••' : 'To be set at next login'} disabled={!editable} onactivate={() => (open = 'password')} />
      {#if own || user.password}<InfoSwitchRow title="Automatic Login" info={AUTO_LOGIN_TEXT} checked={user.autoLogin} disabled={locked} onchange={(autoLogin) => onchange({ autoLogin })} />{/if}
    </div>
    <div class="adw-boxed-list" title={editable ? undefined : LOCKED}>
      {#if !lastAdmin}<InfoSwitchRow title="Administrator" info={ADMIN_TEXT} checked={user.admin} disabled={!editable} onchange={(admin) => onchange({ admin })} />{/if}
      <ListRow title="Language" value={languageName(user.language)} disabled={!editable} onactivate={() => (open = 'language')} />
    </div>
    {@render children?.()}
    {#if onremove}<ButtonRow title="Remove User…" destructive disabled={!editable} onactivate={() => ((deleteFiles = false), (open = 'remove'))} />{/if}
  </PreferencesPage>
</Panel>

<style>
  .picture { position: relative; width: 120px; height: 120px; margin: 0 auto; }
  .dim { opacity: .5; }
  .cutout { position: absolute; right: 0; bottom: 0; padding: 2px; border-radius: 50%; background: var(--win-bg); }
  .cutout > button { display: grid; place-items: center; }
  .top { inset: 0 0 auto auto; }
</style>
