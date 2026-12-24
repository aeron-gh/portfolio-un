// Quick Settings rules from GNOME Shell 50 (status/*.js): Power Mode's profiles and toggle, the radios and airplane mode.
// Its icons are in status.ts, which the top bar loads at the start.
import type { PowerMode, Settings } from '../system/settings';

/** power-profiles-daemon lists them low → high; the menu shows them reversed. */
export const PROFILES: { id: PowerMode; name: string; icon: string }[] = [
  { id: 'performance', name: 'Performance', icon: 'power-profile-performance-symbolic' },
  { id: 'balanced', name: 'Balanced', icon: 'power-profile-balanced-symbolic' },
  { id: 'power-saver', name: 'Power Saver', icon: 'power-profile-power-saver-symbolic' },
];

export function profileOf(id: PowerMode): { id: PowerMode; name: string; icon: string } {
  return PROFILES.find((p) => p.id === id) ?? PROFILES[1];
}

/** A click on the Power Mode tile goes back to Balanced, or to the last other profile. */
export function powerModeClick(mode: PowerMode, last: Exclude<PowerMode, 'balanced'>): PowerMode {
  return mode === 'balanced' ? last : 'balanced';
}

export type Radios = Pick<Settings, 'wifi' | 'bluetooth' | 'airplane'>;

/** rfkill: airplane mode turns every radio off and leaving it turns them all on; turning one radio on ends it. */
export function setRadio(r: Radios, which: keyof Radios, on: boolean): Radios {
  if (which === 'airplane') return { wifi: !on, bluetooth: !on, airplane: on };
  return { ...r, [which]: on, airplane: on ? false : r.airplane };
}

/** PA_VOLUME_UI_MAX, 11 dB over 100%: how far the volume goes with Overamplification. */
export const MAX_AMPLIFIED = 1.525;

/** Unmuting, or a click at 0, brings a silent volume back to 25% (volume.js, cc-volume-slider.c). */
export function toggleMute({ volume, muted }: Pick<Settings, 'volume' | 'muted'>): Pick<Settings, 'volume' | 'muted'> {
  return volume === 0 ? { volume: 25, muted: false } : { volume, muted: !muted };
}
