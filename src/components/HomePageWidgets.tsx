import { Reveal } from "@/components/motion/Reveal";
import SpotifyWidget from "@/components/SpotifyWidget";
import VisitorGlobe from "@/components/VisitorGlobe";
import { enterDelays } from "@/lib/motion";

export function HomePageWidgets() {
  return (
    <>
      <Reveal
        variant="focusIn"
        delay={enterDelays.secondary}
        data-vt="dbg-widget"
      >
        <SpotifyWidget />
      </Reveal>
      <Reveal
        variant="focusIn"
        delay={enterDelays.tertiary}
        data-vt="dbg-widget"
        className="mb-4 flex flex-col items-center"
      >
        <VisitorGlobe />
      </Reveal>
    </>
  );
}
