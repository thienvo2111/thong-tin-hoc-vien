import { Alert, Badge, Button, Group, List, Paper, Skeleton, Stack, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useDocLaiHoaDon, useHoaDonTruong, useKiemTraHoaDon, type DongLechHoaDon, type HoaDon } from '@/api/hoaDon';
import { thongDiepLoiChung } from '@/lib/loiApi';
import { dinhDangNgayGio } from '@/lib/ngay';
import { dinhDangNgayLich, dinhDangTien } from '@/lib/ngayLich';

// Hóa đơn của Phòng KHTC (Google Sheet) — trường xem hóa đơn của mình; Quản trị kiểm tra dòng nào chưa khớp trường.

export const CHUA_CO_HOA_DON = 'Chưa có hóa đơn. Phòng KHTC sẽ cập nhật sau khi lập hóa đơn cho Trường.';
export const CHUA_DOC_DUOC = 'Chưa tải được hóa đơn, vui lòng thử lại sau.';

/** Thẻ "Hóa đơn" trên trang hợp đồng của trường. Đang tải hoặc máy chủ chưa cấu hình (bat = false) → không hiện gì. */
export function HoaDonTruong() {
  const q = useHoaDonTruong();
  if (q.isPending || (q.data && !q.data.bat)) return null;
  return (
    <Paper withBorder radius="md" p="md" component="section" aria-labelledby="hoa-don">
      <Stack gap="sm">
        <Title id="hoa-don" order={2} size="h4">
          Hóa đơn
        </Title>
        {q.isError && (
          <Alert color="orange">
            <Stack gap="xs" align="flex-start">
              <Text size="sm">{CHUA_DOC_DUOC}</Text>
              <Button size="xs" variant="light" onClick={() => q.refetch()} loading={q.isFetching}>
                Thử lại
              </Button>
            </Stack>
          </Alert>
        )}
        {q.data?.bat && q.data.hoa_don.length === 0 && <Text size="sm">{CHUA_CO_HOA_DON}</Text>}
        {q.data?.bat &&
          gomTheoHopDong(q.data.hoa_don).map((n) => <NhomHopDong key={n.so_hop_dong} so={n.so_hop_dong} ds={n.ds} />)}
        {q.data?.cap_nhat_luc && (
          <Text size="xs" c="dimmed">
            Cập nhật lúc {dinhDangNgayGio(q.data.cap_nhat_luc)}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}

/** Gom theo số hợp đồng, giữ thứ tự máy chủ trả. 1 hợp đồng có thể nhiều hóa đơn (bổ sung đợt 2…). */
function gomTheoHopDong(ds: HoaDon[]) {
  const nhom = new Map<string, HoaDon[]>();
  for (const h of ds) {
    const so = h.so_hop_dong ?? '';
    nhom.set(so, [...(nhom.get(so) ?? []), h]);
  }
  return [...nhom].map(([so_hop_dong, cua]) => ({ so_hop_dong, ds: cua }));
}

function NhomHopDong({ so, ds }: { so: string; ds: HoaDon[] }) {
  const nhieu = ds.length > 1;
  const tong = ds.reduce((t, h) => t + (h.tong_cong ?? 0), 0);
  return (
    <Stack gap="xs" role="group" aria-label={`Hợp đồng số ${so}`}>
      <Group justify="space-between" gap="xs" wrap="wrap">
        <Title order={3} size="h6">
          Hợp đồng số {so}
        </Title>
        {nhieu && (
          <Text size="sm">
            {ds.length} hóa đơn – tổng {dinhDangTien(tong)}
          </Text>
        )}
      </Group>
      {ds.map((h, i) => (
        <DongHoaDon key={i} h={h} stt={nhieu ? i + 1 : null} />
      ))}
    </Stack>
  );
}

/** stt: số thứ tự khi hợp đồng có nhiều hóa đơn. */
function DongHoaDon({ h, stt }: { h: HoaDon; stt: number | null }) {
  const ten = stt ? `Hóa đơn ${stt}` : 'Hóa đơn';
  const nhan = h.ngay ? `${ten} ngày ${dinhDangNgayLich(h.ngay)}` : ten;
  // Có bản chính thức thì không đưa bản nháp nữa (tránh trường dùng nhầm).
  const link = h.link_that ?? h.link_nhap;
  return (
    <Paper withBorder radius="sm" p="sm" component="article" aria-label={nhan}>
      <Stack gap={4}>
        <Group justify="space-between" gap="xs" wrap="wrap">
          <Text fw={600} size="sm">
            {nhan}
          </Text>
          {h.tong_cong !== null && (
            <Text fw={600} size="sm">
              {dinhDangTien(h.tong_cong)}
            </Text>
          )}
        </Group>
        {h.san_pham && <Text size="sm">{h.san_pham}</Text>}
        {h.so_luong !== null && h.don_gia !== null && (
          <Text size="sm" c="dimmed">
            {h.so_luong.toLocaleString('vi-VN')} học viên × {dinhDangTien(h.don_gia)}
          </Text>
        )}
        {link ? (
          <Group>
            <Button
              component="a"
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              size="xs"
              variant={h.link_that ? 'filled' : 'light'}
              aria-label={`${h.link_that ? 'Xem hóa đơn' : 'Xem hóa đơn nháp'} (${nhan}, hợp đồng ${h.so_hop_dong ?? ''})`}
            >
              {h.link_that ? 'Xem hóa đơn' : 'Xem hóa đơn nháp'}
            </Button>
            {!h.link_that && (
              <Text size="xs" c="dimmed">
                Bản nháp – chưa phải hóa đơn chính thức
              </Text>
            )}
          </Group>
        ) : (
          <Text size="xs" c="dimmed">
            Chưa có file hóa đơn
          </Text>
        )}
      </Stack>
    </Paper>
  );
}

/** Thẻ kiểm tra đồng bộ hóa đơn trên trang Hợp đồng (Quản trị). */
export function KiemTraHoaDonQuanTri() {
  const q = useKiemTraHoaDon();
  const docLai = useDocLaiHoaDon();
  const kq = q.data;
  return (
    <Paper withBorder radius="md" p="md" component="section" aria-labelledby="kiem-tra-hoa-don">
      <Stack gap="sm">
        <Group justify="space-between" gap="sm">
          <Title id="kiem-tra-hoa-don" order={2} size="h4">
            Hóa đơn từ Google Sheet (KHTC)
          </Title>
          {kq?.bat && (
            <Button
              size="xs"
              variant="default"
              loading={docLai.isPending}
              onClick={() =>
                docLai.mutate(undefined, {
                  onError: (err) => notifications.show({ color: 'red', message: thongDiepLoiChung(err) }),
                })
              }
            >
              Đọc lại sheet
            </Button>
          )}
        </Group>
        {q.isLoading && <Skeleton height={48} radius="md" />}
        {q.isError && <Alert color="red">{thongDiepLoiChung(q.error)}</Alert>}
        {kq && !kq.bat && (
          <Text size="sm" c="dimmed">
            Máy chủ chưa cấu hình đọc sheet hóa đơn — trường chưa thấy thẻ Hóa đơn.
          </Text>
        )}
        {kq?.bat && kq.loi && (
          <Alert color="red" title="Không đọc được sheet">
            {kq.loi}
          </Alert>
        )}
        {kq?.bat && kq.cot_thieu.length > 0 && (
          <Alert color="red" title="Sheet thiếu cột">
            Không thấy cột: {kq.cot_thieu.join(', ')}. Trường chưa thấy hóa đơn nào cho tới khi sửa lại tên cột.
          </Alert>
        )}
        {kq?.bat && !kq.loi && (
          <Group gap="xs">
            <Badge color={kq.khong_khop.length ? 'orange' : 'green'} variant="light">
              {kq.so_khop}/{kq.tong_dong} hóa đơn khớp trường
            </Badge>
            <Badge color={kq.so_chinh_thuc < kq.so_khop ? 'orange' : 'green'} variant="light">
              {kq.so_chinh_thuc}/{kq.so_khop} có hóa đơn chính thức
            </Badge>
            {kq.cap_nhat_luc && (
              <Text size="xs" c="dimmed">
                Đọc lúc {dinhDangNgayGio(kq.cap_nhat_luc)}
              </Text>
            )}
          </Group>
        )}
        <DanhSachLech tieuDe="Chưa hiện cho trường (cần sửa sheet)" ds={kq?.khong_khop ?? []} />
        <DanhSachLech tieuDe="Đã hiện nhưng chưa có file hóa đơn" ds={kq?.thieu_link ?? []} />
        {kq && kq.nhieu_hoa_don.length > 0 && (
          <Stack gap={4}>
            <Text size="sm" fw={600}>
              Hợp đồng có nhiều hóa đơn ({kq.nhieu_hoa_don.length})
            </Text>
            <List size="sm" spacing={2} aria-label="Hợp đồng có nhiều hóa đơn">
              {kq.nhieu_hoa_don.map((h) => (
                <List.Item key={`${h.so_hop_dong}-${h.ten_khach_hang}`}>
                  {h.so_hop_dong} – {h.ten_khach_hang}: {h.so_hoa_don} hóa đơn, tổng {dinhDangTien(h.tong_cong)}
                </List.Item>
              ))}
            </List>
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}

function DanhSachLech({ tieuDe, ds }: { tieuDe: string; ds: DongLechHoaDon[] }) {
  if (ds.length === 0) return null;
  return (
    <Stack gap={4}>
      <Text size="sm" fw={600}>
        {tieuDe} ({ds.length})
      </Text>
      <List size="sm" spacing={2} aria-label={tieuDe}>
        {ds.map((d) => (
          <List.Item key={d.dong}>
            Dòng {d.dong} – {d.ten_khach_hang || 'không tên'}: {d.ly_do}
          </List.Item>
        ))}
      </List>
    </Stack>
  );
}
