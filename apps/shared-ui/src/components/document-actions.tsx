import { DocumentIcon, documentKinds, documentDownloadName } from "@/lib/document-kinds";
import { useId, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FolderInput, FolderPlus, Maximize2, PanelRight, Pencil, Trash2 } from "lucide-react";
import { deleteDocument, renameDocument, type DocumentRecord } from "@/lib/documents";
import { documentName } from "@/lib/pdf-state";
import { documentsKey } from "@/lib/use-documents";
import { ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem, ContextMenuSeparator } from "./ui/context-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from "./ui/dialog";
import { Field, FieldError, FieldGroup } from "./ui/field";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Button } from "./ui/button";
export function RenameDocumentDialog({ doc, onClose }: { doc: DocumentRecord; onClose: () => void }) {
  const id = useId();
  const client = useQueryClient();
  const [original] = useState(() => documentName(doc.name));
  const [name, setName] = useState(original);
  const mutation = useMutation({
    mutationFn: (next: string) => renameDocument({ id: doc.id, name: next }),
    onSuccess: (_, next) => {
      client.setQueriesData<DocumentRecord[]>({
        queryKey: documentsKey,
        predicate: query => query.queryKey.length === 1 || query.queryKey[1] === doc.moduleId,
      }, records => records?.map(record => record.id === doc.id ? { ...record, name: next } : record));
      void client.invalidateQueries({ queryKey: documentsKey });
      onClose();
    },
  });
  return <Dialog open onOpenChange={open => { if (!open && !mutation.isPending) onClose(); }}><DialogContent>
    <form onSubmit={event => {
      event.preventDefault();
      if (mutation.isPending || !name.trim()) return;
      // The input already contains the stem. A second suffix may belong to the name.
      if (name === original) return onClose();
      mutation.mutate(documentDownloadName(name.trim(), doc.kind));
    }}>
      <DialogHeader><DialogTitle>{doc.kind === "pdf" ? "Rename PDF" : "Rename document"}</DialogTitle></DialogHeader>
      <FieldGroup className="pb-2 pt-4">
        <Field data-invalid={!!mutation.error}>
          <Label htmlFor={id}>Name</Label>
          <Input id={id} autoFocus value={name} onChange={event => setName(event.target.value)} disabled={mutation.isPending} required
            aria-invalid={!!mutation.error} aria-describedby={mutation.error ? `${id}-error` : undefined} />
          <FieldError id={`${id}-error`}>{mutation.error?.message}</FieldError>
        </Field>
      </FieldGroup>
      <DialogFooter><DialogClose render={<Button variant="outline" disabled={mutation.isPending}>Cancel</Button>} /><Button type="submit" disabled={mutation.isPending || !name.trim()}>Rename</Button></DialogFooter>
    </form>
  </DialogContent></Dialog>;
}

export function DocumentActions({ doc, children, onOpen, alternateOpen, onMove, onNewFolder }: {
  doc: DocumentRecord; children: ReactNode; onOpen: () => void;
  alternateOpen?: { label: string; run: () => void }; onMove?: () => void; onNewFolder?: () => void;
}) {
  const client = useQueryClient();
  const [action, setAction] = useState<"rename" | "delete" | null>(null);
  const mutation = useMutation({ mutationFn: () => deleteDocument({ id: doc.id }),
    onSuccess: () => { void client.invalidateQueries({ queryKey: documentsKey }); setAction(null); } });
  return <>
    <ContextMenu><ContextMenuTrigger render={<div />}>{children}</ContextMenuTrigger><ContextMenuContent>
      <ContextMenuItem onClick={onOpen}><DocumentIcon kind={doc.kind} />Open</ContextMenuItem>
      {alternateOpen && <ContextMenuItem onClick={alternateOpen.run}>{alternateOpen.label === "Open full screen" ? <Maximize2 /> : <PanelRight />}{alternateOpen.label}</ContextMenuItem>}
      <ContextMenuItem onClick={() => setAction("rename")}><Pencil />Rename</ContextMenuItem>
      {onMove && <ContextMenuItem onClick={onMove}><FolderInput />Move to…</ContextMenuItem>}
      {onNewFolder && <ContextMenuItem onClick={onNewFolder}><FolderPlus />New folder</ContextMenuItem>}
      <ContextMenuSeparator />
      <ContextMenuItem variant="destructive" onClick={() => { mutation.reset(); setAction("delete"); }}><Trash2 />Delete</ContextMenuItem>
    </ContextMenuContent></ContextMenu>
    {action === "rename" && <RenameDocumentDialog doc={doc} onClose={() => setAction(null)} />}
    <Dialog open={action === "delete"} onOpenChange={open => { if (!open && !mutation.isPending) setAction(null); }}><DialogContent>
      <form onSubmit={event => { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }}>
        <DialogHeader><DialogTitle>Delete {documentKinds[doc.kind].editable ? "document" : "PDF"}?</DialogTitle>
          <DialogDescription>“{documentName(doc.name)}” will be removed from every device. This cannot be undone.</DialogDescription>
        </DialogHeader>
        {mutation.error && <p role="alert" className="py-2 text-sm text-destructive">{mutation.error.message}</p>}
        <DialogFooter><DialogClose render={<Button variant="outline" disabled={mutation.isPending}>Cancel</Button>} /><Button type="submit" variant="destructive" disabled={mutation.isPending}>Delete {documentKinds[doc.kind].editable ? "document" : "PDF"}</Button></DialogFooter>
      </form>
    </DialogContent></Dialog>
  </>;
}
