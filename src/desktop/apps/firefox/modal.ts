/** The keys of a window over New Tab: Escape closes it, and Tab stays inside. */
export const modalKeys = (box: () => HTMLElement, close: () => void) => (e: KeyboardEvent): void => {
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    return close();
  }
  if (e.key !== 'Tab' || e.ctrlKey || e.altKey) return;
  const all = [...box().querySelectorAll<HTMLElement>('input, button')];
  const now = document.activeElement;
  if (now !== (e.shiftKey ? all[0] : all.at(-1)) && !(e.shiftKey && now === box())) return;
  e.preventDefault();
  (e.shiftKey ? all.at(-1) : all[0])!.focus();
};
