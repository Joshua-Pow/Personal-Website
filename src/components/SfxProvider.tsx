import { bind, setEnabled } from "cuelume";
import { useEffect, useSyncExternalStore } from "react";

import {
  getTickSoundMutedServerSnapshot,
  getTickSoundMutedSnapshot,
  subscribeTickSoundMuted,
} from "@/lib/tick-sound";

/**
 * Wires declarative `data-cuelume-*` listeners once and keeps the cuelume
 * enabled state in sync with the existing tick-sound mute preference.
 */
export function SfxProvider({ children }: { children: React.ReactNode }) {
  const muted = useSyncExternalStore(
    subscribeTickSoundMuted,
    getTickSoundMutedSnapshot,
    getTickSoundMutedServerSnapshot
  );

  useEffect(() => bind(), []);

  useEffect(() => {
    setEnabled(!muted);
  }, [muted]);

  return <>{children}</>;
}
