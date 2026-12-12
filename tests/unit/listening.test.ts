import { describe, it, expect } from 'vitest';
import { playableTracks, stepTrack } from '@/lib/listening';
import type { Track } from '@/lib/types';

const t = (no: number, previewSrc: string | null = 'https://audio-ssl.itunes.apple.com/x.m4a'): Track => ({
  no,
  side: 'A',
  title: `Bài ${no}`,
  durationMs: 1000,
  previewSrc,
});

describe('stepTrack', () => {
  const tracks = [t(1), t(2, null), t(3), t(4)];
  it('chỉ tính bài có bản nghe thử', () => {
    expect(playableTracks(tracks).map((x) => x.no)).toEqual([1, 3, 4]);
  });
  it('tiến / lùi và quay vòng, bỏ qua bài không có preview', () => {
    expect(stepTrack(tracks, 1, 1)?.no).toBe(3);
    expect(stepTrack(tracks, 4, 1)?.no).toBe(1);
    expect(stepTrack(tracks, 1, -1)?.no).toBe(4);
    expect(stepTrack(tracks, 3, -1)?.no).toBe(1);
  });
  it('chưa có bài hiện tại: tiến = bài đầu, lùi = bài cuối', () => {
    expect(stepTrack(tracks, null, 1)?.no).toBe(1);
    expect(stepTrack(tracks, null, -1)?.no).toBe(4);
  });
  it('không có bài nghe được thì null', () => {
    expect(stepTrack([t(1, null)], null, 1)).toBeNull();
  });
});
