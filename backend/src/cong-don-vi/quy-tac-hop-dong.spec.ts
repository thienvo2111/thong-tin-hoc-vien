import {
  GiaiDoanKhongHopLeError,
  TY_LE_SUAT,
  TruongPhamVi,
  DongDeNghi,
  chuanHoaTenTruong,
  kiemTraGiaTriDeNghi,
  trangThaiSauXuLyDeNghi,
  TrangThaiDanhSach,
  YKienTruong,
  giaTriTamTinh,
  hienTrongDot,
  khopTruong,
  kiemTraXacNhan,
  suatTheoChuongTrinh,
  suatTuGiaiDoan,
  tongSuat,
  trangThaiSauQuanTriSua,
  trangThaiSauYKien,
} from './quy-tac-hop-dong';

// ADR 0015 S1, S3: "Giai đoạn tham gia" → suất.
describe('suatTuGiaiDoan', () => {
  it.each([
    'Cả 2',
    'Cả hai',
    'cả 2',
    'CẢ HAI',
    '  Cả   2  ',
    'Ca 2',
    'Cả 2 giai đoạn',
    'Ca hai giai doan',
  ])('"%s" → ca_hai, 1 suất', (v) => {
    expect(suatTuGiaiDoan(v)).toEqual({ giai_doan: 'ca_hai', ty_le_suat: 1 });
  });

  it.each([undefined, null, '', '   '])('trống (%p) → ca_hai, 1 suất', (v) => {
    expect(suatTuGiaiDoan(v)).toEqual({ giai_doan: 'ca_hai', ty_le_suat: 1 });
  });

  it.each([
    'Chỉ GĐ1',
    'Chỉ GĐ 1',
    'chỉ gđ1',
    'CHỈ GĐ 1',
    'Chỉ giai đoạn 1',
    'GĐ1',
    'GĐ 1',
    'Chi GD1',
    'Giai đoạn 1',
  ])('"%s" → chi_gd1, 0,5 suất', (v) => {
    expect(suatTuGiaiDoan(v)).toEqual({
      giai_doan: 'chi_gd1',
      ty_le_suat: 0.5,
    });
  });

  it.each([
    'Chỉ GĐ2',
    'Chỉ GĐ 2',
    'chỉ gđ2',
    'Chỉ giai đoạn 2',
    'GĐ2',
    'Chi GD 2',
  ])('"%s" → chi_gd2, 0,5 suất', (v) => {
    expect(suatTuGiaiDoan(v)).toEqual({
      giai_doan: 'chi_gd2',
      ty_le_suat: 0.5,
    });
  });

  it('chuỗi NFD (dấu tách rời) vẫn nhận', () => {
    expect(suatTuGiaiDoan('Chỉ GĐ1'.normalize('NFD')).giai_doan).toBe(
      'chi_gd1',
    );
  });

  it.each(['Chỉ GĐ3', 'Một nửa', 'x', '0,5', 'GĐ1 GĐ2 GĐ3'])(
    'giá trị lạ "%s" → GiaiDoanKhongHopLeError',
    (v) => {
      expect(() => suatTuGiaiDoan(v)).toThrow(GiaiDoanKhongHopLeError);
    },
  );

  it('TY_LE_SUAT khớp S1: cả hai = 1, chỉ một giai đoạn = 0,5 (đối xứng)', () => {
    expect(TY_LE_SUAT).toEqual({ ca_hai: 1, chi_gd1: 0.5, chi_gd2: 0.5 });
  });
});

// Biến thể tên trường thực tế của An Giang (issue #44).
describe('chuanHoaTenTruong', () => {
  it.each([
    ['THCS và THPT Võ Văn Kiệt', 'Trường THCS&THPT Võ Văn Kiệt'],
    ['Trường THCS & THPT Tân Thành', 'Trường THCS&THPT Tân Thành'],
    ['Trường TH, THCS và THPT Kiên Hải', 'Trường TH, THCS&THPT Kiên Hải'],
    [
      'Trường PT DTNT THCS và THPT An Giang 1',
      'Trường Phổ thông DTNT.THCS&THPT An Giang 1',
    ],
    ['Trường PT DT NT THCS và THPT An Giang 1', 'PT DTNT THCS&THPT An Giang 1'],
    ['Trường PT ĐTNT An Giang', 'Trường Phổ thông Dân tộc nội trú An Giang'],
    ['trường thcs  an sơn', 'TRƯỜNG THCS AN SƠN'],
    ['Trường THCS (Mỹ Hòa)', 'Trường THCS - Mỹ Hoà'],
    ['Trường THCS Lê Lợi'.normalize('NFD'), 'Trường THCS Lê Lợi'],
  ])('"%s" ≡ "%s"', (a, b) => {
    expect(chuanHoaTenTruong(a)).toBe(chuanHoaTenTruong(b));
  });

  it.each([
    ['Trường THCS An Sơn', 'Trường THCS và THPT An Sơn'],
    [
      'Trường PT DTNT THCS và THPT An Giang 1',
      'Trường PT DTNT THCS và THPT An Giang 2',
    ],
    ['Trường THCS Tân Thành', 'Trường THPT Tân Thành'],
    ['Trường TH Mỹ Hòa', 'Trường TH Mỹ Hà'],
  ])('"%s" ≠ "%s"', (a, b) => {
    expect(chuanHoaTenTruong(a)).not.toBe(chuanHoaTenTruong(b));
  });

  it('giữ dấu tiếng Việt (không bỏ dấu), gọn khoảng trắng, bỏ "trường" đầu', () => {
    expect(chuanHoaTenTruong('  Trường  THCS&THPT   Võ Văn Kiệt. ')).toBe(
      'thcs và thpt võ văn kiệt',
    );
  });

  it('"pt" chỉ thay khi là một từ riêng', () => {
    expect(chuanHoaTenTruong('Trường THPT Châu Phú')).toBe('thpt châu phú');
    expect(chuanHoaTenTruong('Trường PT Châu Phú')).toBe('phổ thông châu phú');
  });
});

describe('khopTruong', () => {
  const PHAM_VI: TruongPhamVi[] = [
    { id: 'a', ma_don_vi: 'TR-AG-012', ten_don_vi: 'Trường THCS Lê Lợi' },
    {
      id: 'b',
      ma_don_vi: 'TR-AG-013',
      ten_don_vi: 'Trường THCS&THPT Võ Văn Kiệt',
    },
    { id: 'c', ma_don_vi: null, ten_don_vi: 'Trường TH Mỹ Hòa' },
    { id: 'd', ma_don_vi: 'TR-AG-020', ten_don_vi: 'Trường TH Mỹ Hoà' },
  ];

  it('mã trường thắng dù tên ghi trường khác', () => {
    expect(
      khopTruong(
        { ma_truong: 'TR-AG-012', ten_truong: 'THCS và THPT Võ Văn Kiệt' },
        PHAM_VI,
      ),
    ).toEqual({ trang_thai: 'khop_ma', don_vi_id: 'a' });
  });

  it('mã so khớp không phân biệt hoa/thường, bỏ khoảng trắng thừa', () => {
    expect(khopTruong({ ma_truong: '  tr-ag-013 ' }, PHAM_VI)).toEqual({
      trang_thai: 'khop_ma',
      don_vi_id: 'b',
    });
  });

  it('mã không có trong phạm vi → lùi về khớp tên', () => {
    expect(
      khopTruong(
        { ma_truong: 'TR-KHAC-999', ten_truong: 'THCS và THPT Võ Văn Kiệt' },
        PHAM_VI,
      ),
    ).toEqual({ trang_thai: 'khop_ten', don_vi_id: 'b' });
  });

  it('mã không có trong phạm vi, không có tên → khong_khop', () => {
    expect(khopTruong({ ma_truong: 'TR-KHAC-999' }, PHAM_VI)).toEqual({
      trang_thai: 'khong_khop',
    });
  });

  it('tên không có trong danh sách phạm vi (trường cùng tên ở Sở khác không được truyền vào) → khong_khop', () => {
    expect(
      khopTruong({ ten_truong: 'Trường THCS Nguyễn Du' }, PHAM_VI),
    ).toEqual({ trang_thai: 'khong_khop' });
  });

  it('2 trường trong phạm vi cùng tên sau chuẩn hóa → nhieu_ket_qua, không chọn bừa', () => {
    expect(khopTruong({ ten_truong: 'TH Mỹ Hòa' }, PHAM_VI)).toEqual({
      trang_thai: 'nhieu_ket_qua',
    });
  });

  it.each([{}, { ma_truong: '', ten_truong: '  ' }])(
    'không có mã lẫn tên (%p) → thieu_truong',
    (dong) => {
      expect(khopTruong(dong, PHAM_VI)).toEqual({ trang_thai: 'thieu_truong' });
    },
  );

  it('danh sách phạm vi rỗng → khong_khop', () => {
    expect(
      khopTruong({ ma_truong: 'TR-AG-012', ten_truong: 'THCS Lê Lợi' }, []),
    ).toEqual({ trang_thai: 'khong_khop' });
  });

  it('kết quả luôn là id trong danh sách truyền vào', () => {
    const ids = new Set(PHAM_VI.map((t) => t.id));
    for (const dong of [
      { ma_truong: 'TR-AG-012' },
      { ten_truong: 'Trường THCS Lê Lợi' },
      { ten_truong: 'THCS&THPT Võ Văn Kiệt' },
    ]) {
      const kq = khopTruong(dong, PHAM_VI);
      expect(kq.don_vi_id && ids.has(kq.don_vi_id)).toBe(true);
    }
  });
});

// ADR 0015 S1, S5 (issue #60): tổng suất chính xác (0,5 cộng dồn không lệch số thực).
describe('tongSuat', () => {
  const ds = (...suat: number[]) => suat.map((ty_le_suat) => ({ ty_le_suat }));

  it('danh sách rỗng → 0', () => {
    expect(tongSuat([])).toBe(0);
  });

  it('0,5 + 0,5 + 1 = 2 đúng tuyệt đối', () => {
    expect(tongSuat(ds(0.5, 0.5, 1))).toBe(2);
  });

  it('số lẻ 0,5 giữ nguyên phần ,5', () => {
    expect(tongSuat(ds(1, 0.5))).toBe(1.5);
    expect(tongSuat(ds(0.5))).toBe(0.5);
  });

  it('682 người (341 người 0,5 + 341 người 1) = 511,5 — không trôi số thực', () => {
    const lon = [
      ...Array.from({ length: 341 }, () => 0.5),
      ...Array.from({ length: 341 }, () => 1),
    ];
    expect(tongSuat(ds(...lon))).toBe(511.5);
  });

  it('nhận ty_le_suat dạng Decimal đã đổi sang number (0.5 / 1)', () => {
    expect(tongSuat(ds(Number('0.5'), Number('1.0')))).toBe(1.5);
  });
});

// ADR 0015 S5: giá trị = Σ suất × đơn giá, làm tròn đến đồng — quy tắc: làm tròn nửa lên (≥ 0,5 đồng → lên).
describe('giaTriTamTinh', () => {
  it('đơn giá null → null (chưa có đơn giá, không hiện số)', () => {
    expect(giaTriTamTinh(12.5, null)).toBeNull();
    expect(giaTriTamTinh(0, null)).toBeNull();
  });

  it('đơn giá 0 → 0', () => {
    expect(giaTriTamTinh(12.5, 0)).toBe(0);
  });

  it('tổng suất 0 → 0', () => {
    expect(giaTriTamTinh(0, 1_500_000)).toBe(0);
  });

  it('đơn giá chẵn: 12,5 × 1.500.000 = 18.750.000', () => {
    expect(giaTriTamTinh(12.5, 1_500_000)).toBe(18_750_000);
  });

  it('đơn giá lẻ: 2,5 × 1.234.567 = 3.086.417,5 → 3.086.418 (nửa lên)', () => {
    expect(giaTriTamTinh(2.5, 1_234_567)).toBe(3_086_418);
  });

  it('0,5 × 3 = 1,5 → 2 (nửa lên); 0,5 × 1 = 0,5 → 1', () => {
    expect(giaTriTamTinh(0.5, 3)).toBe(2);
    expect(giaTriTamTinh(0.5, 1)).toBe(1);
  });

  it('kết quả luôn là số nguyên đồng', () => {
    for (const suat of [0.5, 1, 7.5, 511.5]) {
      expect(Number.isInteger(giaTriTamTinh(suat, 1_234_567))).toBe(true);
    }
  });

  it('quy mô lớn: 511,5 suất × 1.234.567 = 631.481.020,5 → 631.481.021', () => {
    expect(giaTriTamTinh(511.5, 1_234_567)).toBe(631_481_021);
  });

  it('dùng cùng tongSuat: 0,5 + 0,5 + 1 suất × 1.000.001 = 2.000.002', () => {
    const suat = tongSuat([
      { ty_le_suat: 0.5 },
      { ty_le_suat: 0.5 },
      { ty_le_suat: 1 },
    ]);
    expect(giaTriTamTinh(suat, 1_000_001)).toBe(2_000_002);
  });
});

// Issue #61 / ADR 0015 X1, X2: trạng thái danh sách của trường sau mỗi ý kiến.
describe('trangThaiSauYKien', () => {
  const DY: YKienTruong = 'dong_y';
  const KDY: YKienTruong = 'khong_dong_y';
  const TAT_CA: TrangThaiDanhSach[] = [
    'cho_xac_nhan',
    'da_xac_nhan',
    'bao_sai_lech',
  ];

  it.each(TAT_CA)('có dòng Không đồng ý → bao_sai_lech (từ %s)', (hienTai) => {
    expect(trangThaiSauYKien([DY, KDY, null], hienTai)).toBe('bao_sai_lech');
    expect(trangThaiSauYKien([KDY], hienTai)).toBe('bao_sai_lech');
    expect(trangThaiSauYKien([KDY, KDY, DY], hienTai)).toBe('bao_sai_lech');
  });

  it('bao_sai_lech hết dòng Không đồng ý → cho_xac_nhan (kể cả khi mọi dòng Đồng ý)', () => {
    expect(trangThaiSauYKien([DY, null], 'bao_sai_lech')).toBe('cho_xac_nhan');
    expect(trangThaiSauYKien([DY, DY], 'bao_sai_lech')).toBe('cho_xac_nhan');
    expect(trangThaiSauYKien([null], 'bao_sai_lech')).toBe('cho_xac_nhan');
  });

  it('da_xac_nhan + có dòng bỏ ý kiến → cho_xac_nhan', () => {
    expect(trangThaiSauYKien([DY, null], 'da_xac_nhan')).toBe('cho_xac_nhan');
    expect(trangThaiSauYKien([null], 'da_xac_nhan')).toBe('cho_xac_nhan');
  });

  it('da_xac_nhan + mọi dòng vẫn Đồng ý → giữ da_xac_nhan', () => {
    expect(trangThaiSauYKien([DY, DY], 'da_xac_nhan')).toBe('da_xac_nhan');
  });

  it('cho_xac_nhan không có Không đồng ý → giữ cho_xac_nhan (mọi dòng Đồng ý vẫn phải bấm Xác nhận)', () => {
    expect(trangThaiSauYKien([DY, DY], 'cho_xac_nhan')).toBe('cho_xac_nhan');
    expect(trangThaiSauYKien([DY, null], 'cho_xac_nhan')).toBe('cho_xac_nhan');
    expect(trangThaiSauYKien([null, null], 'cho_xac_nhan')).toBe(
      'cho_xac_nhan',
    );
  });

  it('danh sách rỗng: cho_xac_nhan / da_xac_nhan giữ nguyên, bao_sai_lech → cho_xac_nhan', () => {
    expect(trangThaiSauYKien([], 'cho_xac_nhan')).toBe('cho_xac_nhan');
    expect(trangThaiSauYKien([], 'da_xac_nhan')).toBe('da_xac_nhan');
    expect(trangThaiSauYKien([], 'bao_sai_lech')).toBe('cho_xac_nhan');
  });
});

describe('kiemTraXacNhan', () => {
  it('mọi dòng Đồng ý, không đề nghị chờ → hợp lệ', () => {
    expect(kiemTraXacNhan(['dong_y'])).toEqual({ hopLe: true });
    expect(kiemTraXacNhan(['dong_y', 'dong_y', 'dong_y'], 0)).toEqual({
      hopLe: true,
    });
  });

  it('danh sách rỗng → "Danh sách trống"', () => {
    expect(kiemTraXacNhan([])).toEqual({
      hopLe: false,
      lyDo: 'Danh sách trống',
    });
  });

  it('đếm cả dòng chưa có ý kiến và dòng Không đồng ý', () => {
    expect(kiemTraXacNhan(['dong_y', null])).toEqual({
      hopLe: false,
      lyDo: 'Còn 1 dòng chưa Đồng ý',
    });
    expect(kiemTraXacNhan([null, 'khong_dong_y', 'dong_y', null])).toEqual({
      hopLe: false,
      lyDo: 'Còn 3 dòng chưa Đồng ý',
    });
    expect(kiemTraXacNhan(['khong_dong_y'])).toEqual({
      hopLe: false,
      lyDo: 'Còn 1 dòng chưa Đồng ý',
    });
  });

  it('còn đề nghị sửa đang chờ → chặn (dù mọi dòng Đồng ý)', () => {
    expect(kiemTraXacNhan(['dong_y'], 1)).toEqual({
      hopLe: false,
      lyDo: 'Còn đề nghị sửa đang chờ',
    });
  });

  it('thứ tự lý do: trống trước, rồi dòng chưa Đồng ý, rồi đề nghị chờ', () => {
    expect(kiemTraXacNhan([], 2)).toMatchObject({ lyDo: 'Danh sách trống' });
    expect(kiemTraXacNhan([null], 2)).toMatchObject({
      lyDo: 'Còn 1 dòng chưa Đồng ý',
    });
  });
});

// X1: Quản trị tự sửa/thêm/xóa/nạp lại danh sách của 1 trường → về Chờ xác nhận từ mọi trạng thái (không phụ
// thuộc trạng thái hiện tại; e2e truong-xac-nhan kiểm đủ 3 trạng thái nguồn). Issue #62: còn dòng Không đồng
// ý hoặc đề nghị chờ sau thao tác → Báo sai lệch (trước #62 hàm luôn trả cho_xac_nhan, không tham số).
describe('trangThaiSauQuanTriSua', () => {
  it('không còn sai lệch mở → cho_xac_nhan', () => {
    expect(trangThaiSauQuanTriSua([])).toBe('cho_xac_nhan');
    expect(trangThaiSauQuanTriSua([null, 'dong_y'])).toBe('cho_xac_nhan');
    expect(trangThaiSauQuanTriSua(['dong_y', 'dong_y'], 0)).toBe(
      'cho_xac_nhan',
    );
  });

  it('còn dòng Không đồng ý → bao_sai_lech', () => {
    expect(trangThaiSauQuanTriSua(['dong_y', 'khong_dong_y'])).toBe(
      'bao_sai_lech',
    );
  });

  it('còn đề nghị chờ (kể cả thêm người, danh sách rỗng) → bao_sai_lech', () => {
    expect(trangThaiSauQuanTriSua([null, 'dong_y'], 1)).toBe('bao_sai_lech');
    expect(trangThaiSauQuanTriSua([], 2)).toBe('bao_sai_lech');
  });
});

// Issue #62 / X2: đề nghị chờ cũng là sai lệch khi trường đổi ý kiến.
describe('trangThaiSauYKien — có đề nghị chờ', () => {
  it.each(['cho_xac_nhan', 'da_xac_nhan', 'bao_sai_lech'] as const)(
    'soDeNghiCho > 0 → bao_sai_lech dù mọi dòng Đồng ý (từ %s)',
    (hienTai) => {
      expect(trangThaiSauYKien(['dong_y', 'dong_y'], hienTai, 1)).toBe(
        'bao_sai_lech',
      );
      expect(trangThaiSauYKien([], hienTai, 3)).toBe('bao_sai_lech');
    },
  );

  it('soDeNghiCho = 0 tường minh giữ hành vi cũ', () => {
    expect(trangThaiSauYKien(['dong_y'], 'bao_sai_lech', 0)).toBe(
      'cho_xac_nhan',
    );
    expect(trangThaiSauYKien(['dong_y'], 'da_xac_nhan', 0)).toBe('da_xac_nhan');
  });
});

describe('trangThaiSauXuLyDeNghi (#62)', () => {
  it('hết dòng Không đồng ý và hết đề nghị chờ → cho_xac_nhan (kể cả mọi dòng Đồng ý)', () => {
    expect(trangThaiSauXuLyDeNghi(['dong_y', 'dong_y'], 0)).toBe(
      'cho_xac_nhan',
    );
    expect(trangThaiSauXuLyDeNghi(['dong_y', null], 0)).toBe('cho_xac_nhan');
    expect(trangThaiSauXuLyDeNghi([], 0)).toBe('cho_xac_nhan');
  });

  it('còn dòng Không đồng ý → bao_sai_lech', () => {
    expect(trangThaiSauXuLyDeNghi(['dong_y', 'khong_dong_y'], 0)).toBe(
      'bao_sai_lech',
    );
  });

  it('còn đề nghị chờ khác → bao_sai_lech', () => {
    expect(trangThaiSauXuLyDeNghi(['dong_y'], 1)).toBe('bao_sai_lech');
  });
});

// Issue #62 / X2: giá trị đề nghị của trường. Dữ liệu bịa.
describe('kiemTraGiaTriDeNghi', () => {
  const DONG: DongDeNghi = {
    ho_ten: 'GV Bịa Một',
    ngay_sinh: '1990-02-01',
    gioi_tinh: 'Nữ',
    lop: 'Toán 9',
    giai_doan: 'ca_hai',
  };
  const loi = (lyDo: string | RegExp) => ({
    hopLe: false,
    lyDo: expect.stringMatching(lyDo),
  });

  describe('sua', () => {
    it('chỉ trả các trường khác dòng hiện tại (đã trim)', () => {
      expect(
        kiemTraGiaTriDeNghi(
          'sua',
          { ho_ten: '  GV Bịa Hai ', lop: 'Toán 9', giai_doan: 'chi_gd2' },
          DONG,
        ),
      ).toEqual({
        hopLe: true,
        giaTri: { ho_ten: 'GV Bịa Hai', giai_doan: 'chi_gd2' },
      });
    });

    it('ô trống / null → null (xóa giá trị); ngày "" → null', () => {
      expect(
        kiemTraGiaTriDeNghi(
          'sua',
          { gioi_tinh: '  ', lop: null, ngay_sinh: '' },
          DONG,
        ),
      ).toEqual({
        hopLe: true,
        giaTri: { gioi_tinh: null, lop: null, ngay_sinh: null },
      });
    });

    it('đổi ngày sinh hợp lệ', () => {
      expect(
        kiemTraGiaTriDeNghi('sua', { ngay_sinh: '1991-12-31' }, DONG),
      ).toEqual({ hopLe: true, giaTri: { ngay_sinh: '1991-12-31' } });
    });

    it('không khác gì / rỗng / thiếu dòng hiện tại → "Không có thay đổi nào…"', () => {
      const msg = 'Không có thay đổi nào so với dòng hiện tại';
      expect(
        kiemTraGiaTriDeNghi('sua', { ho_ten: ' GV Bịa Một ' }, DONG),
      ).toEqual({ hopLe: false, lyDo: msg });
      expect(kiemTraGiaTriDeNghi('sua', {}, DONG)).toEqual({
        hopLe: false,
        lyDo: msg,
      });
      expect(kiemTraGiaTriDeNghi('sua', undefined, DONG)).toEqual({
        hopLe: false,
        lyDo: msg,
      });
      expect(kiemTraGiaTriDeNghi('sua', { ho_ten: 'Khác' })).toEqual({
        hopLe: false,
        lyDo: msg,
      });
    });

    it.each([
      'ty_le_suat',
      'don_vi_id',
      'ma_goc',
      'ghi_chu',
      'y_kien_truong',
      'la',
    ])('trường không đề nghị được "%s" → lỗi', (k) => {
      expect(kiemTraGiaTriDeNghi('sua', { [k]: 'x' }, DONG)).toEqual(
        loi(`Không đề nghị được "${k}"`),
      );
    });

    it.each([
      [{ ho_ten: '' }, /Họ tên không được trống/],
      [{ ho_ten: '   ' }, /Họ tên không được trống/],
      [{ ho_ten: null }, /Họ tên không được trống/],
      [{ ho_ten: 12 }, /Họ tên không được trống/],
      [{ ho_ten: 'a'.repeat(256) }, /tối đa 255/],
      [{ ngay_sinh: '01/02/1990' }, /Ngày sinh phải là ngày dạng YYYY-MM-DD/],
      [{ ngay_sinh: '1990-02-30' }, /Ngày sinh phải là ngày dạng YYYY-MM-DD/],
      [{ ngay_sinh: 19900201 }, /Ngày sinh phải là ngày dạng YYYY-MM-DD/],
      [{ gioi_tinh: 'x'.repeat(21) }, /Giới tính tối đa 20 ký tự/],
      [{ gioi_tinh: 1 }, /Giới tính phải là chuỗi/],
      [{ lop: 'x'.repeat(101) }, /Lớp\/môn tối đa 100 ký tự/],
      [{ giai_doan: 'Cả 2' }, /Giai đoạn phải là/],
      [{ giai_doan: 'toString' }, /Giai đoạn phải là/],
      [{ giai_doan: null }, /Giai đoạn phải là/],
    ])('giá trị sai %p → lỗi', (giaTri, lyDo) => {
      expect(kiemTraGiaTriDeNghi('sua', giaTri, DONG)).toEqual(loi(lyDo));
    });

    it('biên độ dài: họ tên 255, giới tính 20, lớp 100 ký tự → hợp lệ', () => {
      const giaTri = {
        ho_ten: 'a'.repeat(255),
        gioi_tinh: 'b'.repeat(20),
        lop: 'c'.repeat(100),
      };
      expect(kiemTraGiaTriDeNghi('sua', giaTri, DONG)).toEqual({
        hopLe: true,
        giaTri,
      });
    });

    it.each([[[]], ['chuỗi'], [5]])(
      'gia_tri không phải đối tượng (%p) → lỗi',
      (giaTri) => {
        expect(kiemTraGiaTriDeNghi('sua', giaTri, DONG)).toEqual({
          hopLe: false,
          lyDo: 'Giá trị đề nghị không hợp lệ',
        });
      },
    );
  });

  describe('them', () => {
    it('chỉ họ tên → điền mặc định (null, giai đoạn Cả 2)', () => {
      expect(kiemTraGiaTriDeNghi('them', { ho_ten: ' GV Bịa Mới ' })).toEqual({
        hopLe: true,
        giaTri: {
          ho_ten: 'GV Bịa Mới',
          ngay_sinh: null,
          gioi_tinh: null,
          lop: null,
          giai_doan: 'ca_hai',
        },
      });
    });

    it('đủ trường → giữ nguyên giá trị đã chuẩn hóa', () => {
      expect(
        kiemTraGiaTriDeNghi('them', {
          ho_ten: 'GV Bịa Mới',
          ngay_sinh: '1992-05-06',
          gioi_tinh: 'Nam',
          lop: 'Văn 7',
          giai_doan: 'chi_gd1',
        }),
      ).toEqual({
        hopLe: true,
        giaTri: {
          ho_ten: 'GV Bịa Mới',
          ngay_sinh: '1992-05-06',
          gioi_tinh: 'Nam',
          lop: 'Văn 7',
          giai_doan: 'chi_gd1',
        },
      });
    });

    it.each([
      [{}],
      [undefined],
      [null],
      [{ lop: 'Toán 6' }],
      [{ ho_ten: ' ' }],
    ])('thiếu / trống họ tên (%p) → lỗi', (giaTri) => {
      expect(kiemTraGiaTriDeNghi('them', giaTri)).toEqual(
        loi(/Họ tên không được trống/),
      );
    });

    it('thêm người cũng không đề nghị được suất', () => {
      expect(
        kiemTraGiaTriDeNghi('them', { ho_ten: 'GV Bịa', ty_le_suat: 0.5 }),
      ).toEqual(loi('Không đề nghị được "ty_le_suat"'));
    });
  });

  describe('bot', () => {
    it('không kèm giá trị → {}', () => {
      expect(kiemTraGiaTriDeNghi('bot', {}, DONG)).toEqual({
        hopLe: true,
        giaTri: {},
      });
      expect(kiemTraGiaTriDeNghi('bot', undefined, DONG)).toEqual({
        hopLe: true,
        giaTri: {},
      });
    });

    it('có bất kỳ khóa nào → lỗi', () => {
      expect(kiemTraGiaTriDeNghi('bot', { ho_ten: 'X' }, DONG)).toEqual({
        hopLe: false,
        lyDo: 'Đề nghị bớt người không kèm giá trị',
      });
    });
  });
});

describe('suatTheoChuongTrinh (2026-12-01)', () => {
  it('NLS: mọi giai đoạn → 1 suất', () => {
    expect(suatTheoChuongTrinh('nls', 'ca_hai')).toBe(1);
    expect(suatTheoChuongTrinh('nls', 'chi_gd1')).toBe(1);
    expect(suatTheoChuongTrinh('nls', 'chi_gd2')).toBe(1);
  });

  it('HSG: Cả 2 = 1, một giai đoạn = 0,5', () => {
    expect(suatTheoChuongTrinh('hsg', 'ca_hai')).toBe(1);
    expect(suatTheoChuongTrinh('hsg', 'chi_gd1')).toBe(0.5);
    expect(suatTheoChuongTrinh('hsg', 'chi_gd2')).toBe(0.5);
  });
});

// Trường 0 người (vd. đã sáp nhập sang trường khác) không hiện ở các bảng theo trường của đợt.
describe('hienTrongDot', () => {
  it.each([
    [1, 'chua_nop', true],
    [235, 'chua_nop', true],
    [0, 'chua_nop', false],
    // Đã nộp: số liệu lấy từ bản chụp lúc nộp — luôn hiện dù danh sách hiện tại trống.
    [0, 'da_nop', true],
    [3, 'da_nop', true],
  ] as const)('%i người, %s → %s', (soNguoi, trangThai, ketQua) => {
    expect(hienTrongDot(soNguoi, trangThai)).toBe(ketQua);
  });
});
