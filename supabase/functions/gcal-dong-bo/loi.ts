// Phần "thuần" của Edge Function "gcal-dong-bo" (giai đoạn 4.1): đổi sự kiện Google -> dòng su_kien, lập kế hoạch cập nhật,
// phân loại lỗi Google, so khoá. Không phụ thuộc mạng/Supabase -> test được bằng tools/thu_gcal_gia.py.

export const VN = 7 * 3600000; // Việt Nam UTC+7, không đổi giờ mùa
export const NGAY = 86400000;
export const TRUOC_NGAY = 30; // kéo từ 30 ngày trước ...
export const SAU_NGAY = 180; // ... đến 180 ngày sau
export const SCOPE_LICH = 'auth/calendar'; // có trong 'calendar.readonly' lẫn 'calendar' (4.2)

export type GThoiGian = { date?: string; dateTime?: string; timeZone?: string };
export type GSuKien = {
  id?: string; status?: string; summary?: string; description?: string; updated?: string; start?: GThoiGian; end?: GThoiGian;
};
export type DongMoi = {
  gcal_id: string; tieu_de: string; ghi_chu: string | null; bat_dau: string; ket_thuc: string; ca_ngay: boolean; gcal_sua_luc: string | null;
};
export type DongCu = { id: string; gcal_id: string; gcal_sua_luc: string | null; xoa_luc: string | null };

const NGAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const CO_MUI_GIO = /(Z|[+-]\d{2}:?\d{2})$/i;

// date ('YYYY-MM-DD') -> 00:00 giờ VN; dateTime -> ISO UTC (không có múi giờ trong chuỗi thì coi là giờ VN)
export function thoiGian(g: GThoiGian | undefined): { iso: string; caNgay: boolean } | null {
  if (!g) return null;
  if (g.date && NGAY_RE.test(g.date)) {
    const t = Date.parse(g.date + 'T00:00:00+07:00');
    return isNaN(t) ? null : { iso: new Date(t).toISOString(), caNgay: true };
  }
  if (g.dateTime) {
    const s = CO_MUI_GIO.test(g.dateTime) ? g.dateTime : g.dateTime + '+07:00';
    const t = Date.parse(s);
    return isNaN(t) ? null : { iso: new Date(t).toISOString(), caNgay: false };
  }
  return null;
}

export type KqAnhXa = { loai: 'huy'; gcal_id: string } | { loai: 'sk'; dong: DongMoi } | null;

// Một sự kiện Google -> hoặc "huỷ", hoặc dòng su_kien (loai/nhắc/lặp để mặc định hoặc giữ nguyên bên Harry AI)
export function anhXaSuKien(g: GSuKien): KqAnhXa {
  if (!g || typeof g.id !== 'string' || !g.id) return null;
  if (g.status === 'cancelled') return { loai: 'huy', gcal_id: g.id };
  const s = thoiGian(g.start);
  if (!s) return null;
  const e = thoiGian(g.end);
  let ket = e ? Date.parse(e.iso) : NaN;
  const bd = Date.parse(s.iso);
  if (isNaN(ket) || ket <= bd) ket = bd + (s.caNgay ? NGAY : 15 * 60000); // Google cho phép sự kiện dài 0 phút; app cần ket_thuc > bat_dau
  let upd: string | null = null;
  if (g.updated) { const t = Date.parse(g.updated); if (!isNaN(t)) upd = new Date(t).toISOString(); }
  const ten = (g.summary || '').trim();
  const gc = (g.description || '').trim();
  return {
    loai: 'sk',
    dong: {
      gcal_id: g.id, tieu_de: ten || '(Không tiêu đề)', ghi_chu: gc || null,
      bat_dau: s.iso, ket_thuc: new Date(ket).toISOString(), ca_ngay: s.caNgay, gcal_sua_luc: upd,
    },
  };
}

export type KeHoach = {
  them: DongMoi[]; sua: { id: string; patch: Record<string, unknown> }[]; huy: string[]; // huy = id dòng su_kien cần đưa vào thùng rác
  boQua: number; khongDoc: number; tong: number; // tong = số sự kiện (không huỷ) Google trả về
  daThay: Set<string>; // mọi gcal_id Google nhắc tới (kể cả đã huỷ)
};

// Lập kế hoạch: KHÔNG nhân đôi (theo gcal_id), không hồi sinh dòng đã trong thùng rác, không ghi đè nếu Google không đổi
export function lapKeHoach(events: GSuKien[], daCo: Map<string, DongCu>, bay: string): KeHoach {
  const kh: KeHoach = { them: [], sua: [], huy: [], boQua: 0, khongDoc: 0, tong: 0, daThay: new Set() };
  const gap = new Set<string>();
  for (const g of events) {
    const m = anhXaSuKien(g);
    if (!m) { kh.khongDoc++; continue; }
    const id = m.loai === 'huy' ? m.gcal_id : m.dong.gcal_id;
    kh.daThay.add(id);
    if (gap.has(id)) continue; // trùng giữa các trang
    gap.add(id);
    const cu = daCo.get(id);
    if (m.loai === 'huy') { if (cu && !cu.xoa_luc) kh.huy.push(cu.id); else kh.boQua++; continue; }
    kh.tong++;
    if (!cu) { kh.them.push(m.dong); continue; }
    if (cu.xoa_luc) { kh.boQua++; continue; } // người dùng đã bỏ vào thùng rác: không tự hồi sinh
    if (cu.gcal_sua_luc && m.dong.gcal_sua_luc && Date.parse(cu.gcal_sua_luc) === Date.parse(m.dong.gcal_sua_luc)) { kh.boQua++; continue; }
    kh.sua.push({
      id: cu.id,
      patch: {
        tieu_de: m.dong.tieu_de, ghi_chu: m.dong.ghi_chu, bat_dau: m.dong.bat_dau, ket_thuc: m.dong.ket_thuc, ca_ngay: m.dong.ca_ngay,
        gcal_sua_luc: m.dong.gcal_sua_luc, sua_luc: bay,
      },
    });
  }
  return kh;
}

// Dòng Harry AI (có gcal_id, chưa xoá, nằm trong cửa sổ kéo) mà Google không còn nhắc tới => đã bị xoá bên Google
export function bienMat(dongTrongCuaSo: DongCu[], daThay: Set<string>): string[] {
  return dongTrongCuaSo.filter((d) => !d.xoa_luc && d.gcal_id && !daThay.has(d.gcal_id)).map((d) => d.id);
}

export function cuaSo(now: number) {
  return { tu: new Date(now - TRUOC_NGAY * NGAY).toISOString(), den: new Date(now + SAU_NGAY * NGAY).toISOString() };
}

export type LoiGoogle = { loi: string; canKetNoiLai: boolean; cauHinh?: boolean };

// Dịch lỗi Google (token endpoint hoặc Calendar API) sang tiếng Việt. KHÔNG đưa nguyên văn body vào (tránh lộ gì đó).
export function dichLoiGoogle(status: number, body: any, nguon: 'token' | 'lich'): LoiGoogle {
  const e = body && body.error;
  const ma = typeof e === 'string' ? e : e && typeof e.status === 'string' ? e.status : '';
  const ly = e && typeof e === 'object' && Array.isArray(e.errors) && e.errors[0] ? String(e.errors[0].reason || '') : '';
  const ketLai = 'Hãy vào Cài đặt > Google Calendar bấm “Kết nối lại”.';
  if (nguon === 'token') {
    if (ma === 'invalid_grant') return { loi: 'Google đã thu hồi hoặc làm hết hạn quyền xem lịch (thường do dự án Google đang ở chế độ Testing, hoặc bạn gỡ quyền). ' + ketLai, canKetNoiLai: true };
    if (ma === 'invalid_client' || ma === 'unauthorized_client') return { loi: 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET không khớp với Google (kiểm tra lại 2 Secret trong Supabase).', canKetNoiLai: false, cauHinh: true };
    return { loi: `Google từ chối đổi khoá (mã ${ma || status}).`, canKetNoiLai: false };
  }
  if (status === 401) return { loi: 'Google không chấp nhận quyền đã lưu. ' + ketLai, canKetNoiLai: true };
  if (status === 403) {
    if (/insufficient|scope/i.test(ly + ma) || ma === 'PERMISSION_DENIED') return { loi: 'Chưa có quyền xem Google Calendar. ' + ketLai, canKetNoiLai: true };
    if (/accessNotConfigured|SERVICE_DISABLED/i.test(ly + ma) || (e && e.message && /has not been used|is disabled/i.test(String(e.message)))) return { loi: 'Google Calendar API chưa được bật trong dự án Google Cloud (APIs & Services > Library > Google Calendar API > Enable).', canKetNoiLai: false, cauHinh: true };
    if (/rate|quota/i.test(ly)) return { loi: 'Google báo quá giới hạn lượt gọi, thử lại sau ít phút.', canKetNoiLai: false };
    return { loi: 'Google từ chối truy cập lịch (403).', canKetNoiLai: false };
  }
  if (status === 429) return { loi: 'Google báo quá nhiều lượt gọi, thử lại sau ít phút.', canKetNoiLai: false };
  if (status >= 500) return { loi: `Google đang lỗi tạm thời (${status}), thử lại sau.`, canKetNoiLai: false };
  return { loi: `Google trả lỗi ${status}.`, canKetNoiLai: false };
}

// So sánh khoá bằng băm SHA-256 + XOR hằng định. Khoá/secret rỗng hoặc chưa đặt => luôn sai.
export async function khoaDung(gui: string | null | undefined, that: string | null | undefined): Promise<boolean> {
  if (!gui || !that) return false;
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([h(gui), h(that)]);
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

export const laRefreshToken = (x: unknown): x is string => typeof x === 'string' && x.length >= 10 && x.length <= 2048 && !/\s/.test(x);
export const rutEmail = (x: unknown): string | null => (typeof x === 'string' && x.trim() ? x.trim().slice(0, 200) : null);
