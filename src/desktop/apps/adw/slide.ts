import { prefersReducedMotion } from 'svelte/motion';
import type { TransitionConfig } from 'svelte/transition';

/** AdwNavigationView's spring: stiffness 1000, mass 1, critically damped. */
const spring = (t: number) => 1 - (1 + 9.49 * t) * Math.exp(-9.49 * t);

/** A page pushed on top of another comes from the right, and goes there again. */
export function slide(_: Element, __: unknown, { direction }: { direction: 'in' | 'out' | 'both' }): TransitionConfig {
  if (prefersReducedMotion.current) return { duration: 0 };
  // The choice Reduced Motion: it fades in and out.
  if (document.documentElement.hasAttribute('data-reduced-motion')) return { duration: 300, css: (t, u) => `opacity: ${direction === 'out' ? 1 - spring(u) : spring(t)}` };
  return { duration: 300, css: (t, u) => `transform: translateX(${100 * (direction === 'out' ? spring(u) : 1 - spring(t))}%)` };
}
