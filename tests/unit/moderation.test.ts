import { describe, it, expect, beforeEach } from 'vitest';
import { detectContentFlags, useModeration } from '@/store/moderation';
import { useOrders } from '@/store/orders';
import type { Order } from '@/lib/types';

beforeEach(() => {
  useModeration.setState({
    reviews: [],
    contacts: [],
    subscribers: [],
    catalogOverrides: {},
    actionLogs: [],
  });
  useOrders.setState({ orders: [] });
});

describe('moderation store · kiểm duyệt nội dung & kho', () => {
  it('tự động gắn cờ spam cho đánh giá chứa liên kết ngoài hoặc từ khóa spam', () => {
    expect(detectContentFlags('Đĩa đẹp, âm thanh ấm, giao nhanh.')).toEqual([]);
    const flags = detectContentFlags('Bấm vào đây https://casino-test.xyz kiếm tiền nhanh');
    expect(flags.length).toBeGreaterThanOrEqual(2);

    const rev = useModeration.getState().submitReview({
      albumSlug: 'link-hoang-thuy-linh',
      albumTitle: 'LINK',
      authorName: 'Spammer',
      rating: 1,
      content: 'Bấm vào đây https://casino-test.xyz kiếm tiền nhanh',
    });
    expect(rev.status).toBe('flagged');

    useModeration.getState().moderateReview(rev.id, 'rejected');
    expect(useModeration.getState().reviews[0].status).toBe('rejected');
    expect(useModeration.getState().actionLogs).toHaveLength(1);
  });

  it('lưu tin nhắn liên hệ, bản tin và cập nhật ghi đè kho đĩa', () => {
    const msg = useModeration.getState().addContactMessage({
      name: 'Lan',
      email: 'LAN@example.com',
      message: 'Cho mình hỏi đĩa jazz còn nguyên seal không ạ?',
    });
    expect(msg.status).toBe('new');
    useModeration.getState().updateContactStatus(msg.id, 'replied', 'Đã trả lời qua email');
    expect(useModeration.getState().contacts[0].status).toBe('replied');

    useModeration.getState().addSubscriber('User@Test.vn');
    useModeration.getState().addSubscriber('user@test.vn'); // chống trùng
    expect(useModeration.getState().subscribers).toHaveLength(1);

    useModeration.getState().setAlbumOverride('link-hoang-thuy-linh', { stock: 4, hidden: true });
    expect(useModeration.getState().catalogOverrides['link-hoang-thuy-linh']).toEqual({ stock: 4, hidden: true });
    useModeration.getState().resetAlbumOverride('link-hoang-thuy-linh');
    expect(useModeration.getState().catalogOverrides['link-hoang-thuy-linh']).toBeUndefined();
  });

  it('cập nhật quy trình duyệt đơn hàng trên useOrders', () => {
    useOrders.getState().add({ code: 'MB-261212-ABCD' } as Order);
    useOrders.getState().setStatus('MB-261212-ABCD', 'confirmed');
    useOrders.getState().setNote('MB-261212-ABCD', 'Đã kiểm tra thanh toán QR');
    expect(useOrders.getState().orders[0].status).toBe('confirmed');
    expect(useOrders.getState().orders[0].adminNote).toBe('Đã kiểm tra thanh toán QR');
  });
});
