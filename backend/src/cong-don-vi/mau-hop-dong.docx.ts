// Đọc file mẫu Word (backend/templates/hop-dong-<mau>.docx, chạy từ thư mục backend như storage/) và điền ô {{khoa}}.
import { readFile } from 'fs/promises';
import * as path from 'path';
import * as JSZip from 'jszip';
import { dienXml, type MauHopDong } from './mau-hop-dong';

export const duongDanMau = (mau: MauHopDong) =>
  path.resolve(process.cwd(), 'templates', `hop-dong-${mau}.docx`);

const daDoc = new Map<MauHopDong, Promise<Buffer>>();

/** Mỗi mẫu đọc 1 lần rồi giữ trong bộ nhớ (~50 KB/mẫu); đọc lỗi thì lần sau thử lại. */
function docMau(mau: MauHopDong): Promise<Buffer> {
  let p = daDoc.get(mau);
  if (!p) {
    p = readFile(duongDanMau(mau)).catch((e: unknown) => {
      daDoc.delete(mau);
      throw e;
    });
    daDoc.set(mau, p);
  }
  return p;
}

export async function taoFileHopDong(
  mau: MauHopDong,
  giaTri: Record<string, string>,
): Promise<Buffer> {
  const zip = await JSZip.loadAsync(await docMau(mau));
  const tep = zip.file('word/document.xml');
  if (!tep) throw new Error('Mẫu hợp đồng thiếu word/document.xml');
  // createFolders: false — không sinh mục 'word/' riêng trong ZIP (Word Online/SharePoint có lúc từ chối file có mục thư mục).
  zip.file('word/document.xml', dienXml(await tep.async('string'), giaTri), {
    createFolders: false,
  });
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
