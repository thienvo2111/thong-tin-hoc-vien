import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from './client';
import { danhSachKey } from './danhSachThamGia';
import type { BanChupDong, GiaTriDeNghi, LoaiDeNghi, TrangThaiDeNghi, YKienTruong } from './truongDanhSach';

// Issue #62 / ADR 0015 X2: hàng đợi đề nghị của trường — Quản trị Áp dụng / Từ chối.
export interface MucDeNghi {
  id: string;
  don_vi: { id: string; ten: string };
  loai: LoaiDeNghi;
  dong_id: string | null;
  /** Giá trị hiện tại của dòng; null khi thêm người hoặc dòng đã bị xóa. hoc_vien_id: dòng NLS (issue #69).
   * ma_moet (NLS) / ma_goc (HSG): mã để Quản trị tìm đúng người. */
  dong_hien_tai:
    | (BanChupDong & {
        y_kien_truong: YKienTruong | null;
        hoc_vien_id?: string | null;
        ma_moet?: string | null;
        ma_goc?: string | null;
      })
    | null;
  gia_tri: GiaTriDeNghi;
  gia_tri_cu: BanChupDong | null;
  ly_do: string | null;
  trang_thai: TrangThaiDeNghi;
  ly_do_tu_choi: string | null;
  gui_luc: string;
  gui_boi: { id: string; ho_ten: string; ten_dang_nhap: string };
  xu_ly_luc: string | null;
  xu_ly_boi: { id: string; ho_ten: string } | null;
  /** Dòng NLS: dấu hiệu học thật (điểm danh, lượt vào VLE, đăng nhập) — null/thiếu với dòng HSG. */
  tham_gia?: ThamGiaNls | null;
}

export interface ThamGiaNls {
  /** null = chưa có đăng ký học trong khóa của đợt. */
  diem_danh: {
    da_dien_ra: number;
    co_mat: number;
    vang: number;
    vang_co_phep: number;
    da_bao_vang: number;
    chua_diem_danh: number;
  } | null;
  so_lan_vao_vle: number;
  lan_vao_vle_gan_nhat: string | null;
  dang_nhap_lan_cuoi: string | null;
}

export interface HangDoiDeNghi {
  items: MucDeNghi[];
  /** Tổng đề nghị chờ của cả đợt (badge). */
  so_cho: number;
}

const hangDoiKey = (dotId: string) => ['cong-don-vi', 'de-nghi', dotId] as const;

export function useHangDoiDeNghi(dotId: string, trangThai: TrangThaiDeNghi = 'cho', donViId: string | null = null) {
  return useQuery({
    queryKey: [...hangDoiKey(dotId), trangThai, donViId],
    queryFn: () => {
      const qs = new URLSearchParams({ trang_thai: trangThai });
      if (donViId) qs.set('don_vi_id', donViId);
      return apiFetch<HangDoiDeNghi>(`/cong-don-vi/dot-trien-khai/${dotId}/de-nghi?${qs}`);
    },
  });
}

/** Sau Áp dụng / Từ chối: làm mới hàng đợi (mọi bộ lọc) + danh sách của đợt. */
function useXuLyDeNghi<V>(dotId: string, goi: (v: V) => Promise<MucDeNghi>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: goi,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: hangDoiKey(dotId) });
      void queryClient.invalidateQueries({ queryKey: danhSachKey(dotId) });
    },
  });
}

/** Issue #69 / Y2: dongBo có giá trị → gửi dong_bo_ho_so_hoc_vien; không có → không gửi body (như trước). */
export function useApDungDeNghi(dotId: string) {
  return useXuLyDeNghi(dotId, ({ id, dongBo }: { id: string; dongBo?: boolean }) =>
    apiFetch<MucDeNghi>(`/cong-don-vi/de-nghi-sua/${id}/ap-dung`, {
      method: 'POST',
      ...(dongBo === undefined ? {} : { body: JSON.stringify({ dong_bo_ho_so_hoc_vien: dongBo }) }),
    }),
  );
}

export function useTuChoiDeNghi(dotId: string) {
  return useXuLyDeNghi(dotId, ({ id, ly_do }: { id: string; ly_do: string }) =>
    apiFetch<MucDeNghi>(`/cong-don-vi/de-nghi-sua/${id}/tu-choi`, {
      method: 'POST',
      body: JSON.stringify({ ly_do }),
    }),
  );
}

/** Đề nghị bớt do khai nhầm trường: chuyển dòng sang trường đúng (không xóa) + tùy chọn cập nhật hồ sơ NLS. */
export function useChuyenTruongDeNghi(dotId: string) {
  return useXuLyDeNghi(dotId, ({ id, donViId, dongBo }: { id: string; donViId: string; dongBo: boolean }) =>
    apiFetch<MucDeNghi>(`/cong-don-vi/de-nghi-sua/${id}/chuyen-truong`, {
      method: 'POST',
      body: JSON.stringify({ don_vi_id: donViId, dong_bo_ho_so_hoc_vien: dongBo }),
    }),
  );
}
