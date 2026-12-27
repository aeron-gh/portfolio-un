// When somebody last touched the mouse or a key, and where the pointer is (Meta.IdleMonitor). Events inside a frame are unknown.
export const input = { at: Date.now(), x: -1, y: -1 };
const heard = new Set<(e: Event) => void>();

function touched(e: Event): void {
  if (e instanceof MouseEvent) {
    if (e.type === 'pointermove' && e.clientX === input.x && e.clientY === input.y) return; // the page moved, not the pointer
    [input.x, input.y] = [e.clientX, e.clientY];
  }
  input.at = Date.now();
  for (const f of [...heard]) f(e);
}
for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(type, touched, { capture: true, passive: true });

/** Calls `f` at each touch, until the returned function is called. */
export function onInput(f: (e: Event) => void): () => void {
  heard.add(f);
  return () => void heard.delete(f);
}
