"""Thử giao diện hộp "📆 Google Calendar" (4.1) bằng Supabase GIẢ + function gcal-dong-bo GIẢ trong bộ nhớ. Không gọi mạng thật.
Chạy: py -3.12 tools/thu_gcal_giao_dien_gia.py [thu_muc_ra]   (mặc định docs/bang-chung/4.2; KHÔNG dùng -I)"""
import os, sys, json, datetime as dt
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'docs', 'bang-chung', '4.2')
os.makedirs(OUT, exist_ok=True)
LOG = open(os.path.join(OUT, 'thu-giao-dien-gcal-4.2.txt'), 'w', encoding='utf-8')
def say(*a):
    t = ' '.join(str(x) for x in a); print(t); LOG.write(t + '\n'); LOG.flush()

now = dt.datetime.now().astimezone()
def iso(d): return d.isoformat()
CATS = [dict(id='cv', ten='Công việc', mau='#1a73e8', thu_tu=1)]
RT = '1//0g-REFRESH-TOKEN-GIA-' + 'r' * 30

FAKE = """
window.__DB={su_kien:[],y_tuong:[],video_aff:[],ban_tin:[],push_dang_ky:[]};
window.__GC=%s; window.__GCERR=false; window.__RT={}; window.__goi=[]; window.__fnMode='ok'; window.__oauth=null; window.__conLai=0; window.__quyenGhi=true; let __n=100;
// bản lưu phiên Supabase trong localStorage (có khoá Google) để thử việc xoá khỏi trình duyệt
localStorage.setItem('sb-gia-auth-token', JSON.stringify({access_token:'TOKEN-GIA',provider_token:'GG-ACCESS',provider_refresh_token:'%s',user:{id:'u1'}}));
window.__AUTHCB=null;
window.supabase={createClient:()=>{
 const q=(t)=>{const o={f:[],op:'select',pl:null,ord:null,desc:false,one:false,
  select:()=>o,order:(c,op)=>{o.ord=c;o.desc=!!(op&&op.ascending===false);return o},limit:()=>o,
  is:(c,v)=>{o.f.push(r=>r[c]==v);return o}, not:(c,_,v)=>{o.f.push(r=>r[c]!=v);return o},
  eq:(c,v)=>{o.f.push(r=>r[c]===v);return o}, lt:(c,v)=>{o.f.push(r=>r[c]!=null&&r[c]<v);return o},
  maybeSingle:()=>{o.one=true;return o},
  insert:(p)=>{o.op='insert';o.pl=p;return o}, update:(p)=>{o.op='update';o.pl=p;return o}, delete:()=>{o.op='delete';return o},
  then:(res)=>{ if(t=='app_owner') return res({data:[{user_id:'u1'}],error:null});
   if(t=='loai_viec') return res({data:%s,error:null});
   if(t=='gcal_trang_thai'){ if(window.__GCERR) return res({data:null,error:{message:'relation "gcal_trang_thai" does not exist'}}); return res({data:window.__GC,error:null}); }
   const D=window.__DB[t]; if(!D) return res({data:[],error:null}); const m=D.filter(r=>o.f.every(f=>f(r)));
   if(o.op!='select') return res({data:null,error:null});
   let out=JSON.parse(JSON.stringify(m)); if(o.ord){out.sort((a,b)=>(a[o.ord]>b[o.ord])-(a[o.ord]<b[o.ord]));if(o.desc)out.reverse();}
   return res({data:out,error:null}); }};return o};
 const ch={on:(_,f,cb)=>{window.__RT[f.table]=cb;return ch},subscribe:()=>ch};
 return {from:q,channel:()=>ch,auth:{getSession:async()=>({data:{session:{user:{id:'u1',email:'thu@gia'},access_token:'TOKEN-GIA'}}}),
   onAuthStateChange:(cb)=>{window.__AUTHCB=cb;return {data:{subscription:{}}}},signOut:async()=>{},
   signInWithOAuth:(a)=>{window.__oauth=a;return Promise.resolve()}}}}};
// function gcal-dong-bo giả
const __real=window.fetch.bind(window);
window.fetch=async(u,i)=>{
 if(String(u).includes('/functions/v1/gcal-dong-bo')){
  const body=JSON.parse(i.body); window.__goi.push({auth:(i.headers||{}).Authorization,body});
  await new Promise(r=>setTimeout(r,200));
  const js=(o,s)=>new Response(JSON.stringify(o),{status:s||200});
  if(window.__fnMode==='404') return js({},404);
  if(window.__fnMode==='403') return js({loi:'Chỉ chủ app được dùng'},403);
  if(body.hanh_dong==='luu_khoa'){
    if(window.__fnMode==='tu-choi') return js({ok:false,loi:'Google chưa cấp quyền xem lịch (bạn có thể đã bỏ chọn ô Calendar). Hãy bấm Kết nối lại và tick đủ quyền.',can_ket_noi_lai:true});
    window.__GC={id:1,da_ket_noi:true,email:body.email,lan_dong_bo_cuoi:null,so_su_kien_keo:null,loi_cuoi:null,can_ket_noi_lai:false,co_quyen_ghi:window.__quyenGhi!==false,so_da_day:0}; return js({ok:true,email:body.email});}
  if(body.hanh_dong==='day_di'){ if(window.__fnMode==='day-loi') return js({ok:false,loi:'x'},500); window.__GC={...window.__GC,lan_day_cuoi:new Date().toISOString(),so_da_day:(window.__GC.so_da_day||0)+1}; return js({ok:true,day:1,con_lai:window.__conLai>0&&window.__conLai--}); }
  if(body.hanh_dong==='keo_ve'){
    if(window.__fnMode==='loi-google'){ window.__GC={...window.__GC,loi_cuoi:'Google Calendar API chưa được bật trong dự án Google Cloud.'}; return js({ok:false,loi:'Google Calendar API chưa được bật trong dự án Google Cloud.',can_ket_noi_lai:false}); }
    if(window.__fnMode==='het-quyen'){ window.__GC={...window.__GC,da_ket_noi:false,can_ket_noi_lai:true,loi_cuoi:'Google đã thu hồi hoặc làm hết hạn quyền xem lịch.'}; return js({ok:false,loi:'Google đã thu hồi hoặc làm hết hạn quyền xem lịch.',can_ket_noi_lai:true}); }
    const d=new Date(); const s=new Date(d.getFullYear(),d.getMonth(),d.getDate(),15,0); const e=new Date(s.getTime()+3600000);
    if(!window.__DB.su_kien.some(x=>x.gcal_id==='g1')) window.__DB.su_kien.push({id:'n'+(++__n),tieu_de:'Họp từ Google',ghi_chu:null,bat_dau:s.toISOString(),ket_thuc:e.toISOString(),ca_ngay:false,loai:'cv',xoa_luc:null,lap:'none',lap_den:null,lap_ngoai:[],nhac_phut:null,gcal_id:'g1',gcal_sua_luc:d.toISOString()});
    window.__GC={...window.__GC,da_ket_noi:true,lan_dong_bo_cuoi:new Date().toISOString(),so_su_kien_keo:7,loi_cuoi:null,can_ket_noi_lai:false};
    return js({ok:true,tong:7,moi:1,cap_nhat:2,vao_thung_rac:0,bo_qua:4,khong_doc:0}); }
  if(body.hanh_dong==='ngat_ket_noi'){ window.__GC={...window.__GC,da_ket_noi:false,email:null,loi_cuoi:null,can_ket_noi_lai:false}; return js({ok:true}); }
 }
 return __real(u,i);
};
"""

def dung_fake(gc):
    return FAKE % (json.dumps(gc), RT, json.dumps(CATS))

ok_all = True
def check(ten, cond, ct=""):
    global ok_all
    ok_all &= bool(cond); say(('  ĐẠT  ' if cond else '  HỎNG '), ten + ('' if cond or not ct else '  -> ' + str(ct)))
def shot(pg, name): pg.screenshot(path=os.path.join(OUT, name))
def st(pg): return pg.get_attribute('#hopGc', 'data-st')
def vis(pg, sel): return pg.is_visible(sel)

def mo(browser, gc, nav='.nav a[data-p=cai]', **kw):
    ctx = browser.new_context(**kw); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    dlg = []
    pg.on("dialog", lambda d: (dlg.append(d.message), d.accept()))
    fk = dung_fake(gc)
    pg.route("**/@supabase/supabase-js@2", lambda r: r.fulfill(body=fk, content_type="application/javascript"))
    pg.goto("file:///" + ROOT.replace("\\", "/") + "/index.html")
    pg.wait_for_selector("#app:not([hidden])")
    pg.click(nav); pg.wait_for_selector("#hopGc"); pg.wait_for_timeout(300)
    return ctx, pg, errs, dlg

DA_KN = dict(id=1, da_ket_noi=True, email='chu@gmail.com', lan_dong_bo_cuoi=iso(now - dt.timedelta(minutes=5)), so_su_kien_keo=12, loi_cuoi=None, can_ket_noi_lai=False, co_quyen_ghi=True, lan_day_cuoi=iso(now - dt.timedelta(minutes=2)), so_da_day=7, loi_day_cuoi=None)

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")

    say("1) Chưa kết nối (chưa có dòng trạng thái)")
    ctx, pg, errs, dlg = mo(b, None, viewport=dict(width=1200, height=900))
    check("Hộp 'Google Calendar' có trong Cài đặt, trạng thái 'chưa kết nối'", st(pg) == 'chua-ket-noi' and 'Chưa kết nối' in pg.inner_text('#gcTrang'), pg.inner_text('#hopGc'))
    check("Chỉ có nút Kết nối (không có Đồng bộ ngay / Ngắt kết nối)", vis(pg, '#gcKetNoi') and not vis(pg, '#gcDongBo') and not vis(pg, '#gcNgat'))
    shot(pg, 'gcal-chua-ket-noi.png')
    pg.click('#gcKetNoi'); pg.wait_for_timeout(200)
    oa = pg.evaluate("window.__oauth")
    check("Bấm Kết nối: gọi Google OAuth, scope calendar.events (có quyền ghi), access_type=offline, prompt=consent",
          oa and oa['provider'] == 'google' and oa['options']['scopes'] == 'https://www.googleapis.com/auth/calendar.events'
          and oa['options']['queryParams'] == {'access_type': 'offline', 'prompt': 'consent'}, oa)
    check("Bấm Kết nối: đặt cờ phiên 'gcal-ket-noi' để biết lần quay lại là việc kết nối", pg.evaluate("sessionStorage.getItem('gcal-ket-noi')") == '1')

    say("2) Quay lại từ Google (có khoá làm mới) -> gửi tới function, xoá khỏi trình duyệt, tự đồng bộ")
    pg.evaluate("window.__goi.length=0")
    pg.evaluate("window.__AUTHCB('SIGNED_IN',{provider_refresh_token:'%s',access_token:'TOKEN-GIA',user:{id:'u1',email:'chu@gmail.com'}})" % RT)
    pg.wait_for_timeout(1500)
    goi = pg.evaluate("window.__goi")
    check("Gọi function 3 lần: luu_khoa (kèm khoá + email), day_di (đẩy phần đang chờ), keo_ve; đều kèm token đăng nhập",
          [g['body']['hanh_dong'] for g in goi] == ['luu_khoa', 'day_di', 'keo_ve'] and goi[0]['body']['refresh_token'] == RT and goi[0]['body']['email'] == 'chu@gmail.com'
          and all(g['auth'] == 'Bearer TOKEN-GIA' for g in goi), goi)
    ls = pg.evaluate("localStorage.getItem('sb-gia-auth-token')")
    check("Khoá làm mới + provider_token đã bị xoá khỏi localStorage của trình duyệt", RT not in ls and 'provider_token' not in ls and 'TOKEN-GIA' in ls, ls)
    check("Cờ phiên đã xoá; chuỗi khoá không còn ở đâu trong trang (DOM)", pg.evaluate("sessionStorage.getItem('gcal-ket-noi')") is None and RT not in pg.content())
    check("Hộp chuyển sang 'Đã kết nối' + email + 7 sự kiện", st(pg) == 'da-ket-noi' and 'chu@gmail.com' in pg.inner_text('#gcTrang') and '7 sự kiện' in pg.inner_text('#gcHuong'), pg.inner_text('#hopGc'))
    check("Toast báo đã kéo (1 mới, 2 cập nhật)", '1 mới, 2 cập nhật' in pg.inner_text('#toast'), pg.inner_text('#toast'))
    check("Nút: Đồng bộ ngay + Ngắt kết nối hiện, nút Kết nối ẩn", vis(pg, '#gcDongBo') and vis(pg, '#gcNgat') and not vis(pg, '#gcKetNoi'))
    shot(pg, 'gcal-da-ket-noi.png')
    pg.click(".nav a[data-p=lich]"); pg.wait_for_timeout(500)
    check("Sự kiện kéo từ Google hiện trong Lịch", 'Họp từ Google' in pg.inner_text('body'))
    shot(pg, 'gcal-su-kien-trong-lich.png')
    pg.click(".nav a[data-p=cai]"); pg.wait_for_timeout(200)

    say("3) Đăng nhập thường (không bấm Kết nối) có khoá -> KHÔNG gửi, vẫn xoá khỏi trình duyệt")
    pg.evaluate("window.__goi.length=0; localStorage.setItem('sb-gia-auth-token', JSON.stringify({access_token:'T',provider_refresh_token:'%s'}))" % RT)
    pg.evaluate("window.__AUTHCB('SIGNED_IN',{provider_refresh_token:'%s',access_token:'TOKEN-GIA',user:{id:'u1',email:'chu@gmail.com'}})" % RT)
    pg.wait_for_timeout(500)
    check("Không gọi function, khoá vẫn bị xoá khỏi localStorage", pg.evaluate("window.__goi.length") == 0 and RT not in pg.evaluate("localStorage.getItem('sb-gia-auth-token')"))

    say("4) Nút Đồng bộ ngay + Ngắt kết nối")
    pg.evaluate("window.__GC=%s; window.__goi.length=0" % json.dumps(DA_KN)); pg.evaluate("window.__RT['gcal_trang_thai']()")  # giả lập tin realtime báo trạng thái đổi
    pg.wait_for_timeout(400)
    check("Đã kết nối: hiện email, 'Lần đồng bộ cuối' và số sự kiện, không có dòng lỗi", st(pg) == 'da-ket-noi' and 'Lần kéo cuối' in pg.inner_text('#gcHuong') and '12 sự kiện' in pg.inner_text('#gcHuong') and not vis(pg, '#gcLoi'))
    pg.click('#gcDongBo'); pg.wait_for_timeout(80)
    check("Đang đồng bộ: nút bị khoá + đổi chữ", pg.is_disabled('#gcDongBo') and 'Đang' in pg.inner_text('#gcDongBo'))
    pg.wait_for_timeout(900)
    check("Xong: nút mở lại, toast hiện kết quả", not pg.is_disabled('#gcDongBo') and 'Đã đồng bộ' in pg.inner_text('#toast'), pg.inner_text('#toast'))
    pg.click('#gcNgat'); pg.wait_for_timeout(600)
    check("Ngắt kết nối: có hỏi xác nhận, gọi ngat_ket_noi, hộp về 'chưa kết nối'", len(dlg) == 1 and 'Ngắt kết nối' in dlg[0] and st(pg) == 'chua-ket-noi' and vis(pg, '#gcKetNoi'), dlg)
    check("Không có lỗi JavaScript", not errs, errs)
    ctx.close()

    say("5) Đã kết nối nhưng lần cuối bị lỗi")
    gc = dict(DA_KN, loi_cuoi='Google Calendar API chưa được bật trong dự án Google Cloud.')
    ctx, pg, errs, dlg = mo(b, gc, viewport=dict(width=1200, height=900))
    check("Hiện dòng lỗi màu đỏ (chuỗi tiếng Việt từ máy chủ) mà vẫn có nút Đồng bộ ngay", st(pg) == 'loi' and vis(pg, '#gcLoi') and 'API chưa được bật' in pg.inner_text('#gcLoi') and vis(pg, '#gcDongBo'))
    shot(pg, 'gcal-loi.png')
    pg.evaluate("window.__fnMode='loi-google'"); pg.click('#gcDongBo'); pg.wait_for_timeout(800)
    check("Bấm Đồng bộ khi Google lỗi: toast 'Đồng bộ lỗi: ...' và hộp vẫn hiện lỗi", 'Đồng bộ lỗi' in pg.inner_text('#toast') and vis(pg, '#gcLoi'), pg.inner_text('#toast'))
    pg.evaluate("window.__fnMode='404'"); pg.click('#gcDongBo'); pg.wait_for_timeout(800)
    check("Function chưa deploy (404): thông báo hướng dẫn", 'gcal-dong-bo' in pg.inner_text('#toast'), pg.inner_text('#toast'))
    pg.evaluate("window.__fnMode='403'"); pg.click('#gcDongBo'); pg.wait_for_timeout(800)
    check("Không phải chủ app (403): hiện lý do", 'Chỉ chủ app' in pg.inner_text('#toast'), pg.inner_text('#toast'))
    check("Không có lỗi JavaScript", not errs, errs)
    ctx.close()

    say("6) Hết quyền (invalid_grant) -> cần kết nối lại")
    gc = dict(DA_KN, da_ket_noi=False, can_ket_noi_lai=True, loi_cuoi='Google đã thu hồi hoặc làm hết hạn quyền xem lịch.')
    ctx, pg, errs, dlg = mo(b, gc, viewport=dict(width=1200, height=900))
    check("Hộp 'Cần kết nối lại' + lỗi + nút 'Kết nối lại' (không có Đồng bộ ngay)", st(pg) == 'can-ket-noi-lai' and 'Kết nối lại' in pg.inner_text('#gcKetNoi') and not vis(pg, '#gcDongBo') and 'thu hồi' in pg.inner_text('#gcLoi'))
    shot(pg, 'gcal-can-ket-noi-lai.png')
    ctx.close()

    say("7) Kết nối bị Google từ chối (không tick quyền Calendar)")
    ctx, pg, errs, dlg = mo(b, None, viewport=dict(width=1200, height=900))
    pg.evaluate("window.__fnMode='tu-choi'; sessionStorage.setItem('gcal-ket-noi','1')")
    pg.evaluate("window.__AUTHCB('SIGNED_IN',{provider_refresh_token:'%s',access_token:'TOKEN-GIA',user:{id:'u1',email:'chu@gmail.com'}})" % RT)
    pg.wait_for_timeout(800)
    check("Toast nêu lý do tiếng Việt; hộp vẫn 'chưa kết nối'; khoá vẫn bị xoá khỏi trình duyệt", 'chưa cấp quyền xem lịch' in pg.inner_text('#toast') and st(pg) == 'chua-ket-noi' and RT not in pg.evaluate("localStorage.getItem('sb-gia-auth-token')"), pg.inner_text('#toast'))
    ctx.close()

    say("8) Chưa chạy SQL 4.1 (bảng chưa có)")
    ctx, pg, errs, dlg = mo(b, None, viewport=dict(width=1200, height=900))
    pg.evaluate("window.__GCERR=true; window.__RT['gcal_trang_thai']()"); pg.wait_for_timeout(400)
    check("Báo 'đã chạy sql/4.1-google-calendar.sql chưa?', không có nút nào", st(pg) == 'loi-bang' and 'sql/4.1' in pg.inner_text('#gcTrang') and not vis(pg, '#gcKetNoi') and not vis(pg, '#gcDongBo') and not vis(pg, '#gcNgat'), pg.inner_text('#hopGc'))
    check("Các hộp khác của Cài đặt vẫn hoạt động (Loại việc hiện)", pg.locator('#sua-loai .dong-loai').count() == 1)
    ctx.close()

    say("9) Điện thoại (390x844)")
    ctx, pg, errs, dlg = mo(b, DA_KN, nav='#duoi a[data-p=cai]', viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
    pg.locator('#hopGc').scroll_into_view_if_needed()
    r = pg.evaluate("(()=>{const h=document.getElementById('hopGc').getBoundingClientRect();return {l:h.left,r:h.right,w:innerWidth,sw:document.documentElement.scrollWidth}})()")
    check("Hộp nằm gọn trong màn hình điện thoại (không tràn ngang)", r['l'] >= 0 and r['r'] <= r['w'] + 1 and r['sw'] <= r['w'] + 1, r)
    check("Nút bấm cao ≥ 36px", pg.evaluate("[...document.querySelectorAll('#hopGc button:not([hidden])')].every(b=>b.getBoundingClientRect().height>=36)"))
    shot(pg, 'gcal-dien-thoai.png')
    ctx.close()

    say("10) 4.2 - hộp Cài đặt: có quyền ghi / thiếu quyền ghi / lỗi đẩy")
    ctx, pg, errs, dlg = mo(b, DA_KN, viewport=dict(width=1200, height=900))
    check("Đủ quyền ghi: hiện '✅ Có quyền ghi', lần đẩy cuối, 'đã đẩy 7 thay đổi'; không có nút Kết nối lại", 'Có quyền ghi' in pg.inner_text('#gcGhi') and 'Lần đẩy cuối' in pg.inner_text('#gcGhi') and 'đã đẩy 7 thay đổi' in pg.inner_text('#gcGhi') and not vis(pg, '#gcKetNoi') and not vis(pg, '#gcLoiDay'), pg.inner_text('#hopGc'))
    shot(pg, 'gcal-4.2-du-quyen-ghi.png')
    pg.evaluate("window.__GC=%s; window.__RT['gcal_trang_thai']()" % json.dumps(dict(DA_KN, loi_day_cuoi='Google đang bận hoặc giới hạn lượt gọi (503). Sẽ thử lại lần sau.'))); pg.wait_for_timeout(300)
    check("Lỗi đẩy cuối được hiện riêng (màu đỏ) mà trạng thái vẫn 'Đã kết nối'", vis(pg, '#gcLoiDay') and '503' in pg.inner_text('#gcLoiDay') and st(pg) == 'da-ket-noi')
    shot(pg, 'gcal-4.2-loi-day.png')
    pg.evaluate("window.__GC=%s; window.__RT['gcal_trang_thai']()" % json.dumps(dict(DA_KN, co_quyen_ghi=False, lan_day_cuoi=None, so_da_day=0))); pg.wait_for_timeout(300)
    check("Khoá cũ chỉ có quyền đọc: hiện 'Cần cấp thêm quyền ghi' + nút 'Cấp thêm quyền ghi (Kết nối lại)' + vẫn có Đồng bộ ngay", 'Cần cấp thêm quyền ghi' in pg.inner_text('#gcGhi') and vis(pg, '#gcKetNoi') and 'Cấp thêm quyền ghi' in pg.inner_text('#gcKetNoi') and vis(pg, '#gcDongBo'), pg.inner_text('#hopGc'))
    shot(pg, 'gcal-4.2-thieu-quyen-ghi.png')
    pg.click('#gcKetNoi'); pg.wait_for_timeout(200)
    check("Bấm nút đó: xin lại Google với scope calendar.events + prompt=consent", pg.evaluate("window.__oauth")['options']['scopes'].endswith('calendar.events') and pg.evaluate("window.__oauth")['options']['queryParams']['prompt'] == 'consent')
    pg.evaluate("window.__goi.length=0")
    pg.click('#gcDongBo'); pg.wait_for_timeout(900)
    check("Đồng bộ ngay khi thiếu quyền ghi: chỉ keo_ve (không gọi day_di)", [g['body']['hanh_dong'] for g in pg.evaluate("window.__goi")] == ['keo_ve'])
    # Lưu sự kiện khi thiếu quyền ghi -> không gọi day_di
    pg.click(".nav a[data-p=lich]"); pg.wait_for_timeout(300); pg.evaluate("window.__goi.length=0")
    pg.click("#btnTao"); pg.fill("#fTen", "Việc không đẩy"); pg.click("#bLuu"); pg.wait_for_timeout(3500)
    check("Lưu sự kiện khi chưa có quyền ghi: KHÔNG gọi day_di", pg.evaluate("window.__goi.length") == 0, pg.evaluate("window.__goi"))
    # đủ quyền: lưu 2 lần liền -> gộp thành 1 lần gọi day_di sau ~2,5 giây
    pg.evaluate("window.__GC=%s; window.__RT['gcal_trang_thai']()" % json.dumps(DA_KN)); pg.wait_for_timeout(300)
    pg.evaluate("window.__goi.length=0")
    pg.click("#btnTao"); pg.fill("#fTen", "Việc đẩy 1"); pg.click("#bLuu"); pg.wait_for_timeout(400)
    pg.click("#btnTao"); pg.fill("#fTen", "Việc đẩy 2"); pg.click("#bLuu"); pg.wait_for_timeout(600)
    check("Lưu xong chưa đẩy ngay (đợi gộp ~2,5 giây)", pg.evaluate("window.__goi.length") == 0)
    pg.wait_for_timeout(3000)
    goi = pg.evaluate("window.__goi")
    check("Lưu 2 sự kiện liền nhau: gộp thành ĐÚNG 1 lần gọi day_di (có token)", [g['body']['hanh_dong'] for g in goi] == ['day_di'] and goi[0]['auth'] == 'Bearer TOKEN-GIA', goi)
    # nhiều việc còn lại -> gọi lặp
    pg.evaluate("window.__goi.length=0; window.__conLai=2")
    pg.click("#btnTao"); pg.fill("#fTen", "Việc đẩy 3"); pg.click("#bLuu"); pg.wait_for_timeout(3800)
    check("Khi function báo con_lai: giao diện gọi tiếp tới khi hết (3 lần)", [g['body']['hanh_dong'] for g in pg.evaluate("window.__goi")] == ['day_di'] * 3, pg.evaluate("window.__goi"))
    # lỗi mạng/function: im lặng
    pg.evaluate("window.__goi.length=0; window.__fnMode='day-loi'")
    pg.click("#btnTao"); pg.fill("#fTen", "Việc đẩy lỗi"); pg.click("#bLuu"); pg.wait_for_timeout(300)
    t0 = pg.inner_text('#toast'); pg.wait_for_timeout(3500)
    check("Đẩy lỗi: im lặng (không toast lỗi mới, không văng lỗi JS)", 'lỗi' not in pg.inner_text('#toast').lower().replace('lưu lỗi','') or pg.inner_text('#toast') == t0, pg.inner_text('#toast'))
    check("Không có lỗi JavaScript", not errs, errs)
    ctx.close()
    b.close()

say("\nKẾT QUẢ:", "TẤT CẢ ĐẠT" if ok_all else "CÓ HỎNG")
sys.exit(0 if ok_all else 1)
