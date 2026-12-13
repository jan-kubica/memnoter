import { flip, shift, size } from "@floating-ui/dom";
import type { Editor } from "@tiptap/core";

// Native toolbars cover the WebView without necessarily resizing it.
// Use one flip decision with those insets for slash, mention and LaTeX menus.
export function suggestionLayout(editor: Editor, verticalPadding = 8) {
  const padding = () => {
    const style = getComputedStyle(editor.view.dom);
    return {
      top: 8 + (parseFloat(style.getPropertyValue("--top-inset")) || 0),
      bottom: 8 + (parseFloat(style.getPropertyValue("--bottom-inset")) || parseFloat(style.getPropertyValue("--native-bottom-inset")) || 0),
      left: 8, right: 8,
    };
  };
  return {
    flip: false,
    floatingUi: { middleware: [
      flip(() => ({ padding: padding(), crossAxis: false })),
      shift({ padding: 8 }),
      size(() => ({ padding: padding(), apply({ availableHeight, elements }) {
        elements.floating.style.setProperty("--suggestion-max-height", `${Math.max(0, availableHeight - verticalPadding)}px`);
      } })),
    ] },
  };
}
