import { useSyncExternalStore } from "react";

import {
  DEBUG_FLAGS,
  debugCss,
  readDebugState,
  writeDebugFlags,
} from "@/lib/debug-flags";

let cachedState: string[] | null | undefined;

function getDebugState() {
  cachedState ??= readDebugState();

  return cachedState;
}

function getServerDebugState() {
  return null;
}

function subscribeNever() {
  return () => {
    // SAFETY: debug flags only change through a full reload.
  };
}

/** Hidden debug switches for checking rendering glitches on real devices. */
export function DebugPanel() {
  const flags = useSyncExternalStore(
    subscribeNever,
    getDebugState,
    getServerDebugState
  );

  if (!flags) {
    return null;
  }

  return (
    <>
      <style>{debugCss(flags)}</style>
      <div className="fixed bottom-2 left-2 z-[100] rounded-lg bg-black/85 p-2 font-mono text-[11px] text-white shadow-lg">
        <p className="mb-1 font-bold">debug (reloads on change)</p>
        {DEBUG_FLAGS.map((flag) => (
          <label key={flag.id} className="flex items-center gap-2 py-0.5">
            <input
              type="checkbox"
              checked={flags.includes(flag.id)}
              onChange={(event) => {
                const next = event.target.checked
                  ? [...flags, flag.id]
                  : flags.filter((id) => id !== flag.id);

                writeDebugFlags(next);
              }}
            />
            {flag.label}
          </label>
        ))}
        <a href="?dbg=off" className="mt-1 block underline">
          close debug
        </a>
      </div>
    </>
  );
}
