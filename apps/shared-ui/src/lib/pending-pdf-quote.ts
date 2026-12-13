import { createStore } from "@tanstack/react-store";
import type { PdfSource } from "./pdf-quote";

export type PdfTextQuotePart = { text: string; source: PdfSource };
export type QuoteDraft = {
  id: string;
  moduleId: string;
  status: "draft" | "saving" | "error";
  error?: string;
} & (
  | { kind: "image"; file: File; source: PdfSource }
  | { kind: "text"; parts: readonly PdfTextQuotePart[] }
);
// The destination note owns its draft, including any background upload callbacks.
const createDraftStore = () => createStore<QuoteDraft | null>(null);
const drafts = new Map<string | null, ReturnType<typeof createDraftStore>>();

export function pdfQuoteStore(moduleId: string | null) {
  let store = drafts.get(moduleId);
  if (!store) {
    store = createDraftStore();
    drafts.set(moduleId, store);
  }
  return store;
}
