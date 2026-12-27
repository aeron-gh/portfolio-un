<svelte:options css="injected" />

<script lang="ts">
  // PPTP's "Advanced Properties": pptp-advanced-dialog of its plugin.
  import { untrack } from 'svelte';
  import CheckButton from '../adw/CheckButton.svelte';
  import ComboBox from '../adw/ComboBox.svelte';
  import Scrollbar from '../adw/Scrollbar.svelte';
  import SpinButton from '../adw/SpinButton.svelte';
  import type { AppProps } from '../registry';
  import tick from '../adw/assets/check-symbolic.svg?url';
  import GtkDialog from './GtkDialog.svelte';
  import type { Values } from './security';

  let { winId, args }: AppProps = $props();
  const { values, onapply } = untrack(() => args) as { values: Values; onapply: (to: Values) => void };
  let v = $state(values);

  const METHODS = ['PAP', 'CHAP', 'MSCHAP', 'MSCHAPv2', 'EAP'];
  const LEVELS = ['All Available (Default)', '128-bit (most secure)', '40-bit (less secure)'];
  const COMPRESSION = [
    ['bsd', 'Allow BSD data compression', 'Allow/disable BSD-Compress compression.\nconfig: nobsdcomp (when unchecked)'],
    ['deflate', 'Allow Deflate data compression', 'Allow/disable Deflate compression.\nconfig: nodeflate (when unchecked)'],
    ['vj', 'Use TCP header compression', 'Allow/disable Van Jacobson style TCP/IP header compression in both the transmit and the receive directions.\nconfig: novj (when unchecked)'],
  ];
  const UNIT = 'Enable custom index for ppp<n> device name.\n    config: unit <n>';

  /** Every method and compression is on at first, the rest is off. */
  const isOn = (id: string) => (METHODS.includes(id) || COMPRESSION.some(([c]) => c === id) ? v[id] !== 'off' : v[id] === 'on');
  const flip = (id: string) => (on: boolean) => (v[id] = on ? 'on' : 'off');
  /** Only the MSCHAP methods can be encrypted. Without them the box is grey, but it keeps its tick. */
  const canEncrypt = $derived(isOn('MSCHAP') || isOn('MSCHAPv2'));
  const encrypts = $derived(canEncrypt && isOn('mppe'));
  const isOff = (method: string) => encrypts && !method.startsWith('MSCHAP');

  let row = $state(0);
  let list = $state<HTMLElement>();
  const toggle = (method: string) => !isOff(method) && flip(method)(!isOn(method));
  function onkeydown(e: KeyboardEvent) {
    const to = { ArrowDown: row + 1, ArrowUp: row - 1, Home: 0, End: METHODS.length - 1 }[e.key];
    if (to !== undefined) row = Math.max(0, Math.min(METHODS.length - 1, to));
    else if (e.key === ' ' || e.key === 'Enter') toggle(METHODS[row]);
    else return;
    e.preventDefault();
    list?.children[row].scrollIntoView({ block: 'nearest' });
  }
</script>

<GtkDialog {winId} title="Advanced Properties" action="Apply" width={74} onaction={() => onapply($state.snapshot(v))}>
  <div class="page">
    <h2>Authentication</h2>
    <span class="hint">Allow the following authentication methods:</span>
    <div class="box" title={'Allow/disable authentication methods.\nconfig: refuse-pap, refuse-chap, refuse-mschap, refuse-mschap-v2, refuse-eap'}>
      <div class="methods" role="listbox" aria-label="Allow the following authentication methods:" aria-multiselectable="true" tabindex="0" data-takes-focus bind:this={list} {onkeydown}>
        {#each METHODS as method, i (method)}
          <!-- svelte-ignore a11y_click_events_have_key_events -- the list has them -->
          <div class="method" class:chosen={i === row} class:off={isOff(method)} role="option" aria-selected={isOn(method)} aria-disabled={isOff(method)} tabindex="-1" onclick={() => (row = i)}>
            <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
            <span class="tick" class:on={isOn(method)} style:--mark={`url(${tick})`} onclick={() => toggle(method)}></span>{method}
          </div>
        {/each}
      </div>
      <Scrollbar target={list} />
    </div>
    <h2>Security and Compression</h2>
    <span title="Note: MPPE encryption is only available with MSCHAP authentication methods. To enable this checkbox, select one or more of the MSCHAP authentication methods: MSCHAP or MSCHAPv2.">
      <CheckButton checked={isOn('mppe')} disabled={!canEncrypt} onchange={flip('mppe')}>Use Point-to-Point encryption (MPPE)</CheckButton>
    </span>
    <div class="line">
      <span class:off={!encrypts}>Security:</span>
      <ComboBox label="Security:" title={'Require the use of MPPE, with 40/128-bit encryption or all.\n    config: require-mppe, require-mppe-128 or require-mppe-40'} options={LEVELS} disabled={!encrypts} bind:value={() => v.level ?? LEVELS[0], (to) => (v.level = to)} />
    </div>
    <span title={'Allow MPPE to use stateful mode. Stateless mode is still attempted first.\nconfig: mppe-stateful (when checked)'}>
      <CheckButton checked={isOn('stateful')} disabled={!encrypts} onchange={flip('stateful')}>Allow stateful encryption</CheckButton>
    </span>
    {#each COMPRESSION as [id, label, title] (id)}
      <span {title}><CheckButton checked={isOn(id)} onchange={flip(id)}>{label}</CheckButton></span>
    {/each}
    <h2>Misc</h2>
    <span title={'Send LCP echo-requests to find out whether peer is alive.\nconfig: lcp-echo-failure and lcp-echo-interval'}><CheckButton checked={isOn('echo')} onchange={flip('echo')}>Send PPP echo packets</CheckButton></span>
    <div class="line">
      <span title={UNIT}><CheckButton checked={isOn('unit-on')} onchange={flip('unit-on')}>Use custom unit number:</CheckButton></span>
      <SpinButton flat label="Use custom unit number:" title={UNIT} min={0} max={65535} value={Number(v.unit ?? 0)} text={v.unit ?? '0'} disabled={!isOn('unit-on')} onchange={(n) => (v.unit = String(n))} />
    </div>
  </div>
</GtkDialog>

<style>
  .page { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 6px; padding: 24px; white-space: nowrap; }
  .page > * { flex: none; }
  h2 { margin: 12px 0 6px; font-size: 1em; font-weight: bold; line-height: 18px; }
  h2:first-child { margin-top: 0; }
  .hint { line-height: 18px; }
  .box { position: relative; height: 80px; background: var(--view-bg); }
  .methods { height: 100%; overflow-y: auto; scrollbar-width: none; outline: none; }
  .method { display: flex; align-items: center; gap: 9px; height: 24px; padding-left: 5px; }
  .chosen { background: color-mix(in srgb, var(--accent) 25%, transparent); }
  .tick { flex: none; width: 20px; height: 20px; border-radius: 6px; box-shadow: inset 0 0 0 2px color-mix(in srgb, currentColor 15%, transparent); }
  .tick.on { background: var(--accent); box-shadow: none; }
  .tick.on::before { content: ''; display: block; width: 20px; height: 20px; background: #fff; mask: var(--mark) center / 14px no-repeat; }
  .off { color: color-mix(in srgb, currentColor 50%, transparent); }
  .off .tick.on { background: color-mix(in srgb, currentColor 3%, transparent); }
  :global(:root[data-style='dark']) .off:not(.chosen) .tick.on { background: color-mix(in srgb, currentColor 8%, transparent); }
  .off .tick.on::before { background: currentColor; }
  .chosen .tick.on { background: color-mix(in srgb, var(--accent) 25%, transparent); }
  .line { display: flex; align-items: center; gap: 6px; }
  .line > :global(.combo) { flex: none; }
  .line > :global(.spin) { flex: none; width: 118px; margin-left: auto; }
</style>
