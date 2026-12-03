import { useEffect, useState } from 'react';
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Checkbox,
  CopyButton,
  Group,
  Modal,
  Paper,
  SegmentedControl,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  Textarea,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  useApDungDeNghi,
  useChuyenTruongDeNghi,
  useHangDoiDeNghi,
  useTuChoiDeNghi,
  type MucDeNghi,
} from '@/api/deNghiSua';
import { useDanhSachThamGia, useHoSoHocVienCuaDong, useTruongTrongPhamVi } from '@/api/danhSachThamGia';
import type { TrangThaiDeNghi } from '@/api/truongDanhSach';
import { thongDiepLoiXungDot } from '@/lib/loiApi';
import { dinhDangNgayGio } from '@/lib/ngay';
import { urlCong } from '@/lib/congHienTai';
import { giaTriCaNhanTu, truongKhacHoSo, type GiaTriCaNhanMoi } from '@/lib/dongBoHoSoNls';
import { NHAN_LOAI_DE_NGHI, TRANG_THAI_DE_NGHI, moTaNguoi, thayDoiDeNghi } from './deNghiNhan';
import { ModalDongBoHoSoNls } from './ModalDongBoHoSoNls';

const LOC_TRANG_THAI = (Object.keys(TRANG_THAI_DE_NGHI) as TrangThaiDeNghi[]).map((value) => ({
  value,
  label: TRANG_THAI_DE_NGHI[value].nhan,
}));

/** Hàng đợi "Đề nghị của trường" của 1 đợt (issue #62, ADR 0015 X2): lọc trạng thái + trường, Áp dụng (xác
 * nhận) / Từ chối (bắt buộc lý do). */
export function HangDoiDeNghi({ dotId }: { dotId: string }) {
  const [trangThai, setTrangThai] = useState<TrangThaiDeNghi>('cho');
  const [donViId, setDonViId] = useState<string | null>(null);
  const { data, isLoading, isError, error } = useHangDoiDeNghi(dotId, trangThai, donViId);
  const { data: danhSach } = useDanhSachThamGia(dotId);
  const [apDung, setApDung] = useState<MucDeNghi | null>(null);
  const [tuChoi, setTuChoi] = useState<MucDeNghi | null>(null);
  const [chuyenTruong, setChuyenTruong] = useState<MucDeNghi | null>(null);
  const luaChonTruong = (danhSach?.tong_hop ?? []).map((t) => ({ value: t.don_vi_id, label: t.ten_don_vi }));

  return (
    <Paper withBorder radius="md" p="md" component="section" aria-labelledby="tieu-de-de-nghi">
      <Stack gap="sm">
        <Group gap="xs">
          <Title order={2} size="h4" id="tieu-de-de-nghi">
            Đề nghị của trường
          </Title>
          {data && (
            <Badge color={data.so_cho > 0 ? 'yellow' : 'gray'} aria-label={`${data.so_cho} đề nghị chờ xử lý`}>
              {data.so_cho}
            </Badge>
          )}
        </Group>
        <Group gap="sm" align="flex-end" wrap="wrap">
          <SegmentedControl
            aria-label="Lọc trạng thái đề nghị"
            data={LOC_TRANG_THAI}
            value={trangThai}
            onChange={(v) => setTrangThai(v as TrangThaiDeNghi)}
          />
          <Select
            label="Trường"
            placeholder="Tất cả trường"
            data={luaChonTruong}
            value={donViId}
            onChange={setDonViId}
            clearable
            searchable
            miw={220}
            comboboxProps={{ withinPortal: true }}
          />
        </Group>
        {isLoading && <Skeleton height={80} radius="md" />}
        {isError && <Alert color="red">{thongDiepLoiXungDot(error)}</Alert>}
        {data && data.items.length === 0 && <Text c="dimmed">Không có đề nghị nào.</Text>}
        {data && data.items.length > 0 && (
          <Stack component="ul" gap="sm" m={0} p={0} style={{ listStyle: 'none' }} aria-label="Danh sách đề nghị">
            {data.items.map((dn) => (
              <TheDeNghi
                key={dn.id}
                dn={dn}
                onApDung={() => setApDung(dn)}
                onTuChoi={() => setTuChoi(dn)}
                onChuyenTruong={() => setChuyenTruong(dn)}
              />
            ))}
          </Stack>
        )}
      </Stack>
      <ModalApDung dotId={dotId} dn={apDung} onClose={() => setApDung(null)} />
      <ModalTuChoi dotId={dotId} dn={tuChoi} onClose={() => setTuChoi(null)} />
      <ModalChuyenTruong dotId={dotId} dn={chuyenTruong} onClose={() => setChuyenTruong(null)} />
    </Paper>
  );
}

function tenNguoi(dn: MucDeNghi): string {
  return dn.dong_hien_tai?.ho_ten ?? dn.gia_tri_cu?.ho_ten ?? dn.gia_tri.ho_ten ?? '';
}

function TheDeNghi({
  dn,
  onApDung,
  onTuChoi,
  onChuyenTruong,
}: {
  dn: MucDeNghi;
  onApDung: () => void;
  onTuChoi: () => void;
  onChuyenTruong: () => void;
}) {
  const tt = TRANG_THAI_DE_NGHI[dn.trang_thai];
  const hienTai = dn.dong_hien_tai ?? dn.gia_tri_cu;
  const nhan = `${NHAN_LOAI_DE_NGHI[dn.loai]}: ${tenNguoi(dn)}`;
  // Đề nghị bớt còn dòng: tách "chuyển trường" (khai nhầm) khỏi "bớt thật" (xóa khỏi danh sách).
  const laBotCoDong = dn.loai === 'bot' && !!dn.dong_hien_tai;
  return (
    <Paper component="li" withBorder radius="md" p="sm" aria-label={nhan}>
      <Stack gap="xs">
        <Group justify="space-between" gap="xs" align="flex-start">
          <div>
            <Text fw={600} style={{ overflowWrap: 'anywhere' }}>
              {dn.don_vi.ten}
            </Text>
            <Text size="sm" c="dimmed">
              Gửi lúc {dinhDangNgayGio(dn.gui_luc)} · {dn.gui_boi.ho_ten}
            </Text>
          </div>
          <Group gap={4}>
            <Badge variant="light">{NHAN_LOAI_DE_NGHI[dn.loai]}</Badge>
            <Badge color={tt.mau} variant="light">
              {tt.nhan}
            </Badge>
          </Group>
        </Group>

        {dn.dong_hien_tai && <MaNhanDien dong={dn.dong_hien_tai} />}
        {dn.tham_gia && <ThamGia tg={dn.tham_gia} />}

        {dn.loai === 'sua' && (
          <>
            <Text size="sm">
              Người: <b>{tenNguoi(dn)}</b>
              {!dn.dong_hien_tai && ' (dòng đã bị xóa)'}
            </Text>
            <Table.ScrollContainer minWidth={360}>
              <Table withTableBorder fz="sm">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Thông tin</Table.Th>
                    <Table.Th>Hiện tại</Table.Th>
                    <Table.Th>Đề nghị</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {thayDoiDeNghi(dn.gia_tri, hienTai).map((t) => (
                    <Table.Tr key={t.truong}>
                      <Table.Td>{t.nhan}</Table.Td>
                      <Table.Td>{t.cu}</Table.Td>
                      <Table.Td fw={600}>{t.moi}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </>
        )}
        {dn.loai !== 'sua' && (
          <Text size="sm" style={{ overflowWrap: 'anywhere' }}>
            {dn.loai === 'bot' ? 'Bớt: ' : 'Thêm: '}
            {moTaNguoi(dn.loai === 'bot' ? (hienTai ?? dn.gia_tri) : dn.gia_tri)
              .map((m) => `${m.nhan}: ${m.giaTri}`)
              .join(' · ')}
            {dn.loai === 'bot' && !dn.dong_hien_tai && ' (dòng đã bị xóa)'}
          </Text>
        )}
        {dn.ly_do && (
          <Text size="sm" style={{ overflowWrap: 'anywhere' }}>
            {dn.loai === 'bot' ? 'Lý do của trường' : 'Ghi chú của trường'}: {dn.ly_do}
          </Text>
        )}
        {dn.trang_thai === 'tu_choi' && (
          <Text size="sm" c="red.8" style={{ overflowWrap: 'anywhere' }}>
            Lý do từ chối: {dn.ly_do_tu_choi}
          </Text>
        )}
        {/* Chuyển trường thay vì bớt: ghi chú kết quả lưu cùng cột lý do. */}
        {dn.trang_thai === 'da_ap_dung' && dn.ly_do_tu_choi && (
          <Text size="sm" c="green.8" style={{ overflowWrap: 'anywhere' }}>
            Kết quả: {dn.ly_do_tu_choi}
          </Text>
        )}
        {dn.trang_thai !== 'cho' && dn.xu_ly_luc && (
          <Text size="xs" c="dimmed">
            Xử lý lúc {dinhDangNgayGio(dn.xu_ly_luc)}
            {dn.xu_ly_boi ? ` · ${dn.xu_ly_boi.ho_ten}` : ''}
          </Text>
        )}
        {dn.trang_thai === 'cho' && laBotCoDong && (
          <Text size="xs" c="dimmed">
            Người này thuộc trường khác (khai nhầm trường) → <b>Chuyển sang trường khác</b>. Chỉ bấm{' '}
            <b>Bớt khỏi danh sách</b> khi người này thật sự không tham gia học.
          </Text>
        )}
        {dn.trang_thai === 'cho' && (
          <Group justify="flex-end" gap="xs">
            <Button size="xs" variant="default" onClick={onTuChoi} aria-label={`Từ chối — ${nhan}`}>
              Từ chối
            </Button>
            {laBotCoDong ? (
              <>
                <Button
                  size="xs"
                  variant="outline"
                  color="red"
                  onClick={onApDung}
                  aria-label={`Bớt khỏi danh sách — ${nhan}`}
                >
                  Bớt khỏi danh sách
                </Button>
                <Button size="xs" onClick={onChuyenTruong} aria-label={`Chuyển sang trường khác — ${nhan}`}>
                  Chuyển sang trường khác
                </Button>
              </>
            ) : (
              <Button size="xs" onClick={onApDung} aria-label={`Áp dụng — ${nhan}`}>
                Áp dụng
              </Button>
            )}
          </Group>
        )}
      </Stack>
    </Paper>
  );
}

/** Dấu hiệu học thật của dòng NLS — giúp phân biệt "học ảo" (không học gì) với "khai nhầm trường" (có học). */
function ThamGia({ tg }: { tg: NonNullable<MucDeNghi['tham_gia']> }) {
  const dd = tg.diem_danh;
  const chuaThayHoc = (!dd || dd.co_mat === 0) && tg.so_lan_vao_vle === 0;
  return (
    <Group gap="xs" wrap="wrap" aria-label="Tham gia học">
      <Text size="sm" fw={600}>
        Tham gia:
      </Text>
      <Text size="sm">
        {dd
          ? `Điểm danh có mặt ${dd.co_mat}/${dd.da_dien_ra} buổi đã diễn ra` +
            (dd.vang + dd.vang_co_phep > 0 ? ` (vắng ${dd.vang + dd.vang_co_phep})` : '')
          : 'Chưa có đăng ký học trong khóa của đợt'}
      </Text>
      <Text size="sm">
        · Vào VLE {tg.so_lan_vao_vle} lần
        {tg.lan_vao_vle_gan_nhat ? ` (gần nhất ${dinhDangNgayGio(tg.lan_vao_vle_gan_nhat)})` : ''}
      </Text>
      <Text size="sm">· Đăng nhập gần nhất {tg.dang_nhap_lan_cuoi ? dinhDangNgayGio(tg.dang_nhap_lan_cuoi) : '—'}</Text>
      {chuaThayHoc && (
        <Badge color="orange" variant="light">
          Chưa thấy học
        </Badge>
      )}
    </Group>
  );
}

/** Mã MOET (NLS) / mã gốc (HSG) + lớp + link hồ sơ học viên: tìm đúng người, không phải gõ lại họ tên. */
function MaNhanDien({ dong }: { dong: NonNullable<MucDeNghi['dong_hien_tai']> }) {
  const goc = urlCong('nls');
  const linkHoSo = dong.hoc_vien_id && goc ? `${goc.replace(/\/$/, '')}/admin/hoc-vien/${dong.hoc_vien_id}` : null;
  const ma = dong.ma_moet
    ? { nhan: 'Mã MOET', giaTri: dong.ma_moet }
    : dong.ma_goc
      ? { nhan: 'Mã', giaTri: dong.ma_goc }
      : null;
  if (!ma && !dong.lop && !linkHoSo) return null;
  return (
    <Group gap="xs" wrap="wrap" fz="sm" aria-label="Mã nhận diện">
      {ma && (
        <Group gap={4} wrap="nowrap">
          <Text size="sm">
            {ma.nhan}:{' '}
            <Text span ff="monospace" fw={600}>
              {ma.giaTri}
            </Text>
          </Text>
          <CopyButton value={ma.giaTri}>
            {({ copied, copy }) => (
              <Button size="compact-xs" variant="subtle" onClick={copy} aria-label={`Chép ${ma.nhan}`}>
                {copied ? 'Đã chép' : 'Chép'}
              </Button>
            )}
          </CopyButton>
        </Group>
      )}
      {dong.lop && <Text size="sm">Lớp: {dong.lop}</Text>}
      {linkHoSo && (
        <Anchor href={linkHoSo} target="_blank" rel="noopener" size="sm">
          Mở hồ sơ học viên ↗
        </Anchor>
      )}
    </Group>
  );
}

/** Issue #69 / Y2: thông tin cá nhân đề nghị đổi thật so với dòng hiện tại (họ tên, ngày sinh, giới tính). */
function giaTriCaNhanDeNghi(dn: MucDeNghi): GiaTriCaNhanMoi {
  const doi = Object.fromEntries(
    Object.entries(dn.gia_tri).filter(([k, v]) => v !== (dn.dong_hien_tai as Record<string, unknown> | null)?.[k]),
  );
  return giaTriCaNhanTu(doi);
}

function ModalApDung({ dotId, dn, onClose }: { dotId: string; dn: MucDeNghi | null; onClose: () => void }) {
  const apDung = useApDungDeNghi(dotId);
  const { reset } = apDung;
  const [xacNhanBot, setXacNhanBot] = useState(false);
  useEffect(() => {
    reset();
    setXacNhanBot(false);
  }, [dn, reset]);
  const laBot = dn?.loai === 'bot' && !!dn.dong_hien_tai;
  // Issue #69 / ADR 0015 Y2: đề nghị sửa trên dòng NLS → so với hồ sơ học viên; có khác → hỏi đồng bộ.
  // Dòng HSG / thêm / bớt → hộp xác nhận thường. Không lấy được hồ sơ → hộp thường (chỉ sửa danh sách).
  const coHoSo = !!dn && dn.loai === 'sua' && !!dn.dong_id && !!dn.dong_hien_tai?.hoc_vien_id;
  const hoSo = useHoSoHocVienCuaDong(coHoSo ? dn.dong_id : null);
  const khac = coHoSo && hoSo.data ? truongKhacHoSo(hoSo.data, giaTriCaNhanDeNghi(dn)) : [];
  const dangTaiHoSo = coHoSo && hoSo.isLoading;
  const loi = apDung.isError ? thongDiepLoiXungDot(apDung.error) : null;

  function gui(dongBo?: boolean) {
    if (!dn) return;
    apDung.mutate(
      { id: dn.id, dongBo },
      {
        onSuccess: () => {
          notifications.show({
            color: 'green',
            message: dongBo ? 'Đã áp dụng đề nghị và cập nhật hồ sơ NLS' : 'Đã áp dụng đề nghị',
          });
          onClose();
        },
      },
    );
  }

  if (khac.length > 0) {
    return (
      <ModalDongBoHoSoNls
        opened={!!dn}
        onClose={onClose}
        khac={khac}
        hoSo={hoSo.data ?? null}
        onChon={gui}
        dangGui={apDung.isPending}
        loi={loi}
      />
    );
  }

  if (laBot) {
    return (
      <Modal opened={!!dn} onClose={onClose} title="Bớt khỏi danh sách" centered>
        <Stack gap="sm">
          {loi && (
            <Alert color="red" role="alert">
              {loi}
            </Alert>
          )}
          <Alert color="red" variant="light" title="Người này sẽ bị XÓA khỏi danh sách hợp đồng">
            <Text size="sm">
              <b>{tenNguoi(dn)}</b> ({dn.don_vi.ten}) sẽ không còn trong danh sách của bất kỳ trường nào. Nếu người này
              thuộc trường khác (khai nhầm trường), hãy đóng hộp này và bấm <b>Chuyển sang trường khác</b>.
            </Text>
          </Alert>
          <Checkbox
            checked={xacNhanBot}
            onChange={(e) => setXacNhanBot(e.currentTarget.checked)}
            label="Tôi xác nhận người này không tham gia học (không phải khai nhầm trường)"
          />
          <Group justify="flex-end" gap="sm">
            <Button variant="default" onClick={onClose}>
              Hủy
            </Button>
            <Button color="red" loading={apDung.isPending} disabled={!xacNhanBot} onClick={() => gui()}>
              Bớt khỏi danh sách
            </Button>
          </Group>
        </Stack>
      </Modal>
    );
  }

  return (
    <Modal opened={!!dn} onClose={onClose} title="Áp dụng đề nghị" centered>
      <Stack gap="sm">
        {loi && (
          <Alert color="red" role="alert">
            {loi}
          </Alert>
        )}
        {dn && (
          <Text size="sm">
            {NHAN_LOAI_DE_NGHI[dn.loai]} <b>{tenNguoi(dn)}</b> ({dn.don_vi.ten}). Danh sách được cập nhật ngay và dòng
            chuyển thành Đồng ý.
          </Text>
        )}
        {dangTaiHoSo && (
          <Text size="sm" c="dimmed">
            Đang đối chiếu hồ sơ học viên NLS…
          </Text>
        )}
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={onClose}>
            Hủy
          </Button>
          <Button loading={apDung.isPending} disabled={dangTaiHoSo} onClick={() => gui()}>
            Áp dụng
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

/** Đề nghị bớt do khai nhầm trường: chọn trường đúng → chuyển dòng (không xóa), tùy chọn cập nhật hồ sơ NLS. */
function ModalChuyenTruong({ dotId, dn, onClose }: { dotId: string; dn: MucDeNghi | null; onClose: () => void }) {
  const chuyen = useChuyenTruongDeNghi(dotId);
  const { data: dsTruong } = useTruongTrongPhamVi(dn ? dotId : null);
  const coHoSo = !!dn?.dong_hien_tai?.hoc_vien_id;
  const [donViId, setDonViId] = useState<string | null>(null);
  const [dongBo, setDongBo] = useState(true);
  const [loiTruong, setLoiTruong] = useState<string | null>(null);
  const { reset } = chuyen;
  useEffect(() => {
    setDonViId(null);
    setDongBo(true);
    setLoiTruong(null);
    reset();
  }, [dn, reset]);

  const luaChon = (dsTruong ?? [])
    .filter((t) => t.id !== dn?.don_vi.id)
    .map((t) => ({ value: t.id, label: t.ma_don_vi ? `${t.ten_don_vi} (${t.ma_don_vi})` : t.ten_don_vi }));

  function xacNhan() {
    if (!dn) return;
    if (!donViId) {
      setLoiTruong('Chọn trường đúng của người này');
      return;
    }
    chuyen.mutate(
      { id: dn.id, donViId, dongBo: coHoSo && dongBo },
      {
        onSuccess: () => {
          notifications.show({
            color: 'green',
            message: coHoSo && dongBo ? 'Đã chuyển trường và cập nhật hồ sơ NLS' : 'Đã chuyển trường',
          });
          onClose();
        },
      },
    );
  }

  return (
    <Modal opened={!!dn} onClose={onClose} title="Chuyển sang trường khác" centered>
      <Stack gap="sm">
        {chuyen.isError && (
          <Alert color="red" role="alert">
            {thongDiepLoiXungDot(chuyen.error)}
          </Alert>
        )}
        {dn && (
          <Text size="sm">
            <b>{tenNguoi(dn)}</b> không thuộc {dn.don_vi.ten}. Dòng được chuyển sang trường đúng (không xóa); đề nghị
            của {dn.don_vi.ten} đóng là Đã áp dụng. Trường nào đã xác nhận danh sách sẽ phải xác nhận lại.
          </Text>
        )}
        <Select
          label="Trường đúng"
          placeholder="Chọn trường"
          required
          searchable
          data={luaChon}
          value={donViId}
          onChange={(v) => {
            setDonViId(v);
            setLoiTruong(null);
          }}
          error={loiTruong}
          nothingFoundMessage="Không tìm thấy trường"
          comboboxProps={{ withinPortal: true }}
        />
        {coHoSo && (
          <Checkbox
            checked={dongBo}
            onChange={(e) => setDongBo(e.currentTarget.checked)}
            label="Cập nhật luôn hồ sơ học viên NLS (trường công tác trên boiduongnls)"
          />
        )}
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={onClose}>
            Hủy
          </Button>
          <Button loading={chuyen.isPending} onClick={xacNhan}>
            Chuyển trường
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function ModalTuChoi({ dotId, dn, onClose }: { dotId: string; dn: MucDeNghi | null; onClose: () => void }) {
  const tuChoi = useTuChoiDeNghi(dotId);
  const [lyDo, setLyDo] = useState('');
  const [loiLyDo, setLoiLyDo] = useState<string | null>(null);

  const { reset } = tuChoi;
  useEffect(() => {
    setLyDo('');
    setLoiLyDo(null);
    reset();
  }, [dn, reset]);

  function xacNhan() {
    if (!dn) return;
    const ly_do = lyDo.trim().normalize('NFC');
    if (!ly_do) {
      setLoiLyDo('Nhập lý do từ chối');
      return;
    }
    tuChoi.mutate(
      { id: dn.id, ly_do },
      {
        onSuccess: () => {
          notifications.show({ color: 'green', message: 'Đã từ chối đề nghị' });
          onClose();
        },
      },
    );
  }

  return (
    <Modal opened={!!dn} onClose={onClose} title="Từ chối đề nghị" centered>
      <Stack gap="sm">
        {tuChoi.isError && (
          <Alert color="red" role="alert">
            {thongDiepLoiXungDot(tuChoi.error)}
          </Alert>
        )}
        {dn && (
          <Text size="sm">
            {NHAN_LOAI_DE_NGHI[dn.loai]} <b>{tenNguoi(dn)}</b> ({dn.don_vi.ten}). Trường sẽ thấy lý do; dòng về chưa có
            ý kiến.
          </Text>
        )}
        <Textarea
          label="Lý do từ chối"
          required
          autosize
          minRows={2}
          maxLength={500}
          value={lyDo}
          onChange={(e) => {
            setLyDo(e.currentTarget.value);
            setLoiLyDo(null);
          }}
          error={loiLyDo}
        />
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={onClose}>
            Hủy
          </Button>
          <Button color="red" loading={tuChoi.isPending} onClick={xacNhan}>
            Từ chối
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
