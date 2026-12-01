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
kiem('khacNoiDung: rỗng khi giống; nêu tiêu đề/giờ/cả ngày khi khác', khacNoiDung({ tieu_de: 'A', bat_dau: '2026-12-01T02:00:00Z', ket_thuc: '2026-12-01T03:00:00Z' }, { tieu_de: 'A', bat_dau: '2026-12-01T02:00:00.000Z', ket_thuc: '2026-12-01T03:00:00Z' }).length === 0 && khacNoiDung({ tieu_de: 'A', bat_dau: '2026-12-01T02:00:00Z', ket_thuc: '2026-12-01T03:00:00Z' }, { tieu_de: 'B', bat_dau: '2026-12-01T03:00:00Z', ket_thuc: '2026-12-01T03:00:00Z', ca_ngay: true }).length === 4);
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
const idA = await them({ tieu_de: 'Harry A', bat_dau: iso(NOW + 4 * DAY), ket_thuc: iso(NOW + 4 * DAY + 3600000) });
const idR = await them({ tieu_de: 'Lặp hằng ngày', bat_dau: iso(NOW + 3 * DAY), ket_thuc: iso(NOW + 3 * DAY + 3600000), lap: 'day', lap_den: ngayVN(NOW + 20 * DAY) });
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
await suaApp(idA, { tieu_de: 'Harry A (sửa)' }); await vong('4 Harry sửa');
kiem('Sửa ở Harry -> sau 1 lượt Google khớp', sgG(idHarry(idA)).summary === 'Harry A (sửa)');
await cho(); suaGG('g-hop', { summary: 'Họp (Google sửa)' }); await vong('5 Google sửa');
kiem('Sửa ở Google -> sau 1 lượt Harry khớp (cùng dòng, không nhân đôi)', hang(SK().find((x) => x.gcal_id === 'g-hop').id).tieu_de === 'Họp (Google sửa)' && SK().length === 6);
await vaoRac(idA); await vong('6 rác'); const sau6 = sgG(idHarry(idA)).status;
await suaApp(idA, { xoa_luc: null }); await vong('7 khôi phục');
kiem('Vào rác -> Google huỷ; khôi phục -> sống lại cùng id', sau6 === 'cancelled' && sgG(idHarry(idA)).status === 'confirmed');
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
kiem('Lượt lỗi thứ 6 mới báo đúng 1 tin; các lượt sau không báo lặp', TELE().length === 1 && /6 lượt/.test(TELE()[0].body.text) && TT().loi_lien_tiep === 9);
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
