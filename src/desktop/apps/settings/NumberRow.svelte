<script lang="ts">
  // CcNumberRow: a combo row for one number, with its words.
  import ComboRow from '../adw/ComboRow.svelte';

  let { title, subtitle, choices, value, disabled = false, onchange }: {
    title: string;
    subtitle?: string;
    choices: [value: number, text: string][];
    value: number;
    disabled?: boolean;
    onchange: (value: number) => void;
  } = $props();
</script>

<ComboRow {title} {subtitle} {disabled} items={choices.map(([, text]) => text)} bind:selected={() => Math.max(0, choices.findIndex(([n]) => n === value)), (i) => onchange(choices[i][0])} />
