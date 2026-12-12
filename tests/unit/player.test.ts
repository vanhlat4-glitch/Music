import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

class FakeAudio {
  static instances: FakeAudio[] = [];
  static async = false;
  /** 'webkit': play() chỉ được khi đang trong cử chỉ (gesture) hoặc element đã được mở khóa. */
  static policy: 'webkit' | null = null;
  static gesture = false;
  unlocked = false;
  private _src = '';
  get src() { return this._src; }
  set src(v: string) { this._src = v ? new URL(v, location.href).href : ''; }
  volume = 1;
  muted = false;
  paused = true;
  ended = false;
  duration = 30;
  currentTime = 0;
  playMock = vi.fn<() => Promise<void>>();
  private listeners = new Map<string, Set<() => void>>();
  constructor() {
    FakeAudio.instances.push(this);
    this.playMock.mockImplementation(async () => {
      if (FakeAudio.policy === 'webkit' && !this.unlocked && !FakeAudio.gesture) {
        throw new DOMException('not allowed', 'NotAllowedError');
      }
      this.unlocked = true;
      this.paused = false;
      this.emit('playing');
    });
  }
  addEventListener(type: string, fn: () => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(fn);
  }
  removeEventListener(type: string, fn: () => void) {
    this.listeners.get(type)?.delete(fn);
  }
  emit(type: string) {
    const run = () => this.listeners.get(type)?.forEach((fn) => fn());
    if (FakeAudio.async) queueMicrotask(run);
    else run();
  }
  play() { return this.playMock(); }
  pause() {
    if (this.paused) return;
    this.paused = true;
    this.emit('pause');
  }
  removeAttribute(name: string) { if (name === 'src') this.src = ''; }
  load() {}
}

/** AudioParam giả: nội suy tuyến tính theo Date.now() (đã bị fake timers điều khiển). */
class FakeParam {
  base = 1;
  ramp: { from: number; to: number; t0: number; t1: number } | null = null;
  rampCalls = 0;
  constructor(private ctx: FakeAudioContext) {}
  get value() {
    if (!this.ramp) return this.base;
    const now = this.ctx.currentTime;
    const { from, to, t0, t1 } = this.ramp;
    if (now >= t1) return to;
    return from + ((to - from) * (now - t0)) / (t1 - t0);
  }
  set value(v: number) { this.base = v; this.ramp = null; }
  cancelScheduledValues() { this.base = this.value; this.ramp = null; }
  setValueAtTime(v: number) { this.base = v; this.ramp = null; }
  linearRampToValueAtTime(v: number, t: number) {
    this.rampCalls++;
    this.ramp = { from: this.base, to: v, t0: this.ctx.currentTime, t1: t };
  }
}
class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  static initialState: string = 'suspended';
  state: string = FakeAudioContext.initialState;
  private t0 = Date.now();
  destination = { kind: 'destination' };
  resume = vi.fn(async () => { this.state = 'running'; });
  close = vi.fn(async () => { this.state = 'closed' as never; });
  static failAnalyser = false;
  mediaSourceCalls = 0;
  gainNodes: { gain: FakeParam; connect: ReturnType<typeof vi.fn> }[] = [];
  analyser = { fftSize: 0, smoothingTimeConstant: 0, frequencyBinCount: 256, connect: vi.fn(), getByteFrequencyData: vi.fn() };
  source = { connect: vi.fn() };
  constructor() { FakeAudioContext.instances.push(this); }
  get currentTime() { return (Date.now() - this.t0) / 1000; }
  createMediaElementSource() { this.mediaSourceCalls++; return this.source; }
  createGain() {
    const g = { gain: new FakeParam(this), connect: vi.fn() };
    this.gainNodes.push(g);
    return g;
  }
  createAnalyser() {
    if (FakeAudioContext.failAnalyser) throw new Error('no analyser');
    return this.analyser;
  }
}

async function freshPlayer({ webAudio = true } = {}) {
  vi.resetModules();
  FakeAudio.instances = [];
  FakeAudio.async = false;
  FakeAudio.policy = null;
  FakeAudio.gesture = false;
  FakeAudioContext.instances = [];
  FakeAudioContext.failAnalyser = false;
  FakeAudioContext.initialState = 'suspended';
  vi.stubGlobal('Audio', FakeAudio);
  if (webAudio) vi.stubGlobal('AudioContext', FakeAudioContext);
  const mod = await import('@/store/player');
  return mod;
}
const gainOf = () => FakeAudioContext.instances[0].gainNodes[0].gain;
const el = () => FakeAudio.instances[0];
const adv = (ms: number) => vi.advanceTimersByTimeAsync(ms);

const src = (album: string, no: number) => (no === 999 ? null : `https://audio-ssl.itunes.apple.com/${album}-${no}.m4a`);
const A = 'link-hoang-thuy-linh';
const B = '21-adele';
const C = 'abbey-road';

beforeEach(() => {
  vi.unstubAllGlobals();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('usePlayer · cơ bản', () => {
  it('không tạo Audio/AudioContext khi import (an toàn cho server)', async () => {
    const { getAnalyser } = await freshPlayer();
    expect(FakeAudio.instances).toHaveLength(0);
    expect(FakeAudioContext.instances).toHaveLength(0);
    expect(getAnalyser()).toBeNull();
  });

  it('âm lượng mặc định 0.33, không muted', async () => {
    const { usePlayer, DEFAULT_VOLUME } = await freshPlayer();
    expect(DEFAULT_VOLUME).toBe(0.33);
    expect(usePlayer.getState().volume).toBe(0.33);
    expect(usePlayer.getState().muted).toBe(false);
  });

  it('nguồn phát là proxy cùng nguồn, không phải URL Apple', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 3, src(A, 3));
    expect(el().src).toBe(new URL(`/api/preview/${A}/3`, location.href).href);
    expect(el().src).not.toContain('apple.com');
  });

  it('bài không có preview thì status error', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 999, src(A, 999));
    expect(usePlayer.getState().status).toBe('error');
    expect(usePlayer.getState().current).toEqual({ albumSlug: A, trackNo: 999 });
  });

  it('lỗi phát (play reject) thì status error, không treo', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    el().playMock.mockRejectedValueOnce(new Error('network'));
    const p = usePlayer.getState().play(B, 1, src(B, 1));
    await adv(1600);
    await p;
    expect(usePlayer.getState().status).toBe('error');
  });

  it('sự kiện error của audio thì status error; lỗi trễ của nguồn cũ thì bỏ qua', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    el().emit('error');
    expect(usePlayer.getState().status).toBe('error');
    await usePlayer.getState().play(B, 1, src(B, 1));
    await adv(100);
    const good = el().src;
    el().src = 'https://old.example/a.m4a';
    el().emit('error');
    expect(usePlayer.getState().status).toBe('playing');
    el().src = good;
  });

  it('play(a) bị reject muộn sau khi play(b) thì không ảnh hưởng state', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    usePlayer.getState().stop({ fadeSeconds: 0 }); // không còn tiếng: bài kế tiếp vào thẳng el.play()
    let rejectA!: (e: Error) => void;
    el().playMock.mockImplementationOnce(() => new Promise<void>((_, rej) => { rejectA = rej; }));
    const pa = usePlayer.getState().play(A, 2, src(A, 2));
    const pb = usePlayer.getState().play(B, 1, src(B, 1));
    await pb;
    rejectA(new Error('late'));
    await pa;
    expect(usePlayer.getState().status).toBe('playing');
    expect(usePlayer.getState().current).toEqual({ albumSlug: B, trackNo: 1 });
  });

  it('setVolume kẹp trong 0..1', async () => {
    const { usePlayer } = await freshPlayer();
    usePlayer.getState().setVolume(5);
    expect(usePlayer.getState().volume).toBe(1);
    usePlayer.getState().setVolume(-1);
    expect(usePlayer.getState().volume).toBe(0);
    usePlayer.getState().setVolume(Number.NaN);
    expect(usePlayer.getState().volume).toBe(0);
  });
});

describe('usePlayer · Web Audio', () => {
  it('dựng đồ thị: source → analyser → gain0 → destination và source → gain → destination, resume context', async () => {
    const { usePlayer, getAnalyser } = await freshPlayer();
    expect(FakeAudioContext.instances).toHaveLength(0);
    await usePlayer.getState().play(A, 1, src(A, 1));
    const c = FakeAudioContext.instances[0];
    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(c.resume).toHaveBeenCalled();
    expect(c.source.connect).toHaveBeenCalledWith(c.analyser); // analyser trước gain: thấy nhạc kể cả khi fade/tắt tiếng
    expect(c.source.connect).toHaveBeenCalledWith(c.gainNodes[0]);
    expect(c.gainNodes[0].connect).toHaveBeenCalledWith(c.destination);
    expect(c.gainNodes[0].connect).not.toHaveBeenCalledWith(c.analyser);
    expect(c.analyser.connect).toHaveBeenCalledWith(c.gainNodes[1]); // gain 0 -> destination: analyser luôn được xử lý
    expect(c.gainNodes[1].connect).toHaveBeenCalledWith(c.destination);
    expect(c.gainNodes[1].gain.value).toBe(0);
    expect(getAnalyser()).toBe(c.analyser);
    // play lần nữa không tạo thêm context / nguồn
    await usePlayer.getState().play(B, 1, src(B, 1));
    await adv(1600);
    expect(FakeAudioContext.instances).toHaveLength(1);
  });

  it('prime() dựng đồ thị + resume trong cử chỉ mà chưa phát; play sau đó không dựng lại', async () => {
    const { usePlayer } = await freshPlayer();
    usePlayer.getState().prime();
    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(FakeAudioContext.instances[0].resume).toHaveBeenCalled();
    expect(el().src).toContain('data:audio/wav'); // chỉ phát đoạn im lặng để mở khóa, không phải bài thật
    expect(usePlayer.getState().status).toBe('idle');
    await usePlayer.getState().play(A, 1, src(A, 1));
    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(usePlayer.getState().status).toBe('playing');
  });

  it('analyser thấy nhạc kể cả khi tắt tiếng (gain = 0)', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    usePlayer.getState().toggleMute();
    await adv(300);
    const c = FakeAudioContext.instances[0];
    expect(gainOf().value).toBe(0);
    // analyser không đứng sau gain nên không bị tắt theo
    expect(c.gainNodes[0].connect).not.toHaveBeenCalledWith(c.analyser);
  });

  it('prime() mở khóa element trong cử chỉ (WebKit): play() thật sau đó không bị NotAllowedError', async () => {
    const { usePlayer } = await freshPlayer();
    FakeAudio.policy = 'webkit';
    FakeAudio.gesture = true;
    usePlayer.getState().prime();
    await adv(0);
    expect(el().src).toContain('data:audio/wav');
    expect(el().paused).toBe(true); // đoạn im lặng đã dừng
    expect(usePlayer.getState().status).toBe('idle');
    FakeAudio.gesture = false; // hết cử chỉ (hoạt cảnh mở chạy xong sau ~2s)
    await usePlayer.getState().play(A, 1, src(A, 1));
    expect(usePlayer.getState().status).toBe('playing');
    expect(el().src).toContain('/api/preview/');
  });

  it('đối chứng: không prime thì play() ngoài cử chỉ bị chặn -> idle + blocked', async () => {
    const { usePlayer } = await freshPlayer();
    FakeAudio.policy = 'webkit';
    await usePlayer.getState().play(A, 1, src(A, 1));
    expect(usePlayer.getState().status).toBe('idle'); // bị chặn tự phát: idle + blocked, không còn là error
    expect(usePlayer.getState().blocked).toBe(true);
  });

  it('prime() chưa kịp dừng mà play() thật đã đổi nguồn: không pause nhầm bài thật', async () => {
    const { usePlayer } = await freshPlayer();
    usePlayer.getState().prime();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(100);
    expect(usePlayer.getState().status).toBe('playing');
    expect(el().paused).toBe(false);
  });

  it('prime() khi đang phát là no-op (không đổi nguồn)', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    const before = el().src;
    usePlayer.getState().prime();
    expect(el().src).toBe(before);
  });

  it('prime() im lặng: gain vẫn 0 (không có tiếng thoảng), analyser có sẵn', async () => {
    const { usePlayer, getAnalyser } = await freshPlayer();
    usePlayer.getState().prime();
    await adv(50);
    expect(gainOf().value).toBe(0);
    expect(getAnalyser()).not.toBeNull();
  });

  it('lỗi nối sau khi chiếm element: không đóng context, nối thẳng ra loa', async () => {
    const { usePlayer, getAnalyser } = await freshPlayer();
    const orig = FakeAudioContext.prototype.createGain;
    FakeAudioContext.prototype.createGain = function (this: FakeAudioContext) {
      const g = orig.call(this);
      g.connect = vi.fn(() => { throw new Error('connect'); });
      return g;
    };
    try {
      await usePlayer.getState().play(A, 1, src(A, 1));
    } finally {
      FakeAudioContext.prototype.createGain = orig;
    }
    const c = FakeAudioContext.instances[0];
    expect(c.close).not.toHaveBeenCalled();
    expect(c.mediaSourceCalls).toBe(1);
    expect(getAnalyser()).toBeNull();
    expect(usePlayer.getState().status).toBe('playing');
  });

  it('lỗi dựng đồ thị: không "chiếm" element (createMediaElementSource không được gọi), đóng context, vẫn phát', async () => {
    const { usePlayer, getAnalyser } = await freshPlayer();
    FakeAudioContext.failAnalyser = true;
    await usePlayer.getState().play(A, 1, src(A, 1));
    const c = FakeAudioContext.instances[0];
    expect(c.mediaSourceCalls).toBe(0);
    expect(c.close).toHaveBeenCalled();
    expect(getAnalyser()).toBeNull();
    expect(usePlayer.getState().status).toBe('playing');
  });

  it('tăng dần 1.5s từ 0 lên 0.33', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    expect(gainOf().value).toBeLessThan(0.02);
    await adv(750);
    expect(gainOf().value).toBeGreaterThan(0.1);
    expect(gainOf().value).toBeLessThan(0.23);
    await adv(800);
    expect(gainOf().value).toBeCloseTo(0.33, 2);
  });

  it('pause: status paused ngay, giảm dần 1.5s rồi mới pause element', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    usePlayer.getState().pause();
    expect(usePlayer.getState().status).toBe('paused');
    expect(el().paused).toBe(false);
    await adv(700);
    expect(el().paused).toBe(false);
    expect(gainOf().value).toBeLessThan(0.25);
    await adv(900);
    expect(el().paused).toBe(true);
    expect(gainOf().value).toBeCloseTo(0, 2);
  });

  it('tiếp tục sau pause: tăng dần lại tới 0.33', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    usePlayer.getState().pause();
    await adv(1600);
    await usePlayer.getState().play(A, 1, src(A, 1));
    expect(usePlayer.getState().status).toBe('playing');
    expect(gainOf().value).toBeLessThan(0.05);
    await adv(1600);
    expect(gainOf().value).toBeCloseTo(0.33, 2);
    expect(el().paused).toBe(false);
  });

  it('bật/tắt liên tục (pause/play/pause/play) không chồng fade, gain không kẹt ở 0', async () => {
    const { usePlayer } = await freshPlayer();
    const st = usePlayer.getState();
    await st.play(A, 1, src(A, 1));
    await adv(1600);
    for (let i = 0; i < 5; i++) {
      usePlayer.getState().pause();
      await adv(200);
      await usePlayer.getState().play(A, 1, src(A, 1));
      await adv(150);
      expect(vi.getTimerCount()).toBeLessThanOrEqual(1); // đúng một fade đang chạy
    }
    await adv(2000);
    expect(usePlayer.getState().status).toBe('playing');
    expect(el().paused).toBe(false);
    expect(gainOf().value).toBeCloseTo(0.33, 2);
    // pause rồi play ngay trước khi fade-out xong: pause cũ không được "bắn" muộn
    usePlayer.getState().pause();
    await adv(1400);
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(3500);
    expect(el().paused).toBe(false);
    expect(gainOf().value).toBeCloseTo(0.33, 2);
  });

  it('đổi bài: bài cũ giảm dần 1.5s rồi mới đổi nguồn, bài mới tăng dần', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    const first = el().src;
    const p = usePlayer.getState().play(B, 2, src(B, 2));
    expect(usePlayer.getState().current).toEqual({ albumSlug: B, trackNo: 2 });
    expect(usePlayer.getState().status).toBe('loading');
    await adv(1000);
    expect(el().src).toBe(first); // vẫn bài cũ đang nhỏ dần
    expect(gainOf().value).toBeLessThan(0.15);
    await adv(600);
    await p;
    expect(el().src).toContain(`/api/preview/${B}/2`);
    expect(usePlayer.getState().status).toBe('playing');
    await adv(1600);
    expect(gainOf().value).toBeCloseTo(0.33, 2);
  });

  it('đổi bài liên tiếp A→B→C chỉ phát C, gain về 0.33', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    const pb = usePlayer.getState().play(B, 1, src(B, 1));
    await adv(300);
    const pc = usePlayer.getState().play(C, 1, src(C, 1));
    await adv(3500);
    await Promise.all([pb, pc]);
    expect(el().src).toContain(`/api/preview/${C}/1`);
    expect(usePlayer.getState().current).toEqual({ albumSlug: C, trackNo: 1 });
    expect(usePlayer.getState().status).toBe('playing');
    expect(gainOf().value).toBeCloseTo(0.33, 2);
  });

  it('pause giữa lúc đang chuyển bài rồi tiếp tục thì phát đúng bài mới (không phát lại bài cũ)', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    void usePlayer.getState().play(B, 1, src(B, 1));
    await adv(400);
    usePlayer.getState().pause();
    await adv(1700);
    expect(el().paused).toBe(true);
    await usePlayer.getState().play(B, 1, src(B, 1));
    expect(el().src).toContain(`/api/preview/${B}/1`);
    await adv(1600);
    expect(gainOf().value).toBeCloseTo(0.33, 2);
  });

  it('stop: idle ngay, giảm dần rồi dừng hẳn; stop({fadeSeconds:0}) dừng ngay', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    usePlayer.getState().stop();
    expect(usePlayer.getState().status).toBe('idle');
    expect(usePlayer.getState().current).toBeNull();
    expect(el().paused).toBe(false);
    await adv(1600);
    expect(el().paused).toBe(true);
    expect(el().src).toBe('');

    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    usePlayer.getState().stop({ fadeSeconds: 0 });
    expect(el().paused).toBe(true);
    expect(el().src).toBe('');
  });

  it('stop nhanh (đổi route) giảm dần ~0.25s rồi dừng', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    usePlayer.getState().stop({ fadeSeconds: 0.25 });
    await adv(300);
    expect(el().paused).toBe(true);
  });

  it('phát lại ngay giữa lúc stop đang fade: không bị pause muộn, gain hồi về 0.33', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    usePlayer.getState().stop();
    await adv(500);
    await usePlayer.getState().play(B, 1, src(B, 1));
    await adv(3500);
    expect(el().paused).toBe(false);
    expect(el().src).toContain(`/api/preview/${B}/1`);
    expect(gainOf().value).toBeCloseTo(0.33, 2);
  });

  it('lặp: còn ≤1.5s thì giảm dần, quay về 0 rồi tăng dần lại', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    el().currentTime = 28.6; // còn 1.4s
    el().emit('timeupdate');
    await adv(700);
    expect(gainOf().value).toBeLessThan(0.25);
    expect(usePlayer.getState().status).toBe('playing');
    el().currentTime = 29.9;
    await adv(750);
    expect(el().currentTime).toBe(0);
    expect(usePlayer.getState().status).toBe('playing');
    await adv(1700);
    expect(gainOf().value).toBeCloseTo(0.33, 2);
    expect(el().paused).toBe(false);
  });

  it('timeupdate lặp lại nhiều lần không chồng fade lặp', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    el().currentTime = 28.8;
    for (let i = 0; i < 4; i++) {
      el().emit('timeupdate');
      await adv(100);
      expect(vi.getTimerCount()).toBeLessThanOrEqual(1);
    }
  });

  it('ended (trình duyệt tự dừng ở cuối) thì quay về đầu và phát tiếp, không về idle', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    el().currentTime = 30;
    el().ended = true;
    el().pause(); // 'pause' bắn trước 'ended'
    expect(usePlayer.getState().status).toBe('playing');
    el().emit('ended');
    el().ended = false;
    expect(el().currentTime).toBe(0);
    expect(el().paused).toBe(false);
    expect(usePlayer.getState().status).toBe('playing');
    await adv(1700);
    expect(gainOf().value).toBeCloseTo(0.33, 2);
  });

  it('âm lượng / tắt tiếng áp lên gain; unmute trả lại mức cũ', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1600);
    usePlayer.getState().setVolume(0.6);
    await adv(300);
    expect(gainOf().value).toBeCloseTo(0.6, 2);
    usePlayer.getState().toggleMute();
    await adv(300);
    expect(gainOf().value).toBeCloseTo(0, 2);
    expect(el().muted).toBe(false); // mute qua gain để analyser vẫn thấy dữ liệu
    usePlayer.getState().toggleMute();
    await adv(300);
    expect(gainOf().value).toBeCloseTo(0.6, 2);
  });

  it('đổi âm lượng giữa lúc fade-in: kết thúc đúng mức mới', async () => {
    const { usePlayer } = await freshPlayer();
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(500);
    usePlayer.getState().setVolume(0.8);
    await adv(500);
    expect(gainOf().value).toBeCloseTo(0.8, 2);
  });
});

describe('usePlayer · không có Web Audio (dự phòng element.volume)', () => {
  it('fade bằng element.volume và kết thúc ở 0.33', async () => {
    const { usePlayer, getAnalyser } = await freshPlayer({ webAudio: false });
    await usePlayer.getState().play(A, 1, src(A, 1));
    expect(getAnalyser()).toBeNull();
    expect(el().volume).toBeLessThan(0.05);
    await adv(750);
    expect(el().volume).toBeGreaterThan(0.1);
    expect(el().volume).toBeLessThan(0.23);
    await adv(900);
    expect(el().volume).toBeCloseTo(0.33, 2);
  });

  it('pause giảm dần rồi dừng; toggleMute dùng element.muted', async () => {
    const { usePlayer } = await freshPlayer({ webAudio: false });
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1700);
    usePlayer.getState().toggleMute();
    expect(el().muted).toBe(true);
    usePlayer.getState().toggleMute();
    usePlayer.getState().pause();
    expect(el().paused).toBe(false);
    await adv(1700);
    expect(el().paused).toBe(true);
  });

  it('bật/tắt liên tục vẫn kết thúc ở 0.33', async () => {
    const { usePlayer } = await freshPlayer({ webAudio: false });
    await usePlayer.getState().play(A, 1, src(A, 1));
    await adv(1700);
    for (let i = 0; i < 4; i++) {
      usePlayer.getState().pause();
      await adv(300);
      await usePlayer.getState().play(A, 1, src(A, 1));
      await adv(200);
    }
    await adv(2000);
    expect(el().paused).toBe(false);
    expect(el().volume).toBeCloseTo(0.33, 2);
  });
});

describe('usePlayer · iOS interrupted + autoplay bị chặn', () => {
  it("AudioContext 'interrupted' (WebKit) cũng được resume, cả lần đầu lẫn lần sau", async () => {
    const { usePlayer } = await freshPlayer();
    FakeAudioContext.initialState = 'interrupted';
    usePlayer.getState().prime();
    const c = FakeAudioContext.instances[0];
    expect(c.resume).toHaveBeenCalledTimes(1);
    c.state = 'interrupted';
    usePlayer.getState().prime();
    expect(c.resume).toHaveBeenCalledTimes(2);
    c.state = 'running';
    usePlayer.getState().prime();
    expect(c.resume).toHaveBeenCalledTimes(2);
  });

  it('NotAllowedError khi tự phát → idle + blocked (không phải error); phát lại thành công thì xoá blocked', async () => {
    const { usePlayer } = await freshPlayer();
    FakeAudio.policy = 'webkit'; // chưa prime, ngoài cử chỉ
    await usePlayer.getState().play(A, 1, src(A, 1));
    expect(usePlayer.getState().status).toBe('idle');
    expect(usePlayer.getState().current).toBeNull();
    expect(usePlayer.getState().blocked).toBe(true);
    FakeAudio.gesture = true;
    await usePlayer.getState().play(A, 1, src(A, 1));
    expect(usePlayer.getState().status).toBe('playing');
    expect(usePlayer.getState().blocked).toBe(false);
  });

  it('lỗi khác NotAllowedError vẫn là error, không blocked', async () => {
    const { usePlayer } = await freshPlayer();
    usePlayer.getState().prime();
    el().playMock.mockRejectedValueOnce(new Error('network'));
    await usePlayer.getState().play(A, 1, src(A, 1));
    expect(usePlayer.getState().status).toBe('error');
    expect(usePlayer.getState().blocked).toBe(false);
  });
});
