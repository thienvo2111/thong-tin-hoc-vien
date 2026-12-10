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
  docBangHoaDon,
  khopTruong,
} from './hoa-don-sheet';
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
  fkey: string | null;
  ngay: string | null;
  san_pham: string;
  so_luong: number | null;
  don_gia: number | null;
  tong_cong: number | null;
  link_nhap: string | null;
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
  ma_truong: string | null;
  ly_do: string;
}

export interface KiemTraHoaDon {
  bat: boolean;
  cap_nhat_luc: string | null;
  /** Lỗi đọc sheet (mạng / quyền / file khóa) — null nếu đọc được. */
  loi: string | null;
  cot_thieu: string[];
  tong_dong: number;
  so_khop: number;
  khong_khop: DongLech[];
  /** Khớp trường nhưng chưa có link nháp hợp lệ (trường thấy hóa đơn, không có nút xem). */
  thieu_link: DongLech[];
}

const KHONG_CO_LINK =
  'Chưa có link hóa đơn nháp, hoặc link không phải drive.google.com';

function hienThi(d: DongHoaDon): HoaDonHienThi {
  return {
    fkey: d.fkey,
    ngay: d.ngay,
    san_pham: d.san_pham,
    so_luong: d.so_luong,
    don_gia: d.don_gia,
    tong_cong: d.tong_cong,
    link_nhap: d.link_nhap,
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
    const dv = await this.prisma.don_vi_cong_tac.findUnique({
      where: { id: user.don_vi_id },
      select: {
        id: true,
        ten_don_vi: true,
        ma_don_vi: true,
        ho_so_don_vi: { select: { ma_qhns: true } },
      },
    });
    const hoa_don: HoaDonHienThi[] = [];
    if (dv?.ma_don_vi) {
      const theoMa = new Map([[dv.ma_don_vi.toUpperCase(), truongDeKhop(dv)]]);
      for (const d of bo.bang.dong) {
        const k = khopTruong(d, theoMa);
        if ('don_vi_id' in k && k.don_vi_id === dv.id) {
          hoa_don.push(hienThi(d));
        }
      }
    }
    hoa_don.sort((a, b) => (b.ngay ?? '').localeCompare(a.ngay ?? ''));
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
    const ma = [
      ...new Set(dong.flatMap((d) => (d.ma_truong ? [d.ma_truong] : []))),
    ];
    const dsDv = ma.length
      ? await this.prisma.don_vi_cong_tac.findMany({
          where: {
            ma_don_vi: {
              in: [...new Set(ma.flatMap((m) => [m, m.toUpperCase()]))],
            },
          },
          select: {
            id: true,
            ten_don_vi: true,
            ma_don_vi: true,
            ho_so_don_vi: { select: { ma_qhns: true } },
          },
        })
      : [];
    const theoMa = new Map(
      dsDv.map((dv) => [
        (dv.ma_don_vi as string).toUpperCase(),
        truongDeKhop(dv),
      ]),
    );
    const kq: KiemTraHoaDon = {
      ...rong,
      cap_nhat_luc: bo.luc.toISOString(),
      cot_thieu,
      tong_dong: dong.length,
    };
    for (const d of dong) {
      const k = khopTruong(d, theoMa);
      const goc = {
        dong: d.dong,
        ten_khach_hang: d.ten_khach_hang,
        ma_truong: d.ma_truong,
      };
      if ('ly_do' in k) {
        kq.khong_khop.push({ ...goc, ly_do: k.ly_do });
        continue;
      }
      kq.so_khop++;
      if (!d.link_nhap) kq.thieu_link.push({ ...goc, ly_do: KHONG_CO_LINK });
    }
    return kq;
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
