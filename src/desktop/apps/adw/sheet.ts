// How a dialog comes and goes: AdwFloatingSheet, and AdwBottomSheet in a small window.
import { prefersReducedMotion } from 'svelte/motion';
import type { TransitionConfig } from 'svelte/transition';

/** AdwSpringAnimation from 0 to 1 with mass 1: where it is after `s` seconds. */
export function spring(s: number, damping: number, stiffness: number): number {
  const w = Math.sqrt(stiffness);
  const b = damping * w;
  const x = Math.sqrt(w * w - b * b);
  return 1 - Math.exp(-b * s) * (x ? Math.cos(x * s) + (b / x) * Math.sin(x * s) : 1 + b * s);
}

/** Its length in ms. Opening ends when the swing is below epsilon, closing when it is there for the first time (clamp). */
export function springTime(out: boolean, damping: number, stiffness: number, epsilon: number): number {
  if (!out) return (-Math.log(epsilon) / (damping * Math.sqrt(stiffness))) * 1000;
  let ms = 1;
  while (spring(ms / 1000, damping, stiffness) < 1 - epsilon) ms++;
  return ms;
}

/** Gives the focus back to what has it now. Only once, so that it takes nothing from a dialog that opened since. */
export function focusBack(options?: FocusOptions): () => void {
  let before = document.activeElement as HTMLElement | null;
  return () => {
    if (before?.isConnected) before.focus(options);
    before = null;
  };
}

type Options = {
  /** The dark layer behind the dialog, which only fades. */
  dim?: boolean;
  /** Without motion: the dialog is a window of its own. */
  still?: boolean;
  /** Never a bottom sheet (presentation-mode). */
  floating?: boolean;
  /** Called as soon as the dialog starts to go. */
  leave?: () => void;
};

export function sheet(el: Element, { dim, still, floating, leave }: Options, { direction }: { direction: 'in' | 'out' | 'both' }): TransitionConfig {
  const out = direction === 'out';
  if (out) leave?.();
  if (still || prefersReducedMotion.current) return { duration: 0 };
  const { clientWidth, clientHeight } = el.parentElement!;
  const low = !floating && (clientWidth <= 450 || clientHeight <= 360); // as the @container rule of the dialogs
  const fade = document.documentElement.hasAttribute('data-reduced-motion'); // the choice Reduced Motion
  const [damping, stiffness, epsilon] = low ? [fade ? 1 : 0.8, 400, 0.0001] : [fade ? 1 : 0.62, 500, 0.01];
  const duration = springTime(out, damping, stiffness, epsilon);
  return {
    duration,
    css: (t, u) => {
      const gone = spring(((out ? u : t) * duration) / 1000, damping, stiffness);
      const at = out ? 1 - gone : gone;
      const shown = Math.min(Math.max(at, 0), 1);
      if (dim || fade) return `opacity: ${shown}`;
      // ponytail: a bottom sheet does not stretch the 1.5% past its height that the real one does
      return low ? `transform: translateY(${100 * (1 - shown)}%)` : `opacity: ${shown}; transform: scale(${0.8 + 0.2 * at})`;
    },
  };
}
