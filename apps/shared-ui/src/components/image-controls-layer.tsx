import { useLayoutEffect, useRef, type ReactNode } from "react";
import { autoUpdate, computePosition, flip, hide, offset, shift } from "@floating-ui/dom";
import { createPortal } from "react-dom";

// Use the resize wrapper so the controls share the image's size and scrolling.
export function ImageControlsLayer({ anchor, children }: {
  anchor: HTMLElement | null;
  children: ReactNode;
}) {
  const controls = <span className="note-image-controls" aria-label="Image controls" contentEditable={false}
    onPointerDown={event => event.stopPropagation()}
    onMouseDown={event => {
      // Toolbar buttons keep the node selected and the native keyboard closed.
      // Description inputs still need ordinary focus and text selection.
      if (!(event.target instanceof Element) || !event.target.closest("input, textarea")) event.preventDefault();
      event.stopPropagation();
    }}>
    {children}
  </span>;
  return anchor ? createPortal(controls, anchor) : controls;
}

// Keep the fields next to the ellipsis without clipping them to a narrow
// image, table cell or scroll pane. The inputs still save on blur.
export function ImageDescriptionPanel({ anchor, children }: {
  anchor: HTMLElement | null;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const button = anchor?.querySelector(".note-image-menu-button");
    const element = panel.current;
    if (!button || !element) return;
    let active = true;
    const stop = autoUpdate(button, element, () => {
      void computePosition(button, element, {
        strategy: "fixed", placement: "bottom-end",
        middleware: [offset(4), flip({ padding: 8 }), shift({ padding: 8, crossAxis: true }), hide()],
      }).then(({ x, y, middlewareData }) => {
        if (!active) return;
        Object.assign(element.style, {
          left: `${x}px`, top: `${y}px`, visibility: middlewareData.hide?.referenceHidden ? "hidden" : "visible",
        });
      });
    });
    return () => { active = false; stop(); };
  }, [anchor]);
  return createPortal(<div ref={panel} className="note-image-description floating-surface">{children}</div>, document.body);
}
