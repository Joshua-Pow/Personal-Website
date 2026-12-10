import { buildFallbackPreview, parseLinkPreview } from "@/lib/link-preview";
import type { LinkPreviewData } from "@/lib/link-preview";

export const PREVIEW_USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const FETCH_TIMEOUT_MS = 8000;

export function isLinkedInHost(hostname: string) {
  const normalized = hostname.toLowerCase().replace(/^www\./u, "");

  return normalized === "linkedin.com" || normalized.endsWith(".linkedin.com");
}

export function isXHost(hostname: string) {
  const normalized = hostname.toLowerCase().replace(/^www\./u, "");

  return normalized === "x.com" || normalized === "twitter.com";
}

function formatVanity(vanity: string) {
  return vanity
    .split(/[-_]/u)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function isUselessPreviewTitle(title: string) {
  const normalized = title.toLowerCase();

  return (
    normalized.includes("sign in") ||
    normalized.includes("join linkedin") ||
    normalized.includes("security verification") ||
    normalized === "linkedin"
  );
}

async function fetchPreviewHtml(url: URL) {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url.href, {
      signal: controller.signal,
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": PREVIEW_USER_AGENT,
      },
      redirect: "follow",
    });

    if (!response.ok) {
      return null;
    }

    const htmlText = await response.text();

    return {
      html: htmlText.slice(0, 100_000),
      headers: response.headers,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function buildLinkedInPreview(url: URL) {
  const vanity = /\/in\/(?<vanity>[^/]+)/iu.exec(url.pathname)?.groups?.vanity;
  const title = vanity ? formatVanity(vanity) : "LinkedIn Profile";

  return {
    url: url.href,
    title,
    description: "View profile on LinkedIn",
    siteName: "LinkedIn",
    favicon: "https://www.google.com/s2/favicons?domain=linkedin.com&sz=32",
    embeddable: false,
  } satisfies LinkPreviewData;
}

async function tryParseFetchedPreview(url: URL) {
  const result = await fetchPreviewHtml(url);

  if (!result) {
    return null;
  }

  const preview = parseLinkPreview(result.html, url, result.headers);

  if (isUselessPreviewTitle(preview.title)) {
    return null;
  }

  return preview;
}

export async function fetchHostAwarePreview(url: URL) {
  if (isXHost(url.hostname)) {
    return await tryParseFetchedPreview(url);
  }

  if (isLinkedInHost(url.hostname)) {
    const preview = await tryParseFetchedPreview(url);

    return preview ?? buildLinkedInPreview(url);
  }

  return null;
}

export async function fetchGenericPreview(url: URL) {
  const result = await fetchPreviewHtml(url);

  if (!result) {
    return buildFallbackPreview(url.href);
  }

  return parseLinkPreview(result.html, url, result.headers);
}
