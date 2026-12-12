import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import Tracklist from '@/components/shop/Tracklist';
import type { Album } from '@/lib/types';

afterEach(cleanup);

const album = {
  slug: 'x',
  tracks: [
    { no: 1, side: 'A', title: 'Một', durationMs: 61000, previewSrc: 'https://audio-ssl.itunes.apple.com/a.m4a' },
    { no: 2, side: 'B', title: 'Hai', durationMs: 185000, previewSrc: null },
  ],
} as unknown as Album;

describe('Tracklist (tĩnh)', () => {
  it('chia Mặt A / Mặt B, có thời lượng', () => {
    render(<Tracklist album={album} />);
    expect(screen.getByRole('heading', { name: 'Mặt A' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Mặt B' })).toBeInTheDocument();
    expect(screen.getByText('1:01')).toBeInTheDocument();
    expect(screen.getByText('3:05')).toBeInTheDocument();
  });
  it('không có nút nào (không còn nút phát từng bài, không điều khiển âm lượng)', () => {
    render(<Tracklist album={album} />);
    expect(within(screen.getByTestId('tracklist')).queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByRole('slider')).toBeNull();
  });
});
