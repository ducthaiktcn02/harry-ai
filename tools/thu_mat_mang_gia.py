"""Thử 2.10 (chế độ MẤT MẠNG, chỉ đọc) bằng Supabase GIẢ nhớ trong bộ nhớ; cờ localStorage '__off'='1' làm mọi truy vấn trả lỗi 'Failed to fetch'.
Chạy: py -3.12 tools/thu_mat_mang_gia.py [thu_muc_ra]   (mặc định docs/bang-chung/2.10; KHÔNG dùng -I)"""
import os, sys, json, datetime as dt
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'docs', 'bang-chung', '2.10')
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, 'thu-mat-mang.txt'), 'w', encoding='utf-8')
def say(*a):
    t = ' '.join(str(x) for x in a); print(t); LOG.write(t + '\n'); LOG.flush()

now = dt.datetime.now().astimezone()
def at(h, m=0, d=0): return (now.replace(hour=h, minute=m, second=0, microsecond=0) + dt.timedelta(days=d)).isoformat()
SK = [dict(id='e1', tieu_de='Họp khách MM', ghi_chu=None, bat_dau=at(15), ket_thuc=at(16), ca_ngay=False, loai='cv', xoa_luc=None, lap='none', lap_den=None, lap_ngoai=[]),
      dict(id='e2', tieu_de='Quay video son MM', ghi_chu=None, bat_dau=at(10), ket_thuc=at(11), ca_ngay=False, loai='cv', xoa_luc=None, lap='none', lap_den=None, lap_ngoai=[])]
YT = [dict(id='y1', tieu_de='Ý tưởng kênh bếp MM', ghi_chu=None, trang_thai='chua_lam', uu_tien='cao', nhan=['video'], han=None, thu_tu=1, tao_luc=now.isoformat(), sua_luc=now.isoformat(), xoa_luc=None, nguon=None, link=None),
      dict(id='y2', tieu_de='Mua micro MM', ghi_chu=None, trang_thai='dang_lam', uu_tien='vua', nhan=[], han=None, thu_tu=2, tao_luc=now.isoformat(), sua_luc=now.isoformat(), xoa_luc=None, nguon=None, link=None)]
CATS = [dict(id='cv', ten='Công việc', mau='#1a73e8', thu_tu=1)]
FAKE = """
window.__DB={su_kien:%s,y_tuong:%s}; window.__RT={}; let __n=100; window.__LOI=0;
const off=()=>localStorage.getItem('__off')=='1';
const DEF={y_tuong:()=>({ghi_chu:null,trang_thai:'chua_lam',uu_tien:'vua',nhan:[],han:null,thu_tu:0,xoa_luc:null}),
 su_kien:()=>({xoa_luc:null,lap:'none',lap_den:null,lap_ngoai:[],ghi_chu:null})};
window.supabase={createClient:()=>{
 const q=(t)=>{const o={f:[],op:'select',pl:null,ord:null,
  select:()=>o,order:(c)=>{o.ord=c;return o},
  is:(c,v)=>{o.f.push(r=>r[c]==v);return o}, not:(c,_,v)=>{o.f.push(r=>r[c]!=v);return o},
  eq:(c,v)=>{o.f.push(r=>r[c]===v);return o}, lt:(c,v)=>{o.f.push(r=>r[c]!=null&&r[c]<v);return o},
  insert:(p)=>{o.op='insert';o.pl=p;return o}, update:(p)=>{o.op='update';o.pl=p;return o}, delete:()=>{o.op='delete';return o},
  then:(res)=>{ if(off()){window.__LOI++;return res({data:null,error:{message:'TypeError: Failed to fetch'}});}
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
""" % (json.dumps(SK), json.dumps(YT), json.dumps(CATS))

ok_all = True
def check(ten, cond):
    global ok_all
    ok_all &= bool(cond); say(('  ĐẠT  ' if cond else '  HỎNG '), ten)
def shot(pg, name): pg.screenshot(path=os.path.join(OUT, name))
def bao_hien(pg): return pg.evaluate("!document.getElementById('bao-mm').hidden")
def tat_mang(pg): pg.evaluate("localStorage.setItem('__off','1')")
def bat_mang(pg): pg.evaluate("localStorage.removeItem('__off')")

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    ctx = b.new_context(viewport=dict(width=1200, height=800)); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("dialog", lambda d: d.accept())
    pg.route("**/@supabase/supabase-js@2", lambda r: r.fulfill(body=FAKE, content_type="application/javascript"))
    pg.goto("file:///" + ROOT.replace("\\", "/") + "/index.html")
    pg.evaluate("localStorage.clear()"); pg.reload()
    pg.wait_for_selector("#app:not([hidden])"); pg.wait_for_timeout(500)

    say("a) Online: có dữ liệu, thanh báo ẩn")
    check("Thanh #bao-mm ẩn khi có mạng", not bao_hien(pg))
    check("Thấy 2 sự kiện trên lưới", pg.locator(".ev:has-text('MM')").count() == 2)
    check("Đã lưu bản vào máy (mm-sukien, mm-ytuong, mm-loai, mm-chu)", all(pg.evaluate("k=>!!localStorage.getItem(k)", k) for k in ['mm-sukien', 'mm-ytuong', 'mm-loai', 'mm-chu']))
    pg.click(".nav a[data-p=y]"); pg.wait_for_timeout(300)
    check("Thấy 2 ý tưởng", pg.locator(".card:has-text('MM')").count() == 2)
    pg.click(".nav a[data-p=lich]"); pg.wait_for_timeout(200)
    shot(pg, "01-online-lich.png")

    say("b) Mất mạng rồi tải lại: vẫn xem được bản đã lưu")
    tat_mang(pg); pg.reload()
    pg.wait_for_selector("#app:not([hidden])", timeout=8000); pg.wait_for_timeout(600)
    check("Truy vấn giả thật sự bị lỗi 'Failed to fetch'", pg.evaluate("window.__LOI") > 0)
    check("Thanh #bao-mm HIỆN", bao_hien(pg))
    check("Chữ trên thanh có 'mất mạng'", 'mất mạng' in pg.inner_text('#bao-mm'))
    check("Vẫn thấy 2 sự kiện đã lưu", pg.locator(".ev:has-text('MM')").count() == 2)
    shot(pg, "02-mat-mang-lich.png")
    pg.click(".nav a[data-p=y]"); pg.wait_for_timeout(300)
    check("Vẫn thấy 2 ý tưởng đã lưu", pg.locator(".card:has-text('MM')").count() == 2)
    shot(pg, "03-mat-mang-y-tuong.png")
    pg.click(".nav a[data-p=lich]"); pg.wait_for_timeout(200)

    say("c) Bấm lưu sự kiện khi mất mạng")
    pg.click("#btnTao"); pg.fill("#fTen", "Sự kiện thêm lúc mất mạng"); pg.click("#bLuu"); pg.wait_for_timeout(500)
    tt = pg.inner_text('#toast')
    check("Toast báo mất mạng: '%s'" % tt, 'mất mạng' in tt and 'chưa lưu' in tt and pg.is_visible('#toast'))
    check("Không vỡ: vẫn còn 2 sự kiện cũ, không có sự kiện mới", pg.locator(".ev:has-text('MM')").count() == 2 and pg.locator(".ev:has-text('lúc mất mạng')").count() == 0)
    check("Hộp thoại vẫn mở (không mất chữ đã gõ)", pg.locator("#ov.on").count() == 1 and pg.input_value('#fTen') == 'Sự kiện thêm lúc mất mạng')
    check("Nút Lưu bấm lại được sau lỗi mạng", not pg.evaluate("document.getElementById('bLuu').disabled"))
    shot(pg, "04-mat-mang-luu-loi.png")
    pg.click("#bHuy")
    pg.click(".nav a[data-p=y]"); pg.wait_for_timeout(200)
    pg.click("#btnTao"); pg.fill("#yTen", "Ý tưởng lúc mất mạng"); pg.click("#yLuu"); pg.wait_for_timeout(500)
    check("Lưu ý tưởng khi mất mạng cũng chỉ báo toast", 'mất mạng' in pg.inner_text('#toast'))
    pg.click("#yHuy"); pg.click(".nav a[data-p=lich]"); pg.wait_for_timeout(200)

    say("d) Có mạng lại: thanh ẩn, dữ liệu tải lại")
    pg.evaluate("window.__DB.su_kien.push({id:'e3',tieu_de:'Mới từ máy khác MM',ghi_chu:null,bat_dau:%s,ket_thuc:%s,ca_ngay:false,loai:'cv',xoa_luc:null,lap:'none',lap_den:null,lap_ngoai:[]})" % (json.dumps(at(12)), json.dumps(at(13))))
    bat_mang(pg); pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(800)
    check("Thanh #bao-mm ẩn lại", not bao_hien(pg))
    check("Dữ liệu mới tải về (3 sự kiện)", pg.locator(".ev:has-text('MM')").count() == 3)
    pg.click("#btnTao"); pg.fill("#fTen", "Lưu được khi có mạng"); pg.click("#bLuu"); pg.wait_for_timeout(600)
    check("Có mạng: lưu sự kiện thành công", pg.locator(".ev:has-text('Lưu được khi có mạng')").count() == 1)
    shot(pg, "05-co-mang-lai.png")

    say("e) Sự kiện offline/online khi đang mở app")
    tat_mang(pg); pg.evaluate("window.dispatchEvent(new Event('offline'))"); pg.wait_for_timeout(300)
    check("Sự kiện 'offline' làm thanh hiện", bao_hien(pg))
    bat_mang(pg); pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(600)
    check("Sự kiện 'online' làm thanh ẩn", not bao_hien(pg))

    say("f) Người khác (mm-chu không trùng) không được vào khi mất mạng")
    pg.evaluate("localStorage.setItem('mm-chu','nguoi-la')"); tat_mang(pg); pg.reload(); pg.wait_for_timeout(1000)
    check("Không vào được app (#app vẫn ẩn)", pg.evaluate("document.getElementById('app').hidden"))
    errs = [x for x in errs if 'ServiceWorker' not in x]; check('Không có lỗi JS: %s' % errs, not errs)
    ctx.close(); b.close()
say("TẤT CẢ ĐẠT" if ok_all else "CÓ LỖI")
sys.exit(0 if ok_all else 1)
