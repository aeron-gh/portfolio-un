<script lang="ts">
  // Marks on the page's root for the choices of Accessibility that styles and transitions follow.
  import { access } from '../system/access.svelte';

  $effect(() => {
    document.documentElement.toggleAttribute('data-status-shapes', access.statusShapes);
    document.documentElement.toggleAttribute('data-reduced-motion', access.reducedMotion);
  });
</script>
