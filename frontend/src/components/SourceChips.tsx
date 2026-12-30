"use client";

import { useId, useState } from "react";
import { useCitedPassage } from "@/lib/query/hooks";
import type { ChatSource } from "@/lib/api/sse";
import { cardClass, captionClass, chipClass } from "@/components/ui/styles";

/**
 * Chip titles come from the stream (`document_title`). Opening a chip fetches the cited passage; only a
 * 404 says it is gone. A failed lookup claims nothing.
 */
export function SourceChips({ sources }: { sources: ChatSource[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const panelId = useId();
  const open = sources.find((s) => s.index === openIndex);

  return (
    <div className="mt-2">
      <ul aria-label="Sources" className="flex flex-wrap gap-2">
        {sources.map((s) => (
          <li key={s.chunk_id}>
            <button
              type="button"
              aria-expanded={openIndex === s.index}
              aria-controls={openIndex === s.index ? panelId : undefined}
              onClick={() => setOpenIndex((cur) => (cur === s.index ? null : s.index))}
              className={chipClass("sm")}
            >
              [{s.index}] {s.document_title}
            </button>
          </li>
        ))}
      </ul>
      {open && <SourcePanel id={panelId} source={open} />}
    </div>
  );
}

/** Mounted only while its chip is open, so the passage is requested on opening and not before. */
function SourcePanel({ id, source }: { id: string; source: ChatSource }) {
  const passage = useCitedPassage(source.document_id, source.chunk_id);
  return (
    <div id={id} role="region" aria-label={`Source ${source.index}`} className={`mt-2 text-sm ${cardClass}`}>
      <p className="font-medium">{source.document_title}</p>
      {passage.isPending && <p className={`mt-2 ${captionClass}`}>Loading passage…</p>}
      {passage.isError && (
        <p className={`mt-2 ${captionClass}`}>Could not load the passage. Close the source and open it again.</p>
      )}
      {passage.isSuccess &&
        (passage.data.content === null ? (
          <p className={`mt-2 ${captionClass}`}>
            This passage is no longer available. Its document may have been deleted.
          </p>
        ) : (
          <p className="mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap break-words">{passage.data.content}</p>
        ))}
    </div>
  );
}
