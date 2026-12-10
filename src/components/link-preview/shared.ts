import type { QueryClient } from "@tanstack/react-query";

import type { LinkPreviewData } from "@/lib/link-preview";
import { buildFallbackPreview } from "@/lib/link-preview";

export const IFRAME_WIDTH = 1280;
export const IFRAME_HEIGHT = 720;
export const PREVIEW_WIDTH = 240;
export const PREVIEW_SCALE = PREVIEW_WIDTH / IFRAME_WIDTH;

export const SPOTIFY_EMBED_WIDTH = 520;
export const SPOTIFY_EMBED_HEIGHT = 152;

/** Shared card look for every popover on the site. */
export const popoverSurfaceClassName = [
  "origin-[var(--transform-origin)] rounded-xl border border-[var(--popover-border)] bg-[var(--popover-bg)] shadow-lg outline-none",
  "transition-[opacity,scale] duration-150 ease-ui",
  "data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100",
  "motion-safe:data-starting-style:scale-96 motion-safe:data-ending-style:scale-96",
].join(" ");

export const previewPositionerClassName = "z-50";

export const previewPopupClassName = `${popoverSurfaceClassName} w-60 overflow-hidden`;

export const bareEmbedPopupClassName = [
  popoverSurfaceClassName,
  "w-fit max-w-[calc(100vw-3rem)] overflow-hidden border-0 bg-transparent",
].join(" ");

export const previewViewportClassName = [
  "relative overflow-clip",
  "[&_[data-current]]:transition-[translate,opacity] [&_[data-current]]:duration-200 [&_[data-current]]:ease-ui",
  "[&_[data-previous]]:transition-[translate,opacity] [&_[data-previous]]:duration-150 [&_[data-previous]]:ease-ui",
  "[&_[data-current][data-starting-style]]:opacity-0 [&_[data-previous][data-ending-style]]:opacity-0",
  "motion-safe:data-[activation-direction~='left']:[&_[data-current][data-starting-style]]:-translate-x-6",
  "motion-safe:data-[activation-direction~='right']:[&_[data-current][data-starting-style]]:translate-x-6",
  "motion-safe:data-[activation-direction~='left']:[&_[data-previous][data-ending-style]]:translate-x-6",
  "motion-safe:data-[activation-direction~='right']:[&_[data-previous][data-ending-style]]:-translate-x-6",
].join(" ");

export const previewFetcher = async (url: string) => {
  try {
    const response = await fetch(
      `/api/link-preview?url=${encodeURIComponent(url)}`
    );

    if (!response.ok) {
      return buildFallbackPreview(url);
    }

    const data: LinkPreviewData = await response.json();

    return data;
  } catch {
    return buildFallbackPreview(url);
  }
};

export function linkPreviewQueryKey(url: string) {
  return ["link-preview", url] as const;
}

function preloadPreviewImage(src: string | undefined) {
  if (!src || typeof window === "undefined") {
    return;
  }

  const image = new window.Image();
  image.decoding = "async";
  image.src = src;
}

export async function prefetchPreview(queryClient: QueryClient, url: string) {
  const data = await queryClient.query({
    queryKey: linkPreviewQueryKey(url),
    queryFn: async () => await previewFetcher(url),
    staleTime: 60_000,
  });

  preloadPreviewImage(data.image);

  return data;
}
