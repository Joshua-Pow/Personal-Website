import { useMotionValue } from "motion/react";
import { useMemo } from "react";

/**
 * Promotes an element to its own compositing layer only while Motion animates it.
 */
export function useAnimatingLayer() {
  const willChange = useMotionValue("auto");

  return useMemo(
    () => ({
      style: { willChange },
      onAnimationStart: () => {
        willChange.set("transform, opacity, filter");
      },
      onAnimationComplete: () => {
        willChange.set("auto");
      },
    }),
    [willChange]
  );
}
