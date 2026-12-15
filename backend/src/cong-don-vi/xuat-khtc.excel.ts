import * as ExcelJS from 'exceljs';
import {
  COT_CHI_HO_TRO_KHTC,
  COT_GIAO_VIEN_KHTC,
  COT_HOP_DONG_KHTC,
  CotKhtc,
  GiaTriO,
  KieuCot,
  NhomKhtc,
  TEN_SHEET_CHI_HO_TRO,
  TEN_SHEET_GIAO_VIEN,
  TEN_SHEET_GIAO_VIEN_CHUA,
  TEN_SHEET_HOP_DONG,
  TEN_SHEET_HOP_DONG_CHUA,
  TONG_CONG,
  dongChiHoTroKhtc,
  dongGiaoVienKhtc,
  dongHopDongKhtc,
  sapXepHopDong,
} from './xuat-khtc';

// Issue #67 / ADR 0015 O1, O4: file Excel cho Phòng KHTC — 3 sheet đã nộp + 2 sheet chưa hoàn tất. Có STK cá nhân (đầy đủ) → controller trả
// no-store, service ghi nhật ký mỗi lần xuất.

const DINH_DANG: Partial<Record<KieuCot, string>> = {
  ma: '@',
  ngay: 'dd/mm/yyyy',
  ngay_gio: 'dd/mm/yyyy hh:mm:ss',
  suat: '#,##0.0',
  tien: '#,##0',
};

const DO_RONG: Record<KieuCot, number> = {
  chu: 26,
  ma: 18,
  ngay: 12,
  ngay_gio: 20,
  so: 8,
  suat: 10,
  tien: 14,
};

/** Tiêu đề in đậm + cố định + lọc; định dạng cột theo kiểu; rồi các dòng. */
function themSheet(
  wb: ExcelJS.Workbook,
  ten: string,
  cot: readonly CotKhtc[],
  dong: GiaTriO[][],
): ExcelJS.Worksheet {
  const sheet = wb.addWorksheet(ten, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  sheet.addRow(cot.map((c) => c.nhan));
  sheet.getRow(1).font = { bold: true };
  cot.forEach((c, i) => {
    const col = sheet.getColumn(i + 1);
    col.width = DO_RONG[c.kieu];
    const fmt = DINH_DANG[c.kieu];
    if (fmt) col.numFmt = fmt;
  });
  for (const d of dong) sheet.addRow(d);
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: cot.length },
  };
  return sheet;
}

/** 2 sheet hợp đồng + giáo viên của 1 nhóm — cùng bố cục cột cho cả 2 nhóm. */
function themNhom(
  wb: ExcelJS.Workbook,
  [tenHopDong, tenGiaoVien]: readonly [string, string],
  nhom: NhomKhtc,
) {
  themSheet(
    wb,
    tenHopDong,
    COT_HOP_DONG_KHTC,
    sapXepHopDong(nhom.hopDong).map(dongHopDongKhtc),
  );
  themSheet(
    wb,
    tenGiaoVien,
    COT_GIAO_VIEN_KHTC,
    dongGiaoVienKhtc(nhom.giaoVien),
  );
}

export async function taoFileKhtc(
  daNop: NhomKhtc,
  chuaNop: NhomKhtc,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  themNhom(wb, [TEN_SHEET_HOP_DONG, TEN_SHEET_GIAO_VIEN], daNop);
  // Chi hỗ trợ: chỉ trường đã nộp (chưa nộp thì chưa chi).
  const chi = dongChiHoTroKhtc(daNop.hopDong);
  const sheetChi = themSheet(
    wb,
    TEN_SHEET_CHI_HO_TRO,
    COT_CHI_HO_TRO_KHTC,
    chi.dong,
  );
  // Dòng "Tổng cộng" chỉ khi có dòng chi (đợt chưa ai nộp → file chỉ có tiêu đề).
  if (chi.dong.length) {
    const tong: GiaTriO[] = COT_CHI_HO_TRO_KHTC.map(() => null);
    tong[0] = TONG_CONG;
    tong[tong.length - 1] = chi.tong;
    sheetChi.addRow(tong).font = { bold: true };
  }
  themNhom(wb, [TEN_SHEET_HOP_DONG_CHUA, TEN_SHEET_GIAO_VIEN_CHUA], chuaNop);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
