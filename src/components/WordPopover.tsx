import { Popover } from "@base-ui/react/popover";
import { play } from "cuelume";
import { useState } from "react";

import { popoverSurfaceClassName } from "@/components/link-preview/shared";
import { wordTrigger } from "@/lib/interactive";

interface WordPopoverProps {
  term: string;
  definition: string;
}

const popupClassName = `${popoverSurfaceClassName} w-72 max-w-[calc(100vw-2rem)] px-4 py-3`;

export function WordPopover({ term, definition }: WordPopoverProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next !== open) {
          play(next ? "open" : "close", { emphasis: "subtle" });
        }

        setOpen(next);
      }}
    >
      <Popover.Trigger className={wordTrigger}>{term}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          className="z-50"
          sideOffset={8}
          align="start"
          collisionPadding={16}
        >
          <Popover.Popup className={popupClassName}>
            <Popover.Title className="font-instrument text-lg leading-snug text-on-surface">
              {term}
            </Popover.Title>
            <Popover.Description className="mt-1 text-sm leading-relaxed text-pretty text-on-surface-muted">
              {definition}
            </Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
