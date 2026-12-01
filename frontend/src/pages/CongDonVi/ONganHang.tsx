import { useState } from 'react';
import { Select, SimpleGrid, Stack, Text, TextInput, type ComboboxItem, type OptionsFilter } from '@mantine/core';
import {
  KHAC_NHAP_TAY,
  NGAN_HANG_VN,
  NHAN_KHAC_NHAP_TAY,
  ghepNganHangChiNhanh,
  laNganHangTrongDanhSach,
  tachNganHangChiNhanh,
} from '@/lib/nganHang';
import { khopTimKiem } from '@/lib/timKiemTiengViet';

// Task 4A: ô chọn ngân hàng của Hồ sơ đơn vị. Cột DB vẫn là text — giá trị = tên đầy đủ đã chọn
// (hoặc chuỗi nhập tay). Giá trị cũ không khớp danh sách → chế độ "Khác" giữ nguyên chuỗi.

const DU_LIEU: ComboboxItem[] = [
  ...NGAN_HANG_VN.map((n) => ({ value: n, label: n })),
  { value: KHAC_NHAP_TAY, label: NHAN_KHAC_NHAP_TAY },
];

// Tìm không dấu ("agri" → Agribank); mục "Khác (nhập tay)" luôn còn trong danh sách.
const locKhongDau: OptionsFilter = ({ options, search }) =>
  (options as ComboboxItem[]).filter((o) => o.value === KHAC_NHAP_TAY || khopTimKiem(o.label, search));

function SelectNganHang({
  label,
  withAsterisk,
  khac,
  value,
  error,
  onChon,
  readOnly,
}: {
  label: string;
  withAsterisk?: boolean;
  readOnly?: boolean;
  khac: boolean;
  value: string;
  error?: string;
  onChon: (v: string | null) => void;
}) {
  return (
    <Select
      label={label}
      withAsterisk={withAsterisk}
      placeholder="Gõ để tìm, vd. agri, vietcom, kho bac"
      data={DU_LIEU}
      value={khac ? KHAC_NHAP_TAY : value || null}
      onChange={onChon}
      searchable
      clearable
      filter={locKhongDau}
      nothingFoundMessage="Không thấy — chọn Khác (nhập tay)"
      maxDropdownHeight={280}
      error={error}
      readOnly={readOnly}
      variant={readOnly ? 'filled' : 'default'}
    />
  );
}

/** Ô "Ngân hàng" (cột ngan_hang): chọn từ danh sách hoặc "Khác (nhập tay)". */
export function ChonNganHang({
  label,
  withAsterisk,
  readOnly,
  value,
  onChange,
  error,
}: {
  label: string;
  withAsterisk?: boolean;
  /** Chế độ XEM của form (Task 6): khóa ô, nền xám nhạt. */
  readOnly?: boolean;
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  const [chonKhac, setChonKhac] = useState(false);
  const khac = chonKhac || (!!value.trim() && !laNganHangTrongDanhSach(value));
  return (
    <Stack gap="xs">
      <SelectNganHang
        label={label}
        withAsterisk={withAsterisk}
        readOnly={readOnly}
        khac={khac}
        value={value}
        error={khac ? undefined : error}
        onChon={(v) => {
          setChonKhac(v === KHAC_NHAP_TAY);
          // Chọn "Khác" từ 1 ngân hàng trong danh sách → ô nhập tay bắt đầu trống.
          if (v === KHAC_NHAP_TAY) onChange(khac ? value : '');
          else onChange(v ?? '');
        }}
      />
      {khac && (
        <TextInput
          label={`Tên ${label.toLowerCase()} (nhập tay)`}
          withAsterisk={withAsterisk}
          value={value}
          onChange={(e) => onChange(e.currentTarget.value)}
          error={error}
          autoComplete="off"
          readOnly={readOnly}
          variant={readOnly ? 'filled' : 'default'}
        />
      )}
    </Stack>
  );
}

type TrangThaiNhChiNhanh = { khac: boolean; nganHang: string; chiNhanh: string; giaTri: string };

function tuGiaTri(v: string): TrangThaiNhChiNhanh {
  const tach = tachNganHangChiNhanh(v);
  if (tach) return { khac: false, ...tach, giaTri: v };
  // Không tách được → "Khác", giữ nguyên chuỗi cũ ở ô tên ngân hàng.
  return { khac: !!v.trim(), nganHang: v, chiNhanh: '', giaTri: v };
}

/** Cột "<ngân hàng> – <chi nhánh>" (ht_ngan_hang, kt_ngan_hang): chọn ngân hàng + ô chi nhánh, ghép khi lưu. */
export function NganHangChiNhanh({
  nhan,
  nhanNgan,
  ngang = false,
  withAsterisk,
  readOnly,
  value,
  onChange,
  error,
}: {
  /** Nhãn gốc của cột, vd. "Ngân hàng – chi nhánh (HT)". */
  nhan: string;
  /** Hậu tố phân biệt 2 cặp ô, vd. "HT". */
  nhanNgan: string;
  /** Màn rộng: ngân hàng và chi nhánh nằm cạnh nhau; bỏ dòng "Sẽ lưu" (nơi gọi tự hiện dòng kiểm tra). */
  ngang?: boolean;
  withAsterisk?: boolean;
  readOnly?: boolean;
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  const [st, setSt] = useState(() => tuGiaTri(value));
  // Giá trị đổi từ ngoài (tải lại / reset sau khi lưu) → đọc lại; giá trị do chính ô phát ra thì giữ trạng thái gõ.
  const hienTai = value === st.giaTri ? st : tuGiaTri(value);
  if (hienTai !== st) setSt(hienTai);

  function doi(moi: Partial<TrangThaiNhChiNhanh>) {
    const tiep = { ...hienTai, ...moi };
    const giaTri = ghepNganHangChiNhanh(tiep.nganHang, tiep.chiNhanh);
    setSt({ ...tiep, giaTri });
    onChange(giaTri);
  }

  return (
    <Stack gap="xs" role="group" aria-label={nhan}>
      <SimpleGrid cols={{ base: 1, sm: ngang ? 2 : 1 }} spacing="md" verticalSpacing="xs">
        <SelectNganHang
          label={`Ngân hàng (${nhanNgan})`}
          withAsterisk={withAsterisk}
          readOnly={readOnly}
          khac={hienTai.khac}
          value={hienTai.nganHang}
          error={hienTai.khac ? undefined : error}
          onChon={(v) =>
            v === KHAC_NHAP_TAY
              ? doi({ khac: true, nganHang: hienTai.khac ? hienTai.nganHang : '' })
              : doi({ khac: false, nganHang: v ?? '' })
          }
        />
        {hienTai.khac && (
          <TextInput
            label={`Tên ngân hàng (${nhanNgan}, nhập tay)`}
            withAsterisk={withAsterisk}
            value={hienTai.nganHang}
            onChange={(e) => doi({ nganHang: e.currentTarget.value })}
            error={error}
            autoComplete="off"
            readOnly={readOnly}
            variant={readOnly ? 'filled' : 'default'}
          />
        )}
        <TextInput
          label={`Chi nhánh (${nhanNgan})`}
          value={hienTai.chiNhanh}
          onChange={(e) => doi({ chiNhanh: e.currentTarget.value })}
          autoComplete="off"
          readOnly={readOnly}
          variant={readOnly ? 'filled' : 'default'}
        />
      </SimpleGrid>
      {!ngang && hienTai.giaTri && (
        <Text size="xs" c="dimmed" style={{ overflowWrap: 'anywhere' }}>
          Sẽ lưu: {hienTai.giaTri}
        </Text>
      )}
    </Stack>
  );
}
