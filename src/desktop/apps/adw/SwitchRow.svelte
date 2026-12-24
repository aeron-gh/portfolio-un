<script lang="ts">
  import './adw.css';
  import Switch from './Switch.svelte';

  // AdwSwitchRow: the whole row is the switch.
  let { title, subtitle, checked, disabled = false, onchange }: {
    title: string;
    subtitle?: string;
    checked: boolean;
    disabled?: boolean;
    onchange: (checked: boolean) => void;
  } = $props();
</script>

<button class="adw-row activatable" role="switch" aria-checked={checked} aria-label={title} {disabled} onclick={() => onchange(!checked)}>
  <span class="titles">{title}{#if subtitle}<span class="subtitle">{subtitle}</span>{/if}</span>
  <Switch {checked} />
</button>
