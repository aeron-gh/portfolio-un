<svelte:options css="injected" />

<script lang="ts">
  // The strength under a new password: a level bar of five steps, coloured by users.css.
  import LevelBar from '../adw/LevelBar.svelte';

  let { level }: { level: number } = $props();
</script>

<div><LevelBar value={level / 5} colour={level < 2 ? '#cc0000' : level < 3 ? '#f5ce00' : '#73d216'} label="Password strength" /></div>

<style>
  div { margin-top: 12px; }
</style>
