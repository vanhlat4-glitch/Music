import { StrictMode } from 'react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import type { Album } from '@/lib/types';

let currentPath = '/dia/x';
vi.mock('next/navigation', () => ({ usePathname: () => currentPath }));
vi.mock('@/lib/fpsMeter', () => ({ maybeStartFpsMeter: () => () => {} }));
vi.mock('next/image', () => ({
  default: ({ alt }: { alt?: string }) => <span role={alt ? 'img' : undefined} aria-label={alt} />,
}));

import ListeningOverlay from '@/components/product/ListeningOverlay';
import { usePlayer } from '@/store/player';

const album = {
  slug: 'x',
  title: 'X',
  artistName: 'Y',
  coverSrc: '/c.jpg',
  format: 'LP12',
  rpm: 33,
  tracks: [
    { no: 1, side: 'A', title: 'Một', durationMs: 1000, previewSrc: 'https://audio-ssl.itunes.apple.com/a.m4a' },
    { no: 2, side: 'A', title: 'Hai', durationMs: 1000, previewSrc: 'https://audio-ssl.itunes.apple.com/b.m4a' },
  ],
} as unknown as Album;

const mount = (overrides?: Partial<Album>) =>
  render(<ListeningOverlay album={{ ...album, ...overrides }} closing={false} onClose={() => {}} onRouteClose={() => {}} />);

describe('ListeningOverlay · phòng nghe mới', () => {
  let play: ReturnType<typeof vi.fn<(a: string, b: number, c: string | null) => Promise<void>>>;
  beforeEach(() => {
    currentPath = '/dia/x';
    window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    play = vi.fn<(a: string, b: number, c: string | null) => Promise<void>>().mockResolvedValue(undefined);
    usePlayer.setState({ play, current: null, status: 'idle' });
  });
  afterEach(() => {
    cleanup();
  });

  it('mở phòng nghe là phát ngay bài đầu tiên và hiện đúng badge RPM', () => {
    const { getByTestId } = mount({ rpm: 45 });
    expect(play).toHaveBeenCalledTimes(1);
    expect(play.mock.calls[0][1]).toBe(1);
    expect(getByTestId('rpm-badge')).toHaveTextContent('45 RPM');
  });

  it('bấm chọn bài khác sẽ phát bài đó', () => {
    const { getByTestId } = mount();
    act(() => getByTestId('ov-track-2').click());
    expect(play).toHaveBeenCalledTimes(2);
    expect(play.mock.calls[1][1]).toBe(2);
  });

  it('đang đóng (closing=true) thì không bắt đầu phát bài mới', () => {
    render(<ListeningOverlay album={album} closing onClose={() => {}} onRouteClose={() => {}} />);
    expect(play).not.toHaveBeenCalled();
  });

  it('StrictMode: mở phòng nghe không tự gọi onRouteClose khi mount; chỉ gọi khi pathname đổi', () => {
    const onRouteClose = vi.fn();
    const { rerender } = render(
      <StrictMode>
        <ListeningOverlay album={album} closing={false} onClose={() => {}} onRouteClose={onRouteClose} />
      </StrictMode>,
    );
    expect(onRouteClose).not.toHaveBeenCalled();

    currentPath = '/cua-hang';
    rerender(
      <StrictMode>
        <ListeningOverlay album={album} closing={false} onClose={() => {}} onRouteClose={onRouteClose} />
      </StrictMode>,
    );
    expect(onRouteClose).toHaveBeenCalledTimes(1);
  });
});
