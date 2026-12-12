import { fetchUntilHeaders, parseByteRange, resolvePreviewUpstream } from '@/lib/preview';

// Proxy cùng nguồn cho bản nghe thử Apple: để AnalyserNode đọc được dữ liệu thật và seek/lặp bằng Range.
// Chỉ phục vụ bài có trong catalog (không nhận URL tùy ý).
const CACHE = 'public, max-age=31536000, immutable';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ album: string; track: string }> },
) {
  const { album, track } = await params;
  const upstreamUrl = resolvePreviewUpstream(album, track);
  if (!upstreamUrl) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });

  const range = request.headers.get('range');
  const wantRange = range && /^bytes=\d*-\d*$/.test(range.trim()) ? range.trim() : null;

  let up: Response;
  try {
    // Thời hạn 20s chỉ áp tới khi có header; thân stream chỉ bị ngắt khi client hủy (request.signal).
    up = await fetchUntilHeaders(
      upstreamUrl,
      { headers: wantRange ? { Range: wantRange } : undefined, cache: 'no-store', redirect: 'error' },
      request.signal,
      20_000,
    );
  } catch {
    return new Response('Bad gateway', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }

  if (up.status === 416) {
    const h = new Headers({ 'Cache-Control': 'no-store' });
    const cr = up.headers.get('content-range');
    if (cr) h.set('Content-Range', cr);
    return new Response(null, { status: 416, headers: h });
  }
  if (!up.ok) {
    up.body?.cancel().catch(() => {});
    return new Response('Bad gateway', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }

  const type = up.headers.get('content-type') ?? 'audio/mp4';
  const base = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': CACHE };

  // Upstream hiểu Range: chuyển tiếp nguyên trạng (206 + Content-Range).
  if (up.status === 206) {
    const h = new Headers(base);
    for (const k of ['content-length', 'content-range']) {
      const v = up.headers.get(k);
      if (v) h.set(k, v);
    }
    return new Response(up.body, { status: 206, headers: h });
  }

  // Upstream trả toàn bộ (200). Bản nghe thử chỉ ~0,5–1 MB: nếu client xin Range thì tự cắt.
  if (wantRange) {
    const buf = new Uint8Array(await up.arrayBuffer());
    const r = parseByteRange(wantRange, buf.length);
    if (!r) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buf.length}`, 'Cache-Control': 'no-store' } });
    const part = buf.subarray(r.start, r.end + 1);
    return new Response(part, {
      status: 206,
      headers: { ...base, 'Content-Length': String(part.length), 'Content-Range': `bytes ${r.start}-${r.end}/${buf.length}` },
    });
  }
  const h = new Headers(base);
  const len = up.headers.get('content-length');
  if (len) h.set('Content-Length', len);
  return new Response(up.body, { status: 200, headers: h });
}
