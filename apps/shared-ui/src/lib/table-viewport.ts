// Body-level table overlays must respect both the wrapper's horizontal scroll
// and the note pane's vertical viewport.
export function tableViewport(table: HTMLTableElement, allowVerticalDrag = false) {
  let left = 0, right = window.innerWidth, top = 0, bottom = window.innerHeight;
  for (let parent = table.parentElement; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    const clipX = /(auto|scroll|hidden|clip)/.test(style.overflowX);
    const clipY = /(auto|scroll|hidden|clip)/.test(style.overflowY);
    if (!clipX && !clipY) continue;
    const bounds = parent.getBoundingClientRect();
    if (clipX) { left = Math.max(left, bounds.left); right = Math.min(right, bounds.right); }
    if (clipY && !(allowVerticalDrag && parent === table.parentElement)) { top = Math.max(top, bounds.top); bottom = Math.min(bottom, bounds.bottom); }
  }
  return { left, right, top, bottom };
}

// Prefer the space outside the table. When it fills the viewport, dock
// the actions directly above the visible Add row button instead.
export function tableActionPlacement(top: number, bottom: number, limit: number, caretBottom?: number) {
  const rowTop = Math.max(0, Math.min(bottom + 6, limit - 18));
  if (top >= 80) return { rowTop, toolbarTop: top - 6, above: true };
  if (bottom + 106 <= limit) return { rowTop, toolbarTop: bottom + 26, above: false };
  // A wrapped toolbar can take two lines. Keep it away from the line
  // being edited when all the available space is inside the table.
  if (caretBottom !== undefined && caretBottom > rowTop - 82) {
    return { rowTop, toolbarTop: top + 2, above: false };
  }
  return { rowTop, toolbarTop: Math.max(0, rowTop - 2), above: true };
}
