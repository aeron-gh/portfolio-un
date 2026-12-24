// NightLightPreview: Settings shows the night colour for five seconds while its slider moves.
export const night = $state({ preview: false });

let timer: ReturnType<typeof setTimeout> | undefined;
export function previewNight(): void {
  night.preview = true;
  clearTimeout(timer);
  timer = setTimeout(() => (night.preview = false), 5000);
}
