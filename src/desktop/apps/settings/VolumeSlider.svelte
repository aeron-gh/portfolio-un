<svelte:options css="injected" />

<script lang="ts">
  // cc-volume-slider.blp and .c: the button that mutes, and the slider.
  import { icon } from '../../icons';
  import { MAX_AMPLIFIED, toggleMute } from '../../shell/quick-settings';
  import Scale from '../adw/Scale.svelte';

  let { volume, muted, amplified = false, onchange }: {
    /** In percent. */
    volume: number;
    muted: boolean;
    /** The slider goes over 100%, with a mark there. */
    amplified?: boolean;
    onchange: (to: { volume: number; muted: boolean }) => void;
  } = $props();

  const max = $derived(amplified ? MAX_AMPLIFIED : 1);
  const value = $derived(muted ? 0 : volume / 100);
  /** update_volume_icon: by the share of the slider, so 100% is medium when it goes to 150%. */
  const level = $derived.by(() => {
    const percent = (100 * value) / max;
    return percent === 0 ? 'muted' : percent < 30 ? 'low' : percent > 30 && percent < 70 ? 'medium' : 'high';
  });
</script>

<span class="volume">
  <button class="adw-button flat image" aria-label={muted ? 'Unmute' : 'Mute'} title={muted ? 'Unmute' : 'Mute'} onclick={() => onchange(toggleMute({ volume, muted }))}>
    <span class="sym" style:--icon={`url(${icon(`audio-volume-${level}-symbolic`)})`}></span>
  </button>
  <Scale
    label="Volume"
    {value}
    {max}
    step={0.01}
    page={0.1}
    marks={amplified ? [1] : []}
    markText="100%"
    text={`${Math.round(value * 100)}%`}
    onchange={(v) => onchange({ volume: Math.round(v * 100), muted: false })}
  />
</span>

<style>
  .volume { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; }
</style>
