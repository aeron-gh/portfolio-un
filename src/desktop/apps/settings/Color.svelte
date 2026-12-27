<svelte:options css="injected" />

<script lang="ts">
  // The Color Management page: cc-color-panel.ui and .c, for a laptop's own screen. The profiles do not color it.
  import { authorize } from '../../system/polkit.svelte';
  import { prefs, updatePrefs } from '../../system/prefs.svelte';
  import InfoButton from '../adw/InfoButton.svelte';
  import Switch from '../adw/Switch.svelte';
  import { icon } from '../icons';
  import { openUrl } from '../web';
  import closed from '../../shell/icons/pan-end-symbolic.svg?url';
  import AddProfile from './AddProfile.svelte';
  import { AUTOMATIC, profiles, rows, title, use, warning, without } from './color';
  import { ownFormats } from './locales';
  import Panel from './Panel.svelte';
  import PreferencesPage from './PreferencesPage.svelte';

  const NAME = 'Built-In Screen';
  const DEVICE = '';
  const formats = $derived(prefs.formats || ownFormats(navigator.language));
  const ids = $derived(profiles(prefs.colorProfiles));
  /** The row that is chosen: the screen, one of its profiles, or none. */
  let chosen = $state<string | null>(null);
  let open = $state(false);
  let adding = $state(false);
  let added = false; // Add is off until a row was chosen once

  /** gcm_prefs_device_expanded_changed_cb: the screen is chosen when its row opens, and not any more when it closes. */
  function expand(on: boolean) {
    open = on;
    if (on) chosen = DEVICE;
    else if (chosen === DEVICE) chosen = null;
  }
  const choose = (id: string) => (id === DEVICE ? expand(true) : (chosen = id));
  /** cc_color_device_notify_enable_device_cb: on or off, the row closes. */
  function enable(on: boolean) {
    updatePrefs({ colorManaged: on });
    if (open) expand(false);
  }
  const save = (colorProfiles: string) => updatePrefs({ colorProfiles });
  function remove(id: string) {
    save(without(ids, id));
    chosen = null;
  }
  function add(id: string) {
    if (!prefs.colorManaged) enable(true);
    save(use(ids, id));
    adding = false;
  }

  const inButton = (e: Event) => (e.target as Element).closest('button');
  /** GtkListBox: the arrow keys choose the row they go to, and Enter uses the profile. */
  function onkeydown(e: KeyboardEvent) {
    const row = e.currentTarget as HTMLElement;
    if (e.target !== row) return;
    const step = { ArrowUp: 'previousElementSibling', ArrowDown: 'nextElementSibling' }[e.key] as 'nextElementSibling' | undefined;
    if (!step && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    const to = (step ? row[step] : row) as HTMLElement | null;
    if (!to) return;
    to.focus();
    choose(to.dataset.id!);
    if (!step && to.dataset.id) save(use(ids, to.dataset.id));
  }
</script>

{#snippet dialogs()}{#if adding}<AddProfile taken={ids} ready={added} onchoose={() => (added = true)} onadd={add} onclose={() => (adding = false)} />{/if}{/snippet}

{#snippet profile(id: string)}
  <span class="mark">{#if id === ids[0]}<span class="sym" style:--icon={`url(${icon('object-select-symbolic')})`}></span>{/if}</span>
  <span class="titles">{title(id, formats)}</span>
  {#if warning(id)}<InfoButton text={warning(id)!} />{/if}
{/snippet}

{#snippet description()}
  Each device needs an up to date color profile to be color managed — <button class="link" onclick={() => openUrl('https://help.gnome.org/gnome-help/color-whyimportant.html')}>learn more</button>.
{/snippet}

<Panel title="Color Management" {dialogs}>
  <PreferencesPage {description}>
    <div>
      <div class="adw-boxed-list" role="listbox" aria-label="Color Management">
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <div class="adw-row" class:chosen={chosen === DEVICE} role="option" tabindex="0" data-takes-focus data-id={DEVICE} aria-label={NAME} aria-selected={chosen === DEVICE} onclick={(e) => !inButton(e) && choose(DEVICE)} {onkeydown}>
          <span class="titles">{NAME}</span>
          {#if ids.length}
            <button class="toggle" role="switch" aria-checked={prefs.colorManaged} aria-label="Enable color management for {NAME}" onclick={() => enable(!prefs.colorManaged)}><Switch checked={prefs.colorManaged} /></button>
            <button class="adw-button flat image" aria-label="Show color profiles for {NAME}" disabled={!prefs.colorManaged} onclick={() => expand(!open)}>
              <span class="sym" style:--icon={`url(${open ? icon('pan-down-symbolic') : closed})`}></span>
            </button>
          {:else}<span class="none">Not Calibrated</span>{/if}
        </div>
        {#if open}
          {#each rows(ids, formats) as id (id)}
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <div
              class="adw-row activatable" class:chosen={chosen === id} role="option" tabindex="0" data-takes-focus data-id={id} aria-label={title(id, formats)} aria-selected={chosen === id}
              onclick={(e) => !inButton(e) && choose(id)} ondblclick={(e) => !inButton(e) && save(use(ids, id))} {onkeydown}
            >
              {@render profile(id)}
            </div>
          {/each}
        {/if}
      </div>
      {#if chosen !== null}
        <div class="tools">
          {#if chosen === DEVICE}
            <span class="linked">
              <button class="adw-button text" onclick={() => (adding = true)}>Add Profile</button>
              <button class="adw-button text" disabled title="The measuring instrument is not detected. Please check it is turned on and correctly connected.">Calibrate…</button>
            </span>
          {:else}
            {#if chosen === ids[0]}<button class="adw-button text" title="Set this profile for all users on this device" disabled={chosen !== AUTOMATIC} onclick={() => void authorize('color')}>Set for All Users</button>
            {:else}<button class="adw-button text" title="Enable profile" onclick={() => save(use(ids, chosen!))}>Enable</button>{/if}
            <span class="linked">
              <button class="adw-button text" onclick={() => remove(chosen!)}>Remove Profile</button>
              <button class="adw-button text" disabled>View Details</button>
            </span>
          {/if}
        </div>
      {/if}
    </div>
  </PreferencesPage>
</Panel>

<style>
  .link { color: var(--adw-link); text-decoration: underline; text-underline-offset: 2px; }
  .chosen { background-color: color-mix(in srgb, var(--accent) 25%, transparent); background-clip: padding-box; } /* its line stays grey */
  .chosen.activatable:hover { background-color: color-mix(in srgb, var(--accent) 32%, transparent); }
  .chosen.activatable:active { background-color: color-mix(in srgb, var(--accent) 39%, transparent); }
  .activatable:last-child { min-height: 55px; padding-bottom: 3px; } /* the last profile has no line, but its height */
  .mark { flex: none; width: 16px; height: 16px; margin-right: 6px; } /* 12px, with the row's gap */
  .toggle { flex: none; display: flex; border-radius: 13px; }
  :global(:root[data-focus-ring]) .toggle:focus { outline: 2px solid color-mix(in srgb, var(--adw-accent) 50%, transparent); outline-offset: 1px; }
  .none { margin-right: 6px; opacity: .55; }
  .tools { display: flex; gap: 6px; margin-top: 6px; }
  .linked { display: flex; margin-left: auto; }
  .linked > :first-child { border-radius: 9px 0 0 9px; }
  .linked > :last-child { border-radius: 0 9px 9px 0; margin-left: -1px; } /* the two overlap by a line */
</style>
