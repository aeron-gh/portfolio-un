<svelte:options css="injected" />

<script lang="ts">
  import { initials } from './accounts';
  import { colorsOf, fontSize, isGenerated } from './avatar';

  // AdwAvatar: a round picture, or the initials.
  let { name, picture, size }: { name: string; picture: string; size: number } = $props();
  const drawn = $derived(!picture || isGenerated(picture));
  const [fg, top, bottom] = $derived(colorsOf(name));
</script>

<span class="avatar" role="img" aria-label="Avatar of {name}" style:width="{size}px" style:height="{size}px" style:color={fg} style:background={drawn ? `linear-gradient(${top}, ${bottom})` : undefined}>
  {#if drawn}<span style:font-size="{fontSize(name, size)}px">{initials(name)}</span>{:else}<img src={picture} alt="" />{/if}
</span>

<style>
  .avatar { flex: none; display: grid; place-items: center; overflow: hidden; border-radius: 50%; font-weight: bold; }
  img { width: 100%; height: 100%; object-fit: cover; }
</style>
