import { describe, it, expect, beforeEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { renderToString } from 'react-dom/server';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { useLocale, localizeGenre } from '@/store/locale';
import Header from '@/components/layout/Header';
import LocaleSync from '@/components/layout/LocaleSync';

beforeEach(() => {
  cleanup();
  useLocale.setState({ locale: 'vi' });
  document.documentElement.lang = 'vi';
});

describe('chuyển đổi ngôn ngữ VI / EN', () => {
  it('SSR luôn mặc định tiếng Việt ngay cả khi store đang ở tiếng Anh', () => {
    useLocale.setState({ locale: 'en' });
    const html = renderToString(<Header />);
    expect(html).toContain('CỬA HÀNG');
    expect(html).toContain('GIỎ (0)');
  });

  it('bấm nút EN / VI chuyển nhãn điều hướng và cập nhật thuộc tính html lang', () => {
    render(
      <>
        <LocaleSync />
        <Header />
      </>,
    );

    expect(screen.getByRole('link', { name: 'CỬA HÀNG' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('vi');

    const enButtons = screen.getAllByRole('button', { name: 'Switch to English' });
    fireEvent.click(enButtons[0]);

    expect(useLocale.getState().locale).toBe('en');
    expect(screen.getByRole('link', { name: 'SHOP' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ARTISTS' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /CART \(0\)/ }).length).toBeGreaterThan(0);
    expect(document.documentElement.lang).toBe('en');

    const viButtons = screen.getAllByRole('button', { name: 'Chuyển sang Tiếng Việt' });
    fireEvent.click(viButtons[0]);

    expect(useLocale.getState().locale).toBe('vi');
    expect(screen.getByRole('link', { name: 'CỬA HÀNG' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('vi');
  });

  it('localizeGenre dịch đúng tên thể loại sang tiếng Anh', () => {
    expect(localizeGenre('viet-nam-xua', 'Việt Nam xưa', 'Mô tả', 'en').name).toBe('Classic Vietnamese');
    expect(localizeGenre('viet-nam-xua', 'Việt Nam xưa', 'Mô tả', 'vi').name).toBe('Việt Nam xưa');
  });
});
