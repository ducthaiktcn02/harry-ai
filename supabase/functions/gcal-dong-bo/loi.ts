// Phần "thuần" của Edge Function "gcal-dong-bo" (giai đoạn 4.1): đổi sự kiện Google -> dòng su_kien, lập kế hoạch cập nhật,
// phân loại lỗi Google, so khoá. Không phụ thuộc mạng/Supabase -> test được bằng tools/thu_gcal_gia.py.

export const VN = 7 * 3600000; // Việt Nam UTC+7, không đổi giờ mùa
export const NGAY = 86400000;
export const TRUOC_NGAY = 30; // kéo từ 30 ngày trước ...
export const SAU_NGAY = 180; // ... đến 180 ngày sau
export const SCOPE_LICH = 'auth/calendar'; // có trong 'calendar.readonly', 'calendar.events' lẫn 'calendar'
export const MUI_GIO = 'Asia/Ho_Chi_Minh';

// Khoá có quyền tạo/sửa/xoá sự kiện không? ('calendar.events' hoặc 'calendar'; 'calendar.readonly' / '*.readonly' thì KHÔNG)
export function coQuyenGhi(scope: string | null | undefined): boolean {
  return String(scope || '').split(/\s+/).some((s) => /\/auth\/calendar(\.events)?$/.test(s));
}

export type GThoiGian = { date?: string; dateTime?: string; timeZone?: string };
export type GSuKien = {
  id?: string; recurringEventId?: string; status?: string; summary?: string; description?: string; updated?: string; start?: GThoiGian; end?: GThoiGian;
  originalStartTime?: GThoiGian; // 4.3: lần bung của chuỗi lặp: thời điểm gốc của lần đó (kể cả lần bị xoá riêng)
};
export type DongMoi = {
  gcal_id: string; tieu_de: string; ghi_chu: string | null; bat_dau: string; ket_thuc: string; ca_ngay: boolean; gcal_sua_luc: string | null;
};
export type DongCu = {
  id: string; gcal_id: string; gcal_sua_luc: string | null; xoa_luc: string | null;
  gcal_ban?: boolean; lap?: string; // 4.2: ban = có thay đổi ở Harry AI chưa đẩy; lap != 'none' = sự kiện lặp (gốc)
  // 4.3: nội dung + giờ sửa cuối ở Harry (để xử lý xung đột "sửa sau cùng thắng")
  sua_luc?: string; tieu_de?: string; ghi_chu?: string | null; bat_dau?: string; ket_thuc?: string; ca_ngay?: boolean;
  lap_den?: string | null; lap_ngoai?: string[] | null;
};

// ===================== 4.3: xung đột "sửa sau cùng thắng" + nhật ký =====================
export type NhatKyMoi = {
  su_kien_id: string | null; tieu_de: string; loai: 'xung_dot' | 'xoa_le'; ben_thang: 'harry' | 'google'; tom_tat: string; ban_cu: Record<string, unknown> | null;
};

// Quy tắc: bên có thời điểm sửa SAU hơn thắng (Harry: su_kien.sua_luc; Google: trường "updated"). Bằng nhau / không biết giờ Google => Harry thắng (an toàn hơn: không bỏ bản người dùng vừa gõ).
export function sauCungThang(suaLucHarry: string | null | undefined, updatedGoogle: string | null | undefined): 'harry' | 'google' {
  const h = suaLucHarry ? Date.parse(suaLucHarry) : NaN, g = updatedGoogle ? Date.parse(updatedGoogle) : NaN;
  if (isNaN(g)) return 'harry';
  if (isNaN(h)) return 'harry'; // không biết giờ sửa ở Harry: giữ bản Harry (không bao giờ ghi đè thầm)
  return g > h ? 'google' : 'harry';
}

const gioHienThi = (iso: string | undefined) => {
  const t = iso ? Date.parse(iso) : NaN;
  if (isNaN(t)) return '?';
  const d = new Date(t + VN).toISOString();
  return `${d.slice(11, 16)} ${d.slice(8, 10)}/${d.slice(5, 7)}`;
};
const cat = (x: unknown, n = 60) => { const s = String(x ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };

type NoiDungSo = { tieu_de?: string; ghi_chu?: string | null; bat_dau?: string; ket_thuc?: string; ca_ngay?: boolean };
// Những điểm khác nhau (tiếng Việt, ngắn) từ phiên bản a sang b. Rỗng = giống nhau.
export function khacNoiDung(a: NoiDungSo, b: NoiDungSo): string[] {
  const out: string[] = [];
  if ((a.tieu_de || '').trim() !== (b.tieu_de || '').trim()) out.push(`tiêu đề “${cat(a.tieu_de)}” → “${cat(b.tieu_de)}”`);
  if ((a.ghi_chu || '').trim() !== (b.ghi_chu || '').trim()) out.push(`ghi chú “${cat(a.ghi_chu, 40)}” → “${cat(b.ghi_chu, 40)}”`);
  const sai = (x?: string, y?: string) => Date.parse(x || '') !== Date.parse(y || '');
  if (sai(a.bat_dau, b.bat_dau)) out.push(`bắt đầu ${gioHienThi(a.bat_dau)} → ${gioHienThi(b.bat_dau)}`);
  if (sai(a.ket_thuc, b.ket_thuc)) out.push(`kết thúc ${gioHienThi(a.ket_thuc)} → ${gioHienThi(b.ket_thuc)}`);
  if (!!a.ca_ngay !== !!b.ca_ngay) out.push(b.ca_ngay ? 'thành cả ngày' : 'bỏ cả ngày');
  return out;
}

// Bản chụp đầy đủ một dòng Harry (để lưu vào nhật ký trước khi bị ghi đè)
export function chupDong(r: { tieu_de?: string; ghi_chu?: string | null; bat_dau?: string; ket_thuc?: string; ca_ngay?: boolean; xoa_luc?: string | null; lap?: string; lap_den?: string | null; lap_ngoai?: string[] | null; sua_luc?: string }): Record<string, unknown> {
  return { tieu_de: r.tieu_de, ghi_chu: r.ghi_chu ?? null, bat_dau: r.bat_dau, ket_thuc: r.ket_thuc, ca_ngay: !!r.ca_ngay, xoa_luc: r.xoa_luc ?? null, lap: r.lap, lap_den: r.lap_den ?? null, lap_ngoai: r.lap_ngoai ?? null, sua_luc: r.sua_luc };
}

export const patchTuGoogle = (d: DongMoi, bay: string): Record<string, unknown> => ({
  tieu_de: d.tieu_de, ghi_chu: d.ghi_chu, bat_dau: d.bat_dau, ket_thuc: d.ket_thuc, ca_ngay: d.ca_ngay, gcal_sua_luc: d.gcal_sua_luc, sua_luc: bay,
});

// Google đã đổi sự kiện này kể từ lần đồng bộ trước? (updated khác gcal_sua_luc đã lưu)
const googleDoi = (cu: { gcal_sua_luc?: string | null }, upd: string | null | undefined) => {
  const g = upd ? Date.parse(upd) : NaN;
  if (isNaN(g)) return false;
  return !cu.gcal_sua_luc || Date.parse(cu.gcal_sua_luc) !== g;
};

export type KqXungDot =
  | { kq: 'khong' }                                                              // Google không đổi / không khác nội dung: cứ đẩy bình thường
  | { kq: 'harry'; log?: NhatKyMoi }                                             // Harry thắng: đẩy lên Google (ghi log nếu ghi đè bản khác)
  | { kq: 'google'; patch: Record<string, unknown>; log?: NhatKyMoi };          // Google thắng: kéo về Harry, KHÔNG đẩy

// Trước khi đẩy một dòng Harry đang "bẩn" lên Google: xem Google có đổi sự kiện đó từ lần đồng bộ trước không (ev = sự kiện Google vừa GET về).
export function giaiXungDot(r: DongDay, ev: GSuKien, bay: string): KqXungDot {
  if (!googleDoi(r, ev.updated)) return { kq: 'khong' };
  const gThang = sauCungThang(r.sua_luc, ev.updated) === 'google';
  const base = { su_kien_id: r.id, tieu_de: r.tieu_de, loai: 'xung_dot' as const };
  if (ev.status === 'cancelled') {
    if (r.xoa_luc) return { kq: 'khong' }; // cả hai cùng xoá
    if (gThang) return { kq: 'google', patch: { xoa_luc: bay, sua_luc: bay }, log: { ...base, ben_thang: 'google', tom_tat: 'Bạn sửa ở Harry AI nhưng Google xoá sự kiện sau đó → sự kiện được chuyển vào thùng rác (bản của bạn còn trong thùng rác và nhật ký).', ban_cu: chupDong(r) } };
    return { kq: 'harry', log: { ...base, ben_thang: 'harry', tom_tat: 'Google đã xoá sự kiện nhưng bạn sửa ở Harry AI sau đó → sự kiện được tạo lại bên Google bằng bản của bạn.', ban_cu: null } };
  }
  const m = anhXaSuKien(ev);
  if (!m || m.loai !== 'sk') return { kq: 'khong' };
  const khac = khacNoiDung(r, m.dong);
  if (r.xoa_luc) { // Harry bỏ vào thùng rác, Google sửa
    if (gThang) return { kq: 'google', patch: { ...patchTuGoogle(m.dong, bay), xoa_luc: null }, log: { ...base, ben_thang: 'google', tom_tat: 'Bạn xoá ở Harry AI nhưng Google sửa sau đó → sự kiện được khôi phục bằng bản Google' + (khac.length ? ': ' + khac.join('; ') : '') + '.', ban_cu: chupDong(r) } };
    return { kq: 'harry', log: { ...base, ben_thang: 'harry', tom_tat: 'Bạn xoá ở Harry AI sau khi Google sửa → Google xoá theo; bản Google trước đó lưu trong nhật ký' + (khac.length ? ': ' + khac.join('; ') : '') + '.', ban_cu: { ...m.dong } } };
  }
  if (!khac.length) return { kq: 'khong' };
  if (gThang) return { kq: 'google', patch: patchTuGoogle(m.dong, bay), log: { ...base, ben_thang: 'google', tom_tat: 'Bản ở Harry AI bị thay bằng bản Google (Google sửa sau): ' + khac.join('; ') + '.', ban_cu: chupDong(r) } };
  return { kq: 'harry', log: { ...base, ben_thang: 'harry', tom_tat: 'Bản ở Google bị thay bằng bản Harry AI (Harry sửa sau); bản Google cũ lưu trong nhật ký. Khác nhau (Harry → Google): ' + khac.join('; ') + '.', ban_cu: { ...m.dong } } };
}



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
  them: DongMoi[]; sua: { id: string; patch: Record<string, unknown>; nhatKy?: NhatKyMoi }[]; huy: string[]; // huy = id dòng su_kien cần đưa vào thùng rác
  huyLog: Map<string, NhatKyMoi>; // 4.3: huỷ do Google xoá SAU lần sửa ở Harry (cần ghi nhật ký trước)
  boQua: number; khongDoc: number; tong: number; // tong = số sự kiện (không huỷ) Google trả về
  daThay: Set<string>; // mọi gcal_id Google nhắc tới (kể cả đã huỷ)
};

// Lập kế hoạch: KHÔNG nhân đôi (theo gcal_id), không hồi sinh dòng đã trong thùng rác, không ghi đè nếu Google không đổi
// boQuaGoc (4.2): gcal_id của sự kiện Harry AI đã đẩy sang Google (sự kiện LẶP, hoặc dòng đang chờ xoá bên Google).
// Mọi lần bung (recurringEventId) của gốc đó, và chính sự kiện đó, bị bỏ qua => cái vừa đẩy sang không bị kéo lại thành bản mới.
export function lapKeHoach(events: GSuKien[], daCo: Map<string, DongCu>, bay: string, boQuaGoc?: Set<string>): KeHoach {
  const kh: KeHoach = { them: [], sua: [], huy: [], huyLog: new Map(), boQua: 0, khongDoc: 0, tong: 0, daThay: new Set() };
  const gap = new Set<string>();
  for (const g of events) {
    if (boQuaGoc && g && ((typeof g.recurringEventId === 'string' && boQuaGoc.has(g.recurringEventId)) || (typeof g.id === 'string' && boQuaGoc.has(g.id)))) {
      if (typeof g.id === 'string') kh.daThay.add(g.id);
      if (typeof g.recurringEventId === 'string') kh.daThay.add(g.recurringEventId);
      kh.boQua++; continue;
    }
    const m = anhXaSuKien(g);
    if (!m) { kh.khongDoc++; continue; }
    const id = m.loai === 'huy' ? m.gcal_id : m.dong.gcal_id;
    kh.daThay.add(id);
    if (gap.has(id)) continue; // trùng giữa các trang
    gap.add(id);
    const cu = daCo.get(id);
    if (m.loai === 'huy') {
      if (!cu || cu.xoa_luc) { kh.boQua++; continue; }
      if (!cu.gcal_ban) { kh.huy.push(cu.id); continue; }
      // Dòng có thay đổi chưa đẩy: Google xoá SAU lần sửa cuối ở Harry thì Google thắng (vào thùng rác, KHÔNG xoá cứng); không thì Harry thắng, sẽ được tạo lại
      if (googleDoi(cu, g.updated) && sauCungThang(cu.sua_luc, g.updated) === 'google') {
        kh.huy.push(cu.id);
        kh.huyLog.set(cu.id, { su_kien_id: cu.id, tieu_de: cu.tieu_de || '', loai: 'xung_dot', ben_thang: 'google', tom_tat: 'Bạn sửa ở Harry AI nhưng Google xoá sự kiện sau đó → sự kiện được chuyển vào thùng rác (bản của bạn còn trong thùng rác và nhật ký).', ban_cu: chupDong(cu) });
      } else kh.boQua++;
      continue;
    }
    kh.tong++;
    if (!cu) { kh.them.push(m.dong); continue; }
    // 4.3 (thay quy tắc tạm của 4.2 "dòng đang bẩn thì Harry thắng"): xung đột = dòng ở Harry có thay đổi chưa đẩy MÀ Google cũng đã đổi => bên sửa SAU CÙNG thắng
    let nhatKy: NhatKyMoi | undefined;
    const patch: Record<string, unknown> = patchTuGoogle(m.dong, bay);
    if (cu.xoa_luc) { // đã bỏ vào thùng rác: không tự hồi sinh, TRỪ khi lệnh xoá chưa đẩy mà Google lại sửa sau đó
      if (!(cu.gcal_ban && googleDoi(cu, m.dong.gcal_sua_luc) && sauCungThang(cu.sua_luc, m.dong.gcal_sua_luc) === 'google')) { kh.boQua++; continue; }
      patch.xoa_luc = null;
      const khac = khacNoiDung(cu, m.dong);
      nhatKy = { su_kien_id: cu.id, tieu_de: cu.tieu_de || '', loai: 'xung_dot', ben_thang: 'google', tom_tat: 'Bạn xoá ở Harry AI nhưng Google sửa sau đó → sự kiện được khôi phục bằng bản Google' + (khac.length ? ': ' + khac.join('; ') : '') + '.', ban_cu: chupDong(cu) };
    } else if (cu.gcal_ban) {
      if (!googleDoi(cu, m.dong.gcal_sua_luc)) { kh.boQua++; continue; } // Google không đổi: bản Harry sẽ được đẩy lên
      if (sauCungThang(cu.sua_luc, m.dong.gcal_sua_luc) === 'harry') { kh.boQua++; continue; } // Harry sửa sau: giữ, đẩy lên (xử lý + ghi nhật ký ở day_di)
      const khac = khacNoiDung(cu, m.dong);
      if (khac.length) nhatKy = { su_kien_id: cu.id, tieu_de: cu.tieu_de || '', loai: 'xung_dot', ben_thang: 'google', tom_tat: 'Bản ở Harry AI bị thay bằng bản Google (Google sửa sau): ' + khac.join('; ') + '.', ban_cu: chupDong(cu) };
    } else if (cu.gcal_sua_luc && m.dong.gcal_sua_luc && Date.parse(cu.gcal_sua_luc) === Date.parse(m.dong.gcal_sua_luc)) { kh.boQua++; continue; }
    kh.sua.push({ id: cu.id, patch, ...(nhatKy ? { nhatKy } : {}) });
  }
  return kh;
}

// Dòng Harry AI (có gcal_id, chưa xoá, nằm trong cửa sổ kéo) mà Google không còn nhắc tới => đã bị xoá bên Google
export function bienMat(dongTrongCuaSo: DongCu[], daThay: Set<string>): string[] {
  // 4.2: bỏ qua sự kiện lặp (gốc không hiện trong danh sách singleEvents) và dòng đang có thay đổi chưa đẩy
  return dongTrongCuaSo.filter((d) => !d.xoa_luc && d.gcal_id && !daThay.has(d.gcal_id) && !d.gcal_ban && (!d.lap || d.lap === 'none')).map((d) => d.id);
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

// ===================== 4.2: đẩy Harry AI -> Google =====================

export type DongDay = {
  id: string; tieu_de: string; ghi_chu: string | null; bat_dau: string; ket_thuc: string; ca_ngay: boolean;
  xoa_luc: string | null; lap: string; lap_den: string | null; lap_ngoai: string[] | null; gcal_id: string | null; sua_luc: string; gcal_sua_luc?: string | null;
};

// Thời điểm (ms) -> 'YYYY-MM-DD' / 'YYYY-MM-DDTHH:MM:SS+07:00' / 'YYYYMMDDTHHMMSS' theo giờ VN
export const ngayVN = (ms: number) => new Date(ms + VN).toISOString().slice(0, 10);
export const gioVNCoMui = (ms: number) => new Date(ms + VN).toISOString().slice(0, 19) + '+07:00';
const gioVNGon = (ms: number) => new Date(ms + VN).toISOString().slice(0, 19).replace(/[-:]/g, '');
const utcGon = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z';

// id do Harry AI tự đặt khi tạo bên Google: 'h' + 32 ký tự hex của uuid (Google cho phép a-v, 0-9). Nhờ vậy tạo lại không bao giờ nhân đôi.
export const idHarry = (uuid: string) => 'h' + String(uuid).toLowerCase().replace(/[^0-9a-f]/g, '');
// id một lần bung từ sự kiện lặp bên Google: <gốc>_20261210 hoặc <gốc>_20261210T020000Z
export const laLanBung = (id: string | null | undefined) => !!id && /_\d{8}(T\d{6}Z)?$/.test(id);

const FREQ: Record<string, string> = { day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY' };

// Dòng su_kien lặp -> mảng recurrence của Google (RRULE + UNTIL + EXDATE)
export function recurrenceCua(r: DongDay): string[] | null {
  const f = FREQ[r.lap];
  if (!f) return null;
  const bd = Date.parse(r.bat_dau);
  const out: string[] = [];
  let rule = 'RRULE:FREQ=' + f;
  if (r.lap_den && /^\d{4}-\d{2}-\d{2}$/.test(r.lap_den)) {
    // "lặp đến hết ngày lap_den" (giờ VN); UNTIL không được trước ngày bắt đầu
    const hetNgay = Date.parse(r.lap_den + 'T00:00:00+07:00') + NGAY - 1000;
    const tu = Math.max(hetNgay, Date.parse(ngayVN(bd) + 'T00:00:00+07:00') + NGAY - 1000);
    rule += ';UNTIL=' + (r.ca_ngay ? ngayVN(tu).replace(/-/g, '') : utcGon(tu));
  }
  out.push(rule);
  const ngoai = (Array.isArray(r.lap_ngoai) ? r.lap_ngoai : []).map((x) => Date.parse(x)).filter((x) => !isNaN(x)).sort((a, b) => a - b);
  if (ngoai.length) {
    out.push(r.ca_ngay
      ? 'EXDATE;VALUE=DATE:' + ngoai.map((t) => ngayVN(t).replace(/-/g, '')).join(',')
      : `EXDATE;TZID=${MUI_GIO}:` + ngoai.map(gioVNGon).join(','));
  }
  return out;
}

// Dòng su_kien -> nội dung sự kiện Google. che='them': tạo mới; che='sua': patch (trường rỗng gửi null để xoá; status=confirmed để khôi phục sự kiện đã xoá)
export function thanSuKien(r: DongDay, che: 'them' | 'sua'): Record<string, unknown> {
  const bd = Date.parse(r.bat_dau);
  let kt = Date.parse(r.ket_thuc);
  if (!(kt > bd)) kt = bd + (r.ca_ngay ? NGAY : 15 * 60000);
  const sua = che === 'sua';
  const o: Record<string, unknown> = { summary: (r.tieu_de || '').trim() || '(Không tiêu đề)', description: r.ghi_chu || '', extendedProperties: { private: { harry_id: r.id } } };
  if (r.ca_ngay) {
    const d1 = ngayVN(bd);
    let d2 = ngayVN(kt);
    if (d2 <= d1) d2 = ngayVN(Date.parse(d1 + 'T00:00:00+07:00') + NGAY);
    o.start = sua ? { date: d1, dateTime: null, timeZone: null } : { date: d1 };
    o.end = sua ? { date: d2, dateTime: null, timeZone: null } : { date: d2 };
  } else {
    o.start = sua ? { dateTime: gioVNCoMui(bd), timeZone: MUI_GIO, date: null } : { dateTime: gioVNCoMui(bd), timeZone: MUI_GIO };
    o.end = sua ? { dateTime: gioVNCoMui(kt), timeZone: MUI_GIO, date: null } : { dateTime: gioVNCoMui(kt), timeZone: MUI_GIO };
  }
  const rc = recurrenceCua(r);
  if (rc) o.recurrence = rc;
  else if (sua && !laLanBung(r.gcal_id)) o.recurrence = null; // gỡ lặp nếu trước đó là sự kiện lặp
  if (sua) o.status = 'confirmed';
  return o;
}

export type KieuLoiGhi = 'het_han' | 'thieu_quyen' | 'tam' | 'mat' | 'trung' | 'hong';
// Phân loại phản hồi lỗi của Calendar API khi tạo/sửa/xoá (status 0 = mất mạng / quá thời gian chờ)
export function phanLoaiGhi(status: number, body: any): KieuLoiGhi {
  if (status === 0 || status === 429 || status >= 500) return 'tam';
  if (status === 401) return 'het_han';
  if (status === 404 || status === 410) return 'mat';
  if (status === 409) return 'trung';
  if (status === 403) {
    const e = body && body.error;
    const ma = typeof e === 'string' ? e : e && typeof e.status === 'string' ? e.status : '';
    const ly = e && typeof e === 'object' && Array.isArray(e.errors) && e.errors[0] ? String(e.errors[0].reason || '') : '';
    if (/rateLimit|userRateLimit|quota|usageLimits/i.test(ly)) return 'tam';
    if (/insufficient|scope/i.test(ly + ma) || ma === 'PERMISSION_DENIED') return 'thieu_quyen';
    return 'hong';
  }
  return 'hong';
}

export function loiGhiTiengViet(kieu: KieuLoiGhi, status: number): string {
  if (kieu === 'tam') return status === 0 ? 'Không kết nối được tới Google Calendar (mạng hoặc quá thời gian chờ). Sẽ thử lại lần sau.' : `Google đang bận hoặc giới hạn lượt gọi (${status}). Sẽ thử lại lần sau.`;
  if (kieu === 'thieu_quyen') return 'Chưa có quyền ghi vào Google Calendar. Hãy vào Cài đặt > Google Calendar bấm “Kết nối lại” và cho phép chỉnh sửa sự kiện.';
  if (kieu === 'het_han') return 'Google không chấp nhận quyền đã lưu. Hãy vào Cài đặt > Google Calendar bấm “Kết nối lại”.';
  return `Google từ chối một sự kiện (mã ${status}); các sự kiện khác vẫn được đẩy.`;
}
