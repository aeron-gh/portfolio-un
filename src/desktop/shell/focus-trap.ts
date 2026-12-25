// Tab and Shift+Tab stay inside a modal dialog, as GNOME's modal grab keeps key focus inside it.
const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

export function trapFocus(node: HTMLElement): { destroy(): void } {
  const onkey = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const active = document.activeElement!;
    if (active !== document.body && !node.contains(active)) return; // in a dialog on top of this one
    const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((i) => !i.closest('[inert]'));
    if (!items.length) return;
    const at = items.indexOf(active as HTMLElement);
    const after = () => Math.max(0, items.findIndex((i) => active.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_FOLLOWING));
    const next = e.shiftKey ? (at <= 0 ? items.length : at) - 1 : at < 0 ? after() : (at + 1) % items.length;
    e.preventDefault();
    items[next].focus();
  };
  addEventListener('keydown', onkey, true);
  return { destroy: () => removeEventListener('keydown', onkey, true) };
}
