import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import ListeningLauncher from '@/components/product/ListeningLauncher';
import type { Album } from '@/lib/types';

afterEach(cleanup);

const mk = (previewSrc: string | null) =>
  ({
    slug: 'x',
    title: 'X',
    artistName: 'Y',
    coverSrc: '/c.jpg',
    format: 'LP12',
    tracks: [{ no: 1, side: 'A', title: 'Một', durationMs: 1000, previewSrc }],
  }) as unknown as Album;

describe('ListeningLauncher', () => {
  it('album có bản nghe thử: nút "Nghe thử" bật, mở hộp thoại; chưa có Canvas/hộp thoại khi chưa bấm', () => {
    render(<ListeningLauncher album={mk('https://audio-ssl.itunes.apple.com/a.m4a')} />);
    const btn = screen.getByRole('button', { name: /Nghe thử/ });
    expect(btn).toBeEnabled();
    expect(btn).toHaveAttribute('aria-haspopup', 'dialog');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('canvas')).toBeNull();
  });
  it('album không có bản nghe thử: nút bị disable, ghi "Chưa có bản nghe thử"', () => {
    render(<ListeningLauncher album={mk(null)} />);
    expect(screen.getByRole('button', { name: 'Chưa có bản nghe thử' })).toBeDisabled();
  });
});
