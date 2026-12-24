<svelte:options css="injected" />

<script lang="ts">
  // The Users page: cc-users-page.blp and .c.
  import { realName, userPicture } from '../../system/account.svelte';
  import { polkit } from '../../system/polkit.svelte';
  import type { User } from '../../system/prefs';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import { settings, updateSettings } from '../../system/settings.svelte';
  import ButtonRow from '../adw/ButtonRow.svelte';
  import ListRow from '../adw/ListRow.svelte';
  import AddUser from './AddUser.svelte';
  import Avatar from './Avatar.svelte';
  import EnterpriseLogin from './EnterpriseLogin.svelte';
  import UserPage from './UserPage.svelte';

  let { onback }: { onback: () => void } = $props();
  /** The username of the one whose page is on top. */
  let shown = $state<string | null>(null);
  let dialog = $state<'add' | 'enterprise' | null>(null);
  const close = () => (dialog = null);

  const me: User = $derived({ name: realName(), username: 'ubuntu', admin: prefs.admin, avatar: userPicture(), autoLogin: settings.autoLogin, password: true, language: prefs.language });
  const byName = new Intl.Collator('en');
  const others = $derived(prefs.users.toSorted((a, b) => byName.compare(a.name, b.name)));
  const other = $derived(prefs.users.find((u) => u.username === shown));
  const admins = $derived([me, ...prefs.users].filter((u) => u.admin).length);

  const setUsers = (users: User[]) => updatePrefs({ users });
  function changeOwn({ name, avatar, autoLogin, admin, language }: Partial<User>) {
    if (name !== undefined) updateSettings({ realName: name });
    if (avatar !== undefined) updateSettings({ avatar });
    if (admin !== undefined) updatePrefs({ admin });
    if (language !== undefined) updatePrefs({ language });
    if (autoLogin === undefined) return;
    updateSettings({ autoLogin });
    // the login manager opens one account at most
    if (autoLogin) setUsers(prefs.users.map((u) => ({ ...u, autoLogin: false })));
  }
  function changeOther(username: string, change: Partial<User>) {
    if (change.autoLogin) updateSettings({ autoLogin: false });
    setUsers(prefs.users.map((u) => (u.username === username ? { ...u, ...change } : change.autoLogin ? { ...u, autoLogin: false } : u)));
  }
  function remove(username: string) {
    setUsers(prefs.users.filter((u) => u.username !== username));
    shown = null;
  }
  function add(user: User) {
    setUsers([...prefs.users, user]);
    shown = user.username;
  }
</script>

{#snippet more()}
  {#if dialog === 'add'}<AddUser taken={['ubuntu', ...prefs.users.map((u) => u.username)]} language={prefs.language} onadd={add} onclose={close} />
  {:else if dialog === 'enterprise'}<EnterpriseLogin onclose={close} />{/if}
{/snippet}

<UserPage own user={me} lastAdmin={prefs.admin && admins === 1} covered={!!other} {more} {onback} onchange={changeOwn}>
  {#if others.length}
    <div class="adw-group">
      <h2 class="heading">Other Users</h2>
      <div class="adw-boxed-list">
        {#each others as u (u.username)}
          <ListRow title={u.name} onactivate={() => (shown = u.username)}>
            {#snippet prefix()}<Avatar name={u.name} picture={u.avatar} size={32} />{/snippet}
          </ListRow>
        {/each}
      </div>
    </div>
  {/if}
  <div class="buttons">
    <ButtonRow title="Add User" arrow disabled={!polkit.allowed.users} onactivate={() => (dialog = 'add')} />
    <ButtonRow title="Add Enterprise Login" arrow onactivate={() => (dialog = 'enterprise')} />
  </div>
</UserPage>

{#if other}
  {@const { username } = other}
  <UserPage
    user={other}
    lastAdmin={other.admin && admins === 1}
    onback={() => (shown = null)}
    onchange={(change) => changeOther(username, change)}
    onremove={() => remove(username)}
  />
{/if}

<style>
  .buttons { display: grid; gap: 12px; }
</style>
