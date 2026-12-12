import { describe, it, expect } from 'vitest';
import { validateLogin, validateRegister, validateContact, safeNextPath } from '@/lib/forms';

describe('validateRegister', () => {
  it('bắt buộc tên, email hợp lệ, mật khẩu ≥ 6', () => {
    expect(Object.keys(validateRegister({ name: ' ', email: '', password: '' }))).toEqual(['name', 'email', 'password']);
    expect(validateRegister({ name: 'A', email: 'a@b', password: '123456' }).email).toBeTruthy();
    expect(validateRegister({ name: 'A', email: 'a@b.vn', password: '12345' }).password).toMatch(/6/);
    expect(validateRegister({ name: 'A', email: ' a@b.vn ', password: '123456' })).toEqual({});
  });
});
describe('validateLogin', () => {
  it('cần email hợp lệ và mật khẩu', () => {
    expect(Object.keys(validateLogin({ email: 'x', password: '' }))).toEqual(['email', 'password']);
    expect(validateLogin({ email: 'a@b.vn', password: 'x' })).toEqual({});
  });
});
describe('validateContact', () => {
  it('cần tên, email, nội dung ≥ 10 ký tự', () => {
    expect(Object.keys(validateContact({ name: '', email: '', message: '' }))).toEqual(['name', 'email', 'message']);
    expect(validateContact({ name: 'A', email: 'a@b.vn', message: 'ngắn' }).message).toBeTruthy();
    expect(validateContact({ name: 'A', email: 'a@b.vn', message: 'Xin chào tiệm đĩa' })).toEqual({});
  });
});
describe('safeNextPath', () => {
  it('chỉ cho đường dẫn nội bộ', () => {
    expect(safeNextPath('/tai-khoan')).toBe('/tai-khoan');
    expect(safeNextPath('/cua-hang?the-loai=rock')).toBe('/cua-hang?the-loai=rock');
    expect(safeNextPath('/dang-nhap')).toBeNull();
    expect(safeNextPath('/dang-nhap?tab=dang-ky')).toBeNull();
    expect(safeNextPath('/dang-nhap-khac')).toBe('/dang-nhap-khac');
    const bs = String.fromCharCode(92);
    for (const bad of [null, '', 'tai-khoan', '//evil.com', `/${bs}evil.com`, 'https://evil.com', 'javascript:alert(1)', `/a${bs}b`, '/a\nb']) {
      expect(safeNextPath(bad)).toBeNull();
    }
  });
});
