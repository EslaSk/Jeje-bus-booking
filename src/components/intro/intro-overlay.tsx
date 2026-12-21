"use client";

import { useEffect } from "react";
import { BusSideView } from "./bus-side-view";

/**
 * Runs in <head> before first paint. Turns the intro on only for the first page
 * load in a browser session, and never when the user prefers reduced motion.
 * Without JavaScript the attribute is never set, so the intro never shows.
 */
export const INTRO_BOOT_SCRIPT = `(function(){try{var d=document.documentElement;if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;if(sessionStorage.getItem('jeje:intro-seen'))return;sessionStorage.setItem('jeje:intro-seen','1');d.setAttribute('data-intro','on');}catch(e){}})();`;

/** Shortest time the intro stays up, so the bus can finish driving in. */
const MIN_VISIBLE_MS = 1300;
/** Matches the exit animation in globals.css (bus leaves, overlay fades). */
const EXIT_MS = 950;

/**
 * Night-road intro: the bus drives in from the left and cruises while the page
 * loads, then drives off to the right as the page fades in. Any key, click, or
 * tap skips it at once. The page underneath is fully rendered the whole time.
 */
export function IntroOverlay() {
  useEffect(() => {
    const html = document.documentElement;
    if (html.dataset.intro !== "on") return;

    let finished = false;
    let readyTimer: number | undefined;
    let cleanupTimer: number | undefined;

    const finish = () => {
      if (finished) return;
      finished = true;
      removeListeners();
      html.dataset.intro = "exit";
      cleanupTimer = window.setTimeout(() => html.removeAttribute("data-intro"), EXIT_MS);
    };

    const onReady = () => {
      // performance.now() counts from navigation start, so slow loads exit straight away
      const wait = Math.max(0, MIN_VISIBLE_MS - performance.now());
      readyTimer = window.setTimeout(finish, wait);
    };

    const skip = () => finish();

    function removeListeners() {
      window.removeEventListener("load", onReady);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("wheel", skip);
    }

    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    window.addEventListener("wheel", skip, { passive: true });
    if (document.readyState === "complete") onReady();
    else window.addEventListener("load", onReady, { once: true });

    return () => {
      removeListeners();
      window.clearTimeout(readyTimer);
      window.clearTimeout(cleanupTimer);
    };
  }, []);

  return (
    // Decorative only: screen readers go straight to the page, which is already rendered underneath.
    <div className="intro fixed inset-0 z-[100] cursor-pointer overflow-hidden" aria-hidden="true">
      {/* sky */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#03050b_0%,#070c1a_45%,#0b1426_60%,#05070d_61%,#04060b_100%)]" />
      <Stars />

      {/* brand above the horizon */}
      <div className="absolute inset-x-0 top-[22%] flex animate-fade-in flex-col items-center gap-3 text-center">
        <span className="font-display text-5xl font-semibold tracking-[0.12em] text-accent drop-shadow-[0_0_18px_rgb(46_242_176/0.55)] sm:text-6xl">
          Jeje
        </span>
        <span className="text-sm tracking-[0.2em] text-mist-400 uppercase">Intercity travel across Nigeria</span>
      </div>

      {/* skyline and glowing horizon */}
      <Skyline />
      <div className="absolute inset-x-0 top-[60%] h-px bg-[linear-gradient(90deg,transparent,rgb(46_242_176/0.7),transparent)] shadow-[0_0_24px_2px_rgb(46_242_176/0.35)]" />

      {/* road */}
      <div className="absolute inset-x-0 top-[61%] bottom-0 bg-[linear-gradient(180deg,#0a0e17,#05070c)]">
        <div className="absolute inset-x-0 top-[6%] h-px bg-white/10" />
        <div className="intro-lanes absolute inset-x-0 top-[34%] h-[3px] bg-[repeating-linear-gradient(90deg,rgb(255_255_255/0.45)_0_56px,transparent_56px_120px)] opacity-60" />
        <div className="intro-lanes absolute inset-x-0 top-[78%] h-1 bg-[repeating-linear-gradient(90deg,rgb(255_255_255/0.5)_0_56px,transparent_56px_120px)] opacity-70" />
      </div>

      {/* the bus, with headlight beam and road glow */}
      <div className="intro-bus absolute top-[84%] left-1/2 w-[min(520px,78vw)] -translate-x-1/2 -translate-y-[92%]">
        <div className="intro-bus-body relative">
          <div className="pointer-events-none absolute top-[56%] left-[96%] h-[42%] w-[min(60vw,640px)] bg-[linear-gradient(90deg,rgb(222_255_244/0.42),rgb(46_242_176/0.08)_55%,transparent)] blur-[6px] [clip-path:polygon(0_40%,100%_0,100%_100%,0_60%)]" />
          <div className="pointer-events-none absolute top-[88%] left-[70%] h-6 w-[min(50vw,420px)] rounded-[50%] bg-[radial-gradient(closest-side,rgb(46_242_176/0.28),transparent)] blur-md" />
          <BusSideView className="relative w-full drop-shadow-[0_0_10px_rgb(46_242_176/0.45)]" />
        </div>
      </div>

      <div className="intro-skip absolute right-4 bottom-4 flex items-center gap-3 transition-opacity sm:right-8 sm:bottom-8">
        <span className="hidden text-xs text-mist-500 sm:inline">Tap anywhere to skip</span>
        {/* Not focusable: the overlay is decorative and any key press already skips it. */}
        <button type="button" tabIndex={-1} className="btn-ghost px-4 py-2 text-sm">
          Skip
        </button>
      </div>
    </div>
  );
}

const STAR_POINTS: [number, number, number][] = [
  [4, 8, 1], [11, 22, 0.6], [17, 5, 0.8], [23, 31, 0.5], [29, 14, 1], [36, 4, 0.6], [41, 26, 0.7],
  [47, 11, 0.5], [55, 6, 0.9], [61, 20, 0.6], [66, 33, 0.5], [72, 9, 1], [79, 24, 0.6], [84, 3, 0.7],
  [90, 17, 0.9], [95, 29, 0.5], [8, 38, 0.5], [33, 42, 0.4], [58, 40, 0.5], [88, 44, 0.4],
];

function Stars() {
  return (
    <svg className="intro-stars absolute inset-x-0 top-0 h-[58%] w-full" preserveAspectRatio="none" viewBox="0 0 100 50">
      {STAR_POINTS.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r * 0.18} fill="#dfe7ff" />
      ))}
    </svg>
  );
}

function Skyline() {
  return (
    <svg
      className="absolute inset-x-0 top-[52%] h-[8%] w-full opacity-60"
      viewBox="0 0 400 40"
      preserveAspectRatio="none"
    >
      <path
        fill="#0d1424"
        d="M0 40V30h14v-6h10v8h12V18h8v-6h6v6h8v22h10V26h16v-8h6v22h14V22h10v-10h4v10h8v18h12V28h18v12h10V16h12v24h8V30h20v-8h8v18h10V24h6v-12h8v28h16V30h14v10h10V20h12v20h8V26h16v14h12V18h6v-4h6v26h14V28h18v12h10V22h10v18h14z"
      />
    </svg>
  );
}
