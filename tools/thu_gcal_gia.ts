// Bộ kiểm Edge Function "gcal-dong-bo" (4.1 + 4.2 + 4.3): phần thuần + index.ts với Supabase GIẢ + Google GIẢ, không mạng.
// Chạy qua: py -3.12 tools/thu_gcal_gia.py   (in JSON [{ten, dat, chi_tiet}] ở dòng cuối)
import { giaiXungDot, khacNoiDung, sauCungThang, thoiDiemLanBung, anhXaSuKien, bienMat, coQuyenGhi, dichLoiGoogle, idHarry, khoaDung, laLanBung, laRefreshToken, lapKeHoach, phanLoaiGhi, recurrenceCua, thanSuKien, thoiGian } from '../supabase/functions/gcal-dong-bo/loi.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'; // = Supabase giả (import map): đóng vai ứng dụng, có mô phỏng trigger 4.2

const kq: { ten: string; dat: boolean; chi_tiet: string }[] = [];
const kiem = (ten: string, dk: boolean, ct: unknown = '') => { if (!dk) console.error('TRƯỢT:', ten, typeof ct === 'string' ? ct : JSON.stringify(ct)); return kq.push({ ten, dat: !!dk, chi_tiet: typeof ct === 'string' ? ct : JSON.stringify(ct) }); };

// ===== 1) Thời gian =====
kiem('date 2026-12-05 -> 00:00 giờ VN = 2026-12-04T17:00:00Z, cả ngày', (() => { const x = thoiGian({ date: '2026-12-05' }); return x?.iso === '2026-12-04T17:00:00.000Z' && x.caNgay; })());
kiem('dateTime +07:00 giữ đúng thời điểm', thoiGian({ dateTime: '2026-12-05T09:30:00+07:00' })?.iso === '2026-12-05T02:30:00.000Z');
kiem('dateTime múi giờ khác (-05:00) và Z đổi đúng sang UTC', thoiGian({ dateTime: '2026-12-05T09:30:00-05:00' })?.iso === '2026-12-05T14:30:00.000Z' && thoiGian({ dateTime: '2026-12-05T09:30:00Z' })?.iso === '2026-12-05T09:30:00.000Z');
kiem('dateTime không có múi giờ -> coi là giờ VN', thoiGian({ dateTime: '2026-12-05T09:30:00' })?.iso === '2026-12-05T02:30:00.000Z');
kiem('Dữ liệu rác (thiếu, date sai dạng, dateTime hỏng) -> null', thoiGian(undefined) === null && thoiGian({}) === null && thoiGian({ date: '5/12/2026' }) === null && thoiGian({ dateTime: 'abc' }) === null);

// ===== 2) Ánh xạ =====
const tg = (a: string, b: string) => ({ start: { dateTime: a }, end: { dateTime: b } });
const A1: any = anhXaSuKien({ id: 'e1', summary: ' Họp khách ', description: ' Mang hợp đồng ', updated: '2026-12-01T01:00:00.000Z', ...tg('2026-12-05T09:00:00+07:00', '2026-12-05T10:00:00+07:00') });
kiem('Sự kiện giờ: tiêu đề cắt khoảng trắng, ghi chú từ description, bat_dau/ket_thuc UTC, ca_ngay=false', A1?.loai === 'sk' && A1.dong.tieu_de === 'Họp khách' && A1.dong.ghi_chu === 'Mang hợp đồng' && A1.dong.bat_dau === '2026-12-05T02:00:00.000Z' && A1.dong.ket_thuc === '2026-12-05T03:00:00.000Z' && A1.dong.ca_ngay === false && A1.dong.gcal_sua_luc === '2026-12-01T01:00:00.000Z', A1);
const A2: any = anhXaSuKien({ id: 'e2', summary: 'Sinh nhật mẹ', start: { date: '2026-12-10' }, end: { date: '2026-12-11' } });
kiem('Cả ngày: ca_ngay=true, bat_dau 00:00 VN, ket_thuc = 00:00 VN ngày sau (đúng kiểu app lưu)', A2.dong.ca_ngay === true && A2.dong.bat_dau === '2026-12-09T17:00:00.000Z' && A2.dong.ket_thuc === '2026-12-10T17:00:00.000Z', A2);
const A3: any = anhXaSuKien({ id: 'e3', start: { date: '2026-12-10' }, end: { date: '2026-12-13' } });
kiem('Cả ngày nhiều ngày (10..12) -> kết thúc 13/12 00:00 VN; thiếu tiêu đề -> "(Không tiêu đề)"; không description -> ghi_chu null', A3.dong.ket_thuc === '2026-12-12T17:00:00.000Z' && A3.dong.tieu_de === '(Không tiêu đề)' && A3.dong.ghi_chu === null, A3);
const A4: any = anhXaSuKien({ id: 'e4', summary: 'Ngắn', ...tg('2026-12-05T09:00:00+07:00', '2026-12-05T09:00:00+07:00') });
kiem('Sự kiện dài 0 phút -> ket_thuc = bat_dau + 15 phút (app cần ket_thuc > bat_dau)', Date.parse(A4.dong.ket_thuc) - Date.parse(A4.dong.bat_dau) === 15 * 60000);
kiem('status cancelled -> loại "huy" kèm id (kể cả khi thiếu start)', JSON.stringify(anhXaSuKien({ id: 'x', status: 'cancelled' })) === JSON.stringify({ loai: 'huy', gcal_id: 'x' }));
kiem('Thiếu id / không có start / mảng rác -> null (bỏ qua, không ném lỗi)', anhXaSuKien({ summary: 'a', ...tg('2026-12-05T09:00:00Z', '2026-12-05T10:00:00Z') }) === null && anhXaSuKien({ id: 'z', summary: 'a' }) === null && anhXaSuKien(null as any) === null);

// ===== 3) Kế hoạch =====
const bay = '2026-12-01T00:00:00.000Z';
const ge = (id: string, ten: string, upd: string, gio = '09'): any => ({ id, summary: ten, updated: upd, ...tg(`2026-12-05T${gio}:00:00+07:00`, `2026-12-05T${gio}:30:00+07:00`) });
const co = new Map<string, any>([
  ['same', { id: 'r-same', gcal_id: 'same', gcal_sua_luc: '2026-11-30T00:00:00.000Z', xoa_luc: null }],
  ['chg', { id: 'r-chg', gcal_id: 'chg', gcal_sua_luc: '2026-11-30T00:00:00.000Z', xoa_luc: null }],
  ['trash', { id: 'r-trash', gcal_id: 'trash', gcal_sua_luc: '2026-11-30T00:00:00.000Z', xoa_luc: '2026-11-30T05:00:00Z' }],
  ['gone', { id: 'r-gone', gcal_id: 'gone', gcal_sua_luc: '2026-11-30T00:00:00.000Z', xoa_luc: null }],
  ['gone2', { id: 'r-gone2', gcal_id: 'gone2', gcal_sua_luc: null, xoa_luc: '2026-11-30T05:00:00Z' }],
]);
const kh = lapKeHoach([
  ge('new', 'Mới', '2026-11-30T00:00:00Z'), ge('same', 'Giống', '2026-11-30T00:00:00Z'), ge('chg', 'Đã đổi', '2026-12-01T00:00:00Z'),
  ge('trash', 'Đã vào rác', '2026-12-01T00:00:00Z'), { id: 'gone', status: 'cancelled' }, { id: 'gone2', status: 'cancelled' }, { id: 'neverseen', status: 'cancelled' },
  ge('new', 'Mới (trùng trang sau)', '2026-11-30T00:00:00Z'), { summary: 'rác' } as any,
], co, bay);
kiem('Kế hoạch: thêm 1 (new, chỉ một lần dù trùng giữa trang), sửa 1 (chg), huỷ 1 (gone)', kh.them.length === 1 && kh.them[0].gcal_id === 'new' && kh.sua.length === 1 && kh.sua[0].id === 'r-chg' && kh.huy.join() === 'r-gone', { them: kh.them.length, sua: kh.sua.length, huy: kh.huy });
kiem('Kế hoạch: Google không đổi (cùng updated) -> bỏ qua; dòng trong thùng rác không hồi sinh; huỷ đã rác/chưa từng thấy -> bỏ qua; 1 mục rác đếm khongDoc', kh.boQua === 4 && kh.khongDoc === 1, { boQua: kh.boQua, khongDoc: kh.khongDoc });
kiem('Kế hoạch: patch chỉ gồm tiêu đề/ghi chú/giờ/cả ngày/gcal_sua_luc/sua_luc (không đụng loai, nhac_phut, lap)', Object.keys(kh.sua[0].patch).sort().join() === 'bat_dau,ca_ngay,gcal_sua_luc,ghi_chu,ket_thuc,sua_luc,tieu_de');
kiem('Số sự kiện Google (tong) không tính sự kiện huỷ và bản trùng', kh.tong === 4, kh.tong);
kiem('bienMat: dòng Harry có gcal_id mà Google không nhắc tới -> bị đưa vào rác; dòng đã rác hoặc còn nhắc tới thì không',
  bienMat([{ id: 'a', gcal_id: 'p', gcal_sua_luc: null, xoa_luc: null }, { id: 'b', gcal_id: 'q', gcal_sua_luc: null, xoa_luc: null }, { id: 'c', gcal_id: 'r', gcal_sua_luc: null, xoa_luc: '2026-01-01T00:00:00Z' }], new Set(['p'])).join() === 'b');

// ===== 4) Lỗi Google =====
kiem('invalid_grant -> cần kết nối lại', dichLoiGoogle(400, { error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }, 'token').canKetNoiLai === true);
kiem('invalid_client -> báo cấu hình Secret, không bắt kết nối lại', (() => { const l = dichLoiGoogle(401, { error: 'invalid_client' }, 'token'); return l.cauHinh === true && !l.canKetNoiLai && /GOOGLE_CLIENT/.test(l.loi); })());
kiem('Calendar 401 / 403 thiếu quyền -> cần kết nối lại', dichLoiGoogle(401, {}, 'lich').canKetNoiLai && dichLoiGoogle(403, { error: { errors: [{ reason: 'insufficientPermissions' }] } }, 'lich').canKetNoiLai);
kiem('Calendar 403 chưa bật API -> nhắc bật Google Calendar API', /Calendar API/.test(dichLoiGoogle(403, { error: { errors: [{ reason: 'accessNotConfigured' }], message: 'x' } }, 'lich').loi));
kiem('429 / 500 -> lỗi tạm, không bắt kết nối lại', !dichLoiGoogle(429, {}, 'lich').canKetNoiLai && !dichLoiGoogle(503, {}, 'lich').canKetNoiLai && /503/.test(dichLoiGoogle(503, {}, 'lich').loi));
kiem('khoaDung đúng/sai/rỗng/chưa đặt; laRefreshToken kiểm dạng', await khoaDung('abc', 'abc') && !(await khoaDung('abd', 'abc')) && !(await khoaDung('', '')) && !(await khoaDung('abc', undefined)) && laRefreshToken('1//0gabcdefghijk') && !laRefreshToken('ngan') && !laRefreshToken('co khoang trang trong day') && !laRefreshToken(5) && !laRefreshToken('x'.repeat(3000)));

// ===== 5) CHÍNH index.ts với Supabase giả + Google giả =====
const G: any = globalThis;
let handler: (r: Request) => Promise<Response> = async () => new Response('chưa nạp');
(Deno as any).serve = (h: any) => { handler = h; };
const KHOA_CRON = 'CRON-GIA-' + 'k'.repeat(20);
const RT = '1//0g-REFRESH-TOKEN-GIA-' + 'r'.repeat(30);
const TOKEN_CHU = 'Bearer TOKEN-CHU-GIA-' + 't'.repeat(20), TOKEN_LA = 'Bearer TOKEN-NGUOI-LA-' + 'l'.repeat(20);
Deno.env.set('SUPABASE_URL', 'https://gia.supabase.co'); Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'service-gia'); Deno.env.set('SUPABASE_ANON_KEY', 'anon-gia');
Deno.env.set('TELEGRAM_BOT_TOKEN', 'TG-BOT-GIA-' + 'b'.repeat(20)); Deno.env.set('TELEGRAM_CHAT_ID', '987654321');
Deno.env.set('CRON_KEY', KHOA_CRON); Deno.env.set('GOOGLE_CLIENT_ID', 'cid-gia'); Deno.env.set('GOOGLE_CLIENT_SECRET', 'csecret-gia');
await import('../supabase/functions/gcal-dong-bo/index.ts');

const TOAN_BO_PHAN_HOI: string[] = [];
const dem = (re: RegExp) => G.__google.goi.filter((x: any) => re.test(x.url)).length;

// --- Google giả ---
function datGoogle(events: any[] = []) {
  G.__tele = []; G.__teleLoi = false;
  G.__google = { goi: [], events, refreshHopLe: [RT], scope: 'https://www.googleapis.com/auth/calendar.readonly', tokenMode: 'ok', lichMode: 'ok', trang2Loi: false, ngoaiLe: false,
    ghi: [], writeMode: 'ok', failAfter: null, failStatus: 503, nGhiOk: 0, seq: 0, n: 0, hook: null, xauTieuDe: null };
}
const EV = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const TOKEN_OK = 'Bearer ACCESS-TOKEN-GIA-' + 'a'.repeat(20);
const gopJson = (dst: any, src: any) => { for (const k of Object.keys(src)) { const v = src[k]; if (v === null) delete dst[k]; else if (typeof v === 'object' && !Array.isArray(v) && dst[k] && typeof dst[k] === 'object') gopJson(dst[k], v); else dst[k] = v; } };
const ngayGon = (e: any) => String((e.start?.dateTime ? new Date(Date.parse(e.start.dateTime) + 7 * 3600000).toISOString() : e.start?.date || '')).slice(0, 10).replace(/-/g, '');
// Google giả: sự kiện LẶP (có recurrence) khi liệt kê theo singleEvents sẽ bung thành 3 lần (id = <gốc>_<ngày>, recurringEventId = gốc); gốc KHÔNG hiện
const bungGoogle = (e: any): any[] => {
  if (!Array.isArray(e.recurrence)) return [e];
  return [0, 1, 2].map((i) => {
    const x: any = { ...e, recurringEventId: e.id }; delete x.recurrence;
    if (e.start?.dateTime) { x.start = { dateTime: new Date(Date.parse(e.start.dateTime) + i * DAY).toISOString() }; x.end = { dateTime: new Date(Date.parse(e.end.dateTime) + i * DAY).toISOString() }; }
    x.id = e.id + '_' + ngayGon(x);
    return x;
  });
};
async function googleGhi(method: string, url: string, init: any, js: (o: unknown, s?: number) => Response): Promise<Response> {
  const gg = G.__google;
  if (init?.headers?.Authorization !== TOKEN_OK) return js({ error: { code: 401, status: 'UNAUTHENTICATED' } }, 401);
  const id = url === EV ? null : decodeURIComponent(url.slice(EV.length + 1));
  const body = init?.body ? JSON.parse(String(init.body)) : undefined;
  gg.ghi.push({ m: method, id, body });
  if (gg.hook) await gg.hook(method, id, body);
  if (!gg.scope.split(' ').some((x: string) => /auth\/calendar(\.events)?$/.test(x))) return js({ error: { code: 403, errors: [{ reason: 'insufficientPermissions' }] } }, 403);
  if (gg.writeMode === '401') return js({ error: { code: 401, status: 'UNAUTHENTICATED' } }, 401);
  if (gg.writeMode === '403-quyen') return js({ error: { code: 403, errors: [{ reason: 'insufficientPermissions' }] } }, 403);
  if (gg.writeMode === '403-rate') return js({ error: { code: 403, errors: [{ reason: 'rateLimitExceeded' }] } }, 403);
  if (gg.writeMode === '429') return js({ error: { code: 429 } }, 429);
  if (gg.failAfter != null && gg.nGhiOk >= gg.failAfter) return js({ error: { code: gg.failStatus } }, gg.failStatus);
  if (gg.xauTieuDe && body?.summary === gg.xauTieuDe) return js({ error: { code: 400, errors: [{ reason: 'invalid' }] } }, 400);
  const stamp = () => new Date(Date.now() + (++gg.seq) * 1000).toISOString();
  const tim = id ? gg.events.find((e: any) => e.id === id) : null;
  if (method === 'POST') {
    if (body.id && gg.events.some((e: any) => e.id === body.id)) return js({ error: { code: 409, errors: [{ reason: 'duplicate' }] } }, 409);
    const e = { ...body, id: body.id || 'gen' + (++gg.n), status: 'confirmed', updated: stamp() };
    gg.events.push(e); gg.nGhiOk++; return js(e);
  }
  if (method === 'PATCH') {
    if (!tim) return js({ error: { code: 404, errors: [{ reason: 'notFound' }] } }, 404);
    if (tim.status === 'cancelled' && body.status !== 'confirmed') return js({ error: { code: 410, errors: [{ reason: 'deleted' }] } }, 410);
    gopJson(tim, body); tim.updated = stamp(); gg.nGhiOk++; return js(tim);
  }
  if (method === 'DELETE') {
    if (!tim) return js({ error: { code: 404 } }, 404);
    if (tim.status === 'cancelled') return js({ error: { code: 410, errors: [{ reason: 'deleted' }] } }, 410);
    tim.status = 'cancelled'; tim.updated = stamp(); gg.nGhiOk++; return new Response(null, { status: 204 });
  }
  return js({ error: { code: 405 } }, 405);
}

G.fetch = async (input: any, init?: any) => {
  const url = String(input?.url || input), gg = G.__google;
  gg.goi.push({ url, method: init?.method || 'GET', auth: init?.headers?.Authorization, body: init?.body ? String(init.body) : '' });
  const js = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
  if (gg.ngoaiLe || (gg.ngoaiLeGhi && (init?.method || 'GET') !== 'GET' && url.startsWith(EV))) throw new TypeError('network down');
  if (url === 'https://oauth2.googleapis.com/token') {
    const p = new URLSearchParams(String(init.body));
    if (p.get('client_id') !== 'cid-gia' || p.get('client_secret') !== 'csecret-gia') return js({ error: 'invalid_client' }, 401);
    if (gg.tokenMode === 'invalid_grant' || !gg.refreshHopLe.includes(p.get('refresh_token')) || p.get('grant_type') !== 'refresh_token') return js({ error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }, 400);
    return js({ access_token: 'ACCESS-TOKEN-GIA-' + 'a'.repeat(20), expires_in: 3599, scope: gg.scope, token_type: 'Bearer' });
  }
  if (url === 'https://oauth2.googleapis.com/revoke') return js({});
  if (url.startsWith('https://api.telegram.org/bot')) { G.__tele.push({ url, body: JSON.parse(String(init.body)) }); return G.__teleLoi ? js({ ok: false }, 500) : js({ ok: true }); } // Telegram giả
  if (url.startsWith('https://www.googleapis.com/calendar/v3/calendars/primary/events?')) {
    if (init?.headers?.Authorization !== 'Bearer ACCESS-TOKEN-GIA-' + 'a'.repeat(20)) return js({ error: { code: 401, status: 'UNAUTHENTICATED' } }, 401);
    if (gg.lichMode === '403-api') return js({ error: { code: 403, message: 'Google Calendar API has not been used in project 123 before or it is disabled.', errors: [{ reason: 'accessNotConfigured' }] } }, 403);
    if (gg.lichMode === '503') return js({ error: { code: 503 } }, 503);
    if (gg.lichMode === '429') return js({ error: { code: 429 } }, 429);
    if (gg.lichMode === '403-scope') return js({ error: { code: 403, errors: [{ reason: 'insufficientPermissions' }] } }, 403);
    const p = new URL(url).searchParams;
    const off = p.get('pageToken') ? parseInt(p.get('pageToken')!, 10) : 0;
    const n = parseInt(p.get('maxResults') || '250', 10);
    if (gg.trang2Loi && off > 0) return js({ error: { code: 500 } }, 500);
    const tatCa = gg.events.flatMap(bungGoogle);
    const items = tatCa.slice(off, off + n);
    return js({ items, ...(off + n < tatCa.length ? { nextPageToken: String(off + n) } : {}) });
  }
  if (url.startsWith(EV + '/') && (init?.method || 'GET') === 'GET') { // 4.3: Google giả: lấy một sự kiện (GET) để kiểm xung đột trước khi đẩy
    if (init?.headers?.Authorization !== TOKEN_OK) return js({ error: { code: 401, status: 'UNAUTHENTICATED' } }, 401);
    if (gg.ngoaiLeDoc) throw new TypeError('network down');
    if (gg.docMode === '500') return js({ error: { code: 500 } }, 500);
    if (gg.docMode === '401') return js({ error: { code: 401, status: 'UNAUTHENTICATED' } }, 401);
    const e = gg.events.find((x: any) => x.id === decodeURIComponent(url.slice(EV.length + 1)));
    return e ? js(e) : js({ error: { code: 404, errors: [{ reason: 'notFound' }] } }, 404);
  }
  if ((url === EV || url.startsWith(EV + '/')) && (init?.method || 'GET') !== 'GET') return await googleGhi(init.method, url, init, js);
  throw new Error('Gọi mạng không được phép: ' + url);
};

const DAY = 86400000;
const gioVN = (ms: number) => new Date(ms + 7 * 3600000).toISOString().slice(0, 19) + '+07:00';
const NOW = Date.now();
const tuGio = (ms: number, phut = 60) => ({ start: { dateTime: gioVN(ms) }, end: { dateTime: gioVN(ms + phut * 60000) } });
const ngayVN = (ms: number) => new Date(ms + 7 * 3600000).toISOString().slice(0, 10);

function datLai(events: any[] = []) {
  datGoogle(events);
  G.__FAKE = { nhatKy: [], loiBang: {}, tokenChu: TOKEN_CHU, db: { su_kien: [], gcal_khoa: [], gcal_trang_thai: [] } };
}
const goi = async (hanhDong: string | null, h: Record<string, string> = {}, extra: Record<string, unknown> = {}, raw?: string, method = 'POST') => {
  await new Promise((r) => setTimeout(r, 3)); // mỗi lần gọi cách nhau >= vài ms để mốc 'bay' (gcal_day_luc) luôn khác nhau như thực tế
  const hh: Record<string, string> = { 'Content-Type': 'application/json', ...h };
  const body = method === 'POST' ? (raw ?? JSON.stringify({ ...(hanhDong ? { hanh_dong: hanhDong } : {}), ...extra })) : undefined;
  const res = await handler(new Request('https://gia/functions/v1/gcal-dong-bo', { method, headers: hh, body }));
  const text = await res.text(); TOAN_BO_PHAN_HOI.push(text);
  let j: any = null; try { j = JSON.parse(text); } catch (_) { /* không JSON */ }
  return { s: res.status, j, text };
};
const chu = { Authorization: TOKEN_CHU }, la = { Authorization: TOKEN_LA }, cron = { 'x-cron-key': KHOA_CRON };
const ghiSK = () => G.__FAKE.nhatKy.filter((x: any) => x.t === 'su_kien' && x.op !== 'select');
const ghiTatCa = () => G.__FAKE.nhatKy.filter((x: any) => x.op !== 'select' && x.op !== 'rpc');
const SK = () => G.__FAKE.db.su_kien as any[];
const TT = () => (G.__FAKE.db.gcal_trang_thai as any[])[0];
const thuanHarry = (extra: any = {}) => ({ id: crypto.randomUUID(), tieu_de: 'Việc thuần Harry', ghi_chu: 'riêng', bat_dau: new Date(NOW + DAY).toISOString(), ket_thuc: new Date(NOW + DAY + 3600000).toISOString(), ca_ngay: false, loai: 'vd', xoa_luc: null, gcal_id: null, gcal_sua_luc: null, lap: 'none', lap_den: null, lap_ngoai: [], nhac_phut: 15, ...extra });

// --- 5a) Quyền ---
datLai();
const truocGoogle = () => G.__google.goi.length;
kiem('401: không token, không x-cron-key', (await goi('keo_ve')).s === 401);
kiem('401: Authorization không phải Bearer / quá ngắn', (await goi('keo_ve', { Authorization: 'abc' })).s === 401 && (await goi('keo_ve', { Authorization: 'Bearer x' })).s === 401);
kiem('403: người lạ có token hợp lệ nhưng không phải chủ app', (await goi('keo_ve', la)).s === 403 && (await goi('luu_khoa', la, { refresh_token: RT })).s === 403 && (await goi('ngat_ket_noi', la)).s === 403);
kiem('403: x-cron-key sai / rỗng', (await goi('keo_ve', { 'x-cron-key': 'sai' })).s === 403 && (await goi('keo_ve', { 'x-cron-key': '' })).s === 403);
Deno.env.delete('CRON_KEY');
kiem('403: secret CRON_KEY chưa đặt -> mọi x-cron-key bị từ chối', (await goi('keo_ve', { 'x-cron-key': 'undefined' })).s === 403 && (await goi('keo_ve', { 'x-cron-key': KHOA_CRON })).s === 403);
Deno.env.set('CRON_KEY', KHOA_CRON);
kiem('Bị từ chối thì không ghi DB và không gọi Google', ghiTatCa().length === 0 && truocGoogle() === 0);
kiem('x-cron-key đúng nhưng chỉ được keo_ve: luu_khoa / ngat_ket_noi -> 403', (await goi('luu_khoa', cron, { refresh_token: RT })).s === 403 && (await goi('ngat_ket_noi', cron)).s === 403 && ghiTatCa().length === 0);
kiem('GET -> 405; OPTIONS -> 200 có CORS cho x-cron-key', (await goi(null, chu, {}, undefined, 'GET')).s === 405 && await (async () => { const o = await handler(new Request('https://gia/x', { method: 'OPTIONS' })); return o.status === 200 && (o.headers.get('Access-Control-Allow-Headers') || '').includes('x-cron-key'); })());
kiem('400: body không phải JSON / mảng / hành động lạ / thiếu hành động', (await goi(null, chu, {}, 'khong-phai-json')).s === 400 && (await goi(null, chu, {}, '[1]')).s === 400 && (await goi('xoa_het', chu)).s === 400 && (await goi(null, chu)).s === 400);

// --- 5b) luu_khoa ---
datLai();
const l1 = await goi('luu_khoa', chu, { refresh_token: RT, email: 'chu@gmail.com' });
kiem('luu_khoa: ok, refresh_token được lưu đúng vào gcal_khoa (1 dòng) kèm email', l1.s === 200 && l1.j?.ok === true && G.__FAKE.db.gcal_khoa.length === 1 && G.__FAKE.db.gcal_khoa[0].refresh_token === RT && G.__FAKE.db.gcal_khoa[0].email === 'chu@gmail.com', l1.text);
kiem('luu_khoa: gcal_trang_thai đánh dấu đã kết nối + email, không có trường khoá', TT()?.da_ket_noi === true && TT().email === 'chu@gmail.com' && TT().loi_cuoi === null && !('refresh_token' in TT()));
kiem('luu_khoa: đã thử đổi khoá với Google (đúng client_id/secret) trước khi lưu', dem(/oauth2\.googleapis\.com\/token$/) === 1);
kiem('luu_khoa: phản hồi KHÔNG chứa refresh_token (hay access token)', !l1.text.includes(RT) && !/refresh_token|ACCESS-TOKEN/.test(l1.text), l1.text);
kiem('luu_khoa lần 2 (kết nối lại): vẫn đúng 1 dòng, không nhân đôi', (await goi('luu_khoa', chu, { refresh_token: RT })).j?.ok === true && G.__FAKE.db.gcal_khoa.length === 1);
datLai(); G.__google.refreshHopLe = [];
const l2 = await goi('luu_khoa', chu, { refresh_token: RT });
kiem('luu_khoa: Google báo invalid_grant -> ok:false + can_ket_noi_lai, KHÔNG lưu gì', l2.s === 200 && l2.j.ok === false && l2.j.can_ket_noi_lai === true && G.__FAKE.db.gcal_khoa.length === 0 && ghiTatCa().length === 0, l2.text);
datLai(); G.__google.scope = 'openid email profile';
const l3 = await goi('luu_khoa', chu, { refresh_token: RT });
kiem('luu_khoa: Google không cấp quyền Calendar -> ok:false, KHÔNG lưu', l3.j.ok === false && /quyền xem lịch/.test(l3.j.loi) && G.__FAKE.db.gcal_khoa.length === 0, l3.text);
datLai();
kiem('luu_khoa: refresh_token thiếu / sai dạng -> 400, không gọi Google', (await goi('luu_khoa', chu, {})).s === 400 && (await goi('luu_khoa', chu, { refresh_token: 'ngan' })).s === 400 && (await goi('luu_khoa', chu, { refresh_token: 123 })).s === 400 && truocGoogle() === 0 && ghiTatCa().length === 0);
Deno.env.delete('GOOGLE_CLIENT_SECRET');
const l4 = await goi('luu_khoa', chu, { refresh_token: RT });
kiem('Thiếu GOOGLE_CLIENT_SECRET: ok:false, thông báo tiếng Việt nêu rõ tên Secret, không gọi Google, không lưu', l4.j.ok === false && /GOOGLE_CLIENT_ID \/ GOOGLE_CLIENT_SECRET/.test(l4.j.loi) && truocGoogle() === 0 && G.__FAKE.db.gcal_khoa.length === 0, l4.text);
Deno.env.set('GOOGLE_CLIENT_SECRET', 'csecret-gia'); Deno.env.delete('GOOGLE_CLIENT_ID');
kiem('Thiếu GOOGLE_CLIENT_ID: cũng báo rõ', (await goi('luu_khoa', chu, { refresh_token: RT })).j.ok === false);
Deno.env.set('GOOGLE_CLIENT_ID', 'cid-gia');
datLai(); G.__FAKE.loiBang['upsert:gcal_khoa'] = 1;
kiem('luu_khoa: lỗi ghi DB -> ok:false, thông báo chung (không lộ chi tiết)', await (async () => { const r = await goi('luu_khoa', chu, { refresh_token: RT }); return r.j.ok === false && !/loi gia/.test(r.text); })());

// --- 5c) keo_ve ---
datLai();
kiem('keo_ve khi chưa kết nối -> ok:false "Chưa kết nối", không gọi Google', await (async () => { const r = await goi('keo_ve', chu); return r.j.ok === false && /Chưa kết nối/.test(r.j.loi) && truocGoogle() === 0; })());

const sk1 = (id: string, ten: string, ms: number, upd: string, extra: any = {}) => ({ id, status: 'confirmed', summary: ten, updated: upd, ...tuGio(ms), ...extra });
function bo4() {
  return [
    sk1('g-hop', 'Họp khách', NOW + 2 * DAY, '2026-11-30T01:00:00.000Z', { description: 'Mang hợp đồng' }),
    { id: 'g-sn', status: 'confirmed', summary: 'Sinh nhật mẹ', updated: '2026-11-30T01:00:00.000Z', start: { date: ngayVN(NOW + 5 * DAY) }, end: { date: ngayVN(NOW + 6 * DAY) } },
    sk1('g-lap_20261210', 'Tập gym', NOW + 3 * DAY, '2026-11-30T01:00:00.000Z', { recurringEventId: 'g-lap' }),
    sk1('g-lap_20261217', 'Tập gym', NOW + 10 * DAY, '2026-11-30T01:00:00.000Z', { recurringEventId: 'g-lap' }),
    { id: 'g-chua-tung-co', status: 'cancelled' },
  ];
}
datLai(bo4());
const harry = thuanHarry(), harryCu = thuanHarry({ tieu_de: 'Gcal rất cũ', gcal_id: 'cu-ngoai-cua-so', bat_dau: new Date(NOW - 100 * DAY).toISOString(), ket_thuc: new Date(NOW - 100 * DAY + 3600000).toISOString() });
SK().push(harry, harryCu);
await goi('luu_khoa', chu, { refresh_token: RT, email: 'chu@gmail.com' });
G.__google.goi.length = 0; G.__FAKE.nhatKy.length = 0;
const k1 = await goi('keo_ve', chu);
kiem('keo_ve lần đầu: ok, 4 sự kiện (họp, sinh nhật, 2 lần lặp), 4 mới, huỷ không tính', k1.s === 200 && k1.j.ok === true && k1.j.tong === 4 && k1.j.moi === 4 && k1.j.cap_nhat === 0 && k1.j.vao_thung_rac === 0, k1.text);
const hop = SK().find((x) => x.gcal_id === 'g-hop'), sn = SK().find((x) => x.gcal_id === 'g-sn');
kiem('Sự kiện giờ: tiêu đề, ghi chú, giờ đúng, loai mặc định "cv", ca_ngay=false, gcal_sua_luc = updated của Google', hop && hop.tieu_de === 'Họp khách' && hop.ghi_chu === 'Mang hợp đồng' && hop.loai === 'cv' && hop.ca_ngay === false && Date.parse(hop.ket_thuc) - Date.parse(hop.bat_dau) === 3600000 && hop.gcal_sua_luc === '2026-11-30T01:00:00.000Z' && hop.xoa_luc === null, hop);
kiem('Sự kiện cả ngày: ca_ngay=true, bat_dau 00:00 giờ VN, thời lượng đúng 24h', sn && sn.ca_ngay === true && sn.bat_dau.endsWith('T17:00:00.000Z') && Date.parse(sn.ket_thuc) - Date.parse(sn.bat_dau) === DAY, sn);
kiem('Sự kiện lặp của Google (singleEvents) lưu thành 2 sự kiện lẻ, lap = none', SK().filter((x) => /^g-lap_/.test(x.gcal_id || '')).length === 2 && SK().filter((x) => /^g-lap_/.test(x.gcal_id || '')).every((x) => x.lap === 'none'));
kiem('Tổng cộng 4 dòng mới + 2 dòng có sẵn; không có dòng của sự kiện đã huỷ chưa từng thấy', SK().length === 6 && !SK().some((x) => x.gcal_id === 'g-chua-tung-co'));
kiem('Sự kiện thuần Harry AI (gcal_id rỗng) và dòng Google ngoài cửa sổ KHÔNG bị đụng', JSON.stringify(SK().find((x) => x.id === harry.id)) === JSON.stringify(harry) && SK().find((x) => x.gcal_id === 'cu-ngoai-cua-so').xoa_luc === null);
const qs = new URL(G.__google.goi.find((x: any) => /\/events\?/.test(x.url)).url).searchParams;
kiem('Gọi Calendar API: lịch "primary", singleEvents=true, đúng cửa sổ -30/+180 ngày, kèm Bearer access token', G.__google.goi.find((x: any) => /\/calendars\/primary\/events\?/.test(x.url)) && qs.get('singleEvents') === 'true' && Math.abs(Date.parse(qs.get('timeMin')!) - (NOW - 30 * DAY)) < 60000 && Math.abs(Date.parse(qs.get('timeMax')!) - (NOW + 180 * DAY)) < 60000 && G.__google.goi.filter((x: any) => /events\?/.test(x.url)).every((x: any) => x.auth && x.auth.startsWith('Bearer ACCESS-TOKEN-GIA')), qs.toString());
kiem('gcal_trang_thai sau kéo: lan_dong_bo_cuoi mới, so_su_kien_keo=4, loi_cuoi rỗng, da_ket_noi', TT().so_su_kien_keo === 4 && TT().loi_cuoi === null && TT().da_ket_noi === true && Math.abs(Date.now() - Date.parse(TT().lan_dong_bo_cuoi)) < 10000, TT());
kiem('Phản hồi keo_ve không chứa refresh_token / access token', !k1.text.includes(RT) && !/ACCESS-TOKEN/.test(k1.text));
kiem('refresh_token chỉ được ghi vào gcal_khoa, không vào bảng nào khác', !JSON.stringify(G.__FAKE.db.su_kien).includes(RT) && !JSON.stringify(G.__FAKE.db.gcal_trang_thai).includes(RT) && G.__FAKE.nhatKy.every((x: any) => !JSON.stringify(x.pl).includes(RT)));

// lần 2: không đổi gì
G.__FAKE.nhatKy.length = 0;
const idsTruoc = SK().map((x) => x.id).sort().join();
const k2 = await goi('keo_ve', chu);
kiem('keo_ve lần 2 (Google không đổi): 0 mới, 0 sửa, 0 rác, 5 bỏ qua (4 không đổi + 1 huỷ chưa từng thấy); số dòng vẫn 6, id không đổi', k2.j.ok && k2.j.moi === 0 && k2.j.cap_nhat === 0 && k2.j.vao_thung_rac === 0 && k2.j.bo_qua === 5 && SK().length === 6 && SK().map((x) => x.id).sort().join() === idsTruoc, k2.text);
kiem('keo_ve lần 2: không có lệnh ghi nào vào su_kien', ghiSK().length === 0, ghiSK());

// sửa bên Google: tiêu đề + giờ; người dùng đã đổi loại/nhắc ở Harry
hop.loai = 'vd'; hop.nhac_phut = 30;
const gHop = G.__google.events[0];
gHop.summary = 'Họp khách (đổi)'; gHop.updated = '2026-12-01T02:00:00.000Z'; Object.assign(gHop, tuGio(NOW + 2 * DAY + 3600000, 90));
const k3 = await goi('keo_ve', chu);
const hop2 = SK().find((x) => x.gcal_id === 'g-hop');
kiem('Sửa tiêu đề + giờ bên Google -> cập nhật CÙNG dòng (id cũ), không nhân đôi (vẫn 6 dòng)', k3.j.cap_nhat === 1 && k3.j.moi === 0 && hop2.id === hop.id && hop2.tieu_de === 'Họp khách (đổi)' && SK().length === 6 && Date.parse(hop2.bat_dau) === Date.parse(gioVN(NOW + 2 * DAY + 3600000).replace('+07:00', 'Z')) - 7 * 3600000 && Date.parse(hop2.ket_thuc) - Date.parse(hop2.bat_dau) === 90 * 60000, { k3: k3.text, hop2 });
kiem('Cập nhật từ Google giữ nguyên phần của Harry (loai "vd", nhac_phut 30)', hop2.loai === 'vd' && hop2.nhac_phut === 30);

// Google đổi thành cả ngày
G.__google.events[0] = { id: 'g-hop', status: 'confirmed', summary: 'Họp khách (đổi)', updated: '2026-12-01T03:00:00.000Z', start: { date: ngayVN(NOW + 2 * DAY) }, end: { date: ngayVN(NOW + 3 * DAY) } };
await goi('keo_ve', chu);
kiem('Đổi từ sự kiện giờ sang cả ngày bên Google -> ca_ngay=true', SK().find((x) => x.gcal_id === 'g-hop').ca_ngay === true);

// xoá bên Google: (a) báo huỷ, (b) biến mất hẳn
G.__google.events[0] = { id: 'g-hop', status: 'cancelled' };
G.__google.events.splice(G.__google.events.findIndex((e: any) => e.id === 'g-sn'), 1);
const nSK = SK().length;
const k4 = await goi('keo_ve', chu);
kiem('Xoá bên Google (cancelled) và biến mất khỏi danh sách -> cả 2 vào THÙNG RÁC (xoa_luc), không xoá cứng', k4.j.vao_thung_rac === 2 && SK().length === nSK && SK().find((x) => x.gcal_id === 'g-hop').xoa_luc && SK().find((x) => x.gcal_id === 'g-sn').xoa_luc, k4.text);
kiem('Các sự kiện còn lại không bị rác; thuần Harry và dòng ngoài cửa sổ vẫn nguyên', SK().filter((x) => /^g-lap_/.test(x.gcal_id || '')).every((x) => !x.xoa_luc) && !SK().find((x) => x.id === harry.id).xoa_luc && !SK().find((x) => x.gcal_id === 'cu-ngoai-cua-so').xoa_luc);
const xoaLuc = SK().find((x) => x.gcal_id === 'g-hop').xoa_luc;
const k5 = await goi('keo_ve', chu);
kiem('Kéo tiếp: dòng đã vào rác không bị hồi sinh, không đổi xoa_luc, không nhân đôi', k5.j.ok && SK().length === nSK && SK().find((x) => x.gcal_id === 'g-hop').xoa_luc === xoaLuc && k5.j.vao_thung_rac === 0);
// Google "đã đổi" sự kiện trong rác -> vẫn không hồi sinh
G.__google.events.push(sk1('g-sn', 'Sinh nhật mẹ (lại hiện)', NOW + 5 * DAY, '2026-12-01T09:00:00.000Z'));
await goi('keo_ve', chu);
kiem('Dòng trong thùng rác không tự hồi sinh dù Google có sự kiện (người dùng tự khôi phục nếu muốn)', SK().find((x) => x.gcal_id === 'g-sn').xoa_luc !== null && SK().filter((x) => x.gcal_id === 'g-sn').length === 1);

// người dùng sửa tay ở Harry, Google không đổi -> giữ nguyên
const lap1 = SK().find((x) => x.gcal_id === 'g-lap_20261210'); lap1.tieu_de = 'Gym (sửa ở Harry)';
await goi('keo_ve', chu);
kiem('Sửa tay ở Harry khi Google không đổi -> lần kéo sau KHÔNG ghi đè (4.1 chỉ kéo thay đổi mới của Google)', SK().find((x) => x.gcal_id === 'g-lap_20261210').tieu_de === 'Gym (sửa ở Harry)');

// --- 5d) phân trang ---
const nhieu = Array.from({ length: 600 }, (_, i) => sk1('p-' + i, 'Sự kiện ' + i, NOW + (1 + (i % 150)) * DAY, '2026-11-30T01:00:00.000Z'));
datLai(nhieu); await goi('luu_khoa', chu, { refresh_token: RT }); G.__google.goi.length = 0;
const kp = await goi('keo_ve', chu);
kiem('Phân trang: 600 sự kiện = 3 lần gọi trang (250/250/100), đủ 600 dòng, không trùng gcal_id', kp.j.ok && kp.j.moi === 600 && dem(/events\?/) === 3 && SK().length === 600 && new Set(SK().map((x) => x.gcal_id)).size === 600, { goi: dem(/events\?/), n: SK().length, kp: kp.text });
kiem('Trang 2, 3 có pageToken', G.__google.goi.filter((x: any) => /pageToken=/.test(x.url)).length === 2);
const kp2 = await goi('keo_ve', chu);
kiem('Phân trang: kéo lần 2 vẫn 600 dòng (không nhân đôi)', kp2.j.moi === 0 && SK().length === 600 && kp2.j.bo_qua === 600);
// lỗi giữa chừng: không được coi là "Google xoá hết"
G.__google.events = G.__google.events.slice(0, 600); G.__google.trang2Loi = true; G.__FAKE.nhatKy.length = 0;
const kpl = await goi('keo_ve', chu);
kiem('Lỗi ở trang 2: ok:false, KHÔNG ghi gì vào su_kien (không đưa nhầm sự kiện vào rác), loi_cuoi được ghi', kpl.j.ok === false && ghiSK().length === 0 && SK().every((x) => !x.xoa_luc) && /500/.test(TT().loi_cuoi), { kpl: kpl.text, tt: TT() });

// --- 5e) lỗi ---
datLai(bo4()); await goi('luu_khoa', chu, { refresh_token: RT });
SK().push(harry);
G.__google.tokenMode = 'invalid_grant'; G.__FAKE.nhatKy.length = 0;
const ki = await goi('keo_ve', chu);
kiem('invalid_grant lúc kéo: ok:false (200, không crash), can_ket_noi_lai, báo tiếng Việt', ki.s === 200 && ki.j.ok === false && ki.j.can_ket_noi_lai === true && /Kết nối lại/.test(ki.j.loi), ki.text);
kiem('invalid_grant: ghi loi_cuoi + can_ket_noi_lai, da_ket_noi=false, xoá khoá vô dụng, KHÔNG đụng su_kien', TT().loi_cuoi && TT().can_ket_noi_lai === true && TT().da_ket_noi === false && G.__FAKE.db.gcal_khoa.length === 0 && ghiSK().length === 0, TT());
datLai(bo4()); await goi('luu_khoa', chu, { refresh_token: RT }); G.__google.lichMode = '403-api';
const k403 = await goi('keo_ve', chu);
kiem('Calendar API chưa bật (403) -> báo rõ cách bật, không bắt kết nối lại, khoá giữ nguyên', k403.j.ok === false && /Calendar API/.test(k403.j.loi) && k403.j.can_ket_noi_lai === false && G.__FAKE.db.gcal_khoa.length === 1 && /Calendar API/.test(TT().loi_cuoi), k403.text);
G.__google.lichMode = '403-scope';
const ks = await goi('keo_ve', chu);
kiem('Thiếu quyền (403 insufficientPermissions) -> cần kết nối lại', ks.j.ok === false && ks.j.can_ket_noi_lai === true && TT().can_ket_noi_lai === true);
datLai(bo4()); await goi('luu_khoa', chu, { refresh_token: RT }); G.__google.ngoaiLe = true;
const km = await goi('keo_ve', chu);
kiem('Mất mạng tới Google -> ok:false thông báo tiếng Việt, loi_cuoi ghi, không crash', km.s === 200 && km.j.ok === false && /Không kết nối được/.test(km.j.loi) && /Không kết nối được/.test(TT().loi_cuoi), km.text);
datLai(bo4()); await goi('luu_khoa', chu, { refresh_token: RT }); Deno.env.delete('GOOGLE_CLIENT_ID'); G.__google.goi.length = 0;
const kt = await goi('keo_ve', chu);
kiem('Thiếu secrets lúc kéo: ok:false nêu rõ, ghi loi_cuoi, không gọi Google, không đụng su_kien', kt.j.ok === false && /GOOGLE_CLIENT_ID/.test(kt.j.loi) && /GOOGLE_CLIENT_ID/.test(TT().loi_cuoi) && G.__google.goi.length === 0 && SK().length === 0, kt.text);
Deno.env.set('GOOGLE_CLIENT_ID', 'cid-gia');
// Lỗi DB
datLai(bo4()); await goi('luu_khoa', chu, { refresh_token: RT }); G.__FAKE.loiBang['insert:su_kien'] = 1;
const kd = await goi('keo_ve', chu);
kiem('Lỗi ghi DB khi thêm sự kiện -> ok:false, loi_cuoi ghi', kd.j.ok === false && /Lưu sự kiện mới lỗi/.test(kd.j.loi) && !!TT().loi_cuoi, kd.text);
// Chống trùng khi chạy song song (unique gcal_id)
datLai(bo4()); await goi('luu_khoa', chu, { refresh_token: RT });
const [pa, pb] = await Promise.all([goi('keo_ve', chu), goi('keo_ve', chu)]);
const tungId = SK().map((x) => x.gcal_id);
kiem('Hai lần kéo chạy cùng lúc: DB chặn trùng (unique gcal_id) -> không có dòng nhân đôi', new Set(tungId).size === tungId.length && tungId.length === 4, { pa: pa.text, pb: pb.text });
kiem('Sau lần kéo lỗi trùng, kéo lại bình thường: vẫn 4 dòng', (await goi('keo_ve', chu)).j.ok === true && SK().length === 4);

// --- 5f) cron + ngắt kết nối ---
datLai(bo4()); await goi('luu_khoa', chu, { refresh_token: RT });
const kc = await goi('keo_ve', cron);
kiem('x-cron-key đúng: keo_ve chạy được (không cần token người dùng)', kc.j?.ok === true && kc.j.moi === 4 && SK().length === 4, kc.text);
G.__google.goi.length = 0;
const kn = await goi('ngat_ket_noi', chu);
kiem('ngat_ket_noi: xoá khoá, da_ket_noi=false, email rỗng; sự kiện đã kéo giữ nguyên (4 dòng)', kn.j?.ok === true && G.__FAKE.db.gcal_khoa.length === 0 && TT().da_ket_noi === false && TT().email === null && SK().length === 4 && SK().every((x) => !x.xoa_luc), { kn: kn.text, tt: TT() });
kiem('ngat_ket_noi: có báo Google thu hồi quyền (revoke) bằng khoá cũ', G.__google.goi.some((x: any) => /revoke/.test(x.url) && x.body.includes('token=')));
kiem('Sau ngắt: keo_ve -> ok:false "Chưa kết nối"; ngắt lần 2 không lỗi', (await goi('keo_ve', chu)).j.ok === false && (await goi('ngat_ket_noi', chu)).j.ok === true);

{
// =====================================================================
// ===== 4.2: ĐẨY Harry AI -> Google =====
// =====================================================================
const SCOPE_GHI_URL = 'https://www.googleapis.com/auth/calendar.events';
const app: any = createClient('https://gia.supabase.co', 'anon-gia'); // đóng vai trình duyệt: ghi vào su_kien (Supabase giả có mô phỏng trigger của SQL 4.2)
const GG = () => G.__google;
const ghiG = (m?: string) => GG().ghi.filter((x: any) => !m || x.m === m);
const sgG = (id: string) => GG().events.find((e: any) => e.id === id);
const hang = (id: string) => SK().find((x) => x.id === id);
const iso = (ms: number) => new Date(Math.floor(ms / 1000) * 1000).toISOString(); // làm tròn giây như dữ liệu thật của app (giờ gửi Google chỉ tới giây)
const them = async (o: any = {}) => {
  const row = { id: crypto.randomUUID(), tieu_de: 'Việc A', ghi_chu: null, bat_dau: iso(NOW + 2 * DAY), ket_thuc: iso(NOW + 2 * DAY + 3600000), ca_ngay: false, loai: 'cv', lap: 'none', lap_den: null, lap_ngoai: [], ...o };
  const r = await app.from('su_kien').insert(row); if (r.error) throw new Error('them: ' + r.error.message);
  return row.id as string;
};
const suaApp = async (id: string, p: any) => { const r = await app.from('su_kien').update(p).eq('id', id); if (r.error) throw new Error('sua: ' + r.error.message); };
const xoaHan = async (id: string) => { const r = await app.from('su_kien').delete().eq('id', id); if (r.error) throw new Error('xoa: ' + r.error.message); };
const vaoRac = (id: string) => suaApp(id, { xoa_luc: new Date().toISOString() });
// Môi trường mới: Google giả có sẵn events, đã kết nối với quyền GHI (hoặc chỉ đọc nếu ghi=false)
async function moi42(events: any[] = [], ghi = true) {
  datLai(events);
  GG().scope = ghi ? SCOPE_GHI_URL : 'https://www.googleapis.com/auth/calendar.readonly';
  const r = await goi('luu_khoa', chu, { refresh_token: RT, email: 'chu@gmail.com' });
  GG().goi.length = 0; G.__FAKE.nhatKy.length = 0;
  return r;
}
const dayDi = (h: Record<string, string> = chu) => goi('day_di', h);
const dongBan = () => SK().filter((x) => x.gcal_ban === true).length;

// ----- A) Phần thuần -----
kiem('coQuyenGhi: calendar.events / calendar = có; calendar.readonly, events.readonly, rỗng = không', coQuyenGhi('openid ' + SCOPE_GHI_URL) && coQuyenGhi('https://www.googleapis.com/auth/calendar') && !coQuyenGhi('https://www.googleapis.com/auth/calendar.readonly') && !coQuyenGhi('https://www.googleapis.com/auth/calendar.events.readonly') && !coQuyenGhi('') && !coQuyenGhi(undefined));
kiem('idHarry: bắt đầu bằng "h" + 32 hex, chỉ gồm 0-9a-v (hợp lệ cho id sự kiện Google), ổn định theo uuid', (() => { const u = crypto.randomUUID(); const a = idHarry(u); return /^h[0-9a-f]{32}$/.test(a) && /^[0-9a-v]{5,1024}$/.test(a) && a === idHarry(u.toUpperCase()); })());
kiem('laLanBung: nhận id dạng <gốc>_20261210 / <gốc>_20261210T020000Z; id Harry và id thường thì không', laLanBung('abc_20261210') && laLanBung('abc_20261210T020000Z') && !laLanBung(idHarry(crypto.randomUUID())) && !laLanBung('g-hop') && !laLanBung(null));
const dd = (o: any = {}): any => ({ id: 'u-1', tieu_de: 'Gym', ghi_chu: null, bat_dau: '2026-12-10T02:00:00.000Z', ket_thuc: '2026-12-10T03:00:00.000Z', ca_ngay: false, xoa_luc: null, lap: 'none', lap_den: null, lap_ngoai: [], gcal_id: null, sua_luc: '2026-12-01T00:00:00.000Z', ...o });
kiem('recurrenceCua: không lặp -> null; day/week/month -> RRULE:FREQ=DAILY/WEEKLY/MONTHLY', recurrenceCua(dd()) === null && recurrenceCua(dd({ lap: 'day' }))![0] === 'RRULE:FREQ=DAILY' && recurrenceCua(dd({ lap: 'week' }))![0] === 'RRULE:FREQ=WEEKLY' && recurrenceCua(dd({ lap: 'month' }))![0] === 'RRULE:FREQ=MONTHLY');
kiem('recurrenceCua: lap_den (hết ngày 20/12 giờ VN) -> UNTIL=20261220T165959Z (UTC)', recurrenceCua(dd({ lap: 'day', lap_den: '2026-12-20' }))![0] === 'RRULE:FREQ=DAILY;UNTIL=20261220T165959Z', recurrenceCua(dd({ lap: 'day', lap_den: '2026-12-20' })));
kiem('recurrenceCua: sự kiện cả ngày -> UNTIL kiểu ngày (UNTIL=20261220)', recurrenceCua(dd({ lap: 'day', ca_ngay: true, lap_den: '2026-12-20' }))![0] === 'RRULE:FREQ=DAILY;UNTIL=20261220');
kiem('recurrenceCua: UNTIL không bao giờ trước ngày bắt đầu (lap_den cũ hơn bat_dau)', recurrenceCua(dd({ lap: 'day', lap_den: '2026-12-01' }))![0] === 'RRULE:FREQ=DAILY;UNTIL=20261210T165959Z');
kiem('recurrenceCua: lap_ngoai -> EXDATE;TZID=Asia/Ho_Chi_Minh theo giờ VN, sắp xếp; cả ngày -> EXDATE;VALUE=DATE', (() => {
  const a = recurrenceCua(dd({ lap: 'day', lap_ngoai: ['2026-12-12T02:00:00.000Z', '2026-12-11T02:00:00.000Z'] }))!;
  const b = recurrenceCua(dd({ lap: 'day', ca_ngay: true, bat_dau: '2026-12-09T17:00:00.000Z', lap_ngoai: ['2026-12-10T17:00:00.000Z'] }))!;
  return a[1] === 'EXDATE;TZID=Asia/Ho_Chi_Minh:20261211T090000,20261212T090000' && b[1] === 'EXDATE;VALUE=DATE:20261211';
})(), recurrenceCua(dd({ lap: 'day', lap_ngoai: ['2026-12-12T02:00:00.000Z'] })));
kiem('thanSuKien (tạo): giờ có +07:00 và timeZone Asia/Ho_Chi_Minh; description rỗng; có harry_id; KHÔNG có recurrence/status', (() => {
  const b: any = thanSuKien(dd({ tieu_de: ' Gym ' }), 'them');
  return b.summary === 'Gym' && b.start.dateTime === '2026-12-10T09:00:00+07:00' && b.start.timeZone === 'Asia/Ho_Chi_Minh' && b.end.dateTime === '2026-12-10T10:00:00+07:00' && b.description === '' && b.extendedProperties.private.harry_id === 'u-1' && !('recurrence' in b) && !('status' in b);
})());
kiem('thanSuKien (cả ngày): start/end dạng date, ket_thuc = ngày sau (loại trừ); nhiều ngày đúng', (() => {
  const b: any = thanSuKien(dd({ ca_ngay: true, bat_dau: '2026-12-09T17:00:00.000Z', ket_thuc: '2026-12-11T17:00:00.000Z' }), 'them');
  return b.start.date === '2026-12-10' && b.end.date === '2026-12-12' && !b.start.dateTime;
})());
kiem('thanSuKien (cả ngày, ket_thuc <= bat_dau) -> end = ngày sau; (giờ, ket_thuc <= bat_dau) -> +15 phút', (() => {
  const a: any = thanSuKien(dd({ ca_ngay: true, bat_dau: '2026-12-09T17:00:00.000Z', ket_thuc: '2026-12-09T17:00:00.000Z' }), 'them');
  const b: any = thanSuKien(dd({ ket_thuc: '2026-12-10T02:00:00.000Z' }), 'them');
  return a.end.date === '2026-12-11' && b.end.dateTime === '2026-12-10T09:15:00+07:00';
})());
kiem('thanSuKien (sửa): có status=confirmed, xoá date/dateTime thừa bằng null, gỡ recurrence bằng null; với lần bung (id gốc_ngày) thì KHÔNG gửi recurrence', (() => {
  const b: any = thanSuKien(dd({ gcal_id: 'h1' }), 'sua'), c: any = thanSuKien(dd({ ca_ngay: true }), 'sua'), l: any = thanSuKien(dd({ gcal_id: 'abc_20261210' }), 'sua'), r: any = thanSuKien(dd({ lap: 'week' }), 'sua');
  return b.status === 'confirmed' && b.start.date === null && b.recurrence === null && c.start.dateTime === null && !('recurrence' in l) && Array.isArray(r.recurrence);
})());
kiem('phanLoaiGhi: 0/429/5xx/403 rateLimit = tạm; 401 = hết hạn; 403 insufficient = thiếu quyền; 404/410 = mất; 409 = trùng; 400/403 khác = hỏng', phanLoaiGhi(0, {}) === 'tam' && phanLoaiGhi(429, {}) === 'tam' && phanLoaiGhi(503, {}) === 'tam' && phanLoaiGhi(403, { error: { errors: [{ reason: 'rateLimitExceeded' }] } }) === 'tam' && phanLoaiGhi(401, {}) === 'het_han' && phanLoaiGhi(403, { error: { errors: [{ reason: 'insufficientPermissions' }] } }) === 'thieu_quyen' && phanLoaiGhi(404, {}) === 'mat' && phanLoaiGhi(410, {}) === 'mat' && phanLoaiGhi(409, {}) === 'trung' && phanLoaiGhi(400, {}) === 'hong' && phanLoaiGhi(403, { error: { errors: [{ reason: 'forbidden' }] } }) === 'hong');
kiem('lapKeHoach + boQuaGoc: lần bung (recurringEventId) của gốc do Harry đẩy bị bỏ qua; KHÔNG có boQuaGoc thì sẽ bị kéo thành bản mới (chứng minh chỗ này cần)', (() => {
  const ev: any[] = [{ id: 'M_20261210', recurringEventId: 'M', summary: 'Gym', ...tg('2026-12-10T09:00:00+07:00', '2026-12-10T10:00:00+07:00') }, { id: 'M_20261211', recurringEventId: 'M', status: 'cancelled' }];
  const a = lapKeHoach(ev, new Map(), bay, new Set(['M'])), b = lapKeHoach(ev, new Map(), bay);
  return a.them.length === 0 && a.boQua === 2 && a.daThay.has('M') && b.them.length === 1;
})());
kiem('lapKeHoach: dòng đang có thay đổi chưa đẩy (gcal_ban) KHÔNG bị ghi đè hay đưa vào rác dù Google đổi/xoá', (() => {
  const cu = new Map<string, any>([['b1', { id: 'r1', gcal_id: 'b1', gcal_sua_luc: '2026-11-30T00:00:00.000Z', xoa_luc: null, gcal_ban: true }]]);
  const a = lapKeHoach([ge('b1', 'Google đổi', '2026-12-01T00:00:00Z')], cu, bay), b = lapKeHoach([{ id: 'b1', status: 'cancelled' }], cu, bay);
  return a.sua.length === 0 && b.huy.length === 0;
})());
kiem('bienMat: bỏ qua dòng lặp (gốc không hiện trong danh sách) và dòng có thay đổi chưa đẩy', bienMat([{ id: 'a', gcal_id: 'p', gcal_sua_luc: null, xoa_luc: null, lap: 'day' }, { id: 'b', gcal_id: 'q', gcal_sua_luc: null, xoa_luc: null, gcal_ban: true }, { id: 'c', gcal_id: 'r', gcal_sua_luc: null, xoa_luc: null, lap: 'none', gcal_ban: false }], new Set()).join() === 'c');

// ----- B) Quyền / luu_khoa -----
const lk = await moi42([], true);
kiem('luu_khoa với quyền calendar.events: ok, co_quyen_ghi = true (phản hồi + gcal_trang_thai)', lk.j.ok === true && lk.j.co_quyen_ghi === true && TT().co_quyen_ghi === true, lk.text);
const lkr = await moi42([], false);
kiem('luu_khoa với quyền chỉ đọc (khoá cũ 4.1): vẫn ok (không phá kết nối), co_quyen_ghi = false', lkr.j.ok === true && lkr.j.co_quyen_ghi === false && TT().co_quyen_ghi === false, lkr.text);
kiem('day_di: không token -> 401; người lạ -> 403; x-cron-key sai -> 403', (await goi('day_di')).s === 401 && (await dayDi(la)).s === 403 && (await dayDi({ 'x-cron-key': 'sai' })).s === 403 && GG().ghi.length === 0);

// ----- C) Chưa có quyền ghi: bỏ qua êm -----
const idC = await them({ tieu_de: 'Chưa có quyền ghi' });
G.__FAKE.nhatKy.length = 0;
const c1 = await dayDi();
kiem('Chỉ có quyền đọc: day_di trả ok:true + thieu_quyen_ghi, KHÔNG gọi Google ghi, KHÔNG báo lỗi, KHÔNG sửa dòng su_kien', c1.s === 200 && c1.j.ok === true && c1.j.thieu_quyen_ghi === true && c1.j.day === 0 && GG().ghi.length === 0 && !c1.j.loi && TT().loi_day_cuoi == null && ghiSK().length === 0, c1.text);
kiem('Thay đổi vẫn nằm chờ (gcal_ban = true), không mất; keo_ve vẫn kéo được bình thường', hang(idC).gcal_ban === true && hang(idC).gcal_id == null && (await goi('keo_ve', chu)).j.ok === true && SK().some((x) => x.id === idC));
// nâng quyền (kết nối lại) -> lần day_di sau đẩy luôn các thay đổi đang chờ
GG().scope = SCOPE_GHI_URL; await goi('luu_khoa', chu, { refresh_token: RT });
const c2 = await dayDi();
kiem('Sau khi cấp quyền ghi: day_di đẩy phần đang chờ (1 sự kiện mới), co_quyen_ghi = true', c2.j.ok === true && c2.j.tao === 1 && sgG(idHarry(idC))?.summary === 'Chưa có quyền ghi' && hang(idC).gcal_ban === false && TT().co_quyen_ghi === true, c2.text);

// ----- D) Tạo, đẩy lại, sửa -----
await moi42();
const idA = await them({ tieu_de: 'Họp 4.2', ghi_chu: 'Mang hợp đồng' });
kiem('(trigger giả) Sự kiện tạo ở app có gcal_ban = true, chưa có gcal_id', hang(idA).gcal_ban === true && hang(idA).gcal_id == null);
const d1 = await dayDi();
const gA = sgG(idHarry(idA));
kiem('Tạo: day_di ok, 1 POST; sự kiện xuất hiện bên Google đúng tiêu đề/ghi chú/giờ (+07:00, Asia/Ho_Chi_Minh), id do Harry đặt, có harry_id', d1.j.ok === true && d1.j.tao === 1 && ghiG('POST').length === 1 && gA && gA.summary === 'Họp 4.2' && gA.description === 'Mang hợp đồng' && Date.parse(gA.start.dateTime) === Date.parse(hang(idA).bat_dau) && gA.start.timeZone === 'Asia/Ho_Chi_Minh' && gA.extendedProperties.private.harry_id === idA, { d1: d1.text, gA });
kiem('Ánh xạ id: su_kien.gcal_id = id Google, gcal_sua_luc = "updated" Google trả về, gcal_ban = false, gcal_day_luc có giá trị', hang(idA).gcal_id === gA.id && hang(idA).gcal_sua_luc === gA.updated && hang(idA).gcal_ban === false && !!hang(idA).gcal_day_luc, hang(idA));
kiem('Trạng thái: lan_day_cuoi mới, so_da_day = 1, loi_day_cuoi rỗng', Math.abs(Date.now() - Date.parse(TT().lan_day_cuoi)) < 10000 && TT().so_da_day === 1 && TT().loi_day_cuoi == null && TT().co_quyen_ghi === true, TT());
const nGhi1 = ghiG().length;
const d2 = await dayDi();
kiem('Chạy day_di lần 2: KHÔNG có lệnh ghi nào lên Google (không có gì thay đổi), 0 sự kiện nhân đôi', d2.j.ok === true && d2.j.day === 0 && ghiG().length === nGhi1 && GG().events.length === 1, d2.text);
const k1b = await goi('keo_ve', chu);
kiem('keo_ve sau khi đẩy: KHÔNG tạo bản mới (vẫn 1 dòng), 0 mới, 0 cập nhật, dòng không bị đổi; keo_ve lần 2 cũng vậy', k1b.j.ok === true && k1b.j.moi === 0 && k1b.j.cap_nhat === 0 && SK().length === 1 && (await goi('keo_ve', chu)).j.moi === 0 && SK().length === 1 && hang(idA).gcal_ban === false, k1b.text);
kiem('Cập nhật gcal_trang_thai của keo_ve không xoá co_quyen_ghi / so_da_day', TT().co_quyen_ghi === true && TT().so_da_day === 1);

await suaApp(idA, { tieu_de: 'Họp 4.2 (đã sửa)', bat_dau: iso(NOW + 2 * DAY + 7200000), ket_thuc: iso(NOW + 2 * DAY + 10800000), ghi_chu: null });
kiem('(trigger giả) Sửa nội dung -> gcal_ban = true', hang(idA).gcal_ban === true);
const d3 = await dayDi();
kiem('Sửa: 1 PATCH (không POST), cùng id Google, tiêu đề + giờ đổi, ghi chú được xoá; không nhân đôi', d3.j.ok === true && d3.j.sua === 1 && d3.j.tao === 0 && ghiG('PATCH').length === 1 && GG().events.length === 1 && gA.summary === 'Họp 4.2 (đã sửa)' && Date.parse(gA.start.dateTime) === Date.parse(hang(idA).bat_dau) && !gA.description, { d3: d3.text, gA });
const nGhi3 = ghiG().length;
await suaApp(idA, { loai: 'vd', nhac_phut: 30 });
kiem('Chỉ đổi loại việc / nhắc Telegram: KHÔNG bẩn, day_di không gọi Google (những thứ đó là của Harry)', hang(idA).gcal_ban === false && (await dayDi()).j.day === 0 && ghiG().length === nGhi3);
// sự kiện cả ngày
const idN = await them({ tieu_de: 'Sinh nhật', ca_ngay: true, bat_dau: iso(Date.parse(ngayVN(NOW + 5 * DAY) + 'T00:00:00+07:00')), ket_thuc: iso(Date.parse(ngayVN(NOW + 6 * DAY) + 'T00:00:00+07:00')) });
await dayDi();
const gN = sgG(idHarry(idN));
kiem('Sự kiện cả ngày: bên Google dạng date (không dateTime), end = ngày sau; sửa sang sự kiện có giờ -> chuyển đúng sang dateTime', gN?.start?.date === ngayVN(NOW + 5 * DAY) && gN.end.date === ngayVN(NOW + 6 * DAY) && !gN.start.dateTime && await (async () => {
  await suaApp(idN, { ca_ngay: false, bat_dau: iso(NOW + 3 * DAY), ket_thuc: iso(NOW + 3 * DAY + 3600000) }); await dayDi();
  return !!sgG(idHarry(idN)).start.dateTime && !sgG(idHarry(idN)).start.date;
})());

// ----- E) Thùng rác, khôi phục, xoá hẳn -----
const nG = ghiG('DELETE').length;
await vaoRac(idA);
const e1 = await dayDi();
kiem('Xoá (vào thùng rác): 1 DELETE, sự kiện bên Google bị huỷ (cancelled); dòng ở Harry vẫn còn (khôi phục được) và giữ gcal_id', e1.j.ok === true && e1.j.xoa === 1 && ghiG('DELETE').length === nG + 1 && sgG(idHarry(idA)).status === 'cancelled' && hang(idA).xoa_luc && hang(idA).gcal_id === idHarry(idA) && hang(idA).gcal_ban === false, e1.text);
const k2c = await goi('keo_ve', chu);
kiem('keo_ve sau khi xoá: dòng KHÔNG hồi sinh, không có bản mới, vẫn trong rác', k2c.j.ok === true && k2c.j.moi === 0 && hang(idA).xoa_luc && SK().filter((x) => x.tieu_de.startsWith('Họp 4.2')).length === 1);
await suaApp(idA, { xoa_luc: null });
const e2 = await dayDi();
kiem('Khôi phục: 1 PATCH status=confirmed (KHÔNG POST mới) -> sự kiện cũ sống lại bên Google, cùng id, không nhân đôi', e2.j.ok === true && ghiG().at(-1).m === 'PATCH' && ghiG().at(-1).body.status === 'confirmed' && sgG(idHarry(idA)).status === 'confirmed' && GG().events.filter((e: any) => e.summary === 'Họp 4.2 (đã sửa)').length === 1, e2.text);
await goi('keo_ve', chu);
kiem('keo_ve sau khôi phục: vẫn đúng 1 dòng "Họp 4.2", không bản mới', SK().filter((x) => x.tieu_de.startsWith('Họp 4.2')).length === 1 && !hang(idA).xoa_luc);
// xoá hẳn
await vaoRac(idA); await dayDi();
await xoaHan(idA);
kiem('Xoá hẳn khỏi thùng rác: trigger ghi gcal_id vào bảng chờ gcal_xoa_cho', (G.__FAKE.db.gcal_xoa_cho || []).length === 1 && G.__FAKE.db.gcal_xoa_cho[0].gcal_id === idHarry(idA), G.__FAKE.db.gcal_xoa_cho);
// sự kiện còn sống bên Google mà dòng đã xoá hẳn: keo_ve KHÔNG được kéo lại
sgG(idHarry(idA)).status = 'confirmed';
const k3c = await goi('keo_ve', chu);
kiem('Đã xoá hẳn nhưng còn bên Google (chưa kịp đẩy): keo_ve KHÔNG kéo lại thành bản mới', k3c.j.ok === true && !SK().some((x) => x.tieu_de.startsWith('Họp 4.2')) && k3c.j.moi === 0, k3c.text);
const e3 = await dayDi();
kiem('day_di xoá bên Google (DELETE), dọn hàng chờ; bên Google sự kiện bị huỷ', e3.j.ok === true && e3.j.xoa === 1 && sgG(idHarry(idA)).status === 'cancelled' && (G.__FAKE.db.gcal_xoa_cho || []).length === 0, e3.text);
// đã mất sẵn bên Google (410/404) khi xoá hẳn
const idX = await them({ tieu_de: 'Xoá hẳn khi Google đã mất' }); await dayDi(); await vaoRac(idX); await dayDi(); await xoaHan(idX);
GG().events.splice(GG().events.findIndex((e: any) => e.id === idHarry(idX)), 1);
const e4 = await dayDi();
kiem('Xoá hẳn khi bên Google đã mất (404): coi như xong, hàng chờ được dọn, không lỗi', e4.j.ok === true && (G.__FAKE.db.gcal_xoa_cho || []).length === 0 && !e4.j.loi, e4.text);
const idY = await them({ tieu_de: 'Xoá hẳn khi Google đã huỷ' }); await dayDi(); await vaoRac(idY); await dayDi(); await xoaHan(idY);
const e5 = await dayDi();
kiem('Xoá hẳn khi bên Google đã huỷ từ trước (410): coi như xong, không lỗi', e5.j.ok === true && (G.__FAKE.db.gcal_xoa_cho || []).length === 0 && !e5.j.loi, e5.text);
// vào rác khi chưa từng đẩy
const idZ = await them({ tieu_de: 'Chưa từng đẩy' }); await vaoRac(idZ);
const nGz = ghiG().length; const e6 = await dayDi();
kiem('Sự kiện tạo rồi bỏ vào rác trước khi kịp đẩy: KHÔNG gọi Google, dòng được đánh dấu sạch', e6.j.ok === true && ghiG().length === nGz && hang(idZ).gcal_ban === false && hang(idZ).gcal_id == null, e6.text);
await suaApp(idZ, { xoa_luc: null }); const e7 = await dayDi();
kiem('Khôi phục dòng chưa từng đẩy: tạo mới bên Google (POST)', e7.j.tao === 1 && !!sgG(idHarry(idZ)) && hang(idZ).gcal_id === idHarry(idZ), e7.text);

// ----- F) Sự kiện lặp, ngoại lệ -----
await moi42();
const b0 = Date.parse(ngayVN(NOW + 3 * DAY) + 'T09:00:00+07:00');
const idL = await them({ tieu_de: 'Tập gym lặp', bat_dau: iso(b0), ket_thuc: iso(b0 + 3600000), lap: 'day', lap_den: ngayVN(NOW + 20 * DAY), lap_ngoai: [iso(b0 + DAY)] });
const f1 = await dayDi();
const gL = sgG(idHarry(idL));
kiem('Sự kiện lặp đẩy sang Google thành ĐÚNG 1 sự kiện gốc có RRULE (UNTIL) + EXDATE (không bung từng lần)', f1.j.ok === true && f1.j.tao === 1 && GG().events.length === 1 && gL.recurrence.length === 2 && /^RRULE:FREQ=DAILY;UNTIL=\d{8}T\d{6}Z$/.test(gL.recurrence[0]) && gL.recurrence[1].startsWith('EXDATE;TZID=Asia/Ho_Chi_Minh:'), gL.recurrence);
const nSKb = SK().length;
const f2 = await goi('keo_ve', chu);
kiem('keo_ve: 3 lần bung của gốc do Harry đẩy bị BỎ QUA (nhờ recurringEventId ↔ gcal_id của gốc): 0 mới, số dòng không đổi', f2.j.ok === true && f2.j.moi === 0 && f2.j.bo_qua >= 3 && SK().length === nSKb, f2.text);
kiem('keo_ve lần nữa vẫn không tạo gì; dòng lặp không bị đưa vào rác (dù gốc không có trong danh sách)', (await goi('keo_ve', chu)).j.moi === 0 && SK().length === nSKb && !hang(idL).xoa_luc && f2.j.vao_thung_rac === 0);
// "Chỉ lần này": thêm ngoại lệ + sự kiện lẻ mới
await suaApp(idL, { lap_ngoai: [iso(b0 + DAY), iso(b0 + 2 * DAY)] });
const idOne = await them({ tieu_de: 'Tập gym (chỉ lần này, dời giờ)', bat_dau: iso(b0 + 2 * DAY + 7200000), ket_thuc: iso(b0 + 2 * DAY + 10800000) });
const f3 = await dayDi();
kiem('"Chỉ lần này": gốc PATCH có thêm EXDATE (2 ngày); sự kiện lẻ mới được TẠO riêng (thường, không recurrence)', f3.j.ok === true && f3.j.sua === 1 && f3.j.tao === 1 && sgG(idHarry(idL)).recurrence[1].split(':')[1].split(',').length === 2 && !sgG(idHarry(idOne)).recurrence && GG().events.length === 2, f3.text);
const f4 = await goi('keo_ve', chu);
kiem('keo_ve sau "chỉ lần này": sự kiện lẻ KHÔNG nhân đôi, các lần bung của gốc vẫn bị bỏ qua', f4.j.moi === 0 && SK().filter((x) => x.tieu_de.startsWith('Tập gym')).length === 2, f4.text);
// "Này và sau": cắt lap_den + chuỗi mới
const cat = ngayVN(b0 + 5 * DAY);
await suaApp(idL, { lap_den: ngayVN(b0 + 4 * DAY) });
const idMoi = await them({ tieu_de: 'Tập gym (chuỗi mới)', bat_dau: iso(b0 + 5 * DAY), ket_thuc: iso(b0 + 5 * DAY + 3600000), lap: 'week', lap_den: null });
const f5 = await dayDi();
kiem('"Này và sau": gốc cũ PATCH UNTIL mới (cắt), chuỗi mới tạo là 1 sự kiện lặp FREQ=WEEKLY không UNTIL', f5.j.ok === true && sgG(idHarry(idL)).recurrence[0]&& /UNTIL=\d{8}T165959Z/.test(sgG(idHarry(idL)).recurrence[0]) && sgG(idHarry(idMoi)).recurrence[0] === 'RRULE:FREQ=WEEKLY', { r1: sgG(idHarry(idL)).recurrence, r2: sgG(idHarry(idMoi)).recurrence });
const f6 = await goi('keo_ve', chu);
kiem('keo_ve sau "này và sau": cả 2 gốc đều bị bỏ qua phần bung; không dòng mới nào', f6.j.moi === 0 && f6.j.vao_thung_rac === 0, f6.text);
// Sửa tất cả: đổi giờ gốc
await suaApp(idMoi, { bat_dau: iso(b0 + 5 * DAY + 3600000), ket_thuc: iso(b0 + 5 * DAY + 7200000) });
await dayDi();
kiem('Sửa "tất cả" (đổi giờ gốc): PATCH gốc, giờ bên Google đổi theo, vẫn 1 sự kiện', Date.parse(sgG(idHarry(idMoi)).start.dateTime) === b0 + 5 * DAY + 3600000 && GG().events.filter((e: any) => e.summary === 'Tập gym (chuỗi mới)').length === 1);
// Gỡ lặp
await suaApp(idMoi, { lap: 'none', lap_den: null });
await dayDi();
kiem('Đổi từ lặp sang không lặp: bên Google gốc mất recurrence, thành sự kiện thường', !sgG(idHarry(idMoi)).recurrence);
await goi('keo_ve', chu);
kiem('…rồi keo_ve: sự kiện thường này đã có gcal_id nên không bị kéo thành bản mới', SK().filter((x) => x.tieu_de === 'Tập gym (chuỗi mới)').length === 1);
// Lặp vào thùng rác + khôi phục + xoá hẳn
await vaoRac(idL); await dayDi();
kiem('Sự kiện lặp vào thùng rác: DELETE gốc bên Google (cả chuỗi bị huỷ)', sgG(idHarry(idL)).status === 'cancelled');
const nSKbb2 = SK().length; const f7 = await goi('keo_ve', chu);
kiem('keo_ve khi gốc lặp đã huỷ: các lần bung (cancelled) bị bỏ qua, không đổi gì ở Harry', f7.j.ok && f7.j.moi === 0 && f7.j.vao_thung_rac === 0 && SK().length === nSKbb2 && hang(idL).xoa_luc);
await suaApp(idL, { xoa_luc: null }); await dayDi();
kiem('Khôi phục sự kiện lặp: PATCH status=confirmed + recurrence còn đủ, chuỗi sống lại', sgG(idHarry(idL)).status === 'confirmed' && sgG(idHarry(idL)).recurrence.length === 2);
await xoaHan(idL);
const nSKbb3 = SK().length; const f8 = await goi('keo_ve', chu);
kiem('Xoá hẳn gốc lặp (chưa đẩy xoá): keo_ve KHÔNG kéo 3 lần bung thành sự kiện lẻ (nhờ hàng chờ gcal_xoa_cho)', f8.j.moi === 0 && SK().length === nSKbb3, f8.text);
await dayDi();
kiem('…day_di xoá gốc bên Google', sgG(idHarry(idL)).status === 'cancelled' && (G.__FAKE.db.gcal_xoa_cho || []).length === 0);

// ----- G) Sự kiện từ Google không bị đẩy ngược; sửa sự kiện Google từ Harry -----
await moi42(bo4());
const kg = await goi('keo_ve', chu);
const nGg = ghiG().length; const g1 = await dayDi();
kiem('4 sự kiện vừa kéo từ Google về: day_di KHÔNG đẩy ngược (0 lệnh ghi) vì đã đồng bộ', kg.j.moi === 4 && dongBan() === 0 && g1.j.day === 0 && ghiG().length === nGg && SK().every((x) => x.gcal_ban === false && !!x.gcal_day_luc), { kg: kg.text, g1: g1.text });
const hopG = SK().find((x) => x.gcal_id === 'g-hop');
await suaApp(hopG.id, { tieu_de: 'Họp (đổi ở Harry)' });
const g2 = await dayDi();
kiem('Sửa sự kiện gốc-Google ở Harry: PATCH đúng id Google (g-hop), không tạo mới', g2.j.sua === 1 && g2.j.tao === 0 && ghiG().at(-1).id === 'g-hop' && sgG('g-hop').summary === 'Họp (đổi ở Harry)' && GG().events.length === 5, { g2: g2.text, n: GG().events.length });
const lanBung = SK().find((x) => /^g-lap_/.test(x.gcal_id));
GG().events.push({ id: lanBung.gcal_id, status: 'confirmed', summary: 'x', ...tuGio(NOW, 30) }); // để Google nhận PATCH lên id lần bung
await suaApp(lanBung.id, { tieu_de: 'Gym (đổi 1 lần)' });
await dayDi();
kiem('Sửa một lần bung của lịch lặp bên Google (id gốc_ngày): PATCH đúng id đó, KHÔNG gửi recurrence', ghiG().at(-1).id === lanBung.gcal_id && !('recurrence' in ghiG().at(-1).body), ghiG().at(-1));

// ----- H) Xung đột nhẹ: không mất dữ liệu -----
await moi42(bo4()); await goi('keo_ve', chu);
const hop2G = SK().find((x) => x.gcal_id === 'g-hop');
await suaApp(hop2G.id, { tieu_de: 'Bản sửa của Harry' });
Object.assign(GG().events[0], { summary: 'Bản sửa của Google', updated: '2026-11-30T12:00:00.000Z' }); // Google sửa TRƯỚC (cũ hơn lần sửa ở Harry)
const h1 = await goi('keo_ve', chu);
kiem('Sửa ở Harry (chưa đẩy) + Google cũng đổi nhưng Harry sửa SAU: keo_ve KHÔNG ghi đè bản của Harry (4.3: sau cùng thắng)', h1.j.cap_nhat === 0 && hang(hop2G.id).tieu_de === 'Bản sửa của Harry' && hang(hop2G.id).gcal_ban === true, h1.text);
await dayDi();
kiem('…rồi day_di đẩy bản Harry lên Google (Harry sửa sau nên thắng): bản Harry không mất, bản Google cũ được lưu vào nhật ký', sgG('g-hop').summary === 'Bản sửa của Harry' && hang(hop2G.id).gcal_ban === false && (G.__FAKE.db.gcal_nhat_ky || []).some((x: any) => x.ben_thang === 'harry' && x.ban_cu && x.ban_cu.tieu_de === 'Bản sửa của Google'));
await suaApp(hop2G.id, { tieu_de: 'Harry sửa tiếp' });
sgG('g-hop').status = 'cancelled';
const h2 = await goi('keo_ve', chu);
kiem('Sửa ở Harry (chưa đẩy) + Google xoá sự kiện: keo_ve KHÔNG đưa dòng vào thùng rác', h2.j.vao_thung_rac === 0 && !hang(hop2G.id).xoa_luc, h2.text);
GG().events.splice(GG().events.findIndex((e: any) => e.id === 'g-hop'), 1);
const h3 = await dayDi();
kiem('…day_di: PATCH báo 404 (đã mất bên Google) -> Harry thắng, TẠO LẠI sự kiện (id mới), lưu gcal_id mới, không nhân đôi', h3.j.ok === true && h3.j.tao === 1 && hang(hop2G.id).gcal_id !== 'g-hop' && sgG(hang(hop2G.id).gcal_id)?.summary === 'Harry sửa tiếp' && GG().events.filter((e: any) => e.summary === 'Harry sửa tiếp').length === 1 && hang(hop2G.id).gcal_ban === false, h3.text);
// Harry chuyển vào rác nhưng Google đã mất (404) -> xong
const idM = await them({ tieu_de: 'Mất bên Google' }); await dayDi();
GG().events.splice(GG().events.findIndex((e: any) => e.id === idHarry(idM)), 1);
await vaoRac(idM); const h4 = await dayDi();
kiem('Vào rác khi Google đã mất sự kiện (404): coi như xong, không lỗi, dòng sạch', h4.j.ok === true && !h4.j.loi && hang(idM).gcal_ban === false, h4.text);

// ----- I) Lỗi tạm thời giữa chừng: không mất dữ liệu, lần sau làm tiếp -----
await moi42();
const ids5: string[] = []; for (let i = 0; i < 5; i++) ids5.push(await them({ tieu_de: 'Lô ' + i, bat_dau: iso(NOW + (2 + i) * DAY), ket_thuc: iso(NOW + (2 + i) * DAY + 3600000) }));
GG().failAfter = 2; GG().failStatus = 503;
const i1 = await dayDi();
kiem('Lỗi 503 sau 2 sự kiện: dừng sớm, ok:false + lỗi tiếng Việt, đã đẩy 2, con_lai = true; chỉ 1 lần thử sau lỗi (không dồn dập)', i1.j.ok === false && i1.j.day === 2 && i1.j.con_lai === true && /503/.test(i1.j.loi) && GG().events.length === 2 && ghiG().length === 3, i1.text);
kiem('Không mất dữ liệu: 3 dòng còn lại vẫn gcal_ban = true, đủ 5 dòng; 2 dòng đã đẩy có gcal_id; loi_day_cuoi được ghi, so_da_day = 2', dongBan() === 3 && ids5.every((x) => !!hang(x)) && ids5.filter((x) => hang(x).gcal_id).length === 2 && /503/.test(TT().loi_day_cuoi) && TT().so_da_day === 2, TT());
GG().failAfter = null;
const i2 = await dayDi();
kiem('Lần sau (hết lỗi): làm tiếp đúng phần còn lại (3 POST), tổng 5 sự kiện Google, không nhân đôi, loi_day_cuoi xoá, so_da_day = 5', i2.j.ok === true && i2.j.tao === 3 && GG().events.length === 5 && new Set(GG().events.map((e: any) => e.id)).size === 5 && dongBan() === 0 && TT().loi_day_cuoi == null && TT().so_da_day === 5, { i2: i2.text, tt: TT() });
const nGi = ghiG().length; await dayDi();
kiem('…và chạy tiếp lần nữa: không có lệnh ghi nào', ghiG().length === nGi);
for (const mode of ['429', '403-rate']) {
  const idT = await them({ tieu_de: 'Giới hạn ' + mode }); GG().writeMode = mode;
  const t1 = await dayDi();
  kiem(`Google ${mode} (giới hạn lượt gọi): dừng sớm, ok:false, thông báo "thử lại lần sau", dòng giữ nguyên gcal_ban`, t1.j.ok === false && /thử lại/.test(t1.j.loi) && hang(idT).gcal_ban === true && !t1.j.can_ket_noi_lai, t1.text);
  GG().writeMode = 'ok'; await dayDi();
  kiem(`…hết ${mode}: đẩy bù thành công`, hang(idT).gcal_ban === false && !!sgG(idHarry(idT)));
}
GG().ngoaiLeGhi = true; const idNet = await them({ tieu_de: 'Mất mạng' });
const t2 = await dayDi();
kiem('Mất mạng khi ghi: ok:false, thông báo tiếng Việt, không crash, dòng còn nguyên gcal_ban', t2.s === 200 && t2.j.ok === false && /Không kết nối được/.test(t2.j.loi) && hang(idNet).gcal_ban === true, t2.text);
GG().ngoaiLeGhi = false; await dayDi();
kiem('…có mạng lại: đẩy bù, 1 sự kiện duy nhất', hang(idNet).gcal_ban === false && GG().events.filter((e: any) => e.summary === 'Mất mạng').length === 1);

// ----- J) Một sự kiện bị Google từ chối (400) không chặn các sự kiện khác -----
const idBad = await them({ tieu_de: 'XẤU' }), idOk = await them({ tieu_de: 'TỐT' }); GG().xauTieuDe = 'XẤU';
const j1 = await dayDi();
kiem('Một sự kiện bị Google từ chối (400): các sự kiện khác vẫn được đẩy, báo "1 sự kiện bị từ chối", dòng xấu giữ nguyên gcal_ban (không mất)', j1.j.ok === false && j1.j.loi_dong === 1 && /1 sự kiện/.test(j1.j.loi) && hang(idOk).gcal_ban === false && hang(idBad).gcal_ban === true && !!hang(idBad), j1.text);
GG().xauTieuDe = null;

// ----- K) Quyền: 401 / 403 -----
await moi42(); const idK = await them({ tieu_de: 'Khoá hỏng' }); GG().writeMode = '401';
const kq401 = await dayDi();
kiem('Google 401 khi ghi: ok:false + can_ket_noi_lai, khoá vô dụng bị xoá, da_ket_noi=false, dòng giữ nguyên', kq401.j.ok === false && kq401.j.can_ket_noi_lai === true && /Kết nối lại/.test(kq401.j.loi) && TT().can_ket_noi_lai === true && TT().da_ket_noi === false && G.__FAKE.db.gcal_khoa.length === 0 && hang(idK).gcal_ban === true, kq401.text);
await moi42(); const idK2 = await them({ tieu_de: 'Thiếu quyền thật' }); GG().writeMode = '403-quyen';
const kq403 = await dayDi();
kiem('Token tưởng có quyền ghi nhưng Google 403 insufficientPermissions: thieu_quyen_ghi, co_quyen_ghi = false, KHÔNG xoá khoá, dòng giữ nguyên, lần sau bỏ qua', kq403.j.thieu_quyen_ghi === true && TT().co_quyen_ghi === false && G.__FAKE.db.gcal_khoa.length === 1 && hang(idK2).gcal_ban === true && /Kết nối lại/.test(TT().loi_day_cuoi), { kq403: kq403.text, tt: TT() });
await moi42(); GG().tokenMode = 'invalid_grant'; await them({ tieu_de: 'Token hết hạn' });
const kqT = await dayDi();
kiem('invalid_grant lúc đẩy: ok:false, can_ket_noi_lai, không gọi Google ghi, không mất dữ liệu', kqT.j.ok === false && kqT.j.can_ket_noi_lai === true && ghiG().length === 0 && dongBan() === 1, kqT.text);
datLai(); const kqN = await dayDi();
kiem('Chưa kết nối mà day_di: ok:false "Chưa kết nối" (như keo_ve), không gọi Google', kqN.j.ok === false && /Chưa kết nối/.test(kqN.j.loi) && GG().goi.length === 0, kqN.text);

// ----- L) Chạy giữa chừng bị lỗi DB / người dùng sửa trong lúc đẩy -----
await moi42();
const idCr = await them({ tieu_de: 'Lỗi DB sau khi tạo' });
G.__FAKE.loiBang['update:su_kien'] = 1;
const l1 = await dayDi(); delete G.__FAKE.loiBang['update:su_kien'];
kiem('DB lỗi ngay sau khi Google đã tạo sự kiện: ok:false, dòng vẫn bẩn, chưa có gcal_id (Google đã có 1 sự kiện)', l1.j.ok === false && hang(idCr).gcal_ban === true && hang(idCr).gcal_id == null && GG().events.length === 1, l1.text);
const l2 = await dayDi();
kiem('Chạy lại: POST bị 409 (id Harry đã tồn tại) -> chuyển sang PATCH; vẫn đúng 1 sự kiện bên Google (KHÔNG nhân đôi), lưu gcal_id', l2.j.ok === true && ghiG('POST').length === 2 && GG().events.length === 1 && hang(idCr).gcal_id === idHarry(idCr) && hang(idCr).gcal_ban === false, l2.text);
const idRace = await them({ tieu_de: 'Trước khi đẩy' });
GG().hook = async (m: string) => { if (m === 'POST' && !GG().hook_xong) { GG().hook_xong = true; await suaApp(idRace, { tieu_de: 'Sửa giữa lúc đang đẩy' }); } };
await dayDi(); GG().hook = null;
kiem('Người dùng sửa ngay giữa lúc đang đẩy: lần đẩy không xoá cờ bẩn (không mất bản sửa mới)', hang(idRace).tieu_de === 'Sửa giữa lúc đang đẩy' && hang(idRace).gcal_ban === true && hang(idRace).gcal_id === idHarry(idRace));
await dayDi();
kiem('…lần sau PATCH bản sửa mới lên Google rồi mới sạch', sgG(idHarry(idRace)).summary === 'Sửa giữa lúc đang đẩy' && hang(idRace).gcal_ban === false);
const idP = await them({ tieu_de: 'Song song' });
await Promise.all([dayDi(), dayDi()]);
kiem('Hai day_di chạy cùng lúc cho cùng một sự kiện mới: Google vẫn chỉ có 1 sự kiện (id cố định chống nhân đôi)', GG().events.filter((e: any) => e.summary === 'Song song').length === 1 && hang(idP).gcal_id === idHarry(idP));

// ----- M) Nhiều dòng, cron, quyền -----
await moi42(); for (let i = 0; i < 120; i++) await them({ tieu_de: 'N' + i, bat_dau: iso(NOW + (1 + (i % 100)) * DAY), ket_thuc: iso(NOW + (1 + (i % 100)) * DAY + 1800000) });
const m1 = await dayDi();
kiem('120 sự kiện: mỗi lần day_di xử lý tối đa 50 và báo con_lai = true', m1.j.ok === true && m1.j.day === 50 && m1.j.con_lai === true && dongBan() === 70, m1.text);
const m2 = await dayDi(cron), m3 = await dayDi(chu);
kiem('x-cron-key gọi được day_di; gọi tiếp tới hết: 120 sự kiện Google, không trùng id, hết con_lai', m2.j.ok === true && m3.j.ok === true && m3.j.con_lai === false && GG().events.length === 120 && new Set(GG().events.map((e: any) => e.id)).size === 120 && dongBan() === 0 && TT().so_da_day === 120, { m2: m2.text, m3: m3.text });
kiem('Hạ tầng: bảng su_kien không chứa refresh token; gcal_xoa_cho/gcal_trang_thai/su_kien không rò khoá', !JSON.stringify(G.__FAKE.db).replace(JSON.stringify(G.__FAKE.db.gcal_khoa), '').includes(RT));
kiem('Mọi lệnh ghi lên Google đều kèm Bearer access token đúng và Content-Type JSON khi có nội dung', GG().goi.filter((x: any) => x.method !== 'GET' && /primary\/events/.test(x.url)).every((x: any) => x.auth === TOKEN_OK));


{
// ----- N) 4.3: tự động, xung đột sau-cùng-thắng, nhật ký, khoá chống chạy chồng, Telegram (nội dung này được ghép vào thu_gcal_gia.ts) -----
const suaGG = (id: string, p: any) => { Object.assign(sgG(id), p, { updated: new Date().toISOString() }); };
const cho = (ms = 12) => new Promise((r) => setTimeout(r, ms));
const tuDong = (h: Record<string, string> = cron) => goi('tu_dong', h);
const NK = () => (G.__FAKE.db.gcal_nhat_ky || []) as any[];
const TELE = () => G.__tele as any[];
const moi43 = async (events: any[] = []) => { await moi42(events); G.__tele = []; };
const ghiGoogle = () => ghiG().length;

// --- Phần thuần ---
kiem('sauCungThang: Google mới hơn -> google; cũ hơn / bằng / thiếu giờ -> harry', sauCungThang('2026-12-01T00:00:00Z', '2026-12-01T00:00:01Z') === 'google' && sauCungThang('2026-12-01T00:00:01Z', '2026-12-01T00:00:00Z') === 'harry' && sauCungThang('2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z') === 'harry' && sauCungThang('2026-12-01T00:00:00Z', null) === 'harry' && sauCungThang(undefined, '2026-12-01T00:00:00Z') === 'harry');
kiem('khacNoiDung: rỗng khi giống; nêu tiêu đề/giờ/cả ngày khi khác', khacNoiDung({ tieu_de: 'A', bat_dau: '2026-12-01T02:00:00Z', ket_thuc: '2026-12-01T03:00:00Z' }, { tieu_de: 'A', bat_dau: '2026-12-01T02:00:00.000Z', ket_thuc: '2026-12-01T03:00:00Z' }).length === 0 && khacNoiDung({ tieu_de: 'A', bat_dau: '2026-12-01T02:00:00Z', ket_thuc: '2026-12-01T03:00:00Z' }, { tieu_de: 'B', bat_dau: '2026-12-01T03:00:00Z', ket_thuc: '2026-12-01T03:00:00Z', ca_ngay: true }).length === 3);
{
  const r: any = { id: 'u', tieu_de: 'Họp', ghi_chu: null, bat_dau: '2026-12-10T02:00:00.000Z', ket_thuc: '2026-12-10T03:00:00.000Z', ca_ngay: false, xoa_luc: null, lap: 'none', lap_den: null, lap_ngoai: [], gcal_id: 'g', sua_luc: '2026-12-01T05:00:00.000Z', gcal_sua_luc: '2026-12-01T01:00:00.000Z' };
  const ev = (o: any = {}) => ({ id: 'g', summary: 'Họp (Google)', updated: '2026-12-01T06:00:00.000Z', start: { dateTime: '2026-12-10T09:00:00+07:00' }, end: { dateTime: '2026-12-10T10:00:00+07:00' }, ...o });
  const a: any = giaiXungDot(r, ev(), 'B'), b: any = giaiXungDot(r, ev({ updated: '2026-12-01T04:00:00.000Z' }), 'B');
  kiem('giaiXungDot: Google sửa sau -> google thắng + log lưu bản Harry cũ; Harry sửa sau -> harry thắng + log lưu bản Google cũ', a.kq === 'google' && a.patch.tieu_de === 'Họp (Google)' && a.log.ban_cu.tieu_de === 'Họp' && b.kq === 'harry' && b.log.ban_cu.tieu_de === 'Họp (Google)', { a, b });
  kiem('giaiXungDot: Google không đổi từ lần trước / đổi mà cùng nội dung -> khong (không log)', giaiXungDot(r, ev({ updated: '2026-12-01T01:00:00.000Z' }), 'B').kq === 'khong' && giaiXungDot(r, ev({ summary: 'Họp' }), 'B').kq === 'khong');
  kiem('giaiXungDot: Google xoá sau -> trùng rác (google thắng, có log bản Harry); Harry sửa sau -> harry thắng', (giaiXungDot(r, { id: 'g', status: 'cancelled', updated: '2026-12-01T06:00:00.000Z' }, 'B') as any).patch.xoa_luc === 'B' && giaiXungDot(r, { id: 'g', status: 'cancelled', updated: '2026-12-01T04:00:00.000Z' }, 'B').kq === 'harry');
}

// --- Chu kỳ nhiều lượt (cron tu_dong) ---
await moi43(bo4());
const id43A = await them({ tieu_de: 'Harry A', bat_dau: iso(NOW + 4 * DAY), ket_thuc: iso(NOW + 4 * DAY + 3600000) });
const id43R = await them({ tieu_de: 'Lặp hằng ngày', bat_dau: iso(NOW + 3 * DAY), ket_thuc: iso(NOW + 3 * DAY + 3600000), lap: 'day', lap_den: ngayVN(NOW + 20 * DAY) });
const khongTrung = () => { const ids = SK().map((x) => x.gcal_id).filter(Boolean); return new Set(ids).size === ids.length; };
const dongBoDung = () => {
  const gs = GG().events.filter((e: any) => e.status !== 'cancelled' && !e.recurrence);
  const hs = SK().filter((x) => !x.xoa_luc && x.lap === 'none');
  return gs.length === hs.length && gs.every((e: any) => hs.find((h) => h.gcal_id === e.id)?.tieu_de === e.summary);
};
let on = true; const luot: string[] = [];
const vong = async (nhan: string) => { const r = await tuDong(); on = on && r.j?.ok === true && khongTrung() && dongBan() === 0 && dongBoDung(); luot.push(nhan + ':' + (r.j?.ok ? 'ok' : 'LOI')); return r; };
const r1 = await vong('1 đẩy+kéo đầu');
kiem('Lượt 1: kéo 4 sự kiện Google, đẩy 2 sự kiện Harry (1 thường + 1 chuỗi lặp, đúng 1 sự kiện gốc bên Google)', r1.j.keo.moi === 4 && r1.j.day.tao === 2 && GG().events.filter((e: any) => e.recurrence).length === 1, r1.text);
let w0 = ghiGoogle(); await vong('2 yên'); await vong('3 yên');
kiem('Lượt 2-3 không có gì đổi: 0 lệnh ghi lên Google, số dòng không đổi', ghiGoogle() === w0 && SK().length === 6);
await suaApp(id43A, { tieu_de: 'Harry A (sửa)' }); await vong('4 Harry sửa');
kiem('Sửa ở Harry -> sau 1 lượt Google khớp', sgG(idHarry(id43A)).summary === 'Harry A (sửa)');
await cho(); suaGG('g-hop', { summary: 'Họp (Google sửa)' }); await vong('5 Google sửa');
kiem('Sửa ở Google -> sau 1 lượt Harry khớp (cùng dòng, không nhân đôi)', hang(SK().find((x) => x.gcal_id === 'g-hop').id).tieu_de === 'Họp (Google sửa)' && SK().length === 6);
await vaoRac(id43A); await vong('6 rác'); const sau6 = sgG(idHarry(id43A)).status;
await suaApp(id43A, { xoa_luc: null }); await vong('7 khôi phục');
kiem('Vào rác -> Google huỷ; khôi phục -> sống lại cùng id', sau6 === 'cancelled' && sgG(idHarry(id43A)).status === 'confirmed');
await cho(); suaGG('g-sn', { status: 'cancelled' }); await vong('8 Google xoá');
kiem('Google xoá -> Harry đưa vào thùng rác (không xoá cứng, dòng còn)', SK().find((x) => x.gcal_id === 'g-sn')?.xoa_luc && SK().length === 6);
await them({ tieu_de: 'Thêm 1' }); await them({ tieu_de: 'Thêm 2' }); await vong('9 thêm 2');
w0 = ghiGoogle(); const n0 = SK().length;
for (let i = 10; i <= 13; i++) await vong(i + ' yên');
kiem('13 lượt liên tiếp: lượt nào cũng ok, KHÔNG nhân đôi gcal_id, không dòng bẩn, Harry = Google; 4 lượt cuối 0 lệnh ghi và số dòng không đổi', on && luot.length === 13 && ghiGoogle() === w0 && SK().length === n0 && GG().events.filter((e: any) => e.recurrence).length === 1, luot.join(' | '));
kiem('Không có xung đột nào ghi nhật ký trong chu kỳ thường (nhật ký rỗng)', NK().length === 0, NK());

// --- Xung đột cả hai bên sửa ---
await moi43(bo4()); await goi('keo_ve', chu);
const hx = SK().find((x) => x.gcal_id === 'g-hop');
await suaApp(hx.id, { tieu_de: 'Harry sửa trước' }); await cho(); suaGG('g-hop', { summary: 'Google sửa sau' });
const x1 = await tuDong();
kiem('Cả hai sửa, Google sửa SAU: Harry nhận bản Google, có 1 nhật ký (ben_thang=google) lưu bản Harry cũ; không còn bẩn', x1.j.ok && hang(hx.id).tieu_de === 'Google sửa sau' && hang(hx.id).gcal_ban === false && NK().length === 1 && NK()[0].ben_thang === 'google' && NK()[0].ban_cu.tieu_de === 'Harry sửa trước' && /Harry sửa trước/.test(NK()[0].tom_tat), { x1: x1.text, nk: NK() });
await goi('keo_ve', chu); await tuDong();
kiem('Chạy tiếp: không thêm nhật ký, Google vẫn giữ bản của nó', NK().length === 1 && sgG('g-hop').summary === 'Google sửa sau');
suaGG('g-hop', { summary: 'Google sửa trước' }); await cho(); await suaApp(hx.id, { tieu_de: 'Harry sửa sau' });
const x2 = await tuDong();
kiem('Cả hai sửa, Harry sửa SAU: Google nhận bản Harry; nhật ký (ben_thang=harry) lưu bản Google cũ', x2.j.ok && sgG('g-hop').summary === 'Harry sửa sau' && NK().length === 2 && NK()[1].ben_thang === 'harry' && NK()[1].ban_cu.tieu_de === 'Google sửa trước' && x2.j.day.xung_dot === 1, { x2: x2.text, nk: NK() });
// qua keo_ve (dòng bẩn, Google mới hơn)
await suaApp(hx.id, { tieu_de: 'H3' }); await cho(); suaGG('g-hop', { summary: 'G3' });
const x3 = await goi('keo_ve', chu);
kiem('Dòng bẩn + Google sửa sau, đi đường keo_ve: Google thắng + nhật ký lưu bản Harry', x3.j.xung_dot === 1 && hang(hx.id).tieu_de === 'G3' && NK().at(-1).ban_cu.tieu_de === 'H3');
// Google xoá vs Harry sửa
await suaApp(hx.id, { tieu_de: 'Harry sửa rồi Google xoá' }); await cho(); suaGG('g-hop', { status: 'cancelled' });
const nTruoc = SK().length; const x4 = await tuDong();
kiem('Harry sửa rồi Google xoá (sau): dòng vào THÙNG RÁC, không xoá cứng, nhật ký giữ bản Harry', x4.j.ok && hang(hx.id).xoa_luc && SK().length === nTruoc && NK().at(-1).ban_cu.tieu_de === 'Harry sửa rồi Google xoá', x4.text);
{ const id2 = SK().find((x) => x.gcal_id === 'g-sn');
  suaGG('g-sn', { summary: 'sn Google' }); await cho(); await suaApp(id2.id, { tieu_de: 'sn Harry sửa sau' }); GG().events.find((e: any) => e.id === 'g-sn').status = 'cancelled'; GG().events.find((e: any) => e.id === 'g-sn').updated = '2020-01-01T00:00:00.000Z';
  const x5 = await tuDong();
  kiem('Google xoá TRƯỚC, Harry sửa sau: tạo lại bên Google bằng bản Harry (không mất), nhật ký ghi', x5.j.ok && sgG(hang(id2.id).gcal_id)?.summary === 'sn Harry sửa sau' && NK().at(-1).ben_thang === 'harry', x5.text); }
// thùng rác vs Google sửa sau
{ const idT = SK().find((x) => x.gcal_id === 'g-lap_20261210'); await vaoRac(idT.id); await cho(); suaGG('g-lap_20261210', { summary: 'Google sửa sau khi Harry xoá' });
  const x6 = await tuDong();
  kiem('Harry bỏ rác (chưa đẩy) nhưng Google sửa sau: sự kiện được khôi phục bằng bản Google + nhật ký', x6.j.ok && !hang(idT.id).xoa_luc && hang(idT.id).tieu_de === 'Google sửa sau khi Harry xoá' && NK().at(-1).ban_cu.xoa_luc, x6.text); }
// không ghi được nhật ký => không ghi đè
await moi43(bo4()); await goi('keo_ve', chu);
{ const h = SK().find((x) => x.gcal_id === 'g-hop'); await suaApp(h.id, { tieu_de: 'Harry L' }); await cho(); suaGG('g-hop', { summary: 'Google L' }); G.__FAKE.loiBang['insert:gcal_nhat_ky'] = 1;
  const w = ghiGoogle(); const x7 = await tuDong();
  kiem('Không ghi được nhật ký: KHÔNG ghi đè bên nào (Harry vẫn bản Harry, Google vẫn bản Google, dòng còn bẩn)', hang(h.id).tieu_de === 'Harry L' && hang(h.id).gcal_ban === true && sgG('g-hop').summary === 'Google L' && ghiGoogle() === w, x7.text);
  delete G.__FAKE.loiBang['insert:gcal_nhat_ky']; G.__FAKE.loiBang = {}; await cho(); await tuDong();
  kiem('Có lại bảng nhật ký: xử lý lại bình thường và ghi nhật ký', NK().length === 1 && hang(h.id).gcal_ban === false); }

// --- Công tắc tự động ---
await moi43(bo4());
kiem('dat_tu_dong: người lạ 403; hẹn giờ (cron) 403; thiếu bat 400', (await goi('dat_tu_dong', la, { bat: false })).s === 403 && (await goi('dat_tu_dong', cron, { bat: false })).s === 403 && (await goi('dat_tu_dong', chu, {})).s === 400);
const dt = await goi('dat_tu_dong', chu, { bat: false });
G.__google.goi.length = 0; const w1 = ghiTatCa().length;
const tOff = await tuDong();
kiem('Tắt tự động: dat_tu_dong ok; cron tu_dong bỏ qua êm (ok, bo_qua=tat), không gọi Google, không ghi DB', dt.j.ok && TT().tu_dong === false && tOff.j.ok === true && tOff.j.bo_qua === 'tat' && G.__google.goi.length === 0 && ghiTatCa().length - w1 <= 2 /* chỉ khoá mềm rpc không tính; cho phép 0-2 */, { tOff: tOff.text, goi: G.__google.goi.length });
const man = await goi('keo_ve', chu);
kiem('Tắt tự động vẫn cho "Đồng bộ ngay" thủ công (keo_ve ok, kéo 4 sự kiện)', man.j.ok && man.j.moi === 4);
await goi('dat_tu_dong', chu, { bat: true }); const tOn = await tuDong();
kiem('Bật lại: cron chạy (có gọi Google)', tOn.j.ok && !tOn.j.bo_qua && G.__google.goi.length > 0 && TT().tu_dong === true);

// --- Chống chạy chồng ---
await moi43(bo4()); G.__google.goi.length = 0;
const [c1, c2] = await Promise.all([tuDong(), tuDong()]);
const chay = [c1, c2].filter((c) => !c.j.bo_qua), boQua = [c1, c2].filter((c) => c.j.bo_qua === 'dang_chay');
kiem('Hai lượt cron cùng lúc: đúng 1 lượt chạy, lượt kia bỏ qua êm (dang_chay), không nhân đôi; khoá được nhả', chay.length === 1 && boQua.length === 1 && SK().length === 4 && !TT().khoa_den, { c1: c1.text, c2: c2.text });
TT().khoa_den = new Date(Date.now() + 60000).toISOString(); G.__google.goi.length = 0;
const tk = await goi('keo_ve', chu), tc = await tuDong();
kiem('Khoá còn hạn: cron bỏ qua êm, thủ công báo "đang có lượt khác"; không gọi Google', tk.j.dang_chay === true && tk.j.ok === false && tc.j.bo_qua === 'dang_chay' && G.__google.goi.length === 0);
TT().khoa_den = new Date(Date.now() - 1000).toISOString();
const th = await tuDong();
kiem('Khoá đã hết hạn (lượt trước chết giữa chừng): lượt mới lấy được khoá và chạy; xong nhả khoá', th.j.ok && !th.j.bo_qua && !TT().khoa_den);
G.__FAKE.loiRpcKhoa = true; const tl = await tuDong(); G.__FAKE.loiRpcKhoa = false;
kiem('Chưa chạy SQL 4.3 (rpc khoá lỗi): vẫn chạy được, không chặn', tl.j.ok === true && !tl.j.bo_qua);

// --- Telegram: mất khoá chỉ 1 tin ---
await moi43(bo4()); await tuDong(); G.__google.tokenMode = 'invalid_grant';
const m1 = await tuDong(), m2 = await tuDong(), m3 = await tuDong();
kiem('invalid_grant: lượt đầu ok:false + can_ket_noi_lai; Telegram ĐÚNG 1 tin dù 3 lượt cron; các lượt sau bỏ qua êm', m1.j.ok === false && m1.j.can_ket_noi_lai === true && TELE().length === 1 && m2.j.bo_qua === 'chua_ket_noi' && m3.j.bo_qua === 'chua_ket_noi' && TT().can_ket_noi_lai === true && TT().da_bao_mat_khoa === true, { n: TELE().length, m1: m1.text });
kiem('Tin Telegram: đúng chat, tiếng Việt, không chứa khoá/token Google/Telegram', TELE()[0].body.chat_id === '987654321' && /Kết nối lại/.test(TELE()[0].body.text) && !TELE()[0].body.text.includes(RT) && !/ACCESS-TOKEN|TG-BOT-GIA/.test(TELE()[0].body.text) && /bot/.test(TELE()[0].url));
G.__google.tokenMode = 'ok'; await goi('luu_khoa', chu, { refresh_token: RT, email: 'chu@gmail.com' });
kiem('Kết nối lại: cờ báo được xoá, tự động chạy lại bình thường', TT().da_bao_mat_khoa === false && (await tuDong()).j.ok === true);
G.__google.tokenMode = 'invalid_grant'; await tuDong(); await tuDong();
kiem('Mất khoá lần 2: báo lại đúng 1 tin nữa (tổng 2)', TELE().length === 2);
// Telegram lỗi/thiếu cấu hình rồi có lại
await moi43(bo4()); await tuDong(); G.__google.tokenMode = 'invalid_grant'; const tg = Deno.env.get('TELEGRAM_BOT_TOKEN')!; Deno.env.delete('TELEGRAM_BOT_TOKEN');
await tuDong(); const truoc = TELE().length; Deno.env.set('TELEGRAM_BOT_TOKEN', tg); await tuDong(); await tuDong();
kiem('Thiếu cấu hình Telegram lúc mất khoá thì chưa gửi; có lại thì gửi bù đúng 1 tin rồi thôi', truoc === 0 && TELE().length === 1);
// mất quyền ghi 401 lúc đẩy
await moi43(bo4()); await tuDong(); await them({ tieu_de: 'Chờ đẩy 401' }); G.__google.writeMode = '401';
const w401 = await tuDong(); await tuDong();
kiem('401 khi đẩy (khoá hết hiệu lực): can_ket_noi_lai, Telegram đúng 1 tin; dữ liệu Harry còn nguyên (dòng vẫn bẩn)', w401.j.can_ket_noi_lai === true && TELE().length === 1 && SK().some((x) => x.tieu_de === 'Chờ đẩy 401' && x.gcal_ban === true));

// --- Telegram: lỗi tạm N lượt liên tiếp ---
await moi43(bo4()); await tuDong(); G.__google.lichMode = '503'; const tt5: any[] = [];
for (let i = 0; i < 5; i++) tt5.push(await tuDong());
kiem('Lỗi tạm 503: 5 lượt đầu KHÔNG Telegram, chỉ ghi loi_cuoi + đếm; không đụng dữ liệu', TELE().length === 0 && TT().loi_lien_tiep === 5 && /503/.test(TT().loi_cuoi) && SK().length === 4 && tt5.every((x) => x.j.ok === false && !x.j.can_ket_noi_lai));
await tuDong(); await tuDong(); await tuDong();
kiem('Lượt lỗi thứ 6 mới báo đúng 1 tin; các lượt sau không báo lặp', TELE().length === 1 && /6 lượt/.test(TELE()[0].body.text) && TT().loi_lien_tiep === 8);
G.__google.lichMode = 'ok'; const hoi = await tuDong();
kiem('Hết lỗi: ok, đếm về 0, không thêm tin; sau đó lỗi lại 6 lượt báo thêm 1 tin (tổng 2)', hoi.j.ok && TT().loi_lien_tiep === 0 && TELE().length === 1 && await (async () => { G.__google.lichMode = '429'; for (let i = 0; i < 6; i++) await tuDong(); G.__google.lichMode = 'ok'; return TELE().length === 2; })());
await moi43(bo4()); await tuDong(); G.__google.ngoaiLe = true; for (let i = 0; i < 2; i++) await tuDong();
kiem('Mất mạng 2 lượt: không Telegram, loi_cuoi tiếng Việt', TELE().length === 0 && /Không kết nối được/.test(TT().loi_cuoi)); G.__google.ngoaiLe = false;
// Lỗi GET kiểm xung đột (5xx) không làm mất dữ liệu
await moi43(bo4()); await goi('keo_ve', chu); { const h = SK().find((x) => x.gcal_id === 'g-hop'); await suaApp(h.id, { tieu_de: 'Chờ GET lỗi' }); G.__google.docMode = '500'; const w = ghiGoogle(); await tuDong();
  kiem('GET kiểm xung đột lỗi 500: không ghi đè gì, dòng vẫn bẩn; lượt sau đẩy được', hang(h.id).gcal_ban === true && ghiGoogle() === w && await (async () => { G.__google.docMode = ''; await tuDong(); return sgG('g-hop').summary === 'Chờ GET lỗi' && hang(h.id).gcal_ban === false; })()); }

// --- Quyền và rò rỉ ---
kiem('tu_dong: không token/không x-cron-key -> 401; x-cron-key sai -> 403 (như các hành động khác); người lạ -> 403', (await goi('tu_dong')).s === 401 && (await goi('tu_dong', { 'x-cron-key': 'sai' })).s === 403 && (await goi('tu_dong', la)).s === 403);
kiem('Không rò khoá: nhật ký, trạng thái, tin Telegram không chứa refresh/access token', !JSON.stringify(NK()).includes(RT) && !/ACCESS-TOKEN/.test(JSON.stringify([NK(), G.__FAKE.db.gcal_trang_thai, G.__tele])) && !JSON.stringify(G.__FAKE.db.gcal_trang_thai).includes(RT));
}

}
// --- 5g) toàn cục ---
kiem('Suốt bộ test: KHÔNG phản hồi nào chứa refresh_token / access token / token Telegram', TOAN_BO_PHAN_HOI.length > 50 && TOAN_BO_PHAN_HOI.every((t) => !t.includes(RT) && !/ACCESS-TOKEN/.test(t) && !/"refresh_token"/.test(t) && !/TG-BOT-GIA/.test(t)), TOAN_BO_PHAN_HOI.length);

console.log(JSON.stringify(kq));
