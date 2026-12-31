"use client";

import { useEffect } from "react";

/**
 * Runs in <head> before first paint. Turns the intro on only for the first page
 * load in a browser session, and never when the user prefers reduced motion.
 * Without JavaScript the attribute is never set, so the intro never shows.
 */
export const INTRO_BOOT_SCRIPT = `(function(){try{var d=document.documentElement;if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;if(sessionStorage.getItem('jeje:intro-seen'))return;sessionStorage.setItem('jeje:intro-seen','1');d.setAttribute('data-intro','on');}catch(e){}})();`;

const VIDEO_ID = "intro-video";
/** Slightly slowed footage: the crossing takes about 3.7 s instead of 2.8 s. */
const PLAYBACK_RATE = 0.75;

/**
 * Starts the clip as soon as the HTML is parsed, before React hydrates, but only
 * when the intro is on. The video has preload="none" and no poster in the markup,
 * so visitors who don't see the intro never download it.
 */
const VIDEO_START_SCRIPT = `(function(){try{if(document.documentElement.dataset.intro!=='on')return;var v=document.getElementById('${VIDEO_ID}');if(!v)return;v.poster='/intro/hiace-poster.jpg';v.preload='auto';v.defaultPlaybackRate=${PLAYBACK_RATE};v.playbackRate=${PLAYBACK_RATE};var p=v.play();if(p&&p.catch)p.catch(function(){});}catch(e){}})();`;

/** Shortest time the intro stays up, so the minibus can be seen driving. */
const MIN_VISIBLE_MS = 2600;
/** The HiAce's tail has left the right edge of the frame by this point (clip seconds, before slowing). */
const CROSSING_DONE_S = 3.25;
/** Never hold the page longer than this, even if the video is slow to arrive. */
const MAX_WAIT_MS = 7500;
/** Matches the 1.2 s crossfade in globals.css, plus a little slack. */
const EXIT_MS = 1300;

/**
 * Real-footage intro (a 3.6-second clip, played at 0.75x): a Toyota HiAce drives across the screen behind the Jeje
 * name while the page loads, then the overlay fades into the page. Any key,
 * click, or tap skips it at once. The page underneath is fully rendered the
 * whole time.
 */
export function IntroOverlay() {
  useEffect(() => {
    const html = document.documentElement;
    if (html.dataset.intro !== "on") return;
    const video = document.getElementById(VIDEO_ID) as HTMLVideoElement | null;

    let finished = false;
    let pageReady = false;
    let videoDone = !video;
    let cleanupTimer: number | undefined;

    const finish = () => {
      if (finished) return;
      finished = true;
      removeListeners();
      html.dataset.intro = "exit";
      cleanupTimer = window.setTimeout(() => {
        html.removeAttribute("data-intro");
        video?.pause();
      }, EXIT_MS);
    };

    // performance.now() counts from navigation start, so a slow page load exits straight away.
    const tryFinish = () => {
      if (pageReady && videoDone && performance.now() >= MIN_VISIBLE_MS) finish();
    };

    const onLoad = () => {
      pageReady = true;
      tryFinish();
    };
    const onTime = () => {
      if (video && video.currentTime >= CROSSING_DONE_S) {
        videoDone = true;
        tryFinish();
      }
    };
    const onVideoGiveUp = () => {
      videoDone = true;
      tryFinish();
    };
    const skip = () => finish();

    const minTimer = window.setTimeout(tryFinish, Math.max(0, MIN_VISIBLE_MS - performance.now()));
    const maxTimer = window.setTimeout(finish, Math.max(0, MAX_WAIT_MS - performance.now()));

    function removeListeners() {
      window.removeEventListener("load", onLoad);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("wheel", skip);
      video?.removeEventListener("timeupdate", onTime);
      video?.removeEventListener("ended", onVideoGiveUp);
      video?.removeEventListener("error", onVideoGiveUp);
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    }

    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    window.addEventListener("wheel", skip, { passive: true });
    video?.addEventListener("timeupdate", onTime);
    video?.addEventListener("ended", onVideoGiveUp);
    video?.addEventListener("error", onVideoGiveUp);
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });
    onTime();

    return () => {
      removeListeners();
      window.clearTimeout(cleanupTimer);
    };
  }, []);

  return (
    // Decorative only: screen readers go straight to the page, which is already rendered underneath.
    <div className="intro fixed inset-0 z-[100] cursor-pointer overflow-hidden bg-ink-950" aria-hidden="true">
      <video
        id={VIDEO_ID}
        className="intro-video absolute inset-0 size-full object-cover portrait:object-contain"
        muted
        playsInline
        preload="none"
        disablePictureInPicture
        disableRemotePlayback
      >
        <source src="/intro/hiace-540.mp4" type="video/mp4" media="(max-width: 767px)" />
        <source src="/intro/hiace-720.mp4" type="video/mp4" />
      </video>
      <script dangerouslySetInnerHTML={{ __html: VIDEO_START_SCRIPT }} />

      {/* Darken the daytime street so it sits with the night theme and the name stays readable. */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(10_22_51/0.88)_0%,rgb(10_22_51/0.45)_38%,rgb(10_22_51/0.3)_62%,rgb(10_22_51/0.85)_100%)]" />
      <div className="absolute inset-0 bg-[#1b2c5e]/25 mix-blend-multiply" />

      <div className="absolute inset-x-0 top-[14%] flex animate-fade-in flex-col items-center gap-3 px-4 text-center">
        <span className="font-display text-5xl font-semibold tracking-[0.12em] text-accent drop-shadow-[0_0_18px_rgb(214_178_94/0.55)] sm:text-6xl">
          Jeje
        </span>
        <span className="text-sm tracking-[0.2em] text-mist-300 uppercase">Intercity travel across Nigeria</span>
      </div>

      <div className="intro-skip absolute right-4 bottom-4 flex items-center gap-3 transition-opacity sm:right-8 sm:bottom-8">
        <span className="hidden text-xs text-mist-400 sm:inline">Tap anywhere to skip</span>
        {/* Not focusable: the overlay is decorative and any key press already skips it. */}
        <button type="button" tabIndex={-1} className="btn-ghost px-4 py-2 text-sm">
          Skip
        </button>
      </div>
    </div>
  );
}
