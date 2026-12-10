import { Popover } from "@base-ui/react/popover";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import type { LinkPreviewData } from "@/lib/link-preview";

import {
  getPreviewEmbedConfig,
  getSpotifyEmbedConfig,
  shouldShowIframePreview,
} from "./embed-url";
import { getPreviewLayout, previewShellWidthClass } from "./layouts";
import type { PreviewLayout } from "./layouts";
import {
  IFRAME_HEIGHT,
  IFRAME_WIDTH,
  PREVIEW_HEIGHT,
  PREVIEW_SCALE,
  SPOTIFY_EMBED_HEIGHT,
  linkPreviewQueryKey,
  previewFetcher,
} from "./shared";
import { SpotifyEmbedPreview } from "./SpotifyEmbedPreview";

const PREVIEW_IFRAME_SANDBOX =
  "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-presentation";

function PreviewShell({
  layout,
  children,
}: {
  layout: PreviewLayout;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col ${previewShellWidthClass[layout]}`}>
      {children}
    </div>
  );
}

function PreviewHeader({ favicon, title }: { favicon: string; title: string }) {
  return (
    <div className="flex h-7 shrink-0 items-center gap-1 border-b border-[var(--popover-border)] px-2">
      <img
        src={favicon}
        alt=""
        width={12}
        height={12}
        className="size-3 shrink-0 rounded-sm"
        loading="lazy"
        decoding="async"
      />
      <Popover.Title className="truncate text-[10px] font-medium tracking-tight text-on-surface-muted">
        {title}
      </Popover.Title>
    </div>
  );
}

function PreviewFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-7 shrink-0 items-center border-t border-[var(--popover-border)] px-2">
      <Popover.Description className="truncate text-[9px] tracking-tight text-subtle">
        {children}
      </Popover.Description>
    </div>
  );
}

function PreviewLoadingBody({
  hostname,
  height,
}: {
  hostname?: string;
  height: number;
}) {
  return (
    <div
      className="relative shrink-0 overflow-hidden bg-gradient-to-br from-[var(--surface-inset-from)] to-[var(--surface-inset-to)]"
      style={{ height }}
    >
      <div
        className="preview-shimmer pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent"
        aria-hidden
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
        <div
          className="size-3 animate-spin rounded-full border-2 border-accent-bright/25 border-t-accent motion-reduce:animate-none"
          aria-hidden
        />
        <span className="text-[9px] font-medium tracking-tight text-subtle">
          Loading preview…
        </span>
        {hostname && (
          <span className="max-w-[85%] truncate text-[9px] tracking-tight text-subtle">
            {hostname}
          </span>
        )}
      </div>
    </div>
  );
}

function PreviewSkeleton({ href }: { href: string }) {
  const layout = getPreviewLayout(href);
  const hostname = new URL(href).hostname.replace(/^www\./u, "");

  const bodyHeight =
    layout === "spotify" ? SPOTIFY_EMBED_HEIGHT : PREVIEW_HEIGHT;

  return (
    <PreviewShell layout={layout}>
      <div className="flex h-7 shrink-0 items-center gap-1 border-b border-[var(--popover-border)] px-2">
        <div className="flex shrink-0 gap-1" aria-hidden>
          <span className="size-1.5 rounded-full bg-accent-bright/50" />
          <span className="size-1.5 rounded-full bg-accent/45" />
          <span className="size-1.5 rounded-full bg-accent-hover/40" />
        </div>
        <div className="min-w-0 flex-1 overflow-hidden rounded border border-[var(--popover-border)] bg-elevated px-1.5 py-0.5">
          <span className="block truncate text-[9px] tracking-tight text-subtle">
            {hostname}
          </span>
        </div>
      </div>
      <PreviewLoadingBody hostname={hostname} height={bodyHeight} />
      <div className="flex h-7 shrink-0 items-center px-2">
        <div className="h-1.5 w-10 animate-pulse rounded bg-accent-bright/20 motion-reduce:animate-none" />
      </div>
    </PreviewShell>
  );
}

function MetadataPreview({ preview }: { preview: LinkPreviewData }) {
  const hostname = new URL(preview.url).hostname.replace(/^www\./u, "");

  return (
    <PreviewShell layout="default">
      <PreviewHeader favicon={preview.favicon} title={preview.title} />
      <div
        className="relative shrink-0 overflow-hidden bg-[var(--surface-inset-via)]"
        style={{ height: PREVIEW_HEIGHT }}
      >
        {preview.image ? (
          <img
            src={preview.image}
            alt=""
            width={192}
            height={108}
            className="size-full object-cover"
            loading="eager"
            decoding="async"
            fetchPriority="high"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-1.5 bg-elevated px-4 text-center">
            <span className="line-clamp-2 font-instrument text-sm leading-[1.2] tracking-[0.01em] text-on-surface">
              {preview.title}
            </span>
            {preview.description && (
              <span className="line-clamp-3 text-[10px] leading-[1.35] tracking-tight text-on-surface-muted">
                {preview.description}
              </span>
            )}
          </div>
        )}
      </div>
      <PreviewFooter>{hostname}</PreviewFooter>
    </PreviewShell>
  );
}

function IframePreview({
  href,
  preview,
}: {
  href: string;
  preview: LinkPreviewData;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const loadedRef = useRef(false);
  const hostname = new URL(href).hostname.replace(/^www\./u, "");
  const embedConfig = getPreviewEmbedConfig(href);
  const iframeSrc = embedConfig?.src ?? href;
  const layout = getPreviewLayout(href);
  const bodyHeight = embedConfig?.height ?? PREVIEW_HEIGHT;

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (!loadedRef.current) {
        setFailed(true);
      }
    }, 4000);

    return () => {
      window.clearTimeout(timeout);
    };
  }, []);

  if (failed && !loaded) {
    return <MetadataPreview preview={preview} />;
  }

  return (
    <PreviewShell layout={layout}>
      <PreviewHeader favicon={preview.favicon} title={preview.title} />
      <div
        className="relative shrink-0 overflow-hidden bg-[#121212]"
        style={{ height: bodyHeight }}
      >
        {!loaded && (
          <PreviewLoadingBody hostname={hostname} height={bodyHeight} />
        )}
        {embedConfig?.native ? (
          <iframe
            src={iframeSrc}
            title={`Preview of ${preview.title}`}
            width={embedConfig.width}
            height={embedConfig.height}
            className={`block border-0 transition-opacity duration-200 motion-reduce:transition-none ${loaded ? "opacity-100" : "opacity-0"}`}
            allow={embedConfig.allow}
            sandbox={PREVIEW_IFRAME_SANDBOX}
            loading="lazy"
            onLoad={() => {
              loadedRef.current = true;
              setLoaded(true);
            }}
            onError={() => {
              setFailed(true);
            }}
            tabIndex={-1}
          />
        ) : (
          <iframe
            src={iframeSrc}
            title={`Preview of ${preview.title}`}
            className={`pointer-events-none absolute top-0 left-0 border-0 transition-opacity duration-200 motion-reduce:transition-none ${loaded ? "opacity-100" : "opacity-0"}`}
            style={{
              width: IFRAME_WIDTH,
              height: IFRAME_HEIGHT,
              transform: `scale(${PREVIEW_SCALE})`,
              transformOrigin: "top left",
            }}
            sandbox={PREVIEW_IFRAME_SANDBOX}
            onLoad={() => {
              loadedRef.current = true;
              setLoaded(true);
            }}
            onError={() => {
              setFailed(true);
            }}
            tabIndex={-1}
          />
        )}
      </div>
      <PreviewFooter>{hostname}</PreviewFooter>
    </PreviewShell>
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

  if (shouldShowIframePreview(href, data.embeddable)) {
    return <IframePreview key={href} href={href} preview={data} />;
  }

  return <MetadataPreview preview={data} />;
}
