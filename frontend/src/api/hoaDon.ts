import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from './client';

// Hóa đơn đọc từ Google Sheet của Phòng KHTC (máy chủ đọc bằng tài khoản dịch vụ, bộ đệm vài phút).

export interface HoaDon {
  so_hop_dong: string | null;
  fkey: string | null;
  /** 'YYYY-MM-DD' */
  ngay: string | null;
  san_pham: string;
  so_luong: number | null;
  don_gia: number | null;
  tong_cong: number | null;
  /** Link Google Drive bản nháp (chỉ drive.google.com); null = chưa có file. */
  link_nhap: string | null;
  /** Link VNPT của hóa đơn chính thức; null = chưa phát hành. */
  link_that: string | null;
}

export interface HoaDonCuaTruong {
  /** false = máy chủ chưa cấu hình → ẩn thẻ. */
  bat: boolean;
  cap_nhat_luc: string | null;
  hoa_don: HoaDon[];
}

export interface DongLechHoaDon {
  dong: number;
  ten_khach_hang: string;
  so_hop_dong: string | null;
  ly_do: string;
}

export interface HopDongNhieuHoaDon {
  so_hop_dong: string;
  ten_khach_hang: string;
  so_hoa_don: number;
  tong_cong: number;
}

export interface KiemTraHoaDon {
  bat: boolean;
  cap_nhat_luc: string | null;
  loi: string | null;
  cot_thieu: string[];
  tong_dong: number;
  so_khop: number;
  /** Trong số dòng khớp: đã có hóa đơn chính thức. */
  so_chinh_thuc: number;
  nhieu_hoa_don: HopDongNhieuHoaDon[];
  khong_khop: DongLechHoaDon[];
  thieu_link: DongLechHoaDon[];
}

const URL_TRUONG = '/cong-don-vi/truong/hoa-don';
const URL_KIEM_TRA = '/cong-don-vi/hoa-don/kiem-tra';
const keyKiemTra = ['hoa-don', 'kiem-tra'] as const;

export function useHoaDonTruong() {
  return useQuery({
    queryKey: ['hoa-don', 'truong'],
    queryFn: () => apiFetch<HoaDonCuaTruong>(URL_TRUONG),
    retry: false,
  });
}

export function useKiemTraHoaDon() {
  return useQuery({ queryKey: keyKiemTra, queryFn: () => apiFetch<KiemTraHoaDon>(URL_KIEM_TRA) });
}

/** Đọc lại sheet ngay (bỏ qua bộ đệm máy chủ). */
export function useDocLaiHoaDon() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<KiemTraHoaDon>(`${URL_KIEM_TRA}?lam_moi=true`),
    onSuccess: (kq) => qc.setQueryData(keyKiemTra, kq),
  });
}
