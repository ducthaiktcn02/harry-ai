// Bộ kiểm Edge Function "gcal-dong-bo" (4.1): phần thuần + index.ts với Supabase GIẢ + Google GIẢ, không mạng.
// Chạy qua: py -3.12 tools/thu_gcal_gia.py   (in JSON [{ten, dat, chi_tiet}] ở dòng cuối)
import { anhXaSuKien, bienMat, dichLoiGoogle, khoaDung, laRefreshToken, lapKeHoach, thoiGian } from '../supabase/functions/gcal-dong-bo/loi.ts';

const kq: { ten: string; dat: boolean; chi_tiet: string }[] = [];
const kiem = (ten: string, dk: boolean, ct: unknown = '') => kq.push({ ten, dat: !!dk, chi_tiet: typeof ct === 'string' ? ct : JSON.stringify(ct) });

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
Deno.env.set('CRON_KEY', KHOA_CRON); Deno.env.set('GOOGLE_CLIENT_ID', 'cid-gia'); Deno.env.set('GOOGLE_CLIENT_SECRET', 'csecret-gia');
await import('../supabase/functions/gcal-dong-bo/index.ts');

const TOAN_BO_PHAN_HOI: string[] = [];
const dem = (re: RegExp) => G.__google.goi.filter((x: any) => re.test(x.url)).length;

// --- Google giả ---
function datGoogle(events: any[] = []) {
  G.__google = { goi: [], events, refreshHopLe: [RT], scope: 'https://www.googleapis.com/auth/calendar.readonly', tokenMode: 'ok', lichMode: 'ok', trang2Loi: false, ngoaiLe: false };
}
G.fetch = async (input: any, init?: any) => {
  const url = String(input?.url || input), gg = G.__google;
  gg.goi.push({ url, method: init?.method || 'GET', auth: init?.headers?.Authorization, body: init?.body ? String(init.body) : '' });
  const js = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });
  if (gg.ngoaiLe) throw new TypeError('network down');
  if (url === 'https://oauth2.googleapis.com/token') {
    const p = new URLSearchParams(String(init.body));
    if (p.get('client_id') !== 'cid-gia' || p.get('client_secret') !== 'csecret-gia') return js({ error: 'invalid_client' }, 401);
    if (gg.tokenMode === 'invalid_grant' || !gg.refreshHopLe.includes(p.get('refresh_token')) || p.get('grant_type') !== 'refresh_token') return js({ error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }, 400);
    return js({ access_token: 'ACCESS-TOKEN-GIA-' + 'a'.repeat(20), expires_in: 3599, scope: gg.scope, token_type: 'Bearer' });
  }
  if (url === 'https://oauth2.googleapis.com/revoke') return js({});
  if (url.startsWith('https://www.googleapis.com/calendar/v3/calendars/primary/events?')) {
    if (init?.headers?.Authorization !== 'Bearer ACCESS-TOKEN-GIA-' + 'a'.repeat(20)) return js({ error: { code: 401, status: 'UNAUTHENTICATED' } }, 401);
    if (gg.lichMode === '403-api') return js({ error: { code: 403, message: 'Google Calendar API has not been used in project 123 before or it is disabled.', errors: [{ reason: 'accessNotConfigured' }] } }, 403);
    if (gg.lichMode === '403-scope') return js({ error: { code: 403, errors: [{ reason: 'insufficientPermissions' }] } }, 403);
    const p = new URL(url).searchParams;
    const off = p.get('pageToken') ? parseInt(p.get('pageToken')!, 10) : 0;
    const n = parseInt(p.get('maxResults') || '250', 10);
    if (gg.trang2Loi && off > 0) return js({ error: { code: 500 } }, 500);
    const items = gg.events.slice(off, off + n);
    return js({ items, ...(off + n < gg.events.length ? { nextPageToken: String(off + n) } : {}) });
  }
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

// --- 5g) toàn cục ---
kiem('Suốt bộ test: KHÔNG phản hồi nào chứa refresh_token hay access token', TOAN_BO_PHAN_HOI.length > 50 && TOAN_BO_PHAN_HOI.every((t) => !t.includes(RT) && !/ACCESS-TOKEN/.test(t) && !/"refresh_token"/.test(t)), TOAN_BO_PHAN_HOI.length);

console.log(JSON.stringify(kq));
