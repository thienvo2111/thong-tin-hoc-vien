// Issue #63 / ADR 0015 M4, U2, X4: quy tắc thuần (không DB) của Hồ sơ đơn vị.
// Bộ trường theo prototype #48 (Google Form NLS An Giang 2026). Frontend có bản
// sao y hệt ở frontend/src/lib/hoSoDonVi.ts — sửa ở đây thì sửa cả bên đó.

export type NhomHoSo =
  'don_vi' | 'thanh_toan' | 'ht_kt' | 'nguoi_nhan' | 'hau_can';

export const NHOM_HO_SO: readonly { ma: NhomHoSo; ten: string }[] = [
  { ma: 'don_vi', ten: 'Thông tin đơn vị' },
  { ma: 'thanh_toan', ten: 'Thông tin thanh toán' },
  { ma: 'ht_kt', ten: 'Hiệu trưởng và kế toán (nhận kinh phí hỗ trợ)' },
  {
    ma: 'nguoi_nhan',
    ten: 'Thông tin Thầy/Cô phụ trách nhận bản giấy hợp đồng hoặc tài liệu học tập khi Trường ĐHSP TP.HCM gửi xuống Trường',
  },
  {
    ma: 'hau_can',
    ten: 'Trường ĐHSP TP.HCM nhờ Trường cung cấp một số thông tin về việc tổ chức lớp học trực tiếp (chỉ chọn nếu Trường có tổ chức học trực tiếp)',
  },
];

export type DinhDangTruong = 'mst' | 'qhns' | 'sdt' | 'email' | 'stk' | 'cccd';

export interface DinhNghiaTruong {
  ma: string;
  nhom: NhomHoSo;
  nhan: string;
  goi_y?: string;
  bat_buoc: boolean;
  kieu: 'text' | 'textarea';
  toi_da: number;
  dinh_dang?: DinhDangTruong;
}

export const TOI_DA_TEXT = 255;
export const TOI_DA_TEXTAREA = 2000;

function text<M extends string>(
  ma: M,
  nhom: NhomHoSo,
  nhan: string,
  them: Partial<Omit<DinhNghiaTruong, 'ma'>> = {},
): DinhNghiaTruong & { ma: M } {
  return {
    ma,
    nhom,
    nhan,
    bat_buoc: nhom !== 'hau_can',
    kieu: 'text',
    toi_da: TOI_DA_TEXT,
    ...them,
  };
}

function textarea<M extends string>(
  ma: M,
  nhom: NhomHoSo,
  nhan: string,
  them: Partial<Omit<DinhNghiaTruong, 'ma'>> = {},
): DinhNghiaTruong & { ma: M } {
  return text(ma, nhom, nhan, {
    kieu: 'textarea',
    toi_da: TOI_DA_TEXTAREA,
    ...them,
  });
}

/**
 * Thứ tự = thứ tự hiển thị trên form. Phần 1, 2, 5 và người nhận (trừ ghi chú) bắt buộc để "đủ";
 * hậu cần chỉ bắt buộc khi Trường là điểm học trực tiếp (xem batBuocVoi).
 */
export const TRUONG_HO_SO = [
  text('ten_truong', 'don_vi', 'Tên trường', {
    goi_y: 'Ghi đúng tên để đi kho bạc',
  }),
  text('dia_chi', 'don_vi', 'Địa chỉ'),
  text('ma_so_thue', 'don_vi', 'Mã số thuế', {
    goi_y: '10 số hoặc 13 số có gạch nối',
    dinh_dang: 'mst',
  }),
  text('nguoi_dai_dien', 'don_vi', 'Người đại diện trên hợp đồng'),
  text('sdt_dai_dien', 'don_vi', 'SĐT người đại diện', { dinh_dang: 'sdt' }),
  text('email_hoa_don', 'don_vi', 'Email nhận hóa đơn', {
    dinh_dang: 'email',
  }),
  text('so_tai_khoan', 'thanh_toan', 'Số tài khoản', { dinh_dang: 'stk' }),
  text('ngan_hang', 'thanh_toan', 'Ngân hàng'),
  text('chi_nhanh', 'thanh_toan', 'Chi nhánh'),
  text('kho_bac', 'thanh_toan', 'Kho bạc'),
  text('mst_kho_bac', 'thanh_toan', 'MST đăng ký tại Kho bạc', {
    dinh_dang: 'mst',
  }),
  text('ma_qhns', 'thanh_toan', 'Mã QHNS', {
    goi_y: 'Đúng 7 chữ số',
    dinh_dang: 'qhns',
  }),
  text('ma_nguon', 'thanh_toan', 'Mã nguồn'),
  text('ht_ho_ten', 'ht_kt', 'Họ tên Hiệu trưởng'),
  text('ht_mst', 'ht_kt', 'MST Hiệu trưởng (số CCCD)', { dinh_dang: 'cccd' }),
  text('ht_so_tai_khoan', 'ht_kt', 'STK Hiệu trưởng', { dinh_dang: 'stk' }),
  text('ht_ngan_hang', 'ht_kt', 'Ngân hàng – chi nhánh (HT)'),
  text('kt_ho_ten', 'ht_kt', 'Họ tên Kế toán'),
  text('kt_sdt', 'ht_kt', 'SĐT Kế toán', { dinh_dang: 'sdt' }),
  text('kt_mst', 'ht_kt', 'MST Kế toán (số CCCD)', { dinh_dang: 'cccd' }),
  text('kt_so_tai_khoan', 'ht_kt', 'STK Kế toán', { dinh_dang: 'stk' }),
  text('kt_ngan_hang', 'ht_kt', 'Ngân hàng – chi nhánh (KT)'),
  text('nguoi_nhan', 'nguoi_nhan', 'Người nhận'),
  text('sdt_nguoi_nhan', 'nguoi_nhan', 'SĐT người nhận', { dinh_dang: 'sdt' }),
  textarea('dia_chi_nhan', 'nguoi_nhan', 'Địa chỉ nhận', {
    goi_y: 'Số nhà, đường, ấp, xã/phường, tỉnh',
  }),
  textarea('ghi_chu_nhan', 'nguoi_nhan', 'Ghi chú', { bat_buoc: false }),
  text('dau_moi_csvc', 'hau_can', 'Đầu mối CSVC/kỹ thuật (họ tên, SĐT)'),
  textarea('muc_dap_ung_csvc', 'hau_can', 'Mức đáp ứng CSVC', {
    goi_y:
      'Nhờ Trường cung cấp thông tin mức đáp ứng cơ sở vật chất tổ chức học trực tiếp: phòng học có wifi, số lượng chỗ ngồi đáp ứng, âm thanh, ổ cắm điện cho HV sử dụng laptop, nếu không có ổ cắm điện, nhờ Trường thông tin đến GV chuẩn bị thêm khi tham gia lớp học.',
  }),
  textarea('luu_tru', 'hau_can', 'Lưu trú gần trường (kèm SĐT)', {
    goi_y: 'Nhờ Trường giới thiệu điểm lưu trú gần Trường gồm tên, SĐT',
  }),
  textarea('di_chuyen', 'hau_can', 'Di chuyển từ TP.HCM (kèm SĐT)', {
    goi_y:
      'Nhờ Trường giới thiệu phương tiện di chuyển đến Trường gồm tên, SĐT',
  }),
];

export type TruongHoSo = (typeof TRUONG_HO_SO)[number]['ma'];

export const TEN_TRUONG_HO_SO: readonly TruongHoSo[] = TRUONG_HO_SO.map(
  (t) => t.ma,
);

/** Cờ "Trường là điểm học trực tiếp" — bật thì 4 mục hậu cần bắt buộc. */
export const CO_DIEM_HOC = 'diem_hoc_truc_tiep';

/** Một hồ sơ đầy đủ khóa; giá trị null = chưa khai. */
export type HoSoDonViDuLieu = Record<TruongHoSo, string | null> & {
  diem_hoc_truc_tiep: boolean;
};
export type HoSoDauVao = Partial<
  Record<TruongHoSo, string | null | undefined>
> & { diem_hoc_truc_tiep?: boolean | null };
/** Khóa hồ sơ ghi nhật ký thay đổi: các ô chữ + cờ điểm học. */
export type KhoaHoSo = TruongHoSo | typeof CO_DIEM_HOC;

/** Hậu cần bắt buộc khi (và chỉ khi) Trường là điểm học trực tiếp. */
export function batBuocVoi(
  t: Pick<DinhNghiaTruong, 'bat_buoc' | 'nhom'>,
  diemHocTrucTiep: boolean | null | undefined,
): boolean {
  return t.bat_buoc || (t.nhom === 'hau_can' && diemHocTrucTiep === true);
}

export const LOI_MST = 'Mã số thuế gồm 10 số, hoặc dạng 0123456789-001';
export const LOI_QHNS = 'Mã QHNS gồm đúng 7 chữ số';
export const LOI_SDT = 'SĐT gồm 10 số, bắt đầu bằng 0';
export const LOI_EMAIL = 'Email không hợp lệ';
export const LOI_STK =
  'Số tài khoản chỉ gồm chữ số (có thể có dấu chấm, gạch nối), từ 6 đến 25 chữ số';
/** MST cá nhân của Hiệu trưởng / Kế toán = số CCCD. */
export const LOI_CCCD = 'MST (số CCCD) gồm đúng 12 chữ số';
export const LOI_TRUONG_LA = 'Trường không hợp lệ';
export const LOI_KIEU = 'Phải là chuỗi ký tự';
export const LOI_CO_DIEM_HOC = 'Phải là true hoặc false';
export const loiDoDai = (toiDa: number) => `Tối đa ${toiDa} ký tự`;

/** SĐT 10 số bắt đầu bằng 0 — dùng chung hồ sơ đơn vị và Phần 3 hợp đồng (issue #64). */
export const MAU_SDT = /^0\d{9}$/;

/**
 * STK: nhóm chữ số ngăn bởi dấu chấm / gạch nối (tài khoản Kho bạc có dấu chấm), tổng 6–25 chữ số.
 * Khoảng trắng bỏ trước khi kiểm (chuanHoaHoSo, và cả giá trị cũ trong DB ở kiemTraHoSo).
 */
export const MAU_STK = /^(?=(?:\D*\d){6,25}\D*$)\d+(?:[.-]\d+)*$/;
const boKhoangTrang = (v: string) => v.replace(/\s/g, '');

const MAU: Record<DinhDangTruong, { mau: RegExp; loi: string }> = {
  mst: { mau: /^\d{10}(-\d{3})?$/, loi: LOI_MST },
  qhns: { mau: /^\d{7}$/, loi: LOI_QHNS },
  sdt: { mau: MAU_SDT, loi: LOI_SDT },
  email: { mau: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, loi: LOI_EMAIL },
  stk: { mau: MAU_STK, loi: LOI_STK },
  cccd: { mau: /^\d{12}$/, loi: LOI_CCCD },
};

/** STK và MST cá nhân (CCCD): bỏ mọi khoảng trắng trước khi lưu/kiểm. */
const boKhoangTrangKhiKiem = (t: DinhNghiaTruong) =>
  t.dinh_dang === 'stk' || t.dinh_dang === 'cccd';

const DINH_NGHIA = new Map<string, DinhNghiaTruong>(
  TRUONG_HO_SO.map((t) => [t.ma, t]),
);

export function laTruongHoSo(ten: string): ten is TruongHoSo {
  return DINH_NGHIA.has(ten);
}

/** 1 ô chữ: trim (+ NFC); '' / không phải chuỗi → null; SĐT bỏ dấu cách/dấu chấm. Dùng chung với hợp đồng. */
export function chuanHoaChuoi(tho: unknown, laSdt = false): string | null {
  let v = typeof tho === 'string' ? tho.normalize('NFC').trim() : '';
  if (laSdt) v = v.replace(/[\s.]/g, '');
  return v === '' ? null : v;
}

/** chuanHoaChuoi từng ô. Khóa vắng → null (PUT = thay toàn bộ). */
export function chuanHoaHoSo(input: HoSoDauVao): HoSoDonViDuLieu {
  const kq = {
    diem_hoc_truc_tiep: input.diem_hoc_truc_tiep === true,
  } as HoSoDonViDuLieu;
  for (const t of TRUONG_HO_SO) {
    const v = chuanHoaChuoi(input[t.ma], t.dinh_dang === 'sdt');
    kq[t.ma] = v !== null && boKhoangTrangKhiKiem(t) ? boKhoangTrang(v) : v;
  }
  return kq;
}

/** Lỗi định dạng/độ dài — chỉ xét ô CÓ giá trị (cho phép lưu nháp, X4). Đầu vào đã chuẩn hóa. */
export function kiemTraHoSo(hoSo: HoSoDauVao): {
  loi: Partial<Record<TruongHoSo, string>>;
} {
  const loi: Partial<Record<TruongHoSo, string>> = {};
  for (const t of TRUONG_HO_SO) {
    const v = hoSo[t.ma];
    if (v == null || v === '') continue;
    if (v.length > t.toi_da) {
      loi[t.ma] = loiDoDai(t.toi_da);
      continue;
    }
    const dd = t.dinh_dang ? MAU[t.dinh_dang] : null;
    const kiem = boKhoangTrangKhiKiem(t) ? boKhoangTrang(v) : v;
    if (dd && !dd.mau.test(kiem)) loi[t.ma] = dd.loi;
  }
  return { loi };
}

/** du = mọi ô bắt buộc có giá trị VÀ không ô nào sai định dạng. thieu theo thứ tự form. */
export function tinhTrangHoSo(hoSo: HoSoDauVao | null): {
  du: boolean;
  thieu: TruongHoSo[];
} {
  return tinhTrangTheo(TRUONG_HO_SO, hoSo ?? {});
}

/**
 * M5: tình trạng của BẢN CHỤP lúc nộp — chỉ xét các trường có khóa trong bản chụp. Bản chụp mới luôn đủ khóa
 * (layDuLieu); bản chụp nộp trước khi thêm trường (vd. ht_mst/kt_mst) không vì thế mà thành "thiếu".
 */
export function tinhTrangBanChup(banChup: HoSoDauVao): {
  du: boolean;
  thieu: TruongHoSo[];
} {
  return tinhTrangTheo(
    TRUONG_HO_SO.filter((t) => t.ma in banChup),
    banChup,
  );
}

function tinhTrangTheo(
  ds: readonly (DinhNghiaTruong & { ma: TruongHoSo })[],
  duLieu: HoSoDauVao,
): { du: boolean; thieu: TruongHoSo[] } {
  const { loi } = kiemTraHoSo(duLieu);
  const thieu = ds
    .filter((t) => {
      const v = duLieu[t.ma];
      const trong = v == null || v.trim() === '';
      const batBuoc = batBuocVoi(t, duLieu.diem_hoc_truc_tiep);
      return (batBuoc && trong) || loi[t.ma] !== undefined;
    })
    .map((t) => t.ma);
  return { du: thieu.length === 0, thieu };
}

export const DON_VI_TIEP_NHAN = 'Trường Đại học Sư phạm Thành phố Hồ Chí Minh';
export const NGAN_HANG_TIEP_NHAN =
  'Ngân hàng TMCP Đại Chúng Việt Nam (PVcomBank)';

/** U2: STK chuyển khoản cho HCMUE = 'HCMUE' + 7 số QHNS — suy ra, không lưu. */
export function stkChuyenKhoan(
  maQhns: string | null | undefined,
): string | null {
  const v = (maQhns ?? '').trim();
  return /^\d{7}$/.test(v) ? `HCMUE${v}` : null;
}

/**
 * Đọc thân PUT thô: mọi khóa phải là tên trường hồ sơ, giá trị là chuỗi hoặc null.
 * ValidationPipe toàn cục chỉ whitelist (bỏ im lặng khóa lạ) nên kiểm tra tường minh ở đây.
 */
export function docDauVaoHoSo(body: unknown): {
  duLieu: HoSoDauVao;
  loi: Record<string, string>;
} {
  const loi: Record<string, string> = {};
  const duLieu: HoSoDauVao = {};
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return { duLieu, loi: { body: 'Dữ liệu gửi lên phải là đối tượng JSON' } };
  }
  for (const [k, v] of Object.entries(body as Record<string, unknown>)) {
    if (k === CO_DIEM_HOC) {
      if (v !== null && v !== undefined && typeof v !== 'boolean') {
        loi[k] = LOI_CO_DIEM_HOC;
      } else duLieu.diem_hoc_truc_tiep = v as boolean | null | undefined;
    } else if (!laTruongHoSo(k)) {
      loi[k] = LOI_TRUONG_LA;
    } else if (v !== null && v !== undefined && typeof v !== 'string') {
      loi[k] = LOI_KIEU;
    } else {
      duLieu[k] = v as string | null | undefined;
    }
  }
  return { duLieu, loi };
}

/** Tên các trường khác nhau giữa 2 bản (đã chuẩn hóa) — chỉ TÊN, không bao giờ giá trị. */
export function truongThayDoi(
  cu: HoSoDauVao | null,
  moi: HoSoDonViDuLieu,
): KhoaHoSo[] {
  const doi: KhoaHoSo[] = TEN_TRUONG_HO_SO.filter(
    (t) => (cu?.[t] ?? null) !== moi[t],
  );
  if ((cu?.diem_hoc_truc_tiep ?? false) !== moi.diem_hoc_truc_tiep) {
    doi.push(CO_DIEM_HOC);
  }
  return doi;
}
