export interface LinkPreviewData {
  url: string;
  title: string;
  description?: string;
  image?: string;
  siteName?: string;
  favicon: string;
  embeddable: boolean;
}

const BLOCKED_HOSTNAMES = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"]);

const PRIVATE_IPV4_PATTERN =
  /^(?:10(?:\.\d{1,3}){3}|127(?:\.\d{1,3}){3}|169\.254(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2}|192\.168(?:\.\d{1,3}){2})$/u;

export function validatePreviewUrl(urlString: string) {
  let url: URL;

  try {
    url = new URL(urlString);
  } catch {
    throw new Error("Invalid URL");
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Unsupported protocol");
  }

  const hostname = url.hostname.toLowerCase();

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".localhost") ||
    PRIVATE_IPV4_PATTERN.test(hostname)
  ) {
    throw new Error("URL not allowed");
  }

  return url;
}

const regexCache = new Map<string, RegExp>();

function extractMetaContent(
  html: string,
  attribute: "property" | "name",
  value: string
) {
  const cacheKey = `${attribute}:${value}`;
  let pattern = regexCache.get(cacheKey);

  if (!pattern) {
    pattern = new RegExp(
      `<meta[^>]*${attribute}=["']${value}["'][^>]*content=["'](?<contentA>[^"']*)["'][^>]*>|<meta[^>]*content=["'](?<contentB>[^"']*)["'][^>]*${attribute}=["']${value}["'][^>]*>`,
      "iu"
    );
    regexCache.set(cacheKey, pattern);
  }

  const match = html.match(pattern);

  const content = match?.groups?.contentA ?? match?.groups?.contentB ?? "";

  return content === "" ? undefined : content;
}

function extractTitle(html: string) {
  const match = /<title[^>]*>(?<title>[^<]*)<\/title>/iu.exec(html);

  const title = match?.groups?.title?.trim() ?? "";

  return title === "" ? undefined : title;
}

function resolveUrl(base: URL, value?: string) {
  return value ? URL.parse(value, base)?.href : undefined;
}

function decodeHtmlEntities(value: string) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&#x27;", "'");
}

const NON_IFRAME_HOSTS = new Set([
  "open.spotify.com",
  "spotify.com",
  "linkedin.com",
  "github.com",
  "x.com",
  "twitter.com",
]);

function normalizeHost(hostname: string) {
  return hostname.toLowerCase().replace(/^www\./u, "");
}

function canEmbedHost(hostname: string) {
  const host = normalizeHost(hostname);

  if (NON_IFRAME_HOSTS.has(host)) {
    return false;
  }

  if (host.endsWith(".linkedin.com")) {
    return false;
  }

  return true;
}

export function isEmbeddable(headers: Headers, hostname: string) {
  if (!canEmbedHost(hostname)) {
    return false;
  }

  const xfo = headers.get("x-frame-options")?.toLowerCase().trim();

  if (xfo === "deny" || xfo === "sameorigin") {
    return false;
  }

  const cspHeaders = [
    headers.get("content-security-policy"),
    headers.get("content-security-policy-report-only"),
  ].filter((value): value is string => Boolean(value));

  for (const csp of cspHeaders) {
    const match = /frame-ancestors\s+(?<directive>[^;]+)/iu.exec(csp);

    if (!match) {
      continue;
    }

    const directive = match.groups?.directive?.trim().toLowerCase();

    if (!directive) {
      continue;
    }

    if (directive === "'none'" || directive === "none") {
      return false;
    }

    if (directive === "'self'" || directive === "self") {
      return false;
    }

    if (!directive.includes("*")) {
      return false;
    }
  }

  return true;
}

export function buildFallbackPreview(urlString: string) {
  const url = validatePreviewUrl(urlString);
  const hostname = url.hostname.replace(/^www\./u, "");

  const preview: LinkPreviewData = {
    url: url.href,
    title: hostname,
    siteName: hostname,
    favicon: `https://www.google.com/s2/favicons?domain=${url.hostname}&sz=32`,
    embeddable: false,
  };

  return preview;
}

export function parseLinkPreview(html: string, url: URL, headers: Headers) {
  const title =
    extractMetaContent(html, "property", "og:title") ??
    extractMetaContent(html, "name", "twitter:title") ??
    extractTitle(html) ??
    url.hostname;

  const description =
    extractMetaContent(html, "property", "og:description") ??
    extractMetaContent(html, "name", "description") ??
    extractMetaContent(html, "name", "twitter:description");

  const image = resolveUrl(
    url,
    extractMetaContent(html, "property", "og:image") ??
      extractMetaContent(html, "name", "twitter:image")
  );

  const siteName =
    extractMetaContent(html, "property", "og:site_name") ?? url.hostname;

  return {
    url: url.href,
    title: decodeHtmlEntities(title),
    description: description ? decodeHtmlEntities(description) : undefined,
    image,
    siteName: siteName ? decodeHtmlEntities(siteName) : undefined,
    favicon: `https://www.google.com/s2/favicons?domain=${url.hostname}&sz=32`,
    embeddable: isEmbeddable(headers, url.hostname),
  };
}

export async function fetchLinkPreview(urlString: string) {
  const { fetchGenericPreview, fetchHostAwarePreview } =
    await import("@/lib/link-preview-providers");

  const url = validatePreviewUrl(urlString);
  const hostPreview = await fetchHostAwarePreview(url);

  if (hostPreview) {
    return hostPreview;
  }

  return await fetchGenericPreview(url);
}
