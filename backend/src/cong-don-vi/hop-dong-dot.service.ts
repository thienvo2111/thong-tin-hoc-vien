import { Injectable } from '@nestjs/common';
import type {
  chuong_trinh_boi_duong,
  trang_thai_danh_sach_truong,
  trang_thai_hop_dong,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NhatKyService } from '../nhat-ky/nhat-ky.service';
import { NotFoundAppException } from '../common/exceptions/app.exceptions';
import { layDuLieu } from './ho-so-don-vi.service';
import { khoaSoHopDongDot, soLieuHopDong } from './hop-dong.service';
import { soHopDong } from './mau-hop-dong';
import { ngaySangChuoi, ngayVietNam } from './dot-trien-khai.service';
import { thongTinHan } from './han-nop';
import { quaHan } from './tien-do-dot';
import {
  hienTrongDot,
  thongTinNhanTuHoSo,
  tongSuat,
  type GiaiDoanThamGia,
} from './quy-tac-hop-dong';
import {
  DON_VI_TIEP_NHAN,
  HoSoDonViDuLieu,
  NGAN_HANG_TIEP_NHAN,
  stkChuyenKhoan,
} from './ho-so-don-vi.quy-tac';
import {
  BanChupKhtc,
  HopDongKhtc,
  NhomKhtc,
  cheStk,
  tenFileKhtc,
} from './xuat-khtc';
import { taoFileKhtc } from './xuat-khtc.excel';

export interface DotHopDong {
  id: string;
  ten: string;
  chuong_trinh: chuong_trinh_boi_duong;
  don_gia: number | null;
  han_nop: string;
  han_nop_ngay: string;
}

/** O4: 1 dòng danh sách hợp đồng của Quản trị — STK cá nhân CHỈ ở dạng đã che (tên thuộc tính *_che). */
export interface DongHopDongQuanTri {
  don_vi: { id: string; ma: string | null; ten: string };
  trang_thai_danh_sach: trang_thai_danh_sach_truong;
  trang_thai_hop_dong: trang_thai_hop_dong;
  nop_luc: string | null;
  so_nguoi: number;
  tong_suat: number;
  gia_tri: number | null;
  han_hieu_luc_ngay: string;
  qua_han: boolean;
  ht_ho_ten: string | null;
  ht_so_tai_khoan_che: string | null;
  kt_ho_ten: string | null;
  kt_so_tai_khoan_che: string | null;
}

export interface DanhSachHopDongDot {
  dot: DotHopDong;
  items: DongHopDongQuanTri[];
}

const KHONG_THAY_DOT = 'Không tìm thấy đợt triển khai';
const vi = (a: string, b: string) => a.localeCompare(b, 'vi');

// Issue #67 / ADR 0015 O1, O2, O4, P2: danh sách hợp đồng của 1 đợt (STK che) + file Excel cho Phòng KHTC
// (3 sheet hợp đồng đã nộp theo bản chụp lúc nộp + 2 sheet trường chưa nộp theo hồ sơ hiện tại). Chỉ Quản trị. Số truy vấn cố định.
@Injectable()
export class HopDongDotService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly nhatKy: NhatKyService,
  ) {}

  /** Mọi trường của đợt; đã nộp: số liệu + Phần 5 từ bản chụp; chưa nộp: trực tiếp + hồ sơ hiện tại. */
  async danhSach(dotId: string): Promise<DanhSachHopDongDot> {
    const d = await this.layDot(dotId);
    const theoDot = { dot_trien_khai_id: dotId };
    const [hopDong, soDong, hoSo] = await Promise.all([
      this.prisma.hop_dong_boi_duong.findMany({
        where: theoDot,
        include: {
          don_vi: { select: { id: true, ma_don_vi: true, ten_don_vi: true } },
        },
      }),
      this.prisma.danh_sach_tham_gia.groupBy({
        by: ['don_vi_id'],
        where: theoDot,
        _count: { _all: true },
        _sum: { ty_le_suat: true },
      }),
      this.prisma.ho_so_don_vi.findMany({
        where: { don_vi: { hop_dong_boi_duong: { some: theoDot } } },
      }),
    ]);
    const demDong = new Map(soDong.map((x) => [x.don_vi_id, x]));
    const hoSoTheo = new Map(hoSo.map((h) => [h.don_vi_id, layDuLieu(h)]));
    const now = new Date();
    const hien = hopDong.filter((h) =>
      hienTrongDot(
        demDong.get(h.don_vi_id)?._count._all ?? 0,
        h.trang_thai_hop_dong,
      ),
    );
    const items = hien.map((h): DongHopDongQuanTri => {
      const dem = demDong.get(h.don_vi_id);
      const sl = soLieuHopDong(h, {
        so_nguoi: dem?._count._all ?? 0,
        tong_suat: Number(dem?._sum.ty_le_suat ?? 0),
        don_gia: d.don_gia,
        hoSo: hoSoTheo.get(h.don_vi_id) ?? null,
      });
      const han = thongTinHan(d.han_nop, h.han_rieng, now);
      const hs = sl.hoSo;
      return {
        don_vi: {
          id: h.don_vi.id,
          ma: h.don_vi.ma_don_vi,
          ten: h.don_vi.ten_don_vi,
        },
        trang_thai_danh_sach: h.trang_thai_danh_sach,
        trang_thai_hop_dong: h.trang_thai_hop_dong,
        nop_luc: h.nop_luc ? h.nop_luc.toISOString() : null,
        so_nguoi: sl.so_nguoi,
        tong_suat: sl.tong_suat,
        gia_tri: sl.gia_tri,
        han_hieu_luc_ngay: han.han_hieu_luc_ngay,
        qua_han: quaHan(han.da_het_han, h.trang_thai_hop_dong),
        ht_ho_ten: hs?.ht_ho_ten ?? null,
        ht_so_tai_khoan_che: cheStk(hs?.ht_so_tai_khoan ?? null),
        kt_ho_ten: hs?.kt_ho_ten ?? null,
        kt_so_tai_khoan_che: cheStk(hs?.kt_so_tai_khoan ?? null),
      };
    });
    items.sort(
      (a, b) =>
        vi(a.don_vi.ten, b.don_vi.ten) ||
        a.don_vi.id.localeCompare(b.don_vi.id),
    );
    return { dot: this.dotPhanHoi(d), items };
  }

  /**
   * O1: Excel cho KHTC. Đã nộp (3 sheet đầu): hồ sơ từ ban_chup_ho_so, số liệu *_luc_nop, Phần 3–4 + điểm học từ
   * hop_dong. Chưa nộp (2 sheet cuối, bỏ trường 0 người): hồ sơ + danh sách hiện tại, giá trị tạm tính. O4: mỗi lần
   * xuất ghi nhật ký (không tên/STK).
   */
  async xuatKhtc(dotId: string) {
    const d = await this.layDot(dotId);
    const theoDot = { dot_trien_khai_id: dotId };
    const [hopDong, dong, hoSo] = await Promise.all([
      this.prisma.hop_dong_boi_duong.findMany({
        where: theoDot,
        include: {
          don_vi: { select: { id: true, ma_don_vi: true, ten_don_vi: true } },
        },
      }),
      this.prisma.danh_sach_tham_gia.findMany({
        where: theoDot,
        select: {
          don_vi_id: true,
          ho_ten: true,
          ngay_sinh: true,
          lop: true,
          giai_doan: true,
          ty_le_suat: true,
        },
      }),
      this.prisma.ho_so_don_vi.findMany({
        where: {
          don_vi: {
            hop_dong_boi_duong: {
              some: { ...theoDot, trang_thai_hop_dong: 'chua_nop' },
            },
          },
        },
      }),
    ]);
    const dongTheo = new Map<string, typeof dong>();
    for (const g of dong) {
      const ds = dongTheo.get(g.don_vi_id);
      if (ds) ds.push(g);
      else dongTheo.set(g.don_vi_id, [g]);
    }
    const hoSoTheo = new Map(hoSo.map((h) => [h.don_vi_id, layDuLieu(h)]));
    // Số hợp đồng khóa cố định: có trường đã nộp thì xuất Excel cũng cấp số (như lần tải mẫu đầu) để KHTC có đủ
    // số/ngày; chưa ai nộp thì chỉ hiện số đã cấp, không khóa số sớm.
    const stt = hopDong.some((h) => h.trang_thai_hop_dong === 'da_nop')
      ? await khoaSoHopDongDot(this.prisma, dotId)
      : new Map(hopDong.map((h) => [h.id, h.stt_hop_dong]));

    const nhom = (trangThai: trang_thai_hop_dong): NhomKhtc => {
      const cua = hopDong.filter(
        (h) =>
          h.trang_thai_hop_dong === trangThai &&
          hienTrongDot(dongTheo.get(h.don_vi_id)?.length ?? 0, trangThai),
      );
      return {
        hopDong: cua.map((h): HopDongKhtc => {
          const nguoi = dongTheo.get(h.don_vi_id) ?? [];
          const hs = hoSoTheo.get(h.don_vi_id) ?? null;
          const sl = soLieuHopDong(h, {
            so_nguoi: nguoi.length,
            tong_suat: tongSuat(
              nguoi.map((g) => ({ ty_le_suat: Number(g.ty_le_suat) })),
            ),
            don_gia: d.don_gia,
            hoSo: hs,
          });
          const daNop = trangThai === 'da_nop';
          return {
            ma_truong: h.don_vi.ma_don_vi,
            ten_don_vi: h.don_vi.ten_don_vi,
            trang_thai_hop_dong: trangThai,
            nop_luc: h.nop_luc,
            ban_chup: daNop
              ? ((h.ban_chup_ho_so ?? {}) as BanChupKhtc)
              : hoSoChuaNop(hs, h.don_vi.ten_don_vi),
            nguoi_nhan: h.nguoi_nhan,
            sdt_nguoi_nhan: h.sdt_nguoi_nhan,
            dia_chi_nhan: h.dia_chi_nhan,
            ghi_chu: h.ghi_chu,
            diem_hoc_truc_tiep: h.diem_hoc_truc_tiep,
            // Chưa nộp: Phần 3 + điểm học còn nằm ở hồ sơ (lúc Nộp mới chép sang hop_dong).
            ...(daNop ? {} : thongTinNhanTuHoSo(hs)),
            so_qd: h.so_qd,
            ngay_qd: ngaySangChuoi(h.ngay_qd),
            ...soHopDong(d.chuong_trinh, stt.get(h.id) ?? null),
            so_nguoi: sl.so_nguoi,
            tong_suat: sl.tong_suat,
            don_gia: sl.don_gia,
            gia_tri: sl.gia_tri,
          };
        }),
        giaoVien: cua.flatMap((h) =>
          (dongTheo.get(h.don_vi_id) ?? []).map((g) => ({
            ma_truong: h.don_vi.ma_don_vi,
            ten_truong: h.don_vi.ten_don_vi,
            ho_ten: g.ho_ten,
            ngay_sinh: ngaySangChuoi(g.ngay_sinh),
            lop: g.lop,
            giai_doan: g.giai_doan as GiaiDoanThamGia,
            ty_le_suat: Number(g.ty_le_suat),
          })),
        ),
      };
    };
    const daNop = nhom('da_nop');
    const chuaNop = nhom('chua_nop');
    const buffer = await taoFileKhtc(daNop, chuaNop);
    // Có STK cá nhân (Phần 5) → nhật ký mỗi lần xuất; chỉ số đếm — không tên, không STK.
    await this.nhatKy.ghi({
      hanh_dong: 'xuat_khtc_hop_dong',
      chi_tiet: {
        dot_trien_khai_id: d.id,
        so_hop_dong: daNop.hopDong.length,
        so_giao_vien: daNop.giaoVien.length,
        so_hop_dong_chua_nop: chuaNop.hopDong.length,
        so_giao_vien_chua_nop: chuaNop.giaoVien.length,
        co_stk_ca_nhan: true,
      },
    });
    return { buffer, tenFile: tenFileKhtc(d.ten, new Date()) };
  }

  private async layDot(dotId: string) {
    const d = await this.prisma.dot_trien_khai.findUnique({
      where: { id: dotId },
      select: {
        id: true,
        ten: true,
        chuong_trinh: true,
        don_gia: true,
        han_nop: true,
      },
    });
    if (!d) throw new NotFoundAppException(KHONG_THAY_DOT);
    return d;
  }

  private dotPhanHoi(d: Awaited<ReturnType<HopDongDotService['layDot']>>) {
    return {
      id: d.id,
      ten: d.ten,
      chuong_trinh: d.chuong_trinh,
      don_gia: d.don_gia,
      han_nop: d.han_nop.toISOString(),
      han_nop_ngay: ngayVietNam(d.han_nop),
    };
  }
}

/** Hồ sơ hiện tại dựng cùng dạng bản chụp (như lúc Nộp); chưa khai tên trường → tên đơn vị để KHTC nhận ra dòng. */
function hoSoChuaNop(
  hs: HoSoDonViDuLieu | null,
  tenDonVi: string,
): BanChupKhtc {
  return {
    ...hs,
    ten_truong: hs?.ten_truong || tenDonVi,
    stk_chuyen_khoan: stkChuyenKhoan(hs?.ma_qhns),
    don_vi_tiep_nhan: DON_VI_TIEP_NHAN,
    ngan_hang_tiep_nhan: NGAN_HANG_TIEP_NHAN,
  };
}
