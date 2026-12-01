// Edge Function "gcal-dong-bo" (giai đoạn 4.1): kết nối Google Calendar (lịch CHÍNH) và KÉO sự kiện về bảng su_kien.
// Giai đoạn 4.2: thêm hành động day_di = ĐẨY tạo/sửa/xoá sự kiện từ bảng su_kien sang Google (lịch chính).
// Hành động (POST JSON { hanh_dong }): luu_khoa { refresh_token, email? } | keo_ve | day_di | ngat_ket_noi.
// Quyền: chủ app (token đăng nhập + la_chu_app()) cho mọi hành động; hoặc header x-cron-key = CRON_KEY (chỉ keo_ve và day_di, dành cho 4.3).
// Secrets (Supabase > Edge Functions > Secrets): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, CRON_KEY.
// SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY có sẵn tự động. Tắt "Verify JWT" khi deploy.
// Refresh token chỉ nằm trong bảng gcal_khoa (không policy cho trình duyệt) và KHÔNG BAO GIỜ nằm trong phản hồi.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { bienMat, coQuyenGhi, cuaSo, dichLoiGoogle, idHarry, khoaDung, laRefreshToken, lapKeHoach, loiGhiTiengViet, phanLoaiGhi, rutEmail, SCOPE_LICH, thanSuKien } from './loi.ts';
import type { DongCu, DongDay, GSuKien, KieuLoiGhi } from './loi.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS },
});
// Lỗi "dự kiến" (cấu hình, Google...) trả 200 + ok:false để giao diện hiện thông báo tiếng Việt
const thatBai = (loi: string, extra: Record<string, unknown> = {}) => json({ ok: false, loi, ...extra });

const THIEU_SECRET = 'Chưa cài GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET trong Supabase (Edge Functions > Secrets). Xem docs/huong-dan-4.1.md.';
const CHUNK = 100;
const GOOGLE_SU_KIEN = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const TOI_DA_MOT_LAN = 50; // số dòng xử lý tối đa mỗi lần day_di (giao diện gọi lại nếu còn)
const NGAN_SACH_MS = 45000; // dừng nhận việc mới sau 45 giây (giới hạn function ~150 giây)

type TokenKq = { ok: true; token: string; scope: string } | { ok: false; loi: string; canKetNoiLai: boolean };

async function doiToken(refresh: string): Promise<TokenKq> {
  const id = Deno.env.get('GOOGLE_CLIENT_ID'), sec = Deno.env.get('GOOGLE_CLIENT_SECRET');
  if (!id || !sec) return { ok: false, loi: THIEU_SECRET, canKetNoiLai: false };
  let res: Response;
  try {
    res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(15000),
      body: new URLSearchParams({ client_id: id, client_secret: sec, refresh_token: refresh, grant_type: 'refresh_token' }).toString(),
    });
  } catch (_) { return { ok: false, loi: 'Không kết nối được tới Google (mạng hoặc quá thời gian chờ).', canKetNoiLai: false }; }
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || typeof j.access_token !== 'string') { const l = dichLoiGoogle(res.status, j, 'token'); return { ok: false, loi: l.loi, canKetNoiLai: l.canKetNoiLai }; }
  return { ok: true, token: j.access_token, scope: typeof j.scope === 'string' ? j.scope : '' };
}

async function ghiTrangThai(sb: any, p: Record<string, unknown>) {
  try { await sb.from('gcal_trang_thai').upsert({ id: 1, ...p, cap_nhat_luc: new Date().toISOString() }, { onConflict: 'id' }); } catch (_) { /* không chặn */ }
}

// ===== 4.2: đẩy Harry AI -> Google =====
type KqGoogle = { status: number; j: any };
async function gGoi(token: string, method: string, id: string | null, body?: unknown): Promise<KqGoogle> {
  const url = GOOGLE_SU_KIEN + (id ? '/' + encodeURIComponent(id) : '');
  try {
    const res = await fetch(url, {
      method, signal: AbortSignal.timeout(20000),
      headers: { Authorization: 'Bearer ' + token, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const j: any = await res.json().catch(() => ({}));
    return { status: res.status, j };
  } catch (_) { return { status: 0, j: {} }; }
}
const thanhCong = (s: number) => s >= 200 && s < 300;

// Lỗi buộc dừng cả đợt đẩy (làm tiếp lần sau)
class DungSom extends Error { constructor(public kieu: KieuLoiGhi, public status: number) { super(kieu); } }

async function dayDi(sb: any, token: string, coGhi: boolean, loiCuoi: (l: string, c?: boolean) => Promise<Response>): Promise<Response> {
  // Chưa có quyền ghi: bỏ qua êm (không lỗi, không đụng dữ liệu); các thay đổi vẫn nằm chờ (gcal_ban) tới khi cấp quyền
  if (!coGhi) {
    await ghiTrangThai(sb, { co_quyen_ghi: false });
    return json({ ok: true, day: 0, tao: 0, sua: 0, xoa: 0, thieu_quyen_ghi: true, con_lai: false });
  }
  const bat = Date.now();
  const tt = await sb.from('gcal_trang_thai').select('so_da_day').eq('id', 1).maybeSingle();
  if (tt.error) return loiCuoi('Đọc trạng thái lỗi (đã chạy sql/4.2-google-day-di.sql chưa?)');
  let tao = 0, sua = 0, xoa = 0, loiHong = 0, thu = 0;
  let loi: string | null = null, thieuQuyen = false, hetHan = false, conLai = false;

  // Lưu kết quả một dòng: (1) gcal_id + updated của Google; (2) xoá cờ bẩn CHỈ KHI người dùng chưa sửa tiếp trong lúc đẩy
  const luuDong = async (r: DongDay, gcalId: string | null, updated: string | null) => {
    const p: Record<string, unknown> = {};
    if (gcalId && gcalId !== r.gcal_id) p.gcal_id = gcalId;
    if (updated) { const t = Date.parse(updated); if (!isNaN(t)) p.gcal_sua_luc = new Date(t).toISOString(); }
    if (Object.keys(p).length) {
      const w1 = await sb.from('su_kien').update(p).eq('id', r.id);
      if (w1.error) throw new Error('Ghi gcal_id lỗi: ' + String(w1.error.message || '').slice(0, 150));
    }
    const w2 = await sb.from('su_kien').update({ gcal_day_luc: new Date().toISOString(), gcal_ban: false }).eq('id', r.id).eq('sua_luc', r.sua_luc);
    if (w2.error) throw new Error('Đánh dấu đã đẩy lỗi: ' + String(w2.error.message || '').slice(0, 150));
  };
  const kiemLoi = (k: KqGoogle): KieuLoiGhi => {
    const kieu = phanLoaiGhi(k.status, k.j);
    if (kieu === 'tam' || kieu === 'het_han' || kieu === 'thieu_quyen') throw new DungSom(kieu, k.status);
    return kieu;
  };

  // Tạo bên Google (id do Harry đặt => an toàn khi gọi lại). Trả {id, updated}
  const taoMoi = async (r: DongDay, datId: boolean): Promise<{ id: string; updated: string | null } | null> => {
    const body: Record<string, unknown> = thanSuKien(r, 'them');
    if (datId) body.id = idHarry(r.id);
    const k = await gGoi(token, 'POST', null, body);
    if (thanhCong(k.status) && typeof k.j.id === 'string') { tao++; return { id: k.j.id, updated: k.j.updated || null }; }
    const kieu = kiemLoi(k);
    if (kieu === 'trung' && datId) { // đã tồn tại (lần trước đã tạo mà chưa kịp ghi lại, hoặc đã xoá trước đó) => sửa + khôi phục
      const k2 = await gGoi(token, 'PATCH', idHarry(r.id), thanSuKien(r, 'sua'));
      if (thanhCong(k2.status) && typeof k2.j.id === 'string') { sua++; return { id: k2.j.id, updated: k2.j.updated || null }; }
      const kieu2 = kiemLoi(k2);
      if (kieu2 === 'mat') return await taoMoi(r, false);
      return null;
    }
    return null;
  };

  const xuLy = async (r: DongDay) => {
    if (r.xoa_luc) { // vào thùng rác => xoá bên Google (giữ gcal_id để khôi phục được)
      if (!r.gcal_id) { await luuDong(r, null, null); return; } // chưa từng đẩy: không có gì để xoá
      const k = await gGoi(token, 'DELETE', r.gcal_id);
      if (thanhCong(k.status)) xoa++;
      else if (kiemLoi(k) !== 'mat') { loiHong++; return; } // 404/410: đã mất bên Google => coi như xong
      await luuDong(r, null, null);
      return;
    }
    if (!r.gcal_id) { // sự kiện mới (hoặc khôi phục dòng chưa từng đẩy)
      const x = await taoMoi(r, true);
      if (!x) { loiHong++; return; }
      await luuDong(r, x.id, x.updated);
      return;
    }
    // sửa / khôi phục từ thùng rác (status=confirmed)
    const k = await gGoi(token, 'PATCH', r.gcal_id, thanSuKien(r, 'sua'));
    if (thanhCong(k.status) && typeof k.j.id === 'string') { sua++; await luuDong(r, k.j.id, k.j.updated || null); return; }
    const kieu = kiemLoi(k);
    if (kieu === 'mat') { // đã bị xoá hẳn bên Google nhưng ở Harry vẫn còn => Harry thắng: tạo lại (id mới)
      const x = await taoMoi(r, false);
      if (!x) { loiHong++; return; }
      await luuDong(r, x.id, x.updated);
      return;
    }
    loiHong++;
  };

  try {
    // 1) Xoá hẳn khỏi thùng rác => xoá bên Google
    const xc = await sb.from('gcal_xoa_cho').select('gcal_id').order('tao_luc').limit(TOI_DA_MOT_LAN);
    if (xc.error) return loiCuoi('Đọc gcal_xoa_cho lỗi (đã chạy sql/4.2-google-day-di.sql chưa?)');
    for (const d of (xc.data || []) as { gcal_id: string }[]) {
      if (Date.now() - bat > NGAN_SACH_MS) { conLai = true; break; }
      thu++;
      const k = await gGoi(token, 'DELETE', d.gcal_id);
      if (thanhCong(k.status)) xoa++;
      else if (kiemLoi(k) !== 'mat') { loiHong++; continue; }
      const w = await sb.from('gcal_xoa_cho').delete().eq('gcal_id', d.gcal_id);
      if (w.error) throw new Error('Xoá khỏi hàng chờ lỗi: ' + String(w.error.message || '').slice(0, 150));
    }
    // 2) Dòng có thay đổi chưa đẩy, cũ nhất trước
    const bn = await sb.from('su_kien').select('*').eq('gcal_ban', true).order('sua_luc').limit(TOI_DA_MOT_LAN);
    if (bn.error) return loiCuoi('Đọc su_kien lỗi (đã chạy sql/4.2-google-day-di.sql chưa?)');
    const dong = (bn.data || []) as DongDay[];
    if (dong.length >= TOI_DA_MOT_LAN) conLai = true;
    for (const r of dong) {
      if (Date.now() - bat > NGAN_SACH_MS) { conLai = true; break; }
      thu++;
      await xuLy(r);
    }
  } catch (e) {
    if (e instanceof DungSom) {
      conLai = true;
      if (e.kieu === 'thieu_quyen') { thieuQuyen = true; }
      else if (e.kieu === 'het_han') { hetHan = true; loi = loiGhiTiengViet('het_han', e.status); }
      else loi = loiGhiTiengViet('tam', e.status);
    } else { loi = 'Đẩy sang Google gặp lỗi: ' + String((e as Error).message || e).slice(0, 200); conLai = true; }
  }
  if (!loi && loiHong > 0) loi = `${loiHong} sự kiện bị Google từ chối nên chưa đẩy được; các sự kiện khác vẫn được đẩy.`;
  const day = tao + sua + xoa;
  const tong = (tt.data && typeof tt.data.so_da_day === 'number' ? tt.data.so_da_day : 0) + day;
  const tr: Record<string, unknown> = { co_quyen_ghi: !thieuQuyen };
  if (thu > 0 || loi || thieuQuyen) { tr.lan_day_cuoi = new Date().toISOString(); tr.so_da_day = tong; tr.loi_day_cuoi = thieuQuyen ? loiGhiTiengViet('thieu_quyen', 403) : loi; }
  if (hetHan) { tr.da_ket_noi = false; tr.can_ket_noi_lai = true; }
  await ghiTrangThai(sb, tr);
  if (hetHan) await sb.from('gcal_khoa').delete().eq('id', 1);
  return json({
    ok: !loi && !thieuQuyen, day, tao, sua, xoa, loi_dong: loiHong, con_lai: conLai && !hetHan && !thieuQuyen,
    ...(thieuQuyen ? { thieu_quyen_ghi: true } : {}), ...(loi ? { loi, can_ket_noi_lai: hetHan } : {}),
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ loi: 'Phương thức không hỗ trợ' }, 405);
  const URL_ = Deno.env.get('SUPABASE_URL')!;
  const sb: any = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // ----- Quyền -----
  let laCron = false;
  const cron = req.headers.get('x-cron-key');
  if (cron !== null) {
    if (!(await khoaDung(cron, Deno.env.get('CRON_KEY')))) return json({ loi: 'Không có quyền' }, 403);
    laCron = true;
  } else {
    const auth = req.headers.get('authorization') || '';
    if (!auth.startsWith('Bearer ') || auth.length < 20) return json({ loi: 'Chưa đăng nhập' }, 401);
    const nguoi: any = createClient(URL_, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: chu, error } = await nguoi.rpc('la_chu_app');
    if (error || chu !== true) return json({ loi: 'Chỉ chủ app được dùng' }, 403);
  }

  let b: any = null;
  try { b = await req.json(); } catch (_) { return json({ loi: 'Nội dung không phải JSON' }, 400); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return json({ loi: 'Nội dung không hợp lệ' }, 400);
  const hd = b.hanh_dong;
  if (hd !== 'luu_khoa' && hd !== 'keo_ve' && hd !== 'day_di' && hd !== 'ngat_ket_noi') return json({ loi: 'Hành động không hợp lệ' }, 400);
  if (laCron && hd !== 'keo_ve' && hd !== 'day_di') return json({ loi: 'Khoá hẹn giờ chỉ được kéo về / đẩy đi' }, 403);

  // ----- luu_khoa -----
  if (hd === 'luu_khoa') {
    if (!laRefreshToken(b.refresh_token)) return json({ loi: 'Khoá không hợp lệ' }, 400);
    const email = rutEmail(b.email);
    const t = await doiToken(b.refresh_token); // thử đổi ngay: khoá hỏng/thiếu quyền thì KHÔNG lưu
    if (!t.ok) return thatBai(t.loi, { can_ket_noi_lai: t.canKetNoiLai });
    if (t.scope && !t.scope.includes(SCOPE_LICH)) return thatBai('Google chưa cấp quyền xem lịch (bạn có thể đã bỏ chọn ô Calendar). Hãy bấm Kết nối lại và tick đủ quyền.', { can_ket_noi_lai: true });
    const w = await sb.from('gcal_khoa').upsert({ id: 1, refresh_token: b.refresh_token, email, cap_nhat_luc: new Date().toISOString() }, { onConflict: 'id' });
    if (w.error) return thatBai('Không lưu được khoá (đã chạy sql/4.1-google-calendar.sql chưa?)');
    await ghiTrangThai(sb, { da_ket_noi: true, email, loi_cuoi: null, can_ket_noi_lai: false, co_quyen_ghi: coQuyenGhi(t.scope), loi_day_cuoi: null });
    return json({ ok: true, email, co_quyen_ghi: coQuyenGhi(t.scope) });
  }

  // ----- ngat_ket_noi -----
  if (hd === 'ngat_ket_noi') {
    const k = await sb.from('gcal_khoa').select('refresh_token').eq('id', 1).maybeSingle();
    const rt = k && k.data && k.data.refresh_token;
    const d = await sb.from('gcal_khoa').delete().eq('id', 1);
    if (d.error) return thatBai('Không xoá được khoá');
    await ghiTrangThai(sb, { da_ket_noi: false, email: null, loi_cuoi: null, can_ket_noi_lai: false, co_quyen_ghi: false, loi_day_cuoi: null });
    // Báo Google thu hồi quyền (cố gắng hết sức, lỗi bỏ qua; sự kiện đã kéo về vẫn giữ nguyên)
    if (rt) { try { await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: rt }).toString(), signal: AbortSignal.timeout(8000) }); } catch (_) { /* bỏ qua */ } }
    return json({ ok: true });
  }

  // ----- keo_ve / day_di: cần khoá + access token -----
  const loiCuoi = async (loi: string, canKetNoiLai = false, extra: Record<string, unknown> = {}) => {
    await ghiTrangThai(sb, canKetNoiLai ? { da_ket_noi: false, loi_cuoi: loi, can_ket_noi_lai: true } : { loi_cuoi: loi });
    return thatBai(loi, { can_ket_noi_lai: canKetNoiLai, ...extra });
  };
  const k = await sb.from('gcal_khoa').select('refresh_token').eq('id', 1).maybeSingle();
  if (k.error) return thatBai('Không đọc được khoá (đã chạy sql/4.1-google-calendar.sql chưa?)');
  if (!k.data || !k.data.refresh_token) return thatBai('Chưa kết nối Google Calendar. Vào Cài đặt > Google Calendar > Kết nối.');
  const t = await doiToken(k.data.refresh_token);
  if (!t.ok) {
    if (t.canKetNoiLai) await sb.from('gcal_khoa').delete().eq('id', 1); // khoá đã vô dụng: xoá đi, người dùng kết nối lại
    return loiCuoi(t.loi, t.canKetNoiLai);
  }

  const coGhi = coQuyenGhi(t.scope);
  if (hd === 'day_di') return await dayDi(sb, t.token, coGhi, loiCuoi);

  const now = Date.now();
  const cs = cuaSo(now);
  const events: GSuKien[] = [];
  let pageToken = '', trang = 0, doDang = false;
  do {
    const q = new URLSearchParams({ singleEvents: 'true', showDeleted: 'true', maxResults: '250', timeMin: cs.tu, timeMax: cs.den, orderBy: 'startTime' });
    if (pageToken) q.set('pageToken', pageToken);
    let res: Response;
    try { res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events?' + q.toString(), { headers: { Authorization: 'Bearer ' + t.token }, signal: AbortSignal.timeout(20000) }); }
    catch (_) { return loiCuoi('Không kết nối được tới Google Calendar (mạng hoặc quá thời gian chờ).'); }
    const j: any = await res.json().catch(() => ({}));
    if (!res.ok) { const l = dichLoiGoogle(res.status, j, 'lich'); return loiCuoi(l.loi, l.canKetNoiLai); }
    for (const e of (Array.isArray(j.items) ? j.items : [])) events.push(e);
    pageToken = typeof j.nextPageToken === 'string' ? j.nextPageToken : '';
    trang++;
    if (pageToken && trang >= 40) { doDang = true; break; } // chặn vòng lặp vô hạn: 40 trang x 250 = 10.000 sự kiện
  } while (pageToken);

  // Dòng đã có (theo gcal_id)
  const ids = [...new Set(events.map((e) => e && e.id).filter((x): x is string => typeof x === 'string' && !!x))];
  const daCo = new Map<string, DongCu>();
  for (let i = 0; i < ids.length; i += CHUNK) {
    const r = await sb.from('su_kien').select('id,gcal_id,gcal_sua_luc,xoa_luc,gcal_ban,lap').in('gcal_id', ids.slice(i, i + CHUNK));
    if (r.error) return loiCuoi('Đọc su_kien lỗi (đã chạy sql/4.1-google-calendar.sql chưa?)');
    for (const d of (r.data || []) as DongCu[]) daCo.set(d.gcal_id, d);
  }
  const bay = new Date(now).toISOString();
  // 4.2: gốc của sự kiện LẶP do Harry đẩy sang (kể cả trong thùng rác) + sự kiện đang chờ xoá bên Google => bỏ qua các lần bung / chính nó
  const goc = new Set<string>();
  {
    const rl = await sb.from('su_kien').select('gcal_id').not('gcal_id', 'is', null).neq('lap', 'none');
    if (rl.error) return loiCuoi('Đọc su_kien lỗi (đã chạy sql/4.2-google-day-di.sql chưa?)');
    for (const d of (rl.data || []) as { gcal_id: string }[]) if (d.gcal_id) goc.add(d.gcal_id);
    const xc = await sb.from('gcal_xoa_cho').select('gcal_id');
    if (xc.error) return loiCuoi('Đọc gcal_xoa_cho lỗi (đã chạy sql/4.2-google-day-di.sql chưa?)');
    for (const d of (xc.data || []) as { gcal_id: string }[]) if (d.gcal_id) goc.add(d.gcal_id);
  }
  const kh = lapKeHoach(events, daCo, bay, goc);

  // Dòng trong cửa sổ mà Google không còn nhắc tới => đã xoá bên Google. Chỉ làm khi đã kéo ĐỦ mọi trang.
  let mat: string[] = [];
  if (!doDang) {
    const trongCuaSo: DongCu[] = [];
    for (let from = 0; ; from += 1000) {
      const r = await sb.from('su_kien').select('id,gcal_id,gcal_sua_luc,xoa_luc,gcal_ban,lap').not('gcal_id', 'is', null).is('xoa_luc', null).gte('bat_dau', cs.tu).lt('bat_dau', cs.den).range(from, from + 999);
      if (r.error) return loiCuoi('Đọc su_kien lỗi (đã chạy sql/4.1-google-calendar.sql chưa?)');
      trongCuaSo.push(...((r.data || []) as DongCu[]));
      if (!r.data || r.data.length < 1000) break;
    }
    mat = bienMat(trongCuaSo, kh.daThay);
  }
  const huy = [...new Set([...kh.huy, ...mat])];

  // Ghi
  for (let i = 0; i < kh.them.length; i += CHUNK) {
    const w = await sb.from('su_kien').insert(kh.them.slice(i, i + CHUNK).map((d) => ({ ...d, loai: 'cv', sua_luc: bay, gcal_day_luc: bay, gcal_ban: false })));
    if (w.error) return loiCuoi('Lưu sự kiện mới lỗi: ' + String(w.error.message || '').slice(0, 200));
  }
  for (const s of kh.sua) {
    const w = await sb.from('su_kien').update({ ...s.patch, gcal_day_luc: bay, gcal_ban: false }).eq('id', s.id);
    if (w.error) return loiCuoi('Cập nhật sự kiện lỗi: ' + String(w.error.message || '').slice(0, 200));
  }
  for (let i = 0; i < huy.length; i += CHUNK) {
    const w = await sb.from('su_kien').update({ xoa_luc: bay, sua_luc: bay, gcal_day_luc: bay, gcal_ban: false }).in('id', huy.slice(i, i + CHUNK));
    if (w.error) return loiCuoi('Chuyển sự kiện vào thùng rác lỗi: ' + String(w.error.message || '').slice(0, 200));
  }

  await ghiTrangThai(sb, { da_ket_noi: true, lan_dong_bo_cuoi: bay, so_su_kien_keo: kh.tong, loi_cuoi: null, can_ket_noi_lai: false, co_quyen_ghi: coGhi });
  return json({
    ok: true, tong: kh.tong, moi: kh.them.length, cap_nhat: kh.sua.length, vao_thung_rac: huy.length, bo_qua: kh.boQua, khong_doc: kh.khongDoc,
    ...(doDang ? { canh_bao: 'Quá nhiều sự kiện, chỉ kéo được một phần; chưa kiểm tra sự kiện bị xoá.' } : {}),
  });
});
