import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchUntilHeaders, parseByteRange, previewProxySrc, resolvePreviewUpstream } from '@/lib/preview';
import { computeBandLevels } from '@/lib/audio-levels';
import { getCatalog } from '@/lib/catalog';
import { GET } from '@/app/api/preview/[album]/[track]/route';

const album = getCatalog().albums[0];
const track = album.tracks.find((t) => t.previewSrc)!;
const ctx = (a: string, t: string) => ({ params: Promise.resolve({ album: a, track: t }) });
const req = (range?: string) => new Request('http://localhost/api/preview/x/1', { headers: range ? { Range: range } : {} });

afterEach(() => vi.unstubAllGlobals());

describe('resolvePreviewUpstream', () => {
  it('trả URL Apple của đúng bài trong catalog', () => {
    expect(resolvePreviewUpstream(album.slug, String(track.no))).toBe(track.previewSrc);
  });
  it('slug lạ, bài lạ, số bài sai định dạng → null', () => {
    expect(resolvePreviewUpstream('khong-co', '1')).toBeNull();
    expect(resolvePreviewUpstream(album.slug, '9999')).toBeNull();
    expect(resolvePreviewUpstream(album.slug, '0')).toBeNull();
    expect(resolvePreviewUpstream(album.slug, '1abc')).toBeNull();
    expect(resolvePreviewUpstream(album.slug, '-1')).toBeNull();
    expect(resolvePreviewUpstream(album.slug, 'https://evil.test/x.m4a')).toBeNull();
    expect(resolvePreviewUpstream('../../etc', '1')).toBeNull();
  });
  it('mọi bài có preview trong catalog đều tra ra URL https của Apple', () => {
    for (const a of getCatalog().albums)
      for (const t of a.tracks) {
        const u = resolvePreviewUpstream(a.slug, String(t.no));
        if (t.previewSrc) expect(u).toMatch(/^https:\/\/audio-ssl\.itunes\.apple\.com\//);
        else expect(u).toBeNull();
      }
  });
  it('previewProxySrc dựng đường dẫn cùng nguồn', () => {
    expect(previewProxySrc('a-b', 3)).toBe('/api/preview/a-b/3');
  });
});

describe('parseByteRange', () => {
  it('các dạng hợp lệ và không hợp lệ', () => {
    expect(parseByteRange('bytes=0-99', 1000)).toEqual({ start: 0, end: 99 });
    expect(parseByteRange('bytes=900-', 1000)).toEqual({ start: 900, end: 999 });
    expect(parseByteRange('bytes=-100', 1000)).toEqual({ start: 900, end: 999 });
    expect(parseByteRange('bytes=0-5000', 1000)).toEqual({ start: 0, end: 999 });
    expect(parseByteRange('bytes=1000-', 1000)).toBeNull();
    expect(parseByteRange('bytes=5-2', 1000)).toBeNull();
    expect(parseByteRange('bytes=-', 1000)).toBeNull();
    expect(parseByteRange('items=0-1', 1000)).toBeNull();
  });
});

describe('GET /api/preview/[album]/[track]', () => {
  it('404 cho album/bài không có trong catalog và không gọi upstream', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    expect((await GET(req(), ctx('khong-co', '1'))).status).toBe(404);
    expect((await GET(req(), ctx(album.slug, '9999'))).status).toBe(404);
    expect((await GET(req(), ctx(album.slug, 'x'))).status).toBe(404);
    expect(f).not.toHaveBeenCalled();
  });

  it('chuyển tiếp Range tới đúng URL của catalog và trả 206 + Content-Range + cache dài', async () => {
    const f = vi.fn(async () =>
      new Response(new Uint8Array(10), {
        status: 206,
        headers: { 'content-type': 'audio/mp4', 'content-range': 'bytes 0-9/100', 'content-length': '10' },
      }),
    );
    vi.stubGlobal('fetch', f);
    const res = await GET(req('bytes=0-9'), ctx(album.slug, String(track.no)));
    expect(res.status).toBe(206);
    expect(res.headers.get('content-range')).toBe('bytes 0-9/100');
    expect(res.headers.get('accept-ranges')).toBe('bytes');
    expect(res.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(res.headers.get('content-type')).toBe('audio/mp4');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(track.previewSrc);
    expect((init.headers as Record<string, string>).Range).toBe('bytes=0-9');
  });

  it('upstream không hỗ trợ Range (200) thì tự cắt thành 206', async () => {
    const body = new Uint8Array(100).map((_, i) => i);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status: 200, headers: { 'content-type': 'audio/mp4' } })));
    const res = await GET(req('bytes=10-19'), ctx(album.slug, String(track.no)));
    expect(res.status).toBe(206);
    expect(res.headers.get('content-range')).toBe('bytes 10-19/100');
    expect(res.headers.get('content-length')).toBe('10');
    expect(Array.from(new Uint8Array(await res.arrayBuffer()))).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  });

  it('không có Range → 200 toàn bộ; upstream lỗi / mạng đứt → 502 không cache', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array(5), { status: 200, headers: { 'content-type': 'audio/mp4' } })));
    const ok = await GET(req(), ctx(album.slug, String(track.no)));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('accept-ranges')).toBe('bytes');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('x', { status: 500 })));
    const bad = await GET(req(), ctx(album.slug, String(track.no)));
    expect(bad.status).toBe(502);
    expect(bad.headers.get('cache-control')).toBe('no-store');
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    expect((await GET(req(), ctx(album.slug, String(track.no)))).status).toBe(502);
  });
});

describe('computeBandLevels', () => {
  it('chuẩn hoá 0..1 theo dải và dùng lại bộ đệm', () => {
    const bytes = new Uint8Array(256).fill(255);
    const an = { frequencyBinCount: 256, getByteFrequencyData: (b: Uint8Array) => b.set(bytes) };
    const out = new Float32Array(24);
    computeBandLevels(an, new Uint8Array(256), out);
    for (const v of out) expect(v).toBeCloseTo(1, 5);
    bytes.fill(0);
    computeBandLevels(an, new Uint8Array(256), out);
    for (const v of out) expect(v).toBe(0);
  });
});

import { createBarShaper } from '@/lib/audio-levels';

describe('createBarShaper', () => {
  it('im lặng -> 0; tín hiệu đều -> các dải khác mức nhau theo mức tuyệt đối, không dính trần', () => {
    const sh = createBarShaper(8);
    const out = new Float32Array(8);
    for (let i = 0; i < 30; i++) sh.update(new Float32Array(8), 0.016, out);
    for (const v of out) expect(v).toBe(0);
    const lv = Float32Array.from([0.9, 0.7, 0.5, 0.4, 0.3, 0.2, 0.1, 0.05]);
    for (let i = 0; i < 120; i++) sh.update(lv, 0.016, out);
    expect(out[0]).toBeGreaterThan(out[3]);
    expect(out[3]).toBeGreaterThan(out[7]);
    expect(Math.max(...out) - Math.min(...out)).toBeGreaterThan(0.25);
  });
  it('lên nhanh, xuống chậm', () => {
    const sh = createBarShaper(1);
    const out = new Float32Array(1);
    sh.update(Float32Array.from([0.8]), 0.016, out);
    const up = out[0];
    expect(up).toBeGreaterThan(0.2);
    for (let i = 0; i < 3; i++) sh.update(new Float32Array(1), 0.016, out);
    expect(out[0]).toBeGreaterThan(up * 0.5);
  });
});

describe('fetchUntilHeaders', () => {
  it('quá hạn trước khi có header → abort; sau khi có header thì hẹn giờ không cắt thân, chỉ parent mới cắt', async () => {
    vi.useFakeTimers();
    try {
      // 1) không bao giờ có header
      const hang = ((_u: string, init: RequestInit) =>
        new Promise((_, rej) => init.signal!.addEventListener('abort', () => rej(new Error('aborted'))))) as unknown as typeof fetch;
      const p1 = fetchUntilHeaders('x', {}, new AbortController().signal, 1000, hang);
      const assertion = expect(p1).rejects.toThrow('aborted');
      await vi.advanceTimersByTimeAsync(1001);
      await assertion;
      // 2) có header ngay → signal của body không bị hẹn giờ hủy
      let sig!: AbortSignal;
      const ok = (async (_u: string, init: RequestInit) => { sig = init.signal!; return new Response('x'); }) as unknown as typeof fetch;
      const parent = new AbortController();
      await fetchUntilHeaders('x', {}, parent.signal, 1000, ok);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(sig.aborted).toBe(false);
      parent.abort();
      expect(sig.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
