import { describe, expect, it } from 'vitest';
import { formSangNhap, hopDongSchema, type HopDongForm } from './hopDong';

const TRONG: HopDongForm = { so_qd: '', ngay_qd: null };

describe('hopDongSchema (issue #64, X4)', () => {
  it('form trống → hợp lệ (lưu nháp được)', () => {
    expect(hopDongSchema.safeParse(TRONG).success).toBe(true);
  });

  it('số QĐ quá 100 ký tự → lỗi ở so_qd', () => {
    const kq = hopDongSchema.safeParse({ ...TRONG, so_qd: 'a'.repeat(101) });
    expect(kq.error?.issues[0].path).toEqual(['so_qd']);
  });
});

describe('formSangNhap', () => {
  it('ô trống → null, ngày giờ máy → YYYY-MM-DD; chỉ có khóa Phần 4', () => {
    expect(formSangNhap({ so_qd: ' 12/QĐ ', ngay_qd: new Date(2026, 10, 1) })).toEqual({
      so_qd: '12/QĐ',
      ngay_qd: '2026-11-01',
    });
    expect(formSangNhap(TRONG)).toEqual({ so_qd: null, ngay_qd: null });
  });
});
