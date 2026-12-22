// The drag in Files (GtkDragSource): its picture, its targets and their wait. Loads on the first press of an item.
import { fs } from '../../fs/fs.svelte';
import { dirname, TRASH } from '../../fs/vfs';
import { iconFor } from '../../shell/file-icons';
import { grab } from '../../system/drag-grab';
import { regionsAt, THRESHOLD, type DragInfo, type Dragged, type Picture, type Region, type Spot } from './drag';
import { chooseAction, MAX_DRAWN, preferredAction, stackLayout, type Action } from './drop';
import { customIcon, fileIcon } from './icons';

/** HOVER_TIMEOUT (nautilus-dnd.h) and DROP_SWITCH_TIMEOUT (adw-tab-box.c). */
const HOVER = 500;
/** NAUTILUS_DRAG_SURFACE_ICON_SIZE */
const SIZE = 64;

/** get_paintable_for_drag_selection: the icons, thumbnails where there are, in a pile. */
function pile(paths: string[]): HTMLElement {
  const box = document.createElement('div');
  box.className = 'dnd-picture';
  box.style.filter = 'drop-shadow(0 2px 10px rgb(0 0 0 / 15%))';
  const shown = paths.slice(0, MAX_DRAWN);
  const at = stackLayout(shown.length);
  for (let i = shown.length - 1; i >= 0; i--) {
    const node = fs().stat(shown[i]);
    if (!node) continue;
    const img = document.createElement('img');
    img.src = customIcon(shown[i], node, SIZE) ?? (node.mime?.startsWith('image/') && node.url ? node.url : fileIcon(iconFor(shown[i], node), SIZE));
    img.alt = '';
    Object.assign(img.style, {
      position: 'absolute', left: `${at[i].x}px`, top: `${at[i].y}px`, width: `${SIZE}px`, height: `${SIZE}px`,
      objectFit: 'contain', filter: 'drop-shadow(0 1px 1px rgb(0 0 0 / 30%))',
    });
    box.append(img);
  }
  return box;
}

/** on_row_dragged: a copy of the row, at 80%, 14px in; the row itself is hidden meanwhile. */
function rowPicture(row: HTMLElement): HTMLElement {
  const r = row.getBoundingClientRect();
  const copy = row.cloneNode(true) as HTMLElement;
  copy.removeAttribute('aria-selected');
  copy.classList.add('dnd-picture');
  Object.assign(copy.style, { width: `${r.width}px`, height: `${r.height}px`, marginLeft: '14px', opacity: '0.8', color: getComputedStyle(row).color, background: 'none' });
  return copy;
}

/** nautilus_file_can_delete, as the view decides it: not read-only where it is, and not inside a trashed folder. */
function canDelete(path: string): boolean {
  const node = fs().stat(path);
  if (!node || node.readonly || fs().stat(dirname(path))?.readonly) return false;
  return !path.startsWith(`${TRASH}/`) || dirname(path) === TRASH;
}

/** `from`: where the press was, where a drop that does nothing slides back to. */
export function begin(dragged: Dragged, e: PointerEvent, from: { x: number; y: number }, picture?: Picture, onend?: () => void) {
  const look = { stat: (p: string) => fs().stat(p), canDelete };
  const source: readonly Action[] = dragged.kind === 'bookmark' ? ['move'] : dragged.paths.every(canDelete) ? ['copy', 'move'] : ['copy'];
  const info: DragInfo = { dragged, preferred: (place) => (dragged.kind === 'items' ? preferredAction(place, dragged.paths[0], look) : null) };

  let x = e.clientX;
  let y = e.clientY;
  let under: Region[] = [];
  let current: Region | null = null;
  let spot: Spot | null = null;
  let action: Action | null = null;
  let lit: HTMLElement | null = null;
  let hoverKey: string | null = null;
  let hoverFrom = { x, y };
  let timer = 0;
  let frame = 0;

  function arm() {
    clearTimeout(timer);
    const key = spot!.key;
    timer = window.setTimeout(() => {
      timer = 0;
      if (spot?.key !== key) return;
      spot.open?.run();
      requestAnimationFrame(() => held?.refresh()); // what is under the pointer has changed
    }, HOVER);
  }
  function over(keys: { shift: boolean; ctrl: boolean }): Action | null {
    under = regionsAt(document.elementFromPoint(x, y));
    let answered: Region | null = null;
    spot = null;
    for (const region of under) {
      spot = region.at(x, y, info);
      if (spot) {
        answered = region;
        break;
      }
    }
    if (answered !== current) {
      current?.leave?.();
      current = answered;
    }
    const far = Math.abs(x - hoverFrom.x) > THRESHOLD || Math.abs(y - hoverFrom.y) > THRESHOLD;
    if ((spot?.key ?? null) !== hoverKey) {
      clearTimeout(timer);
      timer = 0;
      hoverKey = spot?.key ?? null;
      hoverFrom = { x, y };
      if (spot?.open && !spot.open.moved) arm();
    } else if (spot?.open && far && (spot.open.restart || !timer)) {
      hoverFrom = { x, y };
      arm();
    }
    action = spot ? chooseAction(spot.action, { source, target: spot.accepts ?? ['copy', 'move'] }, keys) : null;
    const target = action ? (spot?.element ?? null) : null;
    if (target !== lit) {
      lit?.classList.remove('drop-active');
      target?.classList.add('drop-active');
      lit = target;
    }
    return action;
  }
  // gtk_list_base's autoscroll ticks each frame, whether the pointer moves or not.
  const tick = () => {
    frame = requestAnimationFrame(tick);
    if (under.some((region) => region.scroll?.(x, y))) held?.refresh();
  };

  const held = grab(e, {
    from,
    picture: () => {
      const image = picture ? rowPicture(picture.row) : pile(dragged.kind === 'items' ? dragged.paths : []);
      picture?.hide();
      document.body.append(image);
      return { image, hotspot: picture?.press ?? { x: 0, y: 0 } };
    },
    over: (at) => {
      ({ x, y } = at);
      return over(at);
    },
    drop: () => spot!.drop(action!),
    end: () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      lit?.classList.remove('drop-active');
      current?.leave?.();
      onend?.();
    },
  });
  if (held) frame = requestAnimationFrame(tick);
}
