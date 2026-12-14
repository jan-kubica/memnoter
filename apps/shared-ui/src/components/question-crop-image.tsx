import { useState } from "react";
import { useSyncedImageUrl } from "@/lib/synced-image";
import { questionCropClass } from "./question-reading-layout";

export function QuestionCropImage({ assetId, alt, seam, onLoad, as: Container = "div" }: {
  assetId: string;
  alt: string;
  seam?: string;
  onLoad?: (image: HTMLImageElement) => void;
  as?: "figure" | "div";
}) {
  const [failed, setFailed] = useState(false);
  const image = useSyncedImageUrl("bank-image", assetId);
  if (failed || image.isError) return <p role="alert" className="question-sheet-note">Question crop unavailable on this device.</p>;
  if (!image.data) return <p className="question-sheet-note">Loading question crop…</p>;
  return (
    <Container className={Container === "figure" ? "question-sheet-crop w-fit max-w-full" : "question-sheet-crop"}>
      <img src={image.data} alt={alt} className={questionCropClass} style={{ marginTop: seam }}
        onLoad={event => onLoad?.(event.currentTarget)} onError={() => setFailed(true)} />
    </Container>
  );
}
