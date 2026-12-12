import { create } from 'zustand';
import { previewProxySrc } from '@/lib/preview';

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';
export interface PlayerCurrent { albumSlug: string; trackNo: number }

/** Âm lượng mặc định (1/3). */
export const DEFAULT_VOLUME = 0.33;
/** Thời gian tăng/giảm dần (giây). */
export const FADE_SECONDS = 1.5;
const ADJUST_SECONDS = 0.08; // làm mượt khi người dùng kéo thanh âm lượng / tắt tiếng

interface PlayerState {
  current: PlayerCurrent | null;
  status: PlayerStatus;
  volume: number;
  muted: boolean;
  /** Tự phát bị trình duyệt chặn (NotAllowedError): status 'idle' (không phải 'error'); UI nên mời bấm "Bật âm thanh". */
  blocked: boolean;
  /**
   * Phát một bài. `src` chỉ để báo bài có bản nghe thử hay không (null/rỗng = không có → status 'error'):
   * nguồn thật luôn là proxy cùng nguồn `/api/preview/[album]/[track]` do player tự dựng.
   * Phải được gọi trong một thao tác của người dùng (AudioContext được tạo/resume ở đây).
   * Bài đang phát khác → giảm dần bài cũ 1,5s rồi mới đổi; cùng bài đang tạm dừng → tiếp tục + tăng dần.
   */
  play: (albumSlug: string, trackNo: number, src: string | null) => Promise<void>;
  /**
   * Chuẩn bị âm thanh trong một cử chỉ người dùng (tạo Audio + đồ thị Web Audio + resume) mà chưa phát,
   * để `play()` gọi sau đó (vd. cuối hoạt cảnh mở phòng nghe) không phụ thuộc vào cử chỉ nữa.
   */
  prime: () => void;
  /** Giảm dần 1,5s rồi mới tạm dừng (status chuyển 'paused' ngay). */
  pause: () => void;
  /** Giảm dần rồi dừng hẳn (status 'idle' ngay). `fadeSeconds: 0` = dừng ngay lập tức. */
  stop: (opts?: { fadeSeconds?: number }) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
}

type FadeKind = 'in' | 'out' | 'loop' | 'adjust';

// Một HTMLAudioElement + một đồ thị Web Audio toàn cục, tạo lười ở client (không bao giờ ở server / lúc import).
let audio: HTMLAudioElement | null = null;
let ctx: AudioContext | null = null;
let gainNode: GainNode | null = null;
let analyserNode: AnalyserNode | null = null;
let graphTried = false;
let playToken = 0;
let activeSrc: string | null = null;

export interface PlayerTime {
  currentTime: number;
  duration: number;
}
const timeListeners = new Set<(t: PlayerTime) => void>();
function emitTime() {
  const t: PlayerTime = {
    currentTime: audio && Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
    duration: audio && Number.isFinite(audio.duration) ? audio.duration : 0,
  };
  timeListeners.forEach((cb) => cb(t));
}
/** Đăng ký nhận thời gian hiện tại / tổng thời lượng đoạn nghe thử mà không gây render lại toàn bộ store. */
export function subscribePlayerTime(cb: (t: PlayerTime) => void): () => void {
  timeListeners.add(cb);
  cb({
    currentTime: audio && Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
    duration: audio && Number.isFinite(audio.duration) ? audio.duration : 0,
  });
  return () => {
    timeListeners.delete(cb);
  };
}

// Bộ làm mờ âm lượng: tại mọi thời điểm chỉ có MỘT fade (fadeId tăng mỗi lần huỷ/thay thế).
let fadeId = 0;
let fadeKind: FadeKind | null = null;
let fadeTimer: ReturnType<typeof setTimeout> | ReturnType<typeof setInterval> | null = null;
let fadeCancelHook: (() => void) | null = null;

/** Bộ phân tích để vẽ thanh nhịp (null khi chưa phát lần nào hoặc trình duyệt không có Web Audio). */
export function getAnalyser(): AnalyserNode | null {
  return analyserNode;
}

/** WebKit (iOS) có thể báo 'interrupted' (cuộc gọi, khóa màn hình…): resume mọi trạng thái trừ running/closed. */
function needsResume(c: AudioContext): boolean {
  const st = c.state as string;
  return st !== 'running' && st !== 'closed';
}

/** play() bị trình duyệt chặn (chưa có cử chỉ người dùng cho element này) khác với lỗi mạng/nguồn. */
export function isAutoplayBlocked(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'NotAllowedError';
}

function ensureGraph(el: HTMLAudioElement) {
  if (graphTried) {
    // AudioContext có thể bị trình duyệt đưa về suspended: resume trong thao tác người dùng.
    if (ctx && needsResume(ctx)) void ctx.resume().catch(() => {});
    return;
  }
  graphTried = true;
  let c: AudioContext | null = null;
  let captured = false; // createMediaElementSource đã chiếm element chưa
  try {
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return;
    c = new Ctor();
    // createMediaElementSource gọi CUỐI: nếu một bước trước đó ném lỗi thì element chưa bị "chiếm" (không bị câm).
    const g = c.createGain();
    const an = c.createAnalyser();
    const sink = c.createGain(); // gain 0: kéo analyser vào đồ thị âm thanh (chắc chắn được xử lý ở mọi engine) mà không ra loa
    an.fftSize = 1024;
    an.smoothingTimeConstant = 0.6;
    an.minDecibels = -85;
    an.maxDecibels = -25;
    g.gain.value = 0;
    sink.gain.value = 0;
    const source = c.createMediaElementSource(el);
    captured = true;
    try {
      // Analyser đứng TRƯỚC gain: thanh nhịp nhảy theo nhạc dù âm lượng/fade/tắt tiếng.
      source.connect(an);
      an.connect(sink);
      sink.connect(c.destination);
      source.connect(g);
      g.connect(c.destination);
    } catch {
      // Element đã bị chiếm nên không đóng context: nối thẳng ra loa để vẫn nghe được (không fade/analyser).
      try {
        source.connect(c.destination);
      } catch {
        /* hết cách */
      }
      return;
    }
    el.volume = 1; // âm lượng do GainNode điều khiển
    ctx = c;
    gainNode = g;
    analyserNode = an;
    if (needsResume(c)) void c.resume().catch(() => {});
  } catch {
    ctx = gainNode = analyserNode = null; // dự phòng: element.volume + fade bằng bộ đếm JS
    if (!captured) void c?.close().catch(() => {}); // chỉ đóng khi element chưa bị chiếm
  }
}

/** WAV im lặng ~0,1s (data URI) để mở khóa HTMLMediaElement trong cử chỉ người dùng (WebKit). */
let silentUri: string | null = null;
function silentWavUri(): string {
  if (silentUri) return silentUri;
  const n = 800;
  const h = new Uint8Array(44 + n);
  const dv = new DataView(h.buffer);
  const tag = (o: number, t: string) => [...t].forEach((ch, i) => (h[o + i] = ch.charCodeAt(0)));
  tag(0, 'RIFF'); dv.setUint32(4, 36 + n, true); tag(8, 'WAVE'); tag(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, 8000, true); dv.setUint32(28, 8000, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true);
  tag(36, 'data'); dv.setUint32(40, n, true);
  h.fill(128, 44);
  let bin = '';
  h.forEach((b) => (bin += String.fromCharCode(b)));
  silentUri = `data:audio/wav;base64,${btoa(bin)}`;
  return silentUri;
}

function clearFadeTimer() {
  if (fadeTimer != null) {
    clearTimeout(fadeTimer as ReturnType<typeof setTimeout>);
    clearInterval(fadeTimer as ReturnType<typeof setInterval>);
    fadeTimer = null;
  }
}

function cancelFade() {
  fadeId++;
  fadeKind = null;
  clearFadeTimer();
  const hook = fadeCancelHook;
  fadeCancelHook = null;
  hook?.();
}

function currentLevel(): number {
  if (gainNode) return gainNode.gain.value;
  return audio ? audio.volume : 0;
}

function setLevel(v: number) {
  const level = Math.min(1, Math.max(0, v));
  if (gainNode && ctx) {
    const p = gainNode.gain;
    const now = ctx.currentTime;
    p.cancelScheduledValues(now);
    p.setValueAtTime(level, now);
  } else if (audio) {
    audio.volume = level;
  }
}

/** Làm mờ âm lượng tới `target` trong `seconds`. Huỷ mọi fade đang chạy (không chồng). `done` chạy khi fade hoàn tất. */
function fadeTo(target: number, seconds: number, kind: FadeKind, done?: () => void) {
  cancelFade();
  const id = fadeId;
  const from = currentLevel();
  if (seconds <= 0 || Math.abs(from - target) < 0.0005) {
    setLevel(target);
    done?.();
    return;
  }
  fadeKind = kind;
  const finish = () => {
    if (id !== fadeId) return;
    fadeKind = null;
    fadeTimer = null;
    setLevel(target);
    done?.();
  };
  if (gainNode && ctx) {
    const p = gainNode.gain;
    const now = ctx.currentTime;
    p.cancelScheduledValues(now);
    p.setValueAtTime(from, now);
    p.linearRampToValueAtTime(target, now + seconds);
    fadeTimer = setTimeout(finish, seconds * 1000);
  } else {
    const stepMs = 50;
    const steps = Math.max(1, Math.round((seconds * 1000) / stepMs));
    let i = 0;
    fadeTimer = setInterval(() => {
      if (id !== fadeId) return;
      i++;
      if (i >= steps) {
        clearFadeTimer();
        finish();
        return;
      }
      setLevel(from + (target - from) * (i / steps));
    }, stepMs);
  }
}

/** Fade-out mà `await` được; resolve(true) khi xong, resolve(false) nếu bị fade/hành động khác thay thế. */
function fadeOutAsync(seconds: number): Promise<boolean> {
  return new Promise((resolve) => {
    fadeTo(0, seconds, 'out', () => resolve(true));
    if (fadeKind === 'out') fadeCancelHook = () => resolve(false);
  });
}

export const usePlayer = create<PlayerState>()((set, get) => {
  const targetLevel = () => (get().muted && gainNode ? 0 : get().volume);

  function fadeInNow() {
    fadeTo(targetLevel(), FADE_SECONDS, 'in');
  }

  /** Hết đoạn nghe thử: quay về đầu và tăng dần (lặp). */
  function restartLoop() {
    const el = audio;
    if (!el || !get().current) return;
    setLevel(0);
    cancelFade();
    try {
      el.currentTime = 0;
    } catch {
      /* chưa seek được */
    }
    if (el.paused) {
      const token = playToken;
      el.play().catch((e) => {
        if (token === playToken && !(e instanceof DOMException && e.name === 'AbortError')) set({ status: 'error' });
      });
    }
    set({ status: 'playing' });
    fadeInNow();
  }

  function getAudio(): HTMLAudioElement {
    if (audio) return audio;
    const el = new Audio();
    el.preload = 'none';
    el.volume = get().volume;
    el.muted = get().muted;
    el.addEventListener('playing', () => {
      if (get().current && get().status === 'loading') set({ status: 'playing' });
    });
    el.addEventListener('waiting', () => {
      if (get().current && get().status === 'playing') set({ status: 'loading' });
    });
    el.addEventListener('pause', () => {
      if (el.ended) return; // hết đoạn: trình duyệt bắn 'pause' rồi 'ended' — để 'ended' xử lý vòng lặp
      // Dừng do nguồn ngoài (phím media, rút tai nghe…); pause do player tự gọi đã đổi status trước đó.
      if (get().current && get().status === 'playing') {
        playToken++;
        cancelFade();
        set({ status: 'paused' });
      }
    });
    el.addEventListener('timeupdate', () => {
      emitTime();
      // Còn ≤ 1,5s: giảm dần theo thời gian còn lại, rồi quay về đầu và tăng dần.
      if (get().status !== 'playing' || fadeKind === 'loop' || fadeKind === 'out') return;
      const d = el.duration;
      if (!Number.isFinite(d) || d < 4) return;
      const remaining = d - el.currentTime;
      if (remaining <= FADE_SECONDS) {
        fadeTo(0, Math.max(0.1, remaining - 0.05), 'loop', restartLoop);
      }
    });
    el.addEventListener('loadedmetadata', emitTime);
    el.addEventListener('durationchange', emitTime);
    el.addEventListener('emptied', emitTime);
    el.addEventListener('ended', () => {
      emitTime();
      if (get().current && get().status === 'playing') restartLoop();
      else if (get().current && get().status !== 'paused') set({ current: null, status: 'idle' });
    });
    el.addEventListener('error', () => {
      // Bỏ qua lỗi của nguồn cũ / sau khi stop().
      if (get().current && activeSrc && el.src === activeSrc) set({ status: 'error' });
    });
    audio = el;
    return el;
  }

  /** Áp âm lượng/tắt tiếng hiện tại lên gain (không đụng fade-out/loop đang chạy). */
  function retarget() {
    if (!audio) return;
    if (fadeKind === 'out' || fadeKind === 'loop') return;
    const st = get().status;
    if (fadeKind === 'in') {
      fadeTo(targetLevel(), ADJUST_SECONDS * 2, 'in');
    } else if (st === 'playing' || st === 'loading') {
      fadeTo(targetLevel(), ADJUST_SECONDS, 'adjust');
    }
  }

  return {
    current: null,
    status: 'idle',
    volume: DEFAULT_VOLUME,
    muted: false,
    blocked: false,

    prime() {
      const el = getAudio();
      ensureGraph(el);
      // WebKit chỉ cho play() trong ~1s sau cử chỉ và AudioContext không mở khóa element: phát một đoạn im lặng ngay
      // trong cử chỉ để element được mở khóa; play() thật (sau hoạt cảnh) chỉ việc đổi nguồn. Gain = 0 nên không có tiếng.
      if (!el.paused || activeSrc || get().status !== 'idle') return;
      const uri = silentWavUri();
      el.src = uri;
      el.play()
        .then(() => {
          if (el.src === uri && !activeSrc) el.pause(); // đừng đụng tới bài thật nếu play() đã đổi nguồn
        })
        .catch(() => {});
    },

    async play(albumSlug, trackNo, src) {
      const el = getAudio();
      ensureGraph(el); // đồng bộ, trước mọi await: nằm trong cử chỉ người dùng
      const cur = get().current;
      const st = get().status;
      const same = !!cur && cur.albumSlug === albumSlug && cur.trackNo === trackNo;
      const url = src ? previewProxySrc(albumSlug, trackNo) : null;
      const absUrl = url ? new URL(url, location.href).href : null;

      // Cùng bài đang đang phát: không làm gì.
      if (same && (st === 'playing' || st === 'loading') && (!absUrl || activeSrc === absUrl)) return;

      // Cùng bài đang tạm dừng (kể cả đang fade-out để dừng): tiếp tục từ mức hiện tại, tăng dần.
      if (same && st === 'paused' && activeSrc && (!absUrl || activeSrc === absUrl)) {
        const token = ++playToken;
        if (el.paused) {
          cancelFade();
          setLevel(0);
        }
        set({ status: 'loading', blocked: false });
        try {
          await el.play();
          if (token !== playToken) return;
          set({ status: 'playing' });
          fadeInNow();
        } catch (e) {
          if (token !== playToken) return;
          if (isAutoplayBlocked(e)) set({ status: 'paused' });
          else if (!(e instanceof DOMException && e.name === 'AbortError')) set({ status: 'error' });
        }
        return;
      }

      const token = ++playToken;
      if (!url || !absUrl) {
        cancelFade();
        el.pause();
        activeSrc = null;
        set({ current: { albumSlug, trackNo }, status: 'error' });
        return;
      }

      // Đang có tiếng (bài khác) thì giảm dần 1,5s rồi mới đổi bài.
      const audible = !el.paused && (st === 'playing' || st === 'loading' || st === 'paused');
      set({ current: { albumSlug, trackNo }, status: 'loading', blocked: false });
      if (audible) {
        const done = await fadeOutAsync(FADE_SECONDS);
        if (!done || token !== playToken) return; // đã bị bài khác / stop() / pause() thay thế
      } else {
        cancelFade();
      }
      el.pause();
      setLevel(0);
      activeSrc = absUrl;
      el.src = url;
      try {
        await el.play();
        if (token !== playToken) return;
        if (get().status === 'loading') set({ status: 'playing' });
        fadeInNow();
      } catch (e) {
        if (token !== playToken) return;
        if (e instanceof DOMException && e.name === 'AbortError') return;
        if (isAutoplayBlocked(e)) {
          // Bị chặn tự phát (vd. WebKit, trang trước đã có tương tác nhưng chưa prime): không phải lỗi mạng.
          activeSrc = null;
          set({ current: null, status: 'idle', blocked: true });
          return;
        }
        set({ status: 'error' });
      }
    },

    pause() {
      if (!audio) return;
      const { status } = get();
      if (status !== 'playing' && status !== 'loading') return;
      const token = ++playToken; // huỷ mọi lần chuyển bài/tiếp tục đang chờ
      const el = audio;
      set({ status: 'paused' });
      if (el.paused) {
        cancelFade();
        el.pause(); // huỷ lệnh play() đang chờ (nếu có) để không tự phát sau khi đã tạm dừng
        return;
      }
      fadeTo(0, FADE_SECONDS, 'out', () => {
        if (token === playToken) el.pause();
      });
    },

    stop(opts) {
      const token = ++playToken;
      const fadeSeconds = typeof opts?.fadeSeconds === 'number' ? opts.fadeSeconds : FADE_SECONDS;
      set({ current: null, status: 'idle', blocked: false });
      activeSrc = null;
      const el = audio;
      if (!el) return;
      const finish = () => {
        if (token !== playToken) return;
        el.pause();
        el.removeAttribute('src');
        el.load();
        emitTime();
      };
      if (el.paused || fadeSeconds <= 0) {
        cancelFade();
        finish();
        return;
      }
      fadeTo(0, fadeSeconds, 'out', finish);
    },

    setVolume(v) {
      const volume = Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
      set({ volume });
      if (!audio) return;
      if (!gainNode) audio.volume = volume;
      retarget();
    },

    toggleMute() {
      const muted = !get().muted;
      set({ muted });
      if (!audio) return;
      if (!gainNode) audio.muted = muted;
      retarget();
    },
  };
});
