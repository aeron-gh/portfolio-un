// A row dragged onto another takes its place (GtkDragSource, GtkDropTarget). Its id is in data-<name>.
import { grab } from '../../system/drag-grab';

const HIGHLIGHT = 'inset 0 0 0 1px var(--accent)';

export function dragRow(down: PointerEvent, name: string, over: (id: string | null) => void, drop: (to: string) => void): void {
  if (down.button !== 0) return;
  const row = down.currentTarget as HTMLElement;
  const from = { x: down.clientX, y: down.clientY };
  const stop = () => {
    removeEventListener('pointermove', watch);
    removeEventListener('pointerup', stop);
    removeEventListener('pointercancel', stop);
  };
  const watch = (e: PointerEvent) => {
    if (Math.abs(e.clientX - from.x) <= 8 && Math.abs(e.clientY - from.y) <= 8) return; // gtk-dnd-drag-threshold
    stop();
    let at: string | null = null;
    grab(e, {
      from,
      picture: () => {
        const { left, top, width, height } = row.getBoundingClientRect();
        const image = document.createElement('div');
        const copy = row.cloneNode(true) as HTMLElement;
        image.className = 'dnd-picture row-picture';
        image.style.cssText = `width: ${width}px; height: ${height}px; background: var(--adw-card-bg); color: var(--adw-card-fg)`;
        copy.style.boxShadow = HIGHLIGHT;
        image.append(copy);
        row.closest('.window')!.append(image); // where the window's colours reach it
        return { image, hotspot: { x: from.x - left, y: from.y - top } };
      },
      over: ({ x, y }) => {
        at = document.elementFromPoint(x, y)?.closest<HTMLElement>(`[data-${name}]`)?.dataset[name] ?? null;
        over(at);
        return at ? 'move' : null;
      },
      drop: () => drop(at!),
      end: () => over(null),
    });
  };
  addEventListener('pointermove', watch);
  addEventListener('pointerup', stop);
  addEventListener('pointercancel', stop);
}
