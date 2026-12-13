import { DocumentIcon, documentKinds, documentDownloadName } from "@/lib/document-kinds";
import { useId, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ellipsis, FolderInput, FolderPlus, Maximize2, PanelRight, Pencil, Trash2 } from "lucide-react";
import { deleteDocument, renameDocument, type DocumentRecord } from "@/lib/documents";
import { documentName } from "@/lib/pdf-state";
import { isNativeHost } from "@/lib/backend";
import { documentsKey } from "@/lib/use-documents";
import { ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem, ContextMenuSeparator } from "./ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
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
  return <Dialog open onOpenChange={open => { if (!open && !mutation.isPending) onClose(); }}><DialogContent showCloseButton={!mutation.isPending}>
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
          <Input id={id} autoFocus value={name} onChange={event => { if (mutation.isError) mutation.reset(); setName(event.target.value); }} disabled={mutation.isPending} required
            aria-invalid={!!mutation.error} aria-describedby={mutation.error ? `${id}-error` : undefined} />
          <FieldError id={`${id}-error`}>{mutation.error?.message}</FieldError>
        </Field>
      </FieldGroup>
      <DialogFooter><DialogClose render={<Button variant="outline" disabled={mutation.isPending}>Cancel</Button>} /><Button type="submit" disabled={mutation.isPending || !name.trim()}>{mutation.isPending ? "Renaming…" : "Rename"}</Button></DialogFooter>
    </form>
  </DialogContent></Dialog>;
}

type RowMenuItems = (
  Item: typeof ContextMenuItem | typeof DropdownMenuItem,
  Separator: typeof ContextMenuSeparator | typeof DropdownMenuSeparator,
  context: boolean,
) => ReactNode;

export function FileRowActions({ name, children, disabled, highlight, folderDrop, items }: {
  name: string; children: ReactNode; disabled: boolean; highlight?: string; folderDrop?: boolean; items: RowMenuItems;
}) {
  const native = isNativeHost();
  const RowTrigger = native ? "div" : ContextMenuTrigger;
  return <ContextMenu disabled={disabled || native}>
    <RowTrigger data-file-hover-row data-file-folder-drop={folderDrop || undefined}
      className={`group/file-actions flex min-w-0 items-center rounded-md ${highlight ?? "data-[file-hovered]:bg-accent data-[file-hovered]:text-accent-foreground has-[:focus-visible]:bg-accent has-[:focus-visible]:text-accent-foreground has-[[aria-haspopup=menu][aria-expanded=true]]:bg-accent"}`}>
      {children}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" disabled={disabled}
          aria-label={`Actions for ${name}`}
          className="text-muted-foreground transition-none hover:bg-transparent pointer-fine:opacity-0 group-data-[file-hovered]/file-actions:opacity-100 group-has-[:focus-visible]/file-actions:opacity-100 aria-expanded:opacity-100 any-pointer-coarse:opacity-100" />}>
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">{items(DropdownMenuItem, DropdownMenuSeparator, false)}</DropdownMenuContent>
      </DropdownMenu>
    </RowTrigger>
    <ContextMenuContent>{items(ContextMenuItem, ContextMenuSeparator, true)}</ContextMenuContent>
  </ContextMenu>;
}

export function DocumentActions({ doc, children, disabled, highlight, onOpen, alternateOpen, onMove, onNewFolder }: {
  doc: DocumentRecord; children: ReactNode; disabled: boolean; highlight?: string; onOpen: () => void;
  alternateOpen?: { label: string; run: () => void }; onMove?: () => void; onNewFolder?: () => void;
}) {
  const client = useQueryClient();
  const [action, setAction] = useState<"rename" | "delete" | null>(null);
  const mutation = useMutation({ mutationFn: () => deleteDocument({ id: doc.id }),
    onSuccess: () => { void client.invalidateQueries({ queryKey: documentsKey }); setAction(null); } });
  return <>
    <FileRowActions name={documentName(doc.name)} disabled={disabled} highlight={highlight} items={(Item, Separator, context) => <>
      {context && <Item onClick={onOpen}><DocumentIcon kind={doc.kind} />Open</Item>}
      {alternateOpen && <Item onClick={alternateOpen.run}>{alternateOpen.label === "Open full screen" ? <Maximize2 /> : <PanelRight />}{alternateOpen.label}</Item>}
      <Item onClick={() => setAction("rename")}><Pencil />Rename</Item>
      {onMove && <Item onClick={onMove}><FolderInput />Move to…</Item>}
      {onNewFolder && <Item onClick={onNewFolder}><FolderPlus />New folder</Item>}
      <Separator />
      <Item variant="destructive" onClick={() => { mutation.reset(); setAction("delete"); }}><Trash2 />Delete</Item>
    </>}>{children}</FileRowActions>
    {action === "rename" && <RenameDocumentDialog doc={doc} onClose={() => setAction(null)} />}
    <Dialog open={action === "delete"} onOpenChange={open => { if (!open && !mutation.isPending) setAction(null); }}><DialogContent showCloseButton={!mutation.isPending}>
      <form onSubmit={event => { event.preventDefault(); if (!mutation.isPending) mutation.mutate(); }}>
        <DialogHeader><DialogTitle>Delete {documentKinds[doc.kind].editable ? "document" : "PDF"}?</DialogTitle>
          <DialogDescription>“{documentName(doc.name)}” will be removed from every device. This cannot be undone.</DialogDescription>
        </DialogHeader>
        {mutation.error && <p role="alert" className="py-2 text-sm text-destructive">{mutation.error.message}</p>}
        <DialogFooter><DialogClose render={<Button variant="outline" disabled={mutation.isPending}>Cancel</Button>} /><Button type="submit" variant="destructive" disabled={mutation.isPending}>{mutation.isPending ? "Deleting…" : documentKinds[doc.kind].editable ? "Delete document" : "Delete PDF"}</Button></DialogFooter>
      </form>
    </DialogContent></Dialog>
  </>;
}
