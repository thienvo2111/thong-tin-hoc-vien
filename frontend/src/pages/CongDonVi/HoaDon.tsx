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
        {q.data?.bat && q.data.hoa_don.map((h, i) => <DongHoaDon key={h.fkey ?? i} h={h} />)}
        {q.data?.cap_nhat_luc && (
          <Text size="xs" c="dimmed">
            Cập nhật lúc {dinhDangNgayGio(q.data.cap_nhat_luc)}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}

function DongHoaDon({ h }: { h: HoaDon }) {
  const nhan = h.ngay ? `Hóa đơn ngày ${dinhDangNgayLich(h.ngay)}` : 'Hóa đơn';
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
            {h.so_luong} học viên × {dinhDangTien(h.don_gia)}
          </Text>
        )}
        {h.link_nhap ? (
          <Group>
            <Button
              component="a"
              href={h.link_nhap}
              target="_blank"
              rel="noopener noreferrer"
              size="xs"
              variant="light"
            >
              Xem hóa đơn nháp
            </Button>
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
            {kq.cap_nhat_luc && (
              <Text size="xs" c="dimmed">
                Đọc lúc {dinhDangNgayGio(kq.cap_nhat_luc)}
              </Text>
            )}
          </Group>
        )}
        <DanhSachLech tieuDe="Chưa hiện cho trường (cần sửa sheet)" ds={kq?.khong_khop ?? []} />
        <DanhSachLech tieuDe="Đã hiện nhưng chưa có file hóa đơn nháp" ds={kq?.thieu_link ?? []} />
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
