const STORAGE_KEY = "site-debug-flags";

/** Debug switches that each turn one suspect off, toggled from the debug panel. */
export const DEBUG_FLAGS = [
  { id: "no-vt", label: "No view transitions", css: "" },
  { id: "no-blur", label: "No blur filters", css: "*{filter:none!important}" },
  {
    id: "no-reveal",
    label: "No reveal animations",
    css: "*{filter:none!important;opacity:1!important;transform:none!important}",
  },
  {
    id: "no-clock",
    label: "Hide clock",
    css: '[aria-live="polite"].font-mono{visibility:hidden!important}',
  },
  {
    id: "no-header",
    label: "Hide header name",
    css: ".vt-pow{visibility:hidden!important}",
  },
  {
    id: "no-hi",
    label: "Hide intro first line",
    css: '[data-dbg="hi"]{visibility:hidden!important}',
  },
  {
    id: "no-widgets",
    label: "Hide Spotify + globe",
    css: '[data-vt="dbg-widget"]{display:none!important}',
  },
  {
    id: "outline",
    label: "Outline every element",
    css: "*{outline:1px solid rgba(0,120,255,0.35)!important}",
  },
] as const;

function hasWindow() {
  return typeof window !== "undefined";
}

/** Reads `?dbg=` once per load: `on` opens the panel, `off` clears it, a list sets flags. */
export function readDebugState() {
  if (!hasWindow()) {
    return null;
  }

  const param = new URLSearchParams(window.location.search).get("dbg");

  if (param === "off") {
    sessionStorage.removeItem(STORAGE_KEY);
  } else if (param !== null) {
    sessionStorage.setItem(STORAGE_KEY, param === "on" ? "" : param);
  }

  const stored = sessionStorage.getItem(STORAGE_KEY);

  return stored === null ? null : stored.split(",").filter(Boolean);
}

/** Saves the flags and reloads so every switch applies from a clean load. */
export function writeDebugFlags(flags: string[]) {
  sessionStorage.setItem(STORAGE_KEY, flags.join(","));
  const url = new URL(window.location.href);
  url.searchParams.delete("dbg");
  window.location.replace(url);
}

/** CSS for the active flags. */
export function debugCss(flags: string[]) {
  return DEBUG_FLAGS.flatMap((flag) =>
    flags.includes(flag.id) ? [flag.css] : []
  ).join("\n");
}
