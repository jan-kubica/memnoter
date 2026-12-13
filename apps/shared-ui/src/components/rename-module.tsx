import { useMutation } from "@tanstack/react-query";
import { call as invoke } from "../lib/backend.ts";
import { useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "./ui/button";
import { modulesCache } from "@/lib/modules";

const RenameModule = ({
  moduleName,
  moduleId,
  open,
  onOpenChange,
}: {
  moduleName: string;
  moduleId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const [draft, setDraft] = useState<string | null>(null);
  const name = draft ?? moduleName;
  const [submitted, setSubmitted] = useState(false);

  const mutation = useMutation({
    mutationFn: async (name: string) => {
      await invoke("rename_module", { moduleId, name });
    },
    onSuccess: (_, savedName) => {
      modulesCache.rename(moduleId, savedName);
      setDraft(null);
      setSubmitted(false);
      onOpenChange(false);
    },
  });

  const trimmedName = name.trim();

  const nameError =
    submitted && !trimmedName ? "Module name is required" : undefined;

  const submitError = mutation.isError ? mutation.error.message : undefined;

  const error = nameError ?? submitError;

  const handleSubmit = (event: React.SubmitEvent) => {
    event.preventDefault();
    setSubmitted(true);

    if (!trimmedName || mutation.isPending) return;

    mutation.mutate(trimmedName);
  };

  return (
    <Dialog open={open} onOpenChange={next => {
      if (mutation.isPending) return;
      if (!next) {
        setDraft(null);
        setSubmitted(false);
        mutation.reset();
      }
      onOpenChange(next);
    }}>
      <DialogContent showCloseButton={!mutation.isPending}>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Rename module</DialogTitle>
          </DialogHeader>
          <FieldGroup className="pb-2 pt-4">
            <Field data-invalid={!!error}>
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => {
                  if (mutation.isError) mutation.reset();
                  setDraft(e.target.value);
                }}
                placeholder="Mathematics"
                aria-invalid={!!error}
                aria-describedby={error ? "module-name-error" : undefined}
                disabled={mutation.isPending}
              />
              <FieldError id="module-name-error">{error}</FieldError>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={mutation.isPending}>Cancel</Button>} />
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Renaming…" : "Rename"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RenameModule;
