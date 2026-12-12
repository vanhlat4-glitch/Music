import { getAlbum } from './catalog';

/** Nguồn nghe thử duy nhất của web: route cùng nguồn (xem src/app/api/preview). */
export function previewProxySrc(albumSlug: string, trackNo: number): string {
  return `/api/preview/${encodeURIComponent(albumSlug)}/${trackNo}`;
}

const UPSTREAM_HOST = 'audio-ssl.itunes.apple.com';

/**
 * Tra catalog để lấy URL Apple của đúng bài. Không bao giờ nhận URL từ client:
 * chỉ slug + số bài, và URL tra ra phải là https tới host nghe thử của Apple.
 */
export function resolvePreviewUpstream(albumSlug: string, trackParam: string): string | null {
  if (!/^[1-9]\d{0,2}$/.test(trackParam)) return null;
  const album = getAlbum(albumSlug);
  if (!album) return null;
  const src = album.tracks.find((t) => t.no === Number(trackParam))?.previewSrc;
  if (!src) return null;
  try {
    const u = new URL(src);
    return u.protocol === 'https:' && u.hostname === UPSTREAM_HOST ? u.href : null;
  } catch {
    return null;
  }
}

/** Phân tích `Range: bytes=a-b` (một khoảng) theo kích thước tệp. null = không hợp lệ / không thoả. */
export function parseByteRange(header: string, size: number): { start: number; end: number } | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === '' && m[2] === '') || size <= 0) return null;
  let start: number;
  let end: number;
  if (m[1] === '') {
    const n = Number(m[2]); // hậu tố: n byte cuối
    if (n === 0) return null;
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return null;
  return { start, end };
}

/**
 * fetch với thời hạn chỉ áp tới khi nhận được header: sau đó hẹn giờ bị hủy, thân (stream) chỉ bị ngắt khi
 * `parent` (request.signal của client) hủy. Quá hạn → fetch ném lỗi (AbortError).
 */
export async function fetchUntilHeaders(
  url: string,
  init: RequestInit,
  parent: AbortSignal,
  timeoutMs: number,
  doFetch: typeof fetch = fetch,
): Promise<Response> {
  const ctl = new AbortController();
  const onParent = () => ctl.abort(parent.reason);
  if (parent.aborted) ctl.abort(parent.reason);
  else parent.addEventListener('abort', onParent, { once: true });
  const timer = setTimeout(() => ctl.abort(new DOMException('timeout', 'TimeoutError')), timeoutMs);
  try {
    return await doFetch(url, { ...init, signal: ctl.signal });
  } catch (e) {
    parent.removeEventListener('abort', onParent);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
