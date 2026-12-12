import { describe, it, expect } from 'vitest';
import { formatVnd } from '@/lib/format';
import { normalizeVi } from '@/lib/text';

describe('normalizeVi', () => {
  it('strips diacritics and lowercases', () => {
    expect(normalizeVi('Sơn Tùng M-TP')).toBe('son tung m-tp');
    expect(normalizeVi('Đen Vâu')).toBe('den vau');
  });
  it('collapses whitespace', () => {
    expect(normalizeVi('  a   b \t c ')).toBe('a b c');
  });
});

describe('formatVnd', () => {
  it('uses dot separators and a plain space before ₫', () => {
    expect(formatVnd(1250000)).toBe('1.250.000 ₫');
    expect(formatVnd(0)).toBe('0 ₫');
    expect(formatVnd(520000)).toBe('520.000 ₫');
    expect(formatVnd(999)).toBe('999 ₫');
  });
  it('rounds and handles negatives', () => {
    expect(formatVnd(1000.6)).toBe('1.001 ₫');
    expect(formatVnd(-1500)).toBe('-1.500 ₫');
  });
});
