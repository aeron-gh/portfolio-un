// Plays a sound at the desktop's volume.
import { settings } from '../../system/settings.svelte';

/** Resolves when the sound is over, or cannot play. */
export async function play(
  url: string,
  pan = 0, // -1 for the left speaker, 1 for the right one
  level = 1, // the stream's own volume, 0 to 1
): Promise<void> {
  const audio = new Audio(url);
  audio.volume = settings.muted ? 0 : Math.min(1, (level * settings.volume) / 100);
  const context = pan ? new AudioContext() : null;
  context?.createMediaElementSource(audio).connect(new StereoPannerNode(context, { pan })).connect(context.destination);
  try {
    await audio.play();
    await new Promise((done) => (audio.onended = audio.onerror = done));
  } catch {
    /* the browser cannot play it */
  }
  void context?.close();
}
