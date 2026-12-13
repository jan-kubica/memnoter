import { PresentationViewer } from "./presentation/preload";
import { createElement, lazy, type ComponentType } from "react";
import { FileText, Presentation, SquareSigma, TextInitial } from "lucide-react";
import type { PdfViewer } from "@/components/pdf-viewer";
import type { ComponentProps } from "react";

type Viewer = ComponentType<ComponentProps<typeof PdfViewer>>;
export const documentKinds = {
  pdf: { kind: "pdf", label: "PDF", subject: "PDF", extensions: ["pdf"], mime: "application/pdf", icon: FileText, editable: false, viewer: lazy(() => import("@/components/pdf-viewer").then(m => ({ default: m.PdfViewer }))) },
  docx: { kind: "docx", label: "Word", subject: "Word document", extensions: ["docx"], mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", icon: TextInitial, editable: true, viewer: lazy(() => import("@/components/word-editor").then(m => ({ default: m.WordEditor }))) },
  latex: { kind: "latex", label: "LaTeX", subject: "LaTeX document", extensions: ["tex"], mime: "application/vnd.memnoter.latex+zip", icon: SquareSigma, editable: true, viewer: lazy(() => import("@/components/latex-editor/document").then(m => ({ default: m.LatexDocument }))) },
  pptx: { kind: "pptx", label: "PowerPoint", subject: "PowerPoint presentation", extensions: ["pptx"], mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", icon: Presentation, editable: true, viewer: PresentationViewer },
} satisfies Record<string, { kind: string; label: string; subject: string; extensions: string[]; mime: string; icon: typeof FileText; editable: boolean; viewer: Viewer }>;
export type DocumentKind = keyof typeof documentKinds;
export const documentExtensions = Object.values(documentKinds).flatMap(kind => kind.extensions);
export function acceptsDocument(name: string) {
  const extension = name.split(".").pop()?.toLowerCase();
  return extension === "zip" || extension === "doc" || extension === "ppt" || documentExtensions.some(item => item === extension);
}
export function documentDisplayName(name: string) {
  const dot = name.lastIndexOf(".");
  return dot >= 0 && [...documentExtensions, "zip"].some(extension => extension === name.slice(dot + 1).toLowerCase()) ? name.slice(0, dot) : name;
}
export function documentDownloadName(name: string, kind: DocumentKind) {
  const extension = documentKinds[kind].extensions[0];
  return name.toLowerCase().endsWith(`.${extension}`) ? name : `${name}.${extension}`;
}
export function documentLabel(doc: { kind: DocumentKind; available: boolean; pageCount: number | null }) {
  if (!doc.available) return "Downloading";
  if (doc.kind === "pdf" && doc.pageCount !== null) return doc.pageCount === 1 ? "1 page" : `${doc.pageCount} pages`;
  return documentKinds[doc.kind].label;
}

export function DocumentIcon({ kind, className }: { kind: DocumentKind; className?: string }) {
  return createElement(documentKinds[kind].icon, { className });
}
