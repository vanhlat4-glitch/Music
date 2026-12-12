'use client';

/**
 * Cảnh ③ — Đĩa nổi bật (spec §7).
 *
 * Nối tiếp cảnh ② (đĩa hero đã trượt tới đúng chỗ đĩa đang chọn): khi section cuộn vào, đĩa hero chìm xuống
 * (`rig.settle` 0 -> 1) và vòng 6 bìa nổi bật (FeaturedRing, trong Canvas dùng chung) trồi lên. Album đang chọn
 * ra giữa, đĩa trượt khỏi bìa và quay; đèn (chùm sáng, đèn điểm, lớp màu loang DOM) tween 0.6s sang màu accent.
 *
 * Section cao 200svh với khung `sticky` 100svh bên trong (không ghim bằng JS, không giữ cuộn): có đoạn đứng yên
 * để duyệt, ssau đó cuộn đi bình thường. Hai ScrollTrigger scrub chỉ tween `bridge.enter` / `bridge.leave` / `rig.settle`
 * (các giá trị trung tính, nên cuộn ngược nhảy xa không giẫm lên tween của cảnh ②); độ mờ của panel/lớp loang suy ra từ chúng.
 *
 * Điều khiển: nút ‹ ›, phím ←/→ (khi cảnh đang trong khung nhìn), vuốt/kéo ngang, bấm/chạm bìa bên cạnh (tia từ camera qua
 * `featuredBridge.pick`: canvas nằm dưới section DOM nên không nhận con trỏ trực tiếp). Đổi đĩa chạy hoạt cảnh ~0,9s
 * (vòng xoay, đĩa cũ tụt vào bìa/đĩa mới trượt ra, đèn đổi màu, tên/meta chuyển mờ + trồi nhẹ); bấm liên tiếp thì đổi đích
 * tại chỗ (không xếp hàng). Sau cử chỉ đầu tiên của người dùng, cảnh tự phát bản nghe thử của đĩa đang chọn khi trong khung nhìn
 * và khi đổi đĩa; ra khỏi cảnh thì giảm dần rồi dừng. Panel HTML luôn có đủ 6 album
 * (chỉ album hiện tại hiển thị) nên dùng được khi không có WebGL / giảm chuyển động; khi đó hiện băng chuyền bìa CSS.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { MathUtils } from 'three';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useUserActivation } from '@/hooks/useUserActivation';
import { useL } from '@/hooks/useLocale';
import { getCatalog } from '@/lib/catalog';
import { formatVnd } from '@/lib/format';
import type { Album } from '@/lib/types';
import { useCart } from '@/store/cart';
import { usePlayer } from '@/store/player';
import { useHome } from './HomeExperience';
import {
  armFeatured,
  FEATURED,
  featuredBridge,
  getFeaturedIndex,
  resetFeatured,
  setFeaturedIndex,
  subscribeFeatured,
  tintFor,
} from './featuredBridge';

const N = FEATURED.length;
const WASH_MAX = 0.5;
const wrap = (d: number) => ((((d + N / 2) % N) + N) % N) - N / 2;

const roundBtn =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-gold/70 bg-ink/50 font-serif text-2xl leading-none text-gold transition-colors hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold md:h-12 md:w-12';
const pillBtn =
  'inline-flex h-11 items-center justify-center gap-2 rounded-full border border-gold/70 px-5 font-serif text-sm tracking-[0.12em] text-gold transition-colors hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:border-cream/20 disabled:text-cream/45 disabled:hover:bg-transparent disabled:hover:text-cream/45';

function Actions({ album }: { album: Album }) {
  const l = useL();
  const track = album.tracks.find((t) => t.previewSrc);
  const isCurrent = usePlayer((s) => s.current?.albumSlug === album.slug);
  const status = usePlayer((s) => s.status);
  const play = usePlayer((s) => s.play);
  const pause = usePlayer((s) => s.pause);
  const addItem = useCart((s) => s.addItem);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const active = isCurrent && (status === 'playing' || status === 'loading');
  const failed = isCurrent && status === 'error';
  const soldOut = album.stock <= 0;

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
      <button
        type="button"
        disabled={!track}
        aria-pressed={active}
        onClick={() => (active ? pause() : track && void play(album.slug, track.no, track.previewSrc))}
        className={pillBtn}
      >
        {!track
          ? l('Chưa có bản nghe thử', 'No preview')
          : active
            ? <><span aria-hidden="true">⏸</span> {l('Tạm dừng', 'Pause')}</>
            : <><span aria-hidden="true">▶</span> {l('Nghe thử', 'Preview')}</>}
      </button>
      <button
        type="button"
        disabled={soldOut}
        onClick={() => {
          addItem(album.slug, 1);
          setAdded(true);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => setAdded(false), 1800);
        }}
        className={pillBtn}
      >
        {soldOut ? l('Hết hàng', 'Sold out') : l('Thêm vào giỏ', 'Add to cart')}
      </button>
      <Link
        href={`/dia/${album.slug}`}
        className="font-serif text-sm tracking-[0.12em] text-cream/80 underline decoration-gold/50 underline-offset-4 transition-colors hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
      >
        {l('Xem chi tiết', 'View details')}
      </Link>
      <span role="status" className="w-full text-center text-xs text-gold">
        {added ? l('Đã thêm vào giỏ.', 'Added to cart.') : ''}
        {failed ? l('Không phát được bản nghe thử. Kiểm tra mạng rồi thử lại.', 'Unable to play preview. Check your connection.') : ''}
      </span>
    </div>
  );
}

/** Băng chuyền bìa bằng CSS (không WebGL / giảm chuyển động). */
function FlatCarousel({ sel, onPick, reduced }: { sel: number; onPick: (i: number) => void; reduced: boolean }) {
  return (
    <div aria-hidden="true" className="relative mx-auto mt-[17vh] h-[min(34vh,19rem)] w-full max-w-6xl [--w:min(34vh,16rem)]">
      {FEATURED.map((a, i) => {
        const d = reduced ? 0 : wrap(i - sel); // giảm chuyển động: mọi bìa nằm tại chỗ, chỉ chuyển mờ (không nhảy vị trí)
        const abs = reduced ? (i === sel ? 0 : 3) : Math.abs(d);
        return (
          <div
            key={a.slug}
            onClick={() => onPick(i)}
            // Giảm chuyển động: chỉ chuyển mờ tại chỗ; còn lại bìa trượt 0,6s.
            className={`absolute left-1/2 top-0 aspect-square w-(--w) cursor-pointer ${
              reduced ? 'transition-opacity duration-[400ms] ease-out' : 'transition-[transform,opacity,filter] duration-[600ms] ease-out'
            }`}
            style={{
              transform: `translateX(calc(-50% + var(--w) * ${d * 0.78})) scale(${abs < 0.5 ? 1 : abs < 1.5 ? 0.72 : 0.5})`,
              opacity: abs > 1.6 ? 0 : abs < 0.5 ? 1 : 0.5,
              zIndex: 10 - Math.round(abs),
              boxShadow: abs < 0.5 ? `0 0 90px 6px ${tintFor(a).getStyle()}` : 'none',
              pointerEvents: abs > 1.6 ? 'none' : 'auto',
            }}
          >
            <Image src={a.coverSrc} alt="" fill sizes="256px" className="object-cover" />
          </div>
        );
      })}
    </div>
  );
}

export default function SceneFeatured() {
  const l = useL();
  const { registerScene } = useHome();
  const section = useRef<HTMLElement>(null);
  const stick = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const liveRef = useRef(false);
  const inView = useRef(false);
  const [visible, setVisible] = useState(false); // khung sticky hiện > 55% (dùng cho tự phát nhạc)
  const sel = useSyncExternalStore(subscribeFeatured, getFeaturedIndex, () => 0);
  const album = FEATURED[sel];
  const reduced = useReducedMotion();
  const activated = useUserActivation();
  const status = usePlayer((s) => s.status);
  const playing = usePlayer((s) => s.current);
  const blocked = usePlayer((s) => s.blocked); // tự phát bị trình duyệt chặn (NotAllowedError): mời bấm "Bật âm thanh"
  // Nút "Bật âm thanh" chỉ dành cho người đã thấy nó lúc chưa tương tác; giữ nó cho tới khi nhạc thực sự bắt đầu (status rời
  // 'idle'), để cử chỉ bấm (pointerdown kích hoạt toàn cục) không làm nút biến mất trước khi `click` hoàn tất.
  const [chipSeen, setChipSeen] = useState(false);
  if (!activated && !chipSeen) setChipSeen(true);
  const [chipDone, setChipDone] = useState(false); // nhạc đã từng bắt đầu: nút không bao giờ hiện lại (kể cả sau khi người dùng dừng)
  if (chipSeen && !chipDone && status !== 'idle') setChipDone(true);

  // Chuyển tên/meta: đĩa cũ mờ dần + trượt lên (bản "ma" chỉ có chữ), đĩa mới hiện dần + trồi lên (CSS, xem globals.css).
  const [prevSel, setPrevSel] = useState(sel);
  const [ghost, setGhost] = useState<number | null>(null);
  const [anim, setAnim] = useState(false);
  if (sel !== prevSel) {
    setPrevSel(sel);
    setGhost(prevSel);
    setAnim(true);
  }
  useEffect(() => {
    if (ghost == null) return;
    const t = setTimeout(() => setGhost(null), 450);
    return () => clearTimeout(t);
  }, [ghost, sel]);

  const go = useCallback((delta: number) => setFeaturedIndex(featuredBridge.index + delta), []);

  // Đèn + vòng bìa chạy theo album chọn (chỉ khi có cảnh 3D). Vị trí vòng tween theo đường ngắn nhất.
  // Đang chuyển mà bấm tiếp: đổi đích tại chỗ (kill tween cũ, không xếp hàng); ease-out để không khựng lại giữa đường.
  const posTween = useRef<gsap.core.Tween | null>(null);
  useEffect(() => {
    if (!live) return;
    const b = featuredBridge;
    const target = tintFor(FEATURED[sel]);
    const apply = () => {
      document.querySelector<HTMLElement>('[data-featured-wash]')?.style.setProperty('--feat-accent', `#${b.tint.getHexString()}`);
    };
    gsap.to(b.tint, { r: target.r, g: target.g, b: target.b, duration: 0.9, ease: 'power2.inOut', overwrite: true, onUpdate: apply });
    const interrupted = !!posTween.current?.isActive();
    posTween.current?.kill();
    posTween.current = gsap.to(b, {
      pos: b.pos + wrap(sel - b.pos),
      duration: interrupted ? 0.8 : 0.95,
      ease: interrupted ? 'power3.out' : 'power3.inOut',
    });
  }, [sel, live]);

  useEffect(() => {
    resetFeatured();
    return () => {
      posTween.current?.kill();
      posTween.current = null;
      gsap.killTweensOf(featuredBridge.tint);
      resetFeatured();
    };
  }, []);

  useEffect(() => {
    return registerScene('featured', ({ rig }) => {
      const sec = section.current;
      if (!sec) return;
      liveRef.current = true;
      setLive(true);
      const b = featuredBridge;
      // Lớp loang nằm trong HeroStage (component khác); tra theo data-attribute thay vì kéo ref qua HomeExperience.
      const wash = document.querySelector<HTMLElement>('[data-featured-wash]');
      const head = sec.querySelector<HTMLElement>('[data-featured-head]');
      const panel = sec.querySelector<HTMLElement>('[data-featured-panel]');
      wash?.style.setProperty('--feat-accent', `#${b.tint.getHexString()}`);
      const paint = () => {
        const vis = b.enter * (1 - b.leave);
        if (wash) wash.style.opacity = String(WASH_MAX * vis);
        const ui = MathUtils.clamp((b.enter - 0.55) / 0.4, 0, 1);
        const hidden = ui < 0.05; // chưa hiện: không cho Tab/bấm vào nút ẩn
        if (head) head.style.opacity = String(ui);
        if (panel && panel.inert !== hidden) panel.inert = hidden; // chỉ ghi khi đổi (tránh làm mới kiểu mỗi lần cuộn)
        if (panel) {
          panel.style.opacity = String(ui);
          panel.style.transform = `translateY(${(1 - ui) * 28}px)`;
        }
      };
      paint();

      ScrollTrigger.create({ trigger: sec, start: 'top bottom+=150%', onEnter: armFeatured });
      gsap
        .timeline({
          defaults: { ease: 'none' },
          onUpdate: paint,
          scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top top', scrub: 0.25, invalidateOnRefresh: true },
        })
        .to(rig, { settle: 1, ease: 'power1.inOut', duration: 1 }, 0)
        .to(b, { enter: 1, ease: 'power2.out', duration: 0.8 }, 0.2);

      gsap
        .timeline({
          defaults: { ease: 'none' },
          onUpdate: paint,
          scrollTrigger: { trigger: sec, start: 'bottom bottom', end: 'bottom top', scrub: 0.25, invalidateOnRefresh: true },
        })
        .to(b, { leave: 1, duration: 1 }, 0);

      return () => {
        liveRef.current = false;
        setLive(false);
        if (wash) {
          wash.style.opacity = '0';
          wash.style.removeProperty('--feat-accent');
        }
        for (const el of [head, panel]) el?.removeAttribute('style');
        if (panel) panel.inert = false;
        b.enter = 0;
        b.leave = 0;
      };
    });
  }, [registerScene]);

  // Làm mới vị trí ScrollTrigger sau khi bố cục đổi (live bật/tắt).
  useEffect(() => {
    ScrollTrigger.refresh();
  }, [live]);

  // Phím mũi tên: chỉ khi cảnh đang trong khung nhìn, và không cướp phím của ô nhập liệu.
  useEffect(() => {
    const el = stick.current;
    if (!el) return;
    // Lấy entry CUỐI: một lần giao có thể gộp nhiều entry (cuộn nhanh / máy tải nặng), entry đầu đã cũ.
    const io = new IntersectionObserver(
      (es) => {
        const v = es[es.length - 1].intersectionRatio > 0.55;
        inView.current = v;
        setVisible(v);
      },
      { threshold: [0, 0.55, 1] },
    );
    io.observe(el);
    const onKey = (e: KeyboardEvent) => {
      if (!inView.current || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest('[role=slider],[role=dialog],[role=tablist],[role=menu]'))) return;
      e.preventDefault();
      go(e.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      io.disconnect();
      window.removeEventListener('keydown', onKey);
      // Activity ẩn (điều hướng client) chạy cleanup: đặt lại để không phát nhạc với `visible` cũ khi hiện lại.
      inView.current = false;
      setVisible(false);
    };
  }, [go]);

  // Tự phát: sau cử chỉ đầu tiên, khi cảnh trong khung nhìn, phát bài nghe thử đầu tiên của đĩa đang chọn; đổi đĩa thì đổi bài
  // (player tự giảm dần/tăng dần). Gộp các lần đổi liên tiếp (debounce) để bấm ›››  không dồn lệnh. Người dùng đã tạm dừng
  // chính đĩa này thì không tự phát lại (cho tới khi đổi đĩa hoặc ra rồi vào lại cảnh).
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!activated || !visible) return;
    const t = setTimeout(() => {
      const tr = album.tracks.find((x) => x.previewSrc);
      const p = usePlayer.getState();
      if (!tr) {
        if (autoStarted.current) stopIfOurs();
        return;
      }
      const cur = p.current;
      // Không thay bài người dùng đang phát từ nơi khác (không thuộc đĩa nổi bật).
      if (cur && p.status !== 'idle' && !FEATURED.some((a) => a.slug === cur.albumSlug)) return;
      autoStarted.current = true;
      if (cur?.albumSlug === album.slug && p.status === 'paused') return; // người dùng đã tạm dừng: không giành quyền
      void p.play(album.slug, tr.no, tr.previewSrc);
    }, 220);
    return () => clearTimeout(t);
  }, [activated, visible, album]);
  useEffect(() => {
    // Ra khỏi cảnh: giảm dần rồi dừng (chỉ nếu chính cảnh này đã bắt đầu phát).
    if (!visible && autoStarted.current) {
      autoStarted.current = false;
      stopIfOurs();
    }
  }, [visible]);
  useEffect(
    () => () => {
      if (autoStarted.current) {
        autoStarted.current = false;
        stopIfOurs();
      }
    },
    [],
  );

  // Vuốt/kéo ngang; chạm/bấm không di chuyển trên bìa bên cạnh thì chọn đĩa đó.
  const down = useRef<{ x: number; y: number } | null>(null);
  const hoverRaf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(hoverRaf.current), []);
  const onPointerMove = (e: React.PointerEvent) => {
    if (!liveRef.current || e.pointerType === 'touch') return;
    const { clientX, clientY } = e;
    const overUi = !!(e.target as HTMLElement).closest('button,a');
    cancelAnimationFrame(hoverRaf.current);
    hoverRaf.current = requestAnimationFrame(() => {
      const hit = overUi ? null : featuredBridge.pick?.(clientX, clientY);
      if (section.current) section.current.style.cursor = hit != null && hit !== featuredBridge.index ? 'pointer' : '';
    });
  };
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button,a')) return;
    down.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = down.current;
    down.current = null;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
    else if (liveRef.current && Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      const hit = featuredBridge.pick?.(e.clientX, e.clientY);
      if (hit != null && hit !== featuredBridge.index) setFeaturedIndex(hit);
    }
  };

  return (
    <section
      ref={section}
      aria-label="Đĩa nổi bật"
      aria-roledescription="carousel"
      data-scene="featured"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerMove={onPointerMove}
      onPointerLeave={() => section.current && (section.current.style.cursor = '')}
      data-player-status={playing && FEATURED.some((a) => a.slug === playing.albumSlug) ? status : 'idle'}
      data-player-album={playing?.albumSlug ?? ''}
      data-player-track={playing?.trackNo ?? ''}
      onPointerCancel={() => (down.current = null)}
      className={`relative z-10 w-full touch-pan-y outline-hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-4 focus-visible:outline-gold motion-safe:h-[150svh] ${
        live ? '' : 'bg-ink'
      }`}
    >
      <div ref={stick} className="sticky top-0 flex h-[100svh] min-h-[640px] w-full flex-col overflow-hidden">
        {!live && (
          <>
            {FEATURED.map((a, i) => (
              <div
                key={a.slug}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 transition-opacity duration-[600ms]"
                style={{
                  opacity: i === sel ? 0.34 : 0,
                  background: `radial-gradient(ellipse 62% 58% at 50% 42%, ${tintFor(a).getStyle()} 0%, transparent 75%)`,
                }}
              />
            ))}
            <FlatCarousel sel={sel} onPick={setFeaturedIndex} reduced={reduced} />
          </>
        )}

        <div data-featured-head className="pointer-events-none absolute inset-x-0 top-[9vh] px-6 text-center max-md:top-[max(9vh,calc(var(--header-h)+0.5rem))]">
          <h2 className="title-gold-script inline-block select-none whitespace-nowrap text-[clamp(2.6rem,5.4vw,4.8rem)]">
            {l('Đĩa nổi bật', 'Featured Records')}
          </h2>
          <p className="mt-2 font-serif text-xs tracking-[0.3em] text-[#e9cf9d] md:text-sm">
            {l('SÁU TẤM ĐĨA ĐƯỢC CHỌN TUẦN NÀY', 'SIX HANDPICKED PRESSINGS THIS WEEK')}
          </p>
        </div>

        <div data-featured-panel className="absolute inset-x-0 bottom-0 px-4 pb-[5vh] pt-16 [background:linear-gradient(0deg,rgba(5,4,3,0.82)_0%,rgba(5,4,3,0.5)_55%,transparent_100%)]">
          <div className="mx-auto flex max-w-4xl items-center gap-3 md:gap-8">
            <button type="button" aria-label="Đĩa trước" onClick={() => go(-1)} className={roundBtn}>
              <span aria-hidden="true">‹</span>
            </button>
            <div className="relative min-w-0 flex-1 text-center">
              <p className="sr-only" role="status" aria-live="polite">
                {`Đang chọn đĩa ${sel + 1} trên ${N}: ${album.title}, ${album.artistName}`}
              </p>
              {ghost != null && (
                <div key={`ghost-${ghost}`} aria-hidden="true" className="feat-out pointer-events-none absolute inset-x-0 top-0">
                  <AlbumHead a={FEATURED[ghost]} as="div" />
                </div>
              )}
              {FEATURED.map((a, i) => (
                <article key={a.slug} hidden={i !== sel} aria-label={`${a.title} — ${a.artistName}`} className={anim && i === sel ? 'feat-in' : undefined}>
                  <div>
                    <AlbumHead a={a} as="h3" />
                    <div className="mt-3">
                      <Actions album={a} />
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <button type="button" aria-label="Đĩa tiếp theo" onClick={() => go(1)} className={roundBtn}>
              <span aria-hidden="true">›</span>
            </button>
          </div>
          <div className="mt-3 flex items-center justify-center gap-3 max-sm:flex-wrap">
          <div role="group" aria-label="Chọn đĩa nổi bật" className="flex justify-center">
            {FEATURED.map((a, i) => (
              <button
                key={a.slug}
                type="button"
                aria-label={`${a.title} — ${a.artistName}`}
                aria-current={i === sel ? 'true' : undefined}
                onClick={() => setFeaturedIndex(i)}
                className="group flex h-6 w-6 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-gold"
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full border border-gold/70 transition-all ${
                    i === sel ? 'scale-125 bg-gold' : 'bg-transparent group-hover:bg-gold/40'
                  }`}
                />
              </button>
            ))}
          </div>
          {((chipSeen && !chipDone && (!activated || (status === 'idle' && visible && !!album.tracks.find((x) => x.previewSrc)))) || (blocked && status === 'idle' && !!album.tracks.find((x) => x.previewSrc))) && (
            <button
              type="button"
              onClick={() => {
                // Bấm nút này cũng là cử chỉ kích hoạt: chuẩn bị âm thanh + phát ngay đĩa đang chọn trong cử chỉ.
                const p = usePlayer.getState();
                p.prime();
                const tr = album.tracks.find((x) => x.previewSrc);
                if (tr) {
                  autoStarted.current = true;
                  void p.play(album.slug, tr.no, tr.previewSrc);
                }
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-gold/60 bg-ink/60 px-3 font-serif text-xs tracking-[0.1em] text-gold transition-colors hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              <span aria-hidden="true">🔊</span> {l('Bật âm thanh', 'Enable audio')}
            </button>
          )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Dừng (giảm dần) chỉ khi bài đang phát thuộc một đĩa nổi bật (không đụng bài người dùng phát từ nơi khác). */
function stopIfOurs() {
  const p = usePlayer.getState();
  if (p.current && FEATURED.some((a) => a.slug === p.current!.albumSlug)) p.stop();
}

/** Tên + meta của một đĩa (dùng cho bài đang hiện và bản "ma" đang mờ dần). */
function AlbumHead({ a, as: Tag }: { a: Album; as: 'h3' | 'div' }) {
  return (
    <>
      <Tag className="font-serif text-[clamp(1.5rem,3vw,2.5rem)] leading-tight text-cream">{a.title}</Tag>
      <p className="mt-1 text-sm text-cream/75 md:text-base">
        {a.artistName}
        <span aria-hidden="true" className="mx-2 text-gold/70">·</span>
        <span className="sr-only">, thể loại </span>
        <GenreName slug={a.genre} />
        <span aria-hidden="true" className="mx-2 text-gold/70">·</span>
        <span className="font-serif text-lg text-gold">{formatVnd(a.priceVnd)}</span>
      </p>
    </>
  );
}

const GENRES = new Map(getCatalog().genres.map((g) => [g.slug, g.name]));
function GenreName({ slug }: { slug: string }) {
  return <span>{GENRES.get(slug as never) ?? slug}</span>;
}
