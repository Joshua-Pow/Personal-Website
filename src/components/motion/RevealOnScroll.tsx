import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";

import { usePageEnterReady } from "@/components/motion/PageEnterProvider";
import { useAnimatingLayer } from "@/components/motion/use-animating-layer";
import { getVariantTransition, variants } from "@/lib/motion";
import type { VariantName } from "@/lib/motion";

interface RevealOnScrollProps {
  children: React.ReactNode;
  variant?: VariantName;
  /** Delay in milliseconds. */
  delay?: number;
  className?: string;
  as?: "div" | "p" | "span" | "h2";
}

export function RevealOnScroll({
  children,
  variant = "fadeUpSm",
  delay = 0,
  className,
  as = "div",
}: RevealOnScrollProps) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, amount: 0.15 });
  const reducedMotion = useReducedMotion() === true;
  const animatingLayer = useAnimatingLayer();
  const pageReady = usePageEnterReady();
  const Component = motion[as];
  const v = variants[variant];

  const transition = getVariantTransition(variant, delay, reducedMotion);

  const shouldReveal = reducedMotion || (isInView && pageReady);

  return (
    <Component
      ref={ref}
      initial={reducedMotion ? false : v.initial}
      animate={shouldReveal ? v.animate : v.initial}
      transition={transition}
      className={className}
      {...animatingLayer}
    >
      {children}
    </Component>
  );
}
