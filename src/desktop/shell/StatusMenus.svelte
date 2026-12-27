<script lang="ts">
  // The buttons left of the system menu. They load when there is something to show.
  import { prefs } from '../system/prefs.svelte';
  import { session } from '../system/session.svelte';
  import AccessMenu from './AccessMenu.svelte';
  import InputMenu from './InputMenu.svelte';
</script>

{#if prefs.access && session.state !== 'login'}<AccessMenu />{/if}
{#if prefs.sources.includes(',')}{#key prefs.sources}<InputMenu />{/key}{/if}
