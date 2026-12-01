// Bộ kiểm 3.2: nhac-viec nhắc VIDEO đúng giờ, không trùng. Chạy HÀM THẬT (supabase/functions/nhac-viec/index.ts) với Supabase/Telegram giả.
// Chạy qua: py -3.12 tools/thu_nhac_video_gia.py (cần deno). In JSON [{ten, dat, chi_tiet}].
const G: any = globalThis;
Deno.env.set('SUPABASE_URL', 'http://gia'); Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'k'); Deno.env.set('SUPABASE_ANON_KEY', 'k');
Deno.env.set('TELEGRAM_BOT_TOKEN', 'TOKEN_GIA'); Deno.env.set('TELEGRAM_CHAT_ID', '1'); Deno.env.set('CRON_KEY', 'ck');
let handler: (r: Request) => Promise<Response>;
(Deno as any).serve = (h: any) => { handler = h; return {}; };
let NOW = 0; Date.now = () => NOW;
const tin: string[] = []; let telegramHong = false;
G.fetch = async (_u: string, init: any) => {
  if (telegramHong) return new Response('{}', { status: 500 });
  tin.push(JSON.parse(init.body).text); return new Response('{}', { status: 200 });
};
await import('../supabase/functions/nhac-viec/index.ts');

const kq: { ten: string; dat: boolean; chi_tiet: string }[] = [];
const kiem = (ten: string, dk: boolean, ct = '') => kq.push({ ten, dat: !!dk, chi_tiet: String(ct) });
const vn = (s: string) => Date.parse(s + '+07:00'); // giờ VN
const chay = async (luc: string) => { NOW = vn(luc); tin.length = 0; const r = await handler(new Request('http://x', { method: 'POST', headers: { 'x-cron-key': 'ck' } })); return await r.json(); };
const vid = (o: any = {}) => ({ id: 'aaaaaaaa-0000-4000-8000-000000000001', ten_sp: 'Kem chống nắng', link_sp: 'https://shopee.vn/p/1', kenh: 'TikTok', trang_thai: 'len_lich',
  dang_luc: new Date(vn('2026-12-01T20:00:00')).toISOString(), ghi_chu: 'Hook: thoa lên tay', nhac_phut: 15, xoa_luc: null, ...o });
const reset = (vids: any[], sk: any[] = []) => { G.__DB = { su_kien: sk, video_aff: vids, nhac_da_gui: [], push_dang_ky: [] }; G.__LOI = {}; telegramHong = false; };

// 1. Đúng giờ nhắc
reset([vid()]);
let r = await chay('2026-12-01T19:44:30');
kiem('Chưa tới giờ nhắc (19:44, nhắc 15 phút, đăng 20:00): không gửi', tin.length === 0 && r.daGui === 0, JSON.stringify(r));
r = await chay('2026-12-01T19:45:10');
kiem('19:45 (trước giờ đăng 15 phút): gửi 1 tin Telegram', tin.length === 1 && r.daGui === 1, JSON.stringify(r));
kiem('Nội dung có tên sản phẩm, kênh, "Còn 15 phút", giờ 20:00, link, ghi chú', /Kem chống nắng/.test(tin[0]) && /TikTok/.test(tin[0]) && /Còn 15 phút/.test(tin[0]) && /20:00 01\/12\/2026/.test(tin[0]) && /shopee\.vn\/p\/1/.test(tin[0]) && /Hook/.test(tin[0]), tin[0]);
kiem('Ghi khoá chống trùng: id video + giờ đăng', G.__DB.nhac_da_gui.length === 1 && G.__DB.nhac_da_gui[0].su_kien_id === vid().id && G.__DB.nhac_da_gui[0].lan === vid().dang_luc, JSON.stringify(G.__DB.nhac_da_gui));
// 2. Không trùng
r = await chay('2026-12-01T19:46:10');
kiem('Phút kế tiếp (cron chạy lại): KHÔNG gửi trùng', tin.length === 0 && r.daGui === 0, JSON.stringify(r));
r = await chay('2026-12-01T19:50:00');
kiem('5 phút sau vẫn trong cửa sổ bù: vẫn KHÔNG gửi trùng', tin.length === 0);
r = await chay('2026-12-01T20:00:00');
kiem('Đúng giờ đăng: không nhắc lại lần 2', tin.length === 0);
// 3. Lỡ lần chạy
reset([vid()]);
r = await chay('2026-12-01T19:50:00');
kiem('Lần chạy bị lỡ 5 phút: vẫn bù 1 tin', tin.length === 1);
reset([vid()]);
r = await chay('2026-12-01T20:10:00');
kiem('Trễ 25 phút (quá cửa sổ 10 phút): không bù', tin.length === 0);
// 4. Nhắc đúng giờ (0 phút) và 60 phút
reset([vid({ nhac_phut: 0 })]);
r = await chay('2026-12-01T20:00:20');
kiem('Nhắc "đúng giờ" (0): gửi lúc 20:00, nội dung "bây giờ"', tin.length === 1 && /bây giờ \(20:00\)/.test(tin[0]), tin[0]);
reset([vid({ nhac_phut: 60 })]);
r = await chay('2026-12-01T19:00:30');
kiem('Nhắc trước 1 giờ: gửi lúc 19:00, nội dung "Còn 1 giờ"', tin.length === 1 && /Còn 1 giờ/.test(tin[0]), tin[0]);
// 5. Lọc
reset([vid({ nhac_phut: null })]);
r = await chay('2026-12-01T19:45:10');
kiem('Không đặt nhắc (nhac_phut rỗng): không gửi', tin.length === 0);
reset([vid({ dang_luc: null })]);
r = await chay('2026-12-01T19:45:10');
kiem('Không có giờ đăng: không gửi', tin.length === 0);
reset([vid({ trang_thai: 'da_dang' })]);
r = await chay('2026-12-01T19:45:10');
kiem('Video đã đăng rồi: không nhắc nữa', tin.length === 0);
reset([vid({ xoa_luc: '2026-11-30T00:00:00Z' })]);
r = await chay('2026-12-01T19:45:10');
kiem('Video trong thùng rác: không nhắc', tin.length === 0);
for (const tt of ['y_tuong', 'da_quay', 'da_dung', 'len_lich']) {
  reset([vid({ trang_thai: tt })]); await chay('2026-12-01T19:45:10');
  kiem(`Trạng thái ${tt} có giờ đăng + nhắc: được nhắc`, tin.length === 1);
}
// 6. Đổi giờ đăng -> nhắc theo giờ mới, có nhắc lại
reset([vid()]);
await chay('2026-12-01T19:45:10');
G.__DB.video_aff[0].dang_luc = new Date(vn('2026-12-01T21:30:00')).toISOString(); // kéo trong lịch sang 21:30
r = await chay('2026-12-01T19:50:00');
kiem('Đổi sang 21:30: giờ cũ không nhắc nữa', tin.length === 0);
r = await chay('2026-12-01T21:15:15');
kiem('Đổi sang 21:30: nhắc lại đúng 21:15 (lần mới)', tin.length === 1 && /21:30/.test(tin[0]), tin[0]);
kiem('Có 2 khoá chống trùng (2 giờ đăng khác nhau)', G.__DB.nhac_da_gui.length === 2);
// 7. Video + sự kiện thường cùng lúc, không đụng nhau
const sk = { id: 'bbbbbbbb-0000-4000-8000-000000000002', tieu_de: 'Họp khách', ghi_chu: null, bat_dau: new Date(vn('2026-12-01T20:00:00')).toISOString(), ket_thuc: new Date(vn('2026-12-01T21:00:00')).toISOString(), ca_ngay: false, lap: 'none', lap_den: null, lap_ngoai: [], nhac_phut: 15, xoa_luc: null };
reset([vid()], [sk]);
r = await chay('2026-12-01T19:45:10');
kiem('Sự kiện thường + video cùng giờ: gửi 2 tin riêng', tin.length === 2 && r.daGui === 2 && tin.some((t) => /Họp khách/.test(t)) && tin.some((t) => /Kem chống nắng/.test(t)), JSON.stringify(tin));
r = await chay('2026-12-01T19:46:10');
kiem('Chạy lại: cả hai đều không trùng', tin.length === 0);
// 8. Lỗi bảng video: sự kiện thường vẫn nhắc
reset([vid()], [sk]); G.__LOI = { video_aff: 'column video_aff.nhac_phut does not exist' };
r = await chay('2026-12-01T19:45:10');
kiem('Chưa chạy SQL 3.2 (bảng/cột video lỗi): sự kiện thường VẪN được nhắc, lỗi ghi vào "loi"', tin.length === 1 && /Họp khách/.test(tin[0]) && r.loi.some((x: string) => /video_aff/.test(x)), JSON.stringify(r));
// 9. Telegram hỏng -> xoá dấu, thử lại
reset([vid()]); telegramHong = true;
r = await chay('2026-12-01T19:45:10');
kiem('Telegram lỗi: không để lại khoá (sẽ thử lại)', G.__DB.nhac_da_gui.length === 0 && r.daGui === 0);
telegramHong = false;
r = await chay('2026-12-01T19:46:10');
kiem('Phút sau Telegram ổn lại: nhắc được', tin.length === 1);
// 10. Sai khoá
G.__DB = { su_kien: [], video_aff: [], nhac_da_gui: [], push_dang_ky: [] };
const bad = await handler(new Request('http://x', { method: 'POST', headers: { 'x-cron-key': 'sai' } }));
kiem('Sai CRON_KEY: bị từ chối 403', bad.status === 403);
console.log(JSON.stringify(kq));
