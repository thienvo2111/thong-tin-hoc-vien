import {
  NGUONG_PHAN_4,
  NguCanhNop,
  canPhan4,
  chuanHoaNhapHopDong,
  docDauVaoHopDong,
  kiemTraNhapHopDong,
  lyDoChanNop,
  ngayHienThi,
  thongTinNhanTuHoSo,
  truongHopDongThayDoi,
} from './quy-tac-hop-dong';
import { HoSoDonViDuLieu, TEN_TRUONG_HO_SO } from './ho-so-don-vi.quy-tac';

// Issue #64 / ADR 0015 S4, S5, S6, X4, M5: Phần 3–4 + điều kiện Nộp hợp đồng. Mọi giá trị đều BỊA.

const HO_SO_DU: HoSoDonViDuLieu = {
  ...(Object.fromEntries(TEN_TRUONG_HO_SO.map((t) => [t, null])) as Record<
    keyof HoSoDonViDuLieu,
    null
  >),
  ten_truong: 'Trường Bịa',
  dia_chi: 'Ấp Bịa',
  ma_so_thue: '0000000001',
  nguoi_dai_dien: 'Người Bịa',
  sdt_dai_dien: '0900000001',
  email_hoa_don: 'bia@mau.test',
  so_tai_khoan: '0000111122223333',
  ngan_hang: 'Ngân hàng Giả',
  chi_nhanh: 'Chi nhánh Giả',
  kho_bac: 'Kho bạc Giả',
  mst_kho_bac: '0000000001',
  ma_qhns: '7654321',
  ma_nguon: '13',
  ht_ho_ten: 'HT Bịa',
  ht_mst: '012345678901',
  ht_so_tai_khoan: '1111222233',
  ht_ngan_hang: 'NH Giả',
  kt_ho_ten: 'KT Bịa',
  kt_sdt: '0900000002',
  kt_mst: '079000000001',
  kt_so_tai_khoan: '2222333344',
  kt_ngan_hang: 'NH Giả',
  nguoi_nhan: 'Người Nhận Bịa',
  sdt_nguoi_nhan: '0900000009',
  dia_chi_nhan: 'Số 1, đường Bịa, xã Thử, tỉnh Giả',
  diem_hoc_truc_tiep: false,
};
const HAU_CAN = {
  dau_moi_csvc: 'Đầu mối Bịa 0900000003',
  muc_dap_ung_csvc: 'Đủ phòng máy',
  luu_tru: 'Nhà khách Bịa',
  di_chuyen: 'Xe khách Bịa',
};

/** Ngữ cảnh nộp được: dưới ngưỡng Phần 4 (giá trị 10.000.000). */
function nguCanh(them: Partial<NguCanhNop> = {}): NguCanhNop {
  return {
    trangThaiDanhSach: 'da_xac_nhan',
    trangThaiHopDong: 'chua_nop',
    donGia: 10_000_000,
    giaTri: 10_000_000,
    hoSo: HO_SO_DU,
    phan4: { so_qd: null, ngay_qd: null },
    qdTu: '2026-11-01',
    qdDen: '2026-11-30',
    hanHieuLuc: new Date('2026-12-05T16:59:59Z'),
    now: new Date('2026-12-01T03:00:00Z'),
    ...them,
  };
}

/** Ngữ cảnh ≥ ngưỡng, Phần 4 hợp lệ. */
const PHAN_4_DU = {
  giaTri: NGUONG_PHAN_4,
  donGia: NGUONG_PHAN_4,
  phan4: { so_qd: '12/QĐ-BIA', ngay_qd: '2026-11-15' },
};

const ma = (ctx: NguCanhNop) => lyDoChanNop(ctx).map((l) => l.ma);

describe('canPhan4 (S5)', () => {
  it('50.000.000 → cần Phần 4', () => {
    expect(canPhan4(50_000_000)).toBe(true);
  });
  it('49.999.999 → không cần', () => {
    expect(canPhan4(49_999_999)).toBe(false);
  });
  it('chưa có giá trị (null) → không cần', () => {
    expect(canPhan4(null)).toBe(false);
  });
});

describe('kiemTraNhapHopDong (X4 — chỉ lỗi định dạng Phần 4)', () => {
  it('trống hết → không lỗi (nháp được)', () => {
    expect(kiemTraNhapHopDong({})).toEqual({ loi: {} });
  });
  it('độ dài: số QĐ 101 → lỗi; 100 → hợp lệ', () => {
    expect(kiemTraNhapHopDong({ so_qd: 'a'.repeat(101) }).loi).toEqual({
      so_qd: 'Tối đa 100 ký tự',
    });
    expect(kiemTraNhapHopDong({ so_qd: 'a'.repeat(100) }).loi).toEqual({});
  });
  it.each(['2026-02-30', '15/11/2026', '2026-1-5'])(
    'ngày QĐ "%s" sai → lỗi',
    (v) => {
      expect(kiemTraNhapHopDong({ ngay_qd: v }).loi).toEqual({
        ngay_qd: 'Ngày QĐ phải là ngày dạng YYYY-MM-DD',
      });
    },
  );
});

describe('chuanHoaNhapHopDong / docDauVaoHopDong / truongHopDongThayDoi', () => {
  it('trim, trống → null, khóa vắng → null; chỉ có Phần 4', () => {
    expect(chuanHoaNhapHopDong({ so_qd: '  12/QĐ ', ngay_qd: '   ' })).toEqual({
      so_qd: '12/QĐ',
      ngay_qd: null,
    });
  });
  it('Phần 3 / điểm học gửi vào PUT hợp đồng → lỗi "khai ở Hồ sơ đơn vị" theo từng khóa', () => {
    const { duLieu, loi } = docDauVaoHopDong({
      nguoi_nhan: 'Người Bịa',
      sdt_nguoi_nhan: '0900000009',
      dia_chi_nhan: 'Địa chỉ Bịa',
      ghi_chu: null,
      diem_hoc_truc_tiep: true,
      so_qd: '1',
    });
    const thongDiep =
      'Người nhận bản giấy hợp đồng và điểm học trực tiếp khai ở Hồ sơ đơn vị';
    expect(loi).toEqual({
      nguoi_nhan: thongDiep,
      sdt_nguoi_nhan: thongDiep,
      dia_chi_nhan: thongDiep,
      ghi_chu: thongDiep,
      diem_hoc_truc_tiep: thongDiep,
    });
    expect(duLieu).toEqual({ so_qd: '1' });
  });
  it('khóa lạ, kiểu sai → lỗi theo khóa; không phải đối tượng → lỗi body', () => {
    expect(
      docDauVaoHopDong({ so_qd: 1, trang_thai_hop_dong: 'da_nop' }).loi,
    ).toEqual({
      so_qd: 'Phải là chuỗi ký tự',
      trang_thai_hop_dong: 'Trường không hợp lệ',
    });
    expect(docDauVaoHopDong([]).loi).toEqual({
      body: 'Dữ liệu gửi lên phải là đối tượng JSON',
    });
  });
  it('chỉ trả TÊN khóa đổi', () => {
    const cu = chuanHoaNhapHopDong({ so_qd: 'A' });
    const moi = chuanHoaNhapHopDong({ so_qd: 'A', ngay_qd: '2026-11-15' });
    expect(truongHopDongThayDoi(cu, moi)).toEqual(['ngay_qd']);
  });
  it('thongTinNhanTuHoSo: chép Phần 3 + điểm học từ hồ sơ (ghi_chu_nhan → ghi_chu); null → trống', () => {
    expect(
      thongTinNhanTuHoSo({
        ...HO_SO_DU,
        ghi_chu_nhan: 'Gọi trước Bịa',
        diem_hoc_truc_tiep: true,
      }),
    ).toEqual({
      nguoi_nhan: 'Người Nhận Bịa',
      sdt_nguoi_nhan: '0900000009',
      dia_chi_nhan: 'Số 1, đường Bịa, xã Thử, tỉnh Giả',
      ghi_chu: 'Gọi trước Bịa',
      diem_hoc_truc_tiep: true,
    });
    expect(thongTinNhanTuHoSo(null)).toEqual({
      nguoi_nhan: null,
      sdt_nguoi_nhan: null,
      dia_chi_nhan: null,
      ghi_chu: null,
      diem_hoc_truc_tiep: false,
    });
  });
  it('ngayHienThi không lệch múi giờ', () => {
    expect(ngayHienThi('2026-11-01')).toBe('01/11/2026');
  });
});

describe('lyDoChanNop (X4, S4, S5, S6, M5)', () => {
  it('đủ mọi điều kiện, dưới ngưỡng → []', () => {
    expect(lyDoChanNop(nguCanh())).toEqual([]);
  });

  it('đủ mọi điều kiện, ≥ ngưỡng kèm Phần 4 hợp lệ → []', () => {
    expect(lyDoChanNop(nguCanh(PHAN_4_DU))).toEqual([]);
  });

  it('đã nộp → chỉ da_nop', () => {
    expect(
      lyDoChanNop(
        nguCanh({
          trangThaiHopDong: 'da_nop',
          trangThaiDanhSach: 'cho_xac_nhan',
        }),
      ),
    ).toEqual([{ ma: 'da_nop', thong_diep: 'Hợp đồng đã nộp' }]);
  });

  describe('T2 hạn nộp (issue #66)', () => {
    const HAN = new Date('2026-12-05T16:59:59.000Z');
    const HET_HAN = {
      ma: 'da_het_han',
      thong_diep:
        'Đã hết hạn ngày 05/12/2026 — liên hệ Trường Đại học Sư phạm Thành phố Hồ Chí Minh để được gia hạn',
    };

    it('đúng mốc 23:59:59 giờ VN → còn hạn, nộp được', () => {
      expect(lyDoChanNop(nguCanh({ hanHieuLuc: HAN, now: HAN }))).toEqual([]);
    });

    it('sau mốc 1 ms → da_het_han', () => {
      expect(
        lyDoChanNop(
          nguCanh({
            hanHieuLuc: HAN,
            now: new Date('2026-12-05T16:59:59.001Z'),
          }),
        ),
      ).toEqual([HET_HAN]);
    });

    it('hết hạn: da_het_han đứng đầu, các lý do khác vẫn liệt kê', () => {
      expect(
        ma(
          nguCanh({
            hanHieuLuc: HAN,
            now: new Date('2026-12-06T01:00:00Z'),
            trangThaiDanhSach: 'cho_xac_nhan',
            donGia: null,
            giaTri: null,
          }),
        ),
      ).toEqual(['da_het_han', 'danh_sach_chua_xac_nhan', 'chua_co_don_gia']);
    });

    it('đã nộp + hết hạn → chỉ da_nop (X5 trước hạn)', () => {
      expect(
        ma(
          nguCanh({
            trangThaiHopDong: 'da_nop',
            hanHieuLuc: HAN,
            now: new Date('2026-12-06T01:00:00Z'),
          }),
        ),
      ).toEqual(['da_nop']);
    });
  });

  it.each(['cho_xac_nhan', 'bao_sai_lech'] as const)(
    'danh sách %s → danh_sach_chua_xac_nhan',
    (trangThaiDanhSach) => {
      expect(lyDoChanNop(nguCanh({ trangThaiDanhSach }))).toEqual([
        {
          ma: 'danh_sach_chua_xac_nhan',
          thong_diep: 'Danh sách chưa được xác nhận',
        },
      ]);
    },
  );

  it('chưa có đơn giá → chua_co_don_gia, giá trị null nên không xét Phần 4', () => {
    expect(
      lyDoChanNop(
        nguCanh({ donGia: null, giaTri: null, qdTu: null, qdDen: null }),
      ),
    ).toEqual([
      {
        ma: 'chua_co_don_gia',
        thong_diep:
          'Đợt chưa có đơn giá — chờ Trường Đại học Sư phạm Thành phố Hồ Chí Minh cập nhật',
      },
    ]);
  });

  it('hồ sơ thiếu 2 mục → ho_so_chua_du kèm số mục', () => {
    expect(
      lyDoChanNop(
        nguCanh({ hoSo: { ...HO_SO_DU, ma_qhns: null, kt_sdt: '12' } }),
      ),
    ).toEqual([
      { ma: 'ho_so_chua_du', thong_diep: 'Hồ sơ đơn vị còn thiếu 2 mục' },
    ]);
  });

  it('chưa khai hồ sơ (null) → thiếu đủ 25 mục bắt buộc', () => {
    expect(lyDoChanNop(nguCanh({ hoSo: null }))).toEqual([
      { ma: 'ho_so_chua_du', thong_diep: 'Hồ sơ đơn vị còn thiếu 25 mục' },
    ]);
  });

  it('điểm học trực tiếp (tick trong hồ sơ), thiếu 1 mục hậu cần → ho_so_chua_du 1 mục', () => {
    const hoSo = {
      ...HO_SO_DU,
      ...HAU_CAN,
      di_chuyen: '  ',
      diem_hoc_truc_tiep: true,
    };
    expect(lyDoChanNop(nguCanh({ hoSo }))).toEqual([
      { ma: 'ho_so_chua_du', thong_diep: 'Hồ sơ đơn vị còn thiếu 1 mục' },
    ]);
  });

  it('điểm học trực tiếp, đủ hậu cần → nộp được; không tick → không xét hậu cần', () => {
    expect(
      ma(
        nguCanh({
          hoSo: { ...HO_SO_DU, ...HAU_CAN, diem_hoc_truc_tiep: true },
        }),
      ),
    ).toEqual([]);
    expect(ma(nguCanh({ hoSo: { ...HO_SO_DU, di_chuyen: null } }))).toEqual([]);
  });

  it.each([
    ['thiếu người nhận', { nguoi_nhan: null }],
    ['thiếu SĐT', { sdt_nguoi_nhan: null }],
    ['SĐT sai', { sdt_nguoi_nhan: '1900000000' }],
    ['thiếu địa chỉ', { dia_chi_nhan: '   ' }],
  ])('người nhận trong hồ sơ %s → ho_so_chua_du', (_, sua) => {
    expect(lyDoChanNop(nguCanh({ hoSo: { ...HO_SO_DU, ...sua } }))).toEqual([
      { ma: 'ho_so_chua_du', thong_diep: 'Hồ sơ đơn vị còn thiếu 1 mục' },
    ]);
  });

  it('≥ ngưỡng, thiếu số QĐ → thieu_so_qd', () => {
    expect(
      lyDoChanNop(
        nguCanh({
          ...PHAN_4_DU,
          phan4: { so_qd: null, ngay_qd: '2026-11-15' },
        }),
      ),
    ).toEqual([
      {
        ma: 'thieu_so_qd',
        thong_diep: 'Hợp đồng từ 50.000.000 đ cần số QĐ chỉ định thầu',
      },
    ]);
  });

  it('≥ ngưỡng, thiếu ngày QĐ → thieu_ngay_qd', () => {
    expect(
      lyDoChanNop(
        nguCanh({ ...PHAN_4_DU, phan4: { so_qd: '12/QĐ', ngay_qd: null } }),
      ),
    ).toEqual([
      {
        ma: 'thieu_ngay_qd',
        thong_diep: 'Hợp đồng từ 50.000.000 đ cần ngày QĐ chỉ định thầu',
      },
    ]);
  });

  it('≥ ngưỡng, đợt chưa cấu hình khoảng ngày QĐ → dot_chua_cau_hinh_ngay_qd', () => {
    expect(
      lyDoChanNop(nguCanh({ ...PHAN_4_DU, qdTu: null, qdDen: null })),
    ).toEqual([
      {
        ma: 'dot_chua_cau_hinh_ngay_qd',
        thong_diep:
          'Đợt chưa cấu hình khoảng ngày QĐ — chờ Trường Đại học Sư phạm Thành phố Hồ Chí Minh',
      },
    ]);
  });

  it.each([
    ['2026-11-01', true],
    ['2026-11-30', true],
    ['2026-10-31', false],
    ['2026-12-01', false],
  ])('ngày QĐ %s (khoảng 01/11–30/11) → nộp được: %s', (ngay_qd, duoc) => {
    const ld = lyDoChanNop(
      nguCanh({ ...PHAN_4_DU, phan4: { so_qd: '12/QĐ', ngay_qd } }),
    );
    expect(ld).toEqual(
      duoc
        ? []
        : [
            {
              ma: 'ngay_qd_ngoai_khoang',
              thong_diep: 'Ngày QĐ phải từ 01/11/2026 đến 30/11/2026',
            },
          ],
    );
  });

  it('biên: 50.000.000 thiếu Phần 4 → chặn; 49.999.999 thiếu Phần 4 → nộp được', () => {
    expect(ma(nguCanh({ giaTri: 50_000_000, donGia: 50_000_000 }))).toEqual([
      'thieu_so_qd',
      'thieu_ngay_qd',
    ]);
    expect(ma(nguCanh({ giaTri: 49_999_999, donGia: 49_999_999 }))).toEqual([]);
  });

  it('nhiều lý do → đúng thứ tự hiển thị', () => {
    expect(
      ma(
        nguCanh({
          trangThaiDanhSach: 'cho_xac_nhan',
          hoSo: null,
          giaTri: 60_000_000,
          qdTu: null,
          qdDen: null,
          phan4: { so_qd: null, ngay_qd: null },
        }),
      ),
    ).toEqual([
      'danh_sach_chua_xac_nhan',
      'ho_so_chua_du',
      'thieu_so_qd',
      'thieu_ngay_qd',
      'dot_chua_cau_hinh_ngay_qd',
    ]);
  });
});
