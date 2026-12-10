import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
} from "motion/react";
import type { MotionValue } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { easeOut, durations } from "@/lib/motion";
import { cn } from "@/lib/utils/cn";

interface EdgeBorderEffectProps {
  children: React.ReactNode;
  blurSlot?: React.ReactNode;
}

const CONFIG = {
  maxBorderWidth: 28,
  maxScale: 1,
  minScale: 0.985,
  maxBorderRadius: 16,
  edgeThresholdPx: 40,
  pullDistancePx: 120,
  touchFramePx: 12,
  touchMinBandPx: 40,
  touchRadius: 28,
  flickVelocity: 0.4,
  activationDelayMs: 180,
} as const;

const CARD_GLOW_SHADOW = `
  0 -25px 50px -12px rgba(251, 146, 60, 0.12),
  0 25px 50px -12px rgba(251, 146, 60, 0.12),
  -25px 0 50px -12px rgba(251, 191, 36, 0.1),
  25px 0 50px -12px rgba(251, 191, 36, 0.1),
  inset 0 1px 0 rgba(255, 255, 255, 0.15)
`;

interface EdgeIntensityContextValue {
  intensity: MotionValue<number>;
}

const EdgeIntensityContext = createContext<EdgeIntensityContextValue | null>(
  null
);

export function useEdgeIntensity() {
  const ctx = useContext(EdgeIntensityContext);

  if (!ctx) {
    throw new Error("useEdgeIntensity must be used within EdgeBorderEffect");
  }

  return ctx;
}

function calculateDesktopIntensity(
  mouseX: number,
  mouseY: number,
  screenWidth: number,
  screenHeight: number,
  thresholdPx: number,
  maxBorderWidth: number
) {
  const distances = {
    left: mouseX,
    right: screenWidth - mouseX,
    top: mouseY,
    bottom: screenHeight - mouseY,
  };

  const minDistance = Math.min(
    distances.left,
    distances.right,
    distances.top,
    distances.bottom
  );

  if (minDistance >= thresholdPx) {
    return 0;
  }

  const effectiveRange = thresholdPx - maxBorderWidth;

  return Math.min(1, (thresholdPx - minDistance) / effectiveRange);
}

function rubberBand(pullPx: number) {
  const progress = pullPx / CONFIG.pullDistancePx;

  if (progress <= 1) {
    return progress;
  }

  return 1 + 0.12 * (1 - 1 / (1 + (progress - 1) * 0.6));
}

const COARSE_POINTER_QUERY = "(pointer: coarse)";

function subscribeCoarsePointer(onChange: () => void) {
  const query = window.matchMedia(COARSE_POINTER_QUERY);
  query.addEventListener("change", onChange);

  return () => {
    query.removeEventListener("change", onChange);
  };
}

function getCoarsePointer() {
  return window.matchMedia(COARSE_POINTER_QUERY).matches;
}

function getCoarsePointerServer() {
  return false;
}

function measureTouchFrame(width: number, height: number) {
  const sideScale = 1 - (2 * CONFIG.touchFramePx) / width;

  const bandScale = 1 - (CONFIG.touchFramePx + CONFIG.touchMinBandPx) / height;

  const minScale = Math.min(sideScale, bandScale);
  const verticalLoss = height * (1 - minScale);

  return {
    minScale,
    originY: CONFIG.touchFramePx / verticalLoss,
    bandPx: verticalLoss - CONFIG.touchFramePx,
  };
}

function isScrolledToEnd(element: HTMLElement) {
  return element.scrollTop + element.clientHeight >= element.scrollHeight - 2;
}

export const EdgeBorderEffect = ({
  children,
  blurSlot,
}: EdgeBorderEffectProps) => {
  const intensity = useMotionValue(0);
  const rootFontSizeRef = useRef(16);

  const touchModeRef = useRef(false);

  const touchMode = useSyncExternalStore(
    subscribeCoarsePointer,
    getCoarsePointer,
    getCoarsePointerServer
  );

  const touchFrameRef = useRef({ minScale: 1, originY: 0, bandPx: 0 });
  const scrollerRef = useRef<HTMLDivElement>(null);

  const borderWidth = useTransform(intensity, (v) =>
    touchModeRef.current ? "0px" : `${v * CONFIG.maxBorderWidth}px`
  );

  const cardScale = useTransform(
    intensity,
    (v) => CONFIG.maxScale - v * (CONFIG.maxScale - CONFIG.minScale)
  );

  const cardSize = useTransform(cardScale, (v) =>
    touchModeRef.current ? "100%" : `${v * 100}%`
  );

  const touchScale = useTransform(intensity, (v) =>
    touchModeRef.current ? 1 - v * (1 - touchFrameRef.current.minScale) : 1
  );

  const touchOrigin = useTransform(
    intensity,
    () => `50% ${touchFrameRef.current.originY * 100}%`
  );

  const borderRadius = useTransform(intensity, (v) => {
    if (!touchModeRef.current) {
      return v * CONFIG.maxBorderRadius;
    }

    return v > 0.001 ? CONFIG.touchRadius : 0;
  });

  const textHeight = useTransform(intensity, (v) => {
    if (!touchModeRef.current) {
      return `${v * CONFIG.maxBorderWidth}px`;
    }

    return `${v * touchFrameRef.current.bandPx}px`;
  });

  const textOpacity = useTransform(intensity, (v) =>
    Math.max(0, (v - 0.5) * 2)
  );

  const backgroundOpacity = intensity;
  const glowOpacity = intensity;

  const rafIdRef = useRef<number | null>(null);
  const currentIntensityRef = useRef(0);
  const animationRef = useRef<ReturnType<typeof animate> | null>(null);

  const activationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const isEdgeArmedRef = useRef(false);
  const pendingIntensityRef = useRef(0);

  const isMobileActiveRef = useRef(false);
  const [isMobileActive, setIsMobileActive] = useState(false);
  // WARNING: keep ProgressiveBlur unmounted at rest; 8 backdrop-filters are costly on mobile.
  const [blurActive, setBlurActive] = useState(false);

  const blurActiveRef = useRef(false);

  useMotionValueEvent(intensity, "change", (value) => {
    const nextBlurActive = value > 0.01;

    if (nextBlurActive === blurActiveRef.current) {
      return;
    }

    blurActiveRef.current = nextBlurActive;
    // WARNING: setting state synchronously here updates during another component's render.
    queueMicrotask(() => {
      setBlurActive(nextBlurActive);
    });
  });

  useEffect(() => {
    const updateRootFontSize = () => {
      rootFontSizeRef.current = Number(
        getComputedStyle(document.documentElement).fontSize || "16"
      );
    };

    updateRootFontSize();
    window.addEventListener("resize", updateRootFontSize);

    return () => {
      window.removeEventListener("resize", updateRootFontSize);
    };
  }, []);

  useEffect(() => {
    isMobileActiveRef.current = isMobileActive;
  }, [isMobileActive]);

  const clearActivationTimeout = useCallback(() => {
    if (activationTimeoutRef.current !== null) {
      clearTimeout(activationTimeoutRef.current);
      activationTimeoutRef.current = null;
    }
  }, []);

  const setIntensity = useCallback(
    (target: number) => {
      if (target === currentIntensityRef.current) {
        return;
      }

      currentIntensityRef.current = target;
      animationRef.current?.stop();
      animationRef.current = animate(intensity, target, {
        duration: durations.ui,
        ease: easeOut,
      });
    },
    [intensity]
  );

  const disarmEdge = useCallback(() => {
    clearActivationTimeout();
    isEdgeArmedRef.current = false;
    pendingIntensityRef.current = 0;
    setIntensity(0);
  }, [clearActivationTimeout, setIntensity]);

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }

      rafIdRef.current = requestAnimationFrame(() => {
        const thresholdPx = 3 * rootFontSizeRef.current;

        const nextIntensity = calculateDesktopIntensity(
          e.clientX,
          e.clientY,
          window.innerWidth,
          window.innerHeight,
          thresholdPx,
          CONFIG.maxBorderWidth
        );

        if (nextIntensity <= 0) {
          disarmEdge();

          return;
        }

        pendingIntensityRef.current = nextIntensity;

        if (isEdgeArmedRef.current) {
          setIntensity(nextIntensity);

          return;
        }

        activationTimeoutRef.current ??= setTimeout(() => {
          activationTimeoutRef.current = null;
          isEdgeArmedRef.current = true;
          setIntensity(pendingIntensityRef.current);
        }, CONFIG.activationDelayMs);
      });
    },
    [disarmEdge, setIntensity]
  );

  const handleMouseLeave = useCallback(() => {
    disarmEdge();
  }, [disarmEdge]);

  const pullRef = useRef<{
    anchorY: number;
    lastY: number;
    lastTime: number;
    velocity: number;
    crossed: boolean;
  } | null>(null);

  const settle = useCallback(
    (target: number, velocity: number) => {
      currentIntensityRef.current = target;
      animationRef.current?.stop();
      animationRef.current = animate(intensity, target, {
        type: "spring",
        duration: target > 0 ? 0.5 : 0.3,
        bounce: target > 0 ? 0.2 : 0,
        velocity,
      });
    },
    [intensity]
  );

  const handleTouchStart = useCallback((e: TouchEvent) => {
    const scroller = scrollerRef.current;
    const touch = e.touches.item(0);

    if (
      isMobileActiveRef.current ||
      e.touches.length > 1 ||
      !touch ||
      !scroller ||
      !isScrolledToEnd(scroller)
    ) {
      pullRef.current = null;

      return;
    }

    animationRef.current?.stop();
    touchFrameRef.current = measureTouchFrame(
      window.innerWidth,
      window.innerHeight
    );
    pullRef.current = {
      anchorY: touch.clientY,
      lastY: touch.clientY,
      lastTime: e.timeStamp,
      velocity: 0,
      crossed: false,
    };
  }, []);

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      const pull = pullRef.current;
      const touch = e.touches.item(0);

      if (!pull || !touch || e.touches.length > 1) {
        return;
      }

      const elapsed = Math.max(1, e.timeStamp - pull.lastTime);
      pull.velocity = (pull.lastY - touch.clientY) / elapsed;
      pull.lastY = touch.clientY;
      pull.lastTime = e.timeStamp;

      const nextIntensity = rubberBand(
        Math.max(0, pull.anchorY - touch.clientY)
      );

      intensity.set(nextIntensity);

      const crossed = nextIntensity >= 0.5;

      if (crossed && !pull.crossed && "vibrate" in navigator) {
        navigator.vibrate(8);
      }

      pull.crossed = crossed;
    },
    [intensity]
  );

  const handleTouchEnd = useCallback(() => {
    const pull = pullRef.current;
    pullRef.current = null;

    if (!pull) {
      return;
    }

    const current = intensity.get();

    if (current <= 0) {
      return;
    }

    const isFlick = pull.velocity > CONFIG.flickVelocity && current > 0.1;
    const shouldOpen = current >= 0.5 || isFlick;
    const intensityVelocity = (pull.velocity * 1000) / CONFIG.pullDistancePx;

    settle(shouldOpen ? 1 : 0, intensityVelocity);
    setIsMobileActive(shouldOpen);
  }, [intensity, settle]);

  const handleTap = useCallback(
    (e: TouchEvent) => {
      if (isMobileActiveRef.current) {
        e.preventDefault();
        setIntensity(0);
        setIsMobileActive(false);
      }
    },
    [setIntensity]
  );

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      return;
    }

    touchModeRef.current = touchMode;

    if (touchMode) {
      window.addEventListener("touchstart", handleTouchStart, {
        passive: true,
      });
      window.addEventListener("touchmove", handleTouchMove, { passive: true });
      window.addEventListener("touchend", handleTouchEnd);
      window.addEventListener("touchcancel", handleTouchEnd);

      return () => {
        window.removeEventListener("touchstart", handleTouchStart);
        window.removeEventListener("touchmove", handleTouchMove);
        window.removeEventListener("touchend", handleTouchEnd);
        window.removeEventListener("touchcancel", handleTouchEnd);
      };
    }

    const attachDesktopListeners = () => {
      window.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseleave", handleMouseLeave);
    };

    const removeDesktopListeners = () => {
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);

      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }

      clearActivationTimeout();
    };

    if ("requestIdleCallback" in window) {
      const idleId = window.requestIdleCallback(attachDesktopListeners);

      return () => {
        window.cancelIdleCallback(idleId);
        removeDesktopListeners();
      };
    }

    attachDesktopListeners();

    return removeDesktopListeners;
  }, [
    clearActivationTimeout,
    handleMouseMove,
    handleMouseLeave,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    touchMode,
  ]);

  useEffect(() => {
    if (!isMobileActive) {
      return;
    }

    window.addEventListener("touchstart", handleTap);

    return () => {
      window.removeEventListener("touchstart", handleTap);
    };
  }, [isMobileActive, handleTap]);

  const edgeIntensity = useMemo(() => ({ intensity }), [intensity]);

  return (
    <EdgeIntensityContext.Provider value={edgeIntensity}>
      <div
        className="fixed inset-0 overflow-hidden"
        style={{
          backgroundColor: "var(--page-bg)",
          backgroundImage: "var(--page-bg-gradient)",
        }}
      >
        <motion.div
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            opacity: backgroundOpacity,
            backgroundColor: "var(--page-edge-color)",
          }}
        />

        <motion.div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[30] flex items-center justify-center px-4"
          style={{
            opacity: textOpacity,
            height: textHeight,
          }}
        >
          <p className="text-center font-instrument text-sm leading-none text-neutral-300">
            Made with love in Canada 🍁
          </p>
        </motion.div>

        <motion.div
          className="absolute inset-0 z-[20] flex items-center justify-center overflow-hidden"
          style={{ padding: borderWidth }}
        >
          <motion.div
            className={cn(
              "relative isolate overflow-hidden",
              blurActive && "shadow-2xl"
            )}
            style={{
              width: cardSize,
              height: cardSize,
              borderRadius,
              scale: touchScale,
              transformOrigin: touchOrigin,
            }}
          >
            <motion.div
              className="pointer-events-none absolute -inset-8 rounded-[inherit]"
              style={{
                opacity: glowOpacity,
                boxShadow: CARD_GLOW_SHADOW,
              }}
            />

            <motion.div
              className="absolute inset-0 border border-black/5 bg-gradient-to-br from-[var(--surface-card-from)] via-[var(--surface-card-via)] to-[var(--surface-card-to)]"
              style={{ borderRadius }}
            />

            <motion.div
              className="pointer-events-none absolute inset-0 mix-blend-overlay"
              style={{
                borderRadius,
                opacity: "var(--page-noise-opacity)",
                backgroundImage: "var(--page-noise-image)",
                backgroundSize: "200px 200px",
              }}
            />

            <div
              ref={scrollerRef}
              className="relative z-10 h-full overflow-auto text-on-surface"
            >
              {children}
            </div>

            {blurSlot !== undefined && blurActive && !touchMode ? (
              <motion.div
                className="pointer-events-none absolute inset-0 z-[25] overflow-hidden"
                style={{ borderRadius }}
              >
                {blurSlot}
              </motion.div>
            ) : null}
          </motion.div>
        </motion.div>
      </div>
    </EdgeIntensityContext.Provider>
  );
};
