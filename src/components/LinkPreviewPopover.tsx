import { Popover } from "@base-ui/react/popover";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";

import { isBareEmbedPreview } from "@/components/link-preview/layouts";
import { LinkPreviewPanel } from "@/components/link-preview/LinkPreviewPanel";
import {
  bareEmbedPopupClassName,
  previewPopupClassName,
  previewPositionerClassName,
} from "@/components/link-preview/shared";
import { PopoverSurface } from "@/components/motion/PopoverSurface";
import { durations } from "@/lib/motion";

interface LinkPreviewPopoverProps {
  href: string;
  children: React.ReactNode;
  className?: string;
  target?: string;
  rel?: string;
}

export function LinkPreviewPopover({
  href,
  children,
  className,
  target = "_blank",
  rel = "noopener noreferrer",
}: LinkPreviewPopoverProps) {
  const [open, setOpen] = useState(false);
  const reducedMotion = useReducedMotion() === true;

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next, { reason }) => {
        if (next && reason === "trigger-press") {
          return;
        }

        setOpen(next);
      }}
    >
      <Popover.Trigger
        nativeButton={false}
        openOnHover
        delay={200}
        closeDelay={150}
        render={
          <motion.a
            href={href}
            target={target}
            rel={rel}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: durations.fast }}
            className={className}
            data-cuelume-tap
          />
        }
      >
        {children}
      </Popover.Trigger>
      <AnimatePresence>
        {open && (
          <Popover.Portal keepMounted>
            <Popover.Positioner
              sideOffset={8}
              align="start"
              collisionPadding={16}
              className={previewPositionerClassName}
            >
              <Popover.Popup
                className={
                  isBareEmbedPreview(href)
                    ? bareEmbedPopupClassName
                    : previewPopupClassName
                }
                render={<PopoverSurface reducedMotion={reducedMotion} />}
              >
                <LinkPreviewPanel href={href} />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        )}
      </AnimatePresence>
    </Popover.Root>
  );
}
