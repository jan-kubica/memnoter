import type { InkDocument } from "./portable-ink";

type Owner = { moduleId: string; imageId: string };
const key = (owner: Owner) => `portable-ink:${JSON.stringify([owner.moduleId, owner.imageId])}`;

// Web Locks are origin-wide and released automatically if the webview disappears.
// Older hosts without Web Locks still compare their last checkpoint before writing.
export async function withDrawingLock<T>(owner: Owner, edit: () => Promise<T>) {
  if (!navigator.locks) return edit();
  return navigator.locks.request(key(owner), { ifAvailable: true }, lock => {
    if (!lock) throw new Error("This drawing is open in another window. Close it there first.");
    return edit();
  });
}

export function openDraft(owner: Owner, storage = localStorage) {
  const name = key(owner);
  let previous = storage.getItem(name);
  const session = crypto.randomUUID();
  return {
    retained: previous,
    checkpoint(document: InkDocument, base: string | null) {
      if (!navigator.locks && storage.getItem(name) !== previous) return false;
      const next = JSON.stringify({ document, base, draftId: session });
      storage.setItem(name, next);
      previous = next;
      return true;
    },
    receipt(): string | null {
      return previous ? JSON.parse(previous).draftId ?? null : null;
    },
    discard() {
      if (storage.getItem(name) === previous) storage.removeItem(name);
    },
  };
}

// A successful publication may be acknowledged after another editor has opened
// or even after a worksheet is reloaded. Never delete a newer checkpoint.
export async function acknowledgeDraft(owner: Owner, draftId: string | null, storage = localStorage) {
  const remove = () => {
    const name = key(owner);
    const saved = storage.getItem(name);
    if (saved && (JSON.parse(saved).draftId ?? null) === draftId) storage.removeItem(name);
  };
  if (!navigator.locks) return remove();
  await navigator.locks.request(key(owner), { ifAvailable: true }, lock => { if (lock) remove(); });
}
