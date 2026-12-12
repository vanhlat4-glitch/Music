import { describe, it, expect } from 'vitest';
import { shippingFee, computeTotals, validateCustomer, makeOrderCode, isValidEmail } from '@/lib/checkout';
import type { CustomerInfo } from '@/lib/types';

const ok: CustomerInfo = {
  fullName: 'Nguyễn Văn A', phone: '0912345678', email: '', province: 'Hà Nội',
  district: 'Ba Đình', address: '1 Phố Huế', note: '',
};

describe('shippingFee', () => {
  it('standard 30000, miễn phí từ 1.500.000', () => {
    expect(shippingFee(1499999, 'standard')).toBe(30000);
    expect(shippingFee(1500000, 'standard')).toBe(0);
  });
  it('express luôn 50000', () => {
    expect(shippingFee(100, 'express')).toBe(50000);
    expect(shippingFee(5000000, 'express')).toBe(50000);
  });
});

describe('computeTotals', () => {
  it('cộng tạm tính và phí ship', () => {
    expect(computeTotals(1000000, 'standard')).toEqual({ subtotal: 1000000, shipping: 30000, total: 1030000 });
    expect(computeTotals(2000000, 'standard')).toEqual({ subtotal: 2000000, shipping: 0, total: 2000000 });
  });
});

describe('validateCustomer', () => {
  it('hợp lệ thì không có lỗi', () => {
    expect(validateCustomer(ok)).toEqual({});
    expect(validateCustomer({ ...ok, phone: '+84912345678', email: 'a@b.vn' })).toEqual({});
  });
  it('SĐT sai', () => {
    expect(validateCustomer({ ...ok, phone: '12345' }).phone).toBe('Số điện thoại không hợp lệ');
  });
  it('thiếu họ tên', () => {
    expect(validateCustomer({ ...ok, fullName: '  ' }).fullName).toBe('Vui lòng nhập họ tên');
  });
  it('thiếu tất cả ô bắt buộc', () => {
    const e = validateCustomer({ ...ok, fullName: '', phone: '', province: '', district: '', address: '' });
    expect(Object.keys(e).sort()).toEqual(['address', 'district', 'fullName', 'phone', 'province']);
  });
  it('email tùy chọn nhưng nếu có phải hợp lệ', () => {
    expect(validateCustomer({ ...ok, email: 'abc' }).email).toBe('Email không hợp lệ');
    expect(validateCustomer({ ...ok, email: '' }).email).toBeUndefined();
  });
});

describe('makeOrderCode', () => {
  it('MB-YYMMDD-XXXX', () => {
    expect(makeOrderCode(new Date('2026-12-07T05:00:00Z'), () => 0)).toMatch(/^MB-261207-[A-Z0-9]{4}$/);
    expect(makeOrderCode(new Date('2026-12-07T05:00:00Z'), () => 0.999999)).toMatch(/^MB-261207-[A-Z0-9]{4}$/);
  });
});

describe('isValidEmail', () => {
  it('chấp nhận email hợp lệ (có khoảng trắng hai đầu)', () => {
    expect(isValidEmail(' a@b.vn ')).toBe(true);
  });
  it('từ chối email sai', () => {
    for (const v of ['', 'abc', 'a@b', '@b.vn', 'a b@c.vn']) expect(isValidEmail(v)).toBe(false);
  });
});
