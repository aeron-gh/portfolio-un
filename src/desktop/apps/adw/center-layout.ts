// gtk_center_layout_distribute (gtkcenterlayout.c) with shrink_center_last off, for a title that does not expand.
// The sides never shrink: their minimum is their natural width. Returns where the title starts and its width.
export function centre(size: number, start: number, end: number, natural: number): { pos: number; width: number } {
  const width = Math.max(0, Math.min(size - start - end, natural));
  let pos = Math.floor(size / 2) - Math.floor(width / 2);
  if (start > pos) pos = start;
  else if (size - end < pos + width) pos = size - width - end;
  return { pos, width };
}
