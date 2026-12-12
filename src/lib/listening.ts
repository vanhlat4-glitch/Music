import type { Track } from './types';

/** Các bài có bản nghe thử, giữ thứ tự trong album. */
export function playableTracks(tracks: Track[]): Track[] {
  return tracks.filter((t) => !!t.previewSrc);
}

/**
 * Bài kế tiếp (dir = 1) / trước (dir = -1) trong danh sách bài nghe được, quay vòng.
 * `currentNo` không có trong danh sách (hoặc null) thì dir = 1 trả bài đầu, dir = -1 trả bài cuối.
 */
export function stepTrack(tracks: Track[], currentNo: number | null, dir: 1 | -1): Track | null {
  const list = playableTracks(tracks);
  if (list.length === 0) return null;
  const i = list.findIndex((t) => t.no === currentNo);
  if (i < 0) return dir === 1 ? list[0] : list[list.length - 1];
  return list[(i + dir + list.length) % list.length];
}
