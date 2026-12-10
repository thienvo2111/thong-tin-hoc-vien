import {
  COT_HOA_DON,
  DongHoaDon,
  TruongDeKhop,
  docBangHoaDon,
  khopTruong,
  linkDrive,
  ngayIso,
  soNguyen,
  tachExtra1,
} from './hoa-don-sheet';

// Dữ liệu bịa — cột theo đúng tiêu đề tab VNPT của Phòng KHTC.
const TIEU_DE = [
  'Ngày',
  'FKEY',
  'STT',
  'NgayHoaDon',
  'MaKhachHang',
  'TenKhachHang',
  'MaDVQHNSach',
  'SanPham',
  'SoLuong',
  'DonGia',
  'ThanhTien',
  'TongCong',
  'Fkey',
  'Extra1',
  'Link hóa đơn NHÁP',
];
const LINK = 'https://drive.google.com/file/d/AbC123_-x/view?usp=drivesdk';
function hang(p: Partial<Record<string, string>> = {}): string[] {
  const v: Record<string, string> = {
    Ngày: '09/12/2026',
    FKEY: 'HCMUE10000011261209',
    STT: '1',
    NgayHoaDon: '09/12/2026',
    MaKhachHang: 'HCMUE1000001',
    TenKhachHang: 'Trường THPT Bịa Một',
    MaDVQHNSach: '1000001',
    SanPham: 'Bồi dưỡng phát triển năng lực số',
    SoLuong: '38',
    DonGia: '1000000',
    ThanhTien: '38000000',
    TongCong: '38000000',
    Fkey: 'HCMUE10000011261209',
    Extra1: 'TR-AG-901-HCMUE1000001',
    'Link hóa đơn NHÁP': LINK,
    ...p,
  };
  return TIEU_DE.map((t) => v[t]);
}

describe('soNguyen / ngayIso / tachExtra1 / linkDrive', () => {
  it.each([
    ['38000000', 38_000_000],
    ['38.000.000', 38_000_000],
    ['38,000,000', 38_000_000],
    [' 63 ', 63],
    ['', null],
    ['abc', null],
    [null, null],
  ])('soNguyen(%p) → %p', (v, kq) => expect(soNguyen(v)).toBe(kq));

  it.each([
    ['09/12/2026', '2026-12-09'],
    ['1/2/2026', '2026-02-01'],
    ['31/02/2026', null],
    ['2026-12-09', null],
    ['', null],
  ])('ngayIso(%p) → %p', (v, kq) => expect(ngayIso(v)).toBe(kq));

  it('tachExtra1: "<mã>-HCMUE<QHNS>"; sai dạng → null', () => {
    expect(tachExtra1('TR-AG-036-HCMUE1017904')).toEqual({
      ma: 'TR-AG-036',
      qhns: '1017904',
    });
    expect(tachExtra1(' TR-AG-036-hcmue1017904 ')).toEqual({
      ma: 'TR-AG-036',
      qhns: '1017904',
    });
    expect(tachExtra1('TR-AG-036')).toBeNull();
    expect(tachExtra1('HCMUE1017904')).toBeNull();
    expect(tachExtra1('')).toBeNull();
  });

  it('linkDrive: chỉ https://drive.google.com/…', () => {
    expect(linkDrive(LINK)).toBe(LINK);
    expect(linkDrive('http://drive.google.com/file/d/x')).toBeNull();
    expect(linkDrive('https://drive.google.com.evil.vn/x')).toBeNull();
    expect(linkDrive('javascript:alert(1)')).toBeNull();
    expect(linkDrive('https://drive.google.com/x"onclick=')).toBeNull();
    expect(linkDrive('')).toBeNull();
  });
});

describe('docBangHoaDon', () => {
  it('đọc theo TÊN cột (không theo vị trí), số dòng sheet, bỏ dòng trống', () => {
    const daoCot = [...TIEU_DE].reverse();
    const daoHang = (h: string[]) => [...h].reverse();
    const { dong, cot_thieu } = docBangHoaDon([
      daoCot,
      daoHang(hang()),
      ['', '  '],
      daoHang(hang({ Extra1: 'TR-AG-902-HCMUE1000002', SoLuong: '5' })),
    ]);
    expect(cot_thieu).toEqual([]);
    expect(dong.map((d) => d.dong)).toEqual([2, 4]);
    expect(dong[0]).toEqual({
      dong: 2,
      ten_khach_hang: 'Trường THPT Bịa Một',
      ma_truong: 'TR-AG-901',
      qhns: '1000001',
      qhns_extra1: '1000001',
      fkey: 'HCMUE10000011261209',
      ngay: '2026-12-09',
      san_pham: 'Bồi dưỡng phát triển năng lực số',
      so_luong: 38,
      don_gia: 1_000_000,
      tong_cong: 38_000_000,
      link_nhap: LINK,
    });
    expect(dong[1]).toMatchObject({ ma_truong: 'TR-AG-902', so_luong: 5 });
  });

  it('dòng ngắn hơn tiêu đề (Sheets API bỏ ô trống cuối) → ô thiếu là trống', () => {
    const ngan = hang().slice(0, TIEU_DE.indexOf('Extra1') + 1);
    const { dong } = docBangHoaDon([TIEU_DE, ngan]);
    expect(dong[0]).toMatchObject({ ma_truong: 'TR-AG-901', link_nhap: null });
  });

  it('thiếu cột bắt buộc → không đọc dòng nào, báo tên cột thiếu', () => {
    const thieu = TIEU_DE.filter((t) => t !== COT_HOA_DON.extra1);
    expect(docBangHoaDon([thieu, hang()])).toEqual({
      dong: [],
      cot_thieu: ['Extra1'],
    });
  });

  it('bảng rỗng / chỉ tiêu đề → không dòng', () => {
    expect(docBangHoaDon([]).dong).toEqual([]);
    expect(docBangHoaDon([TIEU_DE])).toEqual({ dong: [], cot_thieu: [] });
  });
});

describe('khopTruong', () => {
  const T: TruongDeKhop = {
    id: 'id-901',
    ten: 'Trường THPT Bịa Một',
    ma: 'TR-AG-901',
    qhns: '1000001',
  };
  const theoMa = new Map([['TR-AG-901', T]]);
  const dong = (p: Partial<Record<string, string>> = {}): DongHoaDon =>
    docBangHoaDon([TIEU_DE, hang(p)]).dong[0];

  it('khớp mã + QHNS → id trường', () => {
    expect(khopTruong(dong(), theoMa)).toEqual({
      khop: true,
      don_vi_id: 'id-901',
    });
  });

  it('mã trường không phân biệt hoa thường', () => {
    expect(
      khopTruong(dong({ Extra1: 'tr-ag-901-HCMUE1000001' }), theoMa),
    ).toEqual({ khop: true, don_vi_id: 'id-901' });
  });

  it('hồ sơ chưa khai QHNS → khớp theo mã + QHNS nội bộ dòng', () => {
    const chuaKhai = new Map([['TR-AG-901', { ...T, qhns: null }]]);
    expect(khopTruong(dong(), chuaKhai)).toMatchObject({ khop: true });
  });

  it.each([
    [{ Extra1: 'TR-AG-901' }, /Extra1 không đúng dạng/],
    [{ Extra1: 'TR-AG-999-HCMUE1000001' }, /Không có trường mã TR-AG-999/],
    [
      { MaDVQHNSach: '1000009' },
      /MaDVQHNSach \(1000009\) khác QHNS trong Extra1/,
    ],
    [{ MaDVQHNSach: '' }, /MaDVQHNSach \(trống\)/],
    [
      { MaDVQHNSach: '1000002', Extra1: 'TR-AG-901-HCMUE1000002' },
      /QHNS 1000002 khác hồ sơ đơn vị của Trường THPT Bịa Một \(1000001\)/,
    ],
  ])('lệch %p → không khớp, có lý do', (p, lyDo) => {
    const k = khopTruong(dong(p), theoMa);
    expect(k.khop).toBe(false);
    expect('ly_do' in k && k.ly_do).toMatch(lyDo);
  });
});
