import {
  HttpException,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { readFileSync } from 'fs';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../../auth/interfaces/jwt-payload.interface';
import { ForbiddenAppException } from '../../common/exceptions/app.exceptions';
import {
  BangHoaDon,
  DongHoaDon,
  TruongDeKhop,
  chuanSoHopDong,
  docBangHoaDon,
  khopTruong,
} from './hoa-don-sheet';
import { soHopDong } from '../mau-hop-dong';
import {
  GoogleSheetsClient,
  docKhoaTaiKhoanDichVu,
} from './google-sheets.client';

// Hóa đơn của Phòng KHTC đọc thẳng từ Google Sheet (tài khoản dịch vụ, chỉ đọc) — không lưu DB. Trường xem hóa đơn
// của CHÍNH MÌNH (đơn vị trong token); Quản trị xem kết quả khớp + dòng lệch để KHTC sửa sheet.

/** Nguồn bảng giá trị (dòng 1 = tiêu đề). e2e thay bằng nguồn giả qua token này. */
export interface NguonHoaDon {
  doc(): Promise<unknown[][]>;
}
export const NGUON_HOA_DON = Symbol('NGUON_HOA_DON');

/**
 * Từ biến môi trường: HOA_DON_SHEET_ID + GOOGLE_SA_KEY_FILE (đường dẫn file khóa JSON) — thiếu 1 trong 2 → null (tắt).
 * HOA_DON_SHEET_RANGE mặc định "VNPT" (cả tab). File khóa đọc lúc cần (thiếu file → lỗi báo Quản trị, app vẫn chạy).
 */
export function taoNguonHoaDonTuEnv(
  env: NodeJS.ProcessEnv = process.env,
): NguonHoaDon | null {
  const sheetId = env.HOA_DON_SHEET_ID?.trim();
  const fileKhoa = env.GOOGLE_SA_KEY_FILE?.trim();
  if (!sheetId || !fileKhoa) return null;
  const vung = env.HOA_DON_SHEET_RANGE?.trim() || 'VNPT';
  let client: GoogleSheetsClient | null = null;
  return {
    doc: async () => {
      client ??= new GoogleSheetsClient(
        docKhoaTaiKhoanDichVu(readFileSync(fileKhoa, 'utf8')),
      );
      return client.docVung(sheetId, vung);
    },
  };
}

export class HoaDonChuaDocDuocException extends HttpException {
  constructor() {
    super(
      {
        error: {
          code: 'HOA_DON_CHUA_DOC_DUOC',
          message: 'Chưa đọc được bảng hóa đơn, vui lòng thử lại sau.',
        },
      },
      503,
    );
  }
}

export interface HoaDonHienThi {
  /** Trường có nhiều hợp đồng, 1 hợp đồng có thể nhiều hóa đơn → giao diện gom theo số này. */
  so_hop_dong: string | null;
  fkey: string | null;
  ngay: string | null;
  san_pham: string;
  so_luong: number | null;
  don_gia: number | null;
  tong_cong: number | null;
  link_nhap: string | null;
  /** Hóa đơn chính thức (VNPT). */
  link_that: string | null;
}

export interface HoaDonCuaTruong {
  /** false = máy chủ chưa cấu hình đọc sheet → giao diện ẩn thẻ. */
  bat: boolean;
  /** Lúc đọc sheet (ISO) của dữ liệu đang trả. */
  cap_nhat_luc: string | null;
  hoa_don: HoaDonHienThi[];
}

export interface DongLech {
  dong: number;
  ten_khach_hang: string;
  so_hop_dong: string | null;
  ly_do: string;
}

/** Hợp đồng có từ 2 hóa đơn — Quản trị đối chiếu (bổ sung thật hay KHTC nhập trùng). */
export interface HopDongNhieuHoaDon {
  so_hop_dong: string;
  ten_khach_hang: string;
  so_hoa_don: number;
  tong_cong: number;
}

export interface KiemTraHoaDon {
  bat: boolean;
  cap_nhat_luc: string | null;
  /** Lỗi đọc sheet (mạng / quyền / file khóa) — null nếu đọc được. */
  loi: string | null;
  cot_thieu: string[];
  tong_dong: number;
  so_khop: number;
  /** Trong số dòng khớp: đã có hóa đơn chính thức. */
  so_chinh_thuc: number;
  nhieu_hoa_don: HopDongNhieuHoaDon[];
  khong_khop: DongLech[];
  /** Khớp trường nhưng chưa có link hợp lệ nào (trường thấy hóa đơn, không có nút xem). */
  thieu_link: DongLech[];
}

const KHONG_CO_LINK =
  'Chưa có link, hoặc link không thuộc vnpt-invoice.com.vn (chính thức) / drive.google.com (nháp)';

function hienThi(d: DongHoaDon): HoaDonHienThi {
  return {
    so_hop_dong: d.so_hop_dong,
    fkey: d.fkey,
    ngay: d.ngay,
    san_pham: d.san_pham,
    so_luong: d.so_luong,
    don_gia: d.don_gia,
    tong_cong: d.tong_cong,
    link_nhap: d.link_nhap,
    link_that: d.link_that,
  };
}

@Injectable()
export class HoaDonService {
  private readonly logger = new Logger(HoaDonService.name);
  private readonly ttlMs: number;
  private bo: { luc: Date; bang: BangHoaDon } | null = null;
  private dangDoc: Promise<{ luc: Date; bang: BangHoaDon }> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(NGUON_HOA_DON)
    private readonly nguon: NguonHoaDon | null,
  ) {
    const giay = Number(process.env.HOA_DON_CACHE_GIAY);
    this.ttlMs = (Number.isFinite(giay) && giay >= 0 ? giay : 300) * 1000;
  }

  async cuaTruong(user: AuthenticatedUser): Promise<HoaDonCuaTruong> {
    if (!user.don_vi_id) {
      throw new ForbiddenAppException(
        'Tài khoản trường chưa gắn đơn vị — liên hệ Trường Đại học Sư phạm Thành phố Hồ Chí Minh để được gắn trường',
      );
    }
    if (!this.nguon) return { bat: false, cap_nhat_luc: null, hoa_don: [] };
    let bo: { luc: Date; bang: BangHoaDon };
    try {
      bo = await this.layBang(false);
    } catch {
      throw new HoaDonChuaDocDuocException();
    }
    const theoSo = await this.theoSoHopDong(bo.bang.dong);
    const hoa_don = bo.bang.dong
      .filter((d) => {
        const k = khopTruong(d, theoSo);
        return 'don_vi_id' in k && k.don_vi_id === user.don_vi_id;
      })
      .sort(theoHopDongRoiNgay)
      .map(hienThi);
    return { bat: true, cap_nhat_luc: bo.luc.toISOString(), hoa_don };
  }

  /** Quản trị: đọc (lamMoi → bỏ qua bộ đệm) và báo dòng khớp / lệch. Lỗi đọc trả trong `loi`, không ném. */
  async kiemTra(lamMoi: boolean): Promise<KiemTraHoaDon> {
    const rong: KiemTraHoaDon = {
      bat: !!this.nguon,
      cap_nhat_luc: null,
      loi: null,
      cot_thieu: [],
      tong_dong: 0,
      so_khop: 0,
      so_chinh_thuc: 0,
      nhieu_hoa_don: [],
      khong_khop: [],
      thieu_link: [],
    };
    if (!this.nguon) return rong;
    let bo: { luc: Date; bang: BangHoaDon };
    try {
      bo = await this.layBang(lamMoi);
    } catch (e) {
      return { ...rong, loi: e instanceof Error ? e.message : String(e) };
    }
    const { dong, cot_thieu } = bo.bang;
    const theoSo = await this.theoSoHopDong(dong);
    const kq: KiemTraHoaDon = {
      ...rong,
      cap_nhat_luc: bo.luc.toISOString(),
      cot_thieu,
      tong_dong: dong.length,
    };
    const theoHopDong = new Map<string, HopDongNhieuHoaDon>();
    for (const d of dong) {
      const k = khopTruong(d, theoSo);
      const goc = {
        dong: d.dong,
        ten_khach_hang: d.ten_khach_hang,
        so_hop_dong: d.so_hop_dong,
      };
      if ('ly_do' in k) {
        kq.khong_khop.push({ ...goc, ly_do: k.ly_do });
        continue;
      }
      kq.so_khop++;
      if (d.link_that) kq.so_chinh_thuc++;
      else if (!d.link_nhap) {
        kq.thieu_link.push({ ...goc, ly_do: KHONG_CO_LINK });
      }
      // Cùng số ở 2 đợt là 2 hợp đồng của 2 trường → khóa gồm cả trường.
      const so = d.so_hop_dong as string;
      const khoa = `${k.don_vi_id}|${chuanSoHopDong(so)}`;
      const h = theoHopDong.get(khoa) ?? {
        so_hop_dong: so,
        ten_khach_hang: d.ten_khach_hang,
        so_hoa_don: 0,
        tong_cong: 0,
      };
      h.so_hoa_don++;
      h.tong_cong += d.tong_cong ?? 0;
      theoHopDong.set(khoa, h);
    }
    kq.nhieu_hoa_don = [...theoHopDong.values()].filter(
      (h) => h.so_hoa_don > 1,
    );
    return kq;
  }

  /**
   * Số hợp đồng (chuẩn hóa) → các trường có hợp đồng mang số đó. Số = soHopDong(chương trình đợt, stt) — cùng
   * nguồn với mẫu Word và Excel KHTC. Chỉ tải hợp đồng có stt xuất hiện trong sheet.
   */
  private async theoSoHopDong(
    dong: readonly DongHoaDon[],
  ): Promise<Map<string, TruongDeKhop[]>> {
    const stt = [
      ...new Set(
        dong.flatMap((d) => {
          const m = /^\d+\.(\d{1,6})\//.exec(d.so_hop_dong ?? '');
          return m ? [Number(m[1])] : [];
        }),
      ),
    ];
    const theoSo = new Map<string, TruongDeKhop[]>();
    if (!stt.length) return theoSo;
    const ds = await this.prisma.hop_dong_boi_duong.findMany({
      where: { stt_hop_dong: { in: stt } },
      select: {
        stt_hop_dong: true,
        dot_trien_khai: { select: { chuong_trinh: true } },
        don_vi: {
          select: {
            id: true,
            ten_don_vi: true,
            ma_don_vi: true,
            ho_so_don_vi: { select: { ma_qhns: true } },
          },
        },
      },
    });
    for (const h of ds) {
      const so = soHopDong(h.dot_trien_khai.chuong_trinh, h.stt_hop_dong)
        .so_hop_dong as string;
      const khoa = chuanSoHopDong(so);
      theoSo.set(khoa, [...(theoSo.get(khoa) ?? []), truongDeKhop(h.don_vi)]);
    }
    return theoSo;
  }

  /** Bộ đệm theo ttl; 1 lượt đọc cùng lúc. Đọc lỗi mà còn bản cũ (không ép làm mới) → dùng bản cũ. */
  private async layBang(lamMoi: boolean) {
    const now = Date.now();
    if (!lamMoi && this.bo && now - this.bo.luc.getTime() < this.ttlMs) {
      return this.bo;
    }
    this.dangDoc ??= (async () => {
      const values = await (this.nguon as NguonHoaDon).doc();
      return { luc: new Date(), bang: docBangHoaDon(values) };
    })().finally(() => {
      this.dangDoc = null;
    });
    try {
      this.bo = await this.dangDoc;
      return this.bo;
    } catch (e) {
      this.logger.warn(
        `Không đọc được sheet hóa đơn: ${e instanceof Error ? e.message : String(e)}`,
      );
      if (this.bo && !lamMoi) return this.bo;
      throw e;
    }
  }
}

/** Theo số hợp đồng, rồi hóa đơn lập trước đứng trước (chưa có ngày → cuối), rồi thứ tự trên sheet. */
function theoHopDongRoiNgay(a: DongHoaDon, b: DongHoaDon): number {
  return (
    (a.so_hop_dong ?? '').localeCompare(b.so_hop_dong ?? '', 'vi', {
      numeric: true,
    }) ||
    (a.ngay ?? '9999').localeCompare(b.ngay ?? '9999') ||
    a.dong - b.dong
  );
}

function truongDeKhop(dv: {
  id: string;
  ten_don_vi: string;
  ma_don_vi: string | null;
  ho_so_don_vi: { ma_qhns: string | null } | null;
}): TruongDeKhop {
  return {
    id: dv.id,
    ten: dv.ten_don_vi,
    ma: dv.ma_don_vi ?? '',
    qhns: dv.ho_so_don_vi?.ma_qhns ?? null,
  };
}
