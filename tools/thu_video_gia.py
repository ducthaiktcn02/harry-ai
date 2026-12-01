"""Thử 3.1 (Danh sách video affiliate: thêm/sửa/xoá/khôi phục, nhắc hoa hồng, mất mạng chỉ đọc, điện thoại) bằng Supabase GIẢ nhớ trong bộ nhớ.
Không gọi mạng thật, không đụng dữ liệu thật. Cờ localStorage '__off'='1' làm mọi truy vấn trả lỗi 'Failed to fetch';
cờ '__novid'='1' làm riêng bảng video_aff báo lỗi (như chưa chạy SQL).
Chạy: py -3.12 tools/thu_video_gia.py [thu_muc_ra]   (mặc định docs/bang-chung/3.1; KHÔNG dùng -I)"""
import os, sys, json, datetime as dt
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'docs', 'bang-chung', '3.1')
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, 'thu-video.txt'), 'w', encoding='utf-8')
def say(*a):
    t = ' '.join(str(x) for x in a); print(t); LOG.write(t + '\n'); LOG.flush()

now = dt.datetime.now().astimezone()
def ago(days): return (now - dt.timedelta(days=days)).isoformat()
def v(i, ten, tt, kenh, dang=None, hh=None, ghi=None, link=None, sua=0):
    return dict(id=i, ten_sp=ten, link_sp=link, trang_thai=tt, kenh=kenh, dang_luc=dang, hoa_hong=hh, ghi_chu=ghi, tao_luc=ago(sua), sua_luc=ago(sua), xoa_luc=None)
VD = [v('v1', 'Kem chống nắng Anessa', 'len_lich', 'TikTok', dang=(now + dt.timedelta(days=2)).isoformat(), link='https://shopee.vn/product/1', ghi='Hook: thoa lên tay'),
      v('v2', 'Son kem lì Black Rouge', 'da_dung', 'Facebook', sua=1),
      v('v3', 'Băng vệ sinh quần', 'da_dang', 'TikTok', dang=ago(3), hh=185000, sua=2),
      v('v4', 'Serum Vitamin C', 'y_tuong', 'Instagram', sua=3)]
SK = [dict(id='e1', tieu_de='Họp cũ', ghi_chu=None, bat_dau=ago(40), ket_thuc=ago(40), ca_ngay=False, loai='cv', xoa_luc=ago(3), lap='none', lap_den=None, lap_ngoai=[])]
CATS = [dict(id='cv', ten='Công việc', mau='#1a73e8', thu_tu=1)]
FAKE = """
window.__DB={su_kien:%s,y_tuong:[],video_aff:%s}; window.__RT={}; let __n=100; window.__LOI=0;
const off=()=>localStorage.getItem('__off')=='1';
const DEF={video_aff:()=>({link_sp:null,trang_thai:'y_tuong',kenh:'TikTok',dang_luc:null,hoa_hong:null,ghi_chu:null,tao_luc:new Date().toISOString(),sua_luc:new Date().toISOString(),xoa_luc:null}),
 y_tuong:()=>({xoa_luc:null}), su_kien:()=>({xoa_luc:null,lap:'none',lap_den:null,lap_ngoai:[],ghi_chu:null})};
window.supabase={createClient:()=>{
 const q=(t)=>{const o={f:[],op:'select',pl:null,ord:null,
  select:()=>o,order:(c)=>{o.ord=c;return o},
  is:(c,v)=>{o.f.push(r=>r[c]==v);return o}, not:(c,_,v)=>{o.f.push(r=>r[c]!=v);return o},
  eq:(c,v)=>{o.f.push(r=>r[c]===v);return o}, lt:(c,v)=>{o.f.push(r=>r[c]!=null&&r[c]<v);return o},
  insert:(p)=>{o.op='insert';o.pl=p;return o}, update:(p)=>{o.op='update';o.pl=p;return o}, delete:()=>{o.op='delete';return o},
  then:(res)=>{ if(off()){window.__LOI++;return res({data:null,error:{message:'TypeError: Failed to fetch'}});}
   if(t=='video_aff'&&localStorage.getItem('__novid')=='1') return res({data:null,error:{message:'relation "public.video_aff" does not exist'}});
   if(t=='app_owner') return res({data:[{user_id:'u1'}],error:null});
   if(t=='loai_viec') return res({data:%s,error:null});
   const D=window.__DB[t]; if(!D) return res({data:[],error:null}); const m=D.filter(r=>o.f.every(f=>f(r)));
   if(o.op=='insert'){const rows=[].concat(o.pl).map(p=>({id:'n'+(++__n),...DEF[t](),...p}));rows.forEach(r=>D.push(r));return res({data:null,error:null});}
   if(o.op=='update'){m.forEach(r=>Object.assign(r,o.pl));return res({data:null,error:null});}
   if(o.op=='delete'){window.__DB[t]=D.filter(r=>!m.includes(r));return res({data:null,error:null});}
   const out=JSON.parse(JSON.stringify(m)); if(o.ord) out.sort((a,b)=>(a[o.ord]>b[o.ord])-(a[o.ord]<b[o.ord]));
   return res({data:out,error:null}); }};return o};
 const ch={on:(_,f,cb)=>{window.__RT[f.table]=cb;return ch},subscribe:()=>ch};
 return {from:q,channel:()=>ch,auth:{getSession:async()=>({data:{session:{user:{id:'u1',email:'thu@gia'}}}}),onAuthStateChange:()=>{},signOut:async()=>{},signInWithOAuth:()=>{}}}}};
""" % (json.dumps(SK), json.dumps(VD), json.dumps(CATS))

ok_all = True; tong = 0; dat = 0
def check(ten, cond):
    global ok_all, tong, dat
    tong += 1; dat += bool(cond); ok_all &= bool(cond); say(('  ĐẠT  ' if cond else '  HỎNG '), ten)
def tbl(pg): return pg.evaluate("window.__DB.video_aff")
def vv(pg, i): return [r for r in tbl(pg) if r['id'] == i][0]
def shot(pg, name): pg.screenshot(path=os.path.join(OUT, name))
def hang(pg, ten): return pg.locator("tr.dong:has-text('%s')" % ten)
def bao_hien(pg): return pg.evaluate("!document.getElementById('bao-mm').hidden")

def mo(browser, **kw):
    ctx = browser.new_context(**kw); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("dialog", lambda d: d.accept())
    pg.route("**/@supabase/supabase-js@2", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
    pg.goto("file:///" + ROOT.replace("\\", "/") + "/index.html")
    pg.evaluate("localStorage.clear(); localStorage.setItem('v-kieu','ds')"); pg.reload()
    pg.wait_for_selector("#app:not([hidden])"); pg.wait_for_timeout(400)
    return ctx, pg, errs

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")

    say("0) File SQL 3.1 (kiểm chữ)")
    sql = open(os.path.join(ROOT, 'sql', '3.1-video-aff.sql'), encoding='utf-8').read()
    check("Có bảng video_aff + 5 trạng thái + 4 kênh", 'create table if not exists public.video_aff' in sql and all(x in sql for x in ["'y_tuong'", "'da_quay'", "'da_dung'", "'len_lich'", "'da_dang'", "'TikTok'", "'Facebook'", "'Instagram'", "'Shopee Video'"]))
    check("Có xoá mềm (xoa_luc), sua_luc, tao_luc, dang_luc timestamptz, hoa_hong bigint", all(x in sql for x in ['xoa_luc timestamptz', 'sua_luc timestamptz', 'tao_luc timestamptz', 'dang_luc timestamptz', 'hoa_hong bigint']))
    check("RLS bật + policy la_chu_app()", 'enable row level security' in sql and 'public.la_chu_app()' in sql)
    check("GRANT authenticated + service_role, có realtime", 'to authenticated' in sql and 'to service_role' in sql and 'supabase_realtime' in sql)
    check("Không có ô lượt xem trong SQL", 'luot_xem' not in sql and 'view' not in sql.lower().replace('review', ''))

    ctx, pg, errs = mo(b, viewport=dict(width=1200, height=800))
    check("Menu trái có mục 🎬 Video", pg.locator(".nav a[data-p=video]").count() == 1 and '🎬' in pg.inner_text(".nav a[data-p=video]"))
    pg.click(".nav a[data-p=video]"); pg.wait_for_timeout(300)

    say("1) Danh sách + lọc")
    check("Hiện 4 video", pg.locator("tr.dong").count() == 4)
    check("Dòng ghi trạng thái tiếng Việt", hang(pg, 'Băng vệ sinh').inner_text().count('Đã đăng') >= 1 and hang(pg, 'Serum').inner_text().count('Ý tưởng') >= 1)
    check("Dòng có hoa hồng 185.000 đ cho video đã đăng", '185.000' in hang(pg, 'Băng vệ sinh').inner_text())
    check("Có lọc trạng thái (5 mức) và lọc kênh (4 kênh)", pg.locator("#vfTT option").count() == 6 and pg.locator("#vfKenh option").count() == 5)
    shot(pg, "01-danh-sach-may-tinh.png")
    pg.select_option("#vfKenh", "TikTok"); pg.wait_for_timeout(150)
    check("Lọc kênh TikTok: 2 video", pg.locator("tr.dong").count() == 2)
    pg.select_option("#vfTT", "da_dang"); pg.wait_for_timeout(150)
    check("Thêm lọc Đã đăng: 1 video (Băng vệ sinh)", pg.locator("tr.dong").count() == 1 and hang(pg, 'Băng vệ sinh').count() == 1)
    pg.select_option("#vfKenh", ""); pg.select_option("#vfTT", ""); pg.wait_for_timeout(150)
    check("Bỏ lọc: đủ 4 video", pg.locator("tr.dong").count() == 4)

    say("2) Thêm video")
    pg.click("#bVMoi"); pg.wait_for_timeout(200)
    check("Form có đủ ô, KHÔNG có ô lượt xem", all(pg.locator(s).count() == 1 for s in ['#vTen', '#vLink', '#vTT', '#vKenh', '#vNgay', '#vGio', '#vHH', '#vGhi']) and 'lượt xem' not in pg.inner_text('#dlg').lower())
    check("Trạng thái có đúng 5 mức, kênh có đúng 4", pg.locator("#vTT option").count() == 5 and pg.locator("#vKenh option").count() == 4)
    pg.click("#vLuu"); pg.wait_for_timeout(200)
    check("Thiếu tên sản phẩm thì không lưu", len(tbl(pg)) == 4 and pg.locator("#ov.on").count() == 1)
    pg.fill("#vTen", "Máy đánh trứng cầm tay"); pg.fill("#vLink", "https://shopee.vn/product/99"); pg.select_option("#vTT", "da_quay"); pg.select_option("#vKenh", "Shopee Video")
    pg.fill("#vNgay", "2026-12-20"); pg.fill("#vGio", "19:30"); pg.fill("#vHH", "-5"); pg.fill("#vGhi", "Cần quay thêm cảnh đánh bột")
    pg.click("#vLuu"); pg.wait_for_timeout(250)
    check("Hoa hồng âm thì không lưu", len(tbl(pg)) == 4)
    shot(pg, "02-form-them-may-tinh.png")
    pg.fill("#vHH", "")
    pg.click("#vLuu"); pg.wait_for_timeout(400)
    n = [r for r in tbl(pg) if r['ten_sp'] == 'Máy đánh trứng cầm tay']
    check("Lưu đủ trường: link, trạng thái, kênh, ghi chú", len(n) == 1 and n[0]['link_sp'] == 'https://shopee.vn/product/99' and n[0]['trang_thai'] == 'da_quay' and n[0]['kenh'] == 'Shopee Video' and n[0]['ghi_chu'] == 'Cần quay thêm cảnh đánh bột')
    exp = pg.evaluate("new Date('2026-12-20T19:30').toISOString()")
    check("Ngày giờ đăng lưu đúng (timestamptz) và hoa hồng để trống = null", n[0]['dang_luc'] == exp and n[0]['hoa_hong'] is None)
    check("Dòng mới hiện trong danh sách, hộp thoại đóng", pg.locator("tr.dong").count() == 5 and hang(pg, 'Máy đánh trứng').count() == 1 and pg.locator("#ov.on").count() == 0)
    pg.click("#bVMoi"); pg.fill("#vTen", "Nồi chiên không dầu"); pg.fill("#vHH", "1234.6"); pg.click("#vLuu"); pg.wait_for_timeout(300)
    n2 = [r for r in tbl(pg) if r['ten_sp'] == 'Nồi chiên không dầu'][0]
    check("Hoa hồng nhập số thập phân được làm tròn thành số nguyên 1235, không ngày đăng => null", n2['hoa_hong'] == 1235 and n2['dang_luc'] is None and n2['trang_thai'] == 'y_tuong' and n2['kenh'] == 'TikTok')

    say("3) Sửa video")
    hang(pg, 'Son kem lì').click(); pg.wait_for_timeout(200)
    check("Mở form sửa với dữ liệu cũ", pg.input_value("#vTen") == 'Son kem lì Black Rouge' and pg.input_value("#vTT") == 'da_dung' and pg.input_value("#vKenh") == 'Facebook')
    sua_cu = vv(pg, 'v2')['sua_luc']
    pg.fill("#vTen", "Son kem lì Black Rouge 2"); pg.select_option("#vTT", "len_lich"); pg.select_option("#vKenh", "Instagram"); pg.fill("#vNgay", "2026-12-25"); pg.fill("#vGio", "08:15")
    pg.click("#vLuu"); pg.wait_for_timeout(400)
    r = vv(pg, 'v2')
    check("Đã sửa tên/trạng thái/kênh/giờ đăng, sua_luc mới", r['ten_sp'] == 'Son kem lì Black Rouge 2' and r['trang_thai'] == 'len_lich' and r['kenh'] == 'Instagram' and r['dang_luc'] == pg.evaluate("new Date('2026-12-25T08:15').toISOString()") and r['sua_luc'] != sua_cu)
    hang(pg, 'Kem chống nắng').click(); pg.wait_for_timeout(200)
    check("Có link 'Mở link sản phẩm' khi link hợp lệ", pg.locator("#dlg a:has-text('Mở link')").count() == 1)
    pg.fill("#vNgay", ""); pg.click("#vLuu"); pg.wait_for_timeout(300)
    check("Xoá ngày đăng => dang_luc = null", vv(pg, 'v1')['dang_luc'] is None)

    say("4) Nhắc nhập hoa hồng khi sang 'Đã đăng'")
    hang(pg, 'Máy đánh trứng').click(); pg.wait_for_timeout(200)
    check("Chưa đăng: không có nhắc", pg.locator("#vNhac").is_hidden())
    pg.select_option("#vTT", "da_dang"); pg.wait_for_timeout(150)
    check("Chọn Đã đăng + hoa hồng trống => hiện nhắc và con trỏ vào ô hoa hồng", pg.locator("#vNhac").is_visible() and pg.evaluate("document.activeElement.id") == 'vHH')
    shot(pg, "03-nhac-hoa-hong.png")
    pg.click("#vLuu"); pg.wait_for_timeout(250)
    check("Bấm Lưu lần 1: chưa lưu, hộp thoại còn mở", vv(pg, [r for r in tbl(pg) if r['ten_sp'] == 'Máy đánh trứng cầm tay'][0]['id'])['trang_thai'] == 'da_quay' and pg.locator("#ov.on").count() == 1)
    pg.fill("#vHH", "250000"); pg.wait_for_timeout(100)
    check("Nhập hoa hồng thì nhắc biến mất", pg.locator("#vNhac").is_hidden())
    pg.click("#vLuu"); pg.wait_for_timeout(400)
    r = [r for r in tbl(pg) if r['ten_sp'] == 'Máy đánh trứng cầm tay'][0]
    check("Lưu 1 lần khi đã nhập: Đã đăng + hoa hồng 250000", r['trang_thai'] == 'da_dang' and r['hoa_hong'] == 250000 and pg.locator("#ov.on").count() == 0)
    hang(pg, 'Serum').click(); pg.wait_for_timeout(200)
    pg.select_option("#vTT", "da_dang"); pg.click("#vLuu"); pg.wait_for_timeout(200); pg.click("#vLuu"); pg.wait_for_timeout(400)
    r = vv(pg, 'v4')
    check("Bỏ trống vẫn được: bấm Lưu lần 2 thì lưu Đã đăng với hoa hồng null", r['trang_thai'] == 'da_dang' and r['hoa_hong'] is None and pg.locator("#ov.on").count() == 0)
    hang(pg, 'Băng vệ sinh').click(); pg.wait_for_timeout(200)
    check("Video đã có hoa hồng 185000 mở ra: không nhắc, Lưu 1 lần", pg.locator("#vNhac").is_hidden() and pg.input_value("#vHH") == '185000')
    pg.click("#vLuu"); pg.wait_for_timeout(300)
    check("Lưu xong không bị giữ lại", pg.locator("#ov.on").count() == 0)

    say("5) Xoá -> thùng rác dùng chung -> khôi phục / xoá hẳn")
    pg.click("#bVMoi") if False else None
    hang(pg, 'Nồi chiên').click(); pg.wait_for_timeout(200); pg.click("#vXoa"); pg.wait_for_timeout(400)
    r = [r for r in tbl(pg) if r['ten_sp'] == 'Nồi chiên không dầu'][0]
    check("Dòng biến mất khỏi danh sách, có xoa_luc (xoá mềm, chưa mất)", hang(pg, 'Nồi chiên').count() == 0 and r['xoa_luc'])
    pg.click("#btnCai"); pg.click("#btnRac"); pg.wait_for_timeout(300)
    check("Thùng rác có video 🎬 và cả sự kiện cũ", pg.locator(".dong-rac:has-text('Nồi chiên')").count() == 1 and '🎬' in pg.inner_text(".dong-rac:has-text('Nồi chiên')") and pg.locator(".dong-rac:has-text('Họp cũ')").count() == 1)
    shot(pg, "04-thung-rac.png")
    pg.click(".dong-rac:has-text('Nồi chiên') [data-kp]"); pg.wait_for_timeout(400)
    check("Khôi phục: rời thùng rác (sự kiện cũ vẫn còn)", pg.locator(".dong-rac:has-text('Nồi chiên')").count() == 0 and pg.locator(".dong-rac:has-text('Họp cũ')").count() == 1)
    pg.click(".nav a[data-p=video]"); pg.wait_for_timeout(300)
    check("Video trở lại danh sách với đủ dữ liệu (hoa hồng 1235)", hang(pg, 'Nồi chiên').count() == 1 and vv(pg, r['id'])['xoa_luc'] is None and vv(pg, r['id'])['hoa_hong'] == 1235)
    hang(pg, 'Nồi chiên').click(); pg.wait_for_timeout(200); pg.click("#vXoa"); pg.wait_for_timeout(300)
    pg.click(".nav a[data-p=rac]"); pg.wait_for_timeout(300)
    pg.click(".dong-rac:has-text('Nồi chiên') [data-xh]"); pg.wait_for_timeout(300)
    check("Xoá hẳn: mất khỏi bảng dữ liệu", not [x for x in tbl(pg) if x['ten_sp'] == 'Nồi chiên không dầu'])
    pg.evaluate("window.__DB.video_aff.push({id:'cu',ten_sp:'Video đã xoá 31 ngày',link_sp:null,trang_thai:'y_tuong',kenh:'TikTok',dang_luc:null,hoa_hong:null,ghi_chu:null,tao_luc:new Date().toISOString(),sua_luc:new Date().toISOString(),xoa_luc:new Date(Date.now()-31*86400000).toISOString()})")
    pg.evaluate("donRac()"); pg.wait_for_timeout(300)
    check("Tự dọn khi mở app (donRac): video xoá > 30 ngày bị xoá hẳn", not [x for x in tbl(pg) if x['id'] == 'cu'] and len(tbl(pg)) >= 5)

    say("6) Đồng bộ tức thì (giả lập tin báo từ thiết bị khác)")
    pg.click(".nav a[data-p=video]"); pg.wait_for_timeout(300)
    check("Đã đăng ký nhận thay đổi bảng video_aff", pg.evaluate("typeof window.__RT.video_aff") == 'function')
    pg.evaluate("window.__DB.video_aff.push({id:'tb',ten_sp:'Thêm từ iPhone',link_sp:null,trang_thai:'da_quay',kenh:'Facebook',dang_luc:null,hoa_hong:null,ghi_chu:null,tao_luc:new Date().toISOString(),sua_luc:new Date().toISOString(),xoa_luc:null})")
    pg.evaluate("window.__RT.video_aff({})"); pg.wait_for_timeout(500)
    check("Video từ thiết bị khác hiện ra không cần tải lại", hang(pg, 'Thêm từ iPhone').count() == 1)
    pg.evaluate("window.__DB.video_aff.find(r=>r.id=='tb').xoa_luc=new Date().toISOString(); window.__RT.video_aff({})"); pg.wait_for_timeout(500)
    check("Xoá ở thiết bị khác: biến mất ngay", hang(pg, 'Thêm từ iPhone').count() == 0)
    shot(pg, "05-danh-sach-sau-sua.png")
    errs = [x for x in errs if 'ServiceWorker' not in x]; check('Không có lỗi JS: %s' % errs, not errs)

    say("7) Mất mạng: xem được bản đã lưu, chỉ đọc")
    check("Đã lưu bản video vào máy (mm-video)", pg.evaluate("!!localStorage.getItem('mm-video')"))
    pg.evaluate("taiVideo()"); pg.wait_for_timeout(300)  # ghi bản mới nhất vào máy
    pg.evaluate("localStorage.setItem('__off','1')"); pg.reload()
    pg.wait_for_selector("#app:not([hidden])", timeout=8000); pg.wait_for_timeout(600)
    check("Thanh 'mất mạng' hiện", bao_hien(pg) and 'mất mạng' in pg.inner_text('#bao-mm'))
    pg.click(".nav a[data-p=video]"); pg.wait_for_timeout(300)
    check("Vẫn thấy danh sách video đã lưu (5 dòng)", pg.locator("tr.dong").count() == 5 and hang(pg, 'Máy đánh trứng').count() == 1)
    shot(pg, "06-mat-mang-danh-sach.png")
    pg.click("#bVMoi"); pg.fill("#vTen", "Video thêm lúc mất mạng"); pg.click("#vLuu"); pg.wait_for_timeout(500)
    tt = pg.inner_text('#toast')
    check("Thêm lúc mất mạng: toast thân thiện '%s'" % tt, 'mất mạng' in tt and 'chưa lưu' in tt)
    check("Không có video mới trong bảng, hộp thoại giữ nguyên chữ đã gõ, nút Lưu bấm lại được", not [x for x in tbl(pg) if 'lúc mất mạng' in x['ten_sp']] and pg.input_value('#vTen') == 'Video thêm lúc mất mạng' and not pg.evaluate("document.getElementById('vLuu').disabled"))
    shot(pg, "07-mat-mang-luu-loi.png")
    pg.click("#vHuy")
    hang(pg, 'Băng vệ sinh').click(); pg.wait_for_timeout(200); pg.fill("#vHH", "999"); pg.click("#vLuu"); pg.wait_for_timeout(400)
    check("Sửa lúc mất mạng: dữ liệu thật không đổi (hoa hồng vẫn 185000)", vv(pg, 'v3')['hoa_hong'] == 185000 and 'mất mạng' in pg.inner_text('#toast'))
    pg.click("#vHuy")
    pg.evaluate("localStorage.removeItem('__off')"); pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(700)
    check("Có mạng lại: thanh ẩn", not bao_hien(pg))
    pg.click("#bVMoi"); pg.fill("#vTen", "Video lúc có mạng lại"); pg.click("#vLuu"); pg.wait_for_timeout(500)
    check("Có mạng lại: thêm được", hang(pg, 'có mạng lại').count() == 1)

    say("8) Chưa chạy SQL (bảng chưa có): báo rõ, không làm hỏng các mục khác")
    pg.evaluate("localStorage.clear(); localStorage.setItem('__novid','1')"); pg.reload()
    pg.wait_for_selector("#app:not([hidden])"); pg.wait_for_timeout(500)
    check("Mục Lịch vẫn mở bình thường, không toast lỗi video", pg.locator("#p-lich.on").count() == 1 and not pg.is_visible('#toast'))
    pg.click(".nav a[data-p=video]"); pg.wait_for_timeout(300)
    check("Trang Video báo 'đã chạy file SQL 3.1 chưa?'", pg.locator("#vView .bt-warn:has-text('SQL 3.1')").count() == 1)
    shot(pg, "08-chua-chay-sql.png")
    ctx.close()

    say("9) Điện thoại 390x800 (cảm ứng)")
    def kiem_dt(pg, ten, W):
        r = pg.evaluate("""(W)=>{const du=document.getElementById('duoi').getBoundingClientRect(); const a=[...document.querySelectorAll('#duoi a')].map(x=>{const q=x.getBoundingClientRect(),s=document.createRange();s.selectNodeContents(x);const t=s.getBoundingClientRect();return {l:q.left,r:q.right,w:q.width,tw:t.width,sw:x.scrollWidth,cw:x.clientWidth}});
          return {sw:document.documentElement.scrollWidth,H:innerHeight,top:du.top,bottom:du.bottom,a}}""", W)
        check("%s: không cuộn ngang (scrollWidth %d <= %d)" % (ten, r['sw'], W), r['sw'] <= W)
        check("%s: thanh dưới 5 mục, nằm trọn trong màn (bottom %d <= %d), mục nào cũng trong chiều ngang, chữ không bị cắt" % (ten, r['bottom'], r['H']), len(r['a']) == 5 and r['bottom'] <= r['H'] + 1 and all(x['l'] >= -0.5 and x['r'] <= W + 0.5 and x['sw'] <= x['cw'] + 1 for x in r['a']))
        return r
    for W in (390, 320):
        ctx, pg, errs = mo(b, viewport=dict(width=W, height=800), has_touch=True, is_mobile=True, device_scale_factor=2)
        check("[%d] Thanh menu dưới có 5 mục, có 🎬 Video" % W, pg.locator("#duoi a").count() == 5 and pg.locator("#duoi a[data-p=video]").count() == 1)
        pg.tap("#duoi a[data-p=video]"); pg.wait_for_timeout(400)
        check("[%d] Mở được trang Video, mục sáng lên" % W, pg.locator("#p-video.on").count() == 1 and pg.locator("#duoi a[data-p=video].on").count() == 1)
        check("[%d] Dòng hiện tên + kênh + hoa hồng gọn (cột phụ ẩn)" % W, pg.locator("tr.dong").count() == 4 and pg.locator("tr.dong:has-text('Băng vệ sinh') .tag-v").count() == 1)
        kiem_dt(pg, "[%d] Danh sách" % W, W)
        shot(pg, "09-dien-thoai-%d-danh-sach.png" % W)
        pg.tap("#fab"); pg.wait_for_timeout(300)
        d = pg.evaluate("(()=>{const r=document.getElementById('dlg').getBoundingClientRect();return {t:r.top,b:r.bottom,l:r.left,r:r.right,H:innerHeight,W:innerWidth,sw:document.documentElement.scrollWidth}})()")
        check("[%d] Nút + mở form Video mới, hộp thoại trong màn" % W, pg.locator("#vTen").count() == 1 and d['t'] >= 0 and d['b'] <= d['H'] + 1 and d['l'] >= 0 and d['r'] <= d['W'] + 1)
        ins = pg.evaluate("[...document.querySelectorAll('#dlg input,#dlg select,#dlg textarea')].filter(e=>e.offsetParent).map(e=>[e.id,parseFloat(getComputedStyle(e).fontSize),e.getBoundingClientRect().height])")
        check("[%d] Mọi ô nhập >= 16px (iPhone không tự phóng to) và cao >= 38px" % W, all(f >= 16 and h >= 38 for _, f, h in ins))
        pg.select_option("#vTT", "da_dang"); pg.wait_for_timeout(200)
        check("[%d] Nhắc hoa hồng hiện, không tràn ngang" % W, pg.locator("#vNhac").is_visible() and pg.evaluate("document.documentElement.scrollWidth") <= W)
        shot(pg, "10-dien-thoai-%d-form-nhac.png" % W)
        pg.tap("#vHuy"); pg.wait_for_timeout(200)
        pg.tap("tr.dong:has-text('Kem chống nắng')"); pg.wait_for_timeout(300)
        check("[%d] Chạm dòng mở form sửa" % W, pg.input_value("#vTen") == 'Kem chống nắng Anessa')
        pg.tap("#vHuy")
        pg.evaluate("window.__DB.video_aff[0].ten_sp='Tên sản phẩm rất rất dài dài dài dài dài dài dài dài dài dài dài dài dài dài dài dài dài dài dài dài'; window.__RT.video_aff({})"); pg.wait_for_timeout(400)
        kiem_dt(pg, "[%d] Tên dài" % W, W)
        pg.tap("#duoi a[data-p=cai]"); pg.wait_for_timeout(300); kiem_dt(pg, "[%d] Cài đặt" % W, W)
        errs = [x for x in errs if 'ServiceWorker' not in x]; check('[%d] Không có lỗi JS: %s' % (W, errs), not errs)
        ctx.close()
    b.close()
say("KẾT QUẢ: %d/%d ĐẠT" % (dat, tong))
say("TẤT CẢ ĐẠT" if ok_all else "CÓ LỖI")
sys.exit(0 if ok_all else 1)
