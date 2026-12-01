"""Thử 3.2 (bảng tiến độ kéo thả 5 cột, lọc, video hiện trong Lịch, kéo đổi giờ ở Lịch, ô Nhắc, điện thoại) bằng Supabase GIẢ nhớ trong bộ nhớ.
Không gọi mạng thật, không đụng dữ liệu thật. Cờ localStorage '__nonhac'='1' làm bảng video_aff báo lỗi khi ghi cột nhac_phut (như chưa chạy SQL 3.2).
Chạy: py -3.12 tools/thu_video_bang_gia.py [thu_muc_ra]   (mặc định docs/bang-chung/3.2; KHÔNG dùng -I)"""
import os, sys, json, datetime as dt
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'docs', 'bang-chung', '3.2')
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, 'thu-video-bang.txt'), 'w', encoding='utf-8')
def say(*a):
    t = ' '.join(str(x) for x in a); print(t); LOG.write(t + '\n'); LOG.flush()

now = dt.datetime.now().astimezone()
mon = (now - dt.timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
def at(d, h, m=0): return (mon + dt.timedelta(days=d)).replace(hour=h, minute=m).isoformat()
def v(i, ten, tt, kenh, dang=None, hh=None, nhac=None, link=None, ghi=None):
    return dict(id=i, ten_sp=ten, link_sp=link, trang_thai=tt, kenh=kenh, dang_luc=dang, hoa_hong=hh, nhac_phut=nhac, ghi_chu=ghi, tao_luc=now.isoformat(), sua_luc=now.isoformat(), xoa_luc=None)
VD = [v('v1', 'Kem chống nắng Anessa', 'len_lich', 'TikTok', dang=at(2, 10), nhac=15, link='https://shopee.vn/product/1', ghi='Hook: thoa lên tay'),
      v('v2', 'Son kem lì Black Rouge', 'da_dung', 'Facebook'),
      v('v3', 'Băng vệ sinh quần', 'da_dang', 'TikTok', dang=at(0, 20), hh=185000),
      v('v4', 'Serum Vitamin C', 'y_tuong', 'Instagram'),
      v('v5', 'Máy sấy tóc', 'da_quay', 'Shopee Video'),
      v('v6', 'Nồi chiên không dầu', 'da_quay', 'TikTok')]
SK = [dict(id='e1', tieu_de='Họp khách', ghi_chu=None, bat_dau=at(3, 14), ket_thuc=at(3, 15), ca_ngay=False, loai='cv', xoa_luc=None, lap='none', lap_den=None, lap_ngoai=[], nhac_phut=None)]
CATS = [dict(id='cv', ten='Công việc', mau='#1a73e8', thu_tu=1), dict(id='vd', ten='Quay/làm video', mau='#d50000', thu_tu=2)]
FAKE = """
window.__DB={su_kien:%s,y_tuong:[],video_aff:%s}; window.__RT={}; let __n=100;
const DEF={video_aff:()=>({link_sp:null,trang_thai:'y_tuong',kenh:'TikTok',dang_luc:null,hoa_hong:null,nhac_phut:null,ghi_chu:null,tao_luc:new Date().toISOString(),sua_luc:new Date().toISOString(),xoa_luc:null}),
 y_tuong:()=>({xoa_luc:null}), su_kien:()=>({xoa_luc:null,lap:'none',lap_den:null,lap_ngoai:[],ghi_chu:null})};
window.supabase={createClient:()=>{
 const q=(t)=>{const o={f:[],op:'select',pl:null,ord:null,
  select:()=>o,order:(c)=>{o.ord=c;return o},
  is:(c,v)=>{o.f.push(r=>r[c]==v);return o}, not:(c,_,v)=>{o.f.push(r=>r[c]!=v);return o},
  eq:(c,v)=>{o.f.push(r=>r[c]===v);return o}, lt:(c,v)=>{o.f.push(r=>r[c]!=null&&r[c]<v);return o},
  insert:(p)=>{o.op='insert';o.pl=p;return o}, update:(p)=>{o.op='update';o.pl=p;return o}, delete:()=>{o.op='delete';return o},
  then:(res)=>{
   if(t=='app_owner') return res({data:[{user_id:'u1'}],error:null});
   if(t=='loai_viec') return res({data:%s,error:null});
   if(t=='video_aff'&&localStorage.getItem('__nonhac')=='1'&&o.pl&&'nhac_phut' in [].concat(o.pl)[0]) return res({data:null,error:{message:'Could not find the nhac_phut column of video_aff in the schema cache'}});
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
def check(ten, cond, ct=''):
    global ok_all, tong, dat
    tong += 1; dat += bool(cond); ok_all &= bool(cond); say(('  ĐẠT  ' if cond else '  HỎNG '), ten + ('' if cond or not ct else '   -> ' + str(ct)))
def tbl(pg): return pg.evaluate("window.__DB.video_aff")
def vv(pg, i): return [r for r in tbl(pg) if r['id'] == i][0]
def sk(pg): return pg.evaluate("window.__DB.su_kien")
def shot(pg, name): pg.screenshot(path=os.path.join(OUT, name))
def lane(pg, s): return pg.locator("#vView .lane[data-s=%s]" % s)
def card(pg, ten): return pg.locator("#vView .card:has-text('%s')" % ten)
def iso(pg, s): return pg.evaluate("new Date('%s').toISOString()" % s)

def mo(browser, trang='video', **kw):
    ctx = browser.new_context(**kw); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("dialog", lambda d: d.accept())
    pg.route("**/@supabase/supabase-js@2", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
    pg.goto("file:///" + ROOT.replace("\\", "/") + "/index.html")
    pg.evaluate("localStorage.clear()"); pg.reload()
    pg.wait_for_selector("#app:not([hidden])"); pg.wait_for_timeout(400)
    return ctx, pg, errs

def keo_chuot(pg, sel, den_sel=None, den_xy=None):
    bb = pg.locator(sel).first.bounding_box()
    if den_sel: lb = pg.locator(den_sel).first.bounding_box(); tx, ty = lb['x'] + lb['width'] / 2, lb['y'] + 70
    else: tx, ty = den_xy
    pg.mouse.move(bb['x'] + 20, bb['y'] + 10); pg.mouse.down()
    pg.mouse.move(bb['x'] + 40, bb['y'] + 30, steps=4)
    pg.mouse.move(tx, ty, steps=8)
    pg.mouse.up(); pg.wait_for_timeout(450)

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")

    say("0) File SQL 3.2 (kiểm chữ)")
    sql = open(os.path.join(ROOT, 'sql', '3.2-video-nhac.sql'), encoding='utf-8').read()
    check("Thêm cột nhac_phut int vào video_aff, an toàn chạy lại (if not exists, drop constraint if exists)", 'add column if not exists nhac_phut int' in sql and 'drop constraint if exists' in sql)
    check("Có ràng buộc 0..10080 như sự kiện", 'nhac_phut >= 0' in sql and 'nhac_phut <= 10080' in sql)
    check("Chỉ phần dán chạy được: không có dòng lệnh ngoài SQL/chú thích", all(l.strip() == '' or l.strip().startswith('--') or l.strip().split()[0].lower() in ('alter', 'create', 'drop') for l in sql.splitlines() if l.strip() and not l.startswith(' ')))

    ctx, pg, errs = mo(b, viewport=dict(width=1280, height=850))
    pg.click(".nav a[data-p=video]"); pg.wait_for_timeout(300)

    say("1) Bảng 5 cột")
    check("Mở thẳng bảng: 5 cột đúng thứ tự trạng thái", pg.locator("#vView .lane").count() == 5 and pg.evaluate("[...document.querySelectorAll('#vView .lane')].map(l=>l.dataset.s).join()") == 'y_tuong,da_quay,da_dung,len_lich,da_dang')
    check("Tên cột tiếng Việt + số thẻ: Đã quay có 2", 'Đã quay' in lane(pg, 'da_quay').inner_text() and lane(pg, 'da_quay').locator('.card').count() == 2)
    check("Thẻ nằm đúng cột (Kem chống nắng ở Lên lịch, Băng vệ sinh ở Đã đăng)", lane(pg, 'len_lich').locator(".card:has-text('Kem chống nắng')").count() == 1 and lane(pg, 'da_dang').locator(".card:has-text('Băng vệ sinh')").count() == 1)
    check("Thẻ hiện kênh + giờ đăng + 🔔 (có nhắc) + hoa hồng", all(x in card(pg, 'Kem chống nắng').inner_text() for x in ['TikTok', '📅', '🔔']) and '185.000' in card(pg, 'Băng vệ sinh').inner_text())
    check("Có nút chuyển Bảng / Danh sách, đang ở Bảng", pg.locator("#vBang.on").count() == 1 and pg.locator("#vDs").count() == 1)
    shot(pg, "01-bang-5-cot-may-tinh.png")

    say("2) Kéo thả đổi trạng thái (chuột)")
    sua = vv(pg, 'v2')['sua_luc']
    keo_chuot(pg, "#vView .card:has-text('Son kem')", "#vView .lane[data-s=len_lich]")
    r = vv(pg, 'v2')
    check("Kéo Son kem Đã dựng -> Lên lịch: trạng thái lưu, sua_luc mới", r['trang_thai'] == 'len_lich' and r['sua_luc'] != sua)
    check("Thẻ chuyển sang cột Lên lịch, các cột khác không thay đổi dữ liệu", lane(pg, 'len_lich').locator(".card:has-text('Son kem')").count() == 1 and lane(pg, 'da_dung').locator('.card').count() == 0 and vv(pg, 'v4')['trang_thai'] == 'y_tuong')
    check("Có toast báo chuyển", 'Lên lịch' in pg.inner_text('#toast'))
    keo_chuot(pg, "#vView .card:has-text('Son kem')", "#vView .lane[data-s=len_lich]")
    check("Thả lại cùng cột: không đổi", vv(pg, 'v2')['trang_thai'] == 'len_lich')
    keo_chuot(pg, "#vView .card:has-text('Son kem')", den_xy=(640, 8))
    check("Thả ra ngoài các cột: không đổi, không treo (thẻ không còn nổi)", vv(pg, 'v2')['trang_thai'] == 'len_lich' and pg.locator(".card.keo").count() == 0)
    pg.wait_for_timeout(600); card(pg, 'Serum').click(); pg.wait_for_timeout(250)
    check("Bấm (không kéo) vào thẻ mở form sửa video", pg.input_value('#vTen') == 'Serum Vitamin C' and pg.locator("#ov.on").count() == 1)
    pg.click("#vHuy"); pg.wait_for_timeout(150)
    check("Kéo xong KHÔNG tự mở form (chỉ khi bấm)", pg.locator("#ov.on").count() == 0)

    say("3) Kéo sang 'Đã đăng': hoa hồng trống thì nhắc nhập")
    keo_chuot(pg, "#vView .card:has-text('Máy sấy')", "#vView .lane[data-s=da_dang]")
    check("Trạng thái đã lưu Đã đăng ngay khi thả", vv(pg, 'v5')['trang_thai'] == 'da_dang' and vv(pg, 'v5')['hoa_hong'] is None)
    check("Hộp thoại video mở với lời nhắc nhập hoa hồng, con trỏ ở ô hoa hồng", pg.locator("#ov.on").count() == 1 and pg.input_value('#vTen') == 'Máy sấy tóc' and pg.locator('#vNhac').is_visible() and pg.evaluate("document.activeElement.id") == 'vHH')
    shot(pg, "02-keo-da-dang-nhac-hoa-hong.png")
    pg.fill('#vHH', '320000'); pg.click('#vLuu'); pg.wait_for_timeout(400)
    check("Nhập hoa hồng 320000 rồi Lưu 1 lần: lưu hoa hồng, thẻ ở Đã đăng hiện +320.000", vv(pg, 'v5')['hoa_hong'] == 320000 and 'đ' in lane(pg, 'da_dang').locator(".card:has-text('Máy sấy')").inner_text() and pg.locator("#ov.on").count() == 0)
    keo_chuot(pg, "#vView .card:has-text('Nồi chiên')", "#vView .lane[data-s=da_dang]")
    pg.click('#vHuy'); pg.wait_for_timeout(200)
    check("Bỏ qua (Huỷ) vẫn được: video vẫn Đã đăng, hoa hồng trống", vv(pg, 'v6')['trang_thai'] == 'da_dang' and vv(pg, 'v6')['hoa_hong'] is None)
    keo_chuot(pg, "#vView .card:has-text('Băng vệ sinh')", "#vView .lane[data-s=da_quay]")
    check("Kéo lùi Đã đăng -> Đã quay được, giữ hoa hồng 185000, không hiện nhắc", vv(pg, 'v3')['trang_thai'] == 'da_quay' and vv(pg, 'v3')['hoa_hong'] == 185000 and pg.locator("#ov.on").count() == 0)
    keo_chuot(pg, "#vView .card:has-text('Băng vệ sinh')", "#vView .lane[data-s=da_dang]")
    check("Kéo lại sang Đã đăng khi ĐÃ có hoa hồng: không nhắc", vv(pg, 'v3')['trang_thai'] == 'da_dang' and pg.locator("#ov.on").count() == 0)

    say("4) Lọc kênh + trạng thái, chuyển Danh sách")
    pg.select_option("#vfKenh", "TikTok"); pg.wait_for_timeout(200)
    check("Lọc kênh TikTok: chỉ thẻ TikTok (Kem chống nắng, Băng vệ sinh, Nồi chiên), vẫn 5 cột", pg.locator("#vView .card").count() == 3 and pg.locator("#vView .lane").count() == 5)
    shot(pg, "03-loc-kenh-tiktok.png")
    pg.select_option("#vfTT", "da_dang"); pg.wait_for_timeout(200)
    check("Thêm lọc Đã đăng: chỉ còn cột Đã đăng với 2 thẻ TikTok", pg.locator("#vView .lane").count() == 1 and pg.locator("#vView .card").count() == 2)
    pg.click("#vDs"); pg.wait_for_timeout(200)
    check("Chuyển Danh sách: bảng thành 2 dòng, lọc giữ nguyên", pg.locator("#vView tr.dong").count() == 2 and pg.locator("#vView .board5").count() == 0)
    pg.reload(); pg.wait_for_selector("#app:not([hidden])"); pg.click(".nav a[data-p=video]"); pg.wait_for_timeout(300)
    check("Nhớ kiểu hiển thị (Danh sách) sau khi tải lại", pg.locator("#vView tr.dong").count() == 6)
    pg.click("#vBang"); pg.wait_for_timeout(200)
    check("Về Bảng, bỏ lọc: đủ 6 thẻ", pg.locator("#vView .card").count() == 6 and pg.locator("#vView .lane").count() == 5)

    say("5) Form video có ô Nhắc")
    pg.click("#bVMoi"); pg.wait_for_timeout(200)
    check("Form mới có ô 'Nhắc qua Telegram' 5 lựa chọn, mặc định Không nhắc", pg.locator("#vNhacChon option").count() == 5 and pg.input_value('#vNhacChon') == '' and pg.locator('#vgNhac').is_hidden())
    pg.fill('#vTen', 'Gối ôm bà bầu'); pg.fill('#vNgay', '2026-12-30'); pg.fill('#vGio', '21:00'); pg.select_option('#vNhacChon', '15')
    pg.click('#vLuu'); pg.wait_for_timeout(400)
    n = [r for r in tbl(pg) if r['ten_sp'] == 'Gối ôm bà bầu'][0]
    check("Lưu nhắc 15 phút cùng ngày giờ đăng", n['nhac_phut'] == 15 and n['dang_luc'] == iso(pg, '2026-12-30T21:00'))
    card(pg, 'Gối ôm').click(); pg.wait_for_timeout(200)
    check("Mở lại: ô Nhắc hiện 'Trước 15 phút'", pg.input_value('#vNhacChon') == '15')
    pg.select_option('#vNhacChon', 'tc'); pg.wait_for_timeout(100)
    check("Chọn Tuỳ chỉnh: hiện ô số phút", pg.locator('#vgNhac').is_visible())
    pg.fill('#vNhacPhut', '45'); pg.click('#vLuu'); pg.wait_for_timeout(300)
    check("Tuỳ chỉnh 45 phút được lưu", vv(pg, n['id'])['nhac_phut'] == 45)
    card(pg, 'Gối ôm').click(); pg.wait_for_timeout(200)
    check("Mở lại: hiện Tuỳ chỉnh 45", pg.input_value('#vNhacChon') == 'tc' and pg.input_value('#vNhacPhut') == '45')
    pg.fill('#vNgay', ''); pg.click('#vLuu'); pg.wait_for_timeout(300)
    check("Xoá ngày đăng thì nhắc tự về rỗng (không nhắc khi không có giờ)", vv(pg, n['id'])['dang_luc'] is None and vv(pg, n['id'])['nhac_phut'] is None)
    shot(pg, "04-form-nhac.png")
    pg.evaluate("localStorage.setItem('__nonhac','1')")
    pg.click("#bVMoi"); pg.fill('#vTen', 'Video khi chưa chạy SQL 3.2'); pg.fill('#vNgay', '2026-12-30'); pg.select_option('#vNhacChon', '0'); pg.click('#vLuu'); pg.wait_for_timeout(500)
    n2 = [r for r in tbl(pg) if r['ten_sp'] == 'Video khi chưa chạy SQL 3.2']
    check("Chưa chạy SQL 3.2: video VẪN lưu được (bỏ phần nhắc) + toast nhắc chạy SQL", len(n2) == 1 and n2[0]['nhac_phut'] is None and 'SQL 3.2' in pg.inner_text('#toast') and pg.locator("#ov.on").count() == 0)
    pg.evaluate("localStorage.removeItem('__nonhac')")

    say("6) Video có giờ đăng hiện trong Lịch (không tạo bản sao trong su_kien)")
    n_sk = len(sk(pg))
    pg.click(".nav a[data-p=lich]"); pg.select_option("#chonKieu", "week"); pg.wait_for_timeout(400)
    pg.evaluate("document.getElementById('lich').scrollTop=0"); pg.wait_for_timeout(100)
    ev = pg.locator(".ev.vid:has-text('Kem chống nắng')")
    check("Tuần này: Kem chống nắng (có giờ đăng) hiện trong lịch với 🎬", ev.count() == 1 and '🎬' in ev.inner_text())
    check("Video không có giờ đăng KHÔNG hiện (Serum, Máy sấy)", pg.locator(".ev:has-text('Serum')").count() == 0 and pg.locator(".ev:has-text('Máy sấy')").count() == 0)
    check("Video đã đăng có giờ vẫn hiện (Băng vệ sinh thứ 2)", pg.locator(".ev.vid:has-text('Băng vệ sinh')").count() == 1)
    check("Cùng tồn tại với sự kiện thường (Họp khách)", pg.locator(".ev:has-text('Họp khách')").count() == 1 and pg.locator(".ev.vid").count() == 2)
    col = pg.evaluate("(()=>{const e=[...document.querySelectorAll('.ev.vid')].find(x=>x.textContent.includes('Kem chống'));return {bg:getComputedStyle(e).backgroundColor,top:parseFloat(e.style.top),h:parseFloat(e.style.height),ng:e.closest('.cot').dataset.ngay}})()")
    check("Màu loại 'Quay/làm video' (đỏ #d50000)", col['bg'] == 'rgb(213, 0, 0)', col['bg'])
    check("Đúng giờ 10:00 (top = 10 x 48px), đúng ngày, dài 30 phút", col['top'] == 480 and col['h'] == 24 and '10:00' in ev.inner_text(), str(col))
    shot(pg, "05-lich-tuan-co-video.png")
    check("Không tạo bản sao trong bảng su_kien", len(sk(pg)) == n_sk == 1)
    ev.click(); pg.wait_for_timeout(250)
    check("Bấm vào video trong lịch mở FORM VIDEO (không phải form sự kiện)", pg.input_value('#vTen') == 'Kem chống nắng Anessa' and pg.locator('#fTen').count() == 0)
    pg.click('#vHuy'); pg.wait_for_timeout(150)
    pg.locator(".ev:has-text('Họp khách')").click(); pg.wait_for_timeout(200)
    check("Sự kiện thường vẫn mở form sự kiện như cũ", pg.locator('#fTen').count() == 1 and pg.locator('#vTen').count() == 0)
    pg.click('#bHuy'); pg.wait_for_timeout(150)

    say("7) Kéo video trong Lịch = đổi giờ đăng (lưới 15 phút)")
    bb = pg.locator(".ev.vid:has-text('Kem chống nắng')").bounding_box()
    cot_w = pg.locator('.cot').first.bounding_box()['width']
    tr = pg.evaluate("vv=window.__DB.video_aff.find(r=>r.id=='v1').dang_luc")
    pg.mouse.move(bb['x'] + 10, bb['y'] + 8); pg.mouse.down(); pg.mouse.move(bb['x'] + 40, bb['y'] + 30, steps=4)
    pg.mouse.move(bb['x'] + 10 + cot_w, bb['y'] + 8 + 60, steps=8); pg.mouse.up(); pg.wait_for_timeout(500)
    moi = vv(pg, 'v1')['dang_luc']
    d0 = dt.datetime.fromisoformat(tr.replace('Z', '+00:00')); d1 = dt.datetime.fromisoformat(moi.replace('Z', '+00:00'))
    check("Kéo xuống 60px (=1h15) + sang ngày kế: giờ đăng +1 ngày 1h15 (lưới 15 phút)", d1 - d0 == dt.timedelta(days=1, hours=1, minutes=15), '%s -> %s' % (tr, moi))
    check("Chỉ giờ đăng đổi; trạng thái, nhắc, kênh giữ nguyên; sua_luc mới", vv(pg, 'v1')['trang_thai'] == 'len_lich' and vv(pg, 'v1')['nhac_phut'] == 15 and vv(pg, 'v1')['kenh'] == 'TikTok')
    check("Vẫn không có bản sao trong su_kien (1 sự kiện thường)", len(sk(pg)) == 1)
    check("Lịch vẽ lại ở giờ mới (11:15)", '11:15' in pg.locator(".ev.vid:has-text('Kem chống nắng')").inner_text())
    check("Toast báo giờ đăng mới", 'Giờ đăng' in pg.inner_text('#toast'))
    shot(pg, "06-lich-sau-keo-doi-gio.png")
    pg.click(".nav a[data-p=video]"); pg.wait_for_timeout(300)
    check("Trang Video: thẻ hiện giờ đăng mới", '11:15' in card(pg, 'Kem chống nắng').inner_text())
    card(pg, 'Kem chống nắng').click(); pg.wait_for_timeout(200)
    check("Form video cũng hiện giờ mới 11:15", pg.input_value('#vGio') == '11:15')
    pg.fill('#vGio', '18:30'); pg.click('#vLuu'); pg.wait_for_timeout(400)
    pg.click(".nav a[data-p=lich]"); pg.wait_for_timeout(400)
    check("Đổi giờ trong form video -> lịch cập nhật 18:30", '18:30' in pg.locator(".ev.vid:has-text('Kem chống nắng')").inner_text())

    say("8) Tháng, ngày, đồng bộ, xoá")
    pg.select_option("#chonKieu", "month"); pg.wait_for_timeout(300)
    check("Lịch tháng có video (🎬 Kem chống nắng) trong ô ngày", pg.locator(".ev-ngay:has-text('Kem chống nắng')").count() == 1)
    pg.locator(".ev-ngay:has-text('Kem chống nắng')").click(); pg.wait_for_timeout(250)
    check("Bấm video ở lịch tháng mở form video", pg.input_value('#vTen') == 'Kem chống nắng Anessa'); pg.click('#vHuy')
    shot(pg, "07-lich-thang-co-video.png")
    pg.select_option("#chonKieu", "week"); pg.wait_for_timeout(300)
    pg.evaluate("window.__DB.video_aff.push({id:'tb',ten_sp:'Thêm từ iPhone',link_sp:null,trang_thai:'len_lich',kenh:'Facebook',dang_luc:'%s',hoa_hong:null,nhac_phut:null,ghi_chu:null,tao_luc:new Date().toISOString(),sua_luc:new Date().toISOString(),xoa_luc:null})" % iso(pg, (mon + dt.timedelta(days=4)).strftime('%Y-%m-%dT09:00')))
    pg.evaluate("window.__RT.video_aff({})"); pg.wait_for_timeout(500)
    check("Đồng bộ tức thì: video thêm ở máy khác hiện ngay trong lịch (đang ở trang Lịch)", pg.locator(".ev.vid:has-text('Thêm từ iPhone')").count() == 1)
    pg.evaluate("window.__DB.video_aff.find(r=>r.id=='tb').xoa_luc=new Date().toISOString(); window.__RT.video_aff({})"); pg.wait_for_timeout(500)
    check("Xoá/vào thùng rác ở máy khác: biến mất khỏi lịch", pg.locator(".ev.vid:has-text('Thêm từ iPhone')").count() == 0)
    pg.locator(".ev.vid:has-text('Kem chống nắng')").click(); pg.wait_for_timeout(250); pg.click('#vXoa'); pg.wait_for_timeout(450)
    check("Xoá video từ form mở ở lịch: biến mất khỏi lịch, có xoa_luc (thùng rác)", pg.locator(".ev.vid:has-text('Kem chống nắng')").count() == 0 and vv(pg, 'v1')['xoa_luc'])
    pg.select_option("#chonKieu", "day"); pg.wait_for_timeout(300)
    errs = [x for x in errs if 'ServiceWorker' not in x]; check('Không có lỗi JS: %s' % errs, not errs)
    ctx.close()

    say("9) Điện thoại: bảng + lịch + kéo nhấn giữ")
    for W in (390, 320):
        ctx, pg, errs = mo(b, viewport=dict(width=W, height=800), has_touch=True, is_mobile=True, device_scale_factor=2)
        pg.tap("#duoi a[data-p=video]"); pg.wait_for_timeout(400)
        m = pg.evaluate("(()=>{const bd=document.querySelector('.board5');return {sw:document.documentElement.scrollWidth,bsw:bd.scrollWidth,bcw:bd.clientWidth,n:document.querySelectorAll('.board5 .lane').length}})()")
        check("[%d] Bảng 5 cột trên điện thoại: không làm trang cuộn ngang (%d <= %d), bảng tự cuộn ngang trong khung" % (W, m['sw'], W), m['sw'] <= W and m['n'] == 5 and m['bsw'] > m['bcw'])
        shot(pg, "08-dien-thoai-%d-bang.png" % W)
        cdp = ctx.new_cdp_session(pg)
        def touch(typ, x, yv): cdp.send("Input.dispatchTouchEvent", dict(type=typ, touchPoints=[] if typ == 'touchEnd' else [dict(x=x, y=yv)]))
        cb = card(pg, 'Serum').bounding_box(); lb = lane(pg, 'da_quay').bounding_box()
        cx, cy = cb['x'] + 20, cb['y'] + 10; tx, ty = lb['x'] + 40, lb['y'] + 70
        touch('touchStart', cx, cy); touch('touchMove', cx + 40, cy + 20); pg.wait_for_timeout(50)
        touch('touchMove', tx, ty); touch('touchEnd', 0, 0); pg.wait_for_timeout(500)
        check("[%d] Kéo NGAY không nhấn giữ: không đổi trạng thái (để cuộn)" % W, vv(pg, 'v4')['trang_thai'] == 'y_tuong')
        cb = card(pg, 'Serum').bounding_box(); cx, cy = cb['x'] + 20, cb['y'] + 10
        touch('touchStart', cx, cy); pg.wait_for_timeout(500); touch('touchMove', cx + 10, cy + 6)
        for k in range(1, 7): touch('touchMove', cx + (tx - cx) * k / 6, cy + (ty - cy) * k / 6)
        check("[%d] Nhấn giữ: thẻ nổi lên" % W, pg.locator(".card.keo").count() == 1)
        shot(pg, "09-dien-thoai-%d-dang-keo.png" % W)
        touch('touchEnd', 0, 0); pg.wait_for_timeout(500)
        check("[%d] Nhấn giữ rồi kéo sang Đã quay: đổi trạng thái" % W, vv(pg, 'v4')['trang_thai'] == 'da_quay')
        # kéo sang cột 'Đã đăng' (ngoài màn): kéo sát mép phải để bảng tự cuộn
        cb = card(pg, 'Son kem').bounding_box(); cx, cy = min(cb['x'] + 20, W - 14), cb['y'] + 10
        touch('touchStart', cx, cy); pg.wait_for_timeout(500); touch('touchMove', cx - 30, cy + 6)
        for k in range(1, 5): touch('touchMove', cx - 30 + (W - 10 - cx + 30) * k / 4, cy + 6)
        for _ in range(40): touch('touchMove', W - 10, cy + 6); pg.wait_for_timeout(15)
        pg.wait_for_timeout(400); sc = pg.evaluate("document.querySelector('.board5').scrollLeft")
        check("[%d] Kéo sát mép phải: bảng tự cuộn sang các cột sau (scrollLeft %d)" % (W, sc), sc > 100)
        lb = lane(pg, 'da_dang').bounding_box()
        touch('touchMove', lb['x'] + lb['width'] / 2, cy + 6); pg.wait_for_timeout(100)
        touch('touchEnd', 0, 0); pg.wait_for_timeout(600)
        check("[%d] Thả vào cột Đã đăng sau khi cuộn: đổi trạng thái + mở nhắc hoa hồng" % W, vv(pg, 'v2')['trang_thai'] == 'da_dang' and pg.locator('#vNhac').is_visible())
        shot(pg, "10-dien-thoai-%d-keo-da-dang.png" % W)
        pg.tap('#vHuy'); pg.wait_for_timeout(200)
        pg.tap("#duoi a[data-p=lich]"); pg.wait_for_timeout(500)
        pg.evaluate("document.getElementById('lich').scrollTop=0")
        # chuyển sang ngày có video
        pg.evaluate("cur=new Date('%s'); veLich()" % iso(pg, (mon + dt.timedelta(days=2)).strftime('%Y-%m-%dT12:00')))
        pg.wait_for_timeout(300)
        check("[%d] Lịch ngày: video hiện (Kem chống nắng)" % W, pg.locator(".ev.vid:has-text('Kem chống nắng')").count() == 1)
        r = pg.evaluate("({sw:document.documentElement.scrollWidth})")
        check("[%d] Lịch không cuộn ngang" % W, r['sw'] <= W)
        shot(pg, "11-dien-thoai-%d-lich-ngay-co-video.png" % W)
        # Nhấn giữ video trong lịch rồi kéo xuống 1 giờ
        e = pg.locator(".ev.vid:has-text('Kem chống nắng')"); eb = e.bounding_box(); cx, cy = eb['x'] + 20, eb['y'] + 8
        cu = vv(pg, 'v1')['dang_luc']
        touch('touchStart', cx, cy); pg.wait_for_timeout(550); touch('touchMove', cx, cy + 6)
        for k in range(1, 7): touch('touchMove', cx, cy + 48 * k / 6)
        touch('touchEnd', 0, 0); pg.wait_for_timeout(600)
        d0 = dt.datetime.fromisoformat(cu.replace('Z', '+00:00')); d1 = dt.datetime.fromisoformat(vv(pg, 'v1')['dang_luc'].replace('Z', '+00:00'))
        check("[%d] Nhấn giữ + kéo video trong lịch xuống 48px: giờ đăng +1 giờ" % W, d1 - d0 == dt.timedelta(hours=1), '%s -> %s' % (cu, vv(pg, 'v1')['dang_luc']))
        check("[%d] Vẫn không có bản sao trong su_kien" % W, len(sk(pg)) == 1)
        errs = [x for x in errs if 'ServiceWorker' not in x]; check('[%d] Không có lỗi JS: %s' % (W, errs), not errs)
        ctx.close()
    b.close()
say("KẾT QUẢ: %d/%d ĐẠT" % (dat, tong))
say("TẤT CẢ ĐẠT" if ok_all else "CÓ LỖI")
sys.exit(0 if ok_all else 1)
