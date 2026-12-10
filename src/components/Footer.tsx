import { Popover } from "@base-ui/react/popover";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { useRef, useState } from "react";

import { LinkPreviewPanel } from "@/components/link-preview/LinkPreviewPanel";
import {
  prefetchPreview,
  previewPopupClassName,
  previewPositionerClassName,
  previewViewportClassName,
} from "@/components/link-preview/shared";
import { interactiveMuted } from "@/lib/interactive";
import { durations } from "@/lib/motion";

interface FooterLink {
  href: string;
  label: string;
}

const links: FooterLink[] = [
  { href: "https://x.com/joshpow_", label: "@JoshPow" },
  { href: "https://github.com/joshua-pow", label: "github" },
  { href: "https://linkedin.com/in/joshuapow", label: "linkedin" },
];

const footerPopover = Popover.createHandle<FooterLink>();

export function Footer() {
  const queryClient = useQueryClient();
  const rowRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [triggerId, setTriggerId] = useState<string | null>(null);

  const prefetchLink = (href: string) => {
    void prefetchPreview(queryClient, href);
  };

  return (
    <footer className="mt-6.5 mb-22.5 flex w-full items-center justify-center">
      <div ref={rowRef} className="flex items-center gap-2">
        {links.map((link) => (
          <Popover.Trigger
            key={link.href}
            id={link.href}
            handle={footerPopover}
            payload={link}
            nativeButton={false}
            openOnHover
            delay={150}
            closeDelay={250}
            render={
              <motion.a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                whileTap={{ scale: 0.98 }}
                transition={{ duration: durations.fast }}
                className={interactiveMuted("rounded-sm px-2 py-2.5")}
                data-cuelume-tap
                onPointerEnter={() => {
                  prefetchLink(link.href);
                }}
                onFocus={() => {
                  prefetchLink(link.href);
                }}
              />
            }
          >
            {link.label}
          </Popover.Trigger>
        ))}
      </div>

      <Popover.Root
        handle={footerPopover}
        open={open}
        triggerId={triggerId}
        onOpenChange={(next, { reason, trigger }) => {
          if (next && reason === "trigger-press") {
            return;
          }

          setOpen(next);

          if (next) {
            setTriggerId(trigger?.id ?? null);
          }
        }}
      >
        {({ payload }) => (
          <Popover.Portal>
            <Popover.Positioner
              anchor={rowRef}
              side="top"
              sideOffset={10}
              collisionPadding={16}
              className={previewPositionerClassName}
            >
              <Popover.Popup className={previewPopupClassName}>
                {payload !== undefined && (
                  <Popover.Viewport className={previewViewportClassName}>
                    <LinkPreviewPanel href={payload.href} />
                  </Popover.Viewport>
                )}
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        )}
      </Popover.Root>
    </footer>
  );
}
