<svelte:options css="injected" />

<script lang="ts">
  // The apps that asked for the camera or the location. Only sandboxed ones ask, and none here did.
  import Group from './Group.svelte';

  let { description, none }: { description: string; none: string } = $props();
</script>

<Group title="Permitted Apps" {description}>
  <div class="adw-boxed-list"><p>{none}</p></div>
</Group>

<style>
  p { margin: 0; padding: 18px; line-height: 18px; text-align: center; opacity: .55; } /* .dim-label.cc-placeholder-row */
</style>
