import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import {
  Alert,
  Badge,
  Button,
  Drawer,
  Group,
  Paper,
  Skeleton,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useDanhSachThamGia, xuatExcelDanhSach, type DongDanhSach, type TongHopTruong } from '@/api/danhSachThamGia';
import { thongDiepLoiChung } from '@/lib/loiApi';
import { chuanHoaTimKiem, khopTimKiem } from '@/lib/timKiemTiengViet';
import { dinhDangNgayLich } from '@/lib/ngayLich';
import { taiFileTuBlob } from '@/lib/taiFile';
import { NHAN_GIAI_DOAN, NHAN_Y_KIEN, dinhDangSuat } from './danhSachThamGiaNhan';
import { TRANG_THAI_DANH_SACH, TRANG_THAI_HOP_DONG } from './hopDongNhan';
import { ModalDongDanhSach } from './ModalDongDanhSach';
import { ModalXoaDong } from './ModalXoaDong';

// Issue #64 / X5: trường đã nộp hợp đồng → Quản trị không sửa được danh sách tới khi Mở lại.
const GHI_CHU_DA_NOP = 'Đã nộp hợp đồng — mở lại để sửa';

/** Form sửa/thêm đang mở: dong null = thêm người (donViMacDinh = trường đang xem, nếu có). */
type MoForm = { dong: DongDanhSach | null; donViMacDinh: string | null } | null;

/** Danh sách tham gia của đợt: tổng hợp theo trường, chọn 1 trường để xem từng người (issue #58).
 * Issue #59: Quản trị sửa/xóa từng dòng, thêm người (đợt HSG), xuất Excel cả đợt hoặc 1 trường.
 * Issue #62: số đề nghị chờ theo trường + đánh dấu dòng có đề nghị chờ. */
export function DanhSachTheoTruong({
  dotId,
  choThem,
  motSuatMoiNguoi = false,
  donViIdBanDau = null,
}: {
  dotId: string;
  choThem: boolean;
  /** Đợt NLS: mỗi người 1 suất — form sửa dòng không cho chọn suất. */
  motSuatMoiNguoi?: boolean;
  /** Issue #65: trường chọn sẵn (từ ?don_vi_id= của bảng Tiến độ đợt) cho tới khi bấm "Xem" trường khác. */
  donViIdBanDau?: string | null;
}) {
  const { data, isLoading, isError, error } = useDanhSachThamGia(dotId);
  // undefined = chưa bấm gì (mở sẵn trường từ ?don_vi_id=); null = đã đóng ngăn chi tiết.
  const [truongChon, setTruong] = useState<TongHopTruong | null | undefined>(undefined);
  const truong =
    truongChon === undefined ? (data?.tong_hop.find((t) => t.don_vi_id === donViIdBanDau) ?? null) : truongChon;
  const [timTruong, setTimTruong] = useState('');
  const [timNguoi, setTimNguoi] = useState('');
  const [moForm, setMoForm] = useState<MoForm>(null);
  const [dongXoa, setDongXoa] = useState<DongDanhSach | null>(null);
  const xuat = useMutation({
    mutationFn: async (t: TongHopTruong | null) => {
      const blob = await xuatExcelDanhSach(dotId, t?.don_vi_id);
      taiFileTuBlob(blob, t ? `danh-sach-tham-gia-${t.ma_don_vi ?? t.don_vi_id}.xlsx` : 'danh-sach-tham-gia.xlsx');
    },
    onError: (err) => notifications.show({ color: 'red', message: thongDiepLoiChung(err) }),
  });
  const dongCuaTruong = truong ? (data?.dong ?? []).filter((d) => d.don_vi_id === truong.don_vi_id) : [];
  // Lấy trạng thái mới nhất từ tong_hop (sau Mở lại / nộp), không từ bản ghi lúc bấm "Xem".
  const truongDaNop =
    !!truong && data?.tong_hop.find((t) => t.don_vi_id === truong.don_vi_id)?.trang_thai_hop_dong === 'da_nop';
  const tongNguoi = data?.tong_hop.reduce((t, x) => t + x.so_nguoi, 0) ?? 0;
  const daNopTheoTruong = useMemo(
    () => new Set((data?.tong_hop ?? []).filter((t) => t.trang_thai_hop_dong === 'da_nop').map((t) => t.don_vi_id)),
    [data],
  );
  const tenTruong = useMemo(() => new Map((data?.tong_hop ?? []).map((t) => [t.don_vi_id, t.ten_don_vi])), [data]);
  const truongLoc = (data?.tong_hop ?? []).filter(
    (t) =>
      khopTimKiem(t.ten_don_vi, timTruong) ||
      (t.ma_don_vi ?? '').toLowerCase().includes(timTruong.trim().toLowerCase()),
  );
  // Tìm người cả đợt: họ tên không dấu (không lệ thuộc bảng mã/font) hoặc mã MOET; tối thiểu 2 ký tự.
  const tuKhoaNguoi = chuanHoaTimKiem(timNguoi);
  const ketQuaNguoi =
    tuKhoaNguoi.length >= 2
      ? (data?.dong ?? []).filter((d) => khopTimKiem(d.ho_ten, timNguoi) || (d.ma_moet ?? '').includes(timNguoi.trim()))
      : [];
  const GIOI_HAN_KET_QUA = 50;
  const tongSuat = data?.tong_hop.reduce((t, x) => t + x.tong_suat, 0) ?? 0;

  return (
    <Paper withBorder radius="md" p="md">
      <Stack gap="sm">
        <Group justify="space-between" gap="sm">
          <Title order={2} size="h4">
            Danh sách theo trường
          </Title>
          <Group gap="xs">
            {choThem && (
              <Button size="xs" variant="default" onClick={() => setMoForm({ dong: null, donViMacDinh: null })}>
                Thêm người
              </Button>
            )}
            {data && data.tong_hop.length > 0 && (
              <Button
                size="xs"
                variant="default"
                loading={xuat.isPending && xuat.variables === null}
                onClick={() => xuat.mutate(null)}
              >
                Xuất Excel
              </Button>
            )}
          </Group>
        </Group>
        {isLoading && <Skeleton height={80} radius="md" />}
        {isError && <Alert color="red">{thongDiepLoiChung(error)}</Alert>}
        {data && data.tong_hop.length === 0 && <Text c="dimmed">Chưa có danh sách cho đợt này.</Text>}
        {data && data.tong_hop.length > 0 && (
          <>
            <Text fz="sm">
              {data.tong_hop.length} trường, {tongNguoi} người, tổng {dinhDangSuat(tongSuat)} suất.
            </Text>
            <TextInput
              label="Tìm người trong cả đợt"
              description="Họ tên (gõ có dấu hay không dấu đều được) hoặc mã MOET — sửa / chuyển trường ngay tại kết quả"
              placeholder="Ví dụ: nguyen thi kieu oanh"
              value={timNguoi}
              onChange={(e) => setTimNguoi(e.currentTarget.value)}
            />
            {tuKhoaNguoi.length >= 2 && (
              <Stack gap={4}>
                <Text size="sm" c="dimmed">
                  {ketQuaNguoi.length === 0
                    ? 'Không tìm thấy người nào.'
                    : ketQuaNguoi.length > GIOI_HAN_KET_QUA
                      ? `${ketQuaNguoi.length} người — hiện ${GIOI_HAN_KET_QUA} đầu tiên, gõ thêm để thu hẹp.`
                      : `${ketQuaNguoi.length} người.`}
                </Text>
                {ketQuaNguoi.length > 0 && (
                  <BangDong
                    nhan="Kết quả tìm người"
                    dong={ketQuaNguoi.slice(0, GIOI_HAN_KET_QUA)}
                    tenTruong={tenTruong}
                    daNop={(d) => daNopTheoTruong.has(d.don_vi_id)}
                    onSua={(d) => setMoForm({ dong: d, donViMacDinh: null })}
                    onXoa={setDongXoa}
                  />
                )}
              </Stack>
            )}
            <TextInput
              label="Tìm trường"
              placeholder="Tên hoặc mã trường"
              value={timTruong}
              onChange={(e) => setTimTruong(e.currentTarget.value)}
            />
            <Table.ScrollContainer minWidth={560}>
              <Table striped withTableBorder fz="sm" aria-label="Tổng hợp theo trường">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th miw={240}>Trường</Table.Th>
                    <Table.Th>Mã</Table.Th>
                    <Table.Th ta="right">Số người</Table.Th>
                    <Table.Th ta="right">Tổng suất</Table.Th>
                    <Table.Th>Trạng thái</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {truongLoc.map((t) => (
                    <Table.Tr key={t.don_vi_id}>
                      <Table.Td>{t.ten_don_vi}</Table.Td>
                      <Table.Td style={{ whiteSpace: 'nowrap' }}>{t.ma_don_vi}</Table.Td>
                      <Table.Td ta="right">{t.so_nguoi}</Table.Td>
                      <Table.Td ta="right">{dinhDangSuat(t.tong_suat)}</Table.Td>
                      <Table.Td>
                        <Group gap={4}>
                          {t.trang_thai_danh_sach && (
                            <Badge color={TRANG_THAI_DANH_SACH[t.trang_thai_danh_sach].mau} variant="light">
                              {TRANG_THAI_DANH_SACH[t.trang_thai_danh_sach].nhan}
                            </Badge>
                          )}
                          {!!t.so_de_nghi_cho && (
                            <Badge color="yellow" variant="light">
                              {t.so_de_nghi_cho} đề nghị chờ
                            </Badge>
                          )}
                          {t.trang_thai_hop_dong && (
                            <Badge color={TRANG_THAI_HOP_DONG[t.trang_thai_hop_dong].mau} variant="light">
                              HĐ: {TRANG_THAI_HOP_DONG[t.trang_thai_hop_dong].nhan}
                            </Badge>
                          )}
                        </Group>
                      </Table.Td>
                      <Table.Td>
                        <Group gap={4} wrap="nowrap">
                          <Button
                            size="xs"
                            variant={truong?.don_vi_id === t.don_vi_id ? 'filled' : 'default'}
                            aria-label={`Xem danh sách ${t.ten_don_vi}`}
                            onClick={() => setTruong(t)}
                          >
                            Xem
                          </Button>
                          {/* Issue #63: Quản trị xem hồ sơ đơn vị (chỉ đọc) của trường. */}
                          <Button
                            component={Link}
                            to={`/quan-tri/ho-so-don-vi/${t.don_vi_id}`}
                            size="xs"
                            variant="subtle"
                            aria-label={`Hồ sơ đơn vị ${t.ten_don_vi}`}
                          >
                            Hồ sơ đơn vị
                          </Button>
                          {/* Issue #64: Quản trị xem hợp đồng (bản chụp hồ sơ) + Mở lại. */}
                          <Button
                            component={Link}
                            to={`/quan-tri/hop-dong/${dotId}/${t.don_vi_id}`}
                            size="xs"
                            variant="subtle"
                            aria-label={`Hợp đồng ${t.ten_don_vi}`}
                          >
                            Hợp đồng
                          </Button>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </>
        )}
      </Stack>
      {/* Danh sách 1 trường mở ở ngăn bên phải — không phải lăn xuống cuối trang tìm. */}
      <Drawer
        opened={!!truong}
        onClose={() => setTruong(null)}
        position="right"
        size="80%"
        title={
          truong ? (
            <div>
              <Title order={3} size="h4">
                {truong.ten_don_vi}
              </Title>
              {truongDaNop && (
                <Text size="sm" c="orange.8">
                  {GHI_CHU_DA_NOP}
                </Text>
              )}
            </div>
          ) : null
        }
      >
        {truong && (
          <Stack gap="xs">
            <Group justify="flex-end" gap="xs">
              {choThem && (
                <Button
                  size="xs"
                  variant="default"
                  disabled={truongDaNop}
                  title={truongDaNop ? GHI_CHU_DA_NOP : undefined}
                  aria-label={`Thêm người vào ${truong.ten_don_vi}`}
                  onClick={() => setMoForm({ dong: null, donViMacDinh: truong.don_vi_id })}
                >
                  Thêm người
                </Button>
              )}
              <Button
                size="xs"
                variant="default"
                aria-label={`Xuất Excel ${truong.ten_don_vi}`}
                loading={xuat.isPending && xuat.variables !== null}
                onClick={() => xuat.mutate(truong)}
              >
                Xuất Excel trường này
              </Button>
            </Group>
            <BangDong
              nhan={`Danh sách ${truong.ten_don_vi}`}
              dong={dongCuaTruong}
              daNop={() => truongDaNop}
              onSua={(d) => setMoForm({ dong: d, donViMacDinh: null })}
              onXoa={setDongXoa}
            />
          </Stack>
        )}
      </Drawer>
      <ModalDongDanhSach
        opened={moForm !== null}
        onClose={() => setMoForm(null)}
        dotId={dotId}
        dong={moForm?.dong ?? null}
        donViMacDinh={moForm?.donViMacDinh ?? null}
        tenDonViHienTai={moForm?.dong ? tenTruong.get(moForm.dong.don_vi_id) : truong?.ten_don_vi}
        motSuatMoiNguoi={motSuatMoiNguoi}
      />
      <ModalXoaDong dotId={dotId} dong={dongXoa} onClose={() => setDongXoa(null)} />
    </Paper>
  );
}

/** Bảng dòng danh sách (1 trường, hoặc kết quả tìm người — có cột Trường). */
function BangDong({
  nhan,
  dong,
  tenTruong,
  daNop,
  onSua,
  onXoa,
}: {
  nhan: string;
  dong: DongDanhSach[];
  /** Có → thêm cột Trường (kết quả tìm cả đợt). */
  tenTruong?: Map<string, string>;
  daNop: (d: DongDanhSach) => boolean;
  onSua: (d: DongDanhSach) => void;
  onXoa: (d: DongDanhSach) => void;
}) {
  const coMoet = dong.some((d) => d.ma_moet);
  return (
    <Table.ScrollContainer minWidth={920}>
      <Table striped withTableBorder fz="sm" aria-label={nhan}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th miw={180}>Họ tên</Table.Th>
            {tenTruong && <Table.Th miw={200}>Trường</Table.Th>}
            {coMoet && <Table.Th>Mã MOET</Table.Th>}
            <Table.Th>Ngày sinh</Table.Th>
            <Table.Th>Giới tính</Table.Th>
            <Table.Th>Lớp</Table.Th>
            <Table.Th>Giai đoạn</Table.Th>
            <Table.Th ta="right">Suất</Table.Th>
            <Table.Th miw={160}>Ghi chú</Table.Th>
            <Table.Th>Ý kiến trường</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {dong.map((d) => {
            const khoa = daNop(d);
            return (
              <Table.Tr key={d.id}>
                <Table.Td>{d.ho_ten}</Table.Td>
                {tenTruong && <Table.Td>{tenTruong.get(d.don_vi_id)}</Table.Td>}
                {coMoet && (
                  <Table.Td ff="monospace" style={{ whiteSpace: 'nowrap' }}>
                    {d.ma_moet}
                  </Table.Td>
                )}
                <Table.Td style={{ whiteSpace: 'nowrap' }}>{d.ngay_sinh ? dinhDangNgayLich(d.ngay_sinh) : ''}</Table.Td>
                <Table.Td>{d.gioi_tinh}</Table.Td>
                <Table.Td>{d.lop}</Table.Td>
                <Table.Td style={{ whiteSpace: 'nowrap' }}>{NHAN_GIAI_DOAN[d.giai_doan]}</Table.Td>
                <Table.Td ta="right">{dinhDangSuat(d.ty_le_suat)}</Table.Td>
                <Table.Td>{d.ghi_chu}</Table.Td>
                <Table.Td>
                  <Group gap={4} wrap="nowrap">
                    <Badge color={NHAN_Y_KIEN[d.y_kien_truong ?? 'chua_co'].mau} variant="light">
                      {NHAN_Y_KIEN[d.y_kien_truong ?? 'chua_co'].nhan}
                    </Badge>
                    {d.co_de_nghi_cho && (
                      <Badge color="yellow" variant="light">
                        Có đề nghị chờ
                      </Badge>
                    )}
                  </Group>
                </Table.Td>
                <Table.Td>
                  <Group gap={4} wrap="nowrap">
                    <Button
                      size="xs"
                      variant="subtle"
                      disabled={khoa}
                      title={khoa ? GHI_CHU_DA_NOP : undefined}
                      aria-label={`Sửa ${d.ho_ten}`}
                      onClick={() => onSua(d)}
                    >
                      Sửa
                    </Button>
                    <Button
                      size="xs"
                      variant="subtle"
                      color="red"
                      disabled={khoa}
                      title={khoa ? GHI_CHU_DA_NOP : undefined}
                      aria-label={`Xóa ${d.ho_ten}`}
                      onClick={() => onXoa(d)}
                    >
                      Xóa
                    </Button>
                  </Group>
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
