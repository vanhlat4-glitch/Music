import { describe, it, expect, beforeEach } from 'vitest';
import { useSeller, resolveApprovedSellerAlbum } from '@/store/seller';
import { useCart } from '@/store/cart';

beforeEach(() => {
  useSeller.setState({
    profile: { shopName: 'Tủ Đĩa Test', phone: '0912345678', city: 'Hà Nội', bio: '' },
    listings: [],
  });
  useCart.setState({ items: [] });
});

describe('seller store · đăng bán, kiểm duyệt và mua hàng ký gửi', () => {
  it('tin đăng bán mới ở trạng thái pending và chưa thể thêm vào giỏ cho tới khi Admin duyệt', () => {
    const item = useSeller.getState().createListing({
      title: 'Midnight Vinyl',
      artistName: 'Test Band',
      genre: 'jazz',
      format: 'LP12',
      rpm: 33,
      year: 2020,
      condition: 'Like New (NM)',
      priceVnd: 1_200_000,
      stock: 2,
      coverSrc: '/covers/kind-of-blue.jpg',
      description: 'Bản ép sưu tầm sạch đẹp, không trầy xước, kèm túi lót.',
    });

    expect(item.status).toBe('pending');
    expect(resolveApprovedSellerAlbum(item.slug)).toBeUndefined();

    // Chưa duyệt thì không thêm vào giỏ được
    useCart.getState().addItem(item.slug, 1);
    expect(useCart.getState().items).toEqual([]);

    // Admin duyệt -> thêm vào giỏ và tôn trọng tồn kho
    useSeller.getState().moderateListing(item.id, 'approved', 'Đã kiểm định');
    expect(resolveApprovedSellerAlbum(item.slug)?.title).toBe('Midnight Vinyl');

    useCart.getState().addItem(item.slug, 5);
    expect(useCart.getState().items).toEqual([{ slug: item.slug, qty: 2 }]);
  });

  it('người bán có thể tạm ẩn, mở bán lại và cập nhật tồn kho', () => {
    const item = useSeller.getState().createListing({
      title: 'Classic Record',
      artistName: 'Artist A',
      genre: 'rock',
      format: 'LP12',
      rpm: 33,
      year: 1985,
      condition: 'VG+',
      priceVnd: 900_000,
      stock: 1,
      coverSrc: '/covers/abbey-road.jpg',
      description: 'Bìa còn đẹp, âm thanh dày ấm, giữ gìn kỹ từ đầu.',
    });
    useSeller.getState().moderateListing(item.id, 'approved');
    useSeller.getState().togglePause(item.id);
    expect(useSeller.getState().listings[0].status).toBe('paused');
    expect(resolveApprovedSellerAlbum(item.slug)).toBeUndefined();

    useSeller.getState().togglePause(item.id);
    useSeller.getState().updateListing(item.id, { stock: 4 });
    expect(useSeller.getState().listings[0].status).toBe('approved');
    expect(useSeller.getState().listings[0].stock).toBe(4);
  });
});
