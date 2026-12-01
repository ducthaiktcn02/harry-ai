// Edge Function "gcal-dong-bo" (giai đoạn 4.1): kết nối Google Calendar (lịch CHÍNH) và KÉO sự kiện về bảng su_kien.
// Hành động (POST JSON { hanh_dong }): luu_khoa { refresh_token, email? } | keo_ve | ngat_ket_noi.
// Quyền: chủ app (token đăng nhập + la_chu_app()) cho cả 3 hành động; hoặc header x-cron-key = CRON_KEY (chỉ keo_ve, dành cho 4.3).
// Secrets (Supabase > Edge Functions > Secrets): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, CRON_KEY.
// SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY có sẵn tự động. Tắt "Verify JWT" khi deploy.
// Refresh token chỉ nằm trong bảng gcal_khoa (không policy cho trình duyệt) và KHÔNG BAO GIỜ nằm trong phản hồi.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { bienMat, cuaSo, dichLoiGoogle, khoaDung, laRefreshToken, lapKeHoach, rutEmail, SCOPE_LICH } from './loi.ts';
import type { DongCu, GSuKien } from './loi.ts';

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
  if (hd !== 'luu_khoa' && hd !== 'keo_ve' && hd !== 'ngat_ket_noi') return json({ loi: 'Hành động không hợp lệ' }, 400);
  if (laCron && hd !== 'keo_ve') return json({ loi: 'Khoá hẹn giờ chỉ được kéo về' }, 403);

  // ----- luu_khoa -----
  if (hd === 'luu_khoa') {
    if (!laRefreshToken(b.refresh_token)) return json({ loi: 'Khoá không hợp lệ' }, 400);
    const email = rutEmail(b.email);
    const t = await doiToken(b.refresh_token); // thử đổi ngay: khoá hỏng/thiếu quyền thì KHÔNG lưu
    if (!t.ok) return thatBai(t.loi, { can_ket_noi_lai: t.canKetNoiLai });
    if (t.scope && !t.scope.includes(SCOPE_LICH)) return thatBai('Google chưa cấp quyền xem lịch (bạn có thể đã bỏ chọn ô Calendar). Hãy bấm Kết nối lại và tick đủ quyền.', { can_ket_noi_lai: true });
    const w = await sb.from('gcal_khoa').upsert({ id: 1, refresh_token: b.refresh_token, email, cap_nhat_luc: new Date().toISOString() }, { onConflict: 'id' });
    if (w.error) return thatBai('Không lưu được khoá (đã chạy sql/4.1-google-calendar.sql chưa?)');
    await ghiTrangThai(sb, { da_ket_noi: true, email, loi_cuoi: null, can_ket_noi_lai: false });
    return json({ ok: true, email });
  }

  // ----- ngat_ket_noi -----
  if (hd === 'ngat_ket_noi') {
    const k = await sb.from('gcal_khoa').select('refresh_token').eq('id', 1).maybeSingle();
    const rt = k && k.data && k.data.refresh_token;
    const d = await sb.from('gcal_khoa').delete().eq('id', 1);
    if (d.error) return thatBai('Không xoá được khoá');
    await ghiTrangThai(sb, { da_ket_noi: false, email: null, loi_cuoi: null, can_ket_noi_lai: false });
    // Báo Google thu hồi quyền (cố gắng hết sức, lỗi bỏ qua; sự kiện đã kéo về vẫn giữ nguyên)
    if (rt) { try { await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: rt }).toString(), signal: AbortSignal.timeout(8000) }); } catch (_) { /* bỏ qua */ } }
    return json({ ok: true });
  }

  // ----- keo_ve -----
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
    const r = await sb.from('su_kien').select('id,gcal_id,gcal_sua_luc,xoa_luc').in('gcal_id', ids.slice(i, i + CHUNK));
    if (r.error) return loiCuoi('Đọc su_kien lỗi (đã chạy sql/4.1-google-calendar.sql chưa?)');
    for (const d of (r.data || []) as DongCu[]) daCo.set(d.gcal_id, d);
  }
  const bay = new Date(now).toISOString();
  const kh = lapKeHoach(events, daCo, bay);

  // Dòng trong cửa sổ mà Google không còn nhắc tới => đã xoá bên Google. Chỉ làm khi đã kéo ĐỦ mọi trang.
  let mat: string[] = [];
  if (!doDang) {
    const trongCuaSo: DongCu[] = [];
    for (let from = 0; ; from += 1000) {
      const r = await sb.from('su_kien').select('id,gcal_id,gcal_sua_luc,xoa_luc').not('gcal_id', 'is', null).is('xoa_luc', null).gte('bat_dau', cs.tu).lt('bat_dau', cs.den).range(from, from + 999);
      if (r.error) return loiCuoi('Đọc su_kien lỗi (đã chạy sql/4.1-google-calendar.sql chưa?)');
      trongCuaSo.push(...((r.data || []) as DongCu[]));
      if (!r.data || r.data.length < 1000) break;
    }
    mat = bienMat(trongCuaSo, kh.daThay);
  }
  const huy = [...new Set([...kh.huy, ...mat])];

  // Ghi
  for (let i = 0; i < kh.them.length; i += CHUNK) {
    const w = await sb.from('su_kien').insert(kh.them.slice(i, i + CHUNK).map((d) => ({ ...d, loai: 'cv', sua_luc: bay })));
    if (w.error) return loiCuoi('Lưu sự kiện mới lỗi: ' + String(w.error.message || '').slice(0, 200));
  }
  for (const s of kh.sua) {
    const w = await sb.from('su_kien').update(s.patch).eq('id', s.id);
    if (w.error) return loiCuoi('Cập nhật sự kiện lỗi: ' + String(w.error.message || '').slice(0, 200));
  }
  for (let i = 0; i < huy.length; i += CHUNK) {
    const w = await sb.from('su_kien').update({ xoa_luc: bay, sua_luc: bay }).in('id', huy.slice(i, i + CHUNK));
    if (w.error) return loiCuoi('Chuyển sự kiện vào thùng rác lỗi: ' + String(w.error.message || '').slice(0, 200));
  }

  await ghiTrangThai(sb, { da_ket_noi: true, lan_dong_bo_cuoi: bay, so_su_kien_keo: kh.tong, loi_cuoi: null, can_ket_noi_lai: false });
  return json({
    ok: true, tong: kh.tong, moi: kh.them.length, cap_nhat: kh.sua.length, vao_thung_rac: huy.length, bo_qua: kh.boQua, khong_doc: kh.khongDoc,
    ...(doDang ? { canh_bao: 'Quá nhiều sự kiện, chỉ kéo được một phần; chưa kiểm tra sự kiện bị xoá.' } : {}),
  });
});
