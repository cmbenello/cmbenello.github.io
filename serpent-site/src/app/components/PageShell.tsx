"use client";

import {
  Children,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import CloudBackground, {
  DARK_CLOUD_PALETTE,
  LIGHT_CLOUD_PALETTE,
} from "./CloudBackground";
import MountainBackground from "./MountainBackground";
import SerpentBackground, {
  DEFAULT_PALETTE,
  LIGHT_PALETTE,
} from "./SerpentBackground";
import FluidWaveBackground from "./FluidWaveBackground";
import SerpentLayer from "./serpent/SerpentLayer";
import { REACH, pagePosition, placeScene } from "./serpent/descent";
import type { Wake } from "./serpent/wake";

const NAV_ITEMS = [
  { label: "About" },
  { label: "Experience" },
  { label: "Research" },
  { label: "Projects" },
];

const DEFAULT_FRAME_MARGIN = 32;
const NAV_BUTTON_SIZE = 26;
const NAV_DOT_SIZE = 10;
const NAV_GAP = 4;
const NAV_STACK_GAP = 16;
/** how long the scenery takes to catch up with the scroll, ms */
const SCENERY_LAG_MS = 90;
/** the stars without a frame of their own, which would drift off with them */
const STARS = { ...DEFAULT_PALETTE, border: "rgba(0, 0, 0, 0)" };
const STARS_LIGHT = { ...LIGHT_PALETTE, border: "rgba(0, 0, 0, 0)" };
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const clamp01 = (value: number) => clamp(value, 0, 1);
const easeInOut = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

type PageShellProps = {
  children: ReactNode;
};

export default function PageShell({ children }: PageShellProps) {
  const [isLight, setIsLight] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredNavIndex, setHoveredNavIndex] = useState<number | null>(null);
  const [labelsReady, setLabelsReady] = useState(false);
  const [panelHeight, setPanelHeight] = useState(0);
  const [effectsPaused, setEffectsPaused] = useState(false);
  const [bgVisible, setBgVisible] = useState(false);
  /** bit i is set while page i's scenery can be seen */
  const [scenesInView, setScenesInView] = useState(1);
  const [frameMargin, setFrameMargin] = useState(DEFAULT_FRAME_MARGIN);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const sceneRefs = useRef<(HTMLDivElement | null)[]>([]);
  /** the page in view, sliding between 0, 1, 2, 3 as it scrolls */
  const positionRef = useRef(0);
  /** where the serpent is, for the stars to part around */
  const wakeRef = useRef<Wake>({ samples: [], radius: 0 });
  const navigatingRef = useRef(false);
  const pauseSourcesRef = useRef<Set<string>>(new Set());
  const themePauseTimeoutRef = useRef<number | null>(null);
  const themeReadyRef = useRef(false);
  const restoredRef = useRef(false);
  const mountedRef = useRef(false);

  // Responsive frame margin
  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      setFrameMargin(w < 640 ? 12 : w < 1024 ? 20 : DEFAULT_FRAME_MARGIN);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const navRight = Math.max(4, frameMargin - NAV_BUTTON_SIZE - NAV_GAP);
  const navTop = Math.round(frameMargin * 2.4);

  const panels = Children.toArray(children);
  const panelCount = Math.min(panels.length, NAV_ITEMS.length);
  const visiblePanels = panels.slice(0, panelCount);
  // Phones scroll freely; everywhere else one page snaps into place at a time.
  const snaps = frameMargin > 12;

  const theme = isLight
    ? {
        text: "#2f2b26",
        iconShadow: "drop-shadow(0 4px 14px rgba(128, 14, 20, 0.3))",
        iconRing: "rgba(128, 14, 20, 0.22)",
      }
    : {
        text: "#e6e1d8",
        iconShadow: "drop-shadow(0 4px 14px rgba(230, 225, 216, 0.28))",
        iconRing: "rgba(230, 225, 216, 0.2)",
      };
  const cloudPalette = isLight ? LIGHT_CLOUD_PALETTE : DARK_CLOUD_PALETTE;

  useEffect(() => {
    const id = setTimeout(() => setBgVisible(true), 50);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => setLabelsReady(true), 1600);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    sessionStorage.setItem('activeSection', String(activeIndex));
  }, [activeIndex]);

  useEffect(() => {
    if (restoredRef.current || !panelHeight) return;
    restoredRef.current = true;
    const saved = sessionStorage.getItem('activeSection');
    if (!saved) return;
    const idx = parseInt(saved, 10);
    if (isNaN(idx) || idx <= 0) return;
    const clamped = Math.min(idx, panelCount - 1);
    setActiveIndex(clamped);
    const scrollEl = scrollRef.current;
    if (!scrollEl) return;
    const sec = sectionRefs.current[clamped];
    if (sec) {
      scrollEl.scrollTo({ top: sec.offsetTop });
    } else {
      scrollEl.scrollTo({ top: clamped * panelHeight });
    }
  }, [panelHeight, panelCount]);

  useEffect(() => {
    const doc = document.documentElement;
    const body = document.body;
    const prevDoc = doc.style.overflow;
    const prevBody = body.style.overflow;
    doc.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      doc.style.overflow = prevDoc;
      body.style.overflow = prevBody;
    };
  }, []);

  useEffect(() => {
    const onEffectsPause = (event: Event) => {
      const detail = (event as CustomEvent<{ source?: string; active?: boolean }>)
        .detail;
      if (!detail) return;
      const source = detail.source || "unknown";
      if (detail.active) {
        pauseSourcesRef.current.add(source);
      } else {
        pauseSourcesRef.current.delete(source);
      }
      setEffectsPaused(pauseSourcesRef.current.size > 0);
    };
    window.addEventListener("effects-pause", onEffectsPause as EventListener);
    return () =>
      window.removeEventListener("effects-pause", onEffectsPause as EventListener);
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        pauseSourcesRef.current.add("tab-hidden");
        setEffectsPaused(true);
      } else {
        pauseSourcesRef.current.delete("tab-hidden");
        setEffectsPaused(pauseSourcesRef.current.size > 0);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    if (!themeReadyRef.current) {
      themeReadyRef.current = true;
      return;
    }
    pauseSourcesRef.current.add("theme");
    setEffectsPaused(true);
    if (themePauseTimeoutRef.current) {
      window.clearTimeout(themePauseTimeoutRef.current);
    }
    themePauseTimeoutRef.current = window.setTimeout(() => {
      pauseSourcesRef.current.delete("theme");
      setEffectsPaused(pauseSourcesRef.current.size > 0);
      themePauseTimeoutRef.current = null;
    }, 550);
    return () => {
      if (themePauseTimeoutRef.current) {
        window.clearTimeout(themePauseTimeoutRef.current);
        themePauseTimeoutRef.current = null;
      }
    };
  }, [isLight]);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const update = () => setPanelHeight(frame.clientHeight);
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  // Track activeIndex in a ref so the layout sync effect doesn't re-run on index change
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;

  // Force scroll to active section on mount and when panelHeight changes
  useLayoutEffect(() => {
    const scrollEl = scrollRef.current;
    if (!scrollEl) return;
    const idx = activeIndexRef.current;
    if (!panelHeight) {
      // Before panel height is measured, force scroll to top to prevent flash
      scrollEl.scrollTo({ top: 0 });
      return;
    }
    const sec = sectionRefs.current[idx];
    if (sec) {
      scrollEl.scrollTo({ top: sec.offsetTop });
    } else {
      scrollEl.scrollTo({ top: idx * panelHeight });
    }
  }, [panelHeight]);

  useEffect(() => {
    if (activeIndex >= panelCount) {
      const nextIndex = Math.max(0, panelCount - 1);
      setActiveIndex(nextIndex);
      const sec = sectionRefs.current[nextIndex];
      const scrollEl = scrollRef.current;
      if (scrollEl && sec) {
        scrollEl.scrollTo({ top: sec.offsetTop });
      }
    }
  }, [activeIndex, panelCount, panelHeight]);

  useEffect(() => {
    const scrollEl = scrollRef.current;
    if (!scrollEl || !panelHeight) return;

    // The scenery follows the scroll a beat behind, and the active page is
    // whichever one is nearest.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let last = 0;
    const place = () => {
      let inView = 0;
      for (let i = 0; i < panelCount; i++) {
        const away = positionRef.current - i;
        if (Math.abs(away) < REACH) inView |= 1 << i;
        const scene = sceneRefs.current[i];
        if (scene) placeScene(scene, away, panelHeight, still.matches);
      }
      setScenesInView(inView);
    };
    const follow = (now: number) => {
      const target = pagePosition(scrollEl, sectionRefs.current);
      if (!navigatingRef.current) setActiveIndex(Math.round(target));
      const gap = target - positionRef.current;
      const settled = Math.abs(gap) < 0.0005;
      positionRef.current = settled
        ? target
        : positionRef.current + gap * (1 - Math.exp((last - now) / SCENERY_LAG_MS));
      last = now;
      place();
      raf = settled ? 0 : window.requestAnimationFrame(follow);
    };
    const handleScroll = () => {
      if (raf !== 0) return;
      last = performance.now();
      raf = window.requestAnimationFrame(follow);
    };

    // Safari doesn't always enforce mandatory snap in overflow containers.
    // Programmatic snap-assist: after scrolling stops, if the container isn't
    // aligned to a section boundary, smoothly scroll to the nearest one.
    // Phones don't snap: their sections are taller than the screen, and this
    // would pull the reader back to the top of whatever they are reading.
    let snapTimer: ReturnType<typeof setTimeout> | null = null;
    const handleScrollEnd = () => {
      if (navigatingRef.current) return;
      if (snapTimer) clearTimeout(snapTimer);
      snapTimer = setTimeout(() => {
        const sections = sectionRefs.current;
        const st = scrollEl.scrollTop;
        let nearest = 0;
        let minDist = Infinity;
        for (let i = 0; i < sections.length; i++) {
          const sec = sections[i];
          if (!sec) continue;
          const dist = Math.abs(sec.offsetTop - st);
          if (dist < minDist) { minDist = dist; nearest = i; }
        }
        // Only snap if we're more than 2px off (avoids fighting CSS snap)
        if (minDist > 2) {
          const sec = sections[nearest];
          if (sec) scrollEl.scrollTo({ top: sec.offsetTop, behavior: "smooth" });
        }
      }, 120);
    };

    positionRef.current = pagePosition(scrollEl, sectionRefs.current);
    setActiveIndex(Math.round(positionRef.current));
    place();
    scrollEl.addEventListener("scroll", handleScroll, { passive: true });
    if (snaps) scrollEl.addEventListener("scroll", handleScrollEnd, { passive: true });
    return () => {
      scrollEl.removeEventListener("scroll", handleScroll);
      scrollEl.removeEventListener("scroll", handleScrollEnd);
      if (snapTimer) clearTimeout(snapTimer);
      window.cancelAnimationFrame(raf);
    };
  }, [panelCount, panelHeight, snaps]);

  const maxIndex = Math.max(0, panelCount - 1);
  // The cloud plates download once the page has settled, or sooner if needed.
  const cloudsReady = labelsReady;
  const inView = (page: number) => (scenesInView & (1 << page)) !== 0;
  const mainBackgroundColor = isLight
    ? LIGHT_PALETTE.background
    : DEFAULT_PALETTE.background;
  const mountainToneBoost = isLight
    ? { mist: 1.5, stroke: 1.4 }
    : { mist: 1.6, stroke: 1.1 };
  const mountainPalette = isLight
    ? {
        stroke: "rgba(192, 42, 50, 0.72)",
        mist: "rgba(192, 42, 50, 0.24)",
      }
    : {
        stroke: "rgba(230, 225, 216, 0.55)",
        mist: "rgba(230, 225, 216, 0.22)",
      };
  // Readability over the animated backgrounds: a light wash of the page colour
  // dims the busiest detail, and a halo in the same colour separates each
  // glyph from whatever is behind it. Both stay translucent so the
  // backgrounds still read through.
  const haloRgb = isLight ? "246, 231, 198" : "30, 33, 40";
  const contentPanelStyle = {
    textShadow: isLight
      ? `0 0 1px rgba(${haloRgb}, 0.9), 0 0 6px rgba(${haloRgb}, 0.9), 0 0 16px rgba(${haloRgb}, 0.7)`
      : `0 0 1px rgba(${haloRgb}, 0.9), 0 0 6px rgba(${haloRgb}, 0.85), 0 0 18px rgba(${haloRgb}, 0.65)`,
  } as const;
  const contentScrimStyle = {
    backgroundColor: `rgba(${haloRgb}, ${isLight ? 0.38 : 0.34})`,
    transition: "background-color 700ms ease",
  } as const;
  const navStep = NAV_BUTTON_SIZE + NAV_STACK_GAP;
  const navProgress = activeIndex;
  const waveColor = isLight
    ? "rgba(140, 28, 36, 1)"
    : "rgba(255, 255, 255, 0.85)";
  // what lies behind each page
  const scenery = [
    <div
      key="stars"
      style={{ opacity: bgVisible ? 1 : 0, transition: "opacity 600ms ease" }}
    >
      <SerpentBackground
        palette={isLight ? STARS_LIGHT : STARS}
        frameMargin={frameMargin}
        starVisibility={1}
        backgroundOpacity={0}
        paused={effectsPaused || !inView(0)}
        wake={wakeRef}
      />
    </div>,
    <CloudBackground
      key="clouds"
      frameMargin={frameMargin}
      active={cloudsReady || inView(1)}
      palette={cloudPalette}
      skyOpacity={0}
      paused={effectsPaused || !inView(1)}
    />,
    <MountainBackground
      key="mountains"
      frameMargin={frameMargin}
      stroke={mountainPalette.stroke}
      mist={mountainPalette.mist}
      mistBoost={mountainToneBoost.mist}
      strokeBoost={mountainToneBoost.stroke}
      dashOpacityBoost={isLight ? 0.55 : 1}
      paused={effectsPaused || !inView(2)}
    />,
    <FluidWaveBackground
      key="waves"
      frameMargin={frameMargin}
      opacity={isLight ? 0.9 : 0.7}
      lineColor={waveColor}
      additive={!isLight}
      paused={effectsPaused || !inView(3)}
    />,
  ].slice(0, panelCount);
  return (
    <main
      className="relative h-screen overflow-hidden"
      style={({
        backgroundColor: mainBackgroundColor,
        backgroundImage: "none",
        color: theme.text,
        transition: "background-color 700ms ease, color 700ms ease",
        ["--panel-surface" as const]: isLight
          ? "rgba(252, 244, 228, 0.82)"
          : "rgba(28, 30, 38, 0.85)",
        ["--panel-border" as const]: isLight
          ? "rgba(47, 43, 38, 0.35)"
          : "rgba(230, 225, 216, 0.3)",
        ["--panel-border-strong" as const]: isLight
          ? "rgba(47, 43, 38, 0.6)"
          : "rgba(230, 225, 216, 0.55)",
        ["--accent-rgb" as const]: isLight ? "192 42 50" : "230 225 216",
        ["--accent-color" as const]: isLight
          ? "rgba(192, 42, 50, 0.92)"
          : "rgba(230, 225, 216, 0.92)",
        ["--accent-1" as const]: isLight
          ? "rgba(192, 42, 50, 0.18)"
          : "rgba(230, 225, 216, 0.18)",
        ["--accent-2" as const]: isLight
          ? "rgba(192, 42, 50, 0.35)"
          : "rgba(230, 225, 216, 0.35)",
        ["--accent-3" as const]: isLight
          ? "rgba(192, 42, 50, 0.55)"
          : "rgba(230, 225, 216, 0.55)",
        ["--accent-4" as const]: isLight
          ? "rgba(192, 42, 50, 0.78)"
          : "rgba(230, 225, 216, 0.78)",
        ["--contrib-0" as const]: isLight
          ? "rgba(54, 90, 120, 0.08)"
          : "rgba(8, 18, 28, 0.88)",
        ["--contrib-1" as const]: isLight
          ? "rgba(62, 112, 154, 0.26)"
          : "rgba(78, 140, 196, 0.28)",
        ["--contrib-2" as const]: isLight
          ? "rgba(58, 142, 186, 0.48)"
          : "rgba(86, 172, 216, 0.5)",
        ["--contrib-3" as const]: isLight
          ? "rgba(48, 168, 204, 0.7)"
          : "rgba(96, 206, 232, 0.74)",
        ["--contrib-4" as const]: isLight
          ? "rgba(28, 196, 222, 0.92)"
          : "rgba(140, 234, 255, 0.9)",
        ["--contrib-border" as const]: isLight
          ? "rgba(48, 92, 128, 0.3)"
          : "rgba(84, 128, 164, 0.24)",
      }) as CSSProperties}
    >
      {scenery.map((scene, i) => (
        // the outer box clips to the frame; the inner one drifts inside it
        <div
          key={NAV_ITEMS[i].label}
          aria-hidden="true"
          className="pointer-events-none absolute overflow-hidden"
          style={{ inset: frameMargin + 1 }}
        >
          <div
            ref={(el) => { sceneRefs.current[i] = el; }}
            className="absolute"
            style={{
              inset: -(frameMargin + 1),
              visibility: i === 0 ? "visible" : "hidden",
            }}
          >
            {scene}
          </div>
        </div>
      ))}
      <div style={{ opacity: bgVisible ? 1 : 0, transition: "opacity 600ms ease" }}>
        <SerpentLayer
          frameMargin={frameMargin}
          isLight={isLight}
          position={positionRef}
          sections={sectionRefs}
          wake={wakeRef}
        />
      </div>

      <div className="pointer-events-none fixed inset-0 z-20">
        <nav
          aria-label="Site sections"
          className="pointer-events-auto absolute hidden flex-col items-center entrance lg:flex"
          style={{
            animationDelay: "1000ms",
            left: navRight,
            top: navTop,
            gap: 0,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: NAV_STACK_GAP / 2,
              left: "50%",
              width: NAV_BUTTON_SIZE,
              height: NAV_BUTTON_SIZE,
              borderRadius: 7,
              border: `1px solid ${theme.iconRing}`,
              boxShadow: `0 0 12px ${theme.iconRing}`,
              transform: `translate(-50%, ${navProgress * navStep}px)`,
              transition: "transform 250ms ease, border-color 700ms ease, box-shadow 700ms ease",
              pointerEvents: "none",
            }}
          />
          {NAV_ITEMS.slice(0, panelCount).map((item, index) => {
            const isActive = activeIndex === index;
            const labelVisible = labelsReady && activeIndex === 0;
            return (
              <button
                key={item.label}
                type="button"
                aria-label={item.label}
                aria-pressed={isActive}
                title={item.label}
                onClick={() => {
                  setActiveIndex(index);
                  navigatingRef.current = true;
                  const scrollEl = scrollRef.current;
                  const sec = sectionRefs.current[index];
                  if (scrollEl && sec) {
                    scrollEl.scrollTo({
                      top: sec.offsetTop,
                      behavior: "smooth",
                    });
                  } else if (scrollEl && panelHeight) {
                    scrollEl.scrollTo({
                      top: index * panelHeight,
                      behavior: "smooth",
                    });
                  }
                  setTimeout(() => { navigatingRef.current = false; }, 800);
                }}
                onMouseEnter={() => setHoveredNavIndex(index)}
                onMouseLeave={() => setHoveredNavIndex(null)}
                className="relative flex items-center justify-center rounded-md hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{
                  width: NAV_BUTTON_SIZE,
                  height: NAV_BUTTON_SIZE + NAV_STACK_GAP,
                  borderRadius: 7,
                  border: "1px solid transparent",
                  transition: "transform 300ms ease",
                  overflow: "visible",
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: NAV_DOT_SIZE,
                    height: NAV_DOT_SIZE,
                    borderRadius: 999,
                    backgroundColor: theme.text,
                    opacity: isActive ? 0.85 : (hoveredNavIndex === index ? 0.65 : 0.5),
                    boxShadow: isActive ? `0 0 8px ${theme.iconRing}` : "none",
                    transition:
                      "opacity 200ms ease, box-shadow 700ms ease, background-color 700ms ease",
                  }}
                />
                {/* Invisible hover zone — extends from button right edge across the margin to the frame border */}
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    left: 0,
                    width: frameMargin - navRight + 60,
                  }}
                />
                {/* Label tooltip — clickable (inside button), appears on hover */}
                <span
                  aria-hidden="true"
                  className="absolute whitespace-nowrap rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.35em]"
                  style={{
                    left: frameMargin - navRight + 8,
                    top: "50%",
                    transform: hoveredNavIndex === index
                      ? "translateY(-50%) translateX(0)"
                      : "translateY(-50%) translateX(-6px)",
                    color: theme.text,
                    borderColor: theme.iconRing,
                    backgroundColor: isLight
                      ? "rgba(249, 238, 210, 0.92)"
                      : "rgba(28, 30, 38, 0.88)",
                    boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
                    opacity: hoveredNavIndex === index ? 1 : 0,
                    pointerEvents: hoveredNavIndex === index ? "auto" : "none",
                    transition: "opacity 200ms ease, transform 200ms ease, color 700ms ease, border-color 700ms ease, background-color 700ms ease",
                  }}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="pointer-events-auto absolute bottom-4 right-4 sm:bottom-6 sm:right-6 lg:bottom-8 lg:right-8 entrance" style={{ animationDelay: "1100ms" }}>
          <button
            type="button"
            onClick={() => setIsLight((prev) => !prev)}
            aria-pressed={isLight}
            aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
            title={isLight ? "Switch to dark mode" : "Switch to light mode"}
            style={{
              background: "transparent",
              border: "none",
              color: theme.text,
              width: 56,
              height: 56,
              display: "grid",
              placeItems: "center",
              padding: 0,
              cursor: "pointer",
              borderRadius: 999,
              filter: theme.iconShadow,
              opacity: 1,
              transition: "color 700ms ease, filter 700ms ease",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                position: "relative",
                width: 44,
                height: 44,
                display: "inline-block",
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  position: "relative",
                  width: "100%",
                  height: "100%",
                  display: "block",
                }}
              >
                <img
                  src="/tarot/sun-icon-light.webp"
                  alt=""
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    opacity: isLight ? 1 : 0,
                    transform: "scale(1.25)",
                    transformOrigin: "center",
                    translate: "-3px -6px",
                    transition: "opacity 700ms ease",
                  }}
                />
                <img
                  src="/tarot/moon-icon-dark.webp"
                  alt=""
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    opacity: isLight ? 0 : 1,
                    transform: "scale(1.5)",
                    transformOrigin: "center",
                    translate: "-3px -6px",
                    transition: "opacity 700ms ease",
                  }}
                />
              </span>
            </span>
          </button>
        </div>
      </div>

      {/* Permanent frame border — always visible regardless of active background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-[5] fade-in"
        style={{
          inset: frameMargin,
          border: `1px solid ${isLight ? "rgba(192, 24, 33, 0.55)" : "rgba(255, 255, 255, 0.4)"}`,
          transition: "border-color 700ms ease",
          animationDelay: "700ms",
        }}
      />

      <div className="absolute z-10 entrance" style={{ inset: frameMargin, animationDelay: "700ms" }}>
        <div ref={frameRef} className="relative h-full w-full overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={contentScrimStyle}
          />
          <div
            ref={scrollRef}
            className="h-full w-full overflow-y-auto scrollbar-hidden"
            style={{
              scrollSnapType: snaps ? "y mandatory" : undefined,
              overscrollBehavior: "contain",
              WebkitOverflowScrolling: "touch",
            }}
          >
            {visiblePanels.map((panel, index) => {
              const sectionStyle = panelHeight
                ? snaps
                  ? { minHeight: panelHeight, maxHeight: panelHeight, overflowY: "auto" as const }
                  : { minHeight: panelHeight }
                : {};
              return (
              <section
                key={NAV_ITEMS[index]?.label ?? index}
                ref={(el) => { sectionRefs.current[index] = el; }}
                className="flex w-full items-stretch scrollbar-hidden"
                style={{
                  ...sectionStyle,
                  scrollSnapAlign: snaps ? "start" : undefined,
                  scrollSnapStop: snaps ? "always" : undefined,
                }}
              >
                <div
                  className="w-full px-4 py-6 sm:px-6 sm:py-8 md:px-10 md:py-14 lg:px-20"
                  style={contentPanelStyle}
                >
                  {panel}
                </div>
              </section>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}
