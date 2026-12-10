import { Popover } from "@base-ui/react/popover";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import type { LinkPreviewData } from "@/lib/link-preview";
import { cn } from "@/lib/utils/cn";

import { getSpotifyEmbedConfig, shouldShowIframePreview } from "./embed-url";
import {
  IFRAME_HEIGHT,
  IFRAME_WIDTH,
  PREVIEW_SCALE,
  linkPreviewQueryKey,
  previewFetcher,
} from "./shared";
import { SpotifyEmbedPreview } from "./SpotifyEmbedPreview";

const PREVIEW_IFRAME_SANDBOX =
  "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-presentation";

const IFRAME_TIMEOUT_MS = 4000;

function getHostname(href: string) {
  return new URL(href).hostname.replace(/^www\./u, "");
}

function PreviewCaption({
  favicon,
  title,
  hostname,
}: {
  favicon: string;
  title: string;
  hostname: string;
}) {
  return (
    <div className="flex items-center gap-2.5 border-t border-[var(--popover-border)] px-3 py-2.5">
      <img
        src={favicon}
        alt=""
        width={16}
        height={16}
        className="size-4 shrink-0 rounded-sm"
        loading="lazy"
        decoding="async"
      />
      <div className="flex min-h-9 min-w-0 flex-col justify-center">
        <Popover.Title className="truncate text-sm font-medium text-on-surface">
          {title}
        </Popover.Title>
        {title !== hostname && (
          <Popover.Description className="truncate text-xs text-subtle">
            {hostname}
          </Popover.Description>
        )}
      </div>
    </div>
  );
}

function PreviewSkeleton({ href }: { href: string }) {
  return (
    <div aria-busy>
      <output className="sr-only">
        Loading preview of {getHostname(href)}
      </output>
      <div
        className="aspect-video animate-pulse bg-elevated motion-reduce:animate-none"
        aria-hidden
      />
      <div
        className="flex items-center gap-2.5 border-t border-[var(--popover-border)] px-3 py-2.5"
        aria-hidden
      >
        <div className="size-4 shrink-0 animate-pulse rounded-sm bg-elevated motion-reduce:animate-none" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-0.5">
          <div className="h-3 w-3/4 animate-pulse rounded bg-elevated motion-reduce:animate-none" />
          <div className="h-2.5 w-1/3 animate-pulse rounded bg-elevated motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}

function MetadataMedia({ preview }: { preview: LinkPreviewData }) {
  if (preview.image) {
    return (
      <img
        src={preview.image}
        alt=""
        width={240}
        height={135}
        className="size-full object-cover"
        loading="eager"
        decoding="async"
        fetchPriority="high"
      />
    );
  }

  return (
    <div className="flex size-full items-center justify-center px-5 text-center">
      <span className="line-clamp-3 font-instrument text-lg leading-snug text-balance text-on-surface">
        {preview.title}
      </span>
    </div>
  );
}

function IframeMedia({
  href,
  title,
  onFail,
}: {
  href: string;
  title: string;
  onFail: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const loadedRef = useRef(false);

  const onTimeout = useEffectEvent(() => {
    if (!loadedRef.current) {
      onFail();
    }
  });

  useEffect(() => {
    const timeout = window.setTimeout(onTimeout, IFRAME_TIMEOUT_MS);

    return () => {
      window.clearTimeout(timeout);
    };
  }, []);

  return (
    <>
      {!loaded && (
        <div
          className="absolute inset-0 animate-pulse bg-elevated motion-reduce:animate-none"
          aria-hidden
        />
      )}
      <iframe
        src={href}
        title={`Preview of ${title}`}
        className={cn(
          "pointer-events-none absolute top-0 left-0 origin-top-left border-0 transition-opacity duration-200 ease-ui motion-reduce:transition-none",
          loaded ? "opacity-100" : "opacity-0"
        )}
        style={{
          width: IFRAME_WIDTH,
          height: IFRAME_HEIGHT,
          transform: `scale(${PREVIEW_SCALE})`,
        }}
        sandbox={PREVIEW_IFRAME_SANDBOX}
        onLoad={() => {
          loadedRef.current = true;
          setLoaded(true);
        }}
        onError={onFail}
        tabIndex={-1}
      />
    </>
  );
}

function PreviewCard({
  href,
  preview,
}: {
  href: string;
  preview: LinkPreviewData;
}) {
  const [iframeFailed, setIframeFailed] = useState(false);

  const showIframe =
    !iframeFailed && shouldShowIframePreview(href, preview.embeddable);

  return (
    <div>
      <div className="relative aspect-video overflow-hidden bg-elevated">
        {showIframe ? (
          <IframeMedia
            href={href}
            title={preview.title}
            onFail={() => {
              setIframeFailed(true);
            }}
          />
        ) : (
          <MetadataMedia preview={preview} />
        )}
      </div>
      <PreviewCaption
        favicon={preview.favicon}
        title={preview.title}
        hostname={getHostname(preview.url)}
      />
    </div>
  );
}

export function LinkPreviewPanel({ href }: { href: string }) {
  const spotifyEmbed = getSpotifyEmbedConfig(href);

  const { data, isLoading } = useQuery({
    queryKey: linkPreviewQueryKey(href),
    queryFn: async () => await previewFetcher(href),
    enabled: !spotifyEmbed,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  if (spotifyEmbed) {
    return <SpotifyEmbedPreview href={href} />;
  }

  if (isLoading || !data) {
    return <PreviewSkeleton href={href} />;
  }

  return <PreviewCard key={href} href={href} preview={data} />;
}
