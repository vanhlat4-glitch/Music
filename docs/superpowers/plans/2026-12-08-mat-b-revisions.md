# Mặt B — Revisions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Apply the user's post-demo revisions: audio behaviour, product-page listening overlay, home "Mặt B" flip scene, carousel animation/autoplay, outro reveal, smoothness.

**Architecture:** Same app (Next.js 16.5 App Router, cacheComponents; React 19; R3F/three; GSAP+Lenis; Zustand). Audio moves to a same-origin proxy route + Web Audio graph (gain for fades, analyser for beat bars) inside the existing player store.

**Spec:** docs/superpowers/specs/2026-12-08-mat-b-revisions.md (on top of docs/superpowers/specs/2026-12-07-mat-b-vinyl-shop-design.md)

## Global Constraints

- All UI text Vietnamese with correct diacritics; colours ink #050403, umber #1a0e05, amber #8a5a22, gold #ffcf86, cream #f3e6cf, velvet #5a1414; fonts --font-script Great Vibes, --font-serif Playfair Display, --font-sans Be Vietnam Pro.
- Max one `<Canvas>` per page, `dpr={[1,1.5]}`, textures ≤ 2048, frameloop stops offscreen/hidden; 60fps target on integrated GPU (measure on production build, not `next dev`).
- `prefers-reduced-motion`: no scrub/parallax, fades only. Keyboard alternatives, visible focus, WCAG AA, alt text.
- Noindex stays (meta, X-Robots-Tag in next.config + vercel.json, robots.txt).
- Default volume 0.33; fade-in/out 1.5s; loop current preview.
- E2E runner `npm run e2e` (prod build `.next-e2e`, port 3210, phases chromium → webgl); never use another NEXT_DIST_DIR; keep tsconfig.json untouched; no server left running.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Audio proxy must only serve catalog previews (no arbitrary URL fetch) and must support Range so seeking/looping works in all browsers.
2. Fades must never stack or leave the gain stuck at 0 (rapid play/pause/switch, closing the overlay mid-fade, route change mid-fade).
3. Web Audio `AudioContext` must be created/resumed only on a user gesture; autoplay must silently degrade to the "Bật âm thanh" chip.
4. Overlay: focus trap, Esc, focus return, body/Lenis scroll lock, no WebGL fallback, frameloop stopped when closed.
5. Home scene replacement must not break the stage-zone wiring (R7), pins, and existing hero/featured e2e.

---

### Task 1: Audio engine — proxy, fades, loop, analyser; small fixes

**Files:** Create `src/app/api/preview/[album]/[track]/route.ts`; Modify `src/store/player.ts` (+ consumers), `src/components/account/*` (remove disclaimer), `src/app/cua-hang/page.tsx` (script-tag warning); tests in `tests/unit/player.test.ts`, `tests/e2e/*`.

- [ ] Proxy route: look up album+track in catalog → fetch Apple `previewUrl` → stream back with Content-Type, Accept-Ranges, forwarded `Range` → 206, `Cache-Control: public, max-age=31536000, immutable`; 404 for unknown album/track or missing preview; Node runtime. Unit-test the lookup/validation function; e2e asserts a 206 for a Range request on one known track and 404 for an unknown one (network may be unavailable in CI — skip that e2e gracefully if the upstream fetch fails, but never skip the 404 test).
- [ ] Player: src = proxy URL; Web Audio graph `MediaElementSource → GainNode → AnalyserNode → destination`, AudioContext created/resumed on first play (user gesture). Default volume 0.33 (persist user changes optional). Fade-in 1.5s on play/resume; fade-out 1.5s before pause/stop/switch (then perform the action); on `timeupdate` when remaining ≤ 1.5s fade out, then seek 0 and fade in (loop). Cancel/replace any running fade (no stacking). Expose `getAnalyser()` (or a `usePlayerLevels()` hook returning normalized band levels via rAF only while playing). Keep API used by consumers working; update unit tests (fake timers + mocked AudioContext/gain ramps).
- [ ] Remove the sentence "Tài khoản giả lập cho đồ án: dữ liệu chỉ lưu trên trình duyệt này, không gửi đi đâu." from the auth page (and any e2e/assertion on it).
- [ ] Fix the dev console error "Encountered a script tag while rendering React component" from `cua-hang/page.tsx` while keeping the no-flash behaviour, the CSS 2.5s reveal and the timer failsafe (e.g. move the guard into a `next/script` `beforeInteractive` in the root layout scoped by `location.pathname === '/cua-hang'`, or another documented approach — read the Next docs). Keep shop.spec no-flash + failsafe tests green; add a test that the dev/prod console has no such error on client navigation to /cua-hang.
- [ ] Commit `feat: audio proxy, fades, loop, analyser; remove auth disclaimer; fix shop guard script`.

### Task 2: Product page — static gallery, static tracklist, prominent "Nghe thử", full-screen listening overlay

**Files:** Modify `src/app/dia/[slug]/page.tsx`, `src/components/product/{ListeningRoom,ListeningScene}.tsx` (refactor into overlay), `src/components/shop/{Tracklist,ProductInfo,PreviewButton}.tsx`; Create e.g. `src/components/product/ListeningOverlay.tsx`, `src/components/product/BeatBars.tsx`; tests `tests/e2e/listening.spec.ts`, `tests/e2e/product.spec.ts`.

- [ ] Left area: static gallery (cover poster + artist photo thumbnails), no Canvas on page load, no drag, no "Kéo đĩa lên mâm" cue.
- [ ] Page tracklist static (Mặt A / Mặt B, durations), no per-track play buttons.
- [ ] Prominent "Nghe thử" CTA (large gold, subtle breathing glow; reduced-motion → static glow); disabled with "Chưa có bản nghe thử" if album has no previews.
- [ ] Overlay per spec §2: dialog semantics, focus trap, Esc/✕, focus return, scroll lock + `data-lenis-prevent`, blurred static backdrop; 3D turntable + record (lazy-loaded, mounted only while open; frameloop never when closed); ~1.5s intro (record slides from sleeve onto platter, arm drops, then play with fade-in); left tracklist switches tracks (arm moves); BeatBars from analyser; controls play/pause, prev/next, mute, volume (default 0.33). Close → fade-out then stop, unmount Canvas. No-WebGL/reduced-motion → static cover instead of 3D, all controls work.
- [ ] E2E: CTA opens overlay, intro completes and status becomes playing (mock/allow audio as existing specs do), click track 2 switches, Esc closes and returns focus, no canvas on page before opening, no-WebGL path, axe on open overlay.
- [ ] Commit `feat: product listening overlay with beat bars`.

### Task 3: Home — "Lật sang Mặt B" scene replaces the turntable scene; script titles; outro reveal; smoothness

**Files:** Modify `src/components/home/{SceneCurtain,HeroScene,HomeExperience,SceneFeatured,SceneOutro}.tsx`, `src/components/three/*` as needed; tests `tests/e2e/home.spec.ts`, `tests/e2e/home-scenes.spec.ts`.

- [ ] Replace scene ② content: no turntable on home; floating record slowly rotates then flips 180° on scroll revealing a gold "MẶT B" label on its back (canvas label like heroLabel, Vietnamese font loaded before draw); copy reveals the shop-name story (e.g. "Mặt A ai cũng biết. Mặt B mới là của bạn."); then the record travels into the featured carousel. Keep stage-zone wiring (R7), reduced-motion fade fallback, no-WebGL static fallback.
- [ ] Titles of the new scene ② and "Đĩa nổi bật" in Great Vibes gold metallic like the hero "Mặt B" (reuse its CSS class/gradient). Only these two.
- [ ] Outro: scroll-triggered reveal (lines rise/fade in, gold sheen sweep on the headline, form fades up); reduced-motion → simple fade.
- [ ] Smoothness pass on all home transitions measured on the production build (`?fps=1`): remove the turntable cost, avoid layout-thrashing/animated filters, precompile materials before scene entry, keep light count stable; report fps observations (headless numbers are indicative only).
- [ ] Commit `feat: home Mặt B flip scene, script titles, outro reveal, perf`.

### Task 4: Featured carousel — smooth transitions, click-to-select, autoplay after first gesture

**Files:** Modify `src/components/home/{SceneFeatured,FeaturedRing}.tsx`, `featuredBridge.ts`; Create e.g. `src/hooks/useUserActivation.ts`; tests `tests/e2e/home.spec.ts`.

- [ ] Smooth animated transitions between albums (ring rotation eased ~0.8–1s, record slides out of the new sleeve, light colour tweens to the accent, title/meta crossfade); reduced-motion → crossfade only; CSS fallback carousel gets equivalent crossfade.
- [ ] Click/tap on a side cover selects that album (3D raycast on the ring meshes or accessible DOM hit targets aligned to covers; keyboard arrows + dots still work).
- [ ] Autoplay: after the first user activation (pointerdown/keydown anywhere, `navigator.userActivation.hasBeenActive` when available), play the featured album's first previewable track when the scene is in view and on each album change (fade per spec §1); fade-out/stop when leaving the scene. Before activation show a small "🔊 Bật âm thanh" chip that activates audio. "Nghe thử" button still toggles.
- [ ] E2E: click side cover changes the selected title; after a click, entering the scene sets player status to playing for the selected album; switching album switches track; before activation the chip is visible and no audio plays.
- [ ] Commit `feat: featured carousel transitions, click-select, autoplay`.
