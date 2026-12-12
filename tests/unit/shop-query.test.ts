import { describe, it, expect } from 'vitest';
import { parseShopState, serializeShopState, toAlbumFilter, EMPTY_STATE } from '@/lib/shop-query';

const valid = ['jazz', 'rock'] as const;
const sp = (q: string) => new URLSearchParams(q);

describe('shop-query', () => {
  it('parse đọc đủ tham số', () => {
    const s = parseShopState(sp('q=son&the-loai=jazz,rock&dinh-dang=LP12&gia=0-1000000&khu-vuc=vn&sap-xep=price-asc'), valid);
    expect(s).toEqual({ q: 'son', genres: ['jazz', 'rock'], formats: ['LP12'], price: '0-1000000', region: 'vn', sort: 'price-asc' });
  });
  it('bỏ qua giá trị không hợp lệ', () => {
    const s = parseShopState(sp('the-loai=xyz&dinh-dang=CD&gia=abc&khu-vuc=moon&sap-xep=bậy'), valid);
    expect(s).toEqual(EMPTY_STATE);
  });
  it('serialize/parse khứ hồi', () => {
    const s = { ...EMPTY_STATE, genres: ['jazz' as const], price: '1300001-', sort: 'name' as const };
    const str = serializeShopState(s);
    expect(str).toBe('the-loai=jazz&gia=1300001-&sap-xep=name');
    expect(parseShopState(sp(str), valid)).toEqual(s);
  });
  it('khoảng giá mở cận trên', () => {
    expect(toAlbumFilter({ ...EMPTY_STATE, price: '1300001-' })).toMatchObject({ priceMin: 1300001, priceMax: undefined });
  });
});
