import { readPdfSearchText } from "@/lib/pdf-page-requests";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { ToolButton } from "./ui/tool-button";
import { FIND_EVENT } from "@/lib/app-events";
import { acceptsPdfShortcut, action, formatKeys, matchesShortcut } from "@/lib/shortcuts";

type Match = { page: number; start: number; end: number };

export function usePdfFind(pdf: PDFDocumentProxy | null, root: RefObject<HTMLDivElement | null>, fullscreen: boolean, jump: (page: number) => void) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [texts, setTexts] = useState<string[]>([]);
  const [failed, setFailed] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [current, setCurrent] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const cache = useRef<{ pdf: PDFDocumentProxy; texts: string[] } | null>(null);
  useEffect(() => { setOpen(false); setQuery(""); setTexts([]); setFailed(0); setCurrent(0); cache.current = null; }, [pdf]);
  useEffect(() => {
    if (!pdf || !open || cache.current?.pdf === pdf) return;
    let cancelled = false;
    setFailed(0);
    void readPdfSearchText(pdf, () => cancelled).then(result => {
      if (!result || cancelled) return;
      if (!result.failed) cache.current = { pdf, texts: result.texts };
      setTexts(result.texts);
      setFailed(result.failed);
    });
    return () => { cancelled = true; };
  }, [pdf, open, attempt]);
  const matches = useMemo(() => {
    if (!open || !query) return [];
    const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"), "gi");
    return texts.flatMap((text, index) => Array.from(text.matchAll(pattern), match => ({ page: index + 1, start: match.index, end: match.index + match[0].length })));
  }, [texts, query, open]);
  const selected = matches[current];
  const jumpRef = useRef(jump); jumpRef.current = jump;
  useEffect(() => { if (selected) jumpRef.current(selected.page); }, [selected]);
  const show = () => { setOpen(true); requestAnimationFrame(() => { input.current?.focus(); input.current?.select(); }); };
  const close = () => { setOpen(false); setQuery(""); setCurrent(0); root.current?.focus(); };
  const step = (delta: number) => { if (matches.length) setCurrent(value => (value + delta + matches.length) % matches.length); };
  useEffect(() => {
    const scopes = () => [root.current, fullscreen ? document.getElementById("pdf-toolbar") : null];
    const canFindFrom = (target: EventTarget | null) => target instanceof Element &&
      scopes().some(scope => scope?.contains(target)) &&
      !target.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]') &&
      (target === input.current || !target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]'));
    const handle = (event: KeyboardEvent) => {
      const target = event.target;
      if (!canFindFrom(target) || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
      if (matchesShortcut(event, action("find.open").keys)) { event.preventDefault(); event.stopPropagation(); show(); }
      else if (open && !event.defaultPrevented && !event.repeat && !event.isComposing && (target === input.current || acceptsPdfShortcut(event, scopes())) && (matchesShortcut(event, action("find.next").keys) || matchesShortcut(event, action("find.previous").keys))) {
        event.preventDefault(); event.stopPropagation(); step(matchesShortcut(event, action("find.previous").keys) ? -1 : 1);
      }
      else if (open && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    };
    const nativeFind = (event: Event) => {
      if (canFindFrom(document.activeElement)) {
        event.stopImmediatePropagation(); show();
      }
    };
    window.addEventListener("keydown", handle, true);
    window.addEventListener(FIND_EVENT, nativeFind, true);
    return () => { window.removeEventListener("keydown", handle, true); window.removeEventListener(FIND_EVENT, nativeFind, true); };
  });
  const button = <ToolButton label="Find in PDF" hint={formatKeys(action("find.open").keys)} pressed={open} disabled={!pdf && !open} onClick={() => open ? close() : show()}><Search /></ToolButton>;
  const bar = open && <div role="search" aria-label="Find in PDF" className="flex shrink-0 flex-wrap items-center gap-1 bg-background p-1">
    <input ref={input} aria-label="Find in PDF" placeholder="Find" className="h-7 min-w-16 flex-1 rounded-md bg-muted px-2 text-sm pointer-coarse:h-11 pointer-coarse:text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring" spellCheck={false} autoCapitalize="off" autoCorrect="off" value={query} onChange={event => { setQuery(event.target.value); setCurrent(0); }} onKeyDown={event => {
      if (["Enter", "ArrowDown", "ArrowUp"].includes(event.key)) { event.preventDefault(); step(event.key === "ArrowUp" || event.shiftKey ? -1 : 1); }
    }} />
    <span role="status" className="shrink-0 text-xs text-muted-foreground tabular-nums">{!failed && query && cache.current?.pdf !== pdf ? "Searching…" : `${selected ? current + 1 : 0} / ${matches.length}`}</span>
    <ToolButton label="Previous PDF match" hint={formatKeys(action("find.previous").keys)} size="icon-xs" disabled={!matches.length} onClick={() => step(-1)}><ChevronUp /></ToolButton>
    <ToolButton label="Next PDF match" hint={formatKeys(action("find.next").keys)} size="icon-xs" disabled={!matches.length} onClick={() => step(1)}><ChevronDown /></ToolButton>
    {failed > 0 && <button type="button" className="basis-full text-left text-xs text-destructive underline" onClick={() => { setCurrent(0); setAttempt(value => value + 1); }}>
      {failed} {failed === 1 ? "page" : "pages"} skipped. Retry
    </button>}
  </div>;
  return { button, bar, matches, selected, toggle: () => open ? close() : show() };
}

// Ranges leave PDF.js's text nodes intact for selection, copying and annotations.
export function PdfFindHighlights({ layer, matches, selected, ready }: { layer: RefObject<HTMLDivElement | null>; matches: Match[]; selected?: Match; ready: unknown }) {
  const [rects, setRects] = useState<{ left: number; top: number; width: number; height: number; current: boolean }[]>([]);
  const active = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = layer.current;
    if (!element || !ready || !matches.length) { setRects(previous => previous.length ? [] : previous); return; }
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: node => node.nodeType === Node.TEXT_NODE || node.nodeName === "BR" ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP });
    const nodes: { node: Node; start: number; end: number }[] = [];
    let offset = 0;
    while (walker.nextNode()) { const node = walker.currentNode; const start = offset; offset += node.nodeName === "BR" ? 1 : node.textContent?.length ?? 0; nodes.push({ node, start, end: offset }); }
    const bounds = element.getBoundingClientRect();
    setRects(matches.flatMap(match => {
      const first = nodes.find(node => node.end > match.start), last = nodes.find(node => node.end >= match.end);
      if (!first || !last) return [];
      const range = document.createRange();
      if (first.node.nodeName === "BR") range.setStartBefore(first.node);
      else range.setStart(first.node, match.start - first.start);
      if (last.node.nodeName === "BR") range.setEndAfter(last.node);
      else range.setEnd(last.node, match.end - last.start);
      return Array.from(range.getClientRects()).filter(rect => rect.width > 0 && rect.height > 0).map(rect => ({ left: rect.left - bounds.left, top: rect.top - bounds.top, width: rect.width, height: rect.height, current: match === selected }));
    }));
  }, [layer, matches, selected, ready]);
  useLayoutEffect(() => { active.current?.scrollIntoView({ block: "center", inline: "nearest" }); }, [rects]);
  return <div className="pointer-events-none absolute inset-0">{rects.map((rect, index) => <div key={index} ref={rect.current ? active : undefined} data-pdf-find-match={rect.current ? "current" : "match"} className={rect.current ? "absolute rounded-sm bg-primary/50 outline outline-2 outline-primary" : "absolute rounded-sm bg-primary/25"} style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }} />)}</div>;
}
