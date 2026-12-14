import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TableMap } from "@tiptap/pm/tables";
import type { Editor } from "@tiptap/react";
import { tableActionPlacement, tableViewport } from "@/lib/table-viewport";
import { Plus } from "lucide-react";
import { TableBubbleActions } from "@/components/table-bubble-actions";
import { IconTooltip } from "@/components/icon-tooltip";

type Placement = { table: HTMLTableElement; left: number; top: number; right: number; bottom: number; limit: number; caret: boolean; caretBottom?: number };

// Lives outside contenteditable: these controls never enter copied HTML or Yjs.
export function TableControls({ editor, notesShortcuts }: { editor: Editor; notesShortcuts: boolean }) {
  const [placement, setPlacement] = useState<Placement | null>(null);
  const overlay = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = editor.view.dom;
    let hovered: HTMLTableElement | null = null;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (editor.isDestroyed) return;
      const { selection } = editor.state;
      let active: HTMLTableElement | null = null;
      for (let depth = selection.$from.depth; depth > 0; depth--) {
        if (selection.$from.node(depth).type.name === "table") {
          const dom = editor.view.nodeDOM(selection.$from.before(depth));
          if (dom instanceof HTMLElement) active = dom.matches("table") ? dom as HTMLTableElement : dom.querySelector("table");
          break;
        }
      }
      const focused = editor.view.hasFocus() || !!overlay.current?.contains(document.activeElement);
      const table = hovered?.isConnected ? hovered : focused ? active : null;
      if (!editor.isEditable || !table || !table.getClientRects().length) { setPlacement(null); return; }
      const rect = table.getBoundingClientRect();
      const clip = tableViewport(table);
      const left = Math.max(rect.left, clip.left, 8);
      const right = Math.min(rect.right, clip.right, window.innerWidth - 24);
      if (rect.bottom < clip.top || rect.top > clip.bottom || right <= left) { setPlacement(null); return; }
      const top = Math.max(rect.top, clip.top), bottom = Math.min(rect.bottom, clip.bottom);
      const limit = rect.bottom > clip.bottom ? clip.bottom : window.innerHeight;
      const caret = focused && table === active && selection.empty;
      const caretBottom = caret && top < 80 && bottom + 106 > limit
        ? editor.view.coordsAtPos(selection.from).bottom : undefined;
      setPlacement({ table, left, right, top, bottom, limit, caret, caretBottom });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const over = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      // Don't retarget a focused button when the pointer crosses another table.
      if (overlay.current?.contains(target) || overlay.current?.contains(document.activeElement)) return;
      const table = root.contains(target) ? target.closest("table") : null;
      if (!table && hovered?.isConnected) {
        const rect = hovered.getBoundingClientRect();
        // Keep the edge reachable while crossing the resize gutter.
        if (event.clientY >= rect.bottom && event.clientY <= rect.bottom + 24 && event.clientX >= rect.left && event.clientX <= rect.right) return;
        if (event.clientX >= rect.right && event.clientX <= rect.right + 24 && event.clientY >= rect.top && event.clientY <= rect.bottom) return;
      }
      hovered = table;
      schedule();
    };
    const leave = () => {
      if (!overlay.current?.contains(document.activeElement)) hovered = null;
      schedule();
    };
    const blurControls = (event: FocusEvent) => {
      const controls = overlay.current;
      if (!(event.target instanceof Node) || !controls?.contains(event.target)) return;
      if (event.relatedTarget instanceof Node && controls.contains(event.relatedTarget)) return;
      hovered = null;
      schedule();
    };
    document.addEventListener("focusout", blurControls);
    editor.on("transaction", schedule).on("focus", schedule).on("blur", schedule);
    document.addEventListener("pointermove", over);
    document.addEventListener("pointerleave", leave);
    document.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      editor.off("transaction", schedule).off("focus", schedule).off("blur", schedule);
      document.removeEventListener("focusout", blurControls);
      document.removeEventListener("pointermove", over);
      document.removeEventListener("pointerleave", leave);
      document.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
    };
  }, [editor]);

  if (!placement) return null;
  const { table, left, right, top, bottom, caret } = placement;
  const { rowTop, toolbarTop, above } = tableActionPlacement(top, bottom, placement.limit, placement.caretBottom);
  const append = (column: boolean) => {
    const pos = editor.view.posAtDOM(table, 0);
    const $pos = editor.state.doc.resolve(pos);
    const depth = $pos.node().type.name === "table" ? $pos.depth : $pos.depth + 1;
    const node = $pos.node(depth);
    // TableMap handles merged cells and cells containing only block images.
    const map = TableMap.get(node);
    const lastCell = $pos.start(depth) + map.map[map.map.length - 1];
    editor.chain().focus().setCellSelection({ anchorCell: lastCell })[column ? "addColumnAfter" : "addRowAfter"]().run();
  };
  return createPortal(<div ref={overlay} data-table-controls onMouseDown={event => event.preventDefault()}>
    <IconTooltip label="Add column">
      <button type="button" className="table-edge table-edge-column bg-muted text-muted-foreground hover:bg-control-accent/15 hover:text-link focus-visible:bg-control-accent/15 focus-visible:text-link focus-visible:outline-hidden focus-visible:inset-ring-2 focus-visible:inset-ring-ring" aria-label="Add column" style={{ left: right + 6, top, height: bottom - top }} onClick={() => append(true)}><Plus size={14} /></button>
    </IconTooltip>
    <IconTooltip label="Add row" hint="Tab in last cell">
      <button type="button" className="table-edge table-edge-row bg-muted text-muted-foreground hover:bg-control-accent/15 hover:text-link focus-visible:bg-control-accent/15 focus-visible:text-link focus-visible:outline-hidden focus-visible:inset-ring-2 focus-visible:inset-ring-ring" aria-label="Add row" style={{ left, top: rowTop, width: right - left }} onClick={() => append(false)}><Plus size={14} /></button>
    </IconTooltip>
    {caret && <div role="toolbar" aria-label="Table actions" className="table-caret-toolbar max-h-[min(4.5rem,45dvh)] overflow-y-auto overscroll-contain floating-surface bg-popover text-popover-foreground shadow-md" style={{ left: Math.max(8, Math.min(left, window.innerWidth - 464)), top: toolbarTop, transform: above ? "translateY(-100%)" : undefined }}>
      <TableBubbleActions editor={editor} notesShortcuts={notesShortcuts} />
    </div>}
  </div>, editor.view.dom.parentElement ?? document.body);
}
