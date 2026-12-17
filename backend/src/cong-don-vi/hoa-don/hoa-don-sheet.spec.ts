import {
  COT_HOA_DON,
  DongHoaDon,
  TruongDeKhop,
  chuanSoHopDong,
  docBangHoaDon,
  khopTruong,
  linkDrive,
  linkVnpt,
  ngayIso,
  soLuong,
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
  'Hóa đơn thật',
];
const LINK_THAT =
  'https://bia-tt78.vnpt-invoice.com.vn/Email/EmailInvoiceView?token=0aBc%2b2D7%2fbia';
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
    Extra1: '128.01/HĐ-ĐHSP-HCMUE1000001',
    'Link hóa đơn NHÁP': LINK,
    'Hóa đơn thật': LINK_THAT,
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

  it('tachExtra1: "<số hợp đồng>-HCMUE<QHNS>" (mẫu KHTC); sai dạng → null', () => {
    expect(tachExtra1('128.78/HĐ-ĐHSP-HCMUE1005773')).toEqual({
      so_hop_dong: '128.78/HĐ-ĐHSP',
      qhns: '1005773',
    });
    // Khoảng trắng, chữ thường, tổ hợp dấu (NFD) vẫn đọc được.
    expect(
      tachExtra1(' 127.05 / hđ-đhsp-hcmue1017904 '.normalize('NFD')),
    ).toEqual({ so_hop_dong: '127.05/HĐ-ĐHSP', qhns: '1017904' });
    expect(tachExtra1('TR-AG-036-HCMUE1017904')).toBeNull(); // dạng cũ (mã trường) không còn dùng
    expect(tachExtra1('128.78/HĐ-ĐHSP-1.000.000')).toBeNull();
    expect(tachExtra1('128.78/HĐ-ĐHSP')).toBeNull();
    expect(tachExtra1('HCMUE1017904')).toBeNull();
    expect(tachExtra1('')).toBeNull();
  });

  it('chuanSoHopDong: NFC, bỏ khoảng trắng, chữ hoa', () => {
    expect(chuanSoHopDong(' 128.01 / hđ-đhsp '.normalize('NFD'))).toBe(
      '128.01/HĐ-ĐHSP',
    );
  });

  it.each([
    ['8', 8],
    ['8,5', 8.5],
    ['8.5', 8.5],
    ['1.000', 1000],
    ['', null],
  ])('soLuong(%p) → %p (nửa suất)', (v, kq) => expect(soLuong(v)).toBe(kq));

  it('linkVnpt: chỉ https://<đơn vị>.vnpt-invoice.com.vn/…', () => {
    expect(linkVnpt(` ${LINK_THAT} `)).toBe(LINK_THAT);
    expect(linkVnpt('http://bia.vnpt-invoice.com.vn/x')).toBeNull();
    expect(linkVnpt('https://bia.vnpt-invoice.com.vn.evil.vn/x')).toBeNull();
    expect(linkVnpt('https://evil.vn/a.vnpt-invoice.com.vn/x')).toBeNull();
    expect(linkVnpt('https://bia.vnpt-invoice.com.vn/x"onclick=')).toBeNull();
    expect(linkVnpt(LINK)).toBeNull();
    expect(linkVnpt('')).toBeNull();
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
      daoHang(hang({ Extra1: '128.02/HĐ-ĐHSP-HCMUE1000002', SoLuong: '5' })),
    ]);
    expect(cot_thieu).toEqual([]);
    expect(dong.map((d) => d.dong)).toEqual([2, 4]);
    expect(dong[0]).toEqual({
      dong: 2,
      ten_khach_hang: 'Trường THPT Bịa Một',
      so_hop_dong: '128.01/HĐ-ĐHSP',
      qhns: '1000001',
      qhns_extra1: '1000001',
      fkey: 'HCMUE10000011261209',
      ngay: '2026-12-09',
      san_pham: 'Bồi dưỡng phát triển năng lực số',
      so_luong: 38,
      don_gia: 1_000_000,
      tong_cong: 38_000_000,
      link_nhap: LINK,
      link_that: LINK_THAT,
    });
    expect(dong[1]).toMatchObject({
      so_hop_dong: '128.02/HĐ-ĐHSP',
      so_luong: 5,
    });
  });

  it('dòng ngắn hơn tiêu đề (Sheets API bỏ ô trống cuối) → ô thiếu là trống', () => {
    const ngan = hang().slice(0, TIEU_DE.indexOf('Extra1') + 1);
    const { dong } = docBangHoaDon([TIEU_DE, ngan]);
    expect(dong[0]).toMatchObject({
      so_hop_dong: '128.01/HĐ-ĐHSP',
      link_nhap: null,
      link_that: null,
    });
  });

  it('1 hợp đồng nhiều dòng → giữ đủ từng hóa đơn (không gộp, không bỏ trùng)', () => {
    const { dong } = docBangHoaDon([
      TIEU_DE,
      hang({ SoLuong: '90', TongCong: '90000000' }),
      hang({ SoLuong: '8', TongCong: '8000000', NgayHoaDon: '16/12/2026' }),
    ]);
    expect(dong.map((d) => [d.so_hop_dong, d.so_luong, d.tong_cong])).toEqual([
      ['128.01/HĐ-ĐHSP', 90, 90_000_000],
      ['128.01/HĐ-ĐHSP', 8, 8_000_000],
    ]);
  });

  it('KHTC bỏ 1 trong 2 cột link → vẫn đọc; mất cả 2 → báo thiếu "Hóa đơn thật"', () => {
    const bo = (...ten: string[]) =>
      [TIEU_DE, hang()].map((h) =>
        h.filter((_, i) => !ten.includes(TIEU_DE[i])),
      );
    expect(docBangHoaDon(bo('Link hóa đơn NHÁP')).dong[0]).toMatchObject({
      link_nhap: null,
      link_that: LINK_THAT,
    });
    expect(docBangHoaDon(bo('Hóa đơn thật')).dong[0]).toMatchObject({
      link_nhap: LINK,
      link_that: null,
    });
    expect(docBangHoaDon(bo('Link hóa đơn NHÁP', 'Hóa đơn thật'))).toEqual({
      dong: [],
      cot_thieu: ['Hóa đơn thật'],
    });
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
  const theoSo = new Map([['128.01/HĐ-ĐHSP', [T]]]);
  const dong = (p: Partial<Record<string, string>> = {}): DongHoaDon =>
    docBangHoaDon([TIEU_DE, hang(p)]).dong[0];

  it('khớp số hợp đồng + QHNS → id trường', () => {
    expect(khopTruong(dong(), theoSo)).toEqual({
      khop: true,
      don_vi_id: 'id-901',
    });
  });

  it('số hợp đồng không phân biệt hoa thường / khoảng trắng', () => {
    expect(
      khopTruong(dong({ Extra1: '128.01 /hđ-đhsp-HCMUE1000001' }), theoSo),
    ).toEqual({ khop: true, don_vi_id: 'id-901' });
  });

  it('hồ sơ chưa khai QHNS → khớp theo số + QHNS nội bộ dòng', () => {
    const chuaKhai = new Map([['128.01/HĐ-ĐHSP', [{ ...T, qhns: null }]]]);
    expect(khopTruong(dong(), chuaKhai)).toMatchObject({ khop: true });
  });

  it('cùng số ở 2 đợt → chọn trường có QHNS hồ sơ trùng dòng', () => {
    const khac = {
      ...T,
      id: 'id-777',
      ten: 'Trường Bịa Khác',
      qhns: '7777777',
    };
    const hai = new Map([['128.01/HĐ-ĐHSP', [khac, T]]]);
    expect(khopTruong(dong(), hai)).toEqual({
      khop: true,
      don_vi_id: 'id-901',
    });
  });

  it('cùng số ở 2 đợt mà không phân định được bằng QHNS → không khớp', () => {
    const hai = new Map([
      [
        '128.01/HĐ-ĐHSP',
        [
          { ...T, qhns: null },
          { ...T, id: 'id-2', qhns: null },
        ],
      ],
    ]);
    const k = khopTruong(dong(), hai);
    expect('ly_do' in k && k.ly_do).toMatch(
      /Số 128.01\/HĐ-ĐHSP có ở 2 trường .*không phân định được/,
    );
  });

  it.each([
    [{ Extra1: 'TR-AG-901-HCMUE1000001' }, /Extra1 không đúng dạng/],
    [
      { Extra1: '128.99/HĐ-ĐHSP-HCMUE1000001' },
      /Không có hợp đồng số 128.99\/HĐ-ĐHSP trên cổng/,
    ],
    [{ Extra1: '127.01/HĐ-ĐHSP-HCMUE1000001' }, /Không có hợp đồng số 127.01/],
    [
      { MaDVQHNSach: '1000009' },
      /MaDVQHNSach \(1000009\) khác QHNS trong Extra1/,
    ],
    [{ MaDVQHNSach: '' }, /MaDVQHNSach \(trống\)/],
    [
      { MaDVQHNSach: '1000002', Extra1: '128.01/HĐ-ĐHSP-HCMUE1000002' },
      /QHNS 1000002 khác hồ sơ đơn vị của Trường THPT Bịa Một \(1000001\)/,
    ],
  ])('lệch %p → không khớp, có lý do', (p, lyDo) => {
    const k = khopTruong(dong(p), theoSo);
    expect(k.khop).toBe(false);
    expect('ly_do' in k && k.ly_do).toMatch(lyDo);
  });
});
