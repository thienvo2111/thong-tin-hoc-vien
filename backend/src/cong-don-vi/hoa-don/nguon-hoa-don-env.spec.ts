import { taoNguonHoaDonTuEnv } from './hoa-don.service';

describe('taoNguonHoaDonTuEnv', () => {
  it('thiếu HOA_DON_SHEET_ID hoặc GOOGLE_SA_KEY_FILE → null (tính năng tắt)', () => {
    expect(taoNguonHoaDonTuEnv({})).toBeNull();
    expect(taoNguonHoaDonTuEnv({ HOA_DON_SHEET_ID: 'x' })).toBeNull();
    expect(taoNguonHoaDonTuEnv({ GOOGLE_SA_KEY_FILE: '/k.json' })).toBeNull();
    expect(
      taoNguonHoaDonTuEnv({ HOA_DON_SHEET_ID: ' ', GOOGLE_SA_KEY_FILE: ' ' }),
    ).toBeNull();
  });

  it('đủ cấu hình nhưng file khóa không có → app vẫn dựng được; lỗi chỉ khi đọc', async () => {
    const nguon = taoNguonHoaDonTuEnv({
      HOA_DON_SHEET_ID: 'sheet-bia',
      GOOGLE_SA_KEY_FILE: 'Z:/khong-co/khoa-bia.json',
    });
    expect(nguon).not.toBeNull();
    await expect(nguon?.doc()).rejects.toThrow(/ENOENT|no such file/);
  });
});
